'use client';

import React from 'react';
import Link from 'next/link';
import {
  Cloud,
  ArrowRight,
  Terminal,
  BarChart3,
  Cpu,
  Lock,
} from 'lucide-react';

export default function HomePage() {
  return (
    <div className="min-h-screen bg-[#F7F8FA] text-[#202938]">
      {/* Top Bar */}
      <header className="sticky top-0 z-40 border-b border-[#E4E7EC] bg-white">
        <div className="mx-auto flex h-14 max-w-6xl items-center justify-between px-6">
          <div className="flex items-center gap-2.5">
            <div className="w-7 h-7 rounded-[6px] bg-[#3157A4] flex items-center justify-center text-white">
              <Cloud className="w-3.5 h-3.5" />
            </div>
            <span className="text-[15px] font-semibold tracking-tight text-[#202938]">
              IntelliCost
            </span>
            <span className="text-[11px] font-medium text-[#667085] border-l border-[#E4E7EC] pl-2.5">
              VIT Cloud FinOps
            </span>
          </div>

          <nav className="hidden md:flex items-center gap-6 text-xs font-medium text-[#667085]">
            <a href="#workflow" className="hover:text-[#202938] transition-colors">
              Workflow
            </a>
            <a href="#architecture" className="hover:text-[#202938] transition-colors">
              Architecture
            </a>
            <a href="#governance" className="hover:text-[#202938] transition-colors">
              Governance
            </a>
          </nav>

          <div className="flex items-center gap-2.5">
            <Link
              href="/auth/login"
              className="ic-btn-secondary h-8 px-3 text-xs"
            >
              Sign In
            </Link>
            <Link
              href="/dashboard"
              className="ic-btn-primary h-8 px-3 text-xs"
            >
              <span>Open Console</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>
        </div>
      </header>

      {/* Hero Section */}
      <section className="py-16 px-6 border-b border-[#E4E7EC] bg-white">
        <div className="mx-auto max-w-5xl">
          <div className="max-w-3xl space-y-4">
            <p className="text-xs font-medium text-[#3157A4]">
              Cloud Cost Management & Anomaly Operations · VIT
            </p>
            <h1 className="text-3xl sm:text-4xl font-semibold tracking-tight text-[#202938] leading-snug">
              Cloud expenditure visibility, anomaly diagnosis, and governed cost optimization.
            </h1>
            <p className="text-sm text-[#667085] max-w-2xl leading-relaxed">
              IntelliCost connects billing telemetry and infrastructure utilization across cloud accounts to detect spending anomalies early, isolate probable root causes, and verify cost savings under human approval controls.
            </p>

            <div className="pt-2 flex flex-wrap items-center gap-3">
              <Link href="/auth/login" className="ic-btn-primary h-9 px-4 text-xs">
                <span>Sign In to Portal</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </Link>
              <Link href="/accounts" className="ic-btn-secondary h-9 px-4 text-xs">
                <Terminal className="w-3.5 h-3.5 text-[#3157A4]" />
                <span>Connect AWS Account</span>
              </Link>
            </div>
          </div>

          <div className="mt-10 grid grid-cols-2 md:grid-cols-4 gap-4">
            <div className="p-4 rounded-lg bg-[#F7F8FA] border border-[#E4E7EC]">
              <div className="text-xs text-[#667085]">Tracked Horizon</div>
              <div className="text-xl font-semibold text-[#202938] tabular-nums mt-1">90 Days</div>
            </div>
            <div className="p-4 rounded-lg bg-[#F7F8FA] border border-[#E4E7EC]">
              <div className="text-xs text-[#667085]">Detection Models</div>
              <div className="text-xl font-semibold text-[#202938] mt-1">IF · IQR · ARIMA</div>
            </div>
            <div className="p-4 rounded-lg bg-[#F7F8FA] border border-[#E4E7EC]">
              <div className="text-xs text-[#667085]">Access Protocol</div>
              <div className="text-xl font-semibold text-[#16845B] mt-1">STS Read-Only</div>
            </div>
            <div className="p-4 rounded-lg bg-[#F7F8FA] border border-[#E4E7EC]">
              <div className="text-xs text-[#667085]">Execution Policy</div>
              <div className="text-xl font-semibold text-[#3157A4] mt-1">Human Sign-Off</div>
            </div>
          </div>
        </div>
      </section>

      {/* Operational Workflow */}
      <section id="workflow" className="py-14 px-6 border-b border-[#E4E7EC]">
        <div className="mx-auto max-w-5xl space-y-6">
          <div>
            <h2 className="text-lg font-semibold text-[#202938]">Operational Workflow</h2>
            <p className="text-xs text-[#667085] mt-1">
              Structured pipeline from raw billing collection to verified cost reduction.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-5 gap-3">
            {[
              {
                step: '01',
                title: 'Data Collection',
                desc: 'Ingests Cost Explorer, CUR exports, and CloudWatch utilization metrics.',
              },
              {
                step: '02',
                title: 'Anomaly Detection',
                desc: 'Scores spending deviations using Isolation Forest, IQR, and ARIMA.',
              },
              {
                step: '03',
                title: 'Root Cause Analysis',
                desc: 'Correlates CloudTrail events and metric shifts to explain cost changes.',
              },
              {
                step: '04',
                title: 'Approval Workflow',
                desc: 'Presents exact configuration diffs and risk impact for human review.',
              },
              {
                step: '05',
                title: 'Savings Audit',
                desc: 'Executes dry-run preflights and verifies post-action billing baselines.',
              },
            ].map((item) => (
              <div
                key={item.step}
                className="ic-card p-4 space-y-2"
              >
                <div className="text-[11px] font-mono text-[#667085]">Step {item.step}</div>
                <h3 className="text-xs font-semibold text-[#202938]">{item.title}</h3>
                <p className="text-xs text-[#667085] leading-relaxed">{item.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Architecture & Governance */}
      <section id="architecture" className="py-14 px-6">
        <div id="governance" className="mx-auto max-w-5xl grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="ic-card p-5 space-y-2.5">
            <div className="flex items-center gap-2 text-sm font-semibold text-[#202938]">
              <BarChart3 className="w-4 h-4 text-[#3157A4]" />
              <span>Multi-Cloud Cost Explorer</span>
            </div>
            <p className="text-xs text-[#667085] leading-relaxed">
              Breaks down daily and monthly expenditure across AWS accounts alongside Azure, GCP, and OpenStack simulator views.
            </p>
          </div>

          <div className="ic-card p-5 space-y-2.5">
            <div className="flex items-center gap-2 text-sm font-semibold text-[#202938]">
              <Cpu className="w-4 h-4 text-[#3157A4]" />
              <span>Explainable ML Diagnostics</span>
            </div>
            <p className="text-xs text-[#667085] leading-relaxed">
              Separates verified telemetry observations from root cause hypotheses with confidence scoring and CloudTrail evidence.
            </p>
          </div>

          <div className="ic-card p-5 space-y-2.5">
            <div className="flex items-center gap-2 text-sm font-semibold text-[#202938]">
              <Lock className="w-4 h-4 text-[#16845B]" />
              <span>Dual-Portal Access Control</span>
            </div>
            <p className="text-xs text-[#667085] leading-relaxed">
              Dedicated VIT Company executive view for cost reduction reports and FinOps Engineer console for root cause and policy overrides.
            </p>
          </div>
        </div>
      </section>

      <footer className="py-6 border-t border-[#E4E7EC] bg-white px-6 text-xs text-[#667085]">
        <div className="mx-auto max-w-5xl flex flex-col sm:flex-row items-center justify-between gap-3">
          <div className="font-medium text-[#202938]">IntelliCost · VIT FinOps Platform</div>
          <div>Next.js 16 · FastAPI · PostgreSQL / SQLite · Boto3 · Scikit-learn</div>
        </div>
      </footer>
    </div>
  );
}
