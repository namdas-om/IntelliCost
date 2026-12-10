from app.pipelines.processor import CloudDataProcessor
from app.optimization.engine import OptimizationEngine
from app.core.database import SessionLocal, ensure_schema_compatibility
from app.synthetic.generator import SyntheticDataGenerator


def test_cloud_data_processor_12_steps():
    processor = CloudDataProcessor()
    raw_records = [
        # Duplicate pair
        {
            "date": "2026-11-01",
            "timestamp": "2026-11-01T10:00:00Z",
            "service": "ec2",
            "resource_id": "i-111",
            "region": "us-east-1",
            "actual_cost": 100.0,
            "currency": "EUR",
            "granularity": "HOURLY",
        },
        {
            "date": "2026-11-01",
            "timestamp": "2026-11-01T10:00:00Z",
            "service": "AmazonEC2",
            "resource_id": "i-111",
            "region": "us-east-1",
            "actual_cost": 100.0,
            "currency": "EUR",
            "granularity": "HOURLY",
        },
        # Unattributed Data Transfer (must keep resource_id=None)
        {
            "date": "2026-11-02",
            "timestamp": "2026-11-02T12:00:00Z",
            "service": "DataTransfer",
            "resource_id": "",
            "region": "us-west-2",
            "actual_cost": 50.0,
            "currency": "USD",
            "granularity": "DAILY",
        },
        # Credit row
        {
            "date": "2026-11-03",
            "service": "s3",
            "resource_id": "bucket-logs",
            "actual_cost": -25.0,
            "currency": "USD",
        },
    ]

    result = processor.process_records(raw_records, account_id="acc-test")
    assert result["stats"]["duplicates_removed"] == 1
    assert result["stats"]["valid"] == 3
    assert result["stats"]["unattributed_count"] == 1

    first = result["processed_records"][0]
    assert first["service"] == "Amazon EC2"
    assert first["original_currency"] == "EUR"
    assert first["currency"] == "USD"
    assert first["actual_cost"] == 108.0  # 100 EUR * 1.08

    unattrib = result["processed_records"][1]
    assert unattrib["resource_id"] is None
    assert unattrib["service"] == "AWS Data Transfer"

    credit = result["processed_records"][2]
    assert credit["cost_type"] == "CREDIT"
    assert len(result["daily_aggregates"]) == 3
    assert "rolling_7d_mean" in result["features"][0]


def test_optimization_engine_recommendations():
    ensure_schema_compatibility()
    db = SessionLocal()
    try:
        SyntheticDataGenerator(seed=42, days=90).generate_all(db)
        recs = OptimizationEngine().generate_recommendations(db, persist=False)
        action_types = {r["action_type"] for r in recs}
        assert "STOP_EC2" in action_types
        assert "MODIFY_INSTANCE_TYPE" in action_types
        assert "DELETE_EBS_VOLUME" in action_types
        assert "S3_LIFECYCLE" in action_types
        assert "RDS_RESIZE" in action_types
        assert "SAVINGS_PLAN_REVIEW" in action_types
    finally:
        db.close()
