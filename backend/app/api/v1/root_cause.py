import uuid
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from app.core.database import get_db
from app.models import RootCauseResult, AnomalyRecord, CloudResource
from app.schemas import RootCauseResponse
from app.ml.root_cause import RootCauseAnalyzer

router = APIRouter(prefix="/root-cause", tags=["Root Cause Analysis"])


@router.get("/{anomaly_id}", response_model=RootCauseResponse)
def get_root_cause(anomaly_id: str, refresh: bool = False, db: Session = Depends(get_db)):
    anom = db.query(AnomalyRecord).filter(AnomalyRecord.id == anomaly_id).first()
    if not anom:
        raise HTTPException(status_code=404, detail="Anomaly ID not found")

    res_obj = db.query(CloudResource).filter(CloudResource.id == anom.resource_id).first()
    affected_resource = {
        "id": anom.resource_id,
        "type": res_obj.resource_type if res_obj else f"AWS::{anom.service}::Resource",
        "region": res_obj.region if res_obj else "us-east-1",
        "tags": (res_obj.tags if res_obj and res_obj.tags else {"Environment": "Production"}),
    }

    rca = db.query(RootCauseResult).filter(RootCauseResult.anomaly_id == anomaly_id).first()
    if not rca or refresh:
        analysis = RootCauseAnalyzer().analyze(
            service=anom.service,
            resource_id=anom.resource_id,
            actual_cost=anom.actual_cost,
            expected_cost=anom.expected_cost,
            resource_state=res_obj.state if res_obj else None,
            db=db,
        )
        if not rca:
            rca = RootCauseResult(
                id=f"rca-{uuid.uuid4().hex[:8]}",
                anomaly_id=anomaly_id,
                probable_cause=analysis["probable_cause"],
                confidence_score=analysis["confidence_score"],
                category=analysis["category"],
                supporting_evidence=analysis["supporting_evidence"],
                shap_contributions=analysis["shap_contributions"],
                correlated_events=analysis["correlated_events"],
                correlated_metrics=analysis["correlated_metrics"],
                alternative_explanations=analysis["alternative_explanations"],
                recommended_action=analysis["recommended_action"],
            )
            db.add(rca)
        else:
            rca.probable_cause = analysis["probable_cause"]
            rca.confidence_score = analysis["confidence_score"]
            rca.category = analysis["category"]
            rca.supporting_evidence = analysis["supporting_evidence"]
            rca.shap_contributions = analysis["shap_contributions"]
            rca.correlated_events = analysis["correlated_events"]
            rca.correlated_metrics = analysis["correlated_metrics"]
            rca.alternative_explanations = analysis["alternative_explanations"]
            rca.recommended_action = analysis["recommended_action"]
        db.commit()
        db.refresh(rca)

    return RootCauseResponse(
        anomaly_id=rca.anomaly_id,
        probable_cause=rca.probable_cause,
        confidence_score=rca.confidence_score,
        category=rca.category,
        affected_resource=affected_resource,
        supporting_evidence=rca.supporting_evidence or [],
        shap_contributions=rca.shap_contributions or [],
        correlated_events=rca.correlated_events or [],
        correlated_metrics=rca.correlated_metrics or [],
        alternative_explanations=rca.alternative_explanations or [],
        recommended_action=rca.recommended_action or "Review resource allocation.",
    )
