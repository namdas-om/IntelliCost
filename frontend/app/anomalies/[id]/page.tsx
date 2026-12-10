'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { ArrowLeft, Sparkles, Activity, CheckCircle2 } from 'lucide-react';
import PageHeader from '@/components/PageHeader';
import { StatusBadge, ToastBanner } from '@/components/ui/FinOpsPrimitives';
import { api } from '@/services/api';
import { AnomalyRecord } from '@/types';
import { useCurrency } from '@/contexts/CurrencyContext';
import { useAuth } from '@/contexts/AuthContext';
import { formatDate } from '@/utils/format';

export default function AnomalyDetailPage() {
  const params = useParams<{ id: string }>();
  const anomalyId = params?.id || '';
  const { formatCurrency } = useCurrency();
  const { isFinOpsEngineer } = useAuth();

  const [anomaly, setAnomaly] = useState<AnomalyRecord | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  useEffect(() => {
    async function load() {
      setIsLoading(true);
      try {
        const list = await api.getAnomalies();
        setAnomaly(list.find((a) => a.id === anomalyId) || null);
      } finally {
        setIsLoading(false);
      }
    }
    if (anomalyId) load();
  }, [anomalyId]);

  const handleStatusChange = async (newStatus: string) => {
    if (!anomaly) return;
    try {
      await api.updateAnomalyStatus(anomaly.id, newStatus);
      setAnomaly({ ...anomaly, status: newStatus as AnomalyRecord['status'] });
      setToastMsg(`Status updated to ${newStatus}.`);
    } catch {
      setToastMsg('Could not update status.');
    }
  };

  if (isLoading) {
    return <div className="p-8 text-xs text-[#667085]">Loading anomaly telemetry...</div>;
  }

  if (!anomaly) {
    return (
      <div className="ic-card p-8 text-center space-y-3">
        <div className="text-sm font-semibold text-[#202938]">Anomaly not found ({anomalyId})</div>
        <Link href="/anomalies" className="ic-btn-secondary inline-flex">
          <ArrowLeft className="w-3.5 h-3.5" />
          Back to Anomalies
        </Link>
      </div>
    );
  }

  const sevTone =
    anomaly.severity === 'CRITICAL'
      ? ('critical' as const)
      : anomaly.severity === 'HIGH'
      ? ('warning' as const)
      : ('info' as const);

  return (
    <div className="space-y-6">
      <PageHeader
        title={`Anomaly ${anomaly.id} · ${anomaly.service}`}
        subtitle={`Detected on resource ${anomaly.resourceId} (${anomaly.accountName})`}
      >
        <Link href="/anomalies" className="ic-btn-secondary">
          <ArrowLeft className="w-3.5 h-3.5" />
          All Anomalies
        </Link>
        {isFinOpsEngineer && (
          <Link href={`/root-cause/${anomaly.id}`} className="ic-btn-primary">
            <Sparkles className="w-3.5 h-3.5" />
            AI Root Cause Diagnosis
          </Link>
        )}
      </PageHeader>

      <ToastBanner message={toastMsg} tone="info" onClose={() => setToastMsg(null)} />

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="ic-card p-4">
          <div className="text-xs text-[#667085]">Actual Cost</div>
          <div className="text-xl font-semibold text-[#202938] tabular-nums mt-1">
            {formatCurrency(anomaly.actualCost)}
          </div>
          <div className="text-[11px] text-[#D04444] mt-1">
            +{anomaly.deviationPercentage.toFixed(1)}% above forecast
          </div>
        </div>
        <div className="ic-card p-4">
          <div className="text-xs text-[#667085]">Expected Baseline</div>
          <div className="text-xl font-semibold text-[#202938] tabular-nums mt-1">
            {formatCurrency(anomaly.expectedCost)}
          </div>
          <div className="text-[11px] text-[#667085] mt-1">
            Excess: {formatCurrency(anomaly.deviationAbsolute)}
          </div>
        </div>
        <div className="ic-card p-4">
          <div className="text-xs text-[#667085]">Ensemble Anomaly Score</div>
          <div className="text-xl font-semibold text-[#3157A4] tabular-nums mt-1">
            {(anomaly.anomalyScore * 100).toFixed(0)} / 100
          </div>
          <div className="mt-1">
            <StatusBadge label={anomaly.severity} tone={sevTone} />
          </div>
        </div>
        <div className="ic-card p-4">
          <div className="text-xs text-[#667085]">Investigation Status</div>
          <div className="mt-2">
            <StatusBadge label={anomaly.status} tone="info" />
          </div>
          <div className="text-[11px] text-[#667085] mt-2">
            Detected {formatDate(anomaly.detectedAt)}
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="ic-card p-5 space-y-4">
          <h2 className="text-sm font-semibold text-[#202938] flex items-center gap-2">
            <Activity className="w-4 h-4 text-[#3157A4]" />
            Multi-Model Ensemble Attribution
          </h2>
          <p className="text-xs text-[#667085] leading-relaxed">{anomaly.summary}</p>
          <div className="space-y-3 pt-2">
            {[
              { label: 'Isolation Forest (Scikit-learn)', val: anomaly.modelsTriggered.isolationForest },
              { label: 'Statistical IQR / Z-Score', val: anomaly.modelsTriggered.iqrStats },
              { label: 'ARIMA Forecast Residual', val: anomaly.modelsTriggered.arimaResidual },
            ].map((m) => (
              <div key={m.label} className="space-y-1 text-xs">
                <div className="flex justify-between">
                  <span className="font-medium text-[#202938]">{m.label}</span>
                  <span className="font-mono font-semibold text-[#3157A4] tabular-nums">
                    {(m.val * 100).toFixed(0)}%
                  </span>
                </div>
                <div className="h-2 rounded-full bg-slate-100 overflow-hidden">
                  <div
                    className="h-full bg-[#3157A4] rounded-full"
                    style={{ width: `${Math.min(100, Math.max(5, m.val * 100))}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="ic-card p-5 space-y-4">
          <h2 className="text-sm font-semibold text-[#202938]">Workflow Actions</h2>
          <div className="space-y-2 text-xs text-[#667085]">
            <div>
              Affected Resource:{' '}
              <Link
                href={`/resources/${anomaly.resourceId}`}
                className="font-mono text-[#3157A4] hover:underline"
              >
                {anomaly.resourceId}
              </Link>
            </div>
            <div>Account: {anomaly.accountName}</div>
          </div>
          {isFinOpsEngineer && (
            <div className="flex flex-wrap gap-2 pt-2">
              <button
                onClick={() => handleStatusChange('INVESTIGATING')}
                className="ic-btn-secondary h-8 px-3 text-xs"
              >
                Mark Investigating
              </button>
              <button
                onClick={() => handleStatusChange('RESOLVED')}
                className="ic-btn-primary h-8 px-3 text-xs"
              >
                <CheckCircle2 className="w-3.5 h-3.5" />
                Mark Resolved
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
