"use client";

/**
 * =============================================================================
 * usePacing — THE CANONICAL PACING HOOK
 * =============================================================================
 *
 * Single React hook that replaces the former trio of useHeartbeat +
 * useFeedback + usePacingAdaptation. Wraps PacingAdaptationEngine
 * (src/lib/pacing-engine.ts) and exposes a clean API for the visit page.
 *
 * What it does:
 *   - Ingests ALL engagement signals (pauses, skips, questions, replays,
 *     feedback ratings, check-in responses, dwell/idle ticks)
 *   - Outputs unified PacingState (TTS rate, depth, profile, VoicePacing, etc.)
 *   - Handles heartbeat milestone phrases (progress, pace, depth)
 *   - Handles post-stop feedback prompt lifecycle (show/dismiss/auto-dismiss)
 *   - Auto-generates dwell/idle ticks via timers
 *   - Provides guide acknowledgment phrases on profile changes + feedback
 *
 * Architecture note (ARCH-02 resolution):
 *   This hook is the sole consumer-facing interface for pacing adaptation.
 *   The legacy hooks (useHeartbeat, useFeedback, useAdaptivePacing,
 *   usePacingAdaptation) are deprecated. All signal ingestion and state
 *   computation happens in PacingAdaptationEngine.
 */

import { useRef, useState, useCallback, useEffect, useMemo } from "react";
import {
  PacingAdaptationEngine,
  createPacingEngine,
  type EngagementSignalType,
  type PacingState,
  type PacingEngineConfig,
  type FeedbackRating,
  type FeedbackRecord,
} from "@/lib/pacing-engine";
import type { Language } from "@/lib/i18n/languages";

// Re-export for convenience
export type { FeedbackRating, FeedbackRecord, PacingState, EngagementSignalType };

// =============================================================================
// TYPES
// =============================================================================

export interface PendingFeedback {
  stopIndex: number;
  stopId: string;
  stopTitle: string;
  tags: string[];
}

export interface UsePacingOptions {
  /** Total stops in the tour */
  totalStops: number;
  /** Expected duration per stop in minutes (default 5) */
  expectedStopDurationMin?: number;
  /** Tour language (for guide phrases) */
  language: Language;
  /** Called when the guide should speak a phrase (heartbeat, feedback ack, profile change) */
  onGuidePhrase?: (phrase: string) => void;
  /** Called when the engagement profile changes */
  onProfileChange?: (profile: PacingState["engagementProfile"]) => void;
  /** Whether the pacing system is enabled */
  enabled?: boolean;
  /** Override engine config */
  engineConfig?: Partial<PacingEngineConfig>;
}

export interface UsePacingReturn {
  // ─── Core pacing state ──────────────────────────────────────────────
  /** Current unified pacing state (TTS rate, depth, profile, VoicePacing, etc.) */
  pacingState: PacingState;
  /** Current engagement profile shorthand */
  profile: PacingState["engagementProfile"];
  /** Depth level shorthand (for getDepthHint) */
  depthLevel: "surface" | "normal" | "deep";
  /** Whether to auto-include deeper content layer */
  autoDeeper: boolean;
  /** Content length multiplier (0.5–1.4) */
  contentMultiplier: number;

  // ─── Signal recording ───────────────────────────────────────────────
  /** Fire a raw engagement signal */
  record: (type: EngagementSignalType, meta?: Record<string, unknown>) => void;
  /** Call when stop changes */
  onStopChange: (newStopIndex: number, wasSkipped?: boolean) => void;
  /** Call when user asks a question */
  onQuestion: () => void;
  /** Call when user replays current stop */
  onReplay: () => void;
  /** Call when user skips (advances before narration finished) */
  onSkip: () => void;
  /** Adapt a narration text block to current pace (condense/enrich) */
  adaptContent: (text: string) => string;

  // ─── Feedback (post-stop rating) ────────────────────────────────────
  /** The stop currently awaiting feedback (null if none) */
  pendingFeedback: PendingFeedback | null;
  /** Submit a rating for the pending stop */
  submitRating: (rating: FeedbackRating) => void;
  /** Dismiss feedback prompt without rating */
  dismissFeedback: () => void;
  /** Signal that a stop just finished speaking — shows the feedback prompt */
  onStopFinished: (stopIndex: number, stopId: string, stopTitle: string, tags?: string[]) => void;
  /** Signal that the visitor moved to the next stop — auto-dismisses feedback */
  onStopChanged: (newStopIndex: number) => void;
  /** Number of feedback ratings collected this tour */
  feedbackCount: number;
  /** Full feedback history */
  feedbackHistory: readonly FeedbackRecord[];

  // ─── Lifecycle ──────────────────────────────────────────────────────
  /** Reset all pacing state (new tour) */
  reset: () => void;
}

// =============================================================================
// AUTO-SIGNAL INTERVALS
// =============================================================================

/** How often to emit a dwell tick when the visitor stays at a stop (ms) */
const DWELL_TICK_INTERVAL = 30_000;
/** After this much silence, emit an idle tick (ms) */
const IDLE_THRESHOLD = 90_000;

