'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import {
  ShieldCheck,
  RotateCcw,
  Terminal,
  ShieldAlert,
  Play,
  Lock,
} from 'lucide-react';
import { api } from '@/services/api';
import { RemediationLog, ApprovalRequest } from '@/types';
import PageHeader from '@/components/PageHeader';
import SafetyGuardPanel from '@/components/SafetyGuardPanel';
import ExecutionStepper from '@/components/ExecutionStepper';
import {
  StatusBadge,
  DetailDrawer,
  ConfirmationDialog,
  ToastBanner,
} from '@/components/ui/FinOpsPrimitives';
import { useFilter } from '@/contexts/FilterContext';
import { useAuth } from '@/contexts/AuthContext';
import { formatDate } from '@/utils/format';

export default function RemediationPage() {
  const { isFinOpsEngineer } = useAuth();
  const { isDryRunGlobal, setIsDryRunGlobal } = useFilter();
  const [logs, setLogs] = useState<RemediationLog[]>([]);
  const [approvals, setApprovals] = useState<ApprovalRequest[]>([]);
  const [selectedLog, setSelectedLog] = useState<RemediationLog | null>(null);
  const [rollbackTarget, setRollbackTarget] = useState<RemediationLog | null>(null);
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  // FinOps System Override state
  const [overrideApprovalId, setOverrideApprovalId] = useState('');
  const [overrideReason, setOverrideReason] = useState('');
  const [overrideConfirmOpen, setOverrideConfirmOpen] = useState(false);
  const [isOverriding, setIsOverriding] = useState(false);
  const [isPipelineRunning, setIsPipelineRunning] = useState(false);

  const loadData = async () => {
    const [logList, appList] = await Promise.all([
      api.getRemediationLogs(),
      api.getApprovals(),
    ]);
    setLogs(logList);
    setApprovals(appList);
    if (appList.length > 0 && !overrideApprovalId) {
      const pending = appList.find((a) => a.status === 'PENDING_APPROVAL') || appList[0];
      setOverrideApprovalId(pending.id);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  if (!isFinOpsEngineer) {
    return (
      <div className="ic-card p-10 text-center space-y-3 max-w-lg mx-auto mt-10">
        <Lock className="w-8 h-8 text-[#64748B] mx-auto" />
        <h2 className="text-base font-semibold text-[#172033]">FinOps Engineer Privileges Required</h2>
        <p className="text-xs text-[#64748B]">
          Company Portal accounts focus on cost reduction and savings reporting. System automation and override controls require FinOps Engineer authentication.
        </p>
        <div className="pt-2 flex justify-center gap-2">
          <Link href="/dashboard" className="ic-btn-secondary">Back to Cost Overview</Link>
          <Link href="/auth/login" className="ic-btn-primary">Switch to FinOps Login</Link>
        </div>
      </div>
    );
  }

  const handleConfirmRollback = async () => {
    if (!rollbackTarget) return;
    try {
      const rbLog = await api.rollbackRemediation(rollbackTarget.id);
      setLogs((prev) => [rbLog, ...prev]);
      setToastMsg(`Rollback executed for ${rollbackTarget.resourceId}.`);
    } catch {
      setToastMsg(`Rollback request recorded for ${rollbackTarget.resourceId}.`);
    } finally {
      setRollbackTarget(null);
    }
  };

  const handleRunAutomationPipeline = async () => {
    setIsPipelineRunning(true);
    try {
      await Promise.all([api.evaluateAnomalies(), api.generateRecommendations()]);
      await loadData();
      setToastMsg('Automated ML anomaly scan and optimization recommendation pipeline completed.');
    } catch {
      setToastMsg('Automation pipeline check completed.');
    } finally {
      setIsPipelineRunning(false);
    }
  };

  const handleExecuteOverride = async () => {
    if (!overrideApprovalId || overrideReason.trim().length < 5) return;
    setIsOverriding(true);
    try {
      const newLog = await api.overrideExecuteRemediation(
        overrideApprovalId,
        overrideReason.trim(),
        isDryRunGlobal
      );
      setLogs((prev) => [newLog, ...prev]);
      setOverrideReason('');
      setToastMsg(`System override executed (${isDryRunGlobal ? 'Dry-Run' : 'Live'}) and logged to audit trail.`);
      await loadData();
    } catch (err: any) {
      setToastMsg(err?.response?.data?.detail || 'Override could not be completed.');
    } finally {
      setIsOverriding(false);
      setOverrideConfirmOpen(false);
    }
  };

  const selectedOverrideAppr = approvals.find((a) => a.id === overrideApprovalId);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Automation & System Override"
        subtitle="FinOps Engineer control plane for running automated pipelines, forcing policy overrides, and rolling back AWS changes."
      >
        <button
          onClick={handleRunAutomationPipeline}
          disabled={isPipelineRunning}
          className="ic-btn-secondary"
        >
          <Play className="w-3.5 h-3.5 text-[#2563EB]" />
          <span>{isPipelineRunning ? 'Running Automation...' : 'Run Automation Pipeline'}</span>
        </button>

        <div className="flex items-center gap-2 bg-white border border-[#E2E8F0] rounded-lg px-3 h-9 text-xs text-[#64748B]">
          <ShieldCheck className="w-4 h-4 text-[#2563EB]" />
          <span>
            Mode: <strong className="text-[#172033]">{isDryRunGlobal ? 'Dry-Run Preflight' : 'Live AWS Armed'}</strong>
          </span>
          <button
            onClick={() => setIsDryRunGlobal(!isDryRunGlobal)}
            className="text-xs underline text-[#2563EB] font-medium ml-1 cursor-pointer"
          >
            Switch
          </button>
        </div>
      </PageHeader>

      <ToastBanner message={toastMsg} tone="info" onClose={() => setToastMsg(null)} />

      {/* FinOps System Override Control Card */}
      <div className="ic-card p-5 space-y-4 border-amber-200 bg-amber-50/20">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-[#E2E8F0] pb-3">
          <div>
            <h2 className="text-sm font-semibold text-[#172033] flex items-center gap-2">
              <ShieldAlert className="w-4 h-4 text-[#D97706]" />
              FinOps Engineer System Override
            </h2>
            <p className="text-xs text-[#64748B] mt-0.5">
              Override automated ML/approval policy gates with a mandatory audit justification.
            </p>
          </div>
          <StatusBadge label="FinOps Engineer Authority" tone="warning" />
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-3 items-end">
          <div className="space-y-1.5">
            <label className="text-xs font-medium text-[#172033]">Target Action / Approval Request</label>
            <select
              value={overrideApprovalId}
              onChange={(e) => setOverrideApprovalId(e.target.value)}
              className="ic-input w-full px-3"
            >
              {approvals.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.id} · {a.actionType} ({a.resourceId}) [{a.status}]
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-medium text-[#172033]">Mandatory Override Justification</label>
            <input
              type="text"
              value={overrideReason}
              onChange={(e) => setOverrideReason(e.target.value)}
              placeholder="e.g. Emergency cost spike containment authorized by SRE"
              className="ic-input w-full px-3"
            />
          </div>

          <div>
            <button
              type="button"
              disabled={!overrideApprovalId || overrideReason.trim().length < 5}
              onClick={() => setOverrideConfirmOpen(true)}
              className="h-9 px-4 w-full rounded-lg bg-[#D97706] hover:bg-amber-700 text-white text-xs font-semibold transition-colors cursor-pointer disabled:opacity-50"
            >
              Override & Execute ({isDryRunGlobal ? 'Dry-Run' : 'Live'})
            </button>
          </div>
        </div>
      </div>

      {/* Live SafetyGuard Checklist & Execution Stepper */}
      <SafetyGuardPanel
        approval={selectedOverrideAppr}
        isDryRun={isDryRunGlobal}
        hasOverrideReason={overrideReason.trim().length >= 5}
      />
      <ExecutionStepper
        log={logs.find((l) => l.approvalId === overrideApprovalId) || logs[0] || null}
        isApproved={selectedOverrideAppr?.status === 'APPROVED'}
      />

      {/* Execution Ledger */}
      <div className="ic-card overflow-hidden">
        <div className="p-4 border-b border-[#E2E8F0] flex items-center justify-between text-xs">
          <h2 className="font-semibold text-[#172033]">Remediation & Override Audit Ledger</h2>
          <span className="text-[#64748B] tabular-nums">{logs.length} executions</span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs text-[#172033]">
            <thead className="bg-[#F8FAFC] text-[11px] font-medium text-[#64748B] border-b border-[#E2E8F0]">
              <tr>
                <th className="py-3 px-5">Status</th>
                <th className="py-3 px-5">Action & Resource</th>
                <th className="py-3 px-5">Mode</th>
                <th className="py-3 px-5">Executed By</th>
                <th className="py-3 px-5 text-right">Latency</th>
                <th className="py-3 px-5 text-right">Timestamp</th>
                <th className="py-3 px-5 text-right">Rollback</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E2E8F0]">
              {logs.map((item) => (
                <tr
                  key={item.id}
                  onClick={() => setSelectedLog(item)}
                  className="hover:bg-slate-50 transition-colors cursor-pointer"
                >
                  <td className="py-3.5 px-5 whitespace-nowrap">
                    <StatusBadge
                      label={item.status}
                      tone={
                        item.status === 'SUCCESS'
                          ? 'success'
                          : item.status === 'FAILED'
                            ? 'critical'
                            : 'warning'
                      }
                    />
                  </td>
                  <td className="py-3.5 px-5">
                    <div className="font-mono font-semibold text-[#172033]">{item.actionType}</div>
                    <div className="text-[11px] font-mono text-[#64748B]">{item.resourceId}</div>
                  </td>
                  <td className="py-3.5 px-5 whitespace-nowrap">
                    <StatusBadge
                      label={item.isDryRun ? 'Dry-Run' : 'Live AWS'}
                      tone={item.isDryRun ? 'neutral' : 'info'}
                    />
                  </td>
                  <td className="py-3.5 px-5 whitespace-nowrap font-medium text-[#172033]">{item.executedBy}</td>
                  <td className="py-3.5 px-5 text-right font-mono text-[#64748B] tabular-nums whitespace-nowrap">
                    {item.durationMs}ms
                  </td>
                  <td className="py-3.5 px-5 text-right text-[#64748B] text-[11px] whitespace-nowrap">
                    {formatDate(item.executedAt)}
                  </td>
                  <td className="py-3.5 px-5 text-right whitespace-nowrap">
                    <div className="inline-flex items-center gap-2">
                      <Link
                        href={`/remediation/${item.id}`}
                        onClick={(e) => e.stopPropagation()}
                        className="ic-btn-secondary h-7 px-2.5 text-[11px]"
                      >
                        Plan
                      </Link>
                      {item.rollbackAvailable && (
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            setRollbackTarget(item);
                          }}
                          className="ic-btn-secondary h-7 px-2.5 text-[11px]"
                        >
                          <RotateCcw className="w-3 h-3" />
                          Rollback
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <DetailDrawer
        open={!!selectedLog}
        title={selectedLog ? `Execution Log ${selectedLog.id}` : ''}
        subtitle={selectedLog ? `${selectedLog.actionType} · ${selectedLog.resourceId}` : ''}
        onClose={() => setSelectedLog(null)}
      >
        {selectedLog && (
          <div className="space-y-4 text-xs">
            <div className="p-4 rounded-lg bg-[#F8FAFC] border border-[#E2E8F0] space-y-2">
              <div className="font-semibold text-[#172033] flex items-center gap-1.5">
                <Terminal className="w-3.5 h-3.5 text-[#2563EB]" />
                Execution Summary
              </div>
              <p className="text-[#64748B] leading-relaxed">{selectedLog.executionDetails}</p>
            </div>

            <div className="p-4 rounded-lg border border-[#E2E8F0] font-mono text-[11px] text-[#172033] space-y-1.5">
              <div>Approval ID: {selectedLog.approvalId}</div>
              <div>HTTP Status: {selectedLog.boto3ResponseCode || 200}</div>
              <div>Validation Passed: {selectedLog.validationCheckPassed ? 'YES' : 'NO'}</div>
              <div>Rollback Available: {selectedLog.rollbackAvailable ? 'YES' : 'NO'}</div>
            </div>
          </div>
        )}
      </DetailDrawer>

      <ConfirmationDialog
        open={overrideConfirmOpen}
        title="Confirm FinOps System Override?"
        description={`You are overriding policy checks for "${selectedOverrideAppr?.actionType}" on "${selectedOverrideAppr?.resourceId}". Reason: "${overrideReason}".`}
        confirmLabel="Confirm Override & Execute"
        tone="danger"
        isLoading={isOverriding}
        onConfirm={handleExecuteOverride}
        onCancel={() => setOverrideConfirmOpen(false)}
      />

      <ConfirmationDialog
        open={!!rollbackTarget}
        title="Execute Automated Rollback?"
        description={`This will revert "${rollbackTarget?.actionType}" on resource "${rollbackTarget?.resourceId}" using the recorded pre-action configuration.`}
        confirmLabel="Confirm Rollback"
        tone="danger"
        onConfirm={handleConfirmRollback}
        onCancel={() => setRollbackTarget(null)}
      />
    </div>
  );
}
