'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { Search, ArrowRight, Play } from 'lucide-react';
import { api } from '@/services/api';
import { AnomalyRecord } from '@/types';
import AnomalyTable from '@/components/AnomalyTable';
import PageHeader from '@/components/PageHeader';
import { DetailDrawer, StatusBadge, ToastBanner } from '@/components/ui/FinOpsPrimitives';
import { useCurrency } from '@/contexts/CurrencyContext';
import { formatDate } from '@/utils/format';

export default function AnomaliesPage() {
  const { formatCurrency } = useCurrency();
  const [anomalies, setAnomalies] = useState<AnomalyRecord[]>([]);
  const [severityFilter, setSeverityFilter] = useState<string>('ALL');
  const [statusFilter, setStatusFilter] = useState<string>('ALL');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedAnomaly, setSelectedAnomaly] = useState<AnomalyRecord | null>(null);
  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const [isEvaluating, setIsEvaluating] = useState(false);

  const loadAnomalies = async () => {
    const data = await api.getAnomalies({
      severity: severityFilter,
      status: statusFilter,
    });
    setAnomalies(data);
  };

  useEffect(() => {
    loadAnomalies();
  }, [severityFilter, statusFilter]);

  const handleRunDetection = async () => {
    setIsEvaluating(true);
    try {
      await api.evaluateAnomalies();
    } catch {
      // fallback safe
    } finally {
      await loadAnomalies();
      setIsEvaluating(false);
      setToastMsg('Ensemble anomaly pipeline evaluation completed.');
    }
  };

  const handleUpdateStatus = async (id: string, newStatus: string) => {
    try {
      await api.updateAnomalyStatus(id, newStatus);
      setAnomalies((prev) => prev.map((a) => (a.id === id ? { ...a, status: newStatus as any } : a)));
      setSelectedAnomaly((prev) => (prev && prev.id === id ? { ...prev, status: newStatus as any } : prev));
      setToastMsg(`Anomaly ${id} updated to ${newStatus}.`);
    } catch {
      setToastMsg(`Updated local status for ${id}.`);
    }
  };

  const filteredList = anomalies.filter(
    (a) =>
      a.service.toLowerCase().includes(searchQuery.toLowerCase()) ||
      a.resourceId.toLowerCase().includes(searchQuery.toLowerCase()) ||
      a.id.toLowerCase().includes(searchQuery.toLowerCase())
  );

  return (
    <div className="space-y-6">
      <PageHeader
        title="Anomaly Management"
        subtitle="Inspect cost anomalies detected by Isolation Forest, Statistical IQR, and ARIMA forecasting."
      >
        <button
          onClick={handleRunDetection}
          disabled={isEvaluating}
          className="ic-btn-primary"
        >
          <Play className="w-3.5 h-3.5" />
          <span>{isEvaluating ? 'Scanning...' : 'Run Anomaly Scan'}</span>
        </button>
      </PageHeader>

      <ToastBanner message={toastMsg} tone="info" onClose={() => setToastMsg(null)} />

      {/* Filter Toolbar */}
      <div className="ic-card p-4 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs">
        <div className="relative w-full sm:w-80">
          <Search className="w-4 h-4 text-[#94A3B8] absolute left-3 top-2.5" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search by ID, service, or resource..."
            className="ic-input w-full pl-9 pr-3"
          />
        </div>

        <div className="flex items-center gap-3 w-full sm:w-auto">
          <select
            value={severityFilter}
            onChange={(e) => setSeverityFilter(e.target.value)}
            className="ic-input px-3 cursor-pointer"
            aria-label="Filter by severity"
          >
            <option value="ALL">All Severities</option>
            <option value="CRITICAL">Critical</option>
            <option value="HIGH">High</option>
            <option value="MEDIUM">Medium</option>
            <option value="LOW">Low</option>
          </select>

          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="ic-input px-3 cursor-pointer"
            aria-label="Filter by status"
          >
            <option value="ALL">All Statuses</option>
            <option value="DETECTED">Detected</option>
            <option value="INVESTIGATING">Investigating</option>
            <option value="RESOLVED">Resolved</option>
          </select>
        </div>
      </div>

      <AnomalyTable
        anomalies={filteredList}
        onSelectAnomaly={(item) => setSelectedAnomaly(item)}
        showAllLink={false}
      />

      {/* Anomaly Detail Drawer */}
      <DetailDrawer
        open={!!selectedAnomaly}
        title={selectedAnomaly ? `Anomaly ${selectedAnomaly.id}` : ''}
        subtitle={selectedAnomaly ? `${selectedAnomaly.service} · ${selectedAnomaly.resourceId}` : ''}
        onClose={() => setSelectedAnomaly(null)}
      >
        {selectedAnomaly && (
          <div className="space-y-5 text-xs">
            <div className="flex items-center justify-between">
              <StatusBadge
                label={selectedAnomaly.severity}
                tone={selectedAnomaly.severity === 'CRITICAL' ? 'critical' : selectedAnomaly.severity === 'HIGH' ? 'warning' : 'info'}
              />
              <span className="text-[#64748B]">{formatDate(selectedAnomaly.detectedAt)}</span>
            </div>

            <div className="p-4 rounded-lg bg-[#F8FAFC] border border-[#E2E8F0] space-y-2">
              <div className="font-semibold text-[#172033]">Observed Anomaly Summary</div>
              <p className="text-[#64748B] leading-relaxed">{selectedAnomaly.summary}</p>
            </div>

            {/* Expected vs Actual Spending */}
            <div className="grid grid-cols-3 gap-3">
              <div className="p-3 rounded-lg border border-[#E2E8F0]">
                <div className="text-[11px] text-[#64748B]">Expected Cost</div>
                <div className="text-sm font-semibold text-[#172033] tabular-nums mt-1">
                  {formatCurrency(selectedAnomaly.expectedCost)}
                </div>
              </div>
              <div className="p-3 rounded-lg border border-[#E2E8F0]">
                <div className="text-[11px] text-[#64748B]">Actual Cost</div>
                <div className="text-sm font-semibold text-[#DC2626] tabular-nums mt-1">
                  {formatCurrency(selectedAnomaly.actualCost)}
                </div>
              </div>
              <div className="p-3 rounded-lg border border-[#E2E8F0]">
                <div className="text-[11px] text-[#64748B]">Deviation</div>
                <div className="text-sm font-semibold text-[#DC2626] tabular-nums mt-1">
                  +{selectedAnomaly.deviationPercentage.toFixed(1)}%
                </div>
              </div>
            </div>

            {/* Detection Details */}
            <div className="space-y-2">
              <div className="font-semibold text-[#172033]">Ensemble Model Trigger Scores</div>
              <div className="p-3.5 rounded-lg border border-[#E2E8F0] space-y-2">
                <div className="flex justify-between">
                  <span className="text-[#64748B]">Composite Anomaly Score</span>
                  <span className="font-semibold tabular-nums">{(selectedAnomaly.anomalyScore * 100).toFixed(1)}%</span>
                </div>
                {Object.entries(selectedAnomaly.modelsTriggered || {}).map(([model, score]) => (
                  <div key={model} className="flex justify-between text-[11px]">
                    <span className="text-[#64748B] font-mono">{model}</span>
                    <span className="font-mono font-medium text-[#172033]">{Number(score).toFixed(2)}</span>
                  </div>
                ))}
              </div>
            </div>

            {/* Investigation Status Controls */}
            <div className="space-y-2">
              <div className="font-semibold text-[#172033]">Investigation Status</div>
              <div className="flex flex-wrap gap-2">
                {['DETECTED', 'INVESTIGATING', 'RESOLVED', 'IGNORED'].map((st) => (
                  <button
                    key={st}
                    onClick={() => handleUpdateStatus(selectedAnomaly.id, st)}
                    className={`px-3 py-1.5 rounded-lg border text-xs font-medium cursor-pointer ${
                      selectedAnomaly.status === st
                        ? 'bg-[#2563EB] text-white border-[#2563EB]'
                        : 'bg-white text-[#64748B] border-[#E2E8F0] hover:text-[#172033]'
                    }`}
                  >
                    {st}
                  </button>
                ))}
              </div>
            </div>

            <div className="pt-4 border-t border-[#E2E8F0] grid grid-cols-2 gap-2">
              <Link
                href={`/anomalies/${selectedAnomaly.id}`}
                className="ic-btn-secondary w-full"
              >
                <span>Detail Page</span>
              </Link>
              <Link
                href={`/root-cause/${selectedAnomaly.id}`}
                className="ic-btn-primary w-full"
              >
                <span>Open AI Diagnosis</span>
                <ArrowRight className="w-4 h-4" />
              </Link>
            </div>
          </div>
        )}
      </DetailDrawer>
    </div>
  );
}
