"use client";

/**
 * =============================================================================
 * usePacingAdaptation Hook — Real-time tour pacing adjustments
 * =============================================================================
 *
 * @deprecated — LEGACY HOOK (superseded by use-pacing.ts)
 *
 * This hook is retained for backward compatibility but is NOT used
 * in the live tour flow. Use usePacing() from src/hooks/use-pacing.ts
 * instead, which unifies all pacing, heartbeat, and feedback logic
 * into a single hook wrapping PacingAdaptationEngine.
 *
 * See ARCH-02 in reports/tour_qa_report.md for context.
 *
 * Fuses audio pauses, movement speed, questions, replays, skips, feedback,
 * and check-in responses into a single adaptive pacing model.
 */

import { useRef, useState, useCallback, useEffect, useMemo } from "react";
import {
  PacingAdaptationEngine,
  createPacingEngine,
  type EngagementSignalType,
  type PacingState,
  type PacingEngineConfig,
} from "@/lib/pacing-engine";
import type { Language } from "@/lib/i18n/languages";

// =============================================================================
// TYPES
// =============================================================================

export interface UsePacingAdaptationOptions {
  /** Tour language (for guide acknowledgment phrases) */
  language: Language;
  /** Called when the guide should speak an acknowledgment */
  onGuidePhrase?: (phrase: string) => void;
  /** Called when the pacing profile changes */
  onProfileChange?: (profile: PacingState["engagementProfile"]) => void;
  /** Whether the hook is active */
  enabled?: boolean;
  /** Override engine config */
  engineConfig?: Partial<PacingEngineConfig>;
}

export interface UsePacingAdaptationReturn {
  /** Current pacing state (TTS rate, content variant, depth, profile) */
  pacingState: PacingState;
  /** Fire an engagement signal */
  record: (type: EngagementSignalType, meta?: Record<string, unknown>) => void;
  /** Adapt a narration text block to the current pace */
  adaptContent: (text: string) => string;
  /** Whether to auto-include the deeper content layer */
  autoDeeper: boolean;
  /** Content length multiplier (0.5–1.4) */
  contentMultiplier: number;
  /** Current engagement profile */
  profile: PacingState["engagementProfile"];
  /** Reset pacing (new tour) */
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

export function usePacingAdaptation({
  language,
  onGuidePhrase,
  onProfileChange,
  enabled = true,
  engineConfig,
}: UsePacingAdaptationOptions): UsePacingAdaptationReturn {
  // Engine persists across renders; rebuilt when its config changes
  const engine = useMemo<PacingAdaptationEngine | null>(
    () => (enabled ? createPacingEngine({ language, ...engineConfig }) : null),
    [enabled, language, engineConfig],
  );

  // Store callbacks in refs to avoid effect dependency churn
  const onGuidePhraseRef = useRef(onGuidePhrase);
  const onProfileChangeRef = useRef(onProfileChange);
  useEffect(() => {
    onGuidePhraseRef.current = onGuidePhrase;
    onProfileChangeRef.current = onProfileChange;
  });

  const [pacingState, setPacingState] = useState<PacingState>(DEFAULT_STATE);

  // Ref to track the last profile for change detection
  const lastProfileRef = useRef<PacingState["engagementProfile"]>("normal");

  // Track last user-interaction timestamp for idle detection
  const [mountedAt] = useState(() => Date.now());
  const lastInteractionRef = useRef<number>(mountedAt);

  // ─── Core signal recording ───────────────────────────────────────────

  const record = useCallback((type: EngagementSignalType, meta?: Record<string, unknown>) => {
    if (!engine) return;

    lastInteractionRef.current = Date.now();
    const state = engine.record(type, meta);
    setPacingState(state);

    // Fire callbacks
    if (state.guidePhrase && onGuidePhraseRef.current) {
      onGuidePhraseRef.current(state.guidePhrase);
    }
    if (state.engagementProfile !== lastProfileRef.current) {
      lastProfileRef.current = state.engagementProfile;
      onProfileChangeRef.current?.(state.engagementProfile);
    }
  }, [engine]);

  // ─── Auto dwell ticks ────────────────────────────────────────────────

  useEffect(() => {
    if (!enabled) return;

    const interval = setInterval(() => {
      if (!engine) return;
      const timeSinceInteraction = Date.now() - lastInteractionRef.current;

      if (timeSinceInteraction >= IDLE_THRESHOLD) {
        // Long silence → idle tick
        const state = engine.record("idle-tick");
        setPacingState(state);
      } else if (timeSinceInteraction >= DWELL_TICK_INTERVAL) {
        // Still at the same stop → dwell tick
        const state = engine.record("stop-dwell");
        setPacingState(state);
      }
    }, DWELL_TICK_INTERVAL);

    return () => clearInterval(interval);
  }, [enabled, engine]);

  // ─── Content adaptation ──────────────────────────────────────────────

  const adaptContent = useCallback((text: string): string => {
    return engine?.adaptContent(text, language) ?? text;
  }, [engine, language]);

  const autoDeeper = engine?.shouldAutoIncludeDeeper() ?? false;
  const contentMultiplier = engine?.getContentMultiplier() ?? 1.0;
  const profile = pacingState.engagementProfile;

  // ─── Reset ───────────────────────────────────────────────────────────

  const reset = useCallback(() => {
    engine?.reset();
    setPacingState(DEFAULT_STATE);
    lastProfileRef.current = "normal";
    lastInteractionRef.current = Date.now();
  }, [engine]);

  // ─── Stable return ───────────────────────────────────────────────────

  return useMemo(() => ({
    pacingState,
    record,
    adaptContent,
    autoDeeper,
    contentMultiplier,
    profile,
    reset,
  }), [pacingState, record, adaptContent, autoDeeper, contentMultiplier, profile, reset]);
}

export default usePacingAdaptation;
