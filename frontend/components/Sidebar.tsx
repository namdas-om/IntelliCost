'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  LayoutDashboard,
  Cloud,
  Server,
  BarChart3,
  AlertTriangle,
  Sparkles,
  Lightbulb,
  CheckSquare,
  Wrench,
  Activity,
  FileBarChart2,
  Sliders,
  ChevronLeft,
  ChevronRight,
  X,
  TrendingDown,
  Bell,
} from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';

interface NavItem {
  name: string;
  href: string;
  icon: React.ElementType;
  badge?: string | number;
  badgeTone?: 'critical' | 'warning' | 'info';
}

interface NavGroup {
  label: string;
  items: NavItem[];
}

const companyNavGroups: NavGroup[] = [
  {
    label: 'Executive Cost Portal',
    items: [
      { name: 'Cost Overview', href: '/dashboard', icon: LayoutDashboard },
      { name: 'Cost Explorer', href: '/analytics', icon: BarChart3 },
      { name: 'Cost Reduction & Savings', href: '/reports', icon: TrendingDown },
      { name: 'Cloud Accounts', href: '/accounts', icon: Cloud },
    ],
  },
];

const finopsNavGroups: NavGroup[] = [
  {
    label: 'Core',
    items: [
      { name: 'Overview', href: '/dashboard', icon: LayoutDashboard },
      { name: 'Cost Explorer', href: '/analytics', icon: BarChart3 },
    ],
  },
  {
    label: 'Detect & Diagnose',
    items: [
      {
        name: 'Anomalies',
        href: '/anomalies',
        icon: AlertTriangle,
        badge: 'Live',
        badgeTone: 'critical',
      },
      { name: 'AI Root Cause', href: '/root-cause', icon: Sparkles },
    ],
  },
  {
    label: 'Automation & Override',
    items: [
      { name: 'Recommendations', href: '/recommendations', icon: Lightbulb },
      { name: 'Approval Queue', href: '/approvals', icon: CheckSquare },
      {
        name: 'Automation & Override',
        href: '/remediation',
        icon: Wrench,
        badge: 'Admin',
        badgeTone: 'warning',
      },
    ],
  },
  {
    label: 'Infrastructure',
    items: [
      { name: 'Cloud Accounts', href: '/accounts', icon: Cloud },
      { name: 'Resource Explorer', href: '/resources', icon: Server },
      { name: 'Alerts & Events', href: '/alerts', icon: Bell },
      { name: 'System Monitoring', href: '/monitoring', icon: Activity },
    ],
  },
  {
    label: 'Governance',
    items: [
      { name: 'Savings Reports', href: '/reports', icon: FileBarChart2 },
      { name: 'Settings', href: '/settings', icon: Sliders },
    ],
  },
];

interface SidebarProps {
  mobileOpen?: boolean;
  onCloseMobile?: () => void;
}