// =============================================================================
// DEFAULT PACING STATE
// =============================================================================

const DEFAULT_STATE: PacingState = {
  ttsRateMultiplier: 1.0,
  contentVariant: "normal",
  depthLevel: "normal",
  engagementProfile: "normal",
  pauseMultiplier: 1.0,
  guidePhrase: null,
  confidence: 0,
  voicePacing: "normal",
  feedbackMomentum: 0,
  lovedTags: [],
  skippedTags: [],
  _debug: {
    signalCount: 0,
    recentWindowSize: 0,
    contemplativeScore: 0,
    hurriedScore: 0,
    curiousScore: 0,
    feedbackCount: 0,
  },
};

// =============================================================================
// HOOK
// =============================================================================

export function usePacing({
  totalStops,
  expectedStopDurationMin = 5,
  language,
  onGuidePhrase,
  onProfileChange,
  enabled = true,
  engineConfig,
}: UsePacingOptions): UsePacingReturn {
  // Engine persists across renders
  const engineRef = useRef<PacingAdaptationEngine | null>(null);

  // Store callbacks in refs to avoid effect dependency churn
  const onGuidePhraseRef = useRef(onGuidePhrase);
  onGuidePhraseRef.current = onGuidePhrase;
  const onProfileChangeRef = useRef(onProfileChange);
  onProfileChangeRef.current = onProfileChange;

  const [pacingState, setPacingState] = useState<PacingState>(DEFAULT_STATE);
  const lastProfileRef = useRef<PacingState["engagementProfile"]>("normal");
  const lastInteractionRef = useRef<number>(Date.now());

  // ─── Feedback prompt state ──────────────────────────────────────────
  const [pendingFeedback, setPendingFeedback] = useState<PendingFeedback | null>(null);
  const [feedbackCount, setFeedbackCount] = useState(0);
  const autoDismissRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const clearAutoDismiss = useCallback(() => {
    if (autoDismissRef.current) {
      clearTimeout(autoDismissRef.current);
      autoDismissRef.current = null;
    }
  }, []);

  // ─── Initialize engine ──────────────────────────────────────────────
  useEffect(() => {
    if (!enabled || totalStops <= 0) {
      engineRef.current = null;
      return;
    }
    const engine = createPacingEngine({ language, ...engineConfig });
    engine.initHeartbeat(totalStops, expectedStopDurationMin * 60 * 1000);
    engineRef.current = engine;
  }, [enabled, language, engineConfig, totalStops, expectedStopDurationMin]);

  // ─── Internal: update state + fire callbacks ────────────────────────
  const updateState = useCallback((state: PacingState) => {
    setPacingState(state);

    // Fire guide phrase callback
    if (state.guidePhrase && onGuidePhraseRef.current) {
      onGuidePhraseRef.current(state.guidePhrase);
    }

    // Fire profile change callback
    if (state.engagementProfile !== lastProfileRef.current) {
      lastProfileRef.current = state.engagementProfile;
      onProfileChangeRef.current?.(state.engagementProfile);
    }
  }, []);

  // ─── Core signal recording ──────────────────────────────────────────
  const record = useCallback((type: EngagementSignalType, meta?: Record<string, unknown>) => {
    if (!engineRef.current) return;
    lastInteractionRef.current = Date.now();
    const state = engineRef.current.record(type, meta);
    updateState(state);
  }, [updateState]);

  // ─── Heartbeat signals ─────────────────────────────────────────────
  const onStopChange = useCallback((newStopIndex: number, wasSkipped = false) => {
    if (!engineRef.current) return;
    lastInteractionRef.current = Date.now();
    const state = engineRef.current.onStopChange(newStopIndex, wasSkipped);
    updateState(state);
  }, [updateState]);

  const onQuestion = useCallback(() => {
    if (!engineRef.current) return;
    lastInteractionRef.current = Date.now();
    const state = engineRef.current.onQuestion();
    updateState(state);
  }, [updateState]);

  const onReplay = useCallback(() => {
    if (!engineRef.current) return;
    lastInteractionRef.current = Date.now();
    const state = engineRef.current.onReplay();
    updateState(state);
  }, [updateState]);

  const onSkip = useCallback(() => {
    if (!engineRef.current) return;
    lastInteractionRef.current = Date.now();
    const state = engineRef.current.onSkip();
    updateState(state);
  }, [updateState]);

  // ─── Auto dwell/idle ticks ─────────────────────────────────────────
  useEffect(() => {
    if (!enabled) return;

    const interval = setInterval(() => {
      if (!engineRef.current) return;
      const timeSinceInteraction = Date.now() - lastInteractionRef.current;

      if (timeSinceInteraction >= IDLE_THRESHOLD) {
        const state = engineRef.current.record("idle-tick");
        setPacingState(state);
      } else if (timeSinceInteraction >= DWELL_TICK_INTERVAL) {
        const state = engineRef.current.record("stop-dwell");
        setPacingState(state);
      }
    }, DWELL_TICK_INTERVAL);

    return () => clearInterval(interval);
  }, [enabled]);

  // ─── Content adaptation ─────────────────────────────────────────────
  const adaptContent = useCallback((text: string): string => {
    return engineRef.current?.adaptContent(text, language) ?? text;
  }, [language]);

  // ─── Feedback: submit rating ────────────────────────────────────────
  const submitRating = useCallback((rating: FeedbackRating) => {
    if (!pendingFeedback || !engineRef.current) return;

    const feedback: FeedbackRecord = {
      stopIndex: pendingFeedback.stopIndex,
      stopId: pendingFeedback.stopId,
      rating,
      tags: pendingFeedback.tags,
      timestamp: Date.now(),
    };

    const state = engineRef.current.submitFeedback(feedback);
    updateState(state);
    setFeedbackCount(engineRef.current.getFeedbackCount());

    // Speak acknowledgment if the engine suggests one
    const phrase = engineRef.current.getFeedbackPhrase(rating);
    if (phrase && onGuidePhraseRef.current) {
      // Slight delay so it doesn't collide with the rating animation
      setTimeout(() => onGuidePhraseRef.current?.(phrase), 600);
    }

    // Clear pending
    clearAutoDismiss();
    setPendingFeedback(null);

    console.log(
      `[Pacing] Stop ${pendingFeedback.stopIndex} rated "${rating}" → profile=${state.engagementProfile}, depth=${state.depthLevel}, momentum=${state.feedbackMomentum.toFixed(2)}`,
    );
  }, [pendingFeedback, clearAutoDismiss, updateState]);

  // ─── Feedback: dismiss without rating ───────────────────────────────
  const dismissFeedback = useCallback(() => {
    clearAutoDismiss();
    setPendingFeedback(null);
  }, [clearAutoDismiss]);

  // ─── Feedback: stop finished → show prompt ──────────────────────────
  const onStopFinished = useCallback(
    (stopIndex: number, stopId: string, stopTitle: string, tags: string[] = []) => {
      if (!enabled) return;

      // Don't prompt for stops already rated
      const already = engineRef.current?.getFeedbackHistory().some(r => r.stopIndex === stopIndex);
      if (already) return;

      clearAutoDismiss();
      setPendingFeedback({ stopIndex, stopId, stopTitle, tags });

      // Auto-dismiss after 30 seconds
      autoDismissRef.current = setTimeout(() => {
        setPendingFeedback(prev => {
          if (prev?.stopIndex === stopIndex) return null;
          return prev;
        });
      }, 30_000);
    },
    [enabled, clearAutoDismiss],
  );

  // ─── Feedback: stop changed → auto-dismiss ─────────────────────────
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

  // ─── Reset (new tour) ──────────────────────────────────────────────
  const reset = useCallback(() => {
    engineRef.current?.reset();
    if (engineRef.current && totalStops > 0) {
      engineRef.current.initHeartbeat(totalStops, expectedStopDurationMin * 60 * 1000);
    }
    setPacingState(DEFAULT_STATE);
    lastProfileRef.current = "normal";
    lastInteractionRef.current = Date.now();
    setPendingFeedback(null);
    setFeedbackCount(0);
    clearAutoDismiss();
  }, [totalStops, expectedStopDurationMin, clearAutoDismiss]);

  // ─── Reset engine when totalStops changes (new tour loaded) ────────
  useEffect(() => {
    if (totalStops > 0 && engineRef.current) {
      engineRef.current.reset();
      engineRef.current.initHeartbeat(totalStops, expectedStopDurationMin * 60 * 1000);
      setPendingFeedback(null);
      setPacingState(DEFAULT_STATE);
      setFeedbackCount(0);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [totalStops]);

  // ─── Cleanup on unmount ─────────────────────────────────────────────
  useEffect(() => {
    return () => {
      clearAutoDismiss();
    };
  }, [clearAutoDismiss]);

  // ─── Derived values ─────────────────────────────────────────────────
  const autoDeeper = engineRef.current?.shouldAutoIncludeDeeper() ?? false;
  const contentMultiplier = engineRef.current?.getContentMultiplier() ?? 1.0;
  const profile = pacingState.engagementProfile;
  const depthLevel = pacingState.depthLevel;
  const feedbackHistory = useMemo(
    () => engineRef.current?.getFeedbackHistory() ?? [],
    // re-derive when feedbackCount changes
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [feedbackCount],
  );

  // ─── Stable return ──────────────────────────────────────────────────
  return useMemo(() => ({
    pacingState,
    profile,
    depthLevel,
    autoDeeper,
    contentMultiplier,
    record,
    onStopChange,
    onQuestion,
    onReplay,
    onSkip,
    adaptContent,
    pendingFeedback,
    submitRating,
    dismissFeedback,
    onStopFinished,
    onStopChanged,
    feedbackCount,
    feedbackHistory,
    reset,
  }), [
    pacingState, profile, depthLevel, autoDeeper, contentMultiplier,
    record, onStopChange, onQuestion, onReplay, onSkip, adaptContent,
    pendingFeedback, submitRating, dismissFeedback, onStopFinished, onStopChanged,
    feedbackCount, feedbackHistory, reset,
  ]);
}

export default usePacing;
