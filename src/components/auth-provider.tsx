"use client";

/**
 * =============================================================================
 * AUTH PROVIDER — Session context for the entire app
 * =============================================================================
 *
 * Wraps the app with NextAuth's SessionProvider and handles:
 *   - Anonymous-to-authenticated migration on first login
 *   - Session refresh
 *   - Auth state synchronization across tabs
 */

import { SessionProvider } from "next-auth/react";
import type { ReactNode } from "react";

interface AuthProviderProps {
  children: ReactNode;
}

export function AuthProvider({ children }: AuthProviderProps) {
  return (
    <SessionProvider
      // Re-fetch session every 5 minutes
      refetchInterval={5 * 60}
      // Re-fetch when window gains focus
      refetchOnWindowFocus={true}
    >
      {children}
    </SessionProvider>
  );
}
