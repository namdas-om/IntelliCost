'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { DollarSign, RefreshCw, Eye, Check, X, Clock } from 'lucide-react';
import { api } from '@/services/api';
import { Recommendation, ApprovalRequest, RemediationLog } from '@/types';
import ApprovalModal from '@/components/ApprovalModal';
import PageHeader from '@/components/PageHeader';
import {
  StatusBadge,
  DetailDrawer,
  ConfirmationDialog,
  ToastBanner,
} from '@/components/ui/FinOpsPrimitives';
import { useCurrency } from '@/contexts/CurrencyContext';

export default function RecommendationsPage() {
  const { formatCurrency } = useCurrency();
  const [recommendations, setRecommendations] = useState<Recommendation[]>([]);
  const [approvals, setApprovals] = useState<ApprovalRequest[]>([]);
  const [selectedApproval, setSelectedApproval] = useState<ApprovalRequest | null>(null);
  const [detailRec, setDetailRec] = useState<Recommendation | null>(null);
  const [confirmAction, setConfirmAction] = useState<{
    type: 'REJECT' | 'DEFER';
    rec: Recommendation;
  } | null>(null);
  const [serviceFilter, setServiceFilter] = useState('ALL');
  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const [isGenerating, setIsGenerating] = useState(false);

  const loadData = async () => {
    const [recs, apps] = await Promise.all([
      api.getRecommendations(),
      api.getApprovals(),
    ]);
    setRecommendations(recs);
    setApprovals(apps);
  };

  useEffect(() => {
    loadData();
  }, []);

  const handleGenerate = async () => {
    setIsGenerating(true);
    try {
      await api.generateRecommendations();
    } catch {
      // keep existing
    } finally {
      await loadData();
      setIsGenerating(false);
      setToastMsg('Optimization engine scanned all monitored resources.');
    }
  };

  const handleInitiateApproval = (rec: Recommendation) => {
    let match = approvals.find((a) => a.recommendationId === rec.id);
    if (!match) {
      match = {
        id: `appr-${Date.now()}`,
        recommendationId: rec.id,
        recommendationTitle: rec.title,
        resourceId: rec.resourceId,
        service: rec.service,
        actionType: rec.actionType,
        targetConfiguration: (rec as any).targetConfiguration || { desiredAction: rec.proposedAction },
        currentConfiguration: (rec as any).currentConfiguration || { currentState: 'active' },
        estimatedMonthlySavings: rec.estimatedMonthlySavings,
        risk: rec.risk,
        status: 'PENDING_APPROVAL',
        requestedBy: 'IntelliCost Optimization Engine',
        requestedAt: new Date().toISOString(),
        expiresAt: new Date(Date.now() + 1000 * 60 * 60 * 48).toISOString(),
      };
    }
    setSelectedApproval(match);
  };

  const handleApprovalSuccess = (updated: ApprovalRequest, _log?: RemediationLog) => {
    setApprovals((prev) => prev.map((a) => (a.id === updated.id ? updated : a)));
    setRecommendations((prev) =>
      prev.map((r) =>
        r.id === updated.recommendationId ? { ...r, status: updated.status } : r
      )
    );
    setToastMsg(`Recommendation updated: ${updated.status}.`);
  };

  const handleConfirmRejectOrDefer = async () => {
    if (!confirmAction) return;
    const { type, rec } = confirmAction;
    const match = approvals.find((a) => a.recommendationId === rec.id);
    if (type === 'REJECT' && match) {
      await api.rejectRequest(match.id, 'Rejected from Optimization queue');
      setRecommendations((prev) =>
        prev.map((r) => (r.id === rec.id ? { ...r, status: 'REJECTED' } : r))
      );
      setToastMsg(`Rejected optimization for ${rec.resourceId}.`);
    } else if (type === 'DEFER') {
      setRecommendations((prev) =>
        prev.map((r) => (r.id === rec.id ? { ...r, status: 'DRAFT' } : r))
      );
      setToastMsg(`Deferred optimization for ${rec.resourceId} for later review.`);
    }
    setConfirmAction(null);
  };

  const filtered =
    serviceFilter === 'ALL'
      ? recommendations
      : recommendations.filter((r) => r.service.toLowerCase().includes(serviceFilter.toLowerCase()));

  const totalPotentialSavings = recommendations.reduce(
    (sum, r) => sum + (r.estimatedMonthlySavings || 0),
    0
  );

  const summarizeConfig = (cfg: any, fallback: string) => {
    if (!cfg || Object.keys(cfg).length === 0) return fallback;
    return Object.entries(cfg)
      .slice(0, 2)
      .map(([k, v]) => `${k}: ${v}`)
      .join(', ');
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Optimization"
        subtitle="Prescriptive cost optimization actions with configuration diffs, risk ratings, and human approval."
      >
        <div className="flex items-center gap-2 bg-emerald-50 border border-emerald-200 rounded-lg px-3 h-9 text-xs font-medium text-emerald-800 tabular-nums">
          <DollarSign className="w-3.5 h-3.5 text-[#16845B]" />
          <span>Opportunity:</span>
          <strong className="text-[#16845B]">+{formatCurrency(totalPotentialSavings)}/mo</strong>
        </div>

        <button onClick={handleGenerate} disabled={isGenerating} className="ic-btn-secondary">
          <RefreshCw className={`w-3.5 h-3.5 ${isGenerating ? 'animate-spin text-[#3157A4]' : ''}`} />
          <span>{isGenerating ? 'Analyzing...' : 'Scan Resources'}</span>
        </button>
      </PageHeader>

      <ToastBanner message={toastMsg} tone="success" onClose={() => setToastMsg(null)} />

      {/* Filter Tabs */}
      <div className="flex items-center gap-1.5 overflow-x-auto pb-1 text-xs">
        {['ALL', 'EC2', 'EBS', 'S3', 'RDS'].map((svc) => (
          <button
            key={svc}
            onClick={() => setServiceFilter(svc)}
            className={`px-3 py-1.5 rounded-lg font-medium transition-colors cursor-pointer ${
              serviceFilter === svc
                ? 'bg-[#3157A4] text-white'
                : 'bg-white border border-[#E4E7EC] text-[#667085] hover:text-[#202938]'
            }`}
          >
            {svc === 'ALL' ? 'All Services' : svc}
          </button>
        ))}
      </div>

      {/* Professional Recommendation Table */}
      <div className="ic-card overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs text-[#202938]">
            <thead className="bg-[#F7F8FA] text-[11px] font-medium text-[#667085] border-b border-[#E4E7EC]">
              <tr>
                <th className="py-3 px-4">Resource</th>
                <th className="py-3 px-4">Provider</th>
                <th className="py-3 px-4">Current Configuration</th>
                <th className="py-3 px-4">Suggested Configuration</th>
                <th className="py-3 px-4 text-right">Est. Monthly Savings</th>
                <th className="py-3 px-4 text-center">Risk</th>
                <th className="py-3 px-4 text-center">Status</th>
                <th className="py-3 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E4E7EC]">
              {filtered.map((rec) => {
                const curCfg = (rec as any).currentConfiguration;
                const tgtCfg = (rec as any).targetConfiguration;
                return (
                  <tr key={rec.id} className="hover:bg-slate-50 transition-colors">
                    <td className="py-3.5 px-4">
                      <div className="font-medium text-[#202938]">{rec.title}</div>
                      <div className="text-[11px] font-mono text-[#667085]">{rec.resourceId}</div>
                    </td>
                    <td className="py-3.5 px-4 whitespace-nowrap text-[#667085]">
                      AWS · {rec.service.replace('Amazon ', '')}
                    </td>
                    <td className="py-3.5 px-4 font-mono text-[11px] text-[#667085] max-w-[180px] truncate">
                      {summarizeConfig(curCfg, rec.currentInstanceType || 'Active')}
                    </td>
                    <td className="py-3.5 px-4 font-mono text-[11px] text-[#3157A4] max-w-[180px] truncate">
                      {summarizeConfig(tgtCfg, rec.suggestedInstanceType || rec.actionType)}
                    </td>
                    <td className="py-3.5 px-4 text-right font-semibold text-[#16845B] tabular-nums whitespace-nowrap">
                      +{formatCurrency(rec.estimatedMonthlySavings)}/mo
                    </td>
                    <td className="py-3.5 px-4 text-center whitespace-nowrap">
                      <StatusBadge
                        label={rec.risk}
                        tone={rec.risk === 'HIGH' ? 'critical' : rec.risk === 'MEDIUM' ? 'warning' : 'success'}
                      />
                    </td>
                    <td className="py-3.5 px-4 text-center whitespace-nowrap">
                      <StatusBadge
                        label={rec.status.replace('_', ' ')}
                        tone={
                          rec.status === 'COMPLETED' || rec.status === 'APPROVED'
                            ? 'success'
                            : rec.status === 'REJECTED'
                              ? 'critical'
                              : rec.status === 'PENDING_APPROVAL'
                                ? 'warning'
                                : 'neutral'
                        }
                      />
                    </td>
                    <td className="py-3.5 px-4 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1.5">
                        <Link
                          href={`/recommendations/${rec.id}`}
                          className="ic-btn-secondary h-7 px-2 text-[11px]"
                          title="Open recommendation detail page"
                        >
                          <Eye className="w-3 h-3" />
                        </Link>
                        <button
                          onClick={() => setDetailRec(rec)}
                          className="ic-btn-secondary h-7 px-2 text-[11px]"
                          title="Quick drawer preview"
                        >
                          Preview
                        </button>
                        <button
                          onClick={() => handleInitiateApproval(rec)}
                          className="ic-btn-primary h-7 px-2.5 text-[11px]"
                          title="Approve"
                        >
                          <Check className="w-3 h-3" />
                          <span>Approve</span>
                        </button>
                        <button
                          onClick={() => setConfirmAction({ type: 'DEFER', rec })}
                          className="ic-btn-secondary h-7 px-2 text-[11px]"
                          title="Defer"
                        >
                          <Clock className="w-3 h-3" />
                        </button>
                        <button
                          onClick={() => setConfirmAction({ type: 'REJECT', rec })}
                          className="ic-btn-secondary h-7 px-2 text-[11px] hover:text-[#D04444]"
                          title="Reject"
                        >
                          <X className="w-3 h-3" />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Detail Drawer */}
      <DetailDrawer
        open={!!detailRec}
        title={detailRec?.title || ''}
        subtitle={detailRec ? `${detailRec.service} · ${detailRec.resourceId}` : ''}
        onClose={() => setDetailRec(null)}
      >
        {detailRec && (
          <div className="space-y-4 text-xs">
            <div className="p-4 rounded-lg bg-[#F7F8FA] border border-[#E4E7EC] space-y-1.5">
              <div className="font-semibold text-[#202938]">Evidence & Problem Description</div>
              <p className="text-[#667085] leading-relaxed">{detailRec.description}</p>
              <p className="text-[#202938] font-medium pt-1">{detailRec.evidence}</p>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="p-3 rounded-lg border border-[#E4E7EC]">
                <div className="text-[#667085]">Estimated Monthly Savings</div>
                <div className="text-base font-semibold text-[#16845B] tabular-nums mt-1">
                  +{formatCurrency(detailRec.estimatedMonthlySavings)}
                </div>
              </div>
              <div className="p-3 rounded-lg border border-[#E4E7EC]">
                <div className="text-[#667085]">Confidence & Impact</div>
                <div className="text-sm font-semibold text-[#202938] mt-1">
                  {(detailRec.confidence * 100).toFixed(0)}% · {detailRec.performanceImpact}
                </div>
              </div>
            </div>
            <div className="pt-2">
              <button
                onClick={() => {
                  const target = detailRec;
                  setDetailRec(null);
                  handleInitiateApproval(target);
                }}
                className="ic-btn-primary w-full"
              >
                Proceed to Approval Sign-Off
              </button>
            </div>
          </div>
        )}
      </DetailDrawer>

      {/* Reject / Defer Confirmation */}
      <ConfirmationDialog
        open={!!confirmAction}
        title={confirmAction?.type === 'REJECT' ? 'Reject Recommendation?' : 'Defer Recommendation?'}
        description={
          confirmAction?.type === 'REJECT'
            ? `Rejecting "${confirmAction?.rec.title}" will mark it closed in the approval audit log.`
            : `Deferring "${confirmAction?.rec.title}" moves it to Draft status for future FinOps review.`
        }
        confirmLabel={confirmAction?.type === 'REJECT' ? 'Reject' : 'Defer'}
        tone={confirmAction?.type === 'REJECT' ? 'danger' : 'primary'}
        onConfirm={handleConfirmRejectOrDefer}
        onCancel={() => setConfirmAction(null)}
      />

      {selectedApproval && (
        <ApprovalModal
          approval={selectedApproval}
          onClose={() => setSelectedApproval(null)}
          onSuccess={handleApprovalSuccess}
        />
      )}
    </div>
  );
}
