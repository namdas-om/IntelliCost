from typing import List, Optional
import uuid
from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session
from sqlalchemy import func
from app.core.database import get_db
from app.ml.ensemble import EnsembleAnomalyDetector
from app.models import (
    AnomalyRecord,
    CostRecord,
    OrganizationSettings,
    Notification,
    utcnow,
)
from app.schemas import AnomalyResponse, AnomalyStatusUpdate

router = APIRouter(prefix="/anomalies", tags=["Cost Anomalies"])


def _to_anomaly_response(a: AnomalyRecord) -> AnomalyResponse:
    return AnomalyResponse(
        id=a.id,
        account_id=a.account_id,
        account_name=a.account.name if a.account else "AWS Production",
        service=a.service,
        resource_id=a.resource_id,
        detected_at=a.detected_at,
        actual_cost=a.actual_cost,
        expected_cost=a.expected_cost,
        deviation_absolute=a.deviation_absolute,
        deviation_percentage=a.deviation_percentage,
        anomaly_score=a.anomaly_score,
        severity=a.severity,
        status=a.status,
        models_triggered=a.models_triggered or {},
        summary=a.summary,
        is_synthetic=bool(a.is_synthetic),
    )


@router.get("", response_model=List[AnomalyResponse])
def get_anomalies(
    severity: Optional[str] = Query(None),
    status: Optional[str] = Query(None),
    account_id: Optional[str] = Query(None),
    service: Optional[str] = Query(None),
    db: Session = Depends(get_db),
):
    query = db.query(AnomalyRecord)
    if severity and severity != "ALL":
        query = query.filter(AnomalyRecord.severity == severity)
    if status and status != "ALL":
        query = query.filter(AnomalyRecord.status == status)
    if account_id and account_id != "ALL":
        query = query.filter(AnomalyRecord.account_id == account_id)
    if service and service != "ALL":
        query = query.filter(AnomalyRecord.service == service)

    anomalies = query.order_by(AnomalyRecord.detected_at.desc()).all()
    return [_to_anomaly_response(a) for a in anomalies]


@router.get("/{id}", response_model=AnomalyResponse)
def get_anomaly_by_id(id: str, db: Session = Depends(get_db)):
    a = db.query(AnomalyRecord).filter(AnomalyRecord.id == id).first()
    if not a:
        raise HTTPException(status_code=404, detail="Anomaly record not found")
    return _to_anomaly_response(a)


@router.patch("/{id}/status", response_model=AnomalyResponse)
def update_anomaly_status(id: str, payload: AnomalyStatusUpdate, db: Session = Depends(get_db)):
    a = db.query(AnomalyRecord).filter(AnomalyRecord.id == id).first()
    if not a:
        raise HTTPException(status_code=404, detail="Anomaly record not found")
    allowed = {"DETECTED", "INVESTIGATING", "RESOLVED", "IGNORED"}
    new_status = payload.status.upper()
    if new_status not in allowed:
        raise HTTPException(status_code=400, detail=f"Invalid status. Allowed: {sorted(allowed)}")
    a.status = new_status
    db.commit()
    db.refresh(a)
    return _to_anomaly_response(a)


@router.post("/evaluate")
def run_anomaly_evaluation(account_id: Optional[str] = None, db: Session = Depends(get_db)):
    """
    Executes the configured EnsembleAnomalyDetector on daily aggregated CostRecords
    and registers newly identified anomalies with resource/service attribution.
    """
    q = db.query(CostRecord.date, func.sum(CostRecord.actual_cost))
    if account_id:
        q = q.filter(CostRecord.account_id == account_id)
    daily = q.group_by(CostRecord.date).order_by(CostRecord.date.asc()).all()
    if not daily:
        return {"status": "skipped", "message": "No cost records to evaluate"}

    org_cfg = db.query(OrganizationSettings).first()
    detector = EnsembleAnomalyDetector(
        weight_if=org_cfg.weight_isolation_forest if org_cfg else 0.40,
        weight_iqr=org_cfg.weight_iqr if org_cfg else 0.30,
        weight_arima=org_cfg.weight_arima if org_cfg else 0.30,
        iqr_multiplier=org_cfg.iqr_multiplier if org_cfg else 2.0,
        contamination=org_cfg.contamination_rate if org_cfg else 0.05,
    )

    dates = [r[0] for r in daily]
    costs = [float(r[1]) for r in daily]
    evaluations = detector.evaluate_series(dates, costs)

    new_anomalies_count = 0
    for ev in evaluations:
        if ev["is_anomaly"] and ev["anomaly_score"] >= 0.55:
            # Find highest-spend resource/service on that date
            top_driver = (
                db.query(CostRecord)
                .filter(CostRecord.date == ev["date"])
                .order_by(CostRecord.actual_cost.desc())
                .first()
            )
            svc = top_driver.service if top_driver else "Amazon EC2"
            res_id = (top_driver.resource_id if top_driver and top_driver.resource_id else f"unattributed-{svc.lower().replace(' ', '-')}")
            acc_id = top_driver.account_id if top_driver else (account_id or "acc-1")

            summary_prefix = f"[{ev['date']}]"
            existing = (
                db.query(AnomalyRecord)
                .filter(
                    AnomalyRecord.account_id == acc_id,
                    AnomalyRecord.resource_id == res_id,
                    AnomalyRecord.summary.like(f"{summary_prefix}%"),
                )
                .first()
            )
            if not existing:
                anom_id = f"anom-{uuid.uuid4().hex[:6]}"
                rec = AnomalyRecord(
                    id=anom_id,
                    account_id=acc_id,
                    service=svc,
                    resource_id=res_id,
                    detected_at=utcnow(),
                    actual_cost=ev["actual_cost"],
                    expected_cost=ev["expected_cost"],
                    deviation_absolute=ev["deviation_absolute"],
                    deviation_percentage=ev["deviation_percentage"],
                    anomaly_score=ev["anomaly_score"],
                    severity=ev["severity"],
                    status="DETECTED",
                    models_triggered=ev["models_triggered"],
                    summary=f"{summary_prefix} Ensemble detected {ev['severity']} spend anomaly ({ev['deviation_percentage']}% vs baseline).",
                    is_synthetic=bool(top_driver.is_synthetic if top_driver else True),
                )
                db.add(rec)
                if ev["severity"] in ("CRITICAL", "HIGH"):
                    db.add(
                        Notification(
                            id=f"notif-{uuid.uuid4().hex[:8]}",
                            title=f"{ev['severity']} Anomaly Detected ({svc})",
                            message=rec.summary,
                            severity=ev["severity"],
                            read=False,
                        )
                    )
                new_anomalies_count += 1

    db.commit()
    return {"status": "success", "evaluated_days": len(dates), "new_anomalies_detected": new_anomalies_count}
