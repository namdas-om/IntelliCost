'use client';

import React, { createContext, useContext, useState, useEffect } from 'react';
import { CloudAccount } from '@/types';
import { MOCK_ACCOUNTS, api } from '@/services/api';

export type DateRangePreset = '7D' | '30D' | '90D' | 'YTD' | 'CUSTOM';

interface FilterContextType {
  accounts: CloudAccount[];
  selectedAccountId: string;
  setSelectedAccountId: (id: string) => void;
  selectedAccount?: CloudAccount;
  dateRange: DateRangePreset;
  setDateRange: (range: DateRangePreset) => void;
  isDryRunGlobal: boolean;
  setIsDryRunGlobal: (enabled: boolean) => void;
  currency: string;
  setCurrency: (curr: string) => void;
  refreshTrigger: number;
  triggerRefresh: () => void;
}

const FilterContext = createContext<FilterContextType | undefined>(undefined);

export function FilterProvider({ children }: { children: React.ReactNode }) {
  const [accounts, setAccounts] = useState<CloudAccount[]>(MOCK_ACCOUNTS);
  const [selectedAccountId, setSelectedAccountId] = useState<string>('ALL');
  const [dateRange, setDateRange] = useState<DateRangePreset>('30D');
  const [isDryRunGlobal, setIsDryRunGlobal] = useState<boolean>(true);
  const [currency, setCurrency] = useState<string>('USD');
  const [refreshTrigger, setRefreshTrigger] = useState<number>(0);

  useEffect(() => {
    api.getAccounts().then((data) => {
      if (data && data.length > 0) setAccounts(data);
    }).catch(() => {});
  }, [refreshTrigger]);

  const selectedAccount = accounts.find((a) => a.id === selectedAccountId);

  const triggerRefresh = () => {
    setRefreshTrigger((prev) => prev + 1);
  };

  return (
    <FilterContext.Provider
      value={{
        accounts,
        selectedAccountId,
        setSelectedAccountId,
        selectedAccount,
        dateRange,
        setDateRange,
        isDryRunGlobal,
        setIsDryRunGlobal,
        currency,
        setCurrency,
        refreshTrigger,
        triggerRefresh,
      }}
    >
      {children}
    </FilterContext.Provider>
  );
}

export function useFilter() {
  const context = useContext(FilterContext);
  if (!context) {
    throw new Error('useFilter must be used within a FilterProvider');
  }
  return context;
}
