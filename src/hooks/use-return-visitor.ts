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

import { useState, useEffect, useCallback, useMemo } from "react";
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
  const [history, setHistory] = useState<VisitSummaryData[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [selectedMode, setSelectedMode] = useState<ReturnVisitMode>("never_repeat");

  // Load history from localStorage on mount
  useEffect(() => {
    const h = getVisitHistory();
    setHistory(h);
    setLoaded(true);
  }, []);

  // Compute welcome data when museum changes
  const welcome = useMemo<ReturnVisitorWelcome | null>(() => {
    if (!museumId || history.length === 0) return null;
    const w = buildReturnVisitorWelcome(history, museumId, language);
    return w.isReturning ? w : null;
  }, [museumId, history, language]);

  // Auto-select suggested mode when welcome changes
  useEffect(() => {
    if (welcome?.suggestedMode) {
      setSelectedMode(welcome.suggestedMode);
    }
  }, [welcome?.suggestedMode]);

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
