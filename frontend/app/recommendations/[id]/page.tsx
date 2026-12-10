'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { ArrowLeft, CheckCircle2, DollarSign } from 'lucide-react';
import PageHeader from '@/components/PageHeader';
import ApprovalModal from '@/components/ApprovalModal';
import { StatusBadge, ToastBanner } from '@/components/ui/FinOpsPrimitives';
import { api } from '@/services/api';
import { Recommendation, ApprovalRequest } from '@/types';
import { useCurrency } from '@/contexts/CurrencyContext';

export default function RecommendationDetailPage() {
  const params = useParams<{ id: string }>();
  const recId = params?.id || '';
  const { formatCurrency } = useCurrency();

  const [rec, setRec] = useState<Recommendation | null>(null);
  const [approval, setApproval] = useState<ApprovalRequest | null>(null);
  const [modalOpen, setModalOpen] = useState(false);
  const [loading, setLoading] = useState(true);
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  useEffect(() => {
    async function load() {
      setLoading(true);
      try {
        const [recs, apps] = await Promise.all([api.getRecommendations(), api.getApprovals()]);
        const matchRec = recs.find((r) => r.id === recId) || null;
        setRec(matchRec);
        if (matchRec) {
          setApproval(apps.find((a) => a.recommendationId === matchRec.id) || null);
        }
      } finally {
        setLoading(false);
      }
    }
    if (recId) load();
  }, [recId]);

  if (loading) {
    return <div className="p-8 text-xs text-[#667085]">Loading recommendation...</div>;
  }

  if (!rec) {
    return (
      <div className="ic-card p-8 text-center space-y-3">
        <div className="text-sm font-semibold text-[#202938]">Recommendation not found ({recId})</div>
        <Link href="/recommendations" className="ic-btn-secondary inline-flex">
          <ArrowLeft className="w-3.5 h-3.5" />
          Back to Recommendations
        </Link>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title={rec.title}
        subtitle={`${rec.service} · Resource ${rec.resourceId} · ${rec.accountName}`}
      >
        <Link href="/recommendations" className="ic-btn-secondary">
          <ArrowLeft className="w-3.5 h-3.5" />
          All Recommendations
        </Link>
        {approval && (
          <button onClick={() => setModalOpen(true)} className="ic-btn-primary">
            <CheckCircle2 className="w-3.5 h-3.5" />
            Review & Approve
          </button>
        )}
      </PageHeader>

      <ToastBanner message={toastMsg} tone="success" onClose={() => setToastMsg(null)} />

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="ic-card p-5">
          <div className="text-xs text-[#667085]">Estimated Monthly Savings</div>
          <div className="text-2xl font-semibold text-[#16845B] tabular-nums mt-1 flex items-center gap-1">
            <DollarSign className="w-5 h-5" />
            {formatCurrency(rec.estimatedMonthlySavings)}
          </div>
          <div className="text-[11px] text-[#667085] mt-1">
            Annualized: {formatCurrency(rec.estimatedAnnualSavings)}
          </div>
        </div>
        <div className="ic-card p-5">
          <div className="text-xs text-[#667085]">Risk & Impact</div>
          <div className="flex items-center gap-2 mt-2">
            <StatusBadge
              label={`Risk: ${rec.risk}`}
              tone={rec.risk === 'HIGH' ? 'critical' : rec.risk === 'MEDIUM' ? 'warning' : 'success'}
            />
            <StatusBadge label={`Impact: ${rec.performanceImpact}`} tone="neutral" />
          </div>
          <div className="text-[11px] text-[#667085] mt-2">
            Confidence: {(rec.confidence * 100).toFixed(0)}%
          </div>
        </div>
        <div className="ic-card p-5">
          <div className="text-xs text-[#667085]">Approval Status</div>
          <div className="mt-2">
            <StatusBadge label={rec.status} tone={rec.status === 'APPROVED' ? 'success' : 'warning'} />
          </div>
          <div className="text-[11px] text-[#667085] mt-2">
            Resource:{' '}
            <Link href={`/resources/${rec.resourceId}`} className="font-mono text-[#3157A4] hover:underline">
              {rec.resourceId}
            </Link>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="ic-card p-5 space-y-3 text-xs">
          <h2 className="text-sm font-semibold text-[#202938]">Problem & Supporting Evidence</h2>
          <p className="text-[#667085] leading-relaxed">{rec.description}</p>
          <div className="p-3 rounded-lg bg-[#F7F8FA] border border-[#E4E7EC]">
            <div className="font-semibold text-[#202938] mb-1">Telemetry Evidence</div>
            <div className="text-[#667085]">{rec.evidence}</div>
          </div>
          <div className="p-3 rounded-lg bg-blue-50/50 border border-blue-200">
            <div className="font-semibold text-[#202938] mb-1">Proposed Cloud Action</div>
            <div className="text-[#3157A4] font-medium">{rec.proposedAction}</div>
          </div>
        </div>

        <div className="ic-card p-5 space-y-3 text-xs">
          <h2 className="text-sm font-semibold text-[#202938]">Configuration State Diff</h2>
          <div className="grid grid-cols-2 gap-3">
            <div className="p-3 rounded-lg bg-[#F7F8FA] border border-[#E4E7EC]">
              <div className="text-[11px] font-semibold text-[#667085] uppercase mb-1">Current State</div>
              <pre className="text-[11px] font-mono text-[#202938] overflow-x-auto">
                {JSON.stringify(approval?.currentConfiguration || { instanceType: rec.currentInstanceType || 'active' }, null, 2)}
              </pre>
            </div>
            <div className="p-3 rounded-lg bg-emerald-50/50 border border-emerald-200">
              <div className="text-[11px] font-semibold text-[#16845B] uppercase mb-1">Target State</div>
              <pre className="text-[11px] font-mono text-[#202938] overflow-x-auto">
                {JSON.stringify(approval?.targetConfiguration || { instanceType: rec.suggestedInstanceType || rec.actionType }, null, 2)}
              </pre>
            </div>
          </div>
        </div>
      </div>

      {modalOpen && approval && (
        <ApprovalModal
          approval={approval}
          onClose={() => setModalOpen(false)}
          onSuccess={(updated) => {
            setApproval(updated);
            setRec({ ...rec, status: updated.status });
            setModalOpen(false);
            setToastMsg(`Recommendation ${updated.status}.`);
          }}
        />
      )}
    </div>
  );
}
