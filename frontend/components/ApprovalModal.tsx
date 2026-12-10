'use client';

import React, { useState } from 'react';
import {
  X,
  ShieldCheck,
  CheckCircle2,
  Play,
  FileCode2,
} from 'lucide-react';
import { ApprovalRequest, RemediationLog } from '@/types';
import { api } from '@/services/api';
import { useFilter } from '@/contexts/FilterContext';
import { useCurrency } from '@/contexts/CurrencyContext';

interface ApprovalModalProps {
  approval: ApprovalRequest | null;
  onClose: () => void;
  onSuccess: (updated: ApprovalRequest, log?: RemediationLog) => void;
}

export default function ApprovalModal({ approval, onClose, onSuccess }: ApprovalModalProps) {
  const { isDryRunGlobal } = useFilter();
  const { formatCurrency } = useCurrency();
  const [comments, setComments] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [remediationResult, setRemediationResult] = useState<RemediationLog | null>(null);

  if (!approval) return null;

  const handleApprove = async () => {
    setIsSubmitting(true);
    try {
      const updated = await api.approveRequest(approval.id, comments);
      const execLog = await api.executeRemediation(updated.id, isDryRunGlobal);
      setRemediationResult(execLog);
      onSuccess(updated, execLog);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleReject = async () => {
    setIsSubmitting(true);
    try {
      const updated = await api.rejectRequest(approval.id, comments);
      onSuccess(updated);
      onClose();
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-xs">
      <div className="relative w-full max-w-2xl rounded-2xl bg-white border border-slate-200 shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200 bg-slate-50">
          <div className="flex items-center gap-2.5">
            <div className="p-1.5 rounded-lg bg-blue-600 text-white">
              <ShieldCheck className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-sm font-semibold text-slate-900">
                FinOps Remediation Sign-Off
              </h2>
              <p className="text-xs text-slate-500">Request ID: {approval.id}</p>
            </div>
          </div>

          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-900 hover:bg-slate-200 transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Content */}
        <div className="p-6 space-y-4 max-h-[75vh] overflow-y-auto">
          <div className="p-3.5 rounded-lg bg-slate-50 border border-slate-200 space-y-1 text-xs">
            <div className="flex items-center justify-between">
              <span className="text-[10px] uppercase font-semibold text-slate-500 tracking-wider">Target API Call</span>
              <span className="font-mono text-xs font-semibold text-blue-700 bg-blue-50 border border-blue-200 px-2 py-0.5 rounded">
                {approval.actionType}
              </span>
            </div>
            <div className="text-sm font-semibold text-slate-900 pt-1">{approval.recommendationTitle}</div>
            <div className="text-slate-500 font-mono text-[11px]">Resource ID: {approval.resourceId}</div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="p-3 rounded-lg bg-slate-50 border border-slate-200">
              <div className="text-[11px] text-slate-500 font-medium">Projected Monthly Savings</div>
              <div className="text-xl font-semibold font-mono text-emerald-700 mt-1">
                {formatCurrency(approval.estimatedMonthlySavings)}
                <span className="text-xs text-slate-500 font-normal"> / mo</span>
              </div>
            </div>

            <div className="p-3 rounded-lg bg-slate-50 border border-slate-200">
              <div className="text-[11px] text-slate-500 font-medium">Risk Assessment</div>
              <div className="text-base font-semibold text-slate-900 mt-1 flex items-center gap-1.5">
                <span className={`w-2 h-2 rounded-full ${approval.risk === 'HIGH' ? 'bg-red-500' : approval.risk === 'MEDIUM' ? 'bg-amber-500' : 'bg-emerald-500'}`} />
                {approval.risk} Risk (Reversible)
              </div>
            </div>
          </div>

          <div className="space-y-1.5">
            <div className="text-xs font-semibold text-slate-800 flex items-center gap-1.5">
              <FileCode2 className="w-3.5 h-3.5 text-blue-600" />
              Resource State Transition Diff
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs font-mono">
              <div className="p-3 rounded-lg bg-slate-50 border border-slate-200">
                <div className="text-[10px] uppercase font-semibold text-slate-500 mb-1">Current State</div>
                <pre className="text-slate-700 text-[11px] whitespace-pre-wrap">
                  {JSON.stringify(approval.currentConfiguration, null, 2)}
                </pre>
              </div>

              <div className="p-3 rounded-lg bg-blue-50/50 border border-blue-200">
                <div className="text-[10px] uppercase font-semibold text-blue-700 mb-1">Target State</div>
                <pre className="text-slate-900 font-medium text-[11px] whitespace-pre-wrap">
                  {JSON.stringify(approval.targetConfiguration, null, 2)}
                </pre>
              </div>
            </div>
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-slate-800">
              Sign-Off Review Comments (Logged in Audit Ledger)
            </label>
            <textarea
              rows={2}
              value={comments}
              onChange={(e) => setComments(e.target.value)}
              placeholder="e.g. Verified with analytics owner; safe to stop idle node."
              className="w-full rounded-lg bg-slate-50 border border-slate-200 p-2.5 text-xs text-slate-900 placeholder-slate-400 focus:outline-none focus:border-blue-500"
            />
          </div>

          {remediationResult && (
            <div className="p-3.5 rounded-lg bg-emerald-50 border border-emerald-200 text-xs space-y-1">
              <div className="flex items-center gap-1.5 font-semibold text-emerald-800">
                <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                Execution Validated Successfully
              </div>
              <p className="text-emerald-700">{remediationResult.executionDetails}</p>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between px-6 py-3.5 border-t border-slate-200 bg-slate-50 text-xs">
          <div className="flex items-center gap-1.5 text-slate-600 font-medium">
            <span className={`w-2 h-2 rounded-full ${isDryRunGlobal ? 'bg-blue-600' : 'bg-amber-500'}`} />
            {isDryRunGlobal ? 'Preflight Dry-Run' : 'Live AWS Production'}
          </div>

          <div className="flex items-center gap-2.5">
            <button
              onClick={handleReject}
              disabled={isSubmitting || !!remediationResult}
              className="px-3.5 py-1.5 rounded-lg text-xs font-semibold text-slate-700 hover:bg-slate-200 border border-slate-300 transition-colors disabled:opacity-50 cursor-pointer"
            >
              Reject Request
            </button>

            <button
              onClick={handleApprove}
              disabled={isSubmitting || !!remediationResult}
              className="px-4 py-1.5 rounded-lg text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 transition-colors shadow-xs disabled:opacity-50 flex items-center gap-1.5 cursor-pointer"
            >
              {isSubmitting ? (
                <span>Validating...</span>
              ) : remediationResult ? (
                <span>Done</span>
              ) : (
                <>
                  <Play className="w-3.5 h-3.5 fill-white" />
                  Approve & Execute {isDryRunGlobal ? '(Dry-Run)' : '(Live)'}
                </>
              )}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
