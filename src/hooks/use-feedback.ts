"use client";

/**
 * =============================================================================
 * USE FEEDBACK HOOK — DEPRECATED
 * =============================================================================
 *
 * @deprecated — LEGACY HOOK (superseded by use-pacing.ts)
 *
 * This hook is retained for backward compatibility but is NOT used in the
 * live tour flow. Use usePacing() from src/hooks/use-pacing.ts instead,
 * which unifies feedback collection, heartbeat check-ins, and all pacing
 * adaptation into a single hook wrapping the canonical PacingAdaptationEngine.
 *
 * See ARCH-02 in reports/tour_qa_report.md for context.
 *
 * Migration guide:
 *   OLD: const { submitRating, pendingFeedback } = useFeedback({ ... });
 *   NEW: const { submitRating, pendingFeedback } = usePacing({ ... });
 *
 * The underlying FeedbackEngine it creates now delegates to
 * PacingAdaptationEngine internally, so even if this hook is used,
 * all logic flows through the single source of truth.
 */

import type { Language } from "@/lib/i18n/languages";
import { useRef, useCallback, useState, useEffect, useMemo } from "react";
import {
  createFeedbackEngine,
  type FeedbackEngine,
  type FeedbackRating,
  type FeedbackAdjustments,
  type StopFeedback,
} from "@/lib/feedback-engine";

// =============================================================================
// TYPES
// =============================================================================

export interface UseFeedbackOptions {
  /** Total stops (used for analytics, not logic) */
  totalStops: number;
  /** Whether the feedback system is enabled */
  enabled?: boolean;
  /** Language code for spoken guide phrases (e.g. "en", "es", "he"). Defaults to "en". */
  language?: string;
  /** Called when the guide should speak an acknowledgment */
  onGuidePhrase?: (phrase: string) => void;
  /** Called whenever adjustments change (for heartbeat integration) */
  onAdjustmentsChange?: (adjustments: FeedbackAdjustments) => void;
}

export interface PendingFeedback {
  stopIndex: number;
  stopId: string;
  stopTitle: string;
  tags: string[];
}

export interface UseFeedbackReturn {
  /** The stop awaiting feedback (null if none) */
  pendingFeedback: PendingFeedback | null;
  /** Submit a rating for the pending stop */
  submitRating: (rating: FeedbackRating) => void;
  /** Dismiss feedback prompt without rating (treated as neutral) */
  dismiss: () => void;
  /** Signal that a stop just finished — show the prompt */
  onStopFinished: (stopIndex: number, stopId: string, stopTitle: string, tags?: string[]) => void;
  /** Signal that the visitor moved to the next stop — auto-dismiss */
  onStopChanged: (newStopIndex: number) => void;
  /** Current computed adjustments */
  adjustments: FeedbackAdjustments;
  /** Number of ratings collected this tour */
  ratingCount: number;
  /** Full rating history */
  history: readonly StopFeedback[];
}

// =============================================================================
// NEUTRAL ADJUSTMENTS (default)
// =============================================================================

const NEUTRAL_ADJUSTMENTS: FeedbackAdjustments = {
  paceMultiplier: 1.0,
  depthLevel: "normal",
  momentum: 0,
  engagementScore: 0.5,
  lovedTags: [],
  skippedTags: [],
  guidePhraseOnRating: null,
};

// =============================================================================
// HOOK
// =============================================================================

