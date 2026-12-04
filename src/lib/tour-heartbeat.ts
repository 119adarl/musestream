/**
 * =============================================================================
 * TOUR HEARTBEAT — DEPRECATED DELEGATION WRAPPER
 * =============================================================================
 *
 * @deprecated — ALL logic delegates to the canonical PacingAdaptationEngine
 * in src/lib/pacing-engine.ts. This module is retained ONLY for backward
 * compatibility so that any code importing its types or classes still
 * compiles and routes through the single source of truth.
 *
 * DO NOT add new logic here. Use pacing-engine.ts directly.
 *
 * See ARCH-02 in reports/tour_qa_report.md for context.
 *
 * Migration guide:
 *   OLD: import { TourHeartbeat } from "@/lib/tour-heartbeat"
 *        const hb = new TourHeartbeat(totalStops, durationMs, cb);
 *   NEW: import { PacingAdaptationEngine } from "@/lib/pacing-engine"
 *        const engine = new PacingAdaptationEngine({ language });
 *        engine.initHeartbeat(totalStops, durationMs);
 */

import {
  PacingAdaptationEngine,
  createPacingEngine,
  type PacingState,
} from "./pacing-engine";
import type { CheckInResponseType, CheckInAdaptation } from "./tour-planner";

// =============================================================================
// TYPES (preserved for backward compatibility)
// =============================================================================

/** @deprecated Use EngagementSignalType from pacing-engine.ts */
export type HeartbeatType =
  | "progress"
  | "pace_slower"
  | "pace_faster"
  | "depth_deeper"
  | "depth_lighter"
  | "energy_check"
  | "encouragement"
  | "transition";

/** @deprecated Use PacingState from pacing-engine.ts */
export interface HeartbeatSignal {
  type: HeartbeatType;
  phrase: string;
  adjustments: {
    paceMultiplier?: number;
    depthLevel?: "surface" | "normal" | "deep";
  };
}

/** @deprecated Use PacingAdaptationEngine state tracking */
export interface TourState {
  currentStopIndex: number;
  totalStops: number;
  stopStartTime: number;
  stopDurations: number[];
  expectedDuration: number;
  questionsAsked: number;
  questionsThisStop: number;
  skippedStops: number;
  replaysThisStop: number;
  lastHeartbeatStop: number;
  lastHeartbeatType: HeartbeatType | null;
}

// =============================================================================
// STANDALONE FUNCTION (delegates to canonical engine)
// =============================================================================

/**
 * @deprecated Use PacingAdaptationEngine.evaluate() from pacing-engine.ts
 */
export function checkHeartbeat(_state: TourState): HeartbeatSignal | null {
  // This standalone function cannot delegate meaningfully because it lacks
  // a persistent engine instance. Return null (no heartbeat) — the canonical
  // engine handles heartbeats internally via onStopChange().
  return null;
}

// =============================================================================
// TOUR HEARTBEAT CLASS (delegates to PacingAdaptationEngine)
// =============================================================================

/**
 * @deprecated Use PacingAdaptationEngine from pacing-engine.ts
 *
 * This class wraps PacingAdaptationEngine and converts its outputs
 * back to the legacy HeartbeatSignal format for backward compatibility.
 */
export class TourHeartbeat {
  private engine: PacingAdaptationEngine;
  private onHeartbeat: (signal: HeartbeatSignal) => void;
  private lastPacingState: PacingState | null = null;
  private questionsThisStop: number = 0;
  private replaysThisStop: number = 0;
  private externalAdjustments: {
    paceMultiplier?: number;
    depthLevel?: "surface" | "normal" | "deep";
  } = {};

  constructor(
    totalStops: number,
    expectedStopDurationMs: number,
    onHeartbeat: (signal: HeartbeatSignal) => void
  ) {
    this.engine = createPacingEngine();
    this.engine.initHeartbeat(totalStops, expectedStopDurationMs);
    this.onHeartbeat = onHeartbeat;
  }

  /**
   * Call when moving to a new stop.
   * Delegates to PacingAdaptationEngine.onStopChange() and converts
   * the guide phrase to a HeartbeatSignal.
   */
  onStopChange(newStopIndex: number, wasSkipped: boolean = false): void {
    this.questionsThisStop = 0;
    this.replaysThisStop = 0;

    const state = this.engine.onStopChange(newStopIndex, wasSkipped);
    this.lastPacingState = state;
    this.emitIfPhrase(state);
  }

