import os
import tempfile
from app.ml.isolation_forest import IsolationForestDetector
from app.ml.statistical import StatisticalDetector
from app.ml.arima import ArimaForecaster
from app.ml.ensemble import EnsembleAnomalyDetector
from app.ml.evaluation import evaluate_anomaly_detector
from app.ml.root_cause import RootCauseAnalyzer
from app.synthetic.generator import SyntheticDataGenerator


def test_isolation_forest_spike_save_and_load():
    costs = [100.0 + (i % 5) for i in range(25)]
    costs[12] = 1850.0

    detector = IsolationForestDetector(contamination=0.08)
    is_anomaly, scores = detector.fit_predict(costs)
    assert bool(is_anomaly[12]) is True
    assert scores[12] > scores[0]

    with tempfile.TemporaryDirectory() as tmpdir:
        model_path = os.path.join(tmpdir, "if_model.joblib")
        detector.save(model_path)
        loaded = IsolationForestDetector.load(model_path)
        assert loaded.is_fitted is True
        assert loaded.retrain(costs) is True


def test_statistical_iqr_zscore_and_rolling():
    costs = [50.0, 52.0, 48.0, 55.0, 49.0, 51.0, 53.0, 50.0, 48.0, 520.0]
    detector = StatisticalDetector(iqr_multiplier=2.0, z_threshold=2.2)

    is_anom_iqr, scores_iqr = detector.detect_iqr(costs)
    assert bool(is_anom_iqr[-1]) is True
    assert scores_iqr[-1] > 0.8
    assert bool(is_anom_iqr[0]) is False

    is_anom_z, _ = detector.detect_zscore(costs)
    assert bool(is_anom_z[-1]) is True

    is_anom_roll, _, baseline = detector.detect_rolling(costs)
    assert bool(is_anom_roll[-1]) is True
    assert len(baseline) == len(costs)


def test_arima_forecaster_and_short_series_fallback():
    costs = [1000.0 + (i * 10) for i in range(20)]
    forecaster = ArimaForecaster()
    res = forecaster.forecast_and_detect(costs, forecast_steps=7)
    assert len(res["forecast_mean"]) == 7
    assert res["forecast_upper"][0] >= res["forecast_lower"][0]

    # Short history fallback (<7 datapoints)
    short_res = forecaster.forecast_and_detect([100.0, 105.0, 102.0], forecast_steps=5)
    assert short_res["model_used"] == "MovingAverageFallback"
    assert len(short_res["forecast_mean"]) == 5


def test_ensemble_evaluation_and_benchmark_metrics():
    gen = SyntheticDataGenerator(seed=42, days=90)
    dates, costs, ground_truth, _ = gen.generate_labeled_benchmark()
    metrics = evaluate_anomaly_detector(dates, costs, ground_truth)

    assert metrics["total_points"] == 90
    assert metrics["true_positives"] >= 3
    assert metrics["precision"] >= 0.5
    assert metrics["recall"] >= 0.75
    assert metrics["false_positive_rate"] <= 0.1
    assert metrics["detection_latency_ms"] >= 0.0


def test_root_cause_analyzer_evidence_and_unknown_fallback():
    analyzer = RootCauseAnalyzer()

    # Clear idle EC2 evidence
    ec2_rca = analyzer.analyze(
        service="Amazon EC2",
        resource_id="i-testidle",
        actual_cost=650.0,
        expected_cost=80.0,
        metrics=[
            {"metric_name": "CPUUtilization", "value": 0.4, "timestamp": "2026-11-01T00:00:00", "is_available": True},
            {"metric_name": "CPUUtilization", "value": 0.3, "timestamp": "2026-11-01T04:00:00", "is_available": True},
            {"metric_name": "NetworkOut", "value": 0.02, "timestamp": "2026-11-01T04:00:00", "is_available": True},
        ],
    )
    assert ec2_rca["category"] == "IDLE_RESOURCE"
    assert ec2_rca["confidence_score"] >= 0.85

    # Insufficient telemetry -> UNKNOWN
    unknown_rca = analyzer.analyze(
        service="Amazon EC2",
        resource_id="i-notelemetry",
        actual_cost=115.0,
        expected_cost=100.0,
        metrics=[],
        events=[],
    )
    assert unknown_rca["category"] == "UNKNOWN"
    assert unknown_rca["confidence_score"] < 0.5
