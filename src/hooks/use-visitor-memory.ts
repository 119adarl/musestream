"use client";

import { useState, useCallback, useEffect, useRef } from "react";
import { getVisitorId } from "@/lib/visitor";
import type { VisitorPreferences, BehaviorEvent } from "@/lib/visitor-memory";
import type { EmotionalContext, EmotionalSignals, EmotionalState } from "@/lib/emotional-awareness";
import { detectEmotionalState, calculateEmotionalConfidence } from "@/lib/emotional-awareness";


interface UseVisitorMemoryReturn {
  preferences: VisitorPreferences | null;
  loading: boolean;
  error: string | null;
  /** Current emotional context */
  emotionalContext: EmotionalContext | null;
  /** Track a behavior event */
  trackBehavior: (behavior: BehaviorEvent, sessionId: string) => Promise<void>;
  /** Update preferences manually */
  updatePreferences: (updates: Partial<VisitorPreferences>) => Promise<void>;
  /** Clear all preferences */
  clearPreferences: () => Promise<void>;
  /** Refresh preferences from server */
  refreshPreferences: () => Promise<void>;
  /** Update emotional signals */
  updateEmotionalSignals: (signals: Partial<EmotionalSignals>) => void;
  /** Get current emotional state */
  getEmotionalState: () => EmotionalState | null;
  /** Start tracking linger time at a stop */
  startLingerTracking: (stopId: string, sessionId: string) => void;
  /** Stop tracking linger time at a stop */
  stopLingerTracking: (stopId: string) => void;
  /** Track a skip for emotional awareness */
  trackSkipForEmotion: () => void;
  /** Track a question for emotional awareness */
  trackQuestionForEmotion: () => void;
  /** Track linger duration for emotional awareness */
  trackLingerForEmotion: (durationSeconds: number) => void;
}

/**
 * Hook for managing visitor memory and preferences
 */
