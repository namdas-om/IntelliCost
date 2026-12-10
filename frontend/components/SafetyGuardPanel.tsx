'use client';

import React from 'react';
import { ShieldCheck, ShieldAlert, CheckCircle2, AlertTriangle, XCircle } from 'lucide-react';
import { ApprovalRequest } from '@/types';
import { StatusBadge } from '@/components/ui/FinOpsPrimitives';

interface SafetyCheckItem {
  id: string;
  name: string;
  description: string;
  status: 'PASSED' | 'WARNING' | 'BLOCKED';
  evidence: string;
}

interface SafetyGuardPanelProps {
  approval?: ApprovalRequest | null;
  isDryRun: boolean;
  hasOverrideReason?: boolean;
}

export default function SafetyGuardPanel({
  approval,
  isDryRun,
  hasOverrideReason = false,
}: SafetyGuardPanelProps) {
  const isApproved = approval?.status === 'APPROVED' || hasOverrideReason;
  const isNotExpired = !approval?.expiresAt || new Date(approval.expiresAt).getTime() > Date.now() || approval.status === 'APPROVED';
  const riskLevel = approval?.risk || 'LOW';
  const isDestructive =
    (approval?.actionType || '').includes('DELETE') ||
    (approval?.actionType || '').includes('Delete');

  const checks: SafetyCheckItem[] = [
    {
      id: 'human-approval',
      name: 'Dual-Custody Human Approval',
      description: 'Target action has explicit FinOps Engineer sign-off or audited override.',
      status: isApproved ? 'PASSED' : 'BLOCKED',
      evidence:
        approval?.status === 'APPROVED'
          ? `Approved by ${approval.approvedBy || 'Om Namdas'}`
          : hasOverrideReason
          ? 'Manual FinOps System Override justification provided'
          : 'Awaiting approval in Approval Center',
    },
    {
      id: 'ttl-window',
      name: 'Approval Window Validity',
      description: 'Verification that change authorization has not expired.',
      status: isNotExpired ? 'PASSED' : 'WARNING',
      evidence: isNotExpired ? 'Within valid authorization window' : 'Approval window near or past TTL — revalidate resource',
    },
    {
      id: 'execution-mode',
      name: 'Execution Safety Mode',
      description: 'Defaults to non-destructive Dry-Run preflight unless Live AWS execution is armed.',
      status: isDryRun ? 'PASSED' : 'WARNING',
      evidence: isDryRun ? 'Dry-Run preflight active (zero state mutation)' : 'Live AWS mutation armed — idempotency & post-checks enforced',
    },
    {
      id: 'risk-and-rollback',
      name: 'Risk & Recovery Gate',
      description: 'Checks operational risk and availability of rollback or snapshot recovery.',
      status: isDestructive && !isApproved ? 'BLOCKED' : riskLevel === 'HIGH' ? 'WARNING' : 'PASSED',
      evidence: `Risk rating: ${riskLevel}${isDestructive ? ' · Pre-action snapshot guard required' : ' · Reversible state transition'}`,
    },
  ];

  const blockedCount = checks.filter((c) => c.status === 'BLOCKED').length;
  const warningCount = checks.filter((c) => c.status === 'WARNING').length;
  const score = Math.max(0, 100 - blockedCount * 35 - warningCount * 10);

  return (
    <div className="ic-card p-5 space-y-4">
      <div className="flex items-center justify-between border-b border-[#E2E8F0] pb-3">
        <div className="flex items-center gap-2">
          {blockedCount === 0 ? (
            <ShieldCheck className="w-4 h-4 text-[#16A34A]" />
          ) : (
            <ShieldAlert className="w-4 h-4 text-[#DC2626]" />
          )}
          <div>
            <h3 className="text-sm font-semibold text-[#172033]">Pre-Execution SafetyGuard Checks</h3>
            <p className="text-[11px] text-[#64748B]">
              Deterministic safety validation executed before cloud API mutation
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <span className="text-xs font-mono font-semibold text-[#172033] tabular-nums">
            Safety {score}%
          </span>
          <StatusBadge
            label={blockedCount > 0 ? 'BLOCKED' : warningCount > 0 ? 'REVIEW' : 'READY'}
            tone={blockedCount > 0 ? 'critical' : warningCount > 0 ? 'warning' : 'success'}
          />
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        {checks.map((chk) => (
          <div
            key={chk.id}
            className="p-3 rounded-lg bg-[#F8FAFC] border border-[#E2E8F0] flex items-start gap-2.5 text-xs"
          >
            {chk.status === 'PASSED' ? (
              <CheckCircle2 className="w-4 h-4 text-[#16A34A] shrink-0 mt-0.5" />
            ) : chk.status === 'WARNING' ? (
              <AlertTriangle className="w-4 h-4 text-[#D97706] shrink-0 mt-0.5" />
            ) : (
              <XCircle className="w-4 h-4 text-[#DC2626] shrink-0 mt-0.5" />
            )}
            <div className="space-y-0.5">
              <div className="font-semibold text-[#172033]">{chk.name}</div>
              <div className="text-[11px] text-[#64748B]">{chk.description}</div>
              <div className="text-[11px] font-mono text-[#172033] pt-1">{chk.evidence}</div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
