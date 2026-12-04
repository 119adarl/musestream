/**
 * useEmotionalState Hook
 * Tracks user behavior and detects emotional state
 * Generates appropriate responses
 */

import { useState, useCallback, useRef, useEffect, useMemo } from "react";
import type { Language } from "@/lib/i18n/languages";
import {
  detectEmotionalState,
  generateEmotionalResponse,
  getCheckInPhrase,
  shouldCheckIn,
  generateContextualCheckIn,
  generateEmotionalTransition,
  respondToMoodShift,
  type EmotionalState,
  type EmotionalSignals,
  type EmotionalResponse,
} from "@/lib/emotional-intelligence";

export interface UseEmotionalStateOptions {
  language: Language;
  totalStops: number;
  onStateChange?: (state: EmotionalState, response: EmotionalResponse) => void;
  onCheckIn?: (phrase: string) => void;
}

export interface UseEmotionalStateReturn {
  /** Current emotional state */
  currentState: EmotionalState;
  /** Previous emotional state */
  previousState: EmotionalState;
  /** Current signals */
  signals: EmotionalSignals;
  /** Record a stop visit */
  recordStopVisit: (stopIndex: number, durationMs: number, expectedDurationMs: number) => void;
  /** Record a question asked */
  recordQuestion: () => void;
  /** Record a skip */
  recordSkip: () => void;
  /** Record a pause taken */
  recordPause: () => void;
  /** Record a favorite added */
  recordFavorite: () => void;
  /** Record deep content requested */
  recordDeepContent: () => void;
  /** Get emotional response for current state */
  getResponse: () => EmotionalResponse;
  /** Check if we should do a check-in */
  shouldDoCheckIn: (stopIndex: number) => boolean;
  /** Get a check-in phrase */
  getCheckIn: (stopIndex: number) => string;
  /** Get emotional transition */
  getTransition: (isToHighlight?: boolean) => string;
  /** Get mood shift response (if any) */
  getMoodShiftResponse: () => string | null;
  /** Reset state */
  reset: () => void;
}

const INITIAL_SIGNALS: EmotionalSignals = {
  stopTimeRatios: [],
  questionsAsked: 0,
  stopsSkipped: 0,
  pausesTaken: 0,
  favoritesAdded: 0,
  deepContentRequested: 0,
  timeSinceLastInteraction: 0,
};