export default function Sidebar({ mobileOpen = false, onCloseMobile }: SidebarProps) {
  const pathname = usePathname();
  const { portalMode, user } = useAuth();
  const [isCollapsed, setIsCollapsed] = useState(false);
  const companyName = user?.organizationName || 'VIT';

  if (pathname === '/' || pathname === '/landing' || pathname.startsWith('/auth')) {
    return null;
  }

  const navGroups = portalMode === 'COMPANY' ? companyNavGroups : finopsNavGroups;

  const getBadgeStyle = (tone?: 'critical' | 'warning' | 'info') => {
    switch (tone) {
      case 'critical':
        return 'bg-red-50 text-[#DC2626] border border-red-200';
      case 'warning':
        return 'bg-amber-50 text-[#D97706] border border-amber-200';
      default:
        return 'bg-blue-50 text-[#2563EB] border border-blue-200';
    }
  };

  const renderSidebarBody = (collapsed: boolean, isMobile = false) => (
    <div className="flex flex-col h-full bg-white text-[#172033]">
      <div className="flex h-16 items-center justify-between px-4 border-b border-[#E2E8F0] shrink-0">
        <Link
          href="/dashboard"
          onClick={isMobile ? onCloseMobile : undefined}
          className="flex items-center gap-2.5 overflow-hidden"
        >
          <div className="w-8 h-8 rounded-lg bg-[#2563EB] flex items-center justify-center shrink-0">
            <Cloud className="w-4 h-4 text-white" />
          </div>
          {!collapsed && (
            <div className="flex flex-col min-w-0">
              <span className="font-semibold text-[15px] tracking-tight text-[#172033] leading-none">
                IntelliCost
              </span>
              <span className="text-[11px] text-[#64748B] mt-1 font-medium truncate">
                {companyName} · {portalMode === 'COMPANY' ? 'Company Portal' : 'FinOps Console'}
              </span>
            </div>
          )}
        </Link>

        {isMobile && (
          <button
            onClick={onCloseMobile}
            className="p-1.5 rounded-lg text-[#64748B] hover:bg-slate-100 hover:text-[#172033] cursor-pointer"
            aria-label="Close navigation"
          >
            <X className="w-4 h-4" />
          </button>
        )}
      </div>

      <div className="flex-1 overflow-y-auto py-4 px-3 space-y-5">
        {navGroups.map((group) => (
          <div key={group.label} className="space-y-0.5">
            {!collapsed ? (
              <div className="px-2.5 pb-1.5 text-[11px] font-medium text-[#94A3B8]">
                {group.label}
              </div>
            ) : (
              <div className="w-full h-px bg-[#E2E8F0] my-2" />
            )}

            {group.items.map((item) => {
              const isActive =
                pathname === item.href ||
                (item.href !== '/dashboard' && pathname.startsWith(item.href));
              const Icon = item.icon;

              return (
                <Link
                  key={item.name}
                  href={item.href}
                  onClick={isMobile ? onCloseMobile : undefined}
                  title={collapsed ? item.name : undefined}
                  className={`group relative flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-[13px] font-medium transition-colors duration-150 ${
                    isActive
                      ? 'bg-blue-50/90 text-[#2563EB] font-semibold'
                      : 'text-[#64748B] hover:text-[#172033] hover:bg-slate-50'
                  }`}
                >
                  <Icon
                    className={`w-4 h-4 shrink-0 transition-colors ${
                      isActive ? 'text-[#2563EB]' : 'text-[#64748B] group-hover:text-[#172033]'
                    }`}
                  />

                  {!collapsed && <span className="truncate flex-1">{item.name}</span>}

                  {!collapsed && item.badge && (
                    <span className={`text-[10px] font-medium px-1.5 py-0.5 rounded-md ${getBadgeStyle(item.badgeTone)}`}>
                      {item.badge}
                    </span>
                  )}
                </Link>
              );
            })}
          </div>
        ))}
      </div>

      <div className="p-3 border-t border-[#E2E8F0] space-y-2 shrink-0">
        {!collapsed && (
          <div className="px-3 py-2 rounded-lg bg-[#F8FAFC] border border-[#E2E8F0] text-xs">
            <div className="flex items-center justify-between text-[#64748B]">
              <span className="flex items-center gap-1.5 text-[11px] font-medium text-[#172033]">
                <span className={`w-2 h-2 rounded-full ${portalMode === 'COMPANY' ? 'bg-[#2563EB]' : 'bg-[#16A34A]'}`} />
                {portalMode === 'COMPANY' ? 'Cost Reduction' : 'Override Active'}
              </span>
              <span className="text-[11px] text-[#64748B] font-medium">
                {portalMode === 'COMPANY' ? 'Read-Only' : 'FinOps'}
              </span>
            </div>
          </div>
        )}

        {!isMobile && (
          <button
            onClick={() => setIsCollapsed(!isCollapsed)}
            className="flex w-full items-center justify-center gap-2 rounded-lg py-1.5 text-xs font-medium text-[#64748B] hover:text-[#172033] hover:bg-slate-50 transition-colors cursor-pointer"
            title={isCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          >
            {isCollapsed ? (
              <ChevronRight className="w-4 h-4" />
            ) : (
              <>
                <ChevronLeft className="w-4 h-4" />
                <span>Collapse</span>
              </>
            )}
          </button>
        )}
      </div>
    </div>
  );

  return (
    <>
      <aside
        className={`hidden md:flex flex-col border-r border-[#E2E8F0] bg-white sticky top-0 h-screen transition-all duration-150 shrink-0 select-none z-30 ${
          isCollapsed ? 'w-16' : 'w-60'
        }`}
      >
        {renderSidebarBody(isCollapsed, false)}
      </aside>

      {mobileOpen && (
        <div className="fixed inset-0 z-50 md:hidden flex">
          <div className="fixed inset-0 bg-slate-900/35" onClick={onCloseMobile} />
          <aside className="relative w-64 max-w-[80vw] h-full bg-white border-r border-[#E2E8F0] z-10 shadow-xl">
            {renderSidebarBody(false, true)}
          </aside>
        </div>
      )}
    </>
  );
}
