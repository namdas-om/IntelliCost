import csv
import io
from fastapi import APIRouter, Depends, HTTPException
from fastapi.responses import StreamingResponse
from sqlalchemy.orm import Session
from sqlalchemy import func
from app.core.database import get_db
from app.models import AnomalyRecord, Recommendation, RemediationLog, SavingsRecord

router = APIRouter(prefix="/reports", tags=["Reports & CSV Exports"])


@router.get("/summary")
def get_reports_summary(db: Session = Depends(get_db)):
    total_anomalies = db.query(AnomalyRecord).count()
    total_recs = db.query(Recommendation).count()
    est_savings = db.query(func.sum(Recommendation.estimated_monthly_savings)).scalar() or 0.0
    verified_savings = db.query(func.sum(SavingsRecord.verified_monthly_savings)).scalar() or 0.0
    remediations_total = db.query(RemediationLog).count()
    remediations_success = db.query(RemediationLog).filter(RemediationLog.status == "SUCCESS").count()

    return {
        "total_anomalies": total_anomalies,
        "total_recommendations": total_recs,
        "estimated_monthly_savings_usd": round(float(est_savings), 2),
        "verified_monthly_savings_usd": round(float(verified_savings), 2),
        "remediations_executed": remediations_total,
        "remediation_success_rate_pct": round((remediations_success / remediations_total) * 100.0, 1) if remediations_total else 100.0,
    }


@router.get("/anomalies")
def get_anomaly_report(db: Session = Depends(get_db)):
    rows = db.query(AnomalyRecord).order_by(AnomalyRecord.detected_at.desc()).all()
    return [
        {
            "id": r.id,
            "account_id": r.account_id,
            "service": r.service,
            "resource_id": r.resource_id,
            "actual_cost": r.actual_cost,
            "expected_cost": r.expected_cost,
            "deviation_percentage": r.deviation_percentage,
            "anomaly_score": r.anomaly_score,
            "severity": r.severity,
            "status": r.status,
            "detected_at": r.detected_at,
        }
        for r in rows
    ]


@router.get("/optimizations")
def get_optimization_report(db: Session = Depends(get_db)):
    rows = db.query(Recommendation).order_by(Recommendation.estimated_monthly_savings.desc()).all()
    return [
        {
            "id": r.id,
            "service": r.service,
            "resource_id": r.resource_id,
            "title": r.title,
            "action_type": r.action_type,
            "estimated_monthly_savings": r.estimated_monthly_savings,
            "estimated_annual_savings": r.estimated_annual_savings,
            "risk": r.risk,
            "status": r.status,
        }
        for r in rows
    ]


@router.get("/remediations")
def get_remediation_report(db: Session = Depends(get_db)):
    rows = db.query(RemediationLog).order_by(RemediationLog.executed_at.desc()).all()
    return [
        {
            "id": r.id,
            "action_type": r.action_type,
            "resource_id": r.resource_id,
            "is_dry_run": r.is_dry_run,
            "status": r.status,
            "executed_by": r.executed_by,
            "executed_at": r.executed_at,
            "duration_ms": r.duration_ms,
        }
        for r in rows
    ]


@router.get("/savings")
def get_savings_report(db: Session = Depends(get_db)):
    rows = db.query(SavingsRecord).order_by(SavingsRecord.last_audited_at.desc()).all()
    return [
        {
            "id": r.id,
            "remediation_id": r.remediation_id,
            "resource_id": r.resource_id,
            "service": r.service,
            "baseline_monthly_cost": r.baseline_monthly_cost,
            "post_remediation_monthly_cost": r.post_remediation_monthly_cost,
            "estimated_monthly_savings": r.estimated_monthly_savings,
            "verified_monthly_savings": r.verified_monthly_savings,
            "status": r.status,
            "methodology": r.methodology,
        }
        for r in rows
    ]


@router.get("/export/{report_type}")
def export_report_csv(report_type: str, db: Session = Depends(get_db)):
    buf = io.StringIO()
    writer = csv.writer(buf)

    if report_type == "anomalies":
        writer.writerow(["ID", "AccountID", "Service", "ResourceID", "ActualCost", "ExpectedCost", "DeviationPct", "Score", "Severity", "Status", "DetectedAt"])
        for r in db.query(AnomalyRecord).order_by(AnomalyRecord.detected_at.desc()).all():
            writer.writerow([r.id, r.account_id, r.service, r.resource_id, r.actual_cost, r.expected_cost, r.deviation_percentage, r.anomaly_score, r.severity, r.status, r.detected_at])
    elif report_type == "optimizations":
        writer.writerow(["ID", "Service", "ResourceID", "Title", "ActionType", "EstimatedMonthlySavings", "EstimatedAnnualSavings", "Risk", "Status"])
        for r in db.query(Recommendation).order_by(Recommendation.estimated_monthly_savings.desc()).all():
            writer.writerow([r.id, r.service, r.resource_id, r.title, r.action_type, r.estimated_monthly_savings, r.estimated_annual_savings, r.risk, r.status])
    elif report_type == "remediations":
        writer.writerow(["ID", "ApprovalID", "ActionType", "ResourceID", "IsDryRun", "ExecutedBy", "Status", "ExecutedAt", "DurationMs"])
        for r in db.query(RemediationLog).order_by(RemediationLog.executed_at.desc()).all():
            writer.writerow([r.id, r.approval_id, r.action_type, r.resource_id, r.is_dry_run, r.executed_by, r.status, r.executed_at, r.duration_ms])
    elif report_type == "savings":
        writer.writerow(["ID", "RemediationID", "ResourceID", "Service", "PeriodStart", "PeriodEnd", "BaselineCost", "PostRemediationCost", "EstimatedSavings", "VerifiedSavings", "VariancePct", "Status", "Methodology"])
        for r in db.query(SavingsRecord).order_by(SavingsRecord.last_audited_at.desc()).all():
            writer.writerow([r.id, r.remediation_id, r.resource_id, r.service, r.period_start, r.period_end, r.baseline_monthly_cost, r.post_remediation_monthly_cost, r.estimated_monthly_savings, r.verified_monthly_savings, r.variance_percentage, r.status, r.methodology])
    else:
        raise HTTPException(status_code=400, detail="Unsupported report_type. Choose anomalies, optimizations, remediations, or savings.")

    buf.seek(0)
    return StreamingResponse(
        iter([buf.getvalue()]),
        media_type="text/csv",
        headers={"Content-Disposition": f"attachment; filename=intellicost_{report_type}_report.csv"},
    )
