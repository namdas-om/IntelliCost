'use client';

import React from 'react';
import { ArrowUpRight, ArrowDownRight, Minus, Info } from 'lucide-react';

interface MetricCardProps {
  title: string;
  value: string | number;
  change?: number;
  changeLabel?: string;
  isPositiveGood?: boolean;
  subtext?: string;
  icon?: React.ElementType;
  badge?: string;
  badgeColor?: string;
  tooltip?: string;
}

export default function MetricCard({
  title,
  value,
  change,
  changeLabel = 'vs prior period',
  isPositiveGood = false,
  subtext,
  icon: Icon,
  badge,
  badgeColor = 'bg-slate-100 text-[#64748B] border border-[#E2E8F0]',
  tooltip,
}: MetricCardProps) {
  const isUp = change !== undefined && change > 0;
  const isDown = change !== undefined && change < 0;
  const isNeutral = change !== undefined && change === 0;

  const isGoodChange = isPositiveGood ? isUp : isDown;
  const isBadChange = isPositiveGood ? isDown : isUp;

  const changePillStyle = isNeutral
    ? 'bg-slate-100 text-[#64748B] border-[#E2E8F0]'
    : isGoodChange
      ? 'bg-emerald-50 text-[#16A34A] border-emerald-200'
      : isBadChange
        ? 'bg-red-50 text-[#DC2626] border-red-200'
        : 'bg-slate-100 text-[#64748B] border-[#E2E8F0]';

  return (
    <div className="ic-card p-5 flex flex-col justify-between h-full hover:border-[#CBD5E1] transition-colors">
      <div>
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs font-medium text-[#64748B] flex items-center gap-1.5">
            <span>{title}</span>
            {tooltip && (
              <span title={tooltip} className="text-[#94A3B8] hover:text-[#64748B] cursor-help">
                <Info className="w-3.5 h-3.5" />
              </span>
            )}
          </span>
          {Icon && (
            <div className="p-2 rounded-lg bg-[#F8FAFC] border border-[#E2E8F0] text-[#64748B]">
              <Icon className="w-4 h-4" />
            </div>
          )}
        </div>

        <div className="mt-3 flex items-baseline justify-between gap-2">
          <div className="text-2xl font-semibold tracking-tight text-[#172033] tabular-nums">
            {value}
          </div>

          {badge && (
            <span className={`text-[11px] font-medium px-2 py-0.5 rounded-md ${badgeColor}`}>
              {badge}
            </span>
          )}
        </div>
      </div>

      {(change !== undefined || subtext) && (
        <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between text-xs text-[#64748B]">
          {change !== undefined ? (
            <div className="flex items-center gap-1.5 font-medium">
              <span className={`inline-flex items-center text-[11px] font-semibold px-1.5 py-0.5 rounded border tabular-nums ${changePillStyle}`}>
                {isUp && <ArrowUpRight className="w-3 h-3 mr-0.5" />}
                {isDown && <ArrowDownRight className="w-3 h-3 mr-0.5" />}
                {isNeutral && <Minus className="w-3 h-3 mr-0.5" />}
                {Math.abs(change)}%
              </span>
              <span className="text-[11px] text-[#64748B]">{changeLabel}</span>
            </div>
          ) : (
            <span className="text-[11px] text-[#64748B] truncate">{subtext}</span>
          )}
        </div>
      )}
    </div>
  );
}
