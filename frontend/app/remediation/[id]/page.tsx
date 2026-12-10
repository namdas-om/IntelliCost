'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { ArrowLeft, Lock, ShieldAlert } from 'lucide-react';
import PageHeader from '@/components/PageHeader';
import SafetyGuardPanel from '@/components/SafetyGuardPanel';
import ExecutionStepper from '@/components/ExecutionStepper';
import { StatusBadge, ToastBanner } from '@/components/ui/FinOpsPrimitives';
import { api } from '@/services/api';
import { ApprovalRequest, RemediationLog } from '@/types';
import { useAuth } from '@/contexts/AuthContext';
import { useFilter } from '@/contexts/FilterContext';
import { formatDate } from '@/utils/format';

export default function RemediationDetailPage() {
  const params = useParams<{ id: string }>();
  const targetId = params?.id || '';
  const { isFinOpsEngineer } = useAuth();
  const { isDryRunGlobal } = useFilter();

  const [log, setLog] = useState<RemediationLog | null>(null);
  const [approval, setApproval] = useState<ApprovalRequest | null>(null);
  const [loading, setLoading] = useState(true);
  const [overrideReason, setOverrideReason] = useState('');
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  const loadDetail = async () => {
    setLoading(true);
    try {
      const [logs, approvals] = await Promise.all([
        api.getRemediationLogs(),
        api.getApprovals(),
      ]);
      const matchedLog =
        logs.find((l) => l.id === targetId || l.approvalId === targetId) || null;
      const matchedApproval =
        approvals.find(
          (a) => a.id === targetId || (matchedLog && a.id === matchedLog.approvalId)
        ) || null;
      setLog(matchedLog);
      setApproval(matchedApproval);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (isFinOpsEngineer && targetId) loadDetail();
  }, [targetId, isFinOpsEngineer]);

  if (!isFinOpsEngineer) {
    return (
      <div className="ic-card p-10 text-center space-y-3 max-w-lg mx-auto mt-10">
        <Lock className="w-8 h-8 text-[#667085] mx-auto" />
        <h2 className="text-base font-semibold text-[#202938]">FinOps Engineer Access Required</h2>
        <p className="text-xs text-[#667085]">
          Remediation execution plans, SafetyGuard verification, and system overrides are restricted to FinOps Engineers.
        </p>
        <div className="pt-2 flex justify-center gap-2">
          <Link href="/dashboard" className="ic-btn-secondary">Back to Cost Overview</Link>
          <Link href="/auth/login" className="ic-btn-primary">Switch to FinOps Login</Link>
        </div>
      </div>
    );
  }

  const handleForceOverride = async () => {
    if (!approval || overrideReason.trim().length < 5) return;
    try {
      const res = await api.overrideExecuteRemediation(
        approval.id,
        overrideReason.trim(),
        isDryRunGlobal
      );
      setLog(res);
      setOverrideReason('');
      setToastMsg('System override executed and verified.');
    } catch (err: any) {
      setToastMsg(err?.response?.data?.detail || 'Override failed.');
    }
  };

  if (loading) {
    return <div className="p-8 text-xs text-[#667085]">Loading remediation plan...</div>;
  }

  if (!log && !approval) {
    return (
      <div className="ic-card p-8 text-center space-y-3">
        <div className="text-sm font-semibold text-[#202938]">Remediation record not found ({targetId})</div>
        <Link href="/remediation" className="ic-btn-secondary inline-flex">
          <ArrowLeft className="w-3.5 h-3.5" />
          Back to Automation & Override
        </Link>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title={`Remediation Plan · ${log?.id || approval?.id}`}
        subtitle={`Target Resource: ${log?.resourceId || approval?.resourceId} · Action: ${log?.actionType || approval?.actionType}`}
      >
        <Link href="/remediation" className="ic-btn-secondary">
          <ArrowLeft className="w-3.5 h-3.5" />
          Back to Automation Console
        </Link>
      </PageHeader>

      <ToastBanner message={toastMsg} tone="info" onClose={() => setToastMsg(null)} />

      <ExecutionStepper log={log} isApproved={approval?.status === 'APPROVED'} />

      <SafetyGuardPanel
        approval={approval}
        isDryRun={log ? log.isDryRun : isDryRunGlobal}
        hasOverrideReason={overrideReason.trim().length >= 5}
      />

      {log && (
        <div className="ic-card p-5 space-y-3 text-xs">
          <div className="flex items-center justify-between border-b border-[#E4E7EC] pb-2">
            <span className="font-semibold text-[#202938]">Execution Output & Validation</span>
            <StatusBadge
              label={log.status}
              tone={log.status === 'SUCCESS' ? 'success' : log.status === 'FAILED' ? 'critical' : 'warning'}
            />
          </div>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3 text-[11px] text-[#667085]">
            <div>
              Executed By: <span className="font-semibold text-[#202938]">{log.executedBy}</span>
            </div>
            <div>
              Mode: <span className="font-semibold text-[#202938]">{log.isDryRun ? 'Dry-Run' : 'Live AWS'}</span>
            </div>
            <div>
              Duration: <span className="font-mono text-[#202938]">{log.durationMs}ms</span>
            </div>
            <div>
              Timestamp: <span className="text-[#202938]">{formatDate(log.executedAt)}</span>
            </div>
          </div>
          <pre className="p-3 rounded-lg bg-[#F7F8FA] border border-[#E4E7EC] font-mono text-[11px] text-[#202938] whitespace-pre-wrap">
            {log.executionDetails}
          </pre>
        </div>
      )}

      {approval && (
        <div className="ic-card p-5 border-[#D99A24]/35 space-y-3 text-xs">
          <div className="flex items-center gap-2 font-semibold text-[#202938]">
            <ShieldAlert className="w-4 h-4 text-[#D99A24]" />
            Direct FinOps System Override for {approval.id}
          </div>
          <div className="flex flex-col sm:flex-row gap-3">
            <input
              type="text"
              value={overrideReason}
              onChange={(e) => setOverrideReason(e.target.value)}
              placeholder="Audited override justification (min 5 chars)..."
              className="ic-input flex-1 px-3"
            />
            <button
              onClick={handleForceOverride}
              disabled={overrideReason.trim().length < 5}
              className="ic-btn-primary bg-[#D99A24] hover:bg-[#B45309] disabled:opacity-50"
            >
              Execute Audited Override
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
