"use client";

/**
 * =============================================================================
 * useResilientFetch — React hook for resilient API calls with UI state
 * =============================================================================
 *
 * Wraps resilientFetchJSON and exposes:
 *   - isRetrying: boolean — show the ReconnectingIndicator
 *   - retryAttempt: number — current attempt (1-indexed)
 *   - maxRetries: number — total allowed retries
 *   - circuitOpen: boolean — circuit breaker is tripped
 *   - fetchJSON<T>(url, init) — resilient fetch function
 *
 * Usage:
 *   const { fetchJSON, isRetrying, retryAttempt, maxRetries, circuitOpen } = useResilientFetch();
 *   const { data } = await fetchJSON<MyType>("/api/tour/generate", { method: "POST", body, signal });
 *
 * =============================================================================
 */

import { useState, useCallback, useRef } from "react";
import {
  resilientFetchJSON,
  type ResilientFetchOptions,
} from "@/lib/network/resilient-fetch";

export interface UseResilientFetchReturn {
  /** Resilient fetch function — drop-in for safeFetchJSON */
  fetchJSON: <T>(
    url: string,
    init?: RequestInit & {
      circuitKey?: string;
      maxRetries?: number;
    },
  ) => Promise<{ data: T; status: number; retries: number }>;

  /** Whether a request is currently retrying */
  isRetrying: boolean;

  /** Current retry attempt (1-indexed, 0 when not retrying) */
  retryAttempt: number;

  /** Maximum retries configured */
  maxRetries: number;

  /** Whether the circuit breaker is open */
  circuitOpen: boolean;

  /** Reset retry state (e.g., when navigating away) */
  resetRetryState: () => void;
}

export function useResilientFetch(defaultMaxRetries = 3): UseResilientFetchReturn {
  const [isRetrying, setIsRetrying] = useState(false);
  const [retryAttempt, setRetryAttempt] = useState(0);
  const [circuitOpen, setCircuitOpen] = useState(false);
  const maxRetriesRef = useRef(defaultMaxRetries);

  const resetRetryState = useCallback(() => {
    setIsRetrying(false);
    setRetryAttempt(0);
    setCircuitOpen(false);
  }, []);

  const fetchJSON = useCallback(
    async <T>(
      url: string,
      init?: RequestInit & {
        circuitKey?: string;
        maxRetries?: number;
      },
    ): Promise<{ data: T; status: number; retries: number }> => {
      // Reset UI state at the start of each new request
      setIsRetrying(false);
      setRetryAttempt(0);
      setCircuitOpen(false);

      const effectiveMaxRetries = init?.maxRetries ?? defaultMaxRetries;
      maxRetriesRef.current = effectiveMaxRetries;

      try {
        const result = await resilientFetchJSON<T>(url, {
          ...init,
          maxRetries: effectiveMaxRetries,
          onRetry: (attempt, max, _error) => {
            setIsRetrying(true);
            setRetryAttempt(attempt);
            maxRetriesRef.current = max;
          },
          onCircuitChange: (_key, state) => {
            if (state === "open") {
              setCircuitOpen(true);
            }
          },
        });

        // Success — clear retry state
        setIsRetrying(false);
        setRetryAttempt(0);
        setCircuitOpen(false);

        return result;
      } catch (err) {
        // Clear retry state on final failure too
        setIsRetrying(false);
        throw err;
      }
    },
    [defaultMaxRetries],
  );

  return {
    fetchJSON,
    isRetrying,
    retryAttempt,
    maxRetries: maxRetriesRef.current,
    circuitOpen,
    resetRetryState,
  };
}
