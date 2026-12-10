'use client';

import React from 'react';
import Link from 'next/link';
import {
  CheckCircle2,
  Clock,
  User,
  Sparkles,
  TrendingDown,
  Layers,
  ArrowRight,
  AlertCircle,
} from 'lucide-react';
import { RootCauseResult } from '@/types';
import { StatusBadge } from '@/components/ui/FinOpsPrimitives';
import { useCurrency } from '@/contexts/CurrencyContext';

interface RcaViewProps {
  rca: RootCauseResult;
  financialImpactUsd?: number;
}

export default function RcaView({ rca, financialImpactUsd = 0 }: RcaViewProps) {
  const { formatCurrency } = useCurrency();

  return (
    <div className="space-y-6">
      {/* Structured Header: Summary + Financial Impact + Confidence */}
      <div className="ic-card p-6 space-y-5">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 border-b border-[#E4E7EC] pb-4">
          <div className="space-y-1.5">
            <div className="flex items-center gap-2">
              <StatusBadge label="AI-Generated Hypothesis" tone="info" />
              <span className="text-xs text-[#667085] font-mono">
                Anomaly Ref: {rca.anomalyId} · Category: {rca.category}
              </span>
            </div>
            <h2 className="text-lg font-semibold text-[#202938]">{rca.probableCause}</h2>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            {financialImpactUsd > 0 && (
              <div className="px-4 py-2 rounded-lg bg-[#F7F8FA] border border-[#E4E7EC] text-right">
                <div className="text-[11px] text-[#667085]">Financial Impact</div>
                <div className="text-sm font-semibold text-[#D04444] tabular-nums">
                  +{formatCurrency(financialImpactUsd)}
                </div>
              </div>
            )}

            <div className="flex items-center gap-2.5 bg-[#F7F8FA] border border-[#E4E7EC] px-4 py-2 rounded-lg">
              <div className="text-right">
                <div className="text-[11px] text-[#667085]">Model Confidence</div>
                <div className="text-sm font-semibold text-[#202938] tabular-nums">
                  {(rca.confidenceScore * 100).toFixed(0)}%
                </div>
              </div>
              <CheckCircle2 className="w-4 h-4 text-[#16845B]" />
            </div>
          </div>
        </div>

        {/* Affected Services & Resource Metadata */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
          <div className="p-3 rounded-lg bg-[#F7F8FA] border border-[#E4E7EC]">
            <span className="text-[#667085] block mb-0.5">Affected Resource</span>
            <span className="font-mono font-semibold text-[#202938] break-all">
              {rca.affectedResource.id}
            </span>
          </div>
          <div className="p-3 rounded-lg bg-[#F7F8FA] border border-[#E4E7EC]">
            <span className="text-[#667085] block mb-0.5">Affected Service</span>
            <span className="font-semibold text-[#202938]">{rca.affectedResource.type}</span>
          </div>
          <div className="p-3 rounded-lg bg-[#F7F8FA] border border-[#E4E7EC]">
            <span className="text-[#667085] block mb-0.5">Region & Tags</span>
            <span className="font-medium text-[#202938]">
              {rca.affectedResource.region} ·{' '}
              {Object.entries(rca.affectedResource.tags || {})
                .map(([k, v]) => `${k}=${v}`)
                .join(', ') || 'untagged'}
            </span>
          </div>
        </div>
      </div>

      {/* Explicit Separation: Verified Observations vs AI Hypotheses */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Verified Telemetry Observations */}
        <div className="ic-card p-5 space-y-4">
          <div className="flex items-center justify-between border-b border-[#E4E7EC] pb-3">
            <h3 className="text-sm font-semibold text-[#202938] flex items-center gap-2">
              <Layers className="w-4 h-4 text-[#16845B]" />
              Verified Telemetry & Billing Observations
            </h3>
            <StatusBadge label="Verified Data" tone="success" />
          </div>

          <div className="space-y-2.5 text-xs">
            {rca.supportingEvidence.map((item, idx) => (
              <div
                key={idx}
                className="flex items-start gap-2.5 p-3 rounded-lg bg-[#F7F8FA] border border-[#E4E7EC] text-[#202938]"
              >
                <CheckCircle2 className="w-3.5 h-3.5 text-[#16845B] mt-0.5 shrink-0" />
                <span className="leading-relaxed">{item}</span>
              </div>
            ))}
          </div>

          <div className="pt-2 border-t border-[#E4E7EC] space-y-2">
            <div className="text-xs font-semibold text-[#202938] flex items-center gap-1.5">
              <Clock className="w-3.5 h-3.5 text-[#667085]" />
              Correlated CloudTrail Events
            </div>
            {rca.correlatedEvents.length === 0 ? (
              <div className="text-xs text-[#98A2B3] py-2">No CloudTrail events matched this window.</div>
            ) : (
              rca.correlatedEvents.map((evt, idx) => (
                <div key={idx} className="p-3 rounded-lg bg-[#F7F8FA] border border-[#E4E7EC] space-y-1 text-xs">
                  <div className="flex items-center justify-between">
                    <span className="font-mono font-semibold text-[#3157A4]">{evt.eventName}</span>
                    <span className="text-[11px] font-mono text-[#667085]">{evt.timestamp}</span>
                  </div>
                  <div className="text-[#667085]">{evt.details}</div>
                  <div className="text-[11px] text-[#98A2B3] flex items-center gap-1 font-mono">
                    <User className="w-3 h-3" />
                    {evt.userIdentity}
                  </div>
                </div>
              ))
            )}
          </div>
        </div>

        {/* AI-Generated Hypotheses & SHAP Feature Weights */}
        <div className="ic-card p-5 space-y-4 flex flex-col justify-between">
          <div className="space-y-4">
            <div className="flex items-center justify-between border-b border-[#E4E7EC] pb-3">
              <h3 className="text-sm font-semibold text-[#202938] flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-[#3157A4]" />
                AI Attribution & Alternative Hypotheses
              </h3>
              <StatusBadge label="AI Model Output" tone="info" />
            </div>

            <div className="space-y-3">
              {rca.shapContributions.map((shap) => (
                <div key={shap.feature} className="space-y-1">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-mono text-[#202938] font-medium">{shap.feature}</span>
                    <span className="font-mono text-[#3157A4] font-semibold tabular-nums">
                      +{(shap.importance * 100).toFixed(1)}% weight
                    </span>
                  </div>
                  <div className="w-full h-1.5 rounded-full bg-slate-100 overflow-hidden">
                    <div
                      className="h-full rounded-full bg-[#3157A4]"
                      style={{ width: `${Math.min(100, shap.importance * 160)}%` }}
                    />
                  </div>
                  <p className="text-[11px] text-[#667085]">{shap.description}</p>
                </div>
              ))}
            </div>

            <div className="p-3.5 rounded-lg bg-blue-50/60 border border-blue-200 text-xs space-y-1">
              <div className="font-semibold text-[#3157A4] flex items-center gap-1.5">
                <TrendingDown className="w-3.5 h-3.5" />
                Recommended Next Action
              </div>
              <p className="text-[#202938] leading-relaxed">{rca.recommendedAction}</p>
            </div>

            <div className="space-y-1.5 text-xs">
              <div className="font-semibold text-[#202938] flex items-center gap-1.5">
                <AlertCircle className="w-3.5 h-3.5 text-[#D99A24]" />
                Alternative Explanations Evaluated
              </div>
              {rca.alternativeExplanations.map((alt, idx) => (
                <div key={idx} className="text-[#667085] pl-1">
                  • {alt}
                </div>
              ))}
            </div>
          </div>

          <div className="pt-4 border-t border-[#E4E7EC]">
            <Link href="/recommendations" className="ic-btn-primary w-full">
              <span>Review Optimization Recommendations</span>
              <ArrowRight className="w-4 h-4" />
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
