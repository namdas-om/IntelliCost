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
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 border-b border-[#E2E8F0] pb-4">
          <div className="space-y-1.5">
            <div className="flex items-center gap-2">
              <StatusBadge label="AI-Generated Hypothesis" tone="info" />
              <span className="text-xs text-[#64748B] font-mono">
                Anomaly Ref: {rca.anomalyId} · Category: {rca.category}
              </span>
            </div>
            <h2 className="text-lg font-semibold text-[#172033]">{rca.probableCause}</h2>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            {financialImpactUsd > 0 && (
              <div className="px-4 py-2 rounded-lg bg-[#F8FAFC] border border-[#E2E8F0] text-right">
                <div className="text-[11px] text-[#64748B]">Financial Impact</div>
                <div className="text-sm font-semibold text-[#DC2626] tabular-nums">
                  +{formatCurrency(financialImpactUsd)}
                </div>
              </div>
            )}

            <div className="flex items-center gap-2.5 bg-[#F8FAFC] border border-[#E2E8F0] px-4 py-2 rounded-lg">
              <div className="text-right">
                <div className="text-[11px] text-[#64748B]">Model Confidence</div>
                <div className="text-sm font-semibold text-[#172033] tabular-nums">
                  {(rca.confidenceScore * 100).toFixed(0)}%
                </div>
              </div>
              <CheckCircle2 className="w-4 h-4 text-[#16A34A]" />
            </div>
          </div>
        </div>

        {/* Affected Services & Resource Metadata */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
          <div className="p-3 rounded-lg bg-[#F8FAFC] border border-[#E2E8F0]">
            <span className="text-[#64748B] block mb-0.5">Affected Resource</span>
            <span className="font-mono font-semibold text-[#172033] break-all">
              {rca.affectedResource.id}
            </span>
          </div>
          <div className="p-3 rounded-lg bg-[#F8FAFC] border border-[#E2E8F0]">
            <span className="text-[#64748B] block mb-0.5">Affected Service</span>
            <span className="font-semibold text-[#172033]">{rca.affectedResource.type}</span>
          </div>
          <div className="p-3 rounded-lg bg-[#F8FAFC] border border-[#E2E8F0]">
            <span className="text-[#64748B] block mb-0.5">Region & Tags</span>
            <span className="font-medium text-[#172033]">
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
          <div className="flex items-center justify-between border-b border-[#E2E8F0] pb-3">
            <h3 className="text-sm font-semibold text-[#172033] flex items-center gap-2">
              <Layers className="w-4 h-4 text-[#16A34A]" />
              Verified Telemetry & Billing Observations
            </h3>
            <StatusBadge label="Verified Data" tone="success" />
          </div>

          <div className="space-y-2.5 text-xs">
            {rca.supportingEvidence.map((item, idx) => (
              <div
                key={idx}
                className="flex items-start gap-2.5 p-3 rounded-lg bg-[#F8FAFC] border border-[#E2E8F0] text-[#172033]"
              >
                <CheckCircle2 className="w-3.5 h-3.5 text-[#16A34A] mt-0.5 shrink-0" />
                <span className="leading-relaxed">{item}</span>
              </div>
            ))}
          </div>

          <div className="pt-2 border-t border-[#E2E8F0] space-y-2">
            <div className="text-xs font-semibold text-[#172033] flex items-center gap-1.5">
              <Clock className="w-3.5 h-3.5 text-[#64748B]" />
              Correlated CloudTrail Events
            </div>
            {rca.correlatedEvents.length === 0 ? (
              <div className="text-xs text-[#94A3B8] py-2">No CloudTrail events matched this window.</div>
            ) : (
              rca.correlatedEvents.map((evt, idx) => (
                <div key={idx} className="p-3 rounded-lg bg-[#F8FAFC] border border-[#E2E8F0] space-y-1 text-xs">
                  <div className="flex items-center justify-between">
                    <span className="font-mono font-semibold text-[#2563EB]">{evt.eventName}</span>
                    <span className="text-[11px] font-mono text-[#64748B]">{evt.timestamp}</span>
                  </div>
                  <div className="text-[#64748B]">{evt.details}</div>
                  <div className="text-[11px] text-[#94A3B8] flex items-center gap-1 font-mono">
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
            <div className="flex items-center justify-between border-b border-[#E2E8F0] pb-3">
              <h3 className="text-sm font-semibold text-[#172033] flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-[#2563EB]" />
                AI Attribution & Alternative Hypotheses
              </h3>
              <StatusBadge label="AI Model Output" tone="info" />
            </div>

            <div className="space-y-3">
              {rca.shapContributions.map((shap) => (
                <div key={shap.feature} className="space-y-1">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-mono text-[#172033] font-medium">{shap.feature}</span>
                    <span className="font-mono text-[#2563EB] font-semibold tabular-nums">
                      +{(shap.importance * 100).toFixed(1)}% weight
                    </span>
                  </div>
                  <div className="w-full h-1.5 rounded-full bg-slate-100 overflow-hidden">
                    <div
                      className="h-full rounded-full bg-[#2563EB]"
                      style={{ width: `${Math.min(100, shap.importance * 160)}%` }}
                    />
                  </div>
                  <p className="text-[11px] text-[#64748B]">{shap.description}</p>
                </div>
              ))}
            </div>

            <div className="p-3.5 rounded-lg bg-blue-50/60 border border-blue-200 text-xs space-y-1">
              <div className="font-semibold text-[#2563EB] flex items-center gap-1.5">
                <TrendingDown className="w-3.5 h-3.5" />
                Recommended Next Action
              </div>
              <p className="text-[#172033] leading-relaxed">{rca.recommendedAction}</p>
            </div>

            <div className="space-y-1.5 text-xs">
              <div className="font-semibold text-[#172033] flex items-center gap-1.5">
                <AlertCircle className="w-3.5 h-3.5 text-[#D97706]" />
                Alternative Explanations Evaluated
              </div>
              {rca.alternativeExplanations.map((alt, idx) => (
                <div key={idx} className="text-[#64748B] pl-1">
                  • {alt}
                </div>
              ))}
            </div>
          </div>

          <div className="pt-4 border-t border-[#E2E8F0]">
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
