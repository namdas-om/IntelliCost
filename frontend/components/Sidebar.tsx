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
}

interface NavGroup {
  label: string;
  items: NavItem[];
}

const companyNavGroups: NavGroup[] = [
  {
    label: 'Cost Overview',
    items: [
      { name: 'Overview', href: '/dashboard', icon: LayoutDashboard },
      { name: 'Cost Explorer', href: '/analytics', icon: BarChart3 },
      { name: 'Savings Reports', href: '/reports', icon: TrendingDown },
      { name: 'Cloud Accounts', href: '/accounts', icon: Cloud },
    ],
  },
];

const finopsNavGroups: NavGroup[] = [
  {
    label: 'FinOps',
    items: [
      { name: 'Overview', href: '/dashboard', icon: LayoutDashboard },
      { name: 'Cost Explorer', href: '/analytics', icon: BarChart3 },
      { name: 'Anomalies', href: '/anomalies', icon: AlertTriangle },
      { name: 'AI Diagnosis', href: '/root-cause', icon: Sparkles },
    ],
  },
  {
    label: 'Operations',
    items: [
      { name: 'Optimization', href: '/recommendations', icon: Lightbulb },
      { name: 'Approval Queue', href: '/approvals', icon: CheckSquare },
      { name: 'Remediation', href: '/remediation', icon: Wrench },
    ],
  },
  {
    label: 'Infrastructure',
    items: [
      { name: 'Cloud Accounts', href: '/accounts', icon: Cloud },
      { name: 'Resources', href: '/resources', icon: Server },
      { name: 'Alerts', href: '/alerts', icon: Bell },
      { name: 'Monitoring', href: '/monitoring', icon: Activity },
    ],
  },
  {
    label: 'System',
    items: [
      { name: 'Reports', href: '/reports', icon: FileBarChart2 },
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

  const renderSidebarBody = (collapsed: boolean, isMobile = false) => (
    <div className="flex flex-col h-full bg-white text-[#202938]">
      <div className="flex h-14 items-center justify-between px-4 border-b border-[#E4E7EC] shrink-0">
        <Link
          href="/"
          onClick={isMobile ? onCloseMobile : undefined}
          className="flex items-center gap-2.5 overflow-hidden"
        >
          <div className="w-7 h-7 rounded-[6px] bg-[#3157A4] flex items-center justify-center shrink-0">
            <Cloud className="w-3.5 h-3.5 text-white" />
          </div>
          {!collapsed && (
            <div className="flex flex-col min-w-0">
              <span className="font-semibold text-[14px] tracking-tight text-[#202938] leading-none">
                IntelliCost
              </span>
              <span className="text-[11px] text-[#667085] mt-1 truncate">
                {companyName} · {portalMode === 'COMPANY' ? 'Executive' : 'FinOps'}
              </span>
            </div>
          )}
        </Link>

        {isMobile && (
          <button
            onClick={onCloseMobile}
            className="p-1.5 rounded-md text-[#667085] hover:bg-[#F7F8FA] hover:text-[#202938] cursor-pointer"
            aria-label="Close navigation"
          >
            <X className="w-4 h-4" />
          </button>
        )}
      </div>

      <nav className="flex-1 overflow-y-auto py-4 px-2.5 space-y-5">
        {navGroups.map((group) => (
          <div key={group.label} className="space-y-0.5">
            {!collapsed ? (
              <div className="px-2.5 pb-1 text-[11px] font-medium text-[#98A2B3]">
                {group.label}
              </div>
            ) : (
              <div className="w-full h-px bg-[#E4E7EC] my-2" />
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
                  className={`group flex items-center gap-2.5 rounded-[6px] px-2.5 py-1.5 text-[13px] transition-colors duration-150 ${
                    isActive
                      ? 'bg-[#F0F4FB] text-[#3157A4] font-medium'
                      : 'text-[#667085] hover:text-[#202938] hover:bg-[#F7F8FA]'
                  }`}
                >
                  <Icon
                    className={`w-4 h-4 shrink-0 ${
                      isActive ? 'text-[#3157A4]' : 'text-[#667085] group-hover:text-[#202938]'
                    }`}
                  />
                  {!collapsed && <span className="truncate flex-1">{item.name}</span>}
                </Link>
              );
            })}
          </div>
        ))}
      </nav>

      <div className="p-2.5 border-t border-[#E4E7EC] space-y-2 shrink-0">
        {!collapsed && (
          <div className="px-2.5 py-2 rounded-[6px] bg-[#F7F8FA] border border-[#E4E7EC] flex items-center justify-between text-[11px]">
            <span className="font-medium text-[#202938]">
              {portalMode === 'COMPANY' ? 'Cost View' : 'Engineering'}
            </span>
            <span className="text-[#667085]">
              {portalMode === 'COMPANY' ? 'Read-Only' : 'Override Enabled'}
            </span>
          </div>
        )}

        {!isMobile && (
          <button
            onClick={() => setIsCollapsed(!isCollapsed)}
            className="flex w-full items-center justify-center gap-1.5 rounded-[6px] py-1.5 text-xs font-medium text-[#667085] hover:text-[#202938] hover:bg-[#F7F8FA] transition-colors cursor-pointer"
            title={isCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          >
            {isCollapsed ? (
              <ChevronRight className="w-4 h-4" />
            ) : (
              <>
                <ChevronLeft className="w-3.5 h-3.5" />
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
        className={`hidden md:flex flex-col border-r border-[#E4E7EC] bg-white sticky top-0 h-screen transition-all duration-150 shrink-0 select-none z-30 ${
          isCollapsed ? 'w-16' : 'w-56'
        }`}
      >
        {renderSidebarBody(isCollapsed, false)}
      </aside>

      {mobileOpen && (
        <div className="fixed inset-0 z-50 md:hidden flex">
          <div className="fixed inset-0 bg-[#202938]/30" onClick={onCloseMobile} />
          <aside className="relative w-64 max-w-[80vw] h-full bg-white border-r border-[#E4E7EC] z-10 shadow-lg">
            {renderSidebarBody(false, true)}
          </aside>
        </div>
      )}
    </>
  );
}
