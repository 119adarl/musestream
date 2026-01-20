"use client";

import { useState, useCallback, useEffect, useRef } from "react";
import type { VisitPlan, VisitSession } from "@/types/tour";
import { getVisitorId } from "@/lib/visitor";

interface UseSessionReturn {
  /** Current session data */
  session: VisitSession | null;
  /** Whether we're loading the session */
  loading: boolean;
  /** Error message if any */
  error: string | null;
  /** Whether an active session exists */
  hasActiveSession: boolean;
  /** Check for an active session */
  checkActiveSession: () => Promise<VisitSession | null>;
  /** Update the current stop index */
  updateStopIndex: (index: number) => Promise<void>;
  /** Mark the session as completed */
  completeSession: () => Promise<void>;
  /** Abandon the current session */
  abandonSession: () => Promise<void>;
  /** Pause the current session */
  pauseSession: () => Promise<void>;
  /** Resume the current session */
  resumeSession: () => Promise<void>;
  /** Clear the session state (for starting a new tour) */
  clearSession: () => void;
}

export function useSession(): UseSessionReturn {
  const [session, setSession] = useState<VisitSession | null>(null);
  const [loading, setLoading] = useState(true); // Start as loading
  const [error, setError] = useState<string | null>(null);
  const [isClient, setIsClient] = useState(false);
  
  // Track last activity update to debounce
  const lastUpdateRef = useRef<number>(0);

  // Mark when we're on the client
  useEffect(() => {
    setIsClient(true);
  }, []);

  /**
   * Get the visitor ID header for API calls
   */
  const getHeaders = useCallback(() => {
    const visitorId = getVisitorId();
    return {
      "Content-Type": "application/json",
      "x-visitor-id": visitorId,
    };
  }, []);

  /**
   * Check for an active session
   */
  const checkActiveSession = useCallback(async (): Promise<VisitSession | null> => {
    // Don't run on server
    if (typeof window === "undefined") {
      return null;
    }
    
    const visitorId = getVisitorId();
    if (!visitorId) {
      setLoading(false);
      return null;
    }

    setLoading(true);
    setError(null);

    try {
      const response = await fetch("/api/session", {
        headers: {
          "Content-Type": "application/json",
          "x-visitor-id": visitorId,
        },
      });

      // Check if response is JSON
      const contentType = response.headers.get("content-type");
      if (!contentType || !contentType.includes("application/json")) {
        throw new Error("Server returned non-JSON response");
      }

      const data = await response.json();

      if (!data.success) {
        throw new Error(data.error || "Failed to fetch session");
      }

      const activeSession = data.session || null;
      setSession(activeSession);
      return activeSession;
    } catch (err) {
      const message = err instanceof Error ? err.message : "Unknown error";
      setError(message);
      console.error("Session fetch error:", err);
      return null;
    } finally {
      setLoading(false);
    }
  }, []);

  /**
   * Update the current stop index
   */
  const updateStopIndex = useCallback(async (index: number): Promise<void> => {
    if (!session) return;

    // Debounce updates (at most once per second)
    const now = Date.now();
    if (now - lastUpdateRef.current < 1000) return;
    lastUpdateRef.current = now;

    try {
      const response = await fetch("/api/session", {
        method: "PUT",
        headers: getHeaders(),
        body: JSON.stringify({
          sessionId: session.id,
          currentStopIndex: index,
        }),
      });

      const data = await response.json();

      if (data.success && data.session) {
        setSession(data.session);
      }
    } catch (err) {
      console.error("Error updating stop index:", err);
    }
  }, [session, getHeaders]);

  /**
   * Mark the session as completed
   */
  const completeSession = useCallback(async (): Promise<void> => {
    if (!session) return;

    try {
      const response = await fetch("/api/session", {
        method: "PUT",
        headers: getHeaders(),
        body: JSON.stringify({
          sessionId: session.id,
          status: "completed",
        }),
      });

      const data = await response.json();

      if (data.success && data.session) {
        setSession(data.session);
      }
    } catch (err) {
      console.error("Error completing session:", err);
    }
  }, [session, getHeaders]);

  /**
   * Abandon the current session
   */
  const abandonSession = useCallback(async (): Promise<void> => {
    if (!session) return;

    try {
      await fetch(`/api/session?sessionId=${session.id}`, {
        method: "DELETE",
        headers: getHeaders(),
      });

      setSession(null);
    } catch (err) {
      console.error("Error abandoning session:", err);
    }
  }, [session, getHeaders]);

  /**
   * Pause the current session
   */
  const pauseSession = useCallback(async (): Promise<void> => {
    if (!session) return;

    try {
      const response = await fetch("/api/session", {
        method: "PUT",
        headers: getHeaders(),
        body: JSON.stringify({
          sessionId: session.id,
          status: "paused",
        }),
      });

      const data = await response.json();

      if (data.success && data.session) {
        setSession(data.session);
      }
    } catch (err) {
      console.error("Error pausing session:", err);
    }
  }, [session, getHeaders]);

  /**
   * Resume the current session
   */
  const resumeSession = useCallback(async (): Promise<void> => {
    if (!session) return;

    try {
      const response = await fetch("/api/session", {
        method: "PUT",
        headers: getHeaders(),
        body: JSON.stringify({
          sessionId: session.id,
          status: "active",
        }),
      });

      const data = await response.json();

      if (data.success && data.session) {
        setSession(data.session);
      }
    } catch (err) {
      console.error("Error resuming session:", err);
    }
  }, [session, getHeaders]);

  /**
   * Clear the session state (for starting a new tour)
   */
  const clearSession = useCallback(() => {
    setSession(null);
    setError(null);
  }, []);

  // Check for active session on mount (client-side only)
  useEffect(() => {
    if (isClient) {
      checkActiveSession();
    }
  }, [isClient, checkActiveSession]);

  return {
    session,
    loading,
    error,
    hasActiveSession: session !== null && (session.status === "active" || session.status === "paused"),
    checkActiveSession,
    updateStopIndex,
    completeSession,
    abandonSession,
    pauseSession,
    resumeSession,
    clearSession,
  };
}
