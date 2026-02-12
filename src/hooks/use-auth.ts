"use client";

/**
 * =============================================================================
 * useAuth — Client-side auth hook
 * =============================================================================
 *
 * Provides:
 *   - Current session and user info
 *   - Auth state (loading, authenticated, unauthenticated)
 *   - Login/logout/register actions
 *   - Anonymous migration trigger
 *   - Role-based permission checks
 *   - 2FA verification state
 */

import { useSession, signIn, signOut } from "next-auth/react";
import { useCallback, useEffect, useRef } from "react";
import { getVisitorId, clearVisitorId } from "@/lib/visitor";
import type { UserRole } from "@/lib/auth/rbac";

// =============================================================================
// TYPES
// =============================================================================

export interface UseAuthReturn {
  /** Current session user (null if not authenticated) */
  user: {
    id: string;
    name?: string | null;
    email?: string | null;
    image?: string | null;
    role: UserRole;
    emailVerified: boolean;
    twoFactorEnabled: boolean;
    twoFactorVerified: boolean;
  } | null;

  /** Whether the session is loading */
  isLoading: boolean;

  /** Whether the user is authenticated */
  isAuthenticated: boolean;

  /** Whether the user is anonymous (no account) */
  isAnonymous: boolean;

  /** Whether 2FA verification is pending */
  needs2FA: boolean;

  // ── Actions ─────────────────────────────────────────────────────────
  /** Sign in with Google */
  signInWithGoogle: () => Promise<void>;
  /** Sign in with Apple */
  signInWithApple: () => Promise<void>;
  /** Sign in with email/password */
  signInWithCredentials: (email: string, password: string) => Promise<{ ok: boolean; error?: string }>;
  /** Register a new account */
  register: (name: string, email: string, password: string) => Promise<{ ok: boolean; error?: string }>;
  /** Sign out */
  logout: () => Promise<void>;
  /** Verify 2FA code */
  verify2FA: (code: string) => Promise<{ ok: boolean; error?: string }>;
  /** Migrate anonymous data to current account */
  migrateAnonymousData: () => Promise<void>;

  // ── Permission checks ───────────────────────────────────────────────
  /** Check if user has at least the given role */
  hasRole: (role: UserRole) => boolean;
  /** Whether user is a curator or above */
  isCurator: boolean;
  /** Whether user is a museum admin or above */
  isMuseumAdmin: boolean;
  /** Whether user is a super admin */
  isSuperAdmin: boolean;
}

// =============================================================================
// ROLE HIERARCHY
// =============================================================================

const ROLE_RANK: Record<string, number> = {
  visitor: 0,
  curator: 1,
  museum_admin: 2,
  super_admin: 3,
};

// =============================================================================
// HOOK
// =============================================================================

export function useAuth(): UseAuthReturn {
  const { data: session, status, update } = useSession();
  const migrationAttempted = useRef(false);

  const isLoading = status === "loading";
  const isAuthenticated = status === "authenticated" && !!session?.user;
  const isAnonymous = status === "unauthenticated";
  const needs2FA =
    isAuthenticated &&
    session?.user?.twoFactorEnabled === true &&
    session?.user?.twoFactorVerified !== true;

  const user = isAuthenticated && session?.user
    ? {
        id: session.user.id,
        name: session.user.name,
        email: session.user.email,
        image: session.user.image,
        role: (session.user.role || "visitor") as UserRole,
        emailVerified: session.user.emailVerified || false,
        twoFactorEnabled: session.user.twoFactorEnabled || false,
        twoFactorVerified: session.user.twoFactorVerified || false,
      }
    : null;

  // ── Auto-migrate anonymous data on first login ───────────────────────
  useEffect(() => {
    if (isAuthenticated && !migrationAttempted.current) {
      migrationAttempted.current = true;
      const anonymousId = getVisitorId();
      if (anonymousId) {
        fetch("/api/auth/account", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ anonymousId }),
        })
          .then((res) => res.json())
          .then((data) => {
            if (data.success && data.migration && !data.migration.alreadyMigrated) {
              console.log("[Auth] Anonymous data migrated:", data.migration);
            }
          })
          .catch(() => {}); // Non-blocking
      }
    }
  }, [isAuthenticated]);

  // ── Actions ────────────────────────────────────────────────────────────

  const signInWithGoogle = useCallback(async () => {
    await signIn("google", { callbackUrl: "/" });
  }, []);

  const signInWithApple = useCallback(async () => {
    await signIn("apple", { callbackUrl: "/" });
  }, []);

  const signInWithCredentials = useCallback(
    async (email: string, password: string) => {
      const result = await signIn("credentials", {
        email,
        password,
        redirect: false,
      });

      if (result?.error) {
        return { ok: false, error: result.error };
      }
      return { ok: true };
    },
    []
  );

  const register = useCallback(
    async (name: string, email: string, password: string) => {
      const anonymousId = getVisitorId();

      const response = await fetch("/api/auth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, email, password, anonymousId }),
      });

      const data = await response.json();

      if (!response.ok) {
        return { ok: false, error: data.error || "Registration failed" };
      }

      return { ok: true };
    },
    []
  );

  const logout = useCallback(async () => {
    clearVisitorId();
    await signOut({ callbackUrl: "/" });
  }, []);

  const verify2FA = useCallback(
    async (code: string) => {
      const response = await fetch("/api/auth/two-factor", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "verify", code }),
      });

      const data = await response.json();

      if (!response.ok) {
        return { ok: false, error: data.error || "Verification failed" };
      }

      // Update session to reflect 2FA verification
      await update({ twoFactorVerified: true });
      return { ok: true };
    },
    [update]
  );

  const migrateAnonymousData = useCallback(async () => {
    const anonymousId = getVisitorId();
    if (!anonymousId) return;

    await fetch("/api/auth/account", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ anonymousId }),
    });
  }, []);

  // ── Permission checks ──────────────────────────────────────────────────

  const hasRole = useCallback(
    (role: UserRole) => {
      const userRank = ROLE_RANK[user?.role || "visitor"] ?? -1;
      const requiredRank = ROLE_RANK[role] ?? 999;
      return userRank >= requiredRank;
    },
    [user?.role]
  );

  return {
    user,
    isLoading,
    isAuthenticated,
    isAnonymous,
    needs2FA,
    signInWithGoogle,
    signInWithApple,
    signInWithCredentials,
    register,
    logout,
    verify2FA,
    migrateAnonymousData,
    hasRole,
    isCurator: hasRole("curator"),
    isMuseumAdmin: hasRole("museum_admin"),
    isSuperAdmin: hasRole("super_admin"),
  };
}
