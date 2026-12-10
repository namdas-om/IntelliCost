'use client';

import React, { Suspense, useEffect, useState } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import Navbar from './Navbar';
import Sidebar from './Sidebar';
import { useAuth } from '@/contexts/AuthContext';

function AppShellInner({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const { isAuthenticated, isHydrated } = useAuth();
  const isPublicRoute =
    pathname === '/' || pathname === '/landing' || pathname.startsWith('/auth');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  useEffect(() => {
    if (!isPublicRoute && isHydrated && !isAuthenticated) {
      router.replace('/auth/login');
    }
  }, [isPublicRoute, isHydrated, isAuthenticated, router]);

  if (isPublicRoute) {
    return <main className="min-h-screen bg-[#F7F8FA] text-[#202938]">{children}</main>;
  }

  if (!isHydrated || !isAuthenticated) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#F7F8FA] text-xs text-[#667085]">
        Redirecting to sign in...
      </div>
    );
  }

  return (
    <div className="min-h-screen flex bg-[#F7F8FA] text-[#202938] font-sans selection:bg-[#3157A4] selection:text-white">
      <Sidebar mobileOpen={mobileMenuOpen} onCloseMobile={() => setMobileMenuOpen(false)} />
      <div className="flex-1 flex flex-col min-w-0">
        <Navbar onOpenMobileMenu={() => setMobileMenuOpen(true)} />
        <main className="flex-1 overflow-y-auto px-4 py-5 sm:px-6 sm:py-6">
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
        <div className="min-h-screen flex items-center justify-center bg-[#F7F8FA] text-xs text-[#667085]">
          Loading IntelliCost...
        </div>
      }
    >
      <AppShellInner>{children}</AppShellInner>
    </Suspense>
  );
}
