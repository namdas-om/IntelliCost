'use client';

import React, { useState, useEffect } from 'react';
import {
  Download,
  ShieldCheck,
  CheckCircle2,
  Clock,
  TrendingDown,
  Sparkles,
} from 'lucide-react';
import { api } from '@/services/api';
import { SavingsVerification } from '@/types';
import PageHeader from '@/components/PageHeader';
import MetricCard from '@/components/MetricCard';
import { useCurrency } from '@/contexts/CurrencyContext';

export default function ReportsPage() {
  const { formatCurrency } = useCurrency();
  const [reports, setReports] = useState<SavingsVerification[]>([]);

  useEffect(() => {
    async function loadReports() {
      const data = await api.getSavingsReports();
      setReports(data);
    }
    loadReports();
  }, []);

  const totalVerifiedSavings = reports.reduce((acc, r) => acc + (r.verifiedMonthlySavings || 0), 0);
  const totalEstimatedSavings = reports.reduce((acc, r) => acc + (r.estimatedMonthlySavings || 0), 0);

  const handleExportCSV = () => {
    const headers = [
      'ReportID',
      'ResourceID',
      'Service',
      'PeriodStart',
      'PeriodEnd',
      'BaselineMonthlyCost',
      'PostRemediationCost',
      'EstimatedSavings',
      'VerifiedSavings',
      'VariancePct',
      'Status',
      'Methodology',
    ];
    const rows = reports.map((r) => [
      r.id,
      r.resourceId,
      r.service,
      r.periodStart,
      r.periodEnd,
      r.baselineMonthlyCost,
      r.postRemediationMonthlyCost,
      r.estimatedMonthlySavings,
      r.verifiedMonthlySavings,
      r.variancePercentage,
      r.status,
      `"${r.methodology.replace(/"/g, '""')}"`,
    ]);
    const csvContent =
      'data:text/csv;charset=utf-8,' +
      [headers.join(','), ...rows.map((e) => e.join(','))].join('\n');
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement('a');
    link.setAttribute('href', encodedUri);
    link.setAttribute('download', `intellicost_finops_audit_savings_ledger.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Savings Analytics & Audit Reports"
        subtitle="Counterfactual baseline validation separating estimated savings from verified, realized cloud cost reductions."
      >
        <button
          onClick={handleExportCSV}
          className="px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold shadow-xs transition-colors flex items-center gap-1.5 cursor-pointer"
        >
          <Download className="w-4 h-4" />
          <span>Export FinOps Audit Ledger (CSV)</span>
        </button>
      </PageHeader>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <MetricCard
          title="Verified Realized Savings"
          value={`${formatCurrency(totalVerifiedSavings)}/mo`}
          subtext="Audited against actual AWS invoice lines"
          icon={ShieldCheck}
          badge="Audited"
          badgeColor="bg-emerald-50 text-emerald-700 border border-emerald-200"
        />

        <MetricCard
          title="Initial Estimated Opportunity"
          value={`${formatCurrency(totalEstimatedSavings)}/mo`}
          subtext="Model forecast prior to remediation"
          icon={Sparkles}
          badge="Projected"
          badgeColor="bg-blue-50 text-blue-700 border border-blue-200"
        />

        <MetricCard
          title="Realization Accuracy Rate"
          value={
            totalEstimatedSavings > 0
              ? `${Math.min(100, (totalVerifiedSavings / totalEstimatedSavings) * 100).toFixed(1)}%`
              : '100.0%'
          }
          subtext="Ratio of realized vs estimated savings"
          icon={TrendingDown}
          badge="Precision"
          badgeColor="bg-slate-100 text-slate-700 border border-slate-200"
        />
      </div>

      <div className="rounded-lg bg-white border border-slate-200 shadow-xs overflow-hidden">
        <div className="p-4 border-b border-slate-100 flex items-center justify-between text-xs">
          <h2 className="font-semibold text-slate-900">Itemized Post-Remediation Ledger</h2>
          <span className="text-slate-500 font-mono text-[11px]">Baseline: 30D Pre-Action</span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs text-slate-700">
            <thead className="bg-slate-50 text-[11px] uppercase tracking-wider text-slate-500 border-b border-slate-200 font-semibold">
              <tr>
                <th className="py-3 px-5">Status</th>
                <th className="py-3 px-5">Resource & Service</th>
                <th className="py-3 px-5 text-right">Baseline Cost</th>
                <th className="py-3 px-5 text-right">Post-Remediation</th>
                <th className="py-3 px-5 text-right">Estimated</th>
                <th className="py-3 px-5 text-right font-semibold text-slate-900">Verified Savings</th>
                <th className="py-3 px-5">Methodology</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {reports.map((item) => (
                <tr key={item.id} className="hover:bg-slate-50 transition-colors">
                  <td className="py-3.5 px-5 whitespace-nowrap">
                    {item.status === 'VERIFIED' ? (
                      <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded border border-emerald-200">
                        <CheckCircle2 className="w-3 h-3 text-emerald-600" />
                        VERIFIED
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-amber-700 bg-amber-50 px-2 py-0.5 rounded border border-amber-200">
                        <Clock className="w-3 h-3" />
                        EVALUATING
                      </span>
                    )}
                  </td>
                  <td className="py-3.5 px-5">
                    <div className="font-semibold text-slate-900">{item.service}</div>
                    <div className="text-[11px] font-mono text-slate-500">{item.resourceId}</div>
                  </td>
                  <td className="py-3.5 px-5 text-right font-mono text-slate-500 whitespace-nowrap">
                    {formatCurrency(item.baselineMonthlyCost, { decimals: 2 })}
                  </td>
                  <td className="py-3.5 px-5 text-right font-mono text-slate-900 font-semibold whitespace-nowrap">
                    {formatCurrency(item.postRemediationMonthlyCost, { decimals: 2 })}
                  </td>
                  <td className="py-3.5 px-5 text-right font-mono text-slate-500 whitespace-nowrap">
                    {formatCurrency(item.estimatedMonthlySavings, { decimals: 2 })}
                  </td>
                  <td className="py-3.5 px-5 text-right font-mono font-semibold text-emerald-700 whitespace-nowrap">
                    +{formatCurrency(item.verifiedMonthlySavings, { decimals: 2 })}/mo
                  </td>
                  <td className="py-3.5 px-5 text-slate-500 max-w-xs truncate text-[11px]">
                    {item.methodology}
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
