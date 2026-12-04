"use client";

/**
 * =============================================================================
 * use-scan-mode — Scan sheet + Serendipity sheet state
 * =============================================================================
 *
 * Manages:
 *   - Open/close state for Scan Sheet and Serendipity Sheet
 *   - Pausing audio when sheets open
 *   - Serendipity insertion into the tour
 */

import { useState, useCallback } from "react";
import type { SerendipityNarration } from "@/lib/serendipity-engine";
import type { VisitPlan } from "@/types/tour";

export interface UseScanModeOptions {
  isPlaying: boolean;
  stopSpeaking: () => void;
  speakText: (text: string) => void;
  visitPlan: VisitPlan | null;
}

export function useScanMode(opts: UseScanModeOptions) {
  const { isPlaying, stopSpeaking, speakText, visitPlan } = opts;

  // ── Scan sheet ─────────────────────────────────────────────────────────
  const [scanOpen, setScanOpen] = useState(false);
  const [wasSpeakingOnScanOpen, setWasSpeakingOnScanOpen] = useState(false);

  const openScan = useCallback(() => {
    setWasSpeakingOnScanOpen(isPlaying);
    if (isPlaying) stopSpeaking();
    setScanOpen(true);
  }, [isPlaying, stopSpeaking]);

  const closeScan = useCallback(() => {
    setScanOpen(false);
    setWasSpeakingOnScanOpen(false);
  }, []);

  // ── Serendipity sheet ──────────────────────────────────────────────────
  const [serendipityOpen, setSerendipityOpen] = useState(false);
  const [wasSpeakingOnSerendipity, setWasSpeakingOnSerendipity] = useState(false);

  const openSerendipity = useCallback(() => {
    setWasSpeakingOnSerendipity(isPlaying);
    if (isPlaying) stopSpeaking();
    setSerendipityOpen(true);
  }, [isPlaying, stopSpeaking]);

  const closeSerendipity = useCallback(() => {
    setSerendipityOpen(false);
    setWasSpeakingOnSerendipity(false);
  }, []);

  const handleSerendipityInsert = useCallback(
    (insertAfterIndex: number, narration: SerendipityNarration) => {
      if (!visitPlan) return;
      // The discovery is narrated but not spliced into the plan: the sheet
      // hands over a recognized artwork, not a VisitPlanStop, and the plan is
      // owned by useTour. (The previous applyTourInsertion call here passed
      // the artwork as a stop and discarded the returned plan, so it had no
      // effect.)
      speakText(narration.spokenText);
      if (process.env.NODE_ENV === "development") {
        console.log("[Serendipity] Inserted stop after index", insertAfterIndex, "→", narration.title);
      }
    },
    [visitPlan, speakText],
  );

  return {
    // Scan
    scanOpen,
    wasSpeakingOnScanOpen,
    openScan,
    closeScan,
    // Serendipity
    serendipityOpen,
    wasSpeakingOnSerendipity,
    openSerendipity,
    closeSerendipity,
    handleSerendipityInsert,
  };
}
