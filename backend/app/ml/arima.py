from typing import List, Dict, Any, Tuple
import warnings
import numpy as np
import pandas as pd

warnings.filterwarnings("ignore")

try:
    from statsmodels.tsa.arima.model import ARIMA
    HAS_STATSMODELS = True
except ImportError:
    HAS_STATSMODELS = False

try:
    from prophet import Prophet
    HAS_PROPHET = True
except ImportError:
    HAS_PROPHET = False


class ArimaForecaster:
    def __init__(self, order: Tuple[int, int, int] = (1, 1, 1)):
        self.order = order

    def forecast_and_detect(
        self,
        costs: List[float],
        forecast_steps: int = 14,
        dates: List[str] | None = None,
        use_prophet: bool = False,
    ) -> Dict[str, Any]:
        """
        Fits ARIMA (or optional Prophet when requested and installed) on historical costs,
        producing baseline expected values, 85% prediction intervals, and residual anomaly scores.
        Gracefully falls back for short history (<7 points).
        """
        n = len(costs)
        if use_prophet and HAS_PROPHET and dates and n >= 14:
            try:
                return self._prophet_forecast(dates, costs, forecast_steps)
            except Exception:
                pass

        if n < 7 or not HAS_STATSMODELS:
            return self._fallback_moving_average(costs, forecast_steps)

        try:
            series = pd.Series(costs, dtype=float)
            model = ARIMA(series, order=self.order)
            fitted = model.fit()

            fitted_vals = [max(0.0, float(v)) for v in fitted.fittedvalues.tolist()]
            # Replace initial differencing transient at index 0 with actual or median
            if len(fitted_vals) > 1 and fitted_vals[0] == 0.0 and costs[0] > 0:
                fitted_vals[0] = float(np.median(costs[: min(5, len(costs))]))

            residuals = [abs(float(costs[i]) - fitted_vals[i]) for i in range(n)]
            # Robust scale using MAD to resist contamination by large anomalies
            med_res = float(np.median(residuals)) if residuals else 1.0
            mad_std = 1.4826 * float(np.median([abs(r - med_res) for r in residuals])) if residuals else 1.0
            res_std = max(mad_std, float(np.std(residuals)) * 0.5, 1.0)

            forecast_res = fitted.get_forecast(steps=forecast_steps)
            forecast_mean = forecast_res.predicted_mean.tolist()
            conf_int = forecast_res.conf_int(alpha=0.15)

            lower_bounds = conf_int.iloc[:, 0].tolist()
            upper_bounds = conf_int.iloc[:, 1].tolist()

            is_anomaly = [r > (2.5 * res_std) for r in residuals]
            anomaly_scores = [min(1.0, float(r / (3.5 * res_std))) for r in residuals]

            return {
                "model_used": "ARIMA",
                "in_sample_expected": fitted_vals,
                "residuals": residuals,
                "is_anomaly": is_anomaly,
                "anomaly_scores": anomaly_scores,
                "forecast_mean": [max(0.0, float(v)) for v in forecast_mean],
                "forecast_lower": [max(0.0, float(v)) for v in lower_bounds],
                "forecast_upper": [max(0.0, float(v)) for v in upper_bounds],
            }
        except Exception:
            return self._fallback_moving_average(costs, forecast_steps)

    def _prophet_forecast(self, dates: List[str], costs: List[float], steps: int) -> Dict[str, Any]:
        df = pd.DataFrame({"ds": pd.to_datetime(dates), "y": costs})
        m = Prophet(daily_seasonality=False, weekly_seasonality=True, interval_width=0.85)
        m.fit(df)
        future = m.make_future_dataframe(periods=steps)
        fcst = m.predict(future)
        in_sample = fcst.iloc[: len(costs)]
        out_sample = fcst.iloc[len(costs) :]
        expected = [max(0.0, float(v)) for v in in_sample["yhat"].tolist()]
        residuals = [abs(costs[i] - expected[i]) for i in range(len(costs))]
        res_std = max(float(np.std(residuals)), 1.0)
        return {
            "model_used": "Prophet",
            "in_sample_expected": expected,
            "residuals": residuals,
            "is_anomaly": [r > (2.5 * res_std) for r in residuals],
            "anomaly_scores": [min(1.0, float(r / (3.5 * res_std))) for r in residuals],
            "forecast_mean": [max(0.0, float(v)) for v in out_sample["yhat"].tolist()],
            "forecast_lower": [max(0.0, float(v)) for v in out_sample["yhat_lower"].tolist()],
            "forecast_upper": [max(0.0, float(v)) for v in out_sample["yhat_upper"].tolist()],
        }

    def _fallback_moving_average(self, costs: List[float], steps: int) -> Dict[str, Any]:
        avg = float(np.mean(costs)) if costs else 1000.0
        std = float(np.std(costs)) if len(costs) > 1 else avg * 0.1
        if std == 0:
            std = max(avg * 0.1, 1.0)

        fitted = [avg] * len(costs)
        residuals = [abs(c - avg) for c in costs]
        is_anomaly = [r > (2.0 * std) for r in residuals]
        anomaly_scores = [min(1.0, float(r / (2.5 * std))) for r in residuals]

        return {
            "model_used": "MovingAverageFallback",
            "in_sample_expected": fitted,
            "residuals": residuals,
            "is_anomaly": is_anomaly,
            "anomaly_scores": anomaly_scores,
            "forecast_mean": [avg] * steps,
            "forecast_lower": [max(0.0, avg - (1.5 * std))] * steps,
            "forecast_upper": [avg + (1.5 * std)] * steps,
        }
