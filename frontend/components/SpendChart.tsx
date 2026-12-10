'use client';

import React, { useState, useMemo } from 'react';
import {
  ResponsiveContainer,
  ComposedChart,
  Line,
  Area,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from 'recharts';
import { DailySpend } from '@/types';
import { useCurrency } from '@/contexts/CurrencyContext';

interface SpendChartProps {
  data: DailySpend[];
  title?: string;
  subtitle?: string;
}

export default function SpendChart({
  data,
  title = 'Cloud Spending Trend',
  subtitle = 'Actual expenditure compared with expected baseline',
}: SpendChartProps) {
  const { formatCurrency, convertAmount, symbol } = useCurrency();
  const [viewMode, setViewMode] = useState<'daily' | 'monthly'>('daily');

  const chartSeries = useMemo(() => {
    if (viewMode === 'daily') {
      return data;
    }
    const grouped: Record<string, DailySpend> = {};
    for (const pt of data) {
      const monthKey = pt.date.slice(0, 7);
      if (!grouped[monthKey]) {
        grouped[monthKey] = {
          date: monthKey,
          actualCost: 0,
          expectedCost: 0,
          lowerBound: 0,
          upperBound: 0,
          isAnomaly: false,
        };
      }
      grouped[monthKey].actualCost += pt.actualCost;
      grouped[monthKey].expectedCost += pt.expectedCost;
      grouped[monthKey].lowerBound += pt.lowerBound;
      grouped[monthKey].upperBound += pt.upperBound;
      grouped[monthKey].isAnomaly = grouped[monthKey].isAnomaly || pt.isAnomaly;
    }
    return Object.values(grouped).sort((a, b) => a.date.localeCompare(b.date));
  }, [data, viewMode]);

  const convertedData = chartSeries.map((point) => ({
    ...point,
    actualCost: convertAmount(point.actualCost),
    expectedCost: convertAmount(point.expectedCost),
    lowerBound: convertAmount(point.lowerBound),
    upperBound: convertAmount(point.upperBound),
    rawActualCost: point.actualCost,
    rawExpectedCost: point.expectedCost,
    rawLowerBound: point.lowerBound,
    rawUpperBound: point.upperBound,
  }));

  const CustomTooltip = ({ active, payload, label }: any) => {
    if (active && payload && payload.length) {
      const point = payload[0].payload;
      return (
        <div className="rounded-lg bg-white text-[#202938] border border-[#E4E7EC] p-3 shadow-md text-xs space-y-1.5 min-w-[210px]">
          <div className="font-semibold text-[#202938] border-b border-[#E4E7EC] pb-1.5 flex justify-between items-center">
            <span>{label}</span>
            {point.isAnomaly && (
              <span className="text-[10px] font-medium text-[#D04444] bg-[#FEF3F2] px-1.5 py-0.5 rounded border border-[#F9D0CE]">
                Spike
              </span>
            )}
          </div>
          <div className="flex justify-between gap-4 text-[#667085]">
            <span className="flex items-center gap-1.5">
              <span className="w-2 h-2 rounded-full bg-[#3157A4]" />
              Actual:
            </span>
            <span className="font-mono font-semibold text-[#202938] tabular-nums">
              {formatCurrency(point.rawActualCost ?? point.actualCost)}
            </span>
          </div>
          <div className="flex justify-between gap-4 text-[#667085]">
            <span className="flex items-center gap-1.5">
              <span className="w-2 h-2 rounded-full bg-[#98A2B3]" />
              Baseline:
            </span>
            <span className="font-mono tabular-nums">{formatCurrency(point.rawExpectedCost ?? point.expectedCost)}</span>
          </div>
          <div className="flex justify-between gap-4 text-[#667085] text-[11px] pt-1 border-t border-[#E4E7EC]">
            <span>Range:</span>
            <span className="font-mono text-[#202938] tabular-nums">
              {formatCurrency(point.rawLowerBound ?? point.lowerBound)} – {formatCurrency(point.rawUpperBound ?? point.upperBound)}
            </span>
          </div>
        </div>
      );
    }
    return null;
  };

  return (
    <div className="ic-card p-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between pb-4 border-b border-[#E4E7EC] gap-3">
        <div>
          <h3 className="text-sm font-semibold text-[#202938]">{title}</h3>
          <p className="text-xs text-[#667085] mt-0.5">{subtitle}</p>
        </div>

        <div className="flex items-center gap-4 text-xs">
          <div className="flex items-center bg-[#F7F8FA] border border-[#E4E7EC] rounded-[6px] p-0.5">
            <button
              onClick={() => setViewMode('daily')}
              className={`px-2.5 py-1 rounded-[4px] text-xs transition-colors cursor-pointer ${
                viewMode === 'daily'
                  ? 'bg-white text-[#202938] border border-[#E4E7EC] font-medium'
                  : 'text-[#667085] hover:text-[#202938]'
              }`}
            >
              Daily
            </button>
            <button
              onClick={() => setViewMode('monthly')}
              className={`px-2.5 py-1 rounded-[4px] text-xs transition-colors cursor-pointer ${
                viewMode === 'monthly'
                  ? 'bg-white text-[#202938] border border-[#E4E7EC] font-medium'
                  : 'text-[#667085] hover:text-[#202938]'
              }`}
            >
              Monthly
            </button>
          </div>

          <div className="hidden sm:flex items-center gap-3 text-[11px]">
            <span className="flex items-center gap-1.5 text-[#202938] font-medium">
              <span className="w-3 h-0.5 bg-[#3157A4]" />
              Actual
            </span>
            <span className="flex items-center gap-1.5 text-[#667085]">
              <span className="w-3 h-0.5 bg-[#98A2B3]" />
              Expected
            </span>
          </div>
        </div>
      </div>

      <div className="mt-4 h-72 w-full">
        <ResponsiveContainer width="100%" height="100%">
          <ComposedChart data={convertedData} margin={{ top: 10, right: 10, left: -10, bottom: 0 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="#E4E7EC" vertical={false} />

            <XAxis
              dataKey="date"
              stroke="#667085"
              tick={{ fill: '#667085', fontSize: 11, fontWeight: 500 }}
              tickLine={false}
              tickFormatter={(v) => {
                const parts = v.split('-');
                return parts.length === 3 ? `${parts[1]}/${parts[2]}` : v;
              }}
            />

            <YAxis
              stroke="#667085"
              tick={{ fill: '#667085', fontSize: 11, fontWeight: 500 }}
              tickLine={false}
              axisLine={false}
              tickFormatter={(v) => {
                if (Math.abs(v) >= 10000000) return `${symbol}${(v / 10000000).toFixed(1)}Cr`;
                if (Math.abs(v) >= 100000) return `${symbol}${(v / 100000).toFixed(1)}L`;
                if (Math.abs(v) >= 1000) return `${symbol}${(v / 1000).toFixed(0)}k`;
                return `${symbol}${v}`;
              }}
            />

            <Tooltip content={<CustomTooltip />} />

            <Area
              type="monotone"
              dataKey="upperBound"
              stroke="transparent"
              fill="#3157A4"
              fillOpacity={0.05}
            />

            <Line
              type="monotone"
              dataKey="expectedCost"
              stroke="#98A2B3"
              strokeWidth={1.5}
              strokeDasharray="4 4"
              dot={false}
            />

            <Line
              type="monotone"
              dataKey="actualCost"
              stroke="#3157A4"
              strokeWidth={2}
              dot={(props: any) => {
                const { cx, cy, payload } = props;
                if (payload.isAnomaly) {
                  return (
                    <circle
                      key={`anom-${payload.date}`}
                      cx={cx}
                      cy={cy}
                      r={4.5}
                      fill="#D04444"
                      stroke="#FFFFFF"
                      strokeWidth={1.5}
                    />
                  );
                }
                return <circle key={`dot-${payload.date}`} cx={cx} cy={cy} r={1.5} fill="#3157A4" />;
              }}
            />
          </ComposedChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}
