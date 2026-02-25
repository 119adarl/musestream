"use client";

/**
 * =============================================================================
 * USE ERROR HOOK
 * =============================================================================
 * 
 * Centralized error state management.
 * No silent failures.
 */

import type { Language } from "@/lib/i18n/languages";
import { useState, useCallback, useRef, useEffect } from "react";
import type { AppError, ErrorCode, ErrorContext } from "@/lib/errors";
import { createError, logError, generateFallback } from "@/lib/errors";

// =============================================================================
// TYPES
// =============================================================================

interface UseErrorOptions {
  /** Language for error messages */
  language?: Language;
  /** Auto-dismiss after duration (ms). 0 = never */
  autoDismissMs?: number;
  /** Max errors to keep in history */
  maxHistory?: number;
}

interface UseErrorReturn {
  /** Current error (if any) */
  error: AppError | null;
  /** Error history */
  errorHistory: AppError[];
  /** Is there an active error? */
  hasError: boolean;
  /** Is the error blocking? */
  isBlocking: boolean;
  /** Is the error critical? */
  isCritical: boolean;
  /** Set an error */
  setError: (
    code: ErrorCode,
    context?: ErrorContext,
    details?: Record<string, unknown>
  ) => void;
  /** Set a raw AppError */
  setRawError: (error: AppError) => void;
  /** Clear current error */
  clearError: () => void;
  /** Clear all errors */
  clearAll: () => void;
  /** Retry the last failed operation */
  retry: () => Promise<void>;
  /** Set retry handler */
  setRetryHandler: (handler: () => Promise<void>) => void;
  /** Get fallback content */
  getFallback: () => ReturnType<typeof generateFallback> | null;
}

// =============================================================================
// HOOK
// =============================================================================

export function useError(options: UseErrorOptions = {}): UseErrorReturn {
  const {
    language = "en",
    autoDismissMs = 0,
    maxHistory = 10,
  } = options;

  const [error, setErrorState] = useState<AppError | null>(null);
  const [errorHistory, setErrorHistory] = useState<AppError[]>([]);
  const retryHandlerRef = useRef<(() => Promise<void>) | null>(null);
  const autoDismissTimerRef = useRef<NodeJS.Timeout | null>(null);

  // Clear auto-dismiss timer on unmount
  useEffect(() => {
    return () => {
      if (autoDismissTimerRef.current) {
        clearTimeout(autoDismissTimerRef.current);
      }
    };
  }, []);

  // Auto-dismiss logic
  useEffect(() => {
    if (error && autoDismissMs > 0 && error.severity !== "critical" && error.severity !== "blocking") {
      autoDismissTimerRef.current = setTimeout(() => {
        setErrorState(null);
      }, autoDismissMs);
      
      return () => {
        if (autoDismissTimerRef.current) {
          clearTimeout(autoDismissTimerRef.current);
        }
      };
    }
  }, [error, autoDismissMs]);

  const setError = useCallback((
    code: ErrorCode,
    context?: ErrorContext,
    details?: Record<string, unknown>
  ) => {
    const appError = createError(code, context, {
      language,
      details,
    });
    
    // Log the error
    logError(appError, context);
    
    // Update state
    setErrorState(appError);
    setErrorHistory(prev => {
      const newHistory = [...prev, appError];
      return newHistory.slice(-maxHistory);
    });
  }, [language, maxHistory]);

  const setRawError = useCallback((appError: AppError) => {
    logError(appError);
    setErrorState(appError);
    setErrorHistory(prev => {
      const newHistory = [...prev, appError];
      return newHistory.slice(-maxHistory);
    });
  }, [maxHistory]);

  const clearError = useCallback(() => {
    setErrorState(null);
  }, []);

  const clearAll = useCallback(() => {
    setErrorState(null);
    setErrorHistory([]);
  }, []);

  const setRetryHandler = useCallback((handler: () => Promise<void>) => {
    retryHandlerRef.current = handler;
  }, []);

  const retry = useCallback(async () => {
    if (retryHandlerRef.current) {
      clearError();
      try {
        await retryHandlerRef.current();
      } catch (e) {
        // If retry fails, re-throw (let the caller handle it)
        throw e;
      }
    }
  }, [clearError]);

  const getFallback = useCallback(() => {
    if (!error) return null;
    return generateFallback(error, language);
  }, [error, language]);

  return {
    error,
    errorHistory,
    hasError: error !== null,
    isBlocking: error?.severity === "blocking" || false,
    isCritical: error?.severity === "critical" || false,
    setError,
    setRawError,
    clearError,
    clearAll,
    retry,
    setRetryHandler,
    getFallback,
  };
}

// =============================================================================
// CONTEXT (Optional - for app-wide error management)
// =============================================================================

import { createContext, useContext, type ReactNode } from "react";

interface ErrorContextValue extends UseErrorReturn {
  // Additional context-level features
  showToast: (code: ErrorCode, context?: ErrorContext) => void;
}

const ErrorContext = createContext<ErrorContextValue | null>(null);

export function ErrorProvider({
  children,
  ...options
}: UseErrorOptions & { children: ReactNode }) {
  const errorState = useError(options);

  const showToast = useCallback((code: ErrorCode, context?: ErrorContext) => {
    errorState.setError(code, context);
    // Toast will auto-dismiss based on autoDismissMs
  }, [errorState]);

  return (
    <ErrorContext.Provider value={{ ...errorState, showToast }}>
      {children}
    </ErrorContext.Provider>
  );
}

export function useErrorContext(): ErrorContextValue {
  const context = useContext(ErrorContext);
  if (!context) {
    throw new Error("useErrorContext must be used within ErrorProvider");
  }
  return context;
}
