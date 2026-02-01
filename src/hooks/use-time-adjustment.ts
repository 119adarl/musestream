/**
 * useTimeAdjustment Hook
 * Manages dynamic time adjustment during the tour
 * Allows users to adjust remaining tour time naturally
 */

import { useState, useCallback, useRef, useMemo } from "react";
import type { Language } from "@/lib/i18n/languages";
import {
  calculateTimeAdjustment,
  describeAdjustment,
  getAdjustmentConfirmation,
  getTimeCheckPrompt,
  getTimeOptions,
  shouldOfferTimeCheck,
  getTimeRemainingMessage,
  getTimeWarning,
  type TimeAdjustmentType,
  type TimeAdjustment,
  type StopPriority,
} from "@/lib/time-adjustment";

export interface UseTimeAdjustmentOptions {
  language: Language;
  totalStops: number;
  /** Callback when adjustment is made */
  onAdjustment?: (adjustment: TimeAdjustment) => void;
}

export interface UseTimeAdjustmentReturn {
  /** Current adjusted stops to visit */
  adjustedStops: StopPriority[];
  /** Original remaining stops */
  originalRemaining: StopPriority[];
  /** Whether an adjustment has been made */
  hasAdjusted: boolean;
  /** Most recent adjustment */
  lastAdjustment: TimeAdjustment | null;
  /** Whether we should show a time check */
  shouldShowTimeCheck: boolean;
  /** Set remaining stops (call when tour updates) */
  setRemainingStops: (stops: StopPriority[], extraStops?: StopPriority[]) => void;
  /** Make a time adjustment */
  adjustTime: (type: TimeAdjustmentType, targetMinutes?: number) => TimeAdjustment;
  /** Get the time check prompt */
  getTimeCheckPrompt: () => string;
  /** Get time options */
  getTimeOptions: () => { wrapUp: string; keepGoing: string; moreTime: string };
  /** Get description of last adjustment */
  getAdjustmentDescription: () => string;
  /** Get confirmation message */
  getConfirmation: () => string;
  /** Get time remaining message */
  getTimeRemaining: () => string;
  /** Get time warning message */
  getTimeWarning: () => string;
  /** Check for time check (call on stop change) */
  checkForTimePrompt: (currentStopIndex: number, minutesElapsed: number) => boolean;
  /** Dismiss time check */
  dismissTimeCheck: () => void;
  /** Reset for new tour */
  reset: () => void;
}

