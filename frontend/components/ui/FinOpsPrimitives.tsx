'use client';

import React from 'react';
import { X, AlertTriangle, CheckCircle2, Info } from 'lucide-react';

export type BadgeTone = 'neutral' | 'info' | 'success' | 'warning' | 'critical';

export function StatusBadge({
  label,
  tone = 'neutral',
}: {
  label: string;
  tone?: BadgeTone;
}) {
  const styles: Record<BadgeTone, string> = {
    neutral: 'bg-slate-100 text-[#64748B] border-[#E2E8F0]',
    info: 'bg-blue-50 text-[#2563EB] border-blue-200',
    success: 'bg-emerald-50 text-[#16A34A] border-emerald-200',
    warning: 'bg-amber-50 text-[#D97706] border-amber-200',
    critical: 'bg-red-50 text-[#DC2626] border-red-200',
  };

  return (
    <span
      className={`inline-flex items-center px-2 py-0.5 rounded-md border text-[11px] font-medium whitespace-nowrap ${styles[tone]}`}
    >
      {label}
    </span>
  );
}

export function DetailDrawer({
  open,
  title,
  subtitle,
  onClose,
  children,
}: {
  open: boolean;
  title: string;
  subtitle?: string;
  onClose: () => void;
  children: React.ReactNode;
}) {
  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex justify-end">
      <div className="fixed inset-0 bg-slate-900/30" onClick={onClose} />
      <aside className="relative w-full max-w-xl bg-white border-l border-[#E2E8F0] h-full flex flex-col shadow-xl z-10">
        <div className="flex items-center justify-between px-6 py-4 border-b border-[#E2E8F0] shrink-0">
          <div className="min-w-0">
            <h2 className="text-base font-semibold text-[#172033] truncate">{title}</h2>
            {subtitle && <p className="text-xs text-[#64748B] mt-0.5 truncate">{subtitle}</p>}
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-[#64748B] hover:text-[#172033] hover:bg-slate-100 transition-colors cursor-pointer"
            aria-label="Close details"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
        <div className="flex-1 overflow-y-auto p-6 space-y-5">{children}</div>
      </aside>
    </div>
  );
}

export function ConfirmationDialog({
  open,
  title,
  description,
  confirmLabel = 'Confirm',
  cancelLabel = 'Cancel',
  tone = 'primary',
  isLoading = false,
  onConfirm,
  onCancel,
  children,
}: {
  open: boolean;
  title: string;
  description: string;
  confirmLabel?: string;
  cancelLabel?: string;
  tone?: 'primary' | 'danger';
  isLoading?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
  children?: React.ReactNode;
}) {
  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/35">
      <div className="w-full max-w-md rounded-xl bg-white border border-[#E2E8F0] shadow-xl p-6 space-y-4">
        <div className="flex items-start gap-3">
          <div
            className={`p-2 rounded-lg shrink-0 ${
              tone === 'danger' ? 'bg-red-50 text-[#DC2626]' : 'bg-blue-50 text-[#2563EB]'
            }`}
          >
            {tone === 'danger' ? <AlertTriangle className="w-4 h-4" /> : <Info className="w-4 h-4" />}
          </div>
          <div>
            <h3 className="text-sm font-semibold text-[#172033]">{title}</h3>
            <p className="text-xs text-[#64748B] mt-1 leading-relaxed">{description}</p>
          </div>
        </div>

        {children}

        <div className="flex items-center justify-end gap-2 pt-2 border-t border-[#E2E8F0]">
          <button
            type="button"
            onClick={onCancel}
            disabled={isLoading}
            className="ic-btn-secondary h-8 px-3 text-xs"
          >
            {cancelLabel}
          </button>
          <button
            type="button"
            onClick={onConfirm}
            disabled={isLoading}
            className={`h-8 px-3.5 rounded-lg text-xs font-medium text-white transition-colors cursor-pointer disabled:opacity-50 ${
              tone === 'danger' ? 'bg-[#DC2626] hover:bg-red-700' : 'bg-[#2563EB] hover:bg-[#1D4ED8]'
            }`}
          >
            {isLoading ? 'Processing...' : confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}

export function LoadingSkeleton({ rows = 4 }: { rows?: number }) {
  return (
    <div className="ic-card p-5 space-y-3 animate-pulse">
      <div className="h-4 bg-slate-200 rounded w-1/3" />
      {Array.from({ length: rows }).map((_, i) => (
        <div key={i} className="h-9 bg-slate-100 rounded w-full" />
      ))}
    </div>
  );
}

export function EmptyState({
  title,
  description,
  action,
}: {
  title: string;
  description: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="ic-card p-10 text-center space-y-2">
      <div className="text-sm font-semibold text-[#172033]">{title}</div>
      <p className="text-xs text-[#64748B] max-w-md mx-auto">{description}</p>
      {action && <div className="pt-2">{action}</div>}
    </div>
  );
}

export function ErrorState({
  message,
  onRetry,
}: {
  message: string;
  onRetry?: () => void;
}) {
  return (
    <div className="rounded-xl bg-red-50 border border-red-200 p-4 flex items-center justify-between text-xs text-[#DC2626]">
      <span>{message}</span>
      {onRetry && (
        <button
          onClick={onRetry}
          className="px-3 py-1 rounded-md bg-white border border-red-200 text-[#DC2626] font-medium hover:bg-red-50 cursor-pointer"
        >
          Retry
        </button>
      )}
    </div>
  );
}

export function ToastBanner({
  message,
  tone = 'success',
  onClose,
}: {
  message: string | null;
  tone?: 'success' | 'info' | 'warning';
  onClose?: () => void;
}) {
  if (!message) return null;
  const styles = {
    success: 'bg-emerald-50 border-emerald-200 text-emerald-900',
    info: 'bg-blue-50 border-blue-200 text-blue-900',
    warning: 'bg-amber-50 border-amber-200 text-amber-900',
  };
  return (
    <div className={`rounded-xl border px-4 py-2.5 text-xs flex items-center justify-between ${styles[tone]}`}>
      <div className="flex items-center gap-2 font-medium">
        <CheckCircle2 className="w-4 h-4 shrink-0" />
        <span>{message}</span>
      </div>
      {onClose && (
        <button onClick={onClose} className="text-xs underline ml-4 cursor-pointer">
          Dismiss
        </button>
      )}
    </div>
  );
}
