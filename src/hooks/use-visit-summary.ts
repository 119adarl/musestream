/**
 * useVisitSummary Hook
 * Tracks visit data and generates summary at end of tour
 */

import { useState, useCallback, useRef, useEffect } from "react";
import type { Language } from "@/lib/i18n/languages";
import type { VisitPlan, VisitPlanStop } from "@/types/tour";
import {
  generateVisitSummary,
  saveVisitToHistory,
  getVisitHistory,
  type VisitSummaryData,
} from "@/lib/visit-summary";

export interface UseVisitSummaryOptions {
  visitPlan: VisitPlan | null;
  language?: Language;
  topInterests?: string[];
}

export interface UseVisitSummaryReturn {
  /** Generated summary (null until finalized) */
  summary: VisitSummaryData | null;
  /** Track time spent at a stop */
  trackStopTime: (stopId: string, seconds: number) => void;
  /** Track question asked at a stop */
  trackQuestion: (stopId: string) => void;
  /** Mark a stop as favorited */
  markFavorite: (stopId: string) => void;
  /** Unmark a stop as favorite */
  unmarkFavorite: (stopId: string) => void;
  /** Finalize and generate summary */
  finalize: (stopsVisited: number, totalDurationMin: number) => VisitSummaryData;
  /** Get past visits */
  getHistory: () => VisitSummaryData[];
  /** Whether the summary has been generated */
  isFinalized: boolean;
}

export function useVisitSummary({
  visitPlan,
  language = "en",
  topInterests = [],
}: UseVisitSummaryOptions): UseVisitSummaryReturn {
  const [summary, setSummary] = useState<VisitSummaryData | null>(null);
  const [isFinalized, setIsFinalized] = useState(false);
  
  // Tracking refs (don't trigger re-renders)
  const timeSpentPerStop = useRef<Record<string, number>>({});
  const questionsPerStop = useRef<Record<string, number>>({});
  const favorites = useRef<Set<string>>(new Set());
  
  // Reset when visit plan changes: state is adjusted during render,
  // the tracking refs in an effect.
  const visitPlanId = visitPlan?.id;
  const [lastVisitPlanId, setLastVisitPlanId] = useState(visitPlanId);
  if (visitPlanId !== lastVisitPlanId) {
    setLastVisitPlanId(visitPlanId);
    if (visitPlanId) {
      setSummary(null);
      setIsFinalized(false);
    }
  }
  useEffect(() => {
    if (visitPlanId) {
      timeSpentPerStop.current = {};
      questionsPerStop.current = {};
      favorites.current = new Set();
    }
  }, [visitPlanId]);
  
  // Track time at stop
  const trackStopTime = useCallback((stopId: string, seconds: number) => {
    timeSpentPerStop.current[stopId] = (timeSpentPerStop.current[stopId] || 0) + seconds;
  }, []);
  
  // Track question
  const trackQuestion = useCallback((stopId: string) => {
    questionsPerStop.current[stopId] = (questionsPerStop.current[stopId] || 0) + 1;
  }, []);
  
  // Mark favorite
  const markFavorite = useCallback((stopId: string) => {
    favorites.current.add(stopId);
  }, []);
  
  // Unmark favorite
  const unmarkFavorite = useCallback((stopId: string) => {
    favorites.current.delete(stopId);
  }, []);
  
  // Finalize summary
  const finalize = useCallback((stopsVisited: number, totalDurationMin: number): VisitSummaryData => {
    if (!visitPlan) {
      throw new Error("No visit plan to summarize");
    }
    
    const generatedSummary = generateVisitSummary(
      visitPlan,
      stopsVisited,
      timeSpentPerStop.current,
      questionsPerStop.current,
      favorites.current,
      topInterests,
      totalDurationMin,
      language
    );
    
    // Save to history
    saveVisitToHistory(generatedSummary);
    
    setSummary(generatedSummary);
    setIsFinalized(true);
    
    return generatedSummary;
  }, [visitPlan, topInterests, language]);
  
  // Get history
  const getHistory = useCallback((): VisitSummaryData[] => {
    return getVisitHistory();
  }, []);
  
  return {
    summary,
    trackStopTime,
    trackQuestion,
    markFavorite,
    unmarkFavorite,
    finalize,
    getHistory,
    isFinalized,
  };
}
