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
    neutral: 'bg-[#F2F4F7] text-[#667085] border-[#E4E7EC]',
    info: 'bg-[#EFF4FF] text-[#3157A4] border-[#D0DDF7]',
    success: 'bg-[#ECFDF5] text-[#16845B] border-[#C6EFE0]',
    warning: 'bg-[#FEF9EC] text-[#A87212] border-[#F6E2AE]',
    critical: 'bg-[#FEF3F2] text-[#D04444] border-[#F9D0CE]',
  };

  return (
    <span
      className={`inline-flex items-center px-2 py-0.5 rounded-[5px] border text-[11px] font-medium whitespace-nowrap ${styles[tone]}`}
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
      <div className="fixed inset-0 bg-[#202938]/25" onClick={onClose} />
      <aside className="relative w-full max-w-xl bg-white border-l border-[#E4E7EC] h-full flex flex-col shadow-lg z-10">
        <div className="flex items-center justify-between px-6 py-4 border-b border-[#E4E7EC] shrink-0">
          <div className="min-w-0">
            <h2 className="text-[15px] font-semibold text-[#202938] truncate">{title}</h2>
            {subtitle && <p className="text-xs text-[#667085] mt-0.5 truncate">{subtitle}</p>}
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-md text-[#667085] hover:text-[#202938] hover:bg-[#F7F8FA] transition-colors cursor-pointer"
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
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#202938]/30">
      <div className="w-full max-w-md rounded-lg bg-white border border-[#E4E7EC] shadow-lg p-5 space-y-4">
        <div className="flex items-start gap-3">
          <div
            className={`p-2 rounded-md shrink-0 ${
              tone === 'danger' ? 'bg-[#FEF3F2] text-[#D04444]' : 'bg-[#EFF4FF] text-[#3157A4]'
            }`}
          >
            {tone === 'danger' ? <AlertTriangle className="w-4 h-4" /> : <Info className="w-4 h-4" />}
          </div>
          <div>
            <h3 className="text-sm font-semibold text-[#202938]">{title}</h3>
            <p className="text-xs text-[#667085] mt-1 leading-relaxed">{description}</p>
          </div>
        </div>

        {children}

        <div className="flex items-center justify-end gap-2 pt-3 border-t border-[#E4E7EC]">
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
            className={`h-8 px-3.5 rounded-md text-xs font-medium text-white transition-colors cursor-pointer disabled:opacity-50 ${
              tone === 'danger' ? 'bg-[#D04444] hover:bg-[#B83737]' : 'bg-[#3157A4] hover:bg-[#264687]'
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
      <div className="h-4 bg-[#E4E7EC] rounded w-1/3" />
      {Array.from({ length: rows }).map((_, i) => (
        <div key={i} className="h-9 bg-[#F2F4F7] rounded w-full" />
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
      <div className="text-sm font-semibold text-[#202938]">{title}</div>
      <p className="text-xs text-[#667085] max-w-md mx-auto">{description}</p>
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
    <div className="rounded-lg bg-[#FEF3F2] border border-[#F9D0CE] p-4 flex items-center justify-between text-xs text-[#D04444]">
      <span>{message}</span>
      {onRetry && (
        <button
          onClick={onRetry}
          className="px-3 py-1 rounded-md bg-white border border-[#F9D0CE] text-[#D04444] hover:bg-[#FEF3F2] font-medium cursor-pointer"
        >
          Retry
        </button>
      )}
    </div>
  );
}

export function ToastBanner({
  message,
  tone = 'info',
  onClose,
}: {
  message: string | null;
  tone?: 'info' | 'success' | 'warning';
  onClose: () => void;
}) {
  if (!message) return null;

  const toneClass =
    tone === 'success'
      ? 'bg-[#ECFDF5] border-[#C6EFE0] text-[#16845B]'
      : tone === 'warning'
        ? 'bg-[#FEF9EC] border-[#F6E2AE] text-[#A87212]'
        : 'bg-[#EFF4FF] border-[#D0DDF7] text-[#3157A4]';

  return (
    <div className={`rounded-lg border px-4 py-2.5 flex items-center justify-between text-xs ${toneClass}`}>
      <div className="flex items-center gap-2 font-medium">
        <CheckCircle2 className="w-4 h-4 shrink-0" />
        <span>{message}</span>
      </div>
      <button onClick={onClose} className="opacity-70 hover:opacity-100 cursor-pointer" aria-label="Dismiss notification">
        <X className="w-3.5 h-3.5" />
      </button>
    </div>
  );
}
