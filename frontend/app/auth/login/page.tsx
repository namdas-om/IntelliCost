'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  Cloud,
  ArrowRight,
  Building2,
  Cpu,
  Lock,
  Mail,
  CheckCircle2,
  ShieldAlert,
} from 'lucide-react';
import { useAuth, PortalMode } from '@/contexts/AuthContext';

export default function LoginPage() {
  const router = useRouter();
  const { login } = useAuth();

  const [loginType, setLoginType] = useState<PortalMode>('FINOPS');
  const [email, setEmail] = useState('lead.finops@enterprise.corp');
  const [password, setPassword] = useState('demo-password-123');
  const [isLoading, setIsLoading] = useState(false);

  const handleSelectPortal = (mode: PortalMode) => {
    setLoginType(mode);
    if (mode === 'COMPANY') {
      setEmail('company@enterprise.corp');
      setPassword('company-demo-123');
    } else {
      setEmail('lead.finops@enterprise.corp');
      setPassword('demo-password-123');
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);
    try {
      await login(email, password, loginType);
      router.push('/dashboard');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center p-6 bg-[#F8FAFC]">
      <div className="w-full max-w-lg rounded-2xl bg-white border border-[#E2E8F0] p-8 shadow-lg space-y-6">
        <div className="text-center space-y-2">
          <Link href="/" className="inline-flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-lg bg-[#2563EB] flex items-center justify-center text-white">
              <Cloud className="w-5 h-5" />
            </div>
            <span className="text-xl font-bold text-[#172033] tracking-tight">IntelliCost</span>
          </Link>
          <h1 className="text-lg font-semibold text-[#172033] pt-1">
            Sign In to Enterprise FinOps Portal
          </h1>
          <p className="text-xs text-[#64748B]">
            Choose your workspace role to access executive cost reduction or FinOps engineering automation.
          </p>
        </div>

        {/* Dual Role Switcher: Company Login vs FinOps Engineer Login */}
        <div className="grid grid-cols-2 gap-3">
          <button
            type="button"
            onClick={() => handleSelectPortal('COMPANY')}
            className={`p-3.5 rounded-xl border text-left transition-all cursor-pointer ${
              loginType === 'COMPANY'
                ? 'border-[#2563EB] bg-blue-50/60 ring-1 ring-[#2563EB]'
                : 'border-[#E2E8F0] bg-[#F8FAFC] hover:border-[#CBD5E1]'
            }`}
          >
            <div className="flex items-center justify-between">
              <Building2 className={`w-4 h-4 ${loginType === 'COMPANY' ? 'text-[#2563EB]' : 'text-[#64748B]'}`} />
              {loginType === 'COMPANY' && <CheckCircle2 className="w-3.5 h-3.5 text-[#2563EB]" />}
            </div>
            <div className="text-xs font-semibold text-[#172033] mt-2">VIT — Company Login</div>
            <div className="text-[11px] text-[#64748B] mt-0.5 leading-snug">
              Cost reduction, verified savings & executive spend reports
            </div>
          </button>

          <button
            type="button"
            onClick={() => handleSelectPortal('FINOPS')}
            className={`p-3.5 rounded-xl border text-left transition-all cursor-pointer ${
              loginType === 'FINOPS'
                ? 'border-[#2563EB] bg-blue-50/60 ring-1 ring-[#2563EB]'
                : 'border-[#E2E8F0] bg-[#F8FAFC] hover:border-[#CBD5E1]'
            }`}
          >
            <div className="flex items-center justify-between">
              <Cpu className={`w-4 h-4 ${loginType === 'FINOPS' ? 'text-[#2563EB]' : 'text-[#64748B]'}`} />
              {loginType === 'FINOPS' && <CheckCircle2 className="w-3.5 h-3.5 text-[#2563EB]" />}
            </div>
            <div className="text-xs font-semibold text-[#172033] mt-2">FinOps Engineer Login</div>
            <div className="text-[11px] text-[#64748B] mt-0.5 leading-snug">
              AI root cause diagnostics, automation & system overrides
            </div>
          </button>
        </div>

        {/* Role Scope Banner */}
        <div className="p-3 rounded-lg bg-[#F8FAFC] border border-[#E2E8F0] text-[11px] text-[#64748B] flex items-start gap-2">
          {loginType === 'COMPANY' ? (
            <>
              <Building2 className="w-4 h-4 text-[#2563EB] shrink-0 mt-0.5" />
              <span>
                <strong className="text-[#172033]">VIT Company Portal:</strong> Displays cloud expenditure, cost reduction opportunities, realized savings, and audit reports. Infrastructure automation & overrides remain locked.
              </span>
            </>
          ) : (
            <>
              <ShieldAlert className="w-4 h-4 text-[#D97706] shrink-0 mt-0.5" />
              <span>
                <strong className="text-[#172033]">FinOps Engineer Console (Om Namdas · VIT):</strong> Unlocks SHAP root cause analysis, ML anomaly evaluation, automated Boto3 remediation, and manual system overrides.
              </span>
            </>
          )}
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-[#172033]">Corporate Email</label>
            <div className="relative">
              <Mail className="w-4 h-4 text-[#94A3B8] absolute left-3 top-2.5" />
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="name@company.com"
                className="ic-input w-full pl-9 pr-4"
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <div className="flex justify-between items-center text-xs">
              <label className="font-semibold text-[#172033]">Password</label>
              <Link href="/auth/login" className="text-[#2563EB] hover:underline text-[11px]">
                Forgot password?
              </Link>
            </div>
            <div className="relative">
              <Lock className="w-4 h-4 text-[#94A3B8] absolute left-3 top-2.5" />
              <input
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className="ic-input w-full pl-9 pr-4"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={isLoading}
            className="ic-btn-primary w-full h-10"
          >
            <span>
              {isLoading
                ? 'Authenticating...'
                : loginType === 'COMPANY'
                  ? 'Sign In to Company Cost Reduction Portal'
                  : 'Sign In as FinOps Engineer (Om Namdas)'}
            </span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </form>

        <div className="text-center text-xs text-[#64748B] flex items-center justify-center gap-3">
          <span>
            New organization?{' '}
            <Link href="/auth/register" className="text-[#2563EB] font-semibold hover:underline">
              Register Account
            </Link>
          </span>
          <span className="text-[#CBD5E1]">·</span>
          <Link href="/" className="text-[#64748B] hover:text-[#172033] hover:underline">
            Home Page
          </Link>
        </div>
      </div>
    </div>
  );
}
