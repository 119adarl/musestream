/**
 * @deprecated — LEGACY HOOK (superseded by use-pacing.ts)
 *
 * This hook is retained for backward compatibility but is NOT used
 * in the live tour flow. Use usePacing() from src/hooks/use-pacing.ts
 * instead, which wraps the canonical PacingAdaptationEngine.
 *
 * See ARCH-02 in reports/tour_qa_report.md for context.
 *
 * useAdaptivePacing Hook
 * Tracks visitor behavior and adjusts tour pacing in real-time
 */

import { useState, useCallback, useRef, useEffect } from "react";
import type { Language } from "@/lib/i18n/languages";
import {
  createInitialBehaviorState,
  recordStopVisit,
  recordQuestion,
  getAdaptationAcknowledgment,
  markModeAcknowledged,
  adjustContentForPacing,
  getContentLengthMultiplier,
  getQuickTransition,
  getCheckIn,
  shouldCheckIn,
  getBehaviorSummary,
  type BehaviorState,
  type PacingMode,
  type BehaviorSignal,
} from "@/lib/adaptive-pacing";

export interface UseAdaptivePacingOptions {
  language: Language;
  onPacingChange?: (mode: PacingMode) => void;
  onAcknowledgment?: (text: string) => void;
}

export interface UseAdaptivePacingReturn {
  /** Current behavior state */
  state: BehaviorState;
  /** Current pacing mode */
  pacingMode: PacingMode;
  /** Record that visitor moved to next stop */
  recordStop: (allocatedTimeSeconds: number, askedQuestion?: boolean) => void;
  /** Record that visitor asked a question */
  recordQuestionAsked: () => void;
  /** Get acknowledgment if pacing changed (null if already acknowledged) */
  getAcknowledgment: () => string | null;
  /** Adjust content based on current pacing */
  adjustContent: (content: string) => string;
  /** Get content length multiplier */
  getLengthMultiplier: () => number;
  /** Get quick transition for condensed mode */
  getQuickTransitionPhrase: () => string;
  /** Should we check in with visitor? */
  shouldDoCheckIn: () => boolean;
  /** Get check-in phrase */
  getCheckInPhrase: () => string;
  /** Get behavior summary for debugging */
  getSummary: () => string;
  /** Last detected signal */
  lastSignal: BehaviorSignal;
  /** Reset state for new tour */
  reset: () => void;
}

export function useAdaptivePacing({
  language,
  onPacingChange,
  onAcknowledgment,
}: UseAdaptivePacingOptions): UseAdaptivePacingReturn {
  const [state, setState] = useState<BehaviorState>(createInitialBehaviorState);
  const [mountedAt] = useState(() => Date.now());
  const stopStartTime = useRef<number>(mountedAt);
  
  // Track when pacing mode changes
  useEffect(() => {
    if (onPacingChange && state.pacingMode !== "normal") {
      onPacingChange(state.pacingMode);
    }
  }, [state.pacingMode, onPacingChange]);
  
  // Record stop completion
  const recordStop = useCallback((
    allocatedTimeSeconds: number,
    askedQuestion: boolean = false
  ) => {
    const actualTimeSeconds = (Date.now() - stopStartTime.current) / 1000;
    
    setState((prev) => {
      const newState = recordStopVisit(prev, actualTimeSeconds, allocatedTimeSeconds, askedQuestion);
      
      // Check for acknowledgment
      if (!newState.modeAcknowledged) {
        const ack = getAdaptationAcknowledgment(newState, language);
        if (ack && onAcknowledgment) {
          onAcknowledgment(ack);
          return markModeAcknowledged(newState);
        }
      }
      
      return newState;
    });
    
    // Reset timer for next stop
    stopStartTime.current = Date.now();
  }, [language, onAcknowledgment]);
  
  // Record question
  const recordQuestionAsked = useCallback(() => {
    setState((prev) => {
      const newState = recordQuestion(prev);
      
      if (!newState.modeAcknowledged) {
        const ack = getAdaptationAcknowledgment(newState, language);
        if (ack && onAcknowledgment) {
          onAcknowledgment(ack);
          return markModeAcknowledged(newState);
        }
      }
      
      return newState;
    });
  }, [language, onAcknowledgment]);
  
  // Get acknowledgment manually
  const getAcknowledgment = useCallback((): string | null => {
    const ack = getAdaptationAcknowledgment(state, language);
    if (ack) {
      setState((prev) => markModeAcknowledged(prev));
    }
    return ack;
  }, [state, language]);
  
  // Adjust content
  const adjustContent = useCallback((content: string): string => {
    return adjustContentForPacing(content, state.pacingMode, language);
  }, [state.pacingMode, language]);
  
  // Get length multiplier
  const getLengthMultiplier = useCallback((): number => {
    return getContentLengthMultiplier(state.pacingMode);
  }, [state.pacingMode]);
  
  // Get quick transition
  const getQuickTransitionPhrase = useCallback((): string => {
    return getQuickTransition(language);
  }, [language]);
  
  // Should check in?
  const shouldDoCheckIn = useCallback((): boolean => {
    return shouldCheckIn(state.stopsVisited);
  }, [state.stopsVisited]);
  
  // Get check-in phrase
  const getCheckInPhrase = useCallback((): string => {
    return getCheckIn(language);
  }, [language]);
  
  // Get summary
  const getSummary = useCallback((): string => {
    return getBehaviorSummary(state);
  }, [state]);
  
  // Reset
  const reset = useCallback(() => {
    setState(createInitialBehaviorState());
    stopStartTime.current = Date.now();
  }, []);
  
  return {
    state,
    pacingMode: state.pacingMode,
    recordStop,
    recordQuestionAsked,
    getAcknowledgment,
    adjustContent,
    getLengthMultiplier,
    getQuickTransitionPhrase,
    shouldDoCheckIn,
    getCheckInPhrase,
    getSummary,
    lastSignal: state.lastSignal,
    reset,
  };
}
