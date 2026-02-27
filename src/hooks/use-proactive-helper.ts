"use client";

import { useState, useCallback, useEffect, useRef } from "react";
import {
  getNextSuggestion,
  formatSuggestion,
  isGoodStoppingPoint,
  type ProactiveSuggestion,
  type TourContext,
  type SuggestionType,
} from "@/lib/proactive-helper";
import { useI18n } from "@/lib/i18n/context";

interface UseProactiveHelperReturn {
  /** Get the next suggestion if one is ready */
  checkForSuggestion: (
    context: TourContext,
    onSuggestion: (text: string) => void
  ) => ProactiveSuggestion | null;
  /** Mark that a suggestion was shown */
  markSuggestionShown: () => void;
  /** Reset suggestion tracking */
  reset: () => void;
}

/**
 * Hook for managing proactive helpful suggestions
 */
export function useProactiveHelper(): UseProactiveHelperReturn {
  const { language } = useI18n();
  const lastSuggestionTimeRef = useRef<number>(0);
  const lastSuggestionTypeRef = useRef<SuggestionType | null>(null);

  /**
   * Check if a suggestion should be shown
   */
  const checkForSuggestion = useCallback(
    (
      context: TourContext,
      onSuggestion: (text: string) => void
    ): ProactiveSuggestion | null => {
      // Check if we're at a good stopping point
      const timeSinceLastStop = context.tourDuration - (context.averageStopTime * context.stopsVisited);
      if (!isGoodStoppingPoint(context.currentStopIndex, context.totalStops, timeSinceLastStop)) {
        return null;
      }

      // Get next suggestion
      const suggestion = getNextSuggestion(
        context,
        lastSuggestionTimeRef.current,
        language as "en" | "es" | "he"
      );

      if (!suggestion) {
        return null;
      }

      // Don't repeat the same type of suggestion too soon
      if (lastSuggestionTypeRef.current === suggestion.type) {
        const timeSinceLast = (Date.now() / 1000) - lastSuggestionTimeRef.current;
        if (timeSinceLast < 15 * 60) {
          // Don't repeat same type within 15 minutes
          return null;
        }
      }

      // Format and trigger the suggestion
      const formatted = formatSuggestion(suggestion, language as "en" | "es" | "he");
      onSuggestion(formatted);

      // Mark as shown
      lastSuggestionTimeRef.current = Date.now() / 1000;
      lastSuggestionTypeRef.current = suggestion.type;

      return suggestion;
    },
    [language]
  );

  /**
   * Mark that a suggestion was shown
   */
  const markSuggestionShown = useCallback(() => {
    lastSuggestionTimeRef.current = Date.now() / 1000;
  }, []);

  /**
   * Reset tracking
   */
  const reset = useCallback(() => {
    lastSuggestionTimeRef.current = 0;
    lastSuggestionTypeRef.current = null;
  }, []);

  return {
    checkForSuggestion,
    markSuggestionShown,
    reset,
  };
}
