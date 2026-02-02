"use client";

/**
 * =============================================================================
 * USE HEARTBEAT HOOK - Tour heartbeat integration
 * =============================================================================
 * 
 * Provides periodic guide check-ins and adaptive adjustments.
 * No explicit controls - just a guide who's paying attention.
 */

import { useRef, useCallback, useEffect } from "react";
import { TourHeartbeat, type HeartbeatSignal } from "@/lib/tour-heartbeat";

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
  
  // Initialize heartbeat on mount or when config changes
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
        onHeartbeat(signal.phrase);
        
        // Notify about adjustments if callback provided
        if (onAdjustment && Object.keys(signal.adjustments).length > 0) {
          onAdjustment(signal.adjustments);
        }
        
        console.log("[Heartbeat]", signal.type, "-", signal.phrase);
      }
    );
  }, [totalStops, expectedStopDurationMin, enabled, onHeartbeat, onAdjustment]);
  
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
  
  return {
    onStopChange: handleStopChange,
    onQuestion: handleQuestion,
    onReplay: handleReplay,
    onSkip: handleSkip,
    getAdjustments,
  };
}

export default useHeartbeat;
