'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { ArrowLeft, Server, AlertTriangle, Lightbulb } from 'lucide-react';
import PageHeader from '@/components/PageHeader';
import { StatusBadge } from '@/components/ui/FinOpsPrimitives';
import { api } from '@/services/api';
import { AnomalyRecord, Recommendation } from '@/types';
import { useCurrency } from '@/contexts/CurrencyContext';

export default function ResourceDetailPage() {
  const params = useParams<{ id: string }>();
  const resourceId = params?.id || '';
  const { formatCurrency } = useCurrency();

  const [resource, setResource] = useState<any | null>(null);
  const [anomalies, setAnomalies] = useState<AnomalyRecord[]>([]);
  const [recommendations, setRecommendations] = useState<Recommendation[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function load() {
      setLoading(true);
      try {
        const [resData, allAnoms, allRecs] = await Promise.all([
          api.getResourceById(resourceId).catch(() => null),
          api.getAnomalies().catch(() => []),
          api.getRecommendations().catch(() => []),
        ]);
        setResource(resData);
        setAnomalies(allAnoms.filter((a) => a.resourceId === resourceId));
        setRecommendations(allRecs.filter((r) => r.resourceId === resourceId));
      } finally {
        setLoading(false);
      }
    }
    if (resourceId) load();
  }, [resourceId]);

  if (loading) {
    return <div className="p-8 text-xs text-[#64748B]">Loading resource metadata...</div>;
  }

  if (!resource) {
    return (
      <div className="ic-card p-8 text-center space-y-3">
        <div className="text-sm font-semibold text-[#172033]">Resource not found ({resourceId})</div>
        <Link href="/resources" className="ic-btn-secondary inline-flex">
          <ArrowLeft className="w-3.5 h-3.5" />
          Back to Resource Explorer
        </Link>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title={resource.name || resource.id}
        subtitle={`${resource.service} · ${resource.resource_type} · ${resource.region}`}
      >
        <Link href="/resources" className="ic-btn-secondary">
          <ArrowLeft className="w-3.5 h-3.5" />
          All Resources
        </Link>
      </PageHeader>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="ic-card p-5">
          <div className="text-xs text-[#64748B]">Estimated Monthly Spend</div>
          <div className="text-2xl font-semibold text-[#172033] tabular-nums mt-1">
            {formatCurrency(resource.monthly_cost_usd ?? 0)}
          </div>
          <div className="text-[11px] text-[#64748B] mt-1 font-mono">{resource.id}</div>
        </div>
        <div className="ic-card p-5">
          <div className="text-xs text-[#64748B]">Runtime State & Provenance</div>
          <div className="flex items-center gap-2 mt-2">
            <StatusBadge
              label={resource.state}
              tone={resource.state === 'running' || resource.state === 'active' ? 'success' : 'warning'}
            />
            {resource.is_synthetic && <StatusBadge label="Synthetic Demo" tone="info" />}
          </div>
          <div className="text-[11px] text-[#64748B] mt-2">Account: {resource.account_id}</div>
        </div>
        <div className="ic-card p-5">
          <div className="text-xs text-[#64748B]">Configuration Spec</div>
          <pre className="text-[11px] font-mono text-[#172033] mt-2 overflow-x-auto">
            {JSON.stringify(resource.configuration || {}, null, 2)}
          </pre>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="ic-card p-5 space-y-3 text-xs">
          <div className="flex items-center gap-2 font-semibold text-[#172033]">
            <AlertTriangle className="w-4 h-4 text-[#DC2626]" />
            Linked Cost Anomalies ({anomalies.length})
          </div>
          {anomalies.length === 0 ? (
            <div className="text-[#94A3B8] py-4">No cost anomalies recorded on this resource.</div>
          ) : (
            anomalies.map((a) => (
              <div key={a.id} className="p-3 rounded-lg bg-[#F8FAFC] border border-[#E2E8F0] flex items-center justify-between">
                <div>
                  <div className="font-semibold text-[#172033]">{a.id} · {a.severity}</div>
                  <div className="text-[#64748B]">{a.summary}</div>
                </div>
                <Link href={`/anomalies/${a.id}`} className="ic-btn-secondary h-7 px-2.5 text-[11px]">
                  Inspect
                </Link>
              </div>
            ))
          )}
        </div>

        <div className="ic-card p-5 space-y-3 text-xs">
          <div className="flex items-center gap-2 font-semibold text-[#172033]">
            <Lightbulb className="w-4 h-4 text-[#2563EB]" />
            Optimization Opportunities ({recommendations.length})
          </div>
          {recommendations.length === 0 ? (
            <div className="text-[#94A3B8] py-4">No active rightsizing recommendations.</div>
          ) : (
            recommendations.map((r) => (
              <div key={r.id} className="p-3 rounded-lg bg-[#F8FAFC] border border-[#E2E8F0] flex items-center justify-between">
                <div>
                  <div className="font-semibold text-[#172033]">{r.title}</div>
                  <div className="text-[#16A34A] font-medium">
                    Save {formatCurrency(r.estimatedMonthlySavings)}/mo
                  </div>
                </div>
                <Link href={`/recommendations/${r.id}`} className="ic-btn-primary h-7 px-2.5 text-[11px]">
                  Review
                </Link>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
