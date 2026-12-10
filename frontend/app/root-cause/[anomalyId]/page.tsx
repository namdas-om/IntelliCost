'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { ArrowLeft, Lock } from 'lucide-react';
import PageHeader from '@/components/PageHeader';
import RcaView from '@/components/RcaView';
import { api } from '@/services/api';
import { RootCauseResult } from '@/types';
import { useAuth } from '@/contexts/AuthContext';

export default function RootCauseByIdPage() {
  const params = useParams<{ anomalyId: string }>();
  const anomalyId = params?.anomalyId || 'anom-9041';
  const { isFinOpsEngineer } = useAuth();
  const [rca, setRca] = useState<RootCauseResult | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!isFinOpsEngineer) return;
    setLoading(true);
    api
      .getRootCause(anomalyId)
      .then(setRca)
      .finally(() => setLoading(false));
  }, [anomalyId, isFinOpsEngineer]);

  if (!isFinOpsEngineer) {
    return (
      <div className="ic-card p-10 text-center space-y-3 max-w-lg mx-auto mt-10">
        <Lock className="w-8 h-8 text-[#667085] mx-auto" />
        <h2 className="text-base font-semibold text-[#202938]">FinOps Engineer Access Required</h2>
        <p className="text-xs text-[#667085]">
          Root cause telemetry & SHAP attribution are available exclusively in the FinOps Engineer Console.
        </p>
        <div className="pt-2 flex justify-center gap-2">
          <Link href="/dashboard" className="ic-btn-secondary">Back to Cost Overview</Link>
          <Link href="/auth/login" className="ic-btn-primary">Switch to FinOps Login</Link>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title={`AI Root Cause Analysis · ${anomalyId}`}
        subtitle="Correlated CloudTrail API activity, utilization metrics, and SHAP attribution."
      >
        <Link href={`/anomalies/${anomalyId}`} className="ic-btn-secondary">
          <ArrowLeft className="w-3.5 h-3.5" />
          Back to Anomaly
        </Link>
      </PageHeader>

      {loading ? (
        <div className="ic-card p-10 text-center text-xs text-[#667085]">
          Computing causal attribution & CloudTrail correlation...
        </div>
      ) : (
        rca && <RcaView rca={rca} />
      )}
    </div>
  );
}
