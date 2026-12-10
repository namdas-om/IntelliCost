'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import {
  Search,
  CheckCircle2,
  AlertTriangle,
} from 'lucide-react';
import PageHeader from '@/components/PageHeader';
import { useCurrency } from '@/contexts/CurrencyContext';
import { useFilter } from '@/contexts/FilterContext';
import { api } from '@/services/api';

interface ResourceItem {
  id: string;
  name: string;
  type: string;
  service: string;
  region: string;
  state: string;
  monthlyCost: number;
  hasOptimization: boolean;
  optimizationNote?: string;
}

export default function ResourcesPage() {
  const { formatCurrency } = useCurrency();
  const { selectedAccountId, refreshTrigger } = useFilter();
  const [resources, setResources] = useState<ResourceItem[]>([]);
  const [search, setSearch] = useState('');
  const [serviceFilter, setServiceFilter] = useState('ALL');
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    async function loadResources() {
      setIsLoading(true);
      try {
        const data = await api.getResources({ accountId: selectedAccountId });
        if (Array.isArray(data)) {
          setResources(
            data.map((r: any) => ({
              id: r.id,
              name: r.name || r.id,
              type: r.configuration?.instance_type || r.configuration?.instance_class || r.configuration?.volume_type || r.resource_type,
              service: r.service,
              region: r.region,
              state: r.state,
              monthlyCost: r.monthly_cost_usd ?? 0,
              hasOptimization: !!r.has_optimization,
              optimizationNote: r.optimization_note,
            }))
          );
        }
      } catch (err) {
        console.error('Failed to load cloud resources', err);
      } finally {
        setIsLoading(false);
      }
    }
    loadResources();
  }, [selectedAccountId, refreshTrigger]);

  const filtered = resources.filter((r) => {
    const matchesSearch =
      r.id.toLowerCase().includes(search.toLowerCase()) ||
      r.name.toLowerCase().includes(search.toLowerCase()) ||
      r.type.toLowerCase().includes(search.toLowerCase());
    const matchesService = serviceFilter === 'ALL' || r.service.includes(serviceFilter);
    return matchesSearch && matchesService;
  });

  return (
    <div className="space-y-6">
      <PageHeader
        title="Cloud Resource Explorer"
        subtitle="Live catalog of monitored AWS compute, storage, and networking assets with FinOps rightsizing flags."
      />

      <div className="p-4 rounded-lg bg-white border border-slate-200 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs shadow-xs">
        <div className="relative w-full sm:w-80">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by resource ID, name, or instance type..."
            className="w-full rounded-lg bg-slate-50 border border-slate-200 py-2 pl-9 pr-3 text-xs text-slate-900 placeholder-slate-400 focus:outline-none focus:border-blue-500"
          />
        </div>

        <div className="flex items-center gap-2 w-full sm:w-auto">
          <span className="text-slate-500 font-medium">Service:</span>
          <select
            value={serviceFilter}
            onChange={(e) => setServiceFilter(e.target.value)}
            className="rounded-lg bg-white border border-slate-200 px-3 py-1.5 text-xs text-slate-800 font-medium focus:outline-none focus:border-blue-500"
          >
            <option value="ALL">All Services</option>
            <option value="EC2">Amazon EC2</option>
            <option value="EBS">Amazon EBS</option>
            <option value="S3">Amazon S3</option>
            <option value="RDS">Amazon RDS</option>
          </select>
        </div>
      </div>

      <div className="rounded-lg bg-white border border-slate-200 overflow-hidden shadow-xs">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs text-slate-700">
            <thead className="bg-slate-50 text-[11px] uppercase tracking-wider text-slate-500 border-b border-slate-200 font-semibold">
              <tr>
                <th className="py-3 px-5">Resource & Service</th>
                <th className="py-3 px-5">Type & Configuration</th>
                <th className="py-3 px-5">Region</th>
                <th className="py-3 px-5">Status</th>
                <th className="py-3 px-5 text-right">Monthly Spend</th>
                <th className="py-3 px-5">FinOps Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {isLoading ? (
                <tr>
                  <td colSpan={6} className="py-8 text-center text-slate-400">
                    Loading live resource inventory...
                  </td>
                </tr>
              ) : filtered.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-8 text-center text-slate-400">
                    No resources matched the current filters.
                  </td>
                </tr>
              ) : (
                filtered.map((item) => (
                  <tr key={item.id} className="hover:bg-slate-50 transition-colors">
                    <td className="py-3.5 px-5">
                      <Link href={`/resources/${item.id}`} className="font-semibold text-[#3157A4] hover:underline">
                        {item.name}
                      </Link>
                      <div className="text-[11px] font-mono text-slate-500">{item.id}</div>
                    </td>
                    <td className="py-3.5 px-5">
                      <span className="font-medium text-slate-900">{item.type}</span>
                      <div className="text-[11px] text-slate-500">{item.service}</div>
                    </td>
                    <td className="py-3.5 px-5 font-mono text-slate-600">
                      {item.region}
                    </td>
                    <td className="py-3.5 px-5">
                      <span
                        className={`inline-flex items-center text-[10px] font-semibold px-2 py-0.5 rounded-full ${
                          item.state === 'running' || item.state === 'active'
                            ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                            : 'bg-amber-50 text-amber-700 border border-amber-200'
                        }`}
                      >
                        {item.state}
                      </span>
                    </td>
                    <td className="py-3.5 px-5 text-right font-mono font-semibold text-slate-900">
                      {formatCurrency(item.monthlyCost, { decimals: 2 })}
                    </td>
                    <td className="py-3.5 px-5">
                      {item.hasOptimization ? (
                        <Link
                          href="/recommendations"
                          className="inline-flex items-center gap-1 text-[11px] font-semibold text-amber-700 hover:underline"
                          title={item.optimizationNote}
                        >
                          <AlertTriangle className="w-3.5 h-3.5 text-amber-600" />
                          <span>Optimization Flagged</span>
                        </Link>
                      ) : (
                        <span className="inline-flex items-center gap-1 text-[11px] text-emerald-600 font-medium">
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          <span>Optimal</span>
                        </span>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
