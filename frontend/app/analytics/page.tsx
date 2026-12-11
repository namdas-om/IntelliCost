'use client';

import React, { useState, useEffect } from 'react';
import { Download, Globe, Layers, Cloud } from 'lucide-react';
import SpendChart from '@/components/SpendChart';
import ServiceDonutChart from '@/components/ServiceDonutChart';
import PageHeader from '@/components/PageHeader';
import { StatusBadge } from '@/components/ui/FinOpsPrimitives';
import { api } from '@/services/api';
import { DailySpend, ServiceSpend, RegionSpend } from '@/types';
import { useFilter } from '@/contexts/FilterContext';
import { useCurrency } from '@/contexts/CurrencyContext';

export default function AnalyticsPage() {
  const { dateRange, selectedAccountId, accounts } = useFilter();
  const { formatCurrency } = useCurrency();
  const [spendTrend, setSpendTrend] = useState<DailySpend[]>([]);
  const [serviceSpend, setServiceSpend] = useState<ServiceSpend[]>([]);
  const [regionSpend, setRegionSpend] = useState<RegionSpend[]>([]);
  const [providerSpend, setProviderSpend] = useState<{ provider: string; cost: number; percentage: number; resource_count: number }[]>([]);
  const [accountSpend, setAccountSpend] = useState<{ id: string; name: string; provider: string; spend: number }[]>([]);
  const [budgetInfo, setBudgetInfo] = useState<{
    monthly_budget_usd: number;
    current_30d_spend_usd: number;
    utilization_percentage: number;
    status: string;
  }>({
    monthly_budget_usd: 45000,
    current_30d_spend_usd: 38450.2,
    utilization_percentage: 85.4,
    status: 'WARNING',
  });
  const [selectedService, setSelectedService] = useState('ALL');
  const [granularity, setGranularity] = useState<'DAILY' | 'MONTHLY'>('DAILY');

  const daysMap: Record<string, number> = { '7D': 7, '30D': 30, '90D': 90, 'YTD': 365 };
  const days = daysMap[dateRange] || 30;

  useEffect(() => {
    async function loadData() {
      const [trend, services, regions, budget, provs] = await Promise.all([
        api.getSpendTrend({
          accountId: selectedAccountId,
          days,
          granularity,
          service: selectedService,
        }),
        api.getServiceSpend({ accountId: selectedAccountId, days }),
        api.getRegionSpend({ accountId: selectedAccountId, days }),
        api.getBudgetComparison(selectedAccountId, days),
        api.getProviderSpend(days).catch(() => []),
      ]);
      setSpendTrend(trend);
      setServiceSpend(services);
      setRegionSpend(regions);
      if (budget) setBudgetInfo(budget);
      if (Array.isArray(provs)) setProviderSpend(provs);

      // Fetch spend per account using metrics summary when accounts exist
      if (accounts.length > 0) {
        const perAcc = await Promise.all(
          accounts.map(async (acc) => {
            try {
              const m = await api.getDashboardMetrics(acc.id, days);
              return { id: acc.id, name: acc.name, provider: acc.provider || 'AWS', spend: m.totalSpendCurrentMonth };
            } catch {
              return { id: acc.id, name: acc.name, provider: acc.provider || 'AWS', spend: 0 };
            }
          })
        );
        setAccountSpend(perAcc);
      }
    }
    loadData();
  }, [dateRange, selectedAccountId, selectedService, granularity, days, accounts]);

  const handleExportCSV = () => {
    const headers = ['Date', 'ActualCost', 'ExpectedCost', 'LowerBound', 'UpperBound', 'IsAnomaly'];
    const rows = spendTrend.map((s) => [
      s.date,
      s.actualCost,
      s.expectedCost,
      s.lowerBound,
      s.upperBound,
      s.isAnomaly ? 'YES' : 'NO',
    ]);
    const csvContent =
      'data:text/csv;charset=utf-8,' +
      [headers.join(','), ...rows.map((e) => e.join(','))].join('\n');
    const link = document.createElement('a');
    link.setAttribute('href', encodeURI(csvContent));
    link.setAttribute('download', `intellicost_cost_explorer_${dateRange}_${granularity}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Cost Explorer"
        subtitle="Granular expenditure breakdown across providers, accounts, services, regions, and budget targets."
      >
        <div className="flex items-center bg-[#F8FAFC] border border-[#E2E8F0] rounded-lg p-0.5 text-xs">
          {(['DAILY', 'MONTHLY'] as const).map((g) => (
            <button
              key={g}
              onClick={() => setGranularity(g)}
              className={`px-2.5 py-1 rounded-md font-medium transition-colors cursor-pointer ${
                granularity === g
                  ? 'bg-white text-[#2563EB] shadow-xs font-semibold border border-[#E2E8F0]'
                  : 'text-[#64748B] hover:text-[#172033]'
              }`}
            >
              {g === 'DAILY' ? 'Daily' : 'Monthly'}
            </button>
          ))}
        </div>

        <select
          value={selectedService}
          onChange={(e) => setSelectedService(e.target.value)}
          className="ic-input px-3 cursor-pointer"
          aria-label="Filter by service"
        >
          <option value="ALL">All Services</option>
          {serviceSpend.map((s) => (
            <option key={s.service} value={s.service}>
              {s.service}
            </option>
          ))}
        </select>

        <button onClick={handleExportCSV} className="ic-btn-primary">
          <Download className="w-3.5 h-3.5" />
          <span>Export CSV</span>
        </button>
      </PageHeader>

      <SpendChart
        data={spendTrend}
        title={`${granularity === 'DAILY' ? 'Daily' : 'Monthly'} Cloud Expenditure vs Forecast (${dateRange})`}
        subtitle="Billed spend overlaid with ARIMA baseline and 85% tolerance range"
      />

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <ServiceDonutChart data={serviceSpend} />

        {/* Regional Breakdown + Budget vs Actual */}
        <div className="ic-card p-5 flex flex-col justify-between space-y-5">
          <div>
            <div className="border-b border-[#E2E8F0] pb-3">
              <h3 className="text-sm font-semibold text-[#172033] flex items-center gap-2">
                <Globe className="w-4 h-4 text-[#2563EB]" />
                Cost by Region
              </h3>
              <p className="text-xs text-[#64748B] mt-0.5">
                Regional concentration across active cloud availability zones
              </p>
            </div>

            <div className="space-y-3.5 pt-4">
              {regionSpend.map((r) => (
                <div key={r.region} className="space-y-1.5 text-xs">
                  <div className="flex items-center justify-between">
                    <span className="font-medium text-[#172033]">{r.region}</span>
                    <div className="flex items-center gap-3 tabular-nums">
                      <span className="font-semibold text-[#172033]">{formatCurrency(r.cost)}</span>
                      <span className="text-[#64748B] w-10 text-right">{r.percentage}%</span>
                    </div>
                  </div>
                  <div className="w-full h-1.5 rounded-full bg-slate-100 overflow-hidden">
                    <div
                      className="h-full rounded-full bg-[#2563EB]"
                      style={{ width: `${r.percentage}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="p-4 rounded-lg bg-[#F8FAFC] border border-[#E2E8F0] space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-[#172033]">Budget vs. Actual ({dateRange})</span>
              <StatusBadge
                label={budgetInfo.status || 'ON_TRACK'}
                tone={
                  budgetInfo.utilization_percentage > 100
                    ? 'critical'
                    : budgetInfo.utilization_percentage >= 85
                      ? 'warning'
                      : 'success'
                }
              />
            </div>
            <div className="flex items-baseline justify-between text-xs tabular-nums">
              <span className="text-[#64748B]">
                Actual: <strong className="text-[#172033]">{formatCurrency(budgetInfo.current_30d_spend_usd)}</strong>
              </span>
              <span className="text-[#64748B]">
                Budget: <strong className="text-[#172033]">{formatCurrency(budgetInfo.monthly_budget_usd)}</strong> ({budgetInfo.utilization_percentage}%)
              </span>
            </div>
            <div className="w-full h-2 rounded-full bg-slate-200 overflow-hidden">
              <div
                className={`h-full rounded-full ${
                  budgetInfo.utilization_percentage > 100
                    ? 'bg-[#DC2626]'
                    : budgetInfo.utilization_percentage >= 85
                      ? 'bg-[#D97706]'
                      : 'bg-[#16A34A]'
                }`}
                style={{ width: `${Math.min(100, budgetInfo.utilization_percentage)}%` }}
              />
            </div>
          </div>
        </div>
      </div>

      {/* Cost by Provider */}
      {providerSpend.length > 0 && (
        <div className="ic-card p-5 space-y-4">
          <div className="border-b border-[#E2E8F0] pb-3 flex items-center justify-between">
            <div>
              <h3 className="text-sm font-semibold text-[#172033] flex items-center gap-2">
                <Cloud className="w-4 h-4 text-[#2563EB]" />
                Cost by Cloud Provider ({dateRange})
              </h3>
              <p className="text-xs text-[#64748B] mt-0.5">
                Multi-cloud expenditure rollup across AWS, Azure, GCP, and OpenStack
              </p>
            </div>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {providerSpend.map((p) => (
              <div key={p.provider} className="p-3.5 rounded-lg bg-[#F8FAFC] border border-[#E2E8F0] space-y-2 text-xs">
                <div className="flex items-center justify-between">
                  <span className="font-semibold text-[#172033]">{p.provider}</span>
                  <span className="text-[#64748B] tabular-nums">{p.percentage}%</span>
                </div>
                <div className="text-base font-semibold text-[#172033] tabular-nums">
                  {formatCurrency(p.cost)}
                </div>
                <div className="w-full h-1.5 rounded-full bg-slate-200 overflow-hidden">
                  <div className="h-full rounded-full bg-[#2563EB]" style={{ width: `${p.percentage}%` }} />
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Cost by Account & Provider */}
      <div className="ic-card overflow-hidden">
        <div className="p-5 border-b border-[#E2E8F0] flex items-center justify-between">
          <div>
            <h3 className="text-sm font-semibold text-[#172033] flex items-center gap-2">
              <Layers className="w-4 h-4 text-[#2563EB]" />
              Cost by Cloud Account
            </h3>
            <p className="text-xs text-[#64748B] mt-0.5">
              Account-level expenditure rollup across connected provider environments
            </p>
          </div>
          <span className="text-xs text-[#64748B] inline-flex items-center gap-1.5">
            <Cloud className="w-3.5 h-3.5 text-[#2563EB]" />
            Multi-Cloud Scope
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs text-[#172033]">
            <thead className="bg-[#F8FAFC] text-[11px] font-medium text-[#64748B] border-b border-[#E2E8F0]">
              <tr>
                <th className="py-3 px-5">Account Name</th>
                <th className="py-3 px-5">Provider</th>
                <th className="py-3 px-5 text-right">{dateRange} Spend</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E2E8F0]">
              {accountSpend.map((a) => (
                <tr key={a.id} className="hover:bg-slate-50">
                  <td className="py-3.5 px-5 font-medium text-[#172033]">{a.name}</td>
                  <td className="py-3.5 px-5 text-[#64748B] font-mono">{a.provider}</td>
                  <td className="py-3.5 px-5 text-right font-semibold tabular-nums text-[#172033]">
                    {formatCurrency(a.spend)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
