'use client';

import React from 'react';
import { CheckCircle2, Clock, AlertCircle, Circle } from 'lucide-react';
import { RemediationLog } from '@/types';

interface ExecutionStepperProps {
  log?: RemediationLog | null;
  isApproved?: boolean;
}

export default function ExecutionStepper({ log, isApproved = false }: ExecutionStepperProps) {
  const isCompleted = log?.status === 'SUCCESS';
  const isFailed = log?.status === 'FAILED';
  const isRolledBack = log?.status === 'ROLLED_BACK';

  const steps = [
    {
      title: '1. Approval & Policy Binding',
      detail: isApproved || log ? 'Verified approval bound to exact resource configuration' : 'Pending human sign-off',
      state: isApproved || log ? 'DONE' : 'PENDING',
    },
    {
      title: '2. SafetyGuard Preflight',
      detail: log ? `Dry-Run=${log.isDryRun ? 'True' : 'False'} · Pre-checks passed` : 'Revalidates resource state & risk gate',
      state: log ? 'DONE' : isApproved ? 'ACTIVE' : 'PENDING',
    },
    {
      title: '3. Cloud Remediation Dispatch',
      detail: log ? `Executed ${log.actionType} (${log.durationMs}ms)` : 'Awaiting Boto3 / policy dispatch',
      state: isFailed ? 'FAILED' : isCompleted || isRolledBack ? 'DONE' : 'PENDING',
    },
    {
      title: '4. Post-Execution Verification',
      detail: log?.validationCheckPassed
        ? 'Counterfactual savings baseline tracking active'
        : isRolledBack
        ? 'Action safely rolled back'
        : 'Pending execution confirmation',
      state: isRolledBack ? 'DONE' : log?.validationCheckPassed ? 'DONE' : isFailed ? 'FAILED' : 'PENDING',
    },
  ];

  return (
    <div className="ic-card p-5 space-y-4">
      <div className="border-b border-[#E4E7EC] pb-2.5 flex items-center justify-between">
        <h3 className="text-sm font-semibold text-[#202938]">Remediation Execution Stepper</h3>
        <span className="text-[11px] font-mono text-[#667085]">
          {log ? `HTTP ${log.boto3ResponseCode ?? 200}` : 'STANDBY'}
        </span>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
        {steps.map((s) => (
          <div
            key={s.title}
            className={`p-3 rounded-lg border text-xs space-y-1 ${
              s.state === 'DONE'
                ? 'bg-emerald-50/50 border-emerald-200'
                : s.state === 'FAILED'
                ? 'bg-red-50/50 border-red-200'
                : s.state === 'ACTIVE'
                ? 'bg-blue-50/50 border-blue-200'
                : 'bg-[#F7F8FA] border-[#E4E7EC]'
            }`}
          >
            <div className="flex items-center gap-1.5 font-semibold text-[#202938]">
              {s.state === 'DONE' && <CheckCircle2 className="w-3.5 h-3.5 text-[#16845B] shrink-0" />}
              {s.state === 'ACTIVE' && <Clock className="w-3.5 h-3.5 text-[#3157A4] shrink-0" />}
              {s.state === 'FAILED' && <AlertCircle className="w-3.5 h-3.5 text-[#D04444] shrink-0" />}
              {s.state === 'PENDING' && <Circle className="w-3.5 h-3.5 text-[#98A2B3] shrink-0" />}
              <span>{s.title}</span>
            </div>
            <p className="text-[11px] text-[#667085] leading-snug">{s.detail}</p>
          </div>
        ))}
      </div>
    </div>
  );
}
