'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import {
  Clock,
  CheckCircle2,
  XCircle,
  FileCode2,
  Play,
  Lock,
} from 'lucide-react';
import { api } from '@/services/api';
import { ApprovalRequest, RemediationLog } from '@/types';
import ApprovalModal from '@/components/ApprovalModal';
import PageHeader from '@/components/PageHeader';
import { useFilter } from '@/contexts/FilterContext';
import { useCurrency } from '@/contexts/CurrencyContext';
import { useAuth } from '@/contexts/AuthContext';
import { formatDate } from '@/utils/format';

export default function ApprovalsPage() {
  const { isDryRunGlobal } = useFilter();
  const { formatCurrency } = useCurrency();
  const { isFinOpsEngineer } = useAuth();
  const [approvals, setApprovals] = useState<ApprovalRequest[]>([]);
  const [selectedApproval, setSelectedApproval] = useState<ApprovalRequest | null>(null);
  const [activeTab, setActiveTab] = useState<'PENDING' | 'HISTORY'>('PENDING');

  useEffect(() => {
    if (!isFinOpsEngineer) return;
    async function loadApprovals() {
      const data = await api.getApprovals();
      setApprovals(data);
    }
    loadApprovals();
  }, [isFinOpsEngineer]);

  if (!isFinOpsEngineer) {
    return (
      <div className="ic-card p-10 text-center space-y-3 max-w-lg mx-auto mt-10">
        <Lock className="w-8 h-8 text-[#667085] mx-auto" />
        <h2 className="text-base font-semibold text-[#202938]">FinOps Engineer Access Required</h2>
        <p className="text-xs text-[#667085]">
          Human approval queues and dual-custody cloud action sign-off are restricted to the FinOps Engineer Console.
        </p>
        <div className="pt-2 flex justify-center gap-2">
          <Link href="/dashboard" className="ic-btn-secondary">Back to Cost Overview</Link>
          <Link href="/auth/login" className="ic-btn-primary">Switch to FinOps Login</Link>
        </div>
      </div>
    );
  }

  const handleSuccess = (updated: ApprovalRequest, log?: RemediationLog) => {
    setApprovals((prev) => prev.map((a) => (a.id === updated.id ? updated : a)));
  };

  const pendingList = approvals.filter((a) => a.status === 'PENDING_APPROVAL');
  const historyList = approvals.filter((a) => a.status !== 'PENDING_APPROVAL');
  const currentList = activeTab === 'PENDING' ? pendingList : historyList;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Human Approval Center"
        subtitle="Dual-custody verification workflow for destructive, state-changing, or rightsizing cloud operations."
      >
        <div className="flex items-center gap-2 text-xs bg-white rounded-lg px-3 py-1.5 border border-slate-200 shadow-xs">
          <span className={`w-2 h-2 rounded-full ${isDryRunGlobal ? 'bg-blue-600' : 'bg-amber-500'}`} />
          <span className="text-slate-600">Policy:</span>
          <span className="font-semibold text-slate-900">
            {isDryRunGlobal ? 'Dry-Run Simulation' : 'Live AWS Armed'}
          </span>
        </div>
      </PageHeader>

      <div className="flex items-center gap-4 border-b border-slate-200 pb-2 text-xs">
        <button
          onClick={() => setActiveTab('PENDING')}
          className={`flex items-center gap-2 pb-2 px-1 font-semibold border-b-2 transition-all cursor-pointer ${
            activeTab === 'PENDING'
              ? 'border-blue-600 text-blue-600'
              : 'border-transparent text-slate-500 hover:text-slate-800'
          }`}
        >
          <span>Pending Sign-Off</span>
          <span className="px-2 py-0.5 rounded-full bg-amber-50 text-amber-700 border border-amber-200 text-[10px] font-mono">
            {pendingList.length}
          </span>
        </button>

        <button
          onClick={() => setActiveTab('HISTORY')}
          className={`flex items-center gap-2 pb-2 px-1 font-semibold border-b-2 transition-all cursor-pointer ${
            activeTab === 'HISTORY'
              ? 'border-blue-600 text-blue-600'
              : 'border-transparent text-slate-500 hover:text-slate-800'
          }`}
        >
          <span>Decision History</span>
          <span className="px-2 py-0.5 rounded-full bg-slate-100 text-slate-600 text-[10px] font-mono">
            {historyList.length}
          </span>
        </button>
      </div>

      <div className="space-y-4">
        {currentList.length === 0 ? (
          <div className="p-12 text-center rounded-lg bg-white border border-slate-200 text-slate-400 text-xs">
            No approval requests in this category.
          </div>
        ) : (
          currentList.map((req) => (
            <div
              key={req.id}
              className="rounded-lg bg-white border border-slate-200 p-5 shadow-xs space-y-4 hover:border-slate-300 transition-colors"
            >
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 pb-3">
                <div className="flex items-center gap-3">
                  <div className="p-2 rounded-lg bg-blue-50 border border-blue-200">
                    <FileCode2 className="w-4 h-4 text-blue-600" />
                  </div>
                  <div>
                    <h3 className="text-sm font-semibold text-slate-900">
                      {req.recommendationTitle}
                    </h3>
                    <div className="text-[11px] font-mono text-slate-500 flex items-center gap-2 mt-0.5">
                      <span>Request ID: {req.id}</span>
                      <span>•</span>
                      <span>Target: {req.resourceId}</span>
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-3">
                  <span className="text-[11px] font-mono font-semibold text-emerald-700 bg-emerald-50 px-2.5 py-1 rounded-md border border-emerald-200">
                    +{formatCurrency(req.estimatedMonthlySavings)}/mo
                  </span>

                  {req.status === 'PENDING_APPROVAL' ? (
                    <button
                      onClick={() => setSelectedApproval(req)}
                      className="px-3.5 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold shadow-xs transition-colors cursor-pointer flex items-center gap-1.5"
                    >
                      <Play className="w-3.5 h-3.5 fill-white" />
                      <span>Review & Decide</span>
                    </button>
                  ) : req.status === 'APPROVED' ? (
                    <span className="inline-flex items-center gap-1 text-xs font-semibold text-blue-700 bg-blue-50 px-2.5 py-1 rounded-md border border-blue-200">
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      Approved by {req.approvedBy || 'Admin'}
                    </span>
                  ) : req.status === 'COMPLETED' ? (
                    <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700 bg-emerald-50 px-2.5 py-1 rounded-md border border-emerald-200">
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      Remediated
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1 text-xs font-semibold text-red-700 bg-red-50 px-2.5 py-1 rounded-md border border-red-200">
                      <XCircle className="w-3.5 h-3.5" />
                      {req.status}
                    </span>
                  )}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs font-mono">
                <div className="p-3 rounded-lg bg-slate-50 border border-slate-200">
                  <div className="text-[10px] text-slate-500 uppercase font-semibold mb-1">
                    Current Configuration
                  </div>
                  <pre className="text-slate-700 text-[11px] whitespace-pre-wrap">
                    {JSON.stringify(req.currentConfiguration, null, 2)}
                  </pre>
                </div>

                <div className="p-3 rounded-lg bg-blue-50/40 border border-blue-200">
                  <div className="text-[10px] text-blue-700 uppercase font-semibold mb-1">
                    Target Proposed Configuration
                  </div>
                  <pre className="text-slate-900 font-medium text-[11px] whitespace-pre-wrap">
                    {JSON.stringify(req.targetConfiguration, null, 2)}
                  </pre>
                </div>
              </div>

              <div className="flex items-center justify-between text-[11px] text-slate-400 pt-1">
                <div className="flex items-center gap-1.5">
                  <Clock className="w-3 h-3" />
                  <span>Requested: {formatDate(req.requestedAt)} by {req.requestedBy}</span>
                </div>
                <div>Expiry: {formatDate(req.expiresAt)}</div>
              </div>
            </div>
          ))
        )}
      </div>

      {selectedApproval && (
        <ApprovalModal
          approval={selectedApproval}
          onClose={() => setSelectedApproval(null)}
          onSuccess={handleSuccess}
        />
      )}
    </div>
  );
}
