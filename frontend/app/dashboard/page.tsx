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

interface ProviderSpendRow {
  provider: string;
  cost: number;
  percentage: number;
  resource_count: number;
}

const PROVIDER_LABELS: Record<string, string> = {
  AWS: 'Amazon Web Services (AWS)',
  AZURE: 'Microsoft Azure',
  GCP: 'Google Cloud (GCP)',
  OPENSTACK: 'OpenStack Private Cloud',
};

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
  const [providerSpend, setProviderSpend] = useState<ProviderSpendRow[]>([]);
  const [anomalies, setAnomalies] = useState<AnomalyRecord[]>([]);
  const [recommendations, setRecommendations] = useState<Recommendation[]>([]);
  const [approvals, setApprovals] = useState<ApprovalRequest[]>([]);
  const [savingsReports, setSavingsReports] = useState<SavingsVerification[]>([]);
  const [selectedApproval, setSelectedApproval] = useState<ApprovalRequest | null>(null);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [showScanModal, setShowScanModal] = useState(false);

  const daysMap: Record<string, number> = { '7D': 7, '30D': 30, '90D': 90, 'YTD': 365 };
  const days = daysMap[dateRange] || 30;

  useEffect(() => {
    async function loadDashboardData() {
      try {
        const [m, trend, services, provs, anoms, recs, apps, sav] = await Promise.all([
          api.getDashboardMetrics(selectedAccountId),
          api.getSpendTrend({ accountId: selectedAccountId, days }),
          api.getServiceSpend({ accountId: selectedAccountId, days }),
          api.getProviderSpend(days).catch(() => []),
          api.getAnomalies(),
          api.getRecommendations(),
          api.getApprovals(),
          api.getSavingsReports(),
        ]);
        setMetrics(m);
        setSpendTrend(trend);
        setServiceSpend(services);
        setProviderSpend(Array.isArray(provs) ? provs : []);
        setAnomalies(anoms);
        setRecommendations(recs);
        setApprovals(apps);
        setSavingsReports(sav);
      } catch (err) {
        console.error('Failed to load dashboard data', err);
      }
    }
    loadDashboardData();
  }, [refreshTrigger, selectedAccountId, days]);

  const handleRefresh = () => {
    setIsRefreshing(true);
    triggerRefresh();
    setTimeout(() => setIsRefreshing(false), 500);
  };

  const handleApprovalSuccess = (updated: ApprovalRequest, _log?: RemediationLog) => {
    setApprovals((prev) => prev.map((a) => (a.id === updated.id ? updated : a)));
  };

  const currentSpend = metrics?.totalSpendCurrentMonth ?? 43659.41;
  const projectedSpend = metrics?.forecastMonthEndSpend ?? 48708.48;
  const potentialSavings = metrics?.potentialMonthlySavings ?? 2303.18;
  const verifiedSavings = metrics?.verifiedSavingsToDate ?? 72.0;

  const providerBreakdown = ['AWS', 'AZURE', 'GCP', 'OPENSTACK'].map((code) => {
    const found = providerSpend.find((p) => p.provider === code);
    return {
      code,
      name: PROVIDER_LABELS[code] || code,
      share: found?.percentage ?? 0,
      spend: found?.cost ?? 0,
      resources: found?.resource_count ?? 0,
      status: found && found.cost > 0 ? (code === 'AWS' ? 'Connected' : 'Simulated') : 'Not Configured',
    };
  });

  // =========================================================================
  // COMPANY PORTAL VIEW: Focused purely on Cost Reduction, Spend & Savings
  // =========================================================================
  if (portalMode === 'COMPANY') {
    const annualProjectedSavings = potentialSavings * 12;
    return (
      <div className="space-y-6">
        <PageHeader
          title={`${companyName} — Cloud Cost Overview`}
          subtitle="Organization expenditure, verified cost reductions, and annual savings forecast."
        >
          <StatusBadge label={`${companyName} · Executive View`} tone="info" />
          <Link href="/auth/login" className="ic-btn-secondary h-8 px-3 text-xs">
            Switch Account
          </Link>
        </PageHeader>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <MetricCard
            title="Total Cloud Spend"
            value={formatCurrency(currentSpend)}
            change={metrics?.spendMonthOverMonthChangePct ?? 14.8}
            changeLabel="vs prior 30d"
            isPositiveGood={false}
            icon={DollarSign}
          />
          <MetricCard
            title="Verified Savings"
            value={`${formatCurrency(verifiedSavings)}/mo`}
            subtext="Audited against post-change billing"
            icon={ShieldCheck}
          />
          <MetricCard
            title="Potential Savings"
            value={`${formatCurrency(potentialSavings)}/mo`}
            subtext={`${recommendations.length} optimization candidates`}
            icon={TrendingDown}
          />
          <MetricCard
            title="Annualized Run-Rate Reduction"
            value={formatCurrency(annualProjectedSavings)}
            subtext="Projected 12-month impact"
            icon={TrendingUp}
          />
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="lg:col-span-2">
            <SpendChart
              data={spendTrend}
              title="Cloud Spending Trend"
              subtitle="Daily expenditure and expected monthly trajectory"
            />
          </div>
          <div>
            <ServiceDonutChart data={serviceSpend} />
          </div>
        </div>

        <div className="ic-card overflow-hidden">
          <div className="flex items-center justify-between px-5 py-4 border-b border-[#E4E7EC]">
            <div>
              <h3 className="text-sm font-semibold text-[#202938]">
                Verified Cost Reduction Ledger
              </h3>
              <p className="text-xs text-[#667085] mt-0.5">
                Confirmed savings from completed infrastructure adjustments
              </p>
            </div>
            <Link href="/reports" className="text-xs font-medium text-[#3157A4] hover:underline flex items-center gap-1">
              <span>Export Reports</span>
              <ChevronRight className="w-3.5 h-3.5" />
            </Link>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs text-[#202938]">
              <thead className="bg-[#F7F8FA] text-[11px] font-medium text-[#667085] border-b border-[#E4E7EC]">
                <tr>
                  <th className="py-2.5 px-5">Service & Resource</th>
                  <th className="py-2.5 px-5 text-right">Baseline Spend</th>
                  <th className="py-2.5 px-5 text-right">Post-Change Spend</th>
                  <th className="py-2.5 px-5 text-right">Verified Reduction</th>
                  <th className="py-2.5 px-5 text-center">Audit Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E4E7EC]">
                {savingsReports.map((item) => (
                  <tr key={item.id} className="hover:bg-[#F7F8FA] h-11">
                    <td className="py-2.5 px-5">
                      <div className="font-medium text-[#202938]">{item.service}</div>
                      <div className="text-[11px] font-mono text-[#667085]">{item.resourceId}</div>
                    </td>
                    <td className="py-2.5 px-5 text-right font-mono text-[#667085] tabular-nums">
                      {formatCurrency(item.baselineMonthlyCost)}
                    </td>
                    <td className="py-2.5 px-5 text-right font-mono text-[#202938] tabular-nums">
                      {formatCurrency(item.postRemediationMonthlyCost)}
                    </td>
                    <td className="py-2.5 px-5 text-right font-mono font-semibold text-[#16845B] tabular-nums">
                      -{formatCurrency(item.verifiedMonthlySavings)}/mo
                    </td>
                    <td className="py-2.5 px-5 text-center">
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
  // FINOPS ENGINEER VIEW
  // =========================================================================
  return (
    <div className="space-y-6">
      <PageHeader
        title="Overview"
        subtitle="Monitor multi-cloud spend, inspect active anomalies, and review optimization actions."
      >
        <button
          onClick={() => setShowScanModal(true)}
          className="ic-btn-secondary h-8 px-3 text-xs"
        >
          <Sparkles className="w-3.5 h-3.5 text-[#3157A4]" />
          <span>Run Cost Scan</span>
        </button>
        <Link href="/root-cause" className="ic-btn-secondary h-8 px-3 text-xs">
          AI Diagnosis
        </Link>
        <Link href="/remediation" className="ic-btn-primary h-8 px-3 text-xs">
          <Wrench className="w-3.5 h-3.5" />
          <span>Remediation</span>
        </Link>
        <button
          onClick={handleRefresh}
          className="ic-btn-secondary h-8 px-2.5 text-xs"
          title="Refresh data"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${isRefreshing ? 'animate-spin text-[#3157A4]' : ''}`} />
        </button>
      </PageHeader>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <MetricCard
          title="Total Cloud Spend"
          value={formatCurrency(currentSpend)}
          change={metrics?.spendMonthOverMonthChangePct ?? 14.8}
          changeLabel="vs prior 30d"
          isPositiveGood={false}
          icon={DollarSign}
          tooltip="Aggregated expenditure over the current 30-day billing window."
        />

        <MetricCard
          title="Monthly Forecast"
          value={formatCurrency(projectedSpend)}
          subtext="ARIMA end-of-month projection"
          icon={TrendingUp}
        />

        <MetricCard
          title="Potential Savings"
          value={formatCurrency(potentialSavings)}
          subtext={`${recommendations.length} recommendations · ${formatCurrency(verifiedSavings)} verified`}
          icon={TrendingDown}
        />

        <MetricCard
          title="Active Anomalies"
          value={metrics?.totalAnomaliesCount ?? anomalies.length}
          subtext={`${metrics?.criticalAnomaliesCount ?? 2} critical across ${accounts.length} accounts`}
          icon={AlertTriangle}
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
        <div className="flex items-center justify-between pb-3 border-b border-[#E4E7EC]">
          <div>
            <h3 className="text-sm font-semibold text-[#202938]">Cost Breakdown by Provider</h3>
            <p className="text-xs text-[#667085] mt-0.5">
              30-day expenditure share across connected and simulated cloud providers
            </p>
          </div>
          <Link href="/accounts" className="text-xs font-medium text-[#3157A4] hover:underline">
            Manage Accounts
          </Link>
        </div>

        <div className="mt-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {providerBreakdown.map((prov) => (
            <div key={prov.code} className="p-3.5 rounded-[6px] bg-[#F7F8FA] border border-[#E4E7EC] space-y-2">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-medium text-[#202938] truncate">{prov.name}</span>
                <StatusBadge
                  label={prov.status}
                  tone={prov.status === 'Connected' ? 'success' : prov.status === 'Simulated' ? 'info' : 'neutral'}
                />
              </div>
              <div className="flex items-baseline justify-between">
                <span className="text-base font-semibold text-[#202938] tabular-nums">
                  {formatCurrency(prov.spend)}
                </span>
                <span className="text-xs text-[#667085] tabular-nums">{prov.share}%</span>
              </div>
              <div className="w-full h-1.5 rounded-full bg-[#E4E7EC] overflow-hidden">
                <div className="h-full rounded-full bg-[#3157A4]" style={{ width: `${Math.min(100, prov.share)}%` }} />
              </div>
            </div>
          ))}
        </div>
      </div>

      <AnomalyTable anomalies={anomalies.slice(0, 5)} />

      <div className="ic-card overflow-hidden">
        <div className="flex items-center justify-between px-5 py-4 border-b border-[#E4E7EC]">
          <div>
            <h3 className="text-sm font-semibold text-[#202938]">
              Latest Optimization Recommendations
            </h3>
            <p className="text-xs text-[#667085] mt-0.5">
              Rightsizing, lifecycle, and idle resource actions awaiting review
            </p>
          </div>

          <Link
            href="/recommendations"
            className="text-xs font-medium text-[#3157A4] hover:text-[#264687] flex items-center gap-1"
          >
            <span>View all ({recommendations.length})</span>
            <ChevronRight className="w-3.5 h-3.5" />
          </Link>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs text-[#202938]">
            <thead className="bg-[#F7F8FA] text-[11px] font-medium text-[#667085] border-b border-[#E4E7EC]">
              <tr>
                <th className="py-2.5 px-5">Resource</th>
                <th className="py-2.5 px-5">Service</th>
                <th className="py-2.5 px-5">Recommendation</th>
                <th className="py-2.5 px-5 text-right">Est. Monthly Savings</th>
                <th className="py-2.5 px-5 text-center">Risk</th>
                <th className="py-2.5 px-5 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E4E7EC]">
              {recommendations.slice(0, 4).map((rec) => {
                const matchingApproval = approvals.find((a) => a.recommendationId === rec.id);
                return (
                  <tr key={rec.id} className="hover:bg-[#F7F8FA] transition-colors h-11">
                    <td className="py-2.5 px-5 font-mono text-[11px] font-medium text-[#202938]">
                      {rec.resourceId}
                    </td>
                    <td className="py-2.5 px-5 text-[#667085]">{rec.service}</td>
                    <td className="py-2.5 px-5 font-medium text-[#202938] max-w-xs truncate">
                      {rec.title}
                    </td>
                    <td className="py-2.5 px-5 text-right font-semibold text-[#16845B] tabular-nums">
                      +{formatCurrency(rec.estimatedMonthlySavings)}/mo
                    </td>
                    <td className="py-2.5 px-5 text-center">
                      <StatusBadge
                        label={rec.risk}
                        tone={rec.risk === 'HIGH' ? 'critical' : rec.risk === 'MEDIUM' ? 'warning' : 'success'}
                      />
                    </td>
                    <td className="py-2.5 px-5 text-right">
                      <button
                        onClick={() => matchingApproval && setSelectedApproval(matchingApproval)}
                        className="ic-btn-secondary h-7 px-2.5 text-[11px]"
                      >
                        Review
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