export function useTimeAdjustment({
  language,
  totalStops,
  onAdjustment,
}: UseTimeAdjustmentOptions): UseTimeAdjustmentReturn {
  // Remaining stops in original order
  const [originalRemaining, setOriginalRemaining] = useState<StopPriority[]>([]);
  
  // Adjusted stops to visit
  const [adjustedStops, setAdjustedStops] = useState<StopPriority[]>([]);
  
  // Extra stops available if extending
  const [extraStops, setExtraStops] = useState<StopPriority[]>([]);
  
  // Last adjustment made
  const [lastAdjustment, setLastAdjustment] = useState<TimeAdjustment | null>(null);
  
  // Whether we should show time check
  const [shouldShowTimeCheck, setShouldShowTimeCheck] = useState(false);
  
  // Last time check stop index
  const lastTimeCheckIndexRef = useRef<number>(-10);
  
  // Whether an adjustment has been made
  const hasAdjusted = useMemo(() => lastAdjustment !== null, [lastAdjustment]);
  
  // Set remaining stops
  const setRemaining = useCallback((stops: StopPriority[], extra: StopPriority[] = []) => {
    setOriginalRemaining(stops);
    setAdjustedStops(stops);
    setExtraStops(extra);
  }, []);
  
  // Make a time adjustment
  const adjustTime = useCallback((
    type: TimeAdjustmentType,
    targetMinutes: number = 10
  ): TimeAdjustment => {
    const adjustment = calculateTimeAdjustment(
      type,
      originalRemaining,
      extraStops,
      targetMinutes,
      language
    );
    
    // Apply adjustment
    if (type === "extend") {
      // Add extra stops
      const extraToAdd = extraStops
        .filter(s => adjustment.stopsToAdd.includes(s.title))
        .slice(0, 3);
      setAdjustedStops([...originalRemaining, ...extraToAdd]);
    } else if (type === "reduce" || type === "wrap-up") {
      // Remove skipped stops
      const remaining = originalRemaining.filter(
        s => !adjustment.stopsToSkip.includes(s.title)
      );
      setAdjustedStops(remaining);
    }
    // keep-going keeps adjustedStops as is
    
    setLastAdjustment(adjustment);
    setShouldShowTimeCheck(false);
    lastTimeCheckIndexRef.current = adjustment.originalStopsRemaining;
    
    if (onAdjustment) {
      onAdjustment(adjustment);
    }
    
    return adjustment;
  }, [originalRemaining, extraStops, language, onAdjustment]);
  
  // Get time check prompt
  const getTimeCheckPromptFn = useCallback(() => {
    return getTimeCheckPrompt(language);
  }, [language]);
  
  // Get time options
  const getTimeOptionsFn = useCallback(() => {
    return getTimeOptions(language);
  }, [language]);
  
  // Get adjustment description
  const getDescription = useCallback(() => {
    if (!lastAdjustment) return "";
    return describeAdjustment(lastAdjustment, language);
  }, [lastAdjustment, language]);
  
  // Get confirmation
  const getConfirmationFn = useCallback(() => {
    if (!lastAdjustment) return "";
    return getAdjustmentConfirmation(lastAdjustment, language);
  }, [lastAdjustment, language]);
  
  // Get time remaining
  const getTimeRemainingFn = useCallback(() => {
    const estimatedMinutes = adjustedStops.reduce((sum, s) => sum + s.estimatedMinutes, 0);
    return getTimeRemainingMessage(adjustedStops.length, estimatedMinutes, language);
  }, [adjustedStops, language]);
  
  // Get time warning
  const getTimeWarningFn = useCallback(() => {
    const estimatedMinutes = adjustedStops.reduce((sum, s) => sum + s.estimatedMinutes, 0);
    return getTimeWarning(estimatedMinutes, language);
  }, [adjustedStops, language]);
  
  // Check for time prompt
  const checkForPrompt = useCallback((
    currentStopIndex: number,
    minutesElapsed: number
  ): boolean => {
    const should = shouldOfferTimeCheck(
      currentStopIndex,
      totalStops,
      minutesElapsed,
      lastTimeCheckIndexRef.current
    );
    
    if (should) {
      setShouldShowTimeCheck(true);
      lastTimeCheckIndexRef.current = currentStopIndex;
    }
    
    return should;
  }, [totalStops]);
  
  // Dismiss time check
  const dismissTimeCheck = useCallback(() => {
    setShouldShowTimeCheck(false);
  }, []);
  
  // Reset
  const reset = useCallback(() => {
    setOriginalRemaining([]);
    setAdjustedStops([]);
    setExtraStops([]);
    setLastAdjustment(null);
    setShouldShowTimeCheck(false);
    lastTimeCheckIndexRef.current = -10;
  }, []);
  
  return {
    adjustedStops,
    originalRemaining,
    hasAdjusted,
    lastAdjustment,
    shouldShowTimeCheck,
    setRemainingStops: setRemaining,
    adjustTime,
    getTimeCheckPrompt: getTimeCheckPromptFn,
    getTimeOptions: getTimeOptionsFn,
    getAdjustmentDescription: getDescription,
    getConfirmation: getConfirmationFn,
    getTimeRemaining: getTimeRemainingFn,
    getTimeWarning: getTimeWarningFn,
    checkForTimePrompt: checkForPrompt,
    dismissTimeCheck,
    reset,
  };
}