export function useFeedback({
  totalStops,
  enabled = true,
  language = "en",
  onGuidePhrase,
  onAdjustmentsChange,
}: UseFeedbackOptions): UseFeedbackReturn {
  // ── Engine (persists across renders) ────────────────────────────────
  const engineRef = useRef<FeedbackEngine | null>(null);
  if (!engineRef.current) {
    engineRef.current = createFeedbackEngine({}, language);
  }

  // ── Sync language into engine when it changes (mid-tour switch) ────
  useEffect(() => {
    engineRef.current?.setLanguage(language);
  }, [language]);

  // ── Stable callback refs ────────────────────────────────────────────
  const onGuidePhraseRef = useRef(onGuidePhrase);
  onGuidePhraseRef.current = onGuidePhrase;
  const onAdjustmentsChangeRef = useRef(onAdjustmentsChange);
  onAdjustmentsChangeRef.current = onAdjustmentsChange;

  // ── State ───────────────────────────────────────────────────────────
  const [pendingFeedback, setPendingFeedback] = useState<PendingFeedback | null>(null);
  const [adjustments, setAdjustments] = useState<FeedbackAdjustments>(NEUTRAL_ADJUSTMENTS);
  const [ratingCount, setRatingCount] = useState(0);

  // Auto-dismiss timer (dismiss after 30s of no interaction)
  const autoDismissRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const clearAutoDismiss = useCallback(() => {
    if (autoDismissRef.current) {
      clearTimeout(autoDismissRef.current);
      autoDismissRef.current = null;
    }
  }, []);

  // ── Submit a rating ────────────────────────────────────────────────
  const submitRating = useCallback((rating: FeedbackRating) => {
    if (!pendingFeedback || !engineRef.current) return;

    const feedback: StopFeedback = {
      stopIndex: pendingFeedback.stopIndex,
      stopId: pendingFeedback.stopId,
      rating,
      tags: pendingFeedback.tags,
      timestamp: Date.now(),
    };

    const newAdj = engineRef.current.submit(feedback);
    setAdjustments(newAdj);
    setRatingCount(engineRef.current.ratingCount());

    // Speak acknowledgment if the engine suggests one
    if (newAdj.guidePhraseOnRating) {
      onGuidePhraseRef.current?.(newAdj.guidePhraseOnRating);
    }

    // Notify adjustment listeners
    onAdjustmentsChangeRef.current?.(newAdj);

    // Clear pending
    clearAutoDismiss();
    setPendingFeedback(null);

    console.log(
      `[Feedback] Stop ${pendingFeedback.stopIndex} rated "${rating}" → momentum=${newAdj.momentum.toFixed(2)}, depth=${newAdj.depthLevel}, pace=${newAdj.paceMultiplier}`,
    );
  }, [pendingFeedback, clearAutoDismiss]);

  // ── Dismiss without rating ──────────────────────────────────────────
  const dismiss = useCallback(() => {
    clearAutoDismiss();
    setPendingFeedback(null);
  }, [clearAutoDismiss]);

  // ── Signal: stop finished speaking → show prompt ───────────────────
  const onStopFinished = useCallback(
    (stopIndex: number, stopId: string, stopTitle: string, tags: string[] = []) => {
      if (!enabled) return;

      // Don't prompt for the very first stop (let them settle in)
      // or for stops they already rated
      const already = engineRef.current?.history().some(r => r.stopIndex === stopIndex);
      if (already) return;

      clearAutoDismiss();

      setPendingFeedback({ stopIndex, stopId, stopTitle, tags });

      // Auto-dismiss after 30 seconds
      autoDismissRef.current = setTimeout(() => {
        setPendingFeedback(prev => {
          // Only dismiss if it's still the same stop
          if (prev?.stopIndex === stopIndex) return null;
          return prev;
        });
      }, 30_000);
    },
    [enabled, clearAutoDismiss],
  );

  // ── Signal: visitor moved to next stop → auto-dismiss ──────────────
  const onStopChanged = useCallback(
    (newStopIndex: number) => {
      clearAutoDismiss();
      setPendingFeedback(prev => {
        if (prev && prev.stopIndex !== newStopIndex) return null;
        return prev;
      });
    },
    [clearAutoDismiss],
  );

  // ── Reset engine when totalStops changes (new tour loaded) ────────
  useEffect(() => {
    if (totalStops > 0) {
      engineRef.current?.reset();
      setPendingFeedback(null);
      setAdjustments(NEUTRAL_ADJUSTMENTS);
      setRatingCount(0);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [totalStops]);

  // ── Cleanup on unmount ──────────────────────────────────────────────
  useEffect(() => {
    return () => {
      clearAutoDismiss();
    };
  }, [clearAutoDismiss]);

  const history = useMemo(
    () => engineRef.current?.history() ?? [],
    // re-derive when rating count changes
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [ratingCount],
  );

  return {
    pendingFeedback,
    submitRating,
    dismiss,
    onStopFinished,
    onStopChanged,
    adjustments,
    ratingCount,
    history,
  };
}

export default useFeedback;