  /**
   * Call when user asks a question.
   * Delegates to PacingAdaptationEngine.onQuestion().
   */
  onQuestion(): void {
    this.questionsThisStop++;
    const state = this.engine.onQuestion();
    this.lastPacingState = state;
  }

  /**
   * Call when user replays current stop.
   */
  onReplay(): void {
    this.replaysThisStop++;
    const state = this.engine.onReplay();
    this.lastPacingState = state;
  }

  /**
   * Call when user skips to next without listening.
   */
  onSkip(): void {
    const state = this.engine.onSkip();
    this.lastPacingState = state;
    this.emitIfPhrase(state);
  }

  /**
   * Apply external adjustment overrides (e.g. from the feedback engine).
   * In the canonical system, feedback flows directly into the engine's signal
   * pipeline, so this is largely a no-op pass-through.
   */
  applyExternalAdjustments(ext: {
    paceMultiplier?: number;
    depthLevel?: "surface" | "normal" | "deep";
  }): void {
    this.externalAdjustments = { ...ext };
  }

  /**
   * Get current adjustments for next stop's content.
   * Reads from the canonical engine's state.
   */
  getAdjustments(): { paceMultiplier: number; depthLevel: "surface" | "normal" | "deep" } {
    const state = this.lastPacingState ?? this.engine.evaluate();

    let paceMultiplier = state.ttsRateMultiplier;
    let depthLevel = state.depthLevel;

    // Blend with external adjustments (backward compat)
    if (this.externalAdjustments.paceMultiplier != null) {
      paceMultiplier = (paceMultiplier + this.externalAdjustments.paceMultiplier) / 2;
    }
    if (this.externalAdjustments.depthLevel != null) {
      depthLevel = this.externalAdjustments.depthLevel;
    }

    return { paceMultiplier, depthLevel };
  }

  /**
   * Process a visitor's response to a reflective check-in.
   * Converts the response to canonical engine signals.
   */
  processCheckInResponse(
    response: CheckInResponseType,
    adaptations: Record<CheckInResponseType, CheckInAdaptation>,
  ): { guideAck: string } {
    const adaptation = adaptations[response];
    if (!adaptation) {
      return { guideAck: "" };
    }

    // Convert check-in response to canonical signal
    if (response === "more-context" || response === "surprise-me") {
      this.engine.record("checkin-more-context");
    } else if (response === "less-detail") {
      this.engine.record("checkin-less-detail");
    } else {
      this.engine.record("checkin-on-track");
    }

    return { guideAck: adaptation.guideAck };
  }

  /**
   * Get current state for debugging.
   * Synthesizes a TourState from the canonical engine's internal state.
   */
  getState(): TourState {
    const hbs = this.engine.getHeartbeatState();
    return {
      currentStopIndex: hbs.currentStopIndex,
      totalStops: hbs.totalStops,
      stopStartTime: Date.now(),
      stopDurations: [],
      expectedDuration: 300_000,
      questionsAsked: hbs.questionsAsked,
      questionsThisStop: this.questionsThisStop,
      skippedStops: hbs.skippedStops,
      replaysThisStop: this.replaysThisStop,
      lastHeartbeatStop: hbs.lastHeartbeatStop,
      lastHeartbeatType: null,
    };
  }

  // ── Internal ───────────────────────────────────────────────────────

  /** If the engine produced a guide phrase, emit it as a HeartbeatSignal */
  private emitIfPhrase(state: PacingState): void {
    if (state.guidePhrase) {
      const signal: HeartbeatSignal = {
        type: this.inferHeartbeatType(state),
        phrase: state.guidePhrase,
        adjustments: {
          paceMultiplier: state.ttsRateMultiplier,
          depthLevel: state.depthLevel,
        },
      };
      this.onHeartbeat(signal);
    }
  }

  /** Infer a legacy HeartbeatType from the canonical PacingState */
  private inferHeartbeatType(state: PacingState): HeartbeatType {
    switch (state.engagementProfile) {
      case "contemplative": return "pace_slower";
      case "hurried": return "pace_faster";
      case "curious": return "depth_deeper";
      default: return "progress";
    }
  }
}

// =============================================================================
// TYPES RE-EXPORTED FOR CHECK-IN INTEGRATION
// =============================================================================

export type { ReflectiveCheckIn } from "./tour-planner";
export type { CheckInResponseType, CheckInAdaptation };

// =============================================================================
// REACT HOOK FACTORY
// =============================================================================

/** @deprecated Use usePacing from src/hooks/use-pacing.ts */
export function createHeartbeatHook() {
  return {
    TourHeartbeat,
    checkHeartbeat,
  };
}
