import datetime
from typing import List, Dict, Any
import numpy as np
from app.ml.isolation_forest import IsolationForestDetector
from app.ml.statistical import StatisticalDetector
from app.ml.arima import ArimaForecaster


class EnsembleAnomalyDetector:
    """
    Combines Isolation Forest, Statistical (IQR + Z-score + Rolling), and ARIMA residuals
    with configurable weights and day-of-week seasonality adjustment so regular
    weekday workload peaks are not misclassified as anomalies.
    """

    def __init__(
        self,
        weight_if: float = 0.40,
        weight_iqr: float = 0.30,
        weight_arima: float = 0.30,
        iqr_multiplier: float = 2.0,
        contamination: float = 0.05,
    ):
        total_w = (weight_if + weight_iqr + weight_arima) or 1.0
        self.w_if = weight_if / total_w
        self.w_iqr = weight_iqr / total_w
        self.w_arima = weight_arima / total_w
        self.if_detector = IsolationForestDetector(contamination=contamination)
        self.stat_detector = StatisticalDetector(iqr_multiplier=iqr_multiplier)
        self.arima_forecaster = ArimaForecaster()

    @staticmethod
    def _weekday_seasonal_factors(dates: List[str], costs: List[float]) -> Dict[int, float]:
        if len(dates) < 14:
            return {}
        buckets: Dict[int, List[float]] = {d: [] for d in range(7)}
        for d_str, c in zip(dates, costs):
            try:
                wd = datetime.datetime.strptime(d_str[:10], "%Y-%m-%d").weekday()
                buckets[wd].append(float(c))
            except ValueError:
                continue
        overall_med = float(np.median(costs)) if costs else 1.0
        if overall_med <= 0:
            return {}
        factors: Dict[int, float] = {}
        for wd, vals in buckets.items():
            if vals:
                factors[wd] = max(0.6, min(1.4, float(np.median(vals)) / overall_med))
        return factors

    def evaluate_series(self, dates: List[str], costs: List[float]) -> List[Dict[str, Any]]:
        n = len(costs)
        if n == 0:
            return []

        seasonal_factors = self._weekday_seasonal_factors(dates, costs)

        _, if_scores = self.if_detector.fit_predict(costs)
        _, iqr_scores = self.stat_detector.detect_iqr(costs)
        _, z_scores = self.stat_detector.detect_zscore(costs)
        _, roll_scores, roll_baseline = self.stat_detector.detect_rolling(costs)

        arima_res = self.arima_forecaster.forecast_and_detect(costs, dates=dates)
        arima_scores = arima_res["anomaly_scores"]
        expected_costs = arima_res["in_sample_expected"]

        results: List[Dict[str, Any]] = []
        for i in range(n):
            c_actual = float(costs[i])
            raw_expected = expected_costs[i] if i < len(expected_costs) else roll_baseline[i]

            # Apply seasonal adjustment if available
            wd_factor = 1.0
            if seasonal_factors:
                try:
                    wd = datetime.datetime.strptime(dates[i][:10], "%Y-%m-%d").weekday()
                    wd_factor = seasonal_factors.get(wd, 1.0)
                except ValueError:
                    wd_factor = 1.0

            c_expected = max(1.0, (0.65 * raw_expected + 0.35 * roll_baseline[i]) * (0.5 + 0.5 * wd_factor))

            s_if = if_scores[i] if i < len(if_scores) else 0.0
            s_iqr = max(iqr_scores[i], 0.8 * z_scores[i], 0.8 * roll_scores[i])
            s_arima = arima_scores[i] if i < len(arima_scores) else 0.0

            ensemble_score = (self.w_if * s_if) + (self.w_iqr * s_iqr) + (self.w_arima * s_arima)

            dev_abs = c_actual - c_expected
            dev_pct = ((c_actual - c_expected) / c_expected) * 100.0

            # Avoid blindly flagging small upward drift (<35%) or negative dips unless severe drop
            is_spike = (ensemble_score >= 0.55 and abs(dev_pct) >= 35.0) or (dev_pct >= 80.0 and s_iqr > 0.3)
            is_drop = dev_pct <= -60.0 and s_if >= 0.65
            is_anomaly = bool(is_spike or is_drop)

            if ensemble_score >= 0.85 or dev_pct >= 300.0:
                severity = "CRITICAL"
            elif ensemble_score >= 0.70 or dev_pct >= 120.0:
                severity = "HIGH"
            elif ensemble_score >= 0.50 or dev_pct >= 50.0 or is_drop:
                severity = "MEDIUM"
            else:
                severity = "LOW"

            results.append(
                {
                    "date": dates[i],
                    "actual_cost": round(c_actual, 2),
                    "expected_cost": round(c_expected, 2),
                    "deviation_absolute": round(dev_abs, 2),
                    "deviation_percentage": round(dev_pct, 1),
                    "anomaly_score": round(ensemble_score, 3),
                    "severity": severity,
                    "is_anomaly": is_anomaly,
                    "models_triggered": {
                        "isolation_forest": round(s_if, 3),
                        "iqr_stats": round(s_iqr, 3),
                        "arima_residual": round(s_arima, 3),
                        "z_score": round(z_scores[i], 3),
                    },
                }
            )

        return results
