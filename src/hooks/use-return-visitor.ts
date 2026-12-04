"use client";

/**
 * =============================================================================
 * useReturnVisitor — Detects returning visitors and provides mode selection
 * =============================================================================
 *
 * Reads visit history from localStorage (via visit-summary.ts) and computes:
 *   1. Whether this is a return visitor for the selected museum
 *   2. A personalized welcome message
 *   3. Mode selection (never_repeat / revisit_deeper / show_missed)
 *   4. A compact digest to send to /api/tour/generate
 *
 * =============================================================================
 */

import { useState, useCallback, useMemo } from "react";
import { useHydrated } from "./use-hydrated";
import { getVisitHistory, type VisitSummaryData } from "@/lib/visit-summary";
import {
  buildReturnVisitorWelcome,
  buildVisitHistoryDigest,
  type ReturnVisitMode,
  type ReturnVisitorWelcome,
  type VisitHistoryDigest,
} from "@/lib/return-visit-digest";
import type { Language } from "@/lib/i18n/languages";

export interface UseReturnVisitorReturn {
  /** Whether the visitor has been to this museum before */
  isReturning: boolean;
  /** Full welcome info (message, suggested mode, options) */
  welcome: ReturnVisitorWelcome | null;
  /** Currently selected return mode */
  selectedMode: ReturnVisitMode;
  /** Change the selected mode */
  setSelectedMode: (mode: ReturnVisitMode) => void;
  /** The compact digest to send to /api/tour/generate (null if first visit) */
  digest: VisitHistoryDigest | null;
  /** Whether history has loaded */
  loaded: boolean;
  /** Raw visit count for this museum */
  visitCount: number;
}

export function useReturnVisitor(
  museumId: string | null,
  language: Language = "en",
): UseReturnVisitorReturn {
  // History lives in localStorage: empty (and not "loaded") during server
  // render/hydration, read once on the client.
  const loaded = useHydrated();
  const history = useMemo<VisitSummaryData[]>(
    () => (loaded ? getVisitHistory() : []),
    [loaded],
  );
  const [selectedMode, setSelectedMode] = useState<ReturnVisitMode>("never_repeat");

  // Compute welcome data when museum changes
  const welcome = useMemo<ReturnVisitorWelcome | null>(() => {
    if (!museumId || history.length === 0) return null;
    const w = buildReturnVisitorWelcome(history, museumId, language);
    return w.isReturning ? w : null;
  }, [museumId, history, language]);

  // Auto-select the suggested mode when the suggestion changes (state
  // adjusted during render, so there is no extra effect pass).
  const suggestedMode = welcome?.suggestedMode;
  const [lastSuggestedMode, setLastSuggestedMode] = useState<ReturnVisitMode | undefined>(undefined);
  if (suggestedMode !== lastSuggestedMode) {
    setLastSuggestedMode(suggestedMode);
    if (suggestedMode) {
      setSelectedMode(suggestedMode);
    }
  }

  // Build digest for the selected mode
  const digest = useMemo<VisitHistoryDigest | null>(() => {
    if (!museumId || !welcome?.isReturning) return null;
    return buildVisitHistoryDigest(history, museumId, selectedMode);
  }, [museumId, history, selectedMode, welcome?.isReturning]);

  return {
    isReturning: !!welcome?.isReturning,
    welcome,
    selectedMode,
    setSelectedMode,
    digest,
    loaded,
    visitCount: welcome?.visitCount ?? 0,
  };
}
