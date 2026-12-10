'use client';

import React from 'react';
import { ShieldCheck, ShieldAlert } from 'lucide-react';
import { useFilter } from '@/contexts/FilterContext';

export default function DryRunBadge() {
  const { isDryRunGlobal, setIsDryRunGlobal } = useFilter();

  return (
    <div
      className={`flex items-center gap-2 border rounded-full px-3 py-1 text-xs font-medium ${
        isDryRunGlobal
          ? 'bg-slate-50 border-slate-200 text-slate-700'
          : 'bg-amber-50 border-amber-200 text-amber-800'
      }`}
    >
      {isDryRunGlobal ? (
        <>
          <ShieldCheck className="w-4 h-4 text-blue-600" />
          <span>Safe Mode:</span>
          <span className="text-slate-900 font-semibold">DRY-RUN ACTIVE</span>
        </>
      ) : (
        <>
          <ShieldAlert className="w-4 h-4 text-amber-600" />
          <span>Execution:</span>
          <span className="text-amber-900 font-semibold">LIVE AWS ARMED</span>
        </>
      )}

      <button
        onClick={() => setIsDryRunGlobal(!isDryRunGlobal)}
        className="ml-1 text-[11px] underline text-slate-500 hover:text-blue-600 transition-colors cursor-pointer"
        title="Toggle between dry-run simulation and authorized live AWS execution"
      >
        {isDryRunGlobal ? 'Enable Live' : 'Enable Dry-Run'}
      </button>
    </div>
  );
}
