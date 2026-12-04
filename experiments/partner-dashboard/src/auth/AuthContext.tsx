// =============================================================================
// D15 Auth Context — User Session & Museum Selection
// =============================================================================

import React, { createContext, useContext, useState, useCallback, ReactNode } from 'react';
import { User, Museum, DashboardState } from '../types';
import { hasPermission, canAccessMuseum } from './rbac';
import type { Permission } from '../types';

// ─── Context Type ───────────────────────────────────────────────────────────

interface AuthContextType {
  user: User | null;
  selectedMuseumId: string | null;
  dateRange: { start: number; end: number };
  isAuthenticated: boolean;
  login: (user: User) => void;
  logout: () => void;
  selectMuseum: (museumId: string) => void;
  setDateRange: (range: { start: number; end: number }) => void;
  checkPermission: (permission: Permission) => boolean;
  checkMuseumAccess: (museumId: string) => boolean;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

// ─── Default Date Range (last 30 days) ──────────────────────────────────────

function defaultDateRange(): { start: number; end: number } {
  const now = Date.now();
  return {
    start: now - 30 * 24 * 60 * 60 * 1000,
    end: now,
  };
}

// ─── Provider ───────────────────────────────────────────────────────────────

interface AuthProviderProps {
  children: ReactNode;
}

export function AuthProvider({ children }: AuthProviderProps) {
  const [user, setUser] = useState<User | null>(null);
  const [selectedMuseumId, setSelectedMuseumId] = useState<string | null>(null);
  const [dateRange, setDateRangeState] = useState(defaultDateRange());

  const login = useCallback((u: User) => {
    setUser(u);
    if (u.museumIds.length > 0) {
      setSelectedMuseumId(u.museumIds[0]);
    }
  }, []);

  const logout = useCallback(() => {
    setUser(null);
    setSelectedMuseumId(null);
  }, []);

  const selectMuseum = useCallback(
    (museumId: string) => {
      if (user && canAccessMuseum(user, museumId)) {
        setSelectedMuseumId(museumId);
      }
    },
    [user]
  );

  const setDateRange = useCallback((range: { start: number; end: number }) => {
    setDateRangeState(range);
  }, []);

  const checkPermission = useCallback(
    (permission: Permission) => hasPermission(user, permission),
    [user]
  );

  const checkMuseumAccess = useCallback(
    (museumId: string) => canAccessMuseum(user, museumId),
    [user]
  );

  return (
    <AuthContext.Provider
      value={{
        user,
        selectedMuseumId,
        dateRange,
        isAuthenticated: user !== null,
        login,
        logout,
        selectMuseum,
        setDateRange,
        checkPermission,
        checkMuseumAccess,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

// ─── Hooks ──────────────────────────────────────────────────────────────────

export function useAuth(): AuthContextType {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}

export function useUser(): User | null {
  return useAuth().user;
}

export function useSelectedMuseum(): string | null {
  return useAuth().selectedMuseumId;
}
