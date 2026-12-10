from typing import List, Optional
from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session
from app.core.database import get_db
from app.models import Recommendation
from app.optimization.engine import OptimizationEngine
from app.schemas import RecommendationResponse

router = APIRouter(prefix="/recommendations", tags=["Optimization Recommendations"])


@router.get("", response_model=List[RecommendationResponse])
def get_recommendations(
    status: Optional[str] = Query(None),
    service: Optional[str] = Query(None),
    db: Session = Depends(get_db),
):
    query = db.query(Recommendation)
    if status and status != "ALL":
        query = query.filter(Recommendation.status == status)
    if service and service != "ALL":
        query = query.filter(Recommendation.service == service)

    recs = query.order_by(Recommendation.estimated_monthly_savings.desc()).all()
    results = []
    for r in recs:
        acc_name = r.account.name if r.account else "AWS Production"
        results.append(
            RecommendationResponse(
                id=r.id,
                anomaly_id=r.anomaly_id,
                account_id=r.account_id,
                account_name=acc_name,
                service=r.service,
                resource_id=r.resource_id,
                resource_type=r.resource_type,
                title=r.title,
                description=r.description,
                evidence=r.evidence,
                proposed_action=r.proposed_action,
                action_type=r.action_type,
                estimated_monthly_savings=r.estimated_monthly_savings,
                estimated_annual_savings=r.estimated_annual_savings,
                confidence=r.confidence,
                risk=r.risk,
                performance_impact=r.performance_impact,
                status=r.status,
                recovery_strategy=r.recovery_strategy,
                pricing_assumptions=r.pricing_assumptions or {},
                current_configuration=r.current_configuration or {},
                target_configuration=r.target_configuration or {},
                created_at=r.created_at,
            )
        )
    return results


@router.post("/generate")
def run_optimization_engine(db: Session = Depends(get_db)):
    """Runs the rule-based & telemetry-driven OptimizationEngine across monitored resources."""
    engine = OptimizationEngine()
    generated = engine.generate_recommendations(db, persist=True)
    created_count = sum(1 for item in generated if item["status"] == "created")
    return {
        "status": "success",
        "total_evaluated_opportunities": len(generated),
        "new_recommendations_created": created_count,
    }
