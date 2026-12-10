'use client';

import React from 'react';

interface PageHeaderProps {
  title: string;
  subtitle?: string;
  children?: React.ReactNode;
}

export default function PageHeader({ title, subtitle, children }: PageHeaderProps) {
  return (
    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-[#E4E7EC]">
      <div>
        <h1 className="text-[20px] font-semibold tracking-tight text-[#202938]">
          {title}
        </h1>
        {subtitle && (
          <p className="mt-1 text-[13px] text-[#667085]">
            {subtitle}
          </p>
        )}
      </div>

      {children && <div className="flex flex-wrap items-center gap-2">{children}</div>}
    </div>
  );
}
