from typing import List, Tuple
import numpy as np
import pandas as pd


class StatisticalDetector:
    def __init__(self, iqr_multiplier: float = 2.0, z_threshold: float = 2.8, rolling_window: int = 7):
        self.iqr_multiplier = iqr_multiplier
        self.z_threshold = z_threshold
        self.rolling_window = rolling_window

    def detect_iqr(self, costs: List[float]) -> Tuple[List[bool], List[float]]:
        if len(costs) < 4:
            return [False] * len(costs), [0.0] * len(costs)

        arr = np.array(costs, dtype=float)
        q25, q75 = np.percentile(arr, 25), np.percentile(arr, 75)
        iqr = q75 - q25
        upper_bound = q75 + (self.iqr_multiplier * iqr)

        is_anomaly: List[bool] = []
        scores: List[float] = []
        for val in costs:
            if val > upper_bound and iqr > 0:
                is_anomaly.append(True)
                dist = (val - upper_bound) / (iqr * self.iqr_multiplier)
                scores.append(min(1.0, 0.5 + (dist * 0.5)))
            else:
                is_anomaly.append(False)
                scores.append(0.0)

        return is_anomaly, scores

    def detect_zscore(self, costs: List[float]) -> Tuple[List[bool], List[float]]:
        if len(costs) < 4:
            return [False] * len(costs), [0.0] * len(costs)

        arr = np.array(costs, dtype=float)
        mean = np.mean(arr)
        std = np.std(arr)

        if std == 0:
            return [False] * len(costs), [0.0] * len(costs)

        z_scores = (arr - mean) / std
        is_anomaly = [bool(z > self.z_threshold) for z in z_scores]
        normalized_scores = [min(1.0, max(0.0, float(z) / (self.z_threshold * 1.5))) for z in z_scores]

        return is_anomaly, normalized_scores

    def detect_rolling(self, costs: List[float]) -> Tuple[List[bool], List[float], List[float]]:
        """Computes rolling moving average baseline and flags sudden spikes relative to local window."""
        if len(costs) < 4:
            return [False] * len(costs), [0.0] * len(costs), list(costs)

        s = pd.Series(costs, dtype=float)
        rolling_mean = s.shift(1).rolling(window=self.rolling_window, min_periods=2).mean().bfill()
        rolling_std = s.shift(1).rolling(window=self.rolling_window, min_periods=2).std().bfill().replace(0.0, 1.0)

        z = (s - rolling_mean) / rolling_std
        is_anomaly = [bool(val > self.z_threshold) for val in z]
        scores = [min(1.0, max(0.0, float(val) / (self.z_threshold * 1.5))) for val in z]
        return is_anomaly, scores, [float(v) for v in rolling_mean.tolist()]
