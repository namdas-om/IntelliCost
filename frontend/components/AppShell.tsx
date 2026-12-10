'use client';

import React, { Suspense, useState } from 'react';
import { usePathname } from 'next/navigation';
import Navbar from './Navbar';
import Sidebar from './Sidebar';

function AppShellInner({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const isMarketingOrAuth = pathname === '/' || pathname.startsWith('/auth');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  if (isMarketingOrAuth) {
    return <main className="min-h-screen bg-[#F8FAFC] text-[#172033]">{children}</main>;
  }

  return (
    <div className="min-h-screen flex bg-[#F8FAFC] text-[#172033] font-sans selection:bg-[#2563EB] selection:text-white">
      <Sidebar mobileOpen={mobileMenuOpen} onCloseMobile={() => setMobileMenuOpen(false)} />
      <div className="flex-1 flex flex-col min-w-0">
        <Navbar onOpenMobileMenu={() => setMobileMenuOpen(true)} />
        <main className="flex-1 overflow-y-auto p-4 sm:p-6 lg:p-8">
          <div className="mx-auto max-w-[1360px]">{children}</div>
        </main>
      </div>
    </div>
  );
}

export default function AppShell({ children }: { children: React.ReactNode }) {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen flex items-center justify-center bg-[#F8FAFC] text-xs text-[#64748B]">
          Loading IntelliCost...
        </div>
      }
    >
      <AppShellInner>{children}</AppShellInner>
    </Suspense>
  );
}
