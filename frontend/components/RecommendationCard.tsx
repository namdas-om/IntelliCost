'use client';

import React from 'react';
import { Recommendation, RiskLevel } from '@/types';
import {
  ArrowRight,
  CheckCircle,
  Clock,
  Sparkles,
} from 'lucide-react';
import { useCurrency } from '@/contexts/CurrencyContext';

interface RecommendationCardProps {
  rec: Recommendation;
  onInitiateApproval: (rec: Recommendation) => void;
}

export default function RecommendationCard({ rec, onInitiateApproval }: RecommendationCardProps) {
  const { formatCurrency } = useCurrency();

  const getRiskBadge = (risk: RiskLevel) => {
    switch (risk) {
      case 'LOW':
        return (
          <span className="text-[11px] font-medium text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-md border border-emerald-200">
            Low Risk
          </span>
        );
      case 'MEDIUM':
        return (
          <span className="text-[11px] font-medium text-amber-700 bg-amber-50 px-2 py-0.5 rounded-md border border-amber-200">
            Medium Risk
          </span>
        );
      case 'HIGH':
        return (
          <span className="text-[11px] font-semibold text-red-700 bg-red-50 px-2 py-0.5 rounded-md border border-red-200">
            High Risk
          </span>
        );
    }
  };

  const getStatusBadge = (status: string) => {
    switch (status) {
      case 'PENDING_APPROVAL':
        return (
          <span className="inline-flex items-center gap-1 text-[11px] font-medium text-amber-700">
            <Clock className="w-3.5 h-3.5" />
            Pending Sign-Off
          </span>
        );
      case 'APPROVED':
        return (
          <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-blue-700">
            <CheckCircle className="w-3.5 h-3.5" />
            Approved
          </span>
        );
      case 'COMPLETED':
        return (
          <span className="inline-flex items-center gap-1 text-[11px] font-medium text-emerald-700">
            <CheckCircle className="w-3.5 h-3.5" />
            Remediated
          </span>
        );
      default:
        return (
          <span className="text-[11px] font-medium text-slate-500">
            {status}
          </span>
        );
    }
  };

  return (
    <div className="rounded-lg bg-white border border-slate-200 p-5 shadow-xs flex flex-col justify-between hover:border-slate-300 transition-colors">
      <div>
        <div className="flex items-center justify-between gap-2 border-b border-slate-100 pb-3">
          <div className="flex items-center gap-2">
            <span className="text-xs font-semibold text-blue-700 bg-blue-50 border border-blue-200 px-2.5 py-0.5 rounded-md">
              {rec.service}
            </span>
            <span className="text-[11px] font-mono text-slate-500 truncate max-w-[140px] sm:max-w-[200px]">
              {rec.resourceId}
            </span>
          </div>

          <div className="flex items-center gap-2">
            {getRiskBadge(rec.risk)}
            {getStatusBadge(rec.status)}
          </div>
        </div>

        <div className="mt-3.5">
          <h3 className="text-sm font-semibold text-slate-900">
            {rec.title}
          </h3>
          <p className="mt-1 text-xs text-slate-600 leading-relaxed">
            {rec.description}
          </p>
        </div>

        <div className="mt-3 p-2.5 rounded-lg bg-slate-50 border border-slate-200 text-[11px] text-slate-600">
          <strong className="text-slate-800 font-semibold">Finding: </strong>
          {rec.evidence}
        </div>
      </div>

      <div className="mt-4 pt-3.5 border-t border-slate-100 space-y-3">
        <div className="flex items-baseline justify-between">
          <div>
            <div className="text-[10px] uppercase font-semibold text-slate-500 tracking-wider">
              Monthly Savings
            </div>
            <div className="text-xl font-semibold font-mono text-emerald-700 flex items-center gap-0.5 mt-0.5">
              <span>{formatCurrency(rec.estimatedMonthlySavings)}</span>
              <span className="text-xs text-slate-500 font-normal"> / mo</span>
            </div>
          </div>

          <div className="text-right">
            <div className="text-[10px] uppercase font-semibold text-slate-500 tracking-wider">
              Annual Run-Rate
            </div>
            <div className="text-xs font-mono font-semibold text-slate-700 mt-0.5">
              {formatCurrency(rec.estimatedAnnualSavings)} / yr
            </div>
          </div>
        </div>

        <button
          onClick={() => onInitiateApproval(rec)}
          className="w-full py-2 px-4 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors cursor-pointer shadow-xs"
        >
          <Sparkles className="w-3.5 h-3.5" />
          <span>Review & Sign Off</span>
          <ArrowRight className="w-3.5 h-3.5" />
        </button>
      </div>
    </div>
  );
}
