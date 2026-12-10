'use client';

import React from 'react';

interface PageHeaderProps {
  title: string;
  subtitle?: string;
  children?: React.ReactNode;
}

export default function PageHeader({ title, subtitle, children }: PageHeaderProps) {
  return (
    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-5 border-b border-[#E2E8F0]">
      <div>
        <h1 className="text-xl sm:text-2xl font-semibold tracking-tight text-[#172033]">
          {title}
        </h1>
        {subtitle && (
          <p className="mt-1 text-xs sm:text-sm text-[#64748B]">
            {subtitle}
          </p>
        )}
      </div>

      {children && <div className="flex flex-wrap items-center gap-2.5">{children}</div>}
    </div>
  );
}
