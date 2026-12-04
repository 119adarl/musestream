"use client";

/**
 * =============================================================================
 * use-tour-navigation — Walking transition + direction state
 * =============================================================================
 *
 * Manages:
 *   - Walking transition text & progress bar
 *   - Navigation context (step-by-step directions + floor plan)
 *   - Auto-advance timer after walking
 *   - "I'm there" skip
 *   - Eyes-free haptic/announcement hooks
 */

import { readStringField } from "./stop-fields";
import { useState, useRef, useCallback } from "react";
import {
  buildNavigationContext,
  generateFallbackGuidance,
  type NavigationContext as NavContextType,
} from "@/lib/navigation-engine";
import { MUSEUMS, findSectionForHighlight } from "@/lib/museum-data";
import {
  executeFocusDirective,
  fireHaptic,
  inferDirectionalHaptic,
  type QueuedAnnouncement,
} from "@/lib/accessibility/eyes-free-engine";
import type { Language } from "@/lib/i18n/languages";
import { toContentLanguage } from "@/lib/i18n/languages";
import type { VisitPlan, VisitPlanStop } from "@/types/tour";

export interface UseTourNavigationOptions {
  visitPlan: VisitPlan | null;
  currentStop: VisitPlanStop | null;
  currentStopIndex: number;
  isPlaying: boolean;
  isTextOnlyMode: boolean;
  textReadProgress: number;
  hasNextStop: boolean;
  museumId: string;
  language: Language;
  speakText: (text: string) => void;
  jumpToStop: (idx: number) => void;
  queueAnnouncement: (msg: string, priority: "polite" | "assertive", cat: QueuedAnnouncement["category"]) => void;
  onSkip: () => void;
}

export function useTourNavigation(opts: UseTourNavigationOptions) {
  const {
    visitPlan,
    currentStop,
    currentStopIndex,
    isPlaying,
    isTextOnlyMode,
    textReadProgress,
    hasNextStop,
    museumId,
    language,
    speakText,
    jumpToStop,
    queueAnnouncement,
    onSkip,
  } = opts;

  const [walkingTransition, setWalkingTransition] = useState<string | null>(null);
  const [navContext, setNavContext] = useState<NavContextType | null>(null);
  const [walkingProgress, setWalkingProgress] = useState(0);
  const walkingTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const walkingProgressRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const nextStopData = visitPlan?.stops[currentStopIndex + 1] ?? null;

  const handleNextStop = useCallback(() => {
    if (!hasNextStop || !nextStopData || !currentStop) return;

    if (isPlaying || (isTextOnlyMode && textReadProgress < 0.8)) {
      onSkip();
    }

    const direction = nextStopData.walkingInstruction;
    const museum = museumId ? MUSEUMS[museumId] || null : null;
    const fromSectionId = museum
      ? findSectionForHighlight(museumId, currentStop.title)?.id
      : undefined;
    const toSectionId = museum
      ? findSectionForHighlight(museumId, nextStopData.title)?.id
      : undefined;
    const tourSectionIds = (visitPlan?.stops || [])
      .map((s) => (museum ? findSectionForHighlight(museumId, s.title)?.id : undefined))
      .filter((id): id is string => !!id);

    const spokenDirection =
      direction ||
      generateFallbackGuidance(
        currentStop.title,
        nextStopData.title,
        nextStopData.sectionHint,
        toContentLanguage(language),
      );

    const nav = buildNavigationContext({
      museum,
      fromTitle: currentStop.title,
      fromSection: currentStop.sectionHint,
      fromSectionId,
      toTitle: nextStopData.title,
      toSection: nextStopData.sectionHint,
      toSectionId,
      walkingDirection: spokenDirection,
      passBy: undefined,
      tourSectionIds,
      language: toContentLanguage(language),
    });

    setNavContext(nav);
    setWalkingTransition(spokenDirection);

    if (spokenDirection) {
      const dirHaptic = inferDirectionalHaptic(spokenDirection);
      fireHaptic(dirHaptic);
      queueAnnouncement(
        `${language === "es" ? "Dirección" : language === "he" ? "כיוון" : "Walking direction"}: ${spokenDirection}`,
        "assertive",
        "navigation",
      );
      executeFocusDirective("walking_started");
    }

    const transitionTease = currentStop.transitionSpoken || "";
    const walkingCommentary =
      nextStopData.walkingCommentaryText ||
      readStringField(nextStopData, "walkingCommentaryPlainText") ||
      readStringField(nextStopData.narrative, "walkingCommentaryPlainText") ||
      "";
    const walkParts = [nav.sequence.spokenSummary, transitionTease, walkingCommentary].filter(Boolean);
    speakText(walkParts.join("  ...  "));

    if (walkingTimerRef.current) clearTimeout(walkingTimerRef.current);
    if (walkingProgressRef.current) clearInterval(walkingProgressRef.current);

    if (typeof navigator !== "undefined" && "vibrate" in navigator) {
      navigator.vibrate(80);
    }

    const nextIdx = currentStopIndex + 1;
    const autoAdvanceMs = Math.max(5000, nav.sequence.totalSeconds * 1000 + 2000);

    setWalkingProgress(0);
    const progressStep = 200 / autoAdvanceMs;
    walkingProgressRef.current = setInterval(() => {
      setWalkingProgress((prev) => Math.min(1, prev + progressStep));
    }, 200);

    walkingTimerRef.current = setTimeout(() => {
      if (walkingProgressRef.current) clearInterval(walkingProgressRef.current);
      setWalkingProgress(0);
      setWalkingTransition(null);
      setNavContext(null);
      if (typeof navigator !== "undefined" && "vibrate" in navigator) {
        navigator.vibrate([50, 100, 50]);
      }
      jumpToStop(nextIdx);
    }, autoAdvanceMs);
  }, [
    hasNextStop, nextStopData, currentStop, museumId, visitPlan, language,
    jumpToStop, currentStopIndex, speakText, isPlaying, isTextOnlyMode,
    textReadProgress, onSkip, queueAnnouncement,
  ]);

  const skipWalkingTransition = useCallback(() => {
    if (walkingTimerRef.current) clearTimeout(walkingTimerRef.current);
    if (walkingProgressRef.current) clearInterval(walkingProgressRef.current);
    setWalkingProgress(0);
    setWalkingTransition(null);
    setNavContext(null);
    if (typeof navigator !== "undefined" && "vibrate" in navigator) {
      navigator.vibrate(50);
    }
    jumpToStop(currentStopIndex + 1);
  }, [jumpToStop, currentStopIndex]);

  return {
    walkingTransition,
    navContext,
    walkingProgress,
    nextStopData,
    handleNextStop,
    skipWalkingTransition,
  };
}
