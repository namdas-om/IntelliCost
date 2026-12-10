'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { AnomalyRecord, Severity } from '@/types';
import { ArrowUpRight, ChevronRight, Activity, ArrowUpDown } from 'lucide-react';
import { useCurrency } from '@/contexts/CurrencyContext';
import { StatusBadge } from '@/components/ui/FinOpsPrimitives';
import { formatDate } from '@/utils/format';

interface AnomalyTableProps {
  anomalies: AnomalyRecord[];
  onSelectAnomaly?: (anomaly: AnomalyRecord) => void;
  showAllLink?: boolean;
}

export default function AnomalyTable({
  anomalies,
  onSelectAnomaly,
  showAllLink = true,
}: AnomalyTableProps) {
  const { formatCurrency } = useCurrency();
  const [sortBy, setSortBy] = useState<'detectedAt' | 'actualCost' | 'deviationPercentage'>('detectedAt');
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('desc');
  const [page, setPage] = useState(1);
  const pageSize = 8;

  const toggleSort = (field: 'detectedAt' | 'actualCost' | 'deviationPercentage') => {
    if (sortBy === field) {
      setSortDir((prev) => (prev === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortBy(field);
      setSortDir('desc');
    }
  };

  const sorted = [...anomalies].sort((a, b) => {
    const dir = sortDir === 'asc' ? 1 : -1;
    if (sortBy === 'actualCost') return (a.actualCost - b.actualCost) * dir;
    if (sortBy === 'deviationPercentage') return (a.deviationPercentage - b.deviationPercentage) * dir;
    return a.detectedAt.localeCompare(b.detectedAt) * dir;
  });

  const totalPages = Math.max(1, Math.ceil(sorted.length / pageSize));
  const paginated = sorted.slice((page - 1) * pageSize, page * pageSize);

  const getSeverityBadge = (severity: Severity) => {
    switch (severity) {
      case 'CRITICAL':
        return <StatusBadge label="Critical" tone="critical" />;
      case 'HIGH':
        return <StatusBadge label="High" tone="warning" />;
      case 'MEDIUM':
        return <StatusBadge label="Medium" tone="info" />;
      case 'LOW':
        return <StatusBadge label="Low" tone="neutral" />;
    }
  };

  const getStatusBadge = (status: string) => {
    switch (status) {
      case 'DETECTED':
        return <StatusBadge label="Detected" tone="critical" />;
      case 'INVESTIGATING':
        return <StatusBadge label="Investigating" tone="warning" />;
      case 'RESOLVED':
        return <StatusBadge label="Resolved" tone="success" />;
      default:
        return <StatusBadge label={status} tone="neutral" />;
    }
  };

  return (
    <div className="ic-card overflow-hidden">
      <div className="flex items-center justify-between p-5 border-b border-[#E2E8F0]">
        <div>
          <h3 className="text-sm font-semibold text-[#172033] flex items-center gap-2">
            <Activity className="w-4 h-4 text-[#2563EB]" />
            Cost Anomalies
          </h3>
          <p className="text-xs text-[#64748B] mt-0.5">
            Detected by Isolation Forest + Statistical IQR + ARIMA residual ensemble
          </p>
        </div>

        {showAllLink && (
          <Link
            href="/anomalies"
            className="text-xs font-semibold text-[#2563EB] hover:text-[#1D4ED8] flex items-center gap-1"
          >
            <span>View All ({anomalies.length})</span>
            <ChevronRight className="w-3.5 h-3.5" />
          </Link>
        )}
      </div>

      <div className="overflow-x-auto">
        <table className="w-full text-left text-xs text-[#172033]">
          <thead className="bg-[#F8FAFC] text-[11px] font-medium text-[#64748B] border-b border-[#E2E8F0]">
            <tr>
              <th className="py-3 px-4">ID</th>
              <th className="py-3 px-4">Provider</th>
              <th className="py-3 px-4">Service & Resource</th>
              <th className="py-3 px-4 cursor-pointer select-none" onClick={() => toggleSort('detectedAt')}>
                <span className="inline-flex items-center gap-1">
                  Detected At <ArrowUpDown className="w-3 h-3" />
                </span>
              </th>
              <th className="py-3 px-4 text-right">Expected</th>
              <th className="py-3 px-4 text-right cursor-pointer select-none" onClick={() => toggleSort('actualCost')}>
                <span className="inline-flex items-center justify-end gap-1">
                  Actual <ArrowUpDown className="w-3 h-3" />
                </span>
              </th>
              <th className="py-3 px-4 text-right cursor-pointer select-none" onClick={() => toggleSort('deviationPercentage')}>
                <span className="inline-flex items-center justify-end gap-1">
                  Deviation <ArrowUpDown className="w-3 h-3" />
                </span>
              </th>
              <th className="py-3 px-4 text-center">Severity</th>
              <th className="py-3 px-4 text-center">Status</th>
              <th className="py-3 px-4 text-right">Action</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#E2E8F0]">
            {paginated.length === 0 ? (
              <tr>
                <td colSpan={10} className="py-8 text-center text-[#94A3B8]">
                  No anomalies matched the current filters.
                </td>
              </tr>
            ) : (
              paginated.map((item) => (
                <tr
                  key={item.id}
                  onClick={() => onSelectAnomaly && onSelectAnomaly(item)}
                  className="hover:bg-slate-50 transition-colors cursor-pointer"
                >
                  <td className="py-3.5 px-4 font-mono text-[11px] text-[#64748B] whitespace-nowrap">
                    {item.id}
                  </td>
                  <td className="py-3.5 px-4 whitespace-nowrap font-medium text-[#172033]">
                    AWS
                  </td>
                  <td className="py-3.5 px-4 max-w-[220px]">
                    <div className="font-medium text-[#172033] truncate">{item.service}</div>
                    <div className="text-[11px] font-mono text-[#64748B] truncate">
                      {item.resourceId}
                    </div>
                  </td>
                  <td className="py-3.5 px-4 text-[11px] text-[#64748B] whitespace-nowrap">
                    {formatDate(item.detectedAt)}
                  </td>
                  <td className="py-3.5 px-4 text-right font-mono text-[#64748B] tabular-nums whitespace-nowrap">
                    {formatCurrency(item.expectedCost)}
                  </td>
                  <td className="py-3.5 px-4 text-right font-mono font-semibold text-[#172033] tabular-nums whitespace-nowrap">
                    {formatCurrency(item.actualCost)}
                  </td>
                  <td className="py-3.5 px-4 text-right whitespace-nowrap tabular-nums">
                    <div className="font-mono font-semibold text-[#DC2626] inline-flex items-center gap-0.5">
                      <ArrowUpRight className="w-3 h-3" />
                      +{item.deviationPercentage.toFixed(1)}%
                    </div>
                  </td>
                  <td className="py-3.5 px-4 text-center whitespace-nowrap">{getSeverityBadge(item.severity)}</td>
                  <td className="py-3.5 px-4 text-center whitespace-nowrap">{getStatusBadge(item.status)}</td>
                  <td className="py-3.5 px-4 text-right whitespace-nowrap">
                    <Link
                      href={`/root-cause?anomalyId=${item.id}`}
                      onClick={(e) => e.stopPropagation()}
                      className="ic-btn-secondary h-7 px-2.5 text-[11px]"
                    >
                      <span>Diagnose</span>
                      <ChevronRight className="w-3 h-3" />
                    </Link>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {totalPages > 1 && (
        <div className="flex items-center justify-between px-5 py-3 border-t border-[#E2E8F0] bg-[#F8FAFC] text-xs text-[#64748B]">
          <span>
            Page {page} of {totalPages} ({sorted.length} anomalies)
          </span>
          <div className="flex items-center gap-1.5">
            <button
              disabled={page <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              className="ic-btn-secondary h-7 px-2.5 text-xs disabled:opacity-50"
            >
              Previous
            </button>
            <button
              disabled={page >= totalPages}
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              className="ic-btn-secondary h-7 px-2.5 text-xs disabled:opacity-50"
            >
              Next
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
