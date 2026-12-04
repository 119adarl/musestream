/**
 * =============================================================================
 * AUTH PROVIDER — Native authentication context
 * =============================================================================
 *
 * Mirrors web's AuthProvider but uses:
 *   - expo-secure-store for token persistence (not cookies)
 *   - expo-web-browser for OAuth flows (Google, Apple)
 *   - expo-auth-session for PKCE-based auth
 *
 * Auth state is synced with the web backend via JWT tokens.
 */

import React, { createContext, useContext, useState, useEffect, useCallback } from "react";
import * as SecureStore from "expo-secure-store";
import * as WebBrowser from "expo-web-browser";
import Constants from "expo-constants";

// =============================================================================
// TYPES
// =============================================================================

interface NativeUser {
  id: string;
  name?: string | null;
  email?: string | null;
  image?: string | null;
  role: string;
  planId?: string;
  tourLimit?: number;
}

interface AuthState {
  user: NativeUser | null;
  isLoading: boolean;
  isAuthenticated: boolean;
  token: string | null;
}

interface AuthContextValue extends AuthState {
  signIn: (email: string, password: string) => Promise<void>;
  signInWithGoogle: () => Promise<void>;
  signInWithApple: () => Promise<void>;
  signOut: () => Promise<void>;
  register: (email: string, password: string, name: string) => Promise<void>;
  refreshSession: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

// Warm up the browser for OAuth flows
WebBrowser.maybeCompleteAuthSession();

const API_URL = Constants.expoConfig?.extra?.apiUrl || "https://musestream.app/api";

// =============================================================================
// PROVIDER
// =============================================================================

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [state, setState] = useState<AuthState>({
    user: null,
    isLoading: true,
    isAuthenticated: false,
    token: null,
  });

  // Restore session from secure storage on mount
  useEffect(() => {
    (async () => {
      try {
        const token = await SecureStore.getItemAsync("auth_token");
        const userJson = await SecureStore.getItemAsync("auth_user");

        if (token && userJson) {
          const user = JSON.parse(userJson) as NativeUser;
          setState({ user, isLoading: false, isAuthenticated: true, token });
          // Validate token in background
          refreshSessionInternal(token);
        } else {
          setState((s) => ({ ...s, isLoading: false }));
        }
      } catch {
        setState((s) => ({ ...s, isLoading: false }));
      }
    })();
  }, []);

  const persistAuth = async (token: string, user: NativeUser) => {
    await SecureStore.setItemAsync("auth_token", token);
    await SecureStore.setItemAsync("auth_user", JSON.stringify(user));
    setState({ user, isLoading: false, isAuthenticated: true, token });
  };

  const clearAuth = async () => {
    await SecureStore.deleteItemAsync("auth_token");
    await SecureStore.deleteItemAsync("auth_user");
    setState({ user: null, isLoading: false, isAuthenticated: false, token: null });
  };

  const refreshSessionInternal = async (token: string) => {
    try {
      const res = await fetch(`${API_URL}/auth/refresh`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
      });

      if (res.ok) {
        const data = await res.json();
        if (data.token && data.user) {
          await persistAuth(data.token, data.user);
        }
      } else if (res.status === 401) {
        await clearAuth();
      }
    } catch {
      // Network error — keep current session
    }
  };

  // ── Auth Actions ───────────────────────────────────────────────────

  const signIn = useCallback(async (email: string, password: string) => {
    const res = await fetch(`${API_URL}/auth/callback/credentials`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email, password, platform: "native" }),
    });

    if (!res.ok) {
      const error = await res.json();
      throw new Error(error.error || "Sign in failed");
    }

    const data = await res.json();
    await persistAuth(data.token, data.user);
  }, []);

  const signInWithGoogle = useCallback(async () => {
    const result = await WebBrowser.openAuthSessionAsync(
      `${API_URL}/auth/signin/google?platform=native`,
      "musestream://auth/callback"
    );

    if (result.type === "success" && result.url) {
      const url = new URL(result.url);
      const token = url.searchParams.get("token");
      const userParam = url.searchParams.get("user");

      if (token && userParam) {
        await persistAuth(token, JSON.parse(decodeURIComponent(userParam)));
      }
    }
  }, []);

  const signInWithApple = useCallback(async () => {
    const result = await WebBrowser.openAuthSessionAsync(
      `${API_URL}/auth/signin/apple?platform=native`,
      "musestream://auth/callback"
    );

    if (result.type === "success" && result.url) {
      const url = new URL(result.url);
      const token = url.searchParams.get("token");
      const userParam = url.searchParams.get("user");

      if (token && userParam) {
        await persistAuth(token, JSON.parse(decodeURIComponent(userParam)));
      }
    }
  }, []);

  const register = useCallback(async (email: string, password: string, name: string) => {
    const res = await fetch(`${API_URL}/auth/register`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email, password, name, platform: "native" }),
    });

    if (!res.ok) {
      const error = await res.json();
      throw new Error(error.error || "Registration failed");
    }

    const data = await res.json();
    if (data.token) {
      await persistAuth(data.token, data.user);
    }
  }, []);

  const signOut = useCallback(async () => {
    try {
      const token = await SecureStore.getItemAsync("auth_token");
      if (token) {
        await fetch(`${API_URL}/auth/signout`, {
          method: "POST",
          headers: { Authorization: `Bearer ${token}` },
        });
      }
    } catch {
      // Best effort
    }
    await clearAuth();
  }, []);

  const refreshSession = useCallback(async () => {
    const token = await SecureStore.getItemAsync("auth_token");
    if (token) await refreshSessionInternal(token);
  }, []);

  return (
    <AuthContext.Provider
      value={{
        ...state,
        signIn,
        signInWithGoogle,
        signInWithApple,
        signOut,
        register,
        refreshSession,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuthContext() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuthContext must be used within AuthProvider");
  return ctx;
}
