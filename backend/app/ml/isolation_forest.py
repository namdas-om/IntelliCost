import os
from typing import List, Tuple, Optional
import joblib
import numpy as np
import pandas as pd
from sklearn.ensemble import IsolationForest


class IsolationForestDetector:
    def __init__(self, contamination: float = 0.05, random_state: int = 42):
        self.contamination = contamination
        self.random_state = random_state
        self.model = IsolationForest(
            contamination=self.contamination,
            random_state=self.random_state,
            n_estimators=100,
        )
        self.is_fitted = False

    @staticmethod
    def _build_feature_matrix(costs: List[float]) -> np.ndarray:
        s = pd.Series(costs, dtype=float)
        rolling_mean = s.rolling(window=7, min_periods=1).mean()
        rolling_std = s.rolling(window=7, min_periods=1).std().fillna(0.0)
        ratio = s / rolling_mean.replace(0.0, 1.0)
        diff = s.diff().fillna(0.0)
        return np.column_stack([s.values, rolling_mean.values, rolling_std.values, ratio.values, diff.values])

    def fit_predict(self, costs: List[float]) -> Tuple[List[bool], List[float]]:
        if len(costs) < 5:
            return [False] * len(costs), [0.0] * len(costs)

        X = self._build_feature_matrix(costs)
        self.model.fit(X)
        self.is_fitted = True

        preds = self.model.predict(X)
        is_anomaly = [bool(p == -1) for p in preds]

        scores = self.model.decision_function(X)
        min_s, max_s = float(scores.min()), float(scores.max())
        if max_s > min_s:
            norm_scores = [float((max_s - s) / (max_s - min_s)) for s in scores]
        else:
            norm_scores = [0.0] * len(scores)

        return is_anomaly, norm_scores

    def retrain(self, costs: List[float]) -> bool:
        if len(costs) < 5:
            return False
        X = self._build_feature_matrix(costs)
        self.model.fit(X)
        self.is_fitted = True
        return True

    def save(self, filepath: str) -> str:
        os.makedirs(os.path.dirname(filepath) or ".", exist_ok=True)
        joblib.dump(
            {
                "model": self.model,
                "contamination": self.contamination,
                "random_state": self.random_state,
                "is_fitted": self.is_fitted,
            },
            filepath,
        )
        return filepath

    @classmethod
    def load(cls, filepath: str) -> "IsolationForestDetector":
        payload = joblib.load(filepath)
        det = cls(
            contamination=payload["contamination"],
            random_state=payload["random_state"],
        )
        det.model = payload["model"]
        det.is_fitted = payload["is_fitted"]
        return det
