from typing import List, Optional
import uuid
from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session
from app.core.database import get_db
from app.ml.ensemble import EnsembleAnomalyDetector
from app.ml.evaluation import evaluate_anomaly_detector
from app.models import UsageMetric, ModelVersion, utcnow
from app.schemas import UsageMetricResponse
from app.synthetic.generator import SyntheticDataGenerator
from app.workers.scheduler import worker_manager

router = APIRouter(prefix="/metrics", tags=["Telemetry, Workers & ML Metrics"])


@router.get("/usage", response_model=List[UsageMetricResponse])
def get_usage_metrics(
    resource_id: Optional[str] = Query(None),
    metric_name: Optional[str] = Query(None),
    limit: int = Query(100, le=500),
    db: Session = Depends(get_db),
):
    query = db.query(UsageMetric)
    if resource_id:
        query = query.filter(UsageMetric.resource_id == resource_id)
    if metric_name:
        query = query.filter(UsageMetric.metric_name == metric_name)
    return query.order_by(UsageMetric.timestamp.desc()).limit(limit).all()


@router.get("/workers")
def get_worker_health():
    return {
        "workers": worker_manager.get_worker_statuses(),
        "total_workers": len(worker_manager.workers),
        "healthy_workers": sum(1 for w in worker_manager.workers.values() if w["status"] == "HEALTHY"),
    }


@router.get("/models")
def list_model_versions(db: Session = Depends(get_db)):
    versions = db.query(ModelVersion).order_by(ModelVersion.trained_at.desc()).all()
    return [
        {
            "id": v.id,
            "model_name": v.model_name,
            "version": v.version,
            "parameters": v.parameters,
            "metrics": v.metrics,
            "trained_at": v.trained_at,
            "is_active": v.is_active,
        }
        for v in versions
    ]


@router.post("/models/evaluate")
def evaluate_ensemble_on_benchmark(seed: int = 42, days: int = 90, db: Session = Depends(get_db)):
    """
    Runs empirical Precision, Recall, F1, False-Positive Rate, and Latency evaluation
    against labeled synthetic FinOps anomaly scenarios and persists ModelVersion metrics.
    """
    gen = SyntheticDataGenerator(seed=seed, days=days)
    dates, costs, ground_truth, scenarios = gen.generate_labeled_benchmark()
    detector = EnsembleAnomalyDetector()
    metrics = evaluate_anomaly_detector(dates, costs, ground_truth, detector=detector)

    mv = ModelVersion(
        id=f"mv-{uuid.uuid4().hex[:8]}",
        model_name="Ensemble(IF+IQR+ARIMA)",
        version=f"eval-{days}d-seed{seed}",
        parameters={
            "w_if": detector.w_if,
            "w_iqr": detector.w_iqr,
            "w_arima": detector.w_arima,
        },
        metrics=metrics,
        trained_at=utcnow(),
        is_active=True,
    )
    db.add(mv)
    db.commit()

    return {"model_version_id": mv.id, "benchmark_days": days, "metrics": metrics}
