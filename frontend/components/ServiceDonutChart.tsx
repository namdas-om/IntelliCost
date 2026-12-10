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
  '#3157A4',
  '#4F73BD',
  '#16845B',
  '#D99A24',
  '#667085',
  '#CBD5E1',
];

export default function ServiceDonutChart({
  data,
  title = 'Top Services by Spend',
  subtitle = 'Share of cloud expenditure across primary services',
}: ServiceDonutChartProps) {
  const { formatCurrency } = useCurrency();

  const CustomTooltip = ({ active, payload }: any) => {
    if (active && payload && payload.length) {
      const item = payload[0].payload as ServiceSpend;
      return (
        <div className="rounded-lg bg-white text-[#202938] border border-[#E4E7EC] p-2.5 shadow-md text-xs space-y-1">
          <div className="font-semibold text-[#202938]">{item.service}</div>
          <div className="flex justify-between gap-3 text-[#667085]">
            <span>Spend:</span>
            <span className="font-mono font-semibold text-[#202938] tabular-nums">
              {formatCurrency(item.cost)}
            </span>
          </div>
          <div className="flex justify-between gap-3 text-[#667085] text-[11px]">
            <span>Share:</span>
            <span className="font-mono tabular-nums">{item.percentage}%</span>
          </div>
        </div>
      );
    }
    return null;
  };

  return (
    <div className="ic-card p-5 flex flex-col justify-between h-full">
      <div className="border-b border-[#E4E7EC] pb-3">
        <h3 className="text-sm font-semibold text-[#202938]">{title}</h3>
        <p className="text-xs text-[#667085] mt-0.5">{subtitle}</p>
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

      <div className="space-y-2 pt-3 border-t border-[#E4E7EC] text-xs">
        {data.slice(0, 4).map((item, index) => (
          <div key={item.service} className="flex items-center justify-between text-[#202938]">
            <div className="flex items-center gap-2 truncate">
              <span
                className="w-2.5 h-2.5 rounded-[3px] shrink-0"
                style={{ backgroundColor: COLORS[index % COLORS.length] }}
              />
              <span className="truncate text-xs font-medium text-[#202938]">{item.service}</span>
            </div>
            <div className="flex items-center gap-2 shrink-0 font-mono text-xs tabular-nums">
              <span className="font-semibold text-[#202938]">
                {formatCurrency(item.cost)}
              </span>
              <span className="text-[#667085] w-10 text-right">{item.percentage}%</span>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
