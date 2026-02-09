"use client";

/**
 * =============================================================================
 * ERROR DISPLAY COMPONENT
 * =============================================================================
 * 
 * Shows errors honestly with fallback options.
 * No fake success. Clear explanations.
 */

import React from "react";
import { motion, AnimatePresence } from "framer-motion";
import type { AppError, FallbackContent } from "@/lib/errors";
import { generateFallback, shouldRetry } from "@/lib/errors";

// =============================================================================
// TYPES
// =============================================================================

interface ErrorDisplayProps {
  error: AppError;
  language?: "en" | "es" | "he" | "fr" | "de" | "zh" | "ja" | "ar";
  onRetry?: () => void;
  onDismiss?: () => void;
  onFallback?: (type: FallbackContent["type"]) => void;
  className?: string;
}

// =============================================================================
// ICONS
// =============================================================================

const AlertIcon = () => (
  <svg
    className="w-6 h-6"
    fill="none"
    viewBox="0 0 24 24"
    stroke="currentColor"
  >
    <path
      strokeLinecap="round"
      strokeLinejoin="round"
      strokeWidth={2}
      d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z"
    />
  </svg>
);

const InfoIcon = () => (
  <svg
    className="w-6 h-6"
    fill="none"
    viewBox="0 0 24 24"
    stroke="currentColor"
  >
    <path
      strokeLinecap="round"
      strokeLinejoin="round"
      strokeWidth={2}
      d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z"
    />
  </svg>
);

const RefreshIcon = () => (
  <svg
    className="w-5 h-5"
    fill="none"
    viewBox="0 0 24 24"
    stroke="currentColor"
  >
    <path
      strokeLinecap="round"
      strokeLinejoin="round"
      strokeWidth={2}
      d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15"
    />
  </svg>
);

// =============================================================================
// COMPONENT
// =============================================================================

export function ErrorDisplay({
  error,
  language = "en",
  onRetry,
  onDismiss,
  onFallback,
  className = "",
}: ErrorDisplayProps) {
  const fallback = generateFallback(error, language);
  const canRetry = shouldRetry(error) && onRetry;

  const getSeverityStyles = () => {
    switch (error.severity) {
      case "critical":
        return {
          bg: "bg-red-50 dark:bg-red-950/30",
          border: "border-red-300 dark:border-red-800",
          icon: "text-red-600 dark:text-red-400",
          title: "text-red-800 dark:text-red-200",
        };
      case "blocking":
        return {
          bg: "bg-amber-50 dark:bg-amber-950/30",
          border: "border-amber-300 dark:border-amber-800",
          icon: "text-amber-600 dark:text-amber-400",
          title: "text-amber-800 dark:text-amber-200",
        };
      case "degraded":
        return {
          bg: "bg-blue-50 dark:bg-blue-950/30",
          border: "border-blue-300 dark:border-blue-800",
          icon: "text-blue-600 dark:text-blue-400",
          title: "text-blue-800 dark:text-blue-200",
        };
      default:
        return {
          bg: "bg-gray-50 dark:bg-gray-900/30",
          border: "border-gray-300 dark:border-gray-700",
          icon: "text-gray-600 dark:text-gray-400",
          title: "text-gray-800 dark:text-gray-200",
        };
    }
  };

  const styles = getSeverityStyles();

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -20 }}
      className={`rounded-lg border ${styles.bg} ${styles.border} p-4 ${className}`}
    >
      {/* Header */}
      <div className="flex items-start gap-3">
        <div className={styles.icon}>
          {error.severity === "critical" || error.severity === "blocking" ? (
            <AlertIcon />
          ) : (
            <InfoIcon />
          )}
        </div>
        
        <div className="flex-1 min-w-0">
          {/* Message */}
          <h3 className={`font-medium ${styles.title}`}>
            {error.userMessage}
          </h3>
          
          {/* Suggested action */}
          {error.suggestedAction && (
            <p className="mt-1 text-sm text-gray-600 dark:text-gray-400">
              {error.suggestedAction}
            </p>
          )}
          
          {/* Limited features */}
          {fallback.limitedFeatures.length > 0 && (
            <div className="mt-3">
              <p className="text-xs font-medium text-gray-500 dark:text-gray-500 uppercase tracking-wide">
                Limited features:
              </p>
              <ul className="mt-1 text-sm text-gray-600 dark:text-gray-400 list-disc list-inside">
                {fallback.limitedFeatures.map((feature, i) => (
                  <li key={i}>{feature}</li>
                ))}
              </ul>
            </div>
          )}
          
          {/* Resolution estimate */}
          {fallback.estimatedResolution && (
            <p className="mt-2 text-xs text-gray-500 dark:text-gray-500 italic">
              {fallback.estimatedResolution}
            </p>
          )}
        </div>
        
        {/* Dismiss button */}
        {onDismiss && error.severity !== "critical" && (
          <button
            onClick={onDismiss}
            className="text-gray-400 hover:text-gray-600 dark:hover:text-gray-300"
            aria-label="Dismiss"
          >
            <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        )}
      </div>
      
      {/* Actions */}
      <div className="mt-4 flex flex-wrap gap-2">
        {/* Retry button */}
        {canRetry && (
          <button
            onClick={onRetry}
            className="inline-flex items-center gap-2 px-3 py-1.5 text-sm font-medium rounded-md bg-white dark:bg-gray-800 border border-gray-300 dark:border-gray-600 text-gray-700 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-gray-700 transition-colors"
          >
            <RefreshIcon />
            Try again
          </button>
        )}
        
        {/* Fallback actions based on type */}
        {fallback.type === "cached" && onFallback && (
          <button
            onClick={() => onFallback("cached")}
            className="px-3 py-1.5 text-sm font-medium rounded-md bg-blue-600 text-white hover:bg-blue-700 transition-colors"
          >
            Use cached content
          </button>
        )}
        
        {fallback.type === "simplified" && onFallback && (
          <button
            onClick={() => onFallback("simplified")}
            className="px-3 py-1.5 text-sm font-medium rounded-md bg-blue-600 text-white hover:bg-blue-700 transition-colors"
          >
            Continue with text only
          </button>
        )}
      </div>
      
      {/* Debug info (dev only) */}
      {process.env.NODE_ENV === "development" && (
        <details className="mt-4 text-xs">
          <summary className="cursor-pointer text-gray-500 hover:text-gray-700 dark:hover:text-gray-300">
            Debug info
          </summary>
          <pre className="mt-2 p-2 bg-gray-100 dark:bg-gray-900 rounded text-gray-600 dark:text-gray-400 overflow-x-auto">
            {JSON.stringify({
              code: error.code,
              severity: error.severity,
              recoverable: error.recoverable,
              details: error.details,
              timestamp: error.timestamp,
            }, null, 2)}
          </pre>
        </details>
      )}
    </motion.div>
  );
}

