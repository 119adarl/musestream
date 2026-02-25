"use client";

/**
 * =============================================================================
 * use-couple-mode — Elevated date experience state
 * =============================================================================
 *
 * Manages:
 *   - Shared favorites wall
 *   - Conversation starters between stops
 *   - "Our Evening" souvenir card
 *   - Saved moments
 *   - Couple partner name
 */

import type { Language } from "@/lib/i18n/languages";
import { useState, useEffect, useCallback, useMemo } from "react";
import {
  generateConversationStarters,
  buildSharedWall,
  createSharedFavorite,
  type ConversationStarter,
  type SharedFavorite,
} from "@/lib/couple-experience";
import type { VisitPlan, VisitPlanStop } from "@/types/tour";

export interface SavedMoment {
  stopId: string;
  stopTitle: string;
  savedAt: Date;
}

export interface UseCoupleModeOptions {
  isCoupleMode: boolean;
  currentStop: VisitPlanStop | null;
  currentStopIndex: number;
  visitPlan: VisitPlan | null;
  state: string;
  isPlaying: boolean;
  language: Language;
}

/** Tiny haptic feedback helper */
function haptic(pattern: number | number[] = 30) {
  if (typeof navigator !== "undefined" && "vibrate" in navigator) {
    navigator.vibrate(pattern);
  }
}

export function useCoupleMode(opts: UseCoupleModeOptions) {
  const { isCoupleMode, currentStop, currentStopIndex, visitPlan, state, isPlaying, language } = opts;

  // ── Saved moments ──────────────────────────────────────────────────────
  const [savedMoments, setSavedMoments] = useState<SavedMoment[]>([]);
  const [justSaved, setJustSaved] = useState(false);

  // ── Shared favorites wall ──────────────────────────────────────────────
  const [sharedFavorites, setSharedFavorites] = useState<SharedFavorite[]>([]);
  const [showSharedWall, setShowSharedWall] = useState(false);
  const [showOurEvening, setShowOurEvening] = useState(false);
  const sharedWall = useMemo(() => buildSharedWall(sharedFavorites), [sharedFavorites]);

  // ── Conversation starters ──────────────────────────────────────────────
  const [activeConvStarter, setActiveConvStarter] = useState<ConversationStarter | null>(null);
  const [engagedConversations, setEngagedConversations] = useState<ConversationStarter[]>([]);

  // ── Partner name ───────────────────────────────────────────────────────
  const [couplePartnerName, setCouplePartnerName] = useState(() => {
    if (typeof window === "undefined") return "";
    return sessionStorage.getItem("couplePartnerName") || "";
  });

  // Generate conversation starters between stops
  useEffect(() => {
    if (!isCoupleMode || !visitPlan || !currentStop) return;
    if (state !== "ready" || isPlaying) return;
    if (activeConvStarter?.afterStopIndex === currentStopIndex) return;

    const starters = generateConversationStarters(
      currentStop,
      currentStopIndex,
      visitPlan.stops.length,
      language,
    );
    if (starters.length > 0) {
      setActiveConvStarter(starters[0]);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentStopIndex, isCoupleMode, state]);

  // ── Save moment ────────────────────────────────────────────────────────
  const saveMoment = useCallback(
    (reaction?: SharedFavorite["reaction"]) => {
      if (!currentStop) return;
      const m: SavedMoment = { stopId: currentStop.id, stopTitle: currentStop.title, savedAt: new Date() };
      setSavedMoments((prev) => {
        if (prev.some((p) => p.stopId === m.stopId)) return prev;
        return [...prev, m];
      });

      if (isCoupleMode) {
        const myName = typeof window !== "undefined" ? sessionStorage.getItem("visitorName") || "You" : "You";
        const fav = createSharedFavorite("partner1", myName, currentStop, currentStopIndex, undefined, reaction);
        setSharedFavorites((prev) => {
          if (prev.some((f) => f.savedBy === "partner1" && f.stopIndex === currentStopIndex)) return prev;
          return [...prev, fav];
        });
      }

      setJustSaved(true);
      haptic([15, 50, 15]);
      setTimeout(() => setJustSaved(false), 1500);
    },
    [currentStop, currentStopIndex, isCoupleMode],
  );

  return {
    savedMoments,
    justSaved,
    saveMoment,
    sharedFavorites,
    sharedWall,
    showSharedWall,
    setShowSharedWall,
    showOurEvening,
    setShowOurEvening,
    activeConvStarter,
    setActiveConvStarter,
    engagedConversations,
    setEngagedConversations,
    couplePartnerName,
    setCouplePartnerName,
  };
}