export function useVisitorMemory(): UseVisitorMemoryReturn {
  const [preferences, setPreferences] = useState<VisitorPreferences | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const stopTimersRef = useRef<Map<string, NodeJS.Timeout>>(new Map());
  
  // Emotional awareness state
  const [emotionalSignals, setEmotionalSignals] = useState<EmotionalSignals>({
    rapidSkips: 0,
    recentQuestions: 0,
    averageLingerTime: 0,
    timeSinceLastInteraction: 0,
    stopsVisited: 0,
  });
  const [emotionalContext, setEmotionalContext] = useState<EmotionalContext | null>(null);
  const lastInteractionTimeRef = useRef<number>(Date.now());
  const recentSkipsRef = useRef<number[]>([]); // Timestamps of recent skips
  const recentQuestionsRef = useRef<number[]>([]); // Timestamps of recent questions
  const lingerTimesRef = useRef<number[]>([]); // Recent linger durations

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

      const data = await response.json();
      
      // Handle both success and error responses gracefully
      if (data.success && data.preferences) {
        setPreferences(data.preferences);
      } else if (!response.ok) {
        // If API returns error, use defaults
        console.warn("Preferences API returned error, using defaults:", data.error);
        setPreferences({
          topics: [],
          interests: {},
          skippedTopics: [],
        });
      } else {
        // Default preferences if no data
        setPreferences({
          topics: [],
          interests: {},
          skippedTopics: [],
        });
      }
    } catch (err) {
      console.error("Error loading preferences:", err);
      // On any error, use default preferences (don't block the app)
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
      // Skip tracking if no valid session ID
      if (!sessionId) {
        console.debug("Skipping behavior tracking - no session ID");
        return;
      }
      
      try {
        const response = await fetch("/api/behavior", {
          method: "POST",
          headers: getHeaders(),
          body: JSON.stringify({ sessionId, behavior }),
        });

        if (!response.ok) {
          // Don't log as error - this is best-effort tracking
          console.debug("Behavior tracking returned non-OK status:", response.status);
          return;
        }

        // Refresh preferences after tracking
        await loadPreferences();
      } catch (err) {
        // Don't log as error - behavior tracking is best-effort
        console.debug("Behavior tracking failed:", err);
      }
    },
    [getHeaders, loadPreferences]
  );

  /**
   * Start tracking time spent at a stop (lingering)
   */
  const startLingerTracking = useCallback(
    (stopId: string, sessionId: string | null) => {
      // Skip if no valid session ID
      if (!sessionId) {
        console.debug("Skipping linger tracking - no session ID");
        return;
      }
      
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

  /**
   * Update emotional signals
   */
  const updateEmotionalSignals = useCallback((updates: Partial<EmotionalSignals>) => {
    setEmotionalSignals((prev) => {
      const updated = { ...prev, ...updates };
      
      // Recalculate emotional context
      const detectedState = detectEmotionalState(updated);
      const confidence = calculateEmotionalConfidence(updated, detectedState);
      
      setEmotionalContext({
        state: detectedState,
        confidence,
        signals: updated,
        lastDetectedAt: new Date().toISOString(),
      });
      
      return updated;
    });
  }, []);

  /**
   * Track skip behavior and update emotional signals
   */
  const trackSkipForEmotion = useCallback(() => {
    const now = Date.now();
    recentSkipsRef.current.push(now);
    
    // Keep only skips from last 5 stops (roughly 5-10 minutes)
    recentSkipsRef.current = recentSkipsRef.current.filter((time) => now - time < 10 * 60 * 1000);
    
    // Count rapid skips (within 2 minutes of each other)
    const rapidSkips = recentSkipsRef.current.filter((time, idx) => {
      if (idx === 0) return true;
      return time - recentSkipsRef.current[idx - 1] < 2 * 60 * 1000;
    }).length;
    
    updateEmotionalSignals({ rapidSkips });
    lastInteractionTimeRef.current = now;
  }, [updateEmotionalSignals]);

  /**
   * Track question behavior and update emotional signals
   */
  const trackQuestionForEmotion = useCallback(() => {
    const now = Date.now();
    recentQuestionsRef.current.push(now);
    
    // Keep only questions from last 10 minutes
    recentQuestionsRef.current = recentQuestionsRef.current.filter((time) => now - time < 10 * 60 * 1000);
    
    updateEmotionalSignals({ recentQuestions: recentQuestionsRef.current.length });
    lastInteractionTimeRef.current = now;
  }, [updateEmotionalSignals]);

  /**
   * Track linger time and update emotional signals
   */
  const trackLingerForEmotion = useCallback((durationSeconds: number) => {
    lingerTimesRef.current.push(durationSeconds);
    
    // Keep only last 10 linger times
    if (lingerTimesRef.current.length > 10) {
      lingerTimesRef.current.shift();
    }
    
    const average = lingerTimesRef.current.reduce((a, b) => a + b, 0) / lingerTimesRef.current.length;
    updateEmotionalSignals({ averageLingerTime: average });
    lastInteractionTimeRef.current = Date.now();
  }, [updateEmotionalSignals]);

  /**
   * Update time since last interaction
   */
  useEffect(() => {
    const interval = setInterval(() => {
      const timeSince = Math.floor((Date.now() - lastInteractionTimeRef.current) / 1000);
      updateEmotionalSignals({ timeSinceLastInteraction: timeSince });
    }, 5000); // Update every 5 seconds
    
    return () => clearInterval(interval);
  }, [updateEmotionalSignals]);

  /**
   * Get current emotional state
   */
  const getEmotionalState = useCallback((): EmotionalState | null => {
    return emotionalContext?.state || null;
  }, [emotionalContext]);

  return {
    preferences,
    loading,
    error,
    emotionalContext,
    trackBehavior,
    updatePreferences,
    clearPreferences,
    refreshPreferences: loadPreferences,
    updateEmotionalSignals,
    getEmotionalState,
    // Expose linger tracking helpers
    startLingerTracking,
    stopLingerTracking,
    // Expose emotional tracking helpers
    trackSkipForEmotion,
    trackQuestionForEmotion,
    trackLingerForEmotion,
  };
}
