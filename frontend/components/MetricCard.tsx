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
  badgeColor = 'bg-[#F2F4F7] text-[#667085] border border-[#E4E7EC]',
  tooltip,
}: MetricCardProps) {
  const isUp = change !== undefined && change > 0;
  const isDown = change !== undefined && change < 0;
  const isNeutral = change !== undefined && change === 0;

  const isGoodChange = isPositiveGood ? isUp : isDown;
  const isBadChange = isPositiveGood ? isDown : isUp;

  const changeStyle = isNeutral
    ? 'text-[#667085]'
    : isGoodChange
      ? 'text-[#16845B]'
      : isBadChange
        ? 'text-[#D04444]'
        : 'text-[#667085]';

  return (
    <div className="ic-card p-4 flex flex-col justify-between h-full hover:border-[#D0D5DD] transition-colors">
      <div>
        <div className="flex items-center justify-between gap-2">
          <span className="text-[12px] font-medium text-[#667085] flex items-center gap-1.5">
            <span>{title}</span>
            {tooltip && (
              <span title={tooltip} className="text-[#98A2B3] hover:text-[#667085] cursor-help">
                <Info className="w-3.5 h-3.5" />
              </span>
            )}
          </span>
          {Icon && <Icon className="w-4 h-4 text-[#667085] shrink-0" />}
        </div>

        <div className="mt-2.5 flex items-baseline justify-between gap-2">
          <div className="text-[24px] font-semibold tracking-tight text-[#202938] tabular-nums leading-tight">
            {value}
          </div>

          {badge && (
            <span className={`text-[11px] font-medium px-2 py-0.5 rounded-[5px] ${badgeColor}`}>
              {badge}
            </span>
          )}
        </div>
      </div>

      {(change !== undefined || subtext) && (
        <div className="mt-3 pt-2.5 border-t border-[#E4E7EC]/70 flex items-center justify-between text-[12px] text-[#667085]">
          {change !== undefined ? (
            <div className="flex items-center gap-1.5">
              <span className={`inline-flex items-center font-medium tabular-nums ${changeStyle}`}>
                {isUp && <ArrowUpRight className="w-3.5 h-3.5 mr-0.5" />}
                {isDown && <ArrowDownRight className="w-3.5 h-3.5 mr-0.5" />}
                {isNeutral && <Minus className="w-3.5 h-3.5 mr-0.5" />}
                {Math.abs(change)}%
              </span>
              <span className="text-[#667085]">{changeLabel}</span>
            </div>
          ) : (
            <span className="text-[#667085] truncate">{subtext}</span>
          )}
        </div>
      )}
    </div>
  );
}
