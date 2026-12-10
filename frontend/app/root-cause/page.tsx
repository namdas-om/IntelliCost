'use client';

import React, { useState, useEffect, Suspense } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { Sparkles, RefreshCw, Lock } from 'lucide-react';
import { api } from '@/services/api';
import { RootCauseResult, AnomalyRecord } from '@/types';
import RcaView from '@/components/RcaView';
import PageHeader from '@/components/PageHeader';
import { useAuth } from '@/contexts/AuthContext';

function RootCauseContent() {
  const { isFinOpsEngineer } = useAuth();
  const searchParams = useSearchParams();
  const urlAnomalyId = searchParams.get('anomalyId') || 'anom-9041';

  const [selectedAnomalyId, setSelectedAnomalyId] = useState<string>(urlAnomalyId);
  const [anomalies, setAnomalies] = useState<AnomalyRecord[]>([]);
  const [rcaResult, setRcaResult] = useState<RootCauseResult | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    if (!isFinOpsEngineer) return;
    async function loadAnomaliesAndRCA() {
      setIsLoading(true);
      try {
        const [anoms, rca] = await Promise.all([
          api.getAnomalies(),
          api.getRootCause(selectedAnomalyId),
        ]);
        setAnomalies(anoms);
        setRcaResult(rca);
      } finally {
        setIsLoading(false);
      }
    }
    loadAnomaliesAndRCA();
  }, [selectedAnomalyId, isFinOpsEngineer]);

  if (!isFinOpsEngineer) {
    return (
      <div className="ic-card p-10 text-center space-y-3 max-w-lg mx-auto mt-10">
        <Lock className="w-8 h-8 text-[#667085] mx-auto" />
        <h2 className="text-base font-semibold text-[#202938]">FinOps Engineer Access Required</h2>
        <p className="text-xs text-[#667085]">
          Root cause attribution, SHAP telemetry analysis, and CloudTrail diagnostics are restricted to the FinOps Engineer Portal.
        </p>
        <div className="pt-2 flex justify-center gap-2">
          <Link href="/dashboard" className="ic-btn-secondary">Back to Cost Overview</Link>
          <Link href="/auth/login" className="ic-btn-primary">Switch to FinOps Login</Link>
        </div>
      </div>
    );
  }

  const activeAnomaly = anomalies.find((a) => a.id === selectedAnomalyId);

  return (
    <div className="space-y-6">
      <PageHeader
        title="AI Diagnosis"
        subtitle="Structured root cause diagnostics separating verified telemetry observations from AI-generated hypotheses."
      >
        <div className="flex items-center gap-2 bg-white border border-[#E4E7EC] rounded-lg px-3 h-9 text-xs">
          <Sparkles className="w-3.5 h-3.5 text-[#3157A4]" />
          <span className="text-[#667085]">Anomaly:</span>
          <select
            value={selectedAnomalyId}
            onChange={(e) => setSelectedAnomalyId(e.target.value)}
            className="bg-transparent text-[#202938] font-medium focus:outline-none cursor-pointer"
          >
            {anomalies.map((a) => (
              <option key={a.id} value={a.id}>
                {a.id} — {a.service} (+{a.deviationPercentage.toFixed(0)}%)
              </option>
            ))}
          </select>
        </div>
      </PageHeader>

      {isLoading ? (
        <div className="ic-card p-12 text-center space-y-3">
          <RefreshCw className="w-6 h-6 text-[#3157A4] animate-spin mx-auto" />
          <p className="text-xs text-[#667085]">Correlating CloudWatch metrics, CloudTrail events, and SHAP weights...</p>
        </div>
      ) : rcaResult ? (
        <RcaView rca={rcaResult} financialImpactUsd={activeAnomaly?.deviationAbsolute || 0} />
      ) : (
        <div className="ic-card p-8 text-center text-[#667085] text-xs">
          No diagnostic results available for this anomaly.
        </div>
      )}
    </div>
  );
}

export default function RootCausePage() {
  return (
    <Suspense fallback={<div className="p-8 text-[#667085] text-xs">Loading AI Diagnosis...</div>}>
      <RootCauseContent />
    </Suspense>
  );
}
