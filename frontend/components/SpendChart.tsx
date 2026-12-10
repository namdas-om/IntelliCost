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
  title = 'Cloud Cost Trends & Forecasting',
  subtitle = 'Actual vs ARIMA predicted expenditure with 85% confidence interval',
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
        <div className="rounded-xl bg-white text-slate-900 border border-slate-200 p-3 shadow-lg text-xs space-y-1.5 min-w-[220px]">
          <div className="font-semibold text-slate-900 border-b border-slate-100 pb-1.5 flex justify-between items-center">
            <span>{label}</span>
            {point.isAnomaly && (
              <span className="text-[10px] font-semibold text-red-700 bg-red-50 px-1.5 py-0.5 rounded border border-red-200">
                Anomaly Spike
              </span>
            )}
          </div>
          <div className="flex justify-between gap-4 text-slate-600">
            <span className="flex items-center gap-1.5">
              <span className="w-2 h-2 rounded-full bg-blue-600" />
              Actual Billed:
            </span>
            <span className="font-mono font-semibold text-slate-900">
              {formatCurrency(point.rawActualCost ?? point.actualCost)}
            </span>
          </div>
          <div className="flex justify-between gap-4 text-slate-500">
            <span className="flex items-center gap-1.5">
              <span className="w-2 h-2 rounded-full bg-slate-400" />
              ARIMA Baseline:
            </span>
            <span className="font-mono">{formatCurrency(point.rawExpectedCost ?? point.expectedCost)}</span>
          </div>
          <div className="flex justify-between gap-4 text-slate-500 text-[11px] pt-1 border-t border-slate-100">
            <span>Forecast Range:</span>
            <span className="font-mono text-slate-700">
              {formatCurrency(point.rawLowerBound ?? point.lowerBound)} – {formatCurrency(point.rawUpperBound ?? point.upperBound)}
            </span>
          </div>
        </div>
      );
    }
    return null;
  };

  return (
    <div className="rounded-xl bg-white border border-slate-200 p-5 shadow-xs">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between pb-4 border-b border-slate-100 gap-3">
        <div>
          <h3 className="text-sm font-semibold text-slate-900">{title}</h3>
          <p className="text-xs text-slate-500 mt-0.5">{subtitle}</p>
        </div>

        <div className="flex items-center gap-4 text-xs">
          {/* Daily / Monthly toggle */}
          <div className="flex items-center bg-slate-100 border border-slate-200 rounded-lg p-0.5">
            <button
              onClick={() => setViewMode('daily')}
              className={`px-2.5 py-1 rounded-md text-xs font-medium transition-all cursor-pointer ${
                viewMode === 'daily'
                  ? 'bg-white text-slate-900 shadow-xs font-semibold'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Daily
            </button>
            <button
              onClick={() => setViewMode('monthly')}
              className={`px-2.5 py-1 rounded-md text-xs font-medium transition-all cursor-pointer ${
                viewMode === 'monthly'
                  ? 'bg-white text-slate-900 shadow-xs font-semibold'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Monthly
            </button>
          </div>

          {/* Indicators */}
          <div className="hidden sm:flex items-center gap-3 text-[11px]">
            <span className="flex items-center gap-1.5 text-slate-700 font-medium">
              <span className="w-3 h-0.5 bg-blue-600 rounded-full" />
              Actual
            </span>
            <span className="flex items-center gap-1.5 text-slate-500">
              <span className="w-3 h-0.5 bg-slate-400 rounded-full" />
              ARIMA Forecast
            </span>
          </div>
        </div>
      </div>

      <div className="mt-4 h-72 w-full">
        <ResponsiveContainer width="100%" height="100%">
          <ComposedChart data={convertedData} margin={{ top: 10, right: 10, left: -10, bottom: 0 }}>
            <defs>
              <linearGradient id="spendBand" x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%" stopColor="#2563EB" stopOpacity={0.12} />
                <stop offset="95%" stopColor="#2563EB" stopOpacity={0.01} />
              </linearGradient>
            </defs>

            <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />

            <XAxis
              dataKey="date"
              stroke="#64748B"
              tick={{ fill: '#64748B', fontSize: 11, fontWeight: 500 }}
              tickLine={false}
              tickFormatter={(v) => {
                const parts = v.split('-');
                return parts.length === 3 ? `${parts[1]}/${parts[2]}` : v;
              }}
            />

            <YAxis
              stroke="#64748B"
              tick={{ fill: '#64748B', fontSize: 11, fontWeight: 500 }}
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
              fill="url(#spendBand)"
            />

            <Line
              type="monotone"
              dataKey="expectedCost"
              stroke="#94A3B8"
              strokeWidth={1.5}
              strokeDasharray="4 4"
              dot={false}
            />

            <Line
              type="monotone"
              dataKey="actualCost"
              stroke="#2563EB"
              strokeWidth={2.25}
              dot={(props: any) => {
                const { cx, cy, payload } = props;
                if (payload.isAnomaly) {
                  return (
                    <circle
                      key={`anom-${payload.date}`}
                      cx={cx}
                      cy={cy}
                      r={5}
                      fill="#DC2626"
                      stroke="#FFFFFF"
                      strokeWidth={2}
                    />
                  );
                }
                return <circle key={`dot-${payload.date}`} cx={cx} cy={cy} r={2} fill="#2563EB" />;
              }}
            />
          </ComposedChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}
