'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { CheckCircle2, Loader2, X, Cloud, Sparkles } from 'lucide-react';
import { api } from '@/services/api';

interface CostScanModalProps {
  open: boolean;
  onClose: () => void;
  onComplete: () => void;
}

const STAGES = [
  'Connecting to AWS STS & simulated Azure / GCP / OpenStack telemetry',
  'Ingesting Cost Explorer, CUR & multi-cloud billing records',
  'Computing rolling statistical baselines & ARIMA intervals',
  'Running Isolation Forest & Z-score ensemble anomaly detection',
  'Updating SHAP & CloudTrail root cause attribution',
  'Generating right-sizing & storage lifecycle recommendations',
];

const PROVIDERS = [
  { id: 'AWS', label: 'AWS (Live / Synthetic)' },
  { id: 'AZURE', label: 'Azure (Simulated)' },
  { id: 'GCP', label: 'GCP (Simulated)' },
  { id: 'OPENSTACK', label: 'OpenStack (Simulated)' },
];

export default function CostScanModal({ open, onClose, onComplete }: CostScanModalProps) {
  const [stageIndex, setStageIndex] = useState(0);
  const [done, setDone] = useState(false);
  const [summary, setSummary] = useState<{ anomalies: number; recommendations: number } | null>(null);

  useEffect(() => {
    if (!open) {
      setStageIndex(0);
      setDone(false);
      setSummary(null);
      return;
    }

    let cancelled = false;
    const stepTimer = setInterval(() => {
      setStageIndex((prev) => (prev < STAGES.length - 1 ? prev + 1 : prev));
    }, 380);

    async function runScan() {
      try {
        const [anomRes, recRes] = await Promise.all([
          api.evaluateAnomalies().catch(() => null),
          api.generateRecommendations().catch(() => null),
        ]);
        const [anoms, recs] = await Promise.all([
          api.getAnomalies().catch(() => []),
          api.getRecommendations().catch(() => []),
        ]);
        if (!cancelled) {
          setStageIndex(STAGES.length - 1);
          setSummary({
            anomalies: Array.isArray(anomRes?.anomalies) ? anomRes.anomalies.length : anoms.length,
            recommendations: Array.isArray(recRes?.recommendations) ? recRes.recommendations.length : recs.length,
          });
          setDone(true);
          onComplete();
        }
      } catch {
        if (!cancelled) {
          setDone(true);
          onComplete();
        }
      }
    }

    runScan();
    return () => {
      cancelled = true;
      clearInterval(stepTimer);
    };
  }, [open]);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/45">
      <div className="w-full max-w-lg rounded-lg bg-white border border-[#E4E7EC] shadow-xl overflow-hidden">
        <div className="px-5 py-4 border-b border-[#E4E7EC] flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-[#3157A4]" />
            <h2 className="text-sm font-semibold text-[#202938]">
              IntelliCost Multi-Cloud AI Cost Scan
            </h2>
          </div>
          <button
            onClick={onClose}
            className="p-1 rounded text-[#667085] hover:text-[#202938] hover:bg-slate-100 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-5 text-xs">
          {/* Cloud Provider Status Strip */}
          <div className="grid grid-cols-2 gap-2">
            {PROVIDERS.map((p, idx) => {
              const completed = done || stageIndex > idx;
              return (
                <div
                  key={p.id}
                  className="p-2.5 rounded-lg bg-[#F7F8FA] border border-[#E4E7EC] flex items-center justify-between"
                >
                  <div className="flex items-center gap-2">
                    <Cloud className="w-3.5 h-3.5 text-[#3157A4]" />
                    <span className="font-medium text-[#202938]">{p.label}</span>
                  </div>
                  {completed ? (
                    <CheckCircle2 className="w-3.5 h-3.5 text-[#16845B]" />
                  ) : (
                    <Loader2 className="w-3.5 h-3.5 text-[#3157A4] animate-spin" />
                  )}
                </div>
              );
            })}
          </div>

          {/* Pipeline Stages */}
          <div className="space-y-2">
            {STAGES.map((label, idx) => {
              const isFinished = done || idx < stageIndex;
              const isActive = !done && idx === stageIndex;
              return (
                <div key={label} className="flex items-center gap-2.5">
                  {isFinished ? (
                    <CheckCircle2 className="w-4 h-4 text-[#16845B] shrink-0" />
                  ) : isActive ? (
                    <Loader2 className="w-4 h-4 text-[#3157A4] animate-spin shrink-0" />
                  ) : (
                    <span className="w-4 h-4 rounded-full border border-[#CBD5E1] shrink-0" />
                  )}
                  <span className={isFinished || isActive ? 'text-[#202938] font-medium' : 'text-[#98A2B3]'}>
                    {label}
                  </span>
                </div>
              );
            })}
          </div>

          {done && summary && (
            <div className="p-3.5 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-900 flex items-center justify-between">
              <div>
                <div className="font-semibold">Scan & Pipeline Completed</div>
                <div className="text-[11px] text-emerald-800 mt-0.5">
                  Evaluated {summary.anomalies} anomalies & {summary.recommendations} optimization actions.
                </div>
              </div>
              <div className="flex items-center gap-2">
                <Link href="/anomalies" onClick={onClose} className="ic-btn-secondary h-7 px-2.5 text-[11px]">
                  Anomalies
                </Link>
                <Link href="/recommendations" onClick={onClose} className="ic-btn-primary h-7 px-2.5 text-[11px]">
                  Optimize
                </Link>
              </div>
            </div>
          )}
        </div>

        <div className="px-5 py-3 bg-[#F7F8FA] border-t border-[#E4E7EC] flex justify-end">
          <button onClick={onClose} className="ic-btn-secondary h-8 px-3 text-xs">
            {done ? 'Done' : 'Run in Background'}
          </button>
        </div>
      </div>
    </div>
  );
}