// =============================================================================
// FULL-SCREEN ERROR
// =============================================================================

interface FullScreenErrorProps {
  error: AppError;
  language?: "en" | "es" | "he" | "fr" | "de" | "zh" | "ja" | "ar";
  onRetry?: () => void;
  onGoBack?: () => void;
}

export function FullScreenError({
  error,
  language = "en",
  onRetry,
  onGoBack,
}: FullScreenErrorProps) {
  const fallback = generateFallback(error, language);
  const canRetry = shouldRetry(error) && onRetry;

  return (
    <div className="min-h-screen flex items-center justify-center p-6 bg-gradient-to-b from-gray-50 to-gray-100 dark:from-gray-900 dark:to-gray-950">
      <motion.div
        initial={{ opacity: 0, scale: 0.95 }}
        animate={{ opacity: 1, scale: 1 }}
        className="max-w-md w-full"
      >
        {/* Icon */}
        <div className="flex justify-center mb-6">
          <div className="w-16 h-16 rounded-full bg-red-100 dark:bg-red-900/30 flex items-center justify-center">
            <AlertIcon />
          </div>
        </div>
        
        {/* Content */}
        <div className="text-center">
          <h1 className="text-xl font-semibold text-gray-900 dark:text-gray-100">
            {error.userMessage}
          </h1>
          
          <p className="mt-3 text-gray-600 dark:text-gray-400">
            {fallback.content}
          </p>
          
          {error.suggestedAction && (
            <p className="mt-4 text-sm text-gray-500 dark:text-gray-500">
              {error.suggestedAction}
            </p>
          )}
        </div>
        
        {/* Actions */}
        <div className="mt-8 flex flex-col gap-3">
          {canRetry && (
            <button
              onClick={onRetry}
              className="w-full px-4 py-3 text-base font-medium rounded-lg bg-[var(--terracotta)] text-white hover:bg-[var(--terracotta)]/90 transition-colors"
            >
              Try again
            </button>
          )}
          
          {onGoBack && (
            <button
              onClick={onGoBack}
              className="w-full px-4 py-3 text-base font-medium rounded-lg bg-white dark:bg-gray-800 border border-gray-300 dark:border-gray-600 text-gray-700 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-gray-700 transition-colors"
            >
              Go back
            </button>
          )}
        </div>
        
        {/* Error code */}
        <p className="mt-6 text-center text-xs text-gray-400 dark:text-gray-600">
          Error code: {error.code}
        </p>
      </motion.div>
    </div>
  );
}

// =============================================================================
// TOAST ERROR
// =============================================================================

interface ToastErrorProps {
  error: AppError;
  onDismiss: () => void;
  duration?: number;
}

export function ToastError({
  error,
  onDismiss,
  duration = 5000,
}: ToastErrorProps) {
  React.useEffect(() => {
    if (error.severity === "info" || error.severity === "degraded") {
      const timer = setTimeout(onDismiss, duration);
      return () => clearTimeout(timer);
    }
  }, [error.severity, duration, onDismiss]);

  return (
    <motion.div
      initial={{ opacity: 0, y: 50, scale: 0.9 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      exit={{ opacity: 0, y: 50, scale: 0.9 }}
      className="fixed bottom-4 left-4 right-4 md:left-auto md:right-4 md:w-96 z-50"
    >
      <ErrorDisplay
        error={error}
        onDismiss={onDismiss}
        className="shadow-lg"
      />
    </motion.div>
  );
}

// =============================================================================
// ERROR BOUNDARY FALLBACK
// =============================================================================

interface ErrorBoundaryFallbackProps {
  error: Error;
  resetErrorBoundary: () => void;
}

export function ErrorBoundaryFallback({
  error,
  resetErrorBoundary,
}: ErrorBoundaryFallbackProps) {
  // Convert standard Error to AppError format
  const appError: AppError = {
    code: "UNKNOWN_ERROR",
    message: error.message,
    severity: "critical",
    userMessage: "Something unexpected happened.",
    suggestedAction: "Please try refreshing the page.",
    recoverable: true,
    timestamp: new Date(),
    stack: error.stack,
  };

  return (
    <FullScreenError
      error={appError}
      onRetry={resetErrorBoundary}
    />
  );
}
