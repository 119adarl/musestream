"use client";

/**
 * =============================================================================
 * USE HEARTBEAT HOOK - Tour heartbeat integration
 * =============================================================================
 *
 * @deprecated — LEGACY HOOK (superseded by use-pacing.ts)
 *
 * This hook is retained for backward compatibility but is NOT used
 * in the live tour flow. Use usePacing() from src/hooks/use-pacing.ts
 * instead, which wraps the canonical PacingAdaptationEngine and includes
 * heartbeat milestone logic internally.
 *
 * See ARCH-02 in reports/tour_qa_report.md for context.
 *
 * Provides periodic guide check-ins and adaptive adjustments.
 * No explicit controls - just a guide who's paying attention.
 */

import { useRef, useCallback, useEffect, useMemo } from "react";
import { TourHeartbeat, type HeartbeatSignal } from "@/lib/tour-heartbeat";
import type { CheckInResponseType, CheckInAdaptation } from "@/lib/tour-planner";

export interface UseHeartbeatOptions {
  /** Total stops in the tour */
  totalStops: number;
  /** Expected duration per stop in minutes */
  expectedStopDurationMin?: number;
  /** Callback when heartbeat triggers (speak this) */
  onHeartbeat: (phrase: string) => void;
  /** Optional: callback for adjustments */
  onAdjustment?: (adjustments: HeartbeatSignal["adjustments"]) => void;
  /** Whether heartbeat is enabled */
  enabled?: boolean;
}

export interface UseHeartbeatReturn {
  /** Call when stop changes */
  onStopChange: (newStopIndex: number, wasSkipped?: boolean) => void;
  /** Call when user asks a question */
  onQuestion: () => void;
  /** Call when user replays */
  onReplay: () => void;
  /** Call when user skips */
  onSkip: () => void;
  /** Get current adjustments for content generation */
  getAdjustments: () => { paceMultiplier: number; depthLevel: "surface" | "normal" | "deep" };
  /** Apply external adjustments (e.g. from the post-stop feedback engine) */
  applyExternalAdjustments: (ext: { paceMultiplier?: number; depthLevel?: "surface" | "normal" | "deep" }) => void;
  /**
   * Process a visitor's response to a reflective check-in.
   * Applies adaptive adjustments and returns the guide's spoken acknowledgment.
   */
  processCheckInResponse: (
    response: CheckInResponseType,
    adaptations: Record<CheckInResponseType, CheckInAdaptation>,
  ) => { guideAck: string };
}

export function useHeartbeat({
  totalStops,
  expectedStopDurationMin = 5,
  onHeartbeat,
  onAdjustment,
  enabled = true,
}: UseHeartbeatOptions): UseHeartbeatReturn {
  // Store heartbeat instance in ref (persists across renders)
  const heartbeatRef = useRef<TourHeartbeat | null>(null);

  // Store callbacks in refs so the effect doesn't re-fire when the
  // caller passes a new arrow-function identity on every render.
  const onHeartbeatRef = useRef(onHeartbeat);
  const onAdjustmentRef = useRef(onAdjustment);
  useEffect(() => {
    onHeartbeatRef.current = onHeartbeat;
    onAdjustmentRef.current = onAdjustment;
  });
  
  // Initialize heartbeat on mount or when *config values* change.
  // Callbacks are read via refs — they MUST NOT be in the dep array
  // because inline arrow functions change identity every render.
  useEffect(() => {
    if (!enabled || totalStops <= 0) {
      heartbeatRef.current = null;
      return;
    }
    
    heartbeatRef.current = new TourHeartbeat(
      totalStops,
      expectedStopDurationMin * 60 * 1000, // Convert to ms
      (signal: HeartbeatSignal) => {
        // Speak the heartbeat phrase
        onHeartbeatRef.current(signal.phrase);
        
        // Notify about adjustments if callback provided
        if (onAdjustmentRef.current && Object.keys(signal.adjustments).length > 0) {
          onAdjustmentRef.current(signal.adjustments);
        }
        
        console.log("[Heartbeat]", signal.type, "-", signal.phrase);
      }
    );
  }, [totalStops, expectedStopDurationMin, enabled]);
  
  const handleStopChange = useCallback((newStopIndex: number, wasSkipped = false) => {
    heartbeatRef.current?.onStopChange(newStopIndex, wasSkipped);
  }, []);
  
  const handleQuestion = useCallback(() => {
    heartbeatRef.current?.onQuestion();
  }, []);
  
  const handleReplay = useCallback(() => {
    heartbeatRef.current?.onReplay();
  }, []);
  
  const handleSkip = useCallback(() => {
    heartbeatRef.current?.onSkip();
  }, []);
  
  const getAdjustments = useCallback(() => {
    return heartbeatRef.current?.getAdjustments() ?? {
      paceMultiplier: 1.0,
      depthLevel: "normal" as const,
    };
  }, []);

  const applyExternalAdjustments = useCallback((ext: {
    paceMultiplier?: number;
    depthLevel?: "surface" | "normal" | "deep";
  }) => {
    heartbeatRef.current?.applyExternalAdjustments(ext);
  }, []);

  const processCheckInResponse = useCallback((
    response: CheckInResponseType,
    adaptations: Record<CheckInResponseType, CheckInAdaptation>,
  ): { guideAck: string } => {
    return heartbeatRef.current?.processCheckInResponse(response, adaptations)
      ?? { guideAck: "" };
  }, []);
  
  // Return a stable object reference so consumers that include
  // `heartbeat` in their useEffect dependency arrays don't re-fire
  // on every render.
  return useMemo(() => ({
    onStopChange: handleStopChange,
    onQuestion: handleQuestion,
    onReplay: handleReplay,
    onSkip: handleSkip,
    getAdjustments,
    applyExternalAdjustments,
    processCheckInResponse,
  }), [handleStopChange, handleQuestion, handleReplay, handleSkip, getAdjustments, applyExternalAdjustments, processCheckInResponse]);
}

export default useHeartbeat;
