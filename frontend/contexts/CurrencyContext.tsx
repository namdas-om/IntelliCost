'use client';

import React, { createContext, useContext, useState, useEffect } from 'react';

export type Currency = 'USD' | 'INR';

interface CurrencyContextType {
  currency: Currency;
  setCurrency: (c: Currency) => void;
  toggleCurrency: () => void;
  exchangeRate: number; // 1 USD = 86.5 INR
  symbol: string;
  code: string;
  formatCurrency: (usdAmount: number | undefined | null, options?: { compact?: boolean; decimals?: number }) => string;
  convertAmount: (usdAmount: number) => number;
}

const CurrencyContext = createContext<CurrencyContextType | undefined>(undefined);

// Real-world benchmark exchange rate (1 USD ~ 86.50 INR)
const USD_TO_INR_RATE = 86.5;

export function CurrencyProvider({ children }: { children: React.ReactNode }) {
  const [currency, setCurrencyState] = useState<Currency>('USD');

  useEffect(() => {
    const saved = localStorage.getItem('intellicost_currency') as Currency | null;
    if (saved === 'USD' || saved === 'INR') {
      setCurrencyState(saved);
    }
  }, []);

  const setCurrency = (c: Currency) => {
    setCurrencyState(c);
    localStorage.setItem('intellicost_currency', c);
  };

  const toggleCurrency = () => {
    setCurrency(currency === 'USD' ? 'INR' : 'USD');
  };

  const convertAmount = (usdAmount: number): number => {
    if (usdAmount == null || isNaN(usdAmount)) return 0;
    if (currency === 'INR') {
      return usdAmount * USD_TO_INR_RATE;
    }
    return usdAmount;
  };

  const formatCurrency = (
    usdAmount: number | undefined | null,
    options?: { compact?: boolean; decimals?: number }
  ): string => {
    const amount = usdAmount ?? 0;
    const decimals = options?.decimals ?? 0;
    const converted = convertAmount(amount);

    if (currency === 'INR') {
      if (options?.compact) {
        if (Math.abs(converted) >= 10000000) {
          return `₹${(converted / 10000000).toFixed(1)} Cr`;
        }
        if (Math.abs(converted) >= 100000) {
          return `₹${(converted / 100000).toFixed(1)} L`;
        }
        if (Math.abs(converted) >= 1000) {
          return `₹${(converted / 1000).toFixed(1)}k`;
        }
      }

      return new Intl.NumberFormat('en-IN', {
        style: 'currency',
        currency: 'INR',
        maximumFractionDigits: decimals,
        minimumFractionDigits: decimals,
      }).format(converted);
    }

    // Default USD
    if (options?.compact) {
      if (Math.abs(converted) >= 1000000) {
        return `$${(converted / 1000000).toFixed(1)}M`;
      }
      if (Math.abs(converted) >= 1000) {
        return `$${(converted / 1000).toFixed(1)}k`;
      }
    }

    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: 'USD',
      maximumFractionDigits: decimals,
      minimumFractionDigits: decimals,
    }).format(converted);
  };

  return (
    <CurrencyContext.Provider
      value={{
        currency,
        setCurrency,
        toggleCurrency,
        exchangeRate: USD_TO_INR_RATE,
        symbol: currency === 'INR' ? '₹' : '$',
        code: currency === 'INR' ? 'INR (Rs)' : 'USD ($)',
        formatCurrency,
        convertAmount,
      }}
    >
      {children}
    </CurrencyContext.Provider>
  );
}

export function useCurrency() {
  const context = useContext(CurrencyContext);
  if (!context) {
    throw new Error('useCurrency must be used within a CurrencyProvider');
  }
  return context;
}
