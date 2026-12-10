import time
from typing import List, Dict, Any
from app.ml.ensemble import EnsembleAnomalyDetector


def evaluate_anomaly_detector(
    dates: List[str],
    costs: List[float],
    ground_truth: List[bool],
    detector: EnsembleAnomalyDetector | None = None,
) -> Dict[str, Any]:
    """
    Computes empirical evaluation metrics (Precision, Recall, F1, FPR, Detection Latency)
    against labeled ground-truth data. Never fabricates metrics.
    """
    det = detector or EnsembleAnomalyDetector()
    t0 = time.perf_counter()
    predictions = det.evaluate_series(dates, costs)
    latency_ms = round((time.perf_counter() - t0) * 1000.0, 2)

    tp = fp = tn = fn = 0
    for pred, truth in zip(predictions, ground_truth):
        p = bool(pred["is_anomaly"])
        y = bool(truth)
        if p and y:
            tp += 1
        elif p and not y:
            fp += 1
        elif not p and not y:
            tn += 1
        else:
            fn += 1

    precision = tp / (tp + fp) if (tp + fp) > 0 else 0.0
    recall = tp / (tp + fn) if (tp + fn) > 0 else 0.0
    f1 = (2 * precision * recall / (precision + recall)) if (precision + recall) > 0 else 0.0
    fpr = fp / (fp + tn) if (fp + tn) > 0 else 0.0

    return {
        "total_points": len(costs),
        "true_positives": tp,
        "false_positives": fp,
        "true_negatives": tn,
        "false_negatives": fn,
        "precision": round(precision, 4),
        "recall": round(recall, 4),
        "f1_score": round(f1, 4),
        "false_positive_rate": round(fpr, 4),
        "detection_latency_ms": latency_ms,
    }