export function useEmotionalState({
  language,
  totalStops,
  onStateChange,
  onCheckIn,
}: UseEmotionalStateOptions): UseEmotionalStateReturn {
  const [currentState, setCurrentState] = useState<EmotionalState>("neutral");
  const [previousState, setPreviousState] = useState<EmotionalState>("neutral");
  const [signals, setSignals] = useState<EmotionalSignals>(INITIAL_SIGNALS);
  const [lastCheckInStop, setLastCheckInStop] = useState<number>(-5);
  
  const [mountedAt] = useState(() => Date.now());
  const lastInteractionRef = useRef<number>(mountedAt);
  
  // Update time since last interaction
  useEffect(() => {
    const interval = setInterval(() => {
      const timeSince = Date.now() - lastInteractionRef.current;
      setSignals((prev) => ({ ...prev, timeSinceLastInteraction: timeSince }));
    }, 5000);
    
    return () => clearInterval(interval);
  }, []);
  
  // Detect state changes
  // The state itself is adjusted during render; the callback is a side
  // effect and fires from an effect, once per change.
  const detectedState = useMemo(() => detectEmotionalState(signals), [signals]);
  if (detectedState !== currentState) {
    setPreviousState(currentState);
    setCurrentState(detectedState);
  }

  const notifiedStateRef = useRef<EmotionalState>("neutral");
  useEffect(() => {
    if (currentState === notifiedStateRef.current) return;
    notifiedStateRef.current = currentState;
    if (onStateChange) {
      const response = generateEmotionalResponse(currentState, language);
      onStateChange(currentState, response);
    }
  }, [currentState, language, onStateChange]);
  
  // Record a stop visit
  const recordStopVisit = useCallback((
    stopIndex: number,
    durationMs: number,
    expectedDurationMs: number
  ) => {
    lastInteractionRef.current = Date.now();
    const ratio = durationMs / Math.max(expectedDurationMs, 1000);
    
    setSignals((prev) => ({
      ...prev,
      stopTimeRatios: [...prev.stopTimeRatios.slice(-4), ratio],
      timeSinceLastInteraction: 0,
    }));
  }, []);
  
  // Record a question
  const recordQuestion = useCallback(() => {
    lastInteractionRef.current = Date.now();
    setSignals((prev) => ({
      ...prev,
      questionsAsked: prev.questionsAsked + 1,
      timeSinceLastInteraction: 0,
    }));
  }, []);
  
  // Record a skip
  const recordSkip = useCallback(() => {
    lastInteractionRef.current = Date.now();
    setSignals((prev) => ({
      ...prev,
      stopsSkipped: prev.stopsSkipped + 1,
      stopTimeRatios: [...prev.stopTimeRatios.slice(-4), 0.2], // Very short
      timeSinceLastInteraction: 0,
    }));
  }, []);
  
  // Record a pause
  const recordPause = useCallback(() => {
    lastInteractionRef.current = Date.now();
    setSignals((prev) => ({
      ...prev,
      pausesTaken: prev.pausesTaken + 1,
      timeSinceLastInteraction: 0,
    }));
  }, []);
  
  // Record a favorite
  const recordFavorite = useCallback(() => {
    lastInteractionRef.current = Date.now();
    setSignals((prev) => ({
      ...prev,
      favoritesAdded: prev.favoritesAdded + 1,
      timeSinceLastInteraction: 0,
    }));
  }, []);
  
  // Record deep content request
  const recordDeepContent = useCallback(() => {
    lastInteractionRef.current = Date.now();
    setSignals((prev) => ({
      ...prev,
      deepContentRequested: prev.deepContentRequested + 1,
      timeSinceLastInteraction: 0,
    }));
  }, []);
  
  // Get emotional response
  const getResponse = useCallback(() => {
    return generateEmotionalResponse(currentState, language);
  }, [currentState, language]);
  
  // Check if we should do a check-in
  const shouldDoCheckInFn = useCallback((stopIndex: number): boolean => {
    return shouldCheckIn(stopIndex, totalStops, lastCheckInStop);
  }, [totalStops, lastCheckInStop]);
  
  // Get a check-in phrase
  const getCheckIn = useCallback((stopIndex: number): string => {
    setLastCheckInStop(stopIndex);
    const phrase = generateContextualCheckIn(currentState, stopIndex, totalStops, language);
    
    if (onCheckIn) {
      onCheckIn(phrase);
    }
    
    return phrase;
  }, [currentState, totalStops, language, onCheckIn]);
  
  // Get emotional transition
  const getTransition = useCallback((isToHighlight: boolean = false): string => {
    return generateEmotionalTransition(currentState, language, isToHighlight);
  }, [currentState, language]);
  
  // Get mood shift response
  const getMoodShiftResponse = useCallback((): string | null => {
    return respondToMoodShift(previousState, currentState, language);
  }, [previousState, currentState, language]);
  
  // Reset
  const reset = useCallback(() => {
    setCurrentState("neutral");
    setPreviousState("neutral");
    setSignals(INITIAL_SIGNALS);
    setLastCheckInStop(-5);
    lastInteractionRef.current = Date.now();
  }, []);
  
  return {
    currentState,
    previousState,
    signals,
    recordStopVisit,
    recordQuestion,
    recordSkip,
    recordPause,
    recordFavorite,
    recordDeepContent,
    getResponse,
    shouldDoCheckIn: shouldDoCheckInFn,
    getCheckIn,
    getTransition,
    getMoodShiftResponse,
    reset,
  };
}
