'use client';

import React from 'react';
import Link from 'next/link';
import {
  Cloud,
  ShieldCheck,
  TrendingDown,
  Cpu,
  ArrowRight,
  Lock,
  GitBranch,
  BarChart3,
  Server,
  Terminal,
} from 'lucide-react';

export default function HomePage() {
  return (
    <div className="min-h-screen bg-[#F8FAFC] text-slate-900">
      {/* Navigation */}
      <header className="sticky top-0 z-40 border-b border-slate-200 bg-white/95 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-6">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-blue-600 flex items-center justify-center text-white shadow-xs">
              <Cloud className="w-4 h-4" />
            </div>
            <span className="text-base font-bold tracking-tight text-slate-900">
              IntelliCost
            </span>
            <span className="text-[10px] font-semibold text-blue-700 bg-blue-50 px-1.5 py-0.5 rounded border border-blue-200">
              VIT FinOps AI
            </span>
          </div>

          <nav className="hidden md:flex items-center gap-6 text-xs font-medium text-slate-600">
            <a href="#workflow" className="hover:text-slate-900 transition-colors">
              Workflow
            </a>
            <a href="#architecture" className="hover:text-slate-900 transition-colors">
              Architecture
            </a>
            <a href="#security" className="hover:text-slate-900 transition-colors">
              Security
            </a>
          </nav>

          <div className="flex items-center gap-3">
            <Link
              href="/auth/login"
              className="text-xs font-semibold text-slate-600 hover:text-slate-900 transition-colors"
            >
              Sign In
            </Link>
            <Link
              href="/dashboard"
              className="px-3.5 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-xs font-semibold text-white shadow-xs transition-colors flex items-center gap-1.5"
            >
              <span>Launch Console</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>
        </div>
      </header>

      {/* Hero Section */}
      <section className="pt-20 pb-20 px-6 text-center">
        <div className="mx-auto max-w-3xl space-y-5">
          <div className="inline-flex items-center gap-2 rounded-full border border-blue-200 bg-blue-50 px-3.5 py-1 text-xs font-semibold text-blue-700">
            <span className="w-1.5 h-1.5 rounded-full bg-blue-600" />
            Autonomous FinOps & Remediation Platform · VIT
          </div>

          <h1 className="text-4xl sm:text-5xl font-bold tracking-tight text-slate-900 leading-tight">
            Stop Cloud Cost Spikes Before They Impact Your Bottom Line
          </h1>

          <p className="text-base text-slate-600 max-w-2xl mx-auto leading-relaxed">
            IntelliCost combines multi-model ensemble AI (Isolation Forest + Statistical IQR + ARIMA
            Forecasting) with SHAP root cause diagnosis and dual-custody human-approved AWS remediation.
          </p>

          <div className="pt-3 flex flex-col sm:flex-row items-center justify-center gap-3">
            <Link
              href="/auth/login"
              className="w-full sm:w-auto px-6 py-2.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-xs font-semibold text-white shadow-xs transition-colors flex items-center justify-center gap-2"
            >
              <span>Sign In (VIT Company / FinOps Engineer)</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>

            <Link
              href="/accounts"
              className="w-full sm:w-auto px-6 py-2.5 rounded-lg bg-white border border-slate-200 hover:bg-slate-50 text-xs font-semibold text-slate-700 transition-colors flex items-center justify-center gap-2"
            >
              <Terminal className="w-3.5 h-3.5 text-blue-600" />
              <span>Connect AWS Account</span>
            </Link>
          </div>

          {/* Key Metrics Strip */}
          <div className="pt-10 grid grid-cols-2 md:grid-cols-4 gap-3 max-w-3xl mx-auto text-left">
            <div className="p-4 rounded-xl bg-white border border-slate-200 shadow-xs">
              <div className="text-2xl font-semibold font-mono text-blue-600">$18,450+</div>
              <div className="text-xs text-slate-500 mt-0.5">Verified Savings</div>
            </div>
            <div className="p-4 rounded-xl bg-white border border-slate-200 shadow-xs">
              <div className="text-2xl font-semibold font-mono text-slate-900">90-Day</div>
              <div className="text-xs text-slate-500 mt-0.5">Telemetry Horizon</div>
            </div>
            <div className="p-4 rounded-xl bg-white border border-slate-200 shadow-xs">
              <div className="text-2xl font-semibold font-mono text-emerald-600">Zero-Egress</div>
              <div className="text-xs text-slate-500 mt-0.5">STS AssumeRole</div>
            </div>
            <div className="p-4 rounded-xl bg-white border border-slate-200 shadow-xs">
              <div className="text-2xl font-semibold font-mono text-amber-600">100% Guarded</div>
              <div className="text-xs text-slate-500 mt-0.5">Dual-Custody Signoff</div>
            </div>
          </div>
        </div>
      </section>

      {/* Closed-Loop Workflow */}
      <section id="workflow" className="py-16 border-t border-slate-200 bg-white px-6">
        <div className="mx-auto max-w-6xl">
          <div className="text-center max-w-2xl mx-auto mb-12 space-y-2">
            <h2 className="text-xs font-semibold uppercase tracking-wider text-blue-600">
              Autonomous Closed-Loop FinOps
            </h2>
            <h3 className="text-2xl sm:text-3xl font-semibold text-slate-900">
              From Cloud Telemetry to Audited Dollar Reductions
            </h3>
            <p className="text-xs text-slate-500">
              IntelliCost moves beyond passive charts by diagnosing root causes and facilitating safe human-in-the-loop cloud remediation.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-5 gap-3">
            {[
              {
                step: '01',
                title: 'Continuous Ingestion',
                desc: 'Boto3 ingests daily billing lines, CUR records, and CloudWatch metrics.',
                icon: Server,
              },
              {
                step: '02',
                title: 'Ensemble Anomaly AI',
                desc: 'Isolation Forest, IQR bounds, and ARIMA forecast residual analysis.',
                icon: Cpu,
              },
              {
                step: '03',
                title: 'SHAP Root Cause Analysis',
                desc: 'Correlates CloudTrail API events and idle utilization to isolate causality.',
                icon: GitBranch,
              },
              {
                step: '04',
                title: 'Human-in-the-Loop Signoff',
                desc: 'Engineers review exact AWS API calls, target state diffs, and risk ratings.',
                icon: ShieldCheck,
              },
              {
                step: '05',
                title: 'Remediation & Verification',
                desc: 'Dry-run preflight validation followed by counterfactual baseline auditing.',
                icon: TrendingDown,
              },
            ].map((st) => (
              <div
                key={st.step}
                className="rounded-xl bg-slate-50 border border-slate-200 p-4 space-y-2 flex flex-col justify-between"
              >
                <div>
                  <div className="flex items-center justify-between text-xs text-slate-400 font-mono">
                    <span>STEP {st.step}</span>
                    <st.icon className="w-4 h-4 text-blue-600" />
                  </div>
                  <h4 className="mt-2 text-xs font-semibold text-slate-900">{st.title}</h4>
                  <p className="mt-1 text-[11px] text-slate-500 leading-relaxed">{st.desc}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Architecture & Security */}
      <section id="architecture" className="py-16 border-t border-slate-200 px-6">
        <div className="mx-auto max-w-6xl">
          <div className="text-center max-w-2xl mx-auto mb-12 space-y-2">
            <h2 className="text-xs font-semibold uppercase tracking-wider text-blue-600">
              Enterprise Architecture
            </h2>
            <h3 className="text-2xl sm:text-3xl font-semibold text-slate-900">
              Designed for Cloud Scale & Safety
            </h3>
            <p className="text-xs text-slate-500">
              Next.js 16, React 19, FastAPI, PostgreSQL, Boto3, and Scikit-Learn.
            </p>
          </div>

          <div id="security" className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="p-5 rounded-xl bg-white border border-slate-200 shadow-xs space-y-3">
              <div className="w-8 h-8 rounded-lg bg-blue-50 text-blue-600 flex items-center justify-center">
                <BarChart3 className="w-4 h-4" />
              </div>
              <h4 className="text-sm font-semibold text-slate-900">Full-Stack SaaS Platform</h4>
              <p className="text-xs text-slate-500 leading-relaxed">
                Next.js 16 with React 19 frontend paired with a modular FastAPI backend, Pydantic v2 validation, and SQLAlchemy ORM.
              </p>
            </div>

            <div className="p-5 rounded-xl bg-white border border-slate-200 shadow-xs space-y-3">
              <div className="w-8 h-8 rounded-lg bg-indigo-50 text-indigo-600 flex items-center justify-center">
                <Cpu className="w-4 h-4" />
              </div>
              <h4 className="text-sm font-semibold text-slate-900">Multi-Model ML Intelligence</h4>
              <p className="text-xs text-slate-500 leading-relaxed">
                Ensemble cost anomaly detection using Scikit-learn Isolation Forest, Statistical IQR, Statsmodels ARIMA forecasting, and SHAP explainability.
              </p>
            </div>

            <div className="p-5 rounded-xl bg-white border border-slate-200 shadow-xs space-y-3">
              <div className="w-8 h-8 rounded-lg bg-emerald-50 text-emerald-600 flex items-center justify-center">
                <Lock className="w-4 h-4" />
              </div>
              <h4 className="text-sm font-semibold text-slate-900">Zero-Trust Cloud Governance</h4>
              <p className="text-xs text-slate-500 leading-relaxed">
                Default read-only cross-account STS AssumeRole authentication, dry-run safety preflights, non-destructive remediation defaults, and immutable audit logs.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="py-8 border-t border-slate-200 bg-white px-6 text-center text-xs text-slate-500">
        <div className="mx-auto max-w-6xl flex flex-col sm:flex-row items-center justify-between gap-4">
          <div className="flex items-center gap-2 font-semibold text-slate-900">
            <Cloud className="w-4 h-4 text-blue-600" />
            <span>IntelliCost FinOps</span>
          </div>
          <div>Autonomous Cloud Cost Anomaly Detection & Guardrailed Optimization</div>
          <div className="text-[11px] text-slate-400">Enterprise FinOps SaaS · VIT</div>
        </div>
      </footer>
    </div>
  );
}
