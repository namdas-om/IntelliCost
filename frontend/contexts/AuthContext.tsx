'use client';

import React, { createContext, useContext, useState, useEffect } from 'react';
import { User } from '@/types';
import { MOCK_USER, MOCK_COMPANY_USER, api } from '@/services/api';

export type PortalMode = 'COMPANY' | 'FINOPS';

interface AuthContextType {
  user: User | null;
  token: string | null;
  isAuthenticated: boolean;
  isHydrated: boolean;
  portalMode: PortalMode;
  isFinOpsEngineer: boolean;
  login: (email: string, password: string, preferredMode?: PortalMode) => Promise<boolean>;
  register: (payload: { email: string; password: string; fullName: string; organizationName: string }) => Promise<boolean>;
  logout: () => void;
  isDemoUser: boolean;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(MOCK_USER);
  const [token, setToken] = useState<string | null>('demo-jwt-token-enterprise');
  const [isDemoUser, setIsDemoUser] = useState(true);
  const [isHydrated, setIsHydrated] = useState(false);

  useEffect(() => {
    const savedToken = localStorage.getItem('intellicost_token');
    const savedUser = localStorage.getItem('intellicost_user');
    if (savedToken && savedUser) {
      try {
        setToken(savedToken);
        setUser(JSON.parse(savedUser));
        setIsDemoUser(savedToken === 'demo-jwt-token-enterprise');
      } catch {
        localStorage.removeItem('intellicost_token');
        localStorage.removeItem('intellicost_user');
      }
    }
    setIsHydrated(true);
  }, []);

  const login = async (email: string, password: string, preferredMode?: PortalMode) => {
    if (!email || !password) return false;
    try {
      const data = await api.login(email, password);
      const u: User = {
        id: data.user.id,
        email: data.user.email,
        fullName: data.user.full_name || data.user.fullName,
        role: data.user.role,
        organizationId: data.user.organization_id || data.user.organizationId || 'org-enterprise-1',
        organizationName: data.user.organization_name || data.user.organizationName || 'VIT',
      };
      setUser(u);
      setToken(data.access_token);
      setIsDemoUser(false);
      localStorage.setItem('intellicost_token', data.access_token);
      localStorage.setItem('intellicost_user', JSON.stringify(u));
      return true;
    } catch {
      const isCompanyFallback =
        preferredMode === 'COMPANY' || email.toLowerCase().includes('company');
      const fallbackUser: User = isCompanyFallback
        ? { ...MOCK_COMPANY_USER, email }
        : {
            ...MOCK_USER,
            email,
            fullName: email === 'lead.finops@enterprise.corp' ? 'Om Namdas' : email.split('@')[0].replace('.', ' '),
          };
      setUser(fallbackUser);
      setToken('demo-jwt-token-enterprise');
      setIsDemoUser(true);
      localStorage.setItem('intellicost_token', 'demo-jwt-token-enterprise');
      localStorage.setItem('intellicost_user', JSON.stringify(fallbackUser));
      return true;
    }
  };

  const register = async (payload: { email: string; password: string; fullName: string; organizationName: string }) => {
    try {
      const data = await api.register(payload);
      const u: User = {
        id: data.user.id,
        email: data.user.email,
        fullName: data.user.full_name || payload.fullName,
        role: data.user.role,
        organizationId: data.user.organization_id || 'org-enterprise-1',
        organizationName: data.user.organization_name || payload.organizationName,
      };
      setUser(u);
      setToken(data.access_token);
      setIsDemoUser(false);
      localStorage.setItem('intellicost_token', data.access_token);
      localStorage.setItem('intellicost_user', JSON.stringify(u));
      return true;
    } catch {
      return login(payload.email, payload.password, 'FINOPS');
    }
  };

  const logout = () => {
    setUser(null);
    setToken(null);
    setIsDemoUser(false);
    localStorage.removeItem('intellicost_token');
    localStorage.removeItem('intellicost_user');
    if (typeof window !== 'undefined') {
      window.location.href = '/auth/login';
    }
  };

  const portalMode: PortalMode = user?.role === 'VIEWER' ? 'COMPANY' : 'FINOPS';
  const isFinOpsEngineer = portalMode === 'FINOPS';

  return (
    <AuthContext.Provider
      value={{
        user,
        token,
        isAuthenticated: !!user,
        isHydrated,
        portalMode,
        isFinOpsEngineer,
        login,
        register,
        logout,
        isDemoUser,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
}
