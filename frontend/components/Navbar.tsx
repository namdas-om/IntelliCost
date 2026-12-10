'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  Bell,
  ChevronRight,
  LogOut,
  Sliders,
  Menu,
  CheckCircle2,
  Calendar,
  Cloud,
} from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import { useFilter, DateRangePreset } from '@/contexts/FilterContext';
import { useCurrency } from '@/contexts/CurrencyContext';
import { api } from '@/services/api';

interface NavbarProps {
  onOpenMobileMenu?: () => void;
}

export default function Navbar({ onOpenMobileMenu }: NavbarProps) {
  const pathname = usePathname();
  const { user, logout, isDemoUser, portalMode } = useAuth();
  const {
    dateRange,
    setDateRange,
    selectedAccountId,
    setSelectedAccountId,
    accounts,
  } = useFilter();
  const { currency, setCurrency } = useCurrency();

  const [showProfileMenu, setShowProfileMenu] = useState(false);
  const [showNotifications, setShowNotifications] = useState(false);
  const [notifications, setNotifications] = useState<any[]>([]);

  useEffect(() => {
    api
      .getNotifications?.()
      .then((list: any[]) => {
        if (Array.isArray(list)) setNotifications(list);
      })
      .catch(() => {});
  }, []);

  const getBreadcrumbs = () => {
    const parts = pathname.split('/').filter(Boolean);
    if (parts.length === 0 || parts[0] === 'dashboard') {
      return { section: 'Overview', title: 'Cloud Cost Overview' };
    }

    const map: Record<string, { section: string; title: string }> = {
      accounts: { section: 'Infrastructure', title: 'Cloud Accounts' },
      resources: { section: 'Infrastructure', title: 'Resource Explorer' },
      alerts: { section: 'Infrastructure', title: 'Alerts & Event Stream' },
      analytics: { section: 'Core', title: 'Cost Explorer' },
      anomalies: { section: 'Detect & Diagnose', title: 'Anomaly Management' },
      'root-cause': { section: 'Detect & Diagnose', title: 'AI Diagnosis' },
      recommendations: { section: 'Optimize & Remediate', title: 'Optimization' },
      approvals: { section: 'Optimize & Remediate', title: 'Approval Queue' },
      remediation: { section: 'Optimize & Remediate', title: 'Remediation' },
      monitoring: { section: 'Infrastructure', title: 'System Monitoring' },
      reports: { section: 'Governance', title: 'Reports' },
      settings: { section: 'Governance', title: 'Settings' },
    };

    return map[parts[0]] || { section: 'Console', title: parts[0] };
  };

  if (pathname === '/' || pathname.startsWith('/auth')) {
    return null;
  }

  const crumb = getBreadcrumbs();
  const unreadCount = notifications.filter((n) => !n.read).length;

  const handleMarkRead = async (id: string) => {
    setNotifications((prev) => prev.map((n) => (n.id === id ? { ...n, read: true } : n)));
    try {
      await api.markNotificationRead(id);
    } catch {
      // ignore if offline
    }
  };

  return (
    <header className="sticky top-0 z-30 w-full h-16 border-b border-[#E2E8F0] bg-white">
      <div className="flex h-full items-center justify-between px-4 sm:px-6 gap-3">
        {/* Left: Mobile Menu + Breadcrumb & Page Title */}
        <div className="flex items-center gap-3 min-w-0">
          <button
            onClick={onOpenMobileMenu}
            className="md:hidden p-2 rounded-lg text-[#64748B] hover:text-[#172033] hover:bg-slate-100 cursor-pointer"
            aria-label="Open navigation menu"
          >
            <Menu className="w-5 h-5" />
          </button>

          <div className="flex items-center gap-1.5 text-xs truncate">
            <span className="text-[#64748B] hidden sm:inline">{crumb.section}</span>
            <ChevronRight className="w-3.5 h-3.5 text-[#94A3B8] hidden sm:inline" />
            <span className="font-semibold text-[#172033] text-sm truncate">{crumb.title}</span>
          </div>
        </div>

        {/* Right Controls: Date Range, Provider/Account Filter, Currency, Notifications, Profile */}
        <div className="flex items-center gap-2.5 shrink-0">
          {/* Date Range Selector */}
          <div className="hidden lg:flex items-center gap-1.5 bg-[#F8FAFC] border border-[#E2E8F0] rounded-lg px-2 py-1 text-xs">
            <Calendar className="w-3.5 h-3.5 text-[#64748B]" />
            {(['7D', '30D', '90D', 'YTD'] as DateRangePreset[]).map((range) => (
              <button
                key={range}
                onClick={() => setDateRange(range)}
                className={`px-2 py-0.5 rounded-md text-xs transition-colors cursor-pointer ${
                  dateRange === range
                    ? 'bg-white text-[#2563EB] font-semibold shadow-xs border border-[#E2E8F0]'
                    : 'text-[#64748B] hover:text-[#172033]'
                }`}
              >
                {range}
              </button>
            ))}
          </div>

          {/* Cloud Provider / Account Filter */}
          <div className="hidden sm:flex items-center gap-1.5 bg-[#F8FAFC] border border-[#E2E8F0] rounded-lg px-2.5 h-9 text-xs">
            <Cloud className="w-3.5 h-3.5 text-[#2563EB]" />
            <select
              value={selectedAccountId}
              onChange={(e) => setSelectedAccountId(e.target.value)}
              className="bg-transparent text-xs font-medium text-[#172033] focus:outline-none cursor-pointer max-w-[160px]"
              aria-label="Filter by cloud account"
            >
              <option value="ALL">All Clouds (Multi-Cloud)</option>
              {accounts.map((acc) => (
                <option key={acc.id} value={acc.id}>
                  {(acc.provider || 'AWS')} · {acc.name.replace('AWS ', '')}
                </option>
              ))}
            </select>
          </div>

          {/* Currency Switcher ($ USD | ₹ INR) */}
          <div className="flex items-center bg-[#F8FAFC] border border-[#E2E8F0] rounded-lg p-0.5 text-xs font-medium h-9">
            <button
              onClick={() => setCurrency('USD')}
              className={`px-2 py-1 rounded-md transition-colors cursor-pointer ${
                currency === 'USD'
                  ? 'bg-white text-[#2563EB] shadow-xs font-semibold border border-[#E2E8F0]'
                  : 'text-[#64748B] hover:text-[#172033]'
              }`}
              title="Display financial amounts in USD ($)"
            >
              $ USD
            </button>
            <button
              onClick={() => setCurrency('INR')}
              className={`px-2 py-1 rounded-md transition-colors cursor-pointer ${
                currency === 'INR'
                  ? 'bg-white text-[#2563EB] shadow-xs font-semibold border border-[#E2E8F0]'
                  : 'text-[#64748B] hover:text-[#172033]'
              }`}
              title="Display financial amounts in INR (₹)"
            >
              ₹ INR
            </button>
          </div>

          {/* Notifications Dropdown */}
          <div className="relative">
            <button
              onClick={() => {
                setShowNotifications(!showNotifications);
                setShowProfileMenu(false);
              }}
              className="relative p-2 rounded-lg text-[#64748B] hover:text-[#172033] hover:bg-slate-100 transition-colors cursor-pointer"
              aria-label="View notifications"
            >
              <Bell className="w-4 h-4" />
              {unreadCount > 0 && (
                <span className="absolute top-1.5 right-1.5 w-2 h-2 rounded-full bg-[#DC2626]" />
              )}
            </button>

            {showNotifications && (
              <div className="absolute right-0 mt-2 w-80 rounded-xl bg-white border border-[#E2E8F0] shadow-lg p-3 z-50 text-xs">
                <div className="flex items-center justify-between pb-2 border-b border-[#E2E8F0]">
                  <span className="font-semibold text-[#172033]">FinOps Alerts</span>
                  <span className="text-[11px] text-[#64748B]">{unreadCount} unread</span>
                </div>
                <div className="max-h-64 overflow-y-auto divide-y divide-slate-100 mt-1">
                  {notifications.length === 0 ? (
                    <div className="py-6 text-center text-[#94A3B8]">
                      No recent notifications.
                    </div>
                  ) : (
                    notifications.slice(0, 6).map((n) => (
                      <div
                        key={n.id}
                        onClick={() => handleMarkRead(n.id)}
                        className={`py-2.5 px-1 cursor-pointer rounded hover:bg-slate-50 ${
                          n.read ? 'opacity-60' : ''
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-semibold text-[#172033] truncate">{n.title}</span>
                          {!n.read && <span className="w-1.5 h-1.5 rounded-full bg-[#2563EB] shrink-0" />}
                        </div>
                        <p className="text-[11px] text-[#64748B] mt-0.5 line-clamp-2">{n.message}</p>
                      </div>
                    ))
                  )}
                </div>
              </div>
            )}
          </div>

          {/* User Profile Dropdown */}
          <div className="relative">
            <button
              onClick={() => {
                setShowProfileMenu(!showProfileMenu);
                setShowNotifications(false);
              }}
              className="flex items-center gap-2 p-1 pr-2 rounded-lg hover:bg-slate-100 transition-colors text-xs cursor-pointer"
            >
              <div className="w-7 h-7 rounded-full bg-[#172033] text-white font-semibold flex items-center justify-center text-xs">
                {user?.fullName ? user.fullName[0] : 'O'}
              </div>
              <div className="hidden xl:block text-left">
                <div className="font-semibold text-[#172033] text-xs leading-none">
                  {user?.fullName || 'Om Namdas'}
                </div>
                <div className="text-[11px] text-[#64748B] mt-0.5">
                  {user?.organizationName || 'VIT'} · {user?.role || 'FINOPS_ENGINEER'}
                </div>
              </div>
            </button>

            {showProfileMenu && (
              <div className="absolute right-0 mt-2 w-56 rounded-xl bg-white border border-[#E2E8F0] shadow-lg p-2 z-50 text-xs">
                <div className="px-3 py-2 border-b border-[#E2E8F0]">
                  <div className="font-semibold text-[#172033]">{user?.fullName}</div>
                  <div className="text-[#64748B] text-[11px] truncate">{user?.email}</div>
                  {isDemoUser && (
                    <span className="mt-1.5 inline-flex items-center gap-1 text-[10px] font-medium text-[#2563EB] bg-blue-50 px-2 py-0.5 rounded border border-blue-200">
                      <CheckCircle2 className="w-3 h-3" />
                      Demo Workspace
                    </span>
                  )}
                </div>

                <div className="py-1 space-y-0.5">
                  <Link
                    href="/auth/login"
                    onClick={() => setShowProfileMenu(false)}
                    className="flex items-center gap-2 px-3 py-2 text-[#2563EB] hover:bg-blue-50 rounded-lg transition-colors font-medium"
                  >
                    <Cloud className="w-4 h-4" />
                    {portalMode === 'COMPANY' ? 'Switch to FinOps Engineer' : 'Switch to Company Login'}
                  </Link>
                  {portalMode === 'FINOPS' && (
                    <Link
                      href="/settings"
                      onClick={() => setShowProfileMenu(false)}
                      className="flex items-center gap-2 px-3 py-2 text-[#172033] hover:bg-slate-50 rounded-lg transition-colors"
                    >
                      <Sliders className="w-4 h-4 text-[#64748B]" />
                      Settings
                    </Link>
                  )}
                </div>

                <div className="pt-1 border-t border-[#E2E8F0]">
                  <button
                    onClick={() => {
                      logout();
                      setShowProfileMenu(false);
                    }}
                    className="flex items-center gap-2 w-full px-3 py-2 text-[#DC2626] hover:bg-red-50 rounded-lg transition-colors text-left cursor-pointer"
                  >
                    <LogOut className="w-4 h-4" />
                    Sign Out
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </header>
  );
}
