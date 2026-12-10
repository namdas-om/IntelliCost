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
    <div className="min-h-screen flex items-center justify-center p-6 bg-[#F7F8FA]">
      <div className="w-full max-w-md rounded-lg bg-white border border-[#E4E7EC] p-7 shadow-sm space-y-5">
        <div className="text-center space-y-1.5">
          <Link href="/" className="inline-flex items-center gap-2">
            <div className="w-8 h-8 rounded-[6px] bg-[#3157A4] flex items-center justify-center text-white">
              <Cloud className="w-4 h-4" />
            </div>
            <span className="text-lg font-semibold text-[#202938] tracking-tight">IntelliCost</span>
          </Link>
          <h1 className="text-base font-semibold text-[#202938] pt-1">
            Sign in to workspace
          </h1>
          <p className="text-xs text-[#667085]">
            Select your access role for VIT cost reporting or FinOps operations.
          </p>
        </div>

        {/* Dual Role Selector */}
        <div className="grid grid-cols-2 gap-2.5">
          <button
            type="button"
            onClick={() => handleSelectPortal('COMPANY')}
            className={`p-3 rounded-lg border text-left transition-colors cursor-pointer ${
              loginType === 'COMPANY'
                ? 'border-[#3157A4] bg-[#F0F4FB]'
                : 'border-[#E4E7EC] bg-[#F7F8FA] hover:border-[#D0D5DD]'
            }`}
          >
            <div className="flex items-center justify-between">
              <Building2 className={`w-4 h-4 ${loginType === 'COMPANY' ? 'text-[#3157A4]' : 'text-[#667085]'}`} />
              {loginType === 'COMPANY' && <CheckCircle2 className="w-3.5 h-3.5 text-[#3157A4]" />}
            </div>
            <div className="text-xs font-semibold text-[#202938] mt-2">VIT — Company Login</div>
            <div className="text-[11px] text-[#667085] mt-0.5 leading-snug">
              Spend overview & verified cost reductions
            </div>
          </button>

          <button
            type="button"
            onClick={() => handleSelectPortal('FINOPS')}
            className={`p-3 rounded-lg border text-left transition-colors cursor-pointer ${
              loginType === 'FINOPS'
                ? 'border-[#3157A4] bg-[#F0F4FB]'
                : 'border-[#E4E7EC] bg-[#F7F8FA] hover:border-[#D0D5DD]'
            }`}
          >
            <div className="flex items-center justify-between">
              <Cpu className={`w-4 h-4 ${loginType === 'FINOPS' ? 'text-[#3157A4]' : 'text-[#667085]'}`} />
              {loginType === 'FINOPS' && <CheckCircle2 className="w-3.5 h-3.5 text-[#3157A4]" />}
            </div>
            <div className="text-xs font-semibold text-[#202938] mt-2">FinOps Engineer</div>
            <div className="text-[11px] text-[#667085] mt-0.5 leading-snug">
              Root cause, automation & system overrides
            </div>
          </button>
        </div>

        {/* Role Scope Note */}
        <div className="p-3 rounded-[6px] bg-[#F7F8FA] border border-[#E4E7EC] text-[11px] text-[#667085] flex items-start gap-2">
          {loginType === 'COMPANY' ? (
            <>
              <Building2 className="w-4 h-4 text-[#3157A4] shrink-0 mt-0.5" />
              <span>
                <strong className="text-[#202938]">VIT Company Portal:</strong> Read-only access to cloud spend, realized reductions, and downloadable reports.
              </span>
            </>
          ) : (
            <>
              <ShieldAlert className="w-4 h-4 text-[#D99A24] shrink-0 mt-0.5" />
              <span>
                <strong className="text-[#202938]">FinOps Console (Om Namdas · VIT):</strong> Full access to anomaly diagnostics, remediation approvals, and manual overrides.
              </span>
            </>
          )}
        </div>

        <form onSubmit={handleSubmit} className="space-y-3.5">
          <div className="space-y-1">
            <label className="text-xs font-medium text-[#202938]">Email</label>
            <div className="relative">
              <Mail className="w-3.5 h-3.5 text-[#98A2B3] absolute left-3 top-2.5" />
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="name@company.com"
                className="ic-input w-full pl-9 pr-3"
              />
            </div>
          </div>

          <div className="space-y-1">
            <div className="flex justify-between items-center text-xs">
              <label className="font-medium text-[#202938]">Password</label>
              <Link href="/auth/login" className="text-[#3157A4] hover:underline text-[11px]">
                Forgot password?
              </Link>
            </div>
            <div className="relative">
              <Lock className="w-3.5 h-3.5 text-[#98A2B3] absolute left-3 top-2.5" />
              <input
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className="ic-input w-full pl-9 pr-3"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={isLoading}
            className="ic-btn-primary w-full h-9"
          >
            <span>
              {isLoading
                ? 'Signing in...'
                : loginType === 'COMPANY'
                  ? 'Sign In to VIT Company View'
                  : 'Sign In as FinOps Engineer (Om Namdas)'}
            </span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </form>

        <div className="text-center text-xs text-[#667085] flex items-center justify-center gap-3 pt-1">
          <span>
            New organization?{' '}
            <Link href="/auth/register" className="text-[#3157A4] font-medium hover:underline">
              Register
            </Link>
          </span>
          <span className="text-[#D0D5DD]">·</span>
          <Link href="/" className="text-[#667085] hover:text-[#202938] hover:underline">
            Home Page
          </Link>
        </div>
      </div>
    </div>
  );
}
