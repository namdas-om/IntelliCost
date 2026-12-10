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
      resources: { section: 'Infrastructure', title: 'Resources' },
      alerts: { section: 'Infrastructure', title: 'Alerts' },
      analytics: { section: 'FinOps', title: 'Cost Explorer' },
      anomalies: { section: 'FinOps', title: 'Anomalies' },
      'root-cause': { section: 'FinOps', title: 'AI Diagnosis' },
      recommendations: { section: 'Operations', title: 'Optimization' },
      approvals: { section: 'Operations', title: 'Approval Queue' },
      remediation: { section: 'Operations', title: 'Remediation' },
      monitoring: { section: 'Infrastructure', title: 'Monitoring' },
      reports: { section: 'System', title: 'Reports' },
      settings: { section: 'System', title: 'Settings' },
    };

    return map[parts[0]] || { section: 'Console', title: parts[0] };
  };

  if (pathname === '/' || pathname === '/landing' || pathname.startsWith('/auth')) {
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
    <header className="sticky top-0 z-30 w-full h-14 border-b border-[#E4E7EC] bg-white">
      <div className="flex h-full items-center justify-between px-4 sm:px-6 gap-3">
        {/* Left: Mobile Menu + Breadcrumb & Page Title */}
        <div className="flex items-center gap-3 min-w-0">
          <button
            onClick={onOpenMobileMenu}
            className="md:hidden p-1.5 rounded-md text-[#667085] hover:text-[#202938] hover:bg-[#F7F8FA] cursor-pointer"
            aria-label="Open navigation menu"
          >
            <Menu className="w-4 h-4" />
          </button>

          <div className="flex items-center gap-1.5 text-xs truncate">
            <span className="text-[#667085] hidden sm:inline">{crumb.section}</span>
            <ChevronRight className="w-3.5 h-3.5 text-[#98A2B3] hidden sm:inline" />
            <span className="font-semibold text-[#202938] text-[13px] truncate">{crumb.title}</span>
          </div>
        </div>

        {/* Right Controls */}
        <div className="flex items-center gap-2 shrink-0">
          {/* Date Filter */}
          <div className="hidden lg:flex items-center gap-1 bg-[#F7F8FA] border border-[#E4E7EC] rounded-[6px] p-0.5 text-xs h-8">
            <Calendar className="w-3.5 h-3.5 text-[#667085] ml-1.5 mr-0.5" />
            {(['7D', '30D', '90D', 'YTD'] as DateRangePreset[]).map((range) => (
              <button
                key={range}
                onClick={() => setDateRange(range)}
                className={`px-2 py-1 rounded-[4px] text-[11px] transition-colors cursor-pointer ${
                  dateRange === range
                    ? 'bg-white text-[#3157A4] font-semibold border border-[#E4E7EC]'
                    : 'text-[#667085] hover:text-[#202938]'
                }`}
              >
                {range}
              </button>
            ))}
          </div>

          {/* Cloud Provider / Account Filter */}
          <div className="hidden sm:flex items-center gap-1.5 bg-[#F7F8FA] border border-[#E4E7EC] rounded-[6px] px-2.5 h-8 text-xs">
            <Cloud className="w-3.5 h-3.5 text-[#3157A4]" />
            <select
              value={selectedAccountId}
              onChange={(e) => setSelectedAccountId(e.target.value)}
              className="bg-transparent text-xs font-medium text-[#202938] focus:outline-none cursor-pointer max-w-[165px]"
              aria-label="Filter by cloud account"
            >
              <option value="ALL">All Providers</option>
              {accounts.map((acc) => (
                <option key={acc.id} value={acc.id}>
                  {acc.provider || 'AWS'} · {acc.name.replace('AWS ', '')}
                </option>
              ))}
            </select>
          </div>

          {/* Currency Switcher */}
          <div className="flex items-center bg-[#F7F8FA] border border-[#E4E7EC] rounded-[6px] p-0.5 text-[11px] font-medium h-8">
            <button
              onClick={() => setCurrency('USD')}
              className={`px-2 py-1 rounded-[4px] transition-colors cursor-pointer ${
                currency === 'USD'
                  ? 'bg-white text-[#3157A4] font-semibold border border-[#E4E7EC]'
                  : 'text-[#667085] hover:text-[#202938]'
              }`}
            >
              $ USD
            </button>
            <button
              onClick={() => setCurrency('INR')}
              className={`px-2 py-1 rounded-[4px] transition-colors cursor-pointer ${
                currency === 'INR'
                  ? 'bg-white text-[#3157A4] font-semibold border border-[#E4E7EC]'
                  : 'text-[#667085] hover:text-[#202938]'
              }`}
            >
              ₹ INR
            </button>
          </div>

          {/* Notifications */}
          <div className="relative">
            <button
              onClick={() => {
                setShowNotifications(!showNotifications);
                setShowProfileMenu(false);
              }}
              className="relative p-1.5 rounded-md text-[#667085] hover:text-[#202938] hover:bg-[#F7F8FA] transition-colors cursor-pointer"
              aria-label="View notifications"
            >
              <Bell className="w-4 h-4" />
              {unreadCount > 0 && (
                <span className="absolute top-1 right-1 w-1.5 h-1.5 rounded-full bg-[#D04444]" />
              )}
            </button>

            {showNotifications && (
              <div className="absolute right-0 mt-2 w-80 rounded-lg bg-white border border-[#E4E7EC] shadow-lg p-3 z-50 text-xs">
                <div className="flex items-center justify-between pb-2 border-b border-[#E4E7EC]">
                  <span className="font-semibold text-[#202938]">Notifications</span>
                  <span className="text-[11px] text-[#667085]">{unreadCount} unread</span>
                </div>
                <div className="max-h-64 overflow-y-auto divide-y divide-[#E4E7EC] mt-1">
                  {notifications.length === 0 ? (
                    <div className="py-6 text-center text-[#98A2B3]">No recent notifications.</div>
                  ) : (
                    notifications.slice(0, 6).map((n) => (
                      <div
                        key={n.id}
                        onClick={() => handleMarkRead(n.id)}
                        className={`py-2.5 px-1 cursor-pointer rounded hover:bg-[#F7F8FA] ${
                          n.read ? 'opacity-60' : ''
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-medium text-[#202938] truncate">{n.title}</span>
                          {!n.read && <span className="w-1.5 h-1.5 rounded-full bg-[#3157A4] shrink-0" />}
                        </div>
                        <p className="text-[11px] text-[#667085] mt-0.5 line-clamp-2">{n.message}</p>
                      </div>
                    ))
                  )}
                </div>
              </div>
            )}
          </div>

          {/* User Profile */}
          <div className="relative">
            <button
              onClick={() => {
                setShowProfileMenu(!showProfileMenu);
                setShowNotifications(false);
              }}
              className="flex items-center gap-2 p-1 pr-2 rounded-md hover:bg-[#F7F8FA] transition-colors text-xs cursor-pointer"
            >
              <div className="w-7 h-7 rounded-[6px] bg-[#202938] text-white font-semibold flex items-center justify-center text-xs">
                {user?.fullName ? user.fullName[0] : 'O'}
              </div>
              <div className="hidden xl:block text-left">
                <div className="font-medium text-[#202938] text-xs leading-none">
                  {user?.fullName || 'Om Namdas'}
                </div>
                <div className="text-[11px] text-[#667085] mt-0.5">
                  {user?.organizationName || 'VIT'} · {user?.role || 'FINOPS_ENGINEER'}
                </div>
              </div>
            </button>

            {showProfileMenu && (
              <div className="absolute right-0 mt-2 w-56 rounded-lg bg-white border border-[#E4E7EC] shadow-lg p-1.5 z-50 text-xs">
                <div className="px-2.5 py-2 border-b border-[#E4E7EC]">
                  <div className="font-semibold text-[#202938]">{user?.fullName}</div>
                  <div className="text-[#667085] text-[11px] truncate">{user?.email}</div>
                  {isDemoUser && (
                    <span className="mt-1 inline-block text-[10px] font-medium text-[#3157A4]">
                      Demo session ({user?.organizationName || 'VIT'})
                    </span>
                  )}
                </div>

                <div className="py-1 space-y-0.5">
                  <Link
                    href="/auth/login"
                    onClick={() => setShowProfileMenu(false)}
                    className="flex items-center gap-2 px-2.5 py-1.5 text-[#3157A4] hover:bg-[#F0F4FB] rounded-md transition-colors font-medium"
                  >
                    <Cloud className="w-3.5 h-3.5" />
                    {portalMode === 'COMPANY' ? 'Switch to FinOps Engineer' : 'Switch to Company Login'}
                  </Link>
                  {portalMode === 'FINOPS' && (
                    <Link
                      href="/settings"
                      onClick={() => setShowProfileMenu(false)}
                      className="flex items-center gap-2 px-2.5 py-1.5 text-[#202938] hover:bg-[#F7F8FA] rounded-md transition-colors"
                    >
                      <Sliders className="w-3.5 h-3.5 text-[#667085]" />
                      Settings
                    </Link>
                  )}
                </div>

                <div className="pt-1 border-t border-[#E4E7EC]">
                  <button
                    onClick={() => {
                      logout();
                      setShowProfileMenu(false);
                    }}
                    className="flex items-center gap-2 w-full px-2.5 py-1.5 text-[#D04444] hover:bg-[#FEF3F2] rounded-md transition-colors text-left cursor-pointer"
                  >
                    <LogOut className="w-3.5 h-3.5" />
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
