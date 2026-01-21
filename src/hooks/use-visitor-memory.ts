"use client";

import { useState, useCallback, useEffect, useRef } from "react";
import { getVisitorId } from "@/lib/visitor";
import type { VisitorPreferences, BehaviorEvent } from "@/lib/visitor-memory";

interface UseVisitorMemoryReturn {
  preferences: VisitorPreferences | null;
  loading: boolean;
  error: string | null;
  /** Track a behavior event */
  trackBehavior: (behavior: BehaviorEvent, sessionId: string) => Promise<void>;
  /** Update preferences manually */
  updatePreferences: (updates: Partial<VisitorPreferences>) => Promise<void>;
  /** Clear all preferences */
  clearPreferences: () => Promise<void>;
  /** Refresh preferences from server */
  refreshPreferences: () => Promise<void>;
}

/**
 * Hook for managing visitor memory and preferences
 */
export function useVisitorMemory(): UseVisitorMemoryReturn {
  const [preferences, setPreferences] = useState<VisitorPreferences | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const stopTimersRef = useRef<Map<string, NodeJS.Timeout>>(new Map());

  /**
   * Get headers with visitor ID
   */
  const getHeaders = useCallback(() => {
    const visitorId = getVisitorId();
    return {
      "Content-Type": "application/json",
      "x-visitor-id": visitorId,
    };
  }, []);

  /**
   * Load preferences from server
   */
  const loadPreferences = useCallback(async () => {
    setLoading(true);
    setError(null);

    try {
      const response = await fetch("/api/preferences", {
        headers: getHeaders(),
      });

      if (!response.ok) {
        throw new Error("Failed to fetch preferences");
      }

      const data = await response.json();
      if (data.success && data.preferences) {
        setPreferences(data.preferences);
      } else {
        setPreferences({
          topics: [],
          interests: {},
          skippedTopics: [],
        });
      }
    } catch (err) {
      console.error("Error loading preferences:", err);
      setError(err instanceof Error ? err.message : "Failed to load preferences");
      setPreferences({
        topics: [],
        interests: {},
        skippedTopics: [],
      });
    } finally {
      setLoading(false);
    }
  }, [getHeaders]);

  // Load preferences on mount
  useEffect(() => {
    loadPreferences();
  }, [loadPreferences]);

  /**
   * Track a behavior event
   */
  const trackBehavior = useCallback(
    async (behavior: BehaviorEvent, sessionId: string) => {
      try {
        const response = await fetch("/api/behavior", {
          method: "POST",
          headers: getHeaders(),
          body: JSON.stringify({ sessionId, behavior }),
        });

        if (!response.ok) {
          throw new Error("Failed to track behavior");
        }

        // Refresh preferences after tracking
        await loadPreferences();
      } catch (err) {
        console.error("Error tracking behavior:", err);
        // Don't throw - behavior tracking is best-effort
      }
    },
    [getHeaders, loadPreferences]
  );

  /**
   * Start tracking time spent at a stop (lingering)
   */
  const startLingerTracking = useCallback(
    (stopId: string, sessionId: string) => {
      const startTime = Date.now();

      // Clear any existing timer for this stop
      const existingTimer = stopTimersRef.current.get(stopId);
      if (existingTimer) {
        clearInterval(existingTimer);
      }

      // Set up timer to track lingering every 30 seconds
      const timer = setInterval(async () => {
        const durationSeconds = Math.floor((Date.now() - startTime) / 1000);
        await trackBehavior(
          {
            type: "linger",
            stopId,
            durationSeconds,
          },
          sessionId
        );
      }, 30000); // Track every 30 seconds

      stopTimersRef.current.set(stopId, timer);
    },
    [trackBehavior]
  );

  /**
   * Stop tracking time spent at a stop
   */
  const stopLingerTracking = useCallback((stopId: string) => {
    const timer = stopTimersRef.current.get(stopId);
    if (timer) {
      clearInterval(timer);
      stopTimersRef.current.delete(stopId);
    }
  }, []);

  /**
   * Update preferences manually
   */
  const updatePreferences = useCallback(
    async (updates: Partial<VisitorPreferences>) => {
      try {
        const response = await fetch("/api/preferences", {
          method: "PUT",
          headers: getHeaders(),
          body: JSON.stringify(updates),
        });

        if (!response.ok) {
          throw new Error("Failed to update preferences");
        }

        const data = await response.json();
        if (data.success && data.preferences) {
          setPreferences(data.preferences);
        }
      } catch (err) {
        console.error("Error updating preferences:", err);
        throw err;
      }
    },
    [getHeaders]
  );

  /**
   * Clear all preferences
   */
  const clearPreferences = useCallback(async () => {
    try {
      const response = await fetch("/api/preferences", {
        method: "DELETE",
        headers: getHeaders(),
      });

      if (!response.ok) {
        throw new Error("Failed to clear preferences");
      }

      setPreferences({
        topics: [],
        interests: {},
        skippedTopics: [],
      });
    } catch (err) {
      console.error("Error clearing preferences:", err);
      throw err;
    }
  }, [getHeaders]);

  // Cleanup timers on unmount
  useEffect(() => {
    return () => {
      stopTimersRef.current.forEach((timer) => clearInterval(timer));
      stopTimersRef.current.clear();
    };
  }, []);

  return {
    preferences,
    loading,
    error,
    trackBehavior,
    updatePreferences,
    clearPreferences,
    refreshPreferences: loadPreferences,
    // Expose linger tracking helpers
    startLingerTracking,
    stopLingerTracking,
  } as UseVisitorMemoryReturn & {
    startLingerTracking: (stopId: string, sessionId: string) => void;
    stopLingerTracking: (stopId: string) => void;
  };
}
