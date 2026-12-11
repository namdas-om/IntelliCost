'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import {
  DollarSign,
  TrendingUp,
  AlertTriangle,
  Sparkles,
  RefreshCw,
  ChevronRight,
  Cloud,
  TrendingDown,
  ShieldCheck,
  Wrench,
} from 'lucide-react';
import MetricCard from '@/components/MetricCard';
import SpendChart from '@/components/SpendChart';
import ServiceDonutChart from '@/components/ServiceDonutChart';
import AnomalyTable from '@/components/AnomalyTable';
import ApprovalModal from '@/components/ApprovalModal';
import CostScanModal from '@/components/CostScanModal';
import PageHeader from '@/components/PageHeader';
import { StatusBadge } from '@/components/ui/FinOpsPrimitives';
import { api } from '@/services/api';
import {
  DashboardMetrics,
  DailySpend,
  ServiceSpend,
  AnomalyRecord,
  Recommendation,
  ApprovalRequest,
  RemediationLog,
  SavingsVerification,
} from '@/types';
import { useFilter } from '@/contexts/FilterContext';
import { useCurrency } from '@/contexts/CurrencyContext';
import { useAuth } from '@/contexts/AuthContext';

export default function DashboardPage() {
  const { portalMode, user } = useAuth();
  const companyName = user?.organizationName || 'VIT';
  const {
    accounts,
    selectedAccountId,
    dateRange,
    refreshTrigger,
    triggerRefresh,
  } = useFilter();
  const { formatCurrency } = useCurrency();

  const [metrics, setMetrics] = useState<DashboardMetrics | null>(null);
  const [spendTrend, setSpendTrend] = useState<DailySpend[]>([]);
  const [serviceSpend, setServiceSpend] = useState<ServiceSpend[]>([]);
  const [anomalies, setAnomalies] = useState<AnomalyRecord[]>([]);
  const [recommendations, setRecommendations] = useState<Recommendation[]>([]);
  const [approvals, setApprovals] = useState<ApprovalRequest[]>([]);
  const [savingsReports, setSavingsReports] = useState<SavingsVerification[]>([]);
  const [providerStats, setProviderStats] = useState<{ provider: string; cost: number; percentage: number }[]>([]);
  const [selectedApproval, setSelectedApproval] = useState<ApprovalRequest | null>(null);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [showScanModal, setShowScanModal] = useState(false);

  const daysMap: Record<string, number> = { '7D': 7, '30D': 30, '90D': 90, 'YTD': 365 };
  const days = daysMap[dateRange] || 30;

  useEffect(() => {
    async function loadDashboardData() {
      try {
        const [m, trend, services, anoms, recs, apps, sav, provs] = await Promise.all([
          api.getDashboardMetrics(selectedAccountId, days),
          api.getSpendTrend({ accountId: selectedAccountId, days }),
          api.getServiceSpend({ accountId: selectedAccountId, days }),
          api.getAnomalies(),
          api.getRecommendations(),
          api.getApprovals(),
          api.getSavingsReports(),
          api.getProviderSpend(days).catch(() => []),
        ]);
        setMetrics(m);
        setSpendTrend(trend);
        setServiceSpend(services);
        setAnomalies(anoms);
        setRecommendations(recs);
        setApprovals(apps);
        setSavingsReports(sav);
        if (Array.isArray(provs)) setProviderStats(provs);
      } catch (err) {
        console.error('Failed to load dashboard data', err);
      }
    }
    loadDashboardData();
  }, [refreshTrigger, selectedAccountId, days]);

  const handleRefresh = () => {
    setIsRefreshing(true);
    triggerRefresh();
    setTimeout(() => setIsRefreshing(false), 600);
  };

  const handleApprovalSuccess = (updated: ApprovalRequest, _log?: RemediationLog) => {
    setApprovals((prev) => prev.map((a) => (a.id === updated.id ? updated : a)));
  };

  const currentSpend = metrics?.totalSpendCurrentMonth ?? 43659.41;
  const projectedSpend = metrics?.forecastMonthEndSpend ?? 48708.48;
  const potentialSavings = metrics?.potentialMonthlySavings ?? 2303.18;
  const verifiedSavings = metrics?.verifiedSavingsToDate ?? 72.0;

  const findProv = (code: string, label: string, fallbackStatus: string) => {
    const match = providerStats.find((p) => p.provider === code);
    if (match && match.cost > 0) {
      return {
        name: label,
        share: match.percentage,
        spend: match.cost,
        status: code === 'AWS' ? 'Active' : 'Simulated',
      };
    }
    return {
      name: label,
      share: code === 'AWS' ? 100 : 0,
      spend: code === 'AWS' ? currentSpend : 0,
      status: code === 'AWS' ? 'Active' : fallbackStatus,
    };
  };

  const providerBreakdown = [
    findProv('AWS', 'Amazon Web Services (AWS)', 'Active'),
    findProv('AZURE', 'Microsoft Azure', 'Not Connected'),
    findProv('GCP', 'Google Cloud (GCP)', 'Not Connected'),
    findProv('OPENSTACK', 'OpenStack Private', 'Not Connected'),
  ];

  // =========================================================================
  // COMPANY PORTAL VIEW: Focused purely on Cost Reduction, Spend & Savings
  // =========================================================================
  if (portalMode === 'COMPANY') {
    const annualProjectedSavings = potentialSavings * 12;
    return (
      <div className="space-y-6">
        <PageHeader
          title={`${companyName} — Executive Cost Reduction Overview`}
          subtitle={`Company portal for ${companyName} tracking cloud expenditure, verified cost reductions, and projected annual savings.`}
        >
          <StatusBadge label={`${companyName} Portal · Read-Only`} tone="info" />
          <Link href="/auth/login" className="ic-btn-secondary h-9 px-3 text-xs">
            Switch to FinOps Login
          </Link>
        </PageHeader>

        {/* 4 Cost Reduction KPIs */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <MetricCard
            title={`Total Cloud Spend (${dateRange})`}
            value={formatCurrency(currentSpend)}
            change={metrics?.spendMonthOverMonthChangePct ?? 14.8}
            changeLabel={`vs prior ${days}d`}
            isPositiveGood={false}
            icon={DollarSign}
          />
          <MetricCard
            title="Verified Cost Reduction"
            value={`${formatCurrency(verifiedSavings)}/mo`}
            subtext="Confirmed on post-action billing"
            icon={ShieldCheck}
            badge="Verified"
            badgeColor="bg-emerald-50 text-[#16A34A] border border-emerald-200"
          />
          <MetricCard
            title="Available Cost Reduction"
            value={`${formatCurrency(potentialSavings)}/mo`}
            subtext={`${recommendations.length} savings opportunities identified`}
            icon={TrendingDown}
            badge="Opportunity"
            badgeColor="bg-blue-50 text-[#2563EB] border border-blue-200"
          />
          <MetricCard
            title="Projected Annual Savings"
            value={formatCurrency(annualProjectedSavings)}
            subtext="Annualized run-rate reduction"
            icon={TrendingUp}
          />
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="lg:col-span-2">
            <SpendChart
              data={spendTrend}
              title="Monthly & Daily Cloud Expenditure"
              subtitle="Track cloud spend against ARIMA forecast targets"
            />
          </div>
          <div>
            <ServiceDonutChart data={serviceSpend} />
          </div>
        </div>

        {/* Cost Reduction & Verified Savings Summary Table */}
        <div className="ic-card overflow-hidden">
          <div className="flex items-center justify-between p-5 border-b border-[#E2E8F0]">
            <div>
              <h3 className="text-sm font-semibold text-[#172033]">
                Realized Cost Reduction Ledger
              </h3>
              <p className="text-xs text-[#64748B] mt-0.5">
                Audited savings achieved through approved FinOps optimizations
              </p>
            </div>
            <Link href="/reports" className="text-xs font-semibold text-[#2563EB] hover:underline flex items-center gap-1">
              <span>Full Savings Report</span>
              <ChevronRight className="w-3.5 h-3.5" />
            </Link>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs text-[#172033]">
              <thead className="bg-[#F8FAFC] text-[11px] font-medium text-[#64748B] border-b border-[#E2E8F0]">
                <tr>
                  <th className="py-3 px-5">Service & Resource</th>
                  <th className="py-3 px-5 text-right">Previous Monthly Cost</th>
                  <th className="py-3 px-5 text-right">Current Monthly Cost</th>
                  <th className="py-3 px-5 text-right">Verified Reduction</th>
                  <th className="py-3 px-5 text-center">Audit Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E2E8F0]">
                {savingsReports.map((item) => (
                  <tr key={item.id} className="hover:bg-slate-50">
                    <td className="py-3.5 px-5">
                      <div className="font-semibold text-[#172033]">{item.service}</div>
                      <div className="text-[11px] font-mono text-[#64748B]">{item.resourceId}</div>
                    </td>
                    <td className="py-3.5 px-5 text-right font-mono text-[#64748B] tabular-nums">
                      {formatCurrency(item.baselineMonthlyCost)}
                    </td>
                    <td className="py-3.5 px-5 text-right font-mono text-[#172033] tabular-nums">
                      {formatCurrency(item.postRemediationMonthlyCost)}
                    </td>
                    <td className="py-3.5 px-5 text-right font-mono font-semibold text-[#16A34A] tabular-nums">
                      -{formatCurrency(item.verifiedMonthlySavings)}/mo
                    </td>
                    <td className="py-3.5 px-5 text-center">
                      <StatusBadge
                        label={item.status}
                        tone={item.status === 'VERIFIED' ? 'success' : 'warning'}
                      />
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

  // =========================================================================
  // FINOPS ENGINEER VIEW: Root Cause, Automation & System Override Authority
  // =========================================================================
  return (
    <div className="space-y-6">
      <PageHeader
        title="FinOps Engineering Console"
        subtitle="Full telemetry, AI root cause diagnosis, automated remediation pipelines, and system override controls."
      >
        <button
          onClick={() => setShowScanModal(true)}
          className="ic-btn-secondary h-9 px-3 text-xs"
        >
          <Sparkles className="w-3.5 h-3.5 text-[#2563EB]" />
          <span>Run AI Cost Scan</span>
        </button>
        <Link href="/root-cause" className="ic-btn-secondary h-9 px-3 text-xs">
          <Sparkles className="w-3.5 h-3.5 text-[#2563EB]" />
          <span>AI Root Cause</span>
        </Link>
        <Link href="/remediation" className="ic-btn-primary h-9 px-3 text-xs">
          <Wrench className="w-3.5 h-3.5" />
          <span>Automation & Override</span>
        </Link>
        <button
          onClick={handleRefresh}
          className="ic-btn-secondary h-9 px-3 text-xs"
          title="Refresh FinOps telemetry"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${isRefreshing ? 'animate-spin text-[#2563EB]' : ''}`} />
        </button>
      </PageHeader>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <MetricCard
          title={`Total Cloud Spend (${dateRange})`}
          value={formatCurrency(currentSpend)}
          change={metrics?.spendMonthOverMonthChangePct ?? 14.8}
          changeLabel={`vs prior ${days}d`}
          isPositiveGood={false}
          icon={DollarSign}
          tooltip={`Aggregated expenditure over the selected ${days}-day billing window.`}
        />

        <MetricCard
          title="Projected Monthly Spend"
          value={formatCurrency(projectedSpend)}
          subtext="ARIMA (1,1,1) end-of-month projection"
          icon={TrendingUp}
          badge="Forecast"
          badgeColor="bg-blue-50 text-[#2563EB] border border-blue-200"
        />

        <MetricCard
          title="Potential Savings"
          value={formatCurrency(potentialSavings)}
          subtext={`${formatCurrency(verifiedSavings)} verified realized`}
          icon={Sparkles}
          badge={`${recommendations.length} Actions`}
          badgeColor="bg-emerald-50 text-[#16A34A] border border-emerald-200"
        />

        <MetricCard
          title="Active Anomalies"
          value={metrics?.totalAnomaliesCount ?? anomalies.length}
          subtext={`${metrics?.criticalAnomaliesCount ?? 2} critical · ${accounts.length} cloud accounts`}
          icon={AlertTriangle}
          badge={`${metrics?.criticalAnomaliesCount ?? 2} Critical`}
          badgeColor="bg-red-50 text-[#DC2626] border border-red-200"
        />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2">
          <SpendChart data={spendTrend} />
        </div>
        <div>
          <ServiceDonutChart data={serviceSpend} />
        </div>
      </div>

      <div className="ic-card p-5">
        <div className="flex items-center justify-between pb-4 border-b border-[#E2E8F0]">
          <div>
            <h3 className="text-sm font-semibold text-[#172033] flex items-center gap-2">
              <Cloud className="w-4 h-4 text-[#2563EB]" />
              Spending by Cloud Provider
            </h3>
            <p className="text-xs text-[#64748B] mt-0.5">
              Provider-level expenditure share across connected FinOps adapters
            </p>
          </div>
          <Link href="/accounts" className="text-xs font-medium text-[#2563EB] hover:underline">
            Manage Integrations
          </Link>
        </div>

        <div className="mt-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {providerBreakdown.map((prov) => (
            <div key={prov.name} className="p-3.5 rounded-lg bg-[#F8FAFC] border border-[#E2E8F0] space-y-2">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-[#172033] truncate">{prov.name}</span>
                <StatusBadge label={prov.status} tone={prov.status === 'Active' ? 'success' : prov.status === 'Simulated' ? 'info' : 'neutral'} />
              </div>
              <div className="flex items-baseline justify-between">
                <span className="text-base font-semibold text-[#172033] tabular-nums">
                  {formatCurrency(prov.spend)}
                </span>
                <span className="text-xs text-[#64748B] tabular-nums">{prov.share}%</span>
              </div>
              <div className="w-full h-1.5 rounded-full bg-slate-200 overflow-hidden">
                <div className="h-full rounded-full bg-[#2563EB]" style={{ width: `${prov.share}%` }} />
              </div>
            </div>
          ))}
        </div>
      </div>

      <AnomalyTable anomalies={anomalies.slice(0, 5)} />

      <div className="ic-card overflow-hidden">
        <div className="flex items-center justify-between p-5 border-b border-[#E2E8F0]">
          <div>
            <h3 className="text-sm font-semibold text-[#172033]">
              Optimization & Automation Queue
            </h3>
            <p className="text-xs text-[#64748B] mt-0.5">
              Approve, execute, or override automated FinOps actions
            </p>
          </div>

          <Link
            href="/recommendations"
            className="text-xs font-semibold text-[#2563EB] hover:text-[#1D4ED8] flex items-center gap-1"
          >
            <span>View All ({recommendations.length})</span>
            <ChevronRight className="w-3.5 h-3.5" />
          </Link>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs text-[#172033]">
            <thead className="bg-[#F8FAFC] text-[11px] font-medium text-[#64748B] border-b border-[#E2E8F0]">
              <tr>
                <th className="py-3 px-5">Resource</th>
                <th className="py-3 px-5">Service</th>
                <th className="py-3 px-5">Proposed Change</th>
                <th className="py-3 px-5 text-right">Est. Monthly Savings</th>
                <th className="py-3 px-5 text-center">Risk</th>
                <th className="py-3 px-5 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E2E8F0]">
              {recommendations.slice(0, 4).map((rec) => {
                const matchingApproval = approvals.find((a) => a.recommendationId === rec.id);
                return (
                  <tr key={rec.id} className="hover:bg-slate-50 transition-colors">
                    <td className="py-3.5 px-5 font-mono text-[11px] font-medium text-[#172033]">
                      {rec.resourceId}
                    </td>
                    <td className="py-3.5 px-5 text-[#64748B]">{rec.service}</td>
                    <td className="py-3.5 px-5 font-medium text-[#172033] max-w-xs truncate">
                      {rec.title}
                    </td>
                    <td className="py-3.5 px-5 text-right font-semibold text-[#16A34A] tabular-nums">
                      +{formatCurrency(rec.estimatedMonthlySavings)}/mo
                    </td>
                    <td className="py-3.5 px-5 text-center">
                      <StatusBadge
                        label={rec.risk}
                        tone={rec.risk === 'HIGH' ? 'critical' : rec.risk === 'MEDIUM' ? 'warning' : 'success'}
                      />
                    </td>
                    <td className="py-3.5 px-5 text-right">
                      <button
                        onClick={() => matchingApproval && setSelectedApproval(matchingApproval)}
                        className="ic-btn-secondary h-7 px-2.5 text-[11px]"
                      >
                        Review / Execute
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {selectedApproval && (
        <ApprovalModal
          approval={selectedApproval}
          onClose={() => setSelectedApproval(null)}
          onSuccess={handleApprovalSuccess}
        />
      )}

      <CostScanModal
        open={showScanModal}
        onClose={() => setShowScanModal(false)}
        onComplete={() => triggerRefresh()}
      />
    </div>
  );
}
