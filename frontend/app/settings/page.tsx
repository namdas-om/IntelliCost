'use client';

import React, { useState, useEffect } from 'react';
import {
  Bell,
  Cpu,
  Save,
  CheckCircle2,
} from 'lucide-react';
import PageHeader from '@/components/PageHeader';
import { api } from '@/services/api';

export default function SettingsPage() {
  const [iqrMultiplier, setIqrMultiplier] = useState(2.0);
  const [contaminationRate, setContaminationRate] = useState(0.05);
  const [forecastHorizon, setForecastHorizon] = useState('14');
  const [slackWebhook, setSlackWebhook] = useState('');
  const [alertCritical, setAlertCritical] = useState(true);
  const [alertHigh, setAlertHigh] = useState(true);
  const [weeklyDigest, setWeeklyDigest] = useState(true);
  const [savedSuccess, setSavedSuccess] = useState(false);

  useEffect(() => {
    api.getSettings().then((cfg) => {
      if (cfg) {
        if (cfg.iqr_multiplier !== undefined) setIqrMultiplier(cfg.iqr_multiplier);
        if (cfg.contamination_rate !== undefined) setContaminationRate(cfg.contamination_rate);
        if (cfg.forecast_horizon_days !== undefined) setForecastHorizon(String(cfg.forecast_horizon_days));
        if (cfg.slack_webhook_url !== undefined && cfg.slack_webhook_url !== null) setSlackWebhook(cfg.slack_webhook_url);
        if (cfg.alert_critical !== undefined) setAlertCritical(cfg.alert_critical);
        if (cfg.alert_high !== undefined) setAlertHigh(cfg.alert_high);
        if (cfg.weekly_digest !== undefined) setWeeklyDigest(cfg.weekly_digest);
      }
    }).catch(() => {});
  }, []);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await api.updateSettings({
        iqr_multiplier: iqrMultiplier,
        contamination_rate: contaminationRate,
        forecast_horizon_days: parseInt(forecastHorizon, 10),
        slack_webhook_url: slackWebhook,
        alert_critical: alertCritical,
        alert_high: alertHigh,
        weekly_digest: weeklyDigest,
      });
      setSavedSuccess(true);
      setTimeout(() => setSavedSuccess(false), 2500);
    } catch (err) {
      console.error('Failed to save settings', err);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="FinOps Platform Settings"
        subtitle="Configure ensemble anomaly detection parameters, alert dispatch webhooks, and team roles."
      >
        {savedSuccess && (
          <div className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-50 text-emerald-700 border border-emerald-200 text-xs font-semibold">
            <CheckCircle2 className="w-4 h-4 text-emerald-600" />
            <span>Saved to Database</span>
          </div>
        )}
      </PageHeader>

      <form onSubmit={handleSave} className="space-y-6">
        <div className="rounded-lg bg-white border border-slate-200 p-6 shadow-xs space-y-4">
          <div className="border-b border-slate-100 pb-3">
            <h2 className="text-sm font-semibold text-slate-900 flex items-center gap-2">
              <Cpu className="w-4 h-4 text-blue-600" />
              Machine Learning Ensemble Anomaly Thresholds
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Tune sensitivity to control false-positive rates across billing spikes
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6 text-xs">
            <div className="space-y-2">
              <div className="flex justify-between items-center">
                <label className="font-semibold text-slate-800">
                  Statistical IQR Deviation Factor (k)
                </label>
                <span className="font-mono font-semibold text-blue-700 bg-blue-50 px-2 py-0.5 rounded border border-blue-200">
                  {iqrMultiplier.toFixed(1)}x IQR
                </span>
              </div>
              <input
                type="range"
                min="1.0"
                max="3.5"
                step="0.1"
                value={iqrMultiplier}
                onChange={(e) => setIqrMultiplier(parseFloat(e.target.value))}
                className="w-full accent-blue-600 cursor-pointer"
              />
              <p className="text-[11px] text-slate-500">
                Lower values catch smaller anomalies; 2.0x recommended for enterprise stability.
              </p>
            </div>

            <div className="space-y-2">
              <div className="flex justify-between items-center">
                <label className="font-semibold text-slate-800">
                  Isolation Forest Outlier Contamination Rate
                </label>
                <span className="font-mono font-semibold text-blue-700 bg-blue-50 px-2 py-0.5 rounded border border-blue-200">
                  {(contaminationRate * 100).toFixed(0)}%
                </span>
              </div>
              <input
                type="range"
                min="0.01"
                max="0.15"
                step="0.01"
                value={contaminationRate}
                onChange={(e) => setContaminationRate(parseFloat(e.target.value))}
                className="w-full accent-blue-600 cursor-pointer"
              />
              <p className="text-[11px] text-slate-500">
                Expected ratio of anomalies in the training population (default 5%).
              </p>
            </div>

            <div className="space-y-1.5">
              <label className="font-semibold text-slate-800 block">
                ARIMA Time-Series Lookahead Horizon
              </label>
              <select
                value={forecastHorizon}
                onChange={(e) => setForecastHorizon(e.target.value)}
                className="w-full rounded-lg bg-white border border-slate-200 p-2 text-xs text-slate-900 font-medium focus:outline-none focus:border-blue-500"
              >
                <option value="7">7 Days Ahead (Short-Term Operational)</option>
                <option value="14">14 Days Ahead (Recommended)</option>
                <option value="30">30 Days Ahead (Monthly Budget Forecasting)</option>
              </select>
            </div>

            <div className="space-y-1.5">
              <label className="font-semibold text-slate-800 block">
                Ensemble Weighting Balance
              </label>
              <div className="p-2.5 rounded-lg bg-slate-50 border border-slate-200 font-mono text-[11px] text-slate-700 space-y-0.5">
                <div>Isolation Forest: 40%</div>
                <div>Statistical IQR: 30%</div>
                <div>ARIMA Forecast Residuals: 30%</div>
              </div>
            </div>
          </div>
        </div>

        <div className="rounded-lg bg-white border border-slate-200 p-6 shadow-xs space-y-4">
          <div className="border-b border-slate-100 pb-3">
            <h2 className="text-sm font-semibold text-slate-900 flex items-center gap-2">
              <Bell className="w-4 h-4 text-blue-600" />
              FinOps Alerting & Webhooks
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Deliver immediate critical anomaly notifications to Slack or internal incident channels
            </p>
          </div>

          <div className="space-y-3.5 text-xs">
            <div className="space-y-1.5">
              <label className="font-semibold text-slate-800">Slack Incoming Webhook URL</label>
              <input
                type="text"
                value={slackWebhook}
                onChange={(e) => setSlackWebhook(e.target.value)}
                placeholder="https://hooks.slack.com/services/..."
                className="w-full rounded-lg bg-slate-50 border border-slate-200 p-2 text-xs text-slate-900 focus:outline-none focus:border-blue-500 font-mono"
              />
            </div>

            <div className="space-y-2 pt-1 font-medium">
              <label className="flex items-center gap-2 text-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={alertCritical}
                  onChange={(e) => setAlertCritical(e.target.checked)}
                  className="w-4 h-4 rounded accent-blue-600 border-slate-300 cursor-pointer"
                />
                <span>Instant alert on CRITICAL severity anomalies (&gt;300% spike)</span>
              </label>

              <label className="flex items-center gap-2 text-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={alertHigh}
                  onChange={(e) => setAlertHigh(e.target.checked)}
                  className="w-4 h-4 rounded accent-blue-600 border-slate-300 cursor-pointer"
                />
                <span>Alert on HIGH severity unattached resources</span>
              </label>

              <label className="flex items-center gap-2 text-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={weeklyDigest}
                  onChange={(e) => setWeeklyDigest(e.target.checked)}
                  className="w-4 h-4 rounded accent-blue-600 border-slate-300 cursor-pointer"
                />
                <span>Send weekly executive savings digest email</span>
              </label>
            </div>
          </div>
        </div>

        <div className="flex items-center justify-end pt-2">
          <button
            type="submit"
            className="px-5 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold shadow-xs transition-colors flex items-center gap-1.5 cursor-pointer"
          >
            <Save className="w-4 h-4" />
            <span>Save Settings</span>
          </button>
        </div>
      </form>
    </div>
  );
}
