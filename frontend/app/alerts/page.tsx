'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import {
  Bell,
  Cloud,
  Activity,
  AlertTriangle,
  CheckCircle2,
  Search,
  RefreshCw,
  ArrowUpRight,
} from 'lucide-react';
import PageHeader from '@/components/PageHeader';
import { StatusBadge, ToastBanner } from '@/components/ui/FinOpsPrimitives';
import { api } from '@/services/api';
import { AnomalyRecord } from '@/types';
import { useAuth } from '@/contexts/AuthContext';
import { useCurrency } from '@/contexts/CurrencyContext';
import { formatDate } from '@/utils/format';

interface NotificationItem {
  id: string;
  title: string;
  message: string;
  severity: string;
  read: boolean;
  created_at?: string;
}

interface CloudEventItem {
  id: string;
  account_id: string;
  account_name: string;
  provider: string;
  resource_id?: string;
  event_name: string;
  event_source: string;
  user_identity: string;
  details: string;
  event_time?: string;
  is_synthetic: boolean;
}

interface ProviderSpendItem {
  provider: string;
  cost: number;
  percentage: number;
  resource_count: number;
}

export default function AlertsPage() {
  const { isFinOpsEngineer } = useAuth();
  const { formatCurrency } = useCurrency();

  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [anomalies, setAnomalies] = useState<AnomalyRecord[]>([]);
  const [cloudEvents, setCloudEvents] = useState<CloudEventItem[]>([]);
  const [providerStats, setProviderStats] = useState<ProviderSpendItem[]>([]);
  const [providerFilter, setProviderFilter] = useState<string>('ALL');
  const [severityFilter, setSeverityFilter] = useState<string>('ALL');
  const [searchQuery, setSearchQuery] = useState('');
  const [isLoading, setIsLoading] = useState(true);
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  const loadAlertsWorkspace = async () => {
    setIsLoading(true);
    try {
      const [notifs, anoms, events, provs] = await Promise.all([
        api.getNotifications().catch(() => []),
        api.getAnomalies().catch(() => []),
        api.getCloudEvents(providerFilter).catch(() => []),
        api.getProviderSpend(30).catch(() => []),
      ]);
      setNotifications(Array.isArray(notifs) ? notifs : []);
      setAnomalies(Array.isArray(anoms) ? anoms : []);
      setCloudEvents(Array.isArray(events) ? events : []);
      setProviderStats(Array.isArray(provs) ? provs : []);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    loadAlertsWorkspace();
  }, [providerFilter]);

  const handleMarkRead = async (id: string) => {
    try {
      await api.markNotificationRead(id);
      setNotifications((prev) => prev.map((n) => (n.id === id ? { ...n, read: true } : n)));
      setToastMsg('Alert marked as acknowledged.');
    } catch {
      setNotifications((prev) => prev.map((n) => (n.id === id ? { ...n, read: true } : n)));
    }
  };

  const severityTone = (sev: string) => {
    if (sev === 'CRITICAL') return 'critical' as const;
    if (sev === 'HIGH') return 'warning' as const;
    if (sev === 'MEDIUM') return 'info' as const;
    return 'neutral' as const;
  };

  const filteredAnomalies = anomalies.filter((a) => {
    const matchSev = severityFilter === 'ALL' || a.severity === severityFilter;
    const matchProv =
      providerFilter === 'ALL' ||
      (providerFilter === 'AZURE' && a.service.includes('Azure')) ||
      (providerFilter === 'GCP' && a.service.includes('Google')) ||
      (providerFilter === 'OPENSTACK' && a.service.includes('OpenStack')) ||
      (providerFilter === 'AWS' &&
        !a.service.includes('Azure') &&
        !a.service.includes('Google') &&
        !a.service.includes('OpenStack'));
    const q = searchQuery.toLowerCase();
    const matchSearch =
      !q ||
      a.id.toLowerCase().includes(q) ||
      a.service.toLowerCase().includes(q) ||
      a.resourceId.toLowerCase().includes(q) ||
      a.summary.toLowerCase().includes(q);
    return matchSev && matchProv && matchSearch;
  });

  const filteredEvents = cloudEvents.filter((e) => {
    const q = searchQuery.toLowerCase();
    return (
      !q ||
      e.event_name.toLowerCase().includes(q) ||
      (e.resource_id || '').toLowerCase().includes(q) ||
      e.details.toLowerCase().includes(q)
    );
  });

  const unreadCount = notifications.filter((n) => !n.read).length;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Alerts & Cloud Event Stream"
        subtitle="Real-time anomaly notifications, multi-cloud provider health panels, and telemetry event streams."
      >
        <button onClick={loadAlertsWorkspace} className="ic-btn-secondary">
          <RefreshCw className={`w-3.5 h-3.5 ${isLoading ? 'animate-spin' : ''}`} />
          <span>Refresh Feed</span>
        </button>
      </PageHeader>

      <ToastBanner message={toastMsg} tone="info" onClose={() => setToastMsg(null)} />

      {/* Provider Alert Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {['AWS', 'AZURE', 'GCP', 'OPENSTACK'].map((prov) => {
          const stat = providerStats.find((p) => p.provider === prov);
          const provAnoms = anomalies.filter((a) =>
            prov === 'AZURE'
              ? a.service.includes('Azure')
              : prov === 'GCP'
              ? a.service.includes('Google')
              : prov === 'OPENSTACK'
              ? a.service.includes('OpenStack')
              : !a.service.includes('Azure') && !a.service.includes('Google') && !a.service.includes('OpenStack')
          );
          const hasCrit = provAnoms.some((a) => a.severity === 'CRITICAL');
          const hasHigh = provAnoms.some((a) => a.severity === 'HIGH');

          return (
            <button
              key={prov}
              onClick={() => setProviderFilter(providerFilter === prov ? 'ALL' : prov)}
              className={`ic-card p-4 text-left transition-all cursor-pointer ${
                providerFilter === prov ? 'ring-2 ring-[#2563EB] border-[#2563EB]' : ''
              }`}
            >
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Cloud className="w-4 h-4 text-[#2563EB]" />
                  <span className="text-xs font-semibold text-[#172033]">{prov}</span>
                </div>
                <StatusBadge
                  label={hasCrit ? 'Critical' : hasHigh ? 'Warning' : 'Healthy'}
                  tone={hasCrit ? 'critical' : hasHigh ? 'warning' : 'success'}
                />
              </div>
              <div className="mt-3 flex items-baseline justify-between">
                <span className="text-lg font-semibold text-[#172033] tabular-nums">
                  {formatCurrency(stat?.cost ?? 0)}
                </span>
                <span className="text-[11px] text-[#64748B]">
                  {provAnoms.length} active alert{provAnoms.length === 1 ? '' : 's'}
                </span>
              </div>
              <div className="mt-1 text-[11px] text-[#64748B]">
                {prov === 'AWS' ? 'Live STS / Synthetic Hybrid' : 'Synthetic Simulator Active'} ·{' '}
                {stat?.resource_count ?? 0} resources
              </div>
            </button>
          );
        })}
      </div>

      {/* Filters Toolbar */}
      <div className="ic-card p-4 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs">
        <div className="relative w-full sm:w-80">
          <Search className="w-4 h-4 text-[#94A3B8] absolute left-3 top-2.5" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Filter alerts, resources, or CloudTrail events..."
            className="ic-input w-full pl-9 pr-3"
          />
        </div>

        <div className="flex items-center gap-3 w-full sm:w-auto">
          <select
            value={providerFilter}
            onChange={(e) => setProviderFilter(e.target.value)}
            className="ic-input px-3 font-medium"
          >
            <option value="ALL">Provider: All Clouds</option>
            <option value="AWS">AWS</option>
            <option value="AZURE">Microsoft Azure</option>
            <option value="GCP">Google Cloud (GCP)</option>
            <option value="OPENSTACK">OpenStack</option>
          </select>

          <select
            value={severityFilter}
            onChange={(e) => setSeverityFilter(e.target.value)}
            className="ic-input px-3 font-medium"
          >
            <option value="ALL">Severity: All</option>
            <option value="CRITICAL">Critical</option>
            <option value="HIGH">High</option>
            <option value="MEDIUM">Medium</option>
            <option value="LOW">Low</option>
          </select>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Main Alert Feed */}
        <div className="lg:col-span-2 space-y-4">
          {/* Unread Notification Queue */}
          <div className="ic-card p-5 space-y-3">
            <div className="flex items-center justify-between border-b border-[#E2E8F0] pb-3">
              <div className="flex items-center gap-2">
                <Bell className="w-4 h-4 text-[#2563EB]" />
                <h2 className="text-sm font-semibold text-[#172033]">System Notifications</h2>
              </div>
              <StatusBadge label={`${unreadCount} Unread`} tone={unreadCount > 0 ? 'warning' : 'neutral'} />
            </div>

            {notifications.length === 0 ? (
              <div className="py-6 text-center text-xs text-[#94A3B8]">
                No pending notifications in database.
              </div>
            ) : (
              <div className="divide-y divide-[#E2E8F0]">
                {notifications.map((n) => (
                  <div
                    key={n.id}
                    className={`py-3 flex items-start justify-between gap-3 text-xs ${
                      n.read ? 'opacity-65' : ''
                    }`}
                  >
                    <div className="space-y-1">
                      <div className="flex items-center gap-2">
                        <StatusBadge label={n.severity} tone={severityTone(n.severity)} />
                        <span className="font-semibold text-[#172033]">{n.title}</span>
                      </div>
                      <p className="text-[#64748B]">{n.message}</p>
                    </div>
                    {!n.read && (
                      <button
                        onClick={() => handleMarkRead(n.id)}
                        className="ic-btn-secondary h-7 px-2.5 text-[11px] shrink-0"
                      >
                        <CheckCircle2 className="w-3 h-3 text-[#16A34A]" />
                        <span>Acknowledge</span>
                      </button>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Anomaly Alerts Table */}
          <div className="ic-card overflow-hidden">
            <div className="p-4 border-b border-[#E2E8F0] flex items-center justify-between">
              <div className="flex items-center gap-2">
                <AlertTriangle className="w-4 h-4 text-[#DC2626]" />
                <h2 className="text-sm font-semibold text-[#172033]">Active Cost Anomaly Alerts</h2>
              </div>
              <span className="text-xs text-[#64748B]">{filteredAnomalies.length} matched</span>
            </div>

            <div className="divide-y divide-[#E2E8F0]">
              {filteredAnomalies.map((a) => (
                <div
                  key={a.id}
                  className="p-4 hover:bg-[#F8FAFC] transition-colors flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs"
                >
                  <div className="space-y-1">
                    <div className="flex items-center gap-2 flex-wrap">
                      <StatusBadge label={a.severity} tone={severityTone(a.severity)} />
                      <span className="font-mono font-semibold text-[#2563EB]">{a.id}</span>
                      <span className="font-semibold text-[#172033]">{a.service}</span>
                      <span className="font-mono text-[11px] text-[#64748B]">{a.resourceId}</span>
                    </div>
                    <p className="text-[#64748B]">{a.summary}</p>
                  </div>

                  <div className="flex items-center gap-3 shrink-0">
                    <div className="text-right">
                      <div className="font-semibold text-[#172033] tabular-nums">
                        {formatCurrency(a.actualCost)}
                      </div>
                      <div className="text-[11px] text-[#DC2626] tabular-nums">
                        +{a.deviationPercentage.toFixed(1)}% vs baseline
                      </div>
                    </div>
                    <Link
                      href={`/anomalies/${a.id}`}
                      className="ic-btn-secondary h-8 px-2.5 text-[11px]"
                    >
                      <span>Inspect</span>
                      <ArrowUpRight className="w-3 h-3" />
                    </Link>
                    {isFinOpsEngineer && (
                      <Link
                        href={`/root-cause/${a.id}`}
                        className="ic-btn-primary h-8 px-2.5 text-[11px]"
                      >
                        <span>RCA</span>
                      </Link>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Cloud Event Stream */}
        <div className="ic-card p-5 space-y-4 h-fit">
          <div className="flex items-center justify-between border-b border-[#E2E8F0] pb-3">
            <div className="flex items-center gap-2">
              <Activity className="w-4 h-4 text-[#2563EB]" />
              <h2 className="text-sm font-semibold text-[#172033]">Multi-Cloud Event Stream</h2>
            </div>
            <span className="text-[11px] text-[#64748B]">{filteredEvents.length} events</span>
          </div>

          <div className="space-y-3 max-h-[540px] overflow-y-auto pr-1">
            {filteredEvents.map((ev) => (
              <div key={ev.id} className="p-3 rounded-lg bg-[#F8FAFC] border border-[#E2E8F0] space-y-1.5 text-xs">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono font-semibold text-[#172033]">{ev.event_name}</span>
                  <StatusBadge label={ev.provider} tone="info" />
                </div>
                <p className="text-[11px] text-[#64748B] leading-relaxed">{ev.details}</p>
                <div className="flex items-center justify-between text-[10px] text-[#94A3B8] pt-1">
                  <span className="font-mono truncate max-w-[160px]">{ev.resource_id || ev.event_source}</span>
                  <span>{ev.event_time ? formatDate(ev.event_time) : 'Recent'}</span>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
