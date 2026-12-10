import type { Metadata } from 'next';
import './globals.css';
import { AuthProvider } from '@/contexts/AuthContext';
import { FilterProvider } from '@/contexts/FilterContext';
import { ThemeProvider } from '@/contexts/ThemeContext';
import { CurrencyProvider } from '@/contexts/CurrencyContext';
import AppShell from '@/components/AppShell';

export const metadata: Metadata = {
  title: 'IntelliCost — AI-Powered Cloud Cost Anomaly Detection & Optimization',
  description:
    'Enterprise FinOps SaaS platform for autonomous cloud billing ingestion, multi-model ensemble anomaly detection, SHAP root cause diagnosis, and safe human-in-the-loop AWS remediation.',
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className="h-full" suppressHydrationWarning>
      <body
        className="antialiased min-h-screen bg-[#F8FAFC] text-slate-900 selection:bg-blue-600 selection:text-white"
        suppressHydrationWarning
      >
        <ThemeProvider>
          <AuthProvider>
            <CurrencyProvider>
              <FilterProvider>
                <AppShell>{children}</AppShell>
              </FilterProvider>
            </CurrencyProvider>
          </AuthProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}
