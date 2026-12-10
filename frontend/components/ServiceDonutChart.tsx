'use client';

import React from 'react';
import { ResponsiveContainer, PieChart, Pie, Cell, Tooltip } from 'recharts';
import { ServiceSpend } from '@/types';
import { useCurrency } from '@/contexts/CurrencyContext';

interface ServiceDonutChartProps {
  data: ServiceSpend[];
  title?: string;
  subtitle?: string;
}

const COLORS = [
  '#1E3A8A', // Corporate Deep Navy
  '#2563EB', // Royal Blue
  '#0284C7', // Sky Blue
  '#0D9488', // Teal
  '#64748B', // Slate
  '#CBD5E1', // Soft Slate
];

export default function ServiceDonutChart({
  data,
  title = 'Service Cost Distribution',
  subtitle = 'Top cloud services by percentage of total spend',
}: ServiceDonutChartProps) {
  const { formatCurrency } = useCurrency();

  const CustomTooltip = ({ active, payload }: any) => {
    if (active && payload && payload.length) {
      const item = payload[0].payload as ServiceSpend;
      return (
        <div className="rounded-xl bg-white text-slate-900 border border-slate-200 p-2.5 shadow-lg text-xs space-y-1">
          <div className="font-semibold text-slate-900">{item.service}</div>
          <div className="flex justify-between gap-3 text-slate-600">
            <span>Spend:</span>
            <span className="font-mono font-semibold text-slate-900">
              {formatCurrency(item.cost)}
            </span>
          </div>
          <div className="flex justify-between gap-3 text-slate-500 text-[11px]">
            <span>Share:</span>
            <span className="font-mono">{item.percentage}%</span>
          </div>
        </div>
      );
    }
    return null;
  };

  return (
    <div className="rounded-xl bg-white border border-slate-200 p-5 shadow-xs flex flex-col justify-between h-full">
      <div className="border-b border-slate-100 pb-3">
        <h3 className="text-sm font-semibold text-slate-900">{title}</h3>
        <p className="text-xs text-slate-500 mt-0.5">{subtitle}</p>
      </div>

      <div className="my-2 h-48 w-full">
        <ResponsiveContainer width="100%" height="100%">
          <PieChart>
            <Pie
              data={data}
              cx="50%"
              cy="50%"
              innerRadius={52}
              outerRadius={74}
              paddingAngle={2}
              dataKey="cost"
            >
              {data.map((_, index) => (
                <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
              ))}
            </Pie>
            <Tooltip content={<CustomTooltip />} />
          </PieChart>
        </ResponsiveContainer>
      </div>

      <div className="space-y-2 pt-3 border-t border-slate-100 text-xs">
        {data.slice(0, 4).map((item, index) => (
          <div key={item.service} className="flex items-center justify-between text-slate-700">
            <div className="flex items-center gap-2 truncate">
              <span
                className="w-2.5 h-2.5 rounded-full shrink-0"
                style={{ backgroundColor: COLORS[index % COLORS.length] }}
              />
              <span className="truncate text-xs font-medium text-slate-800">{item.service}</span>
            </div>
            <div className="flex items-center gap-2 shrink-0 font-mono text-xs">
              <span className="font-semibold text-slate-900">
                {formatCurrency(item.cost)}
              </span>
              <span className="text-slate-500 w-10 text-right">{item.percentage}%</span>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
