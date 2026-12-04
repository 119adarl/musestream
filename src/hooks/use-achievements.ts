/**
 * useAchievements Hook
 * Tracks tour stats and checks for earned achievements
 * Reveals them only at natural moments - never interrupts
 */

import { useState, useCallback, useRef, useEffect, useMemo } from "react";
import type { Language } from "@/lib/i18n/languages";
import {
  checkAchievements,
  getEndOfTourAchievements,
  generateAchievementMessage,
  generateSubtleAcknowledgment,
  type TourStats,
  type EarnedAchievement,
  type Achievement,
} from "@/lib/subtle-achievements";

const STORAGE_KEY = "museum-guide-achievements";
const STATS_KEY = "museum-guide-tour-stats";

export interface UseAchievementsOptions {
  language: Language;
  totalStops: number;
  museumId?: string;
  isFirstVisit?: boolean;
  isFirstEverTour?: boolean;
}

export interface UseAchievementsReturn {
  /** Current tour stats */
  stats: TourStats;
  /** Achievements earned this tour */
  earnedThisTour: EarnedAchievement[];
  /** All previously earned achievement IDs */
  previouslyEarned: string[];
  /** Record a stop visit */
  recordStopVisit: (stopId: string, durationMs: number, expectedDurationMs: number) => void;
  /** Record a question asked */
  recordQuestion: () => void;
  /** Record a skip */
  recordSkip: () => void;
  /** Record a favorite added */
  recordFavorite: () => void;
  /** Record deep content requested */
  recordDeepDive: () => void;
  /** Record a pause taken */
  recordPause: () => void;
  /** Record a gallery visited */
  recordGalleryVisit: (galleryName: string) => void;
  /** Record a theme completed */
  recordThemeCompleted: (themeName: string) => void;
  /** Record narrative arc completed */
  recordNarrativeComplete: () => void;
  /** Record hidden gem discovered */
  recordHiddenGem: () => void;
  /** Record revisiting a stop */
  recordRevisit: () => void;
  /** Get achievements to show at end of tour (max 3, prioritized) */
  getEndOfTourAchievements: () => EarnedAchievement[];
  /** Get warm message for achievements */
  getAchievementMessage: () => string;
  /** Get subtle acknowledgment for a specific achievement */
  getSubtleAcknowledgment: (achievement: Achievement) => string;
  /** Check if any new achievements were earned */
  hasNewAchievements: boolean;
  /** Finalize tour and persist achievements */
  finalizeTour: () => void;
  /** Reset for new tour */
  reset: () => void;
}

const createInitialStats = (options: UseAchievementsOptions): TourStats => ({
  stopsVisited: 0,
  totalStops: options.totalStops,
  questionsAsked: 0,
  favoritesAdded: 0,
  stopsLingered: 0,
  stopsSkipped: 0,
  deepDivesRequested: 0,
  pausesTaken: 0,
  themesCompleted: [],
  narrativeArcCompleted: false,
  totalTimeMinutes: 0,
  galleriesVisited: [],
  isFirstVisit: options.isFirstVisit ?? false,
  isFirstEverTour: options.isFirstEverTour ?? false,
  hiddenGemsFound: 0,
  longestStreak: 0,
  revisitedStops: 0,
});

export function useAchievements(options: UseAchievementsOptions): UseAchievementsReturn {
  const { language, totalStops } = options;
  
  // Load previously earned achievements from storage
  const [previouslyEarned, setPreviouslyEarned] = useState<string[]>(() => {
    if (typeof window === "undefined") return [];
    try {
      const stored = localStorage.getItem(STORAGE_KEY);
      return stored ? JSON.parse(stored) : [];
    } catch {
      return [];
    }
  });
  
  // Current tour stats
  const [stats, setStats] = useState<TourStats>(() => createInitialStats(options));
  
  // Achievements earned this tour
  const [earnedThisTour, setEarnedThisTour] = useState<EarnedAchievement[]>([]);
  
  // Track tour start time
  const [mountedAt] = useState(() => Date.now());
  const tourStartTimeRef = useRef<number>(mountedAt);
  
  // Track visited stops for linger calculation
  const visitedStopsRef = useRef<Set<string>>(new Set());
  
  // Track current streak
  const currentStreakRef = useRef<number>(0);
  
  // Update total time periodically
  useEffect(() => {
    const interval = setInterval(() => {
      setStats((prev) => ({
        ...prev,
        totalTimeMinutes: Math.floor((Date.now() - tourStartTimeRef.current) / 60000),
      }));
    }, 30000); // Update every 30 seconds
    
    return () => clearInterval(interval);
  }, []);
  
  // Check achievements whenever stats change
  // (state adjusted during render; it settles once the lengths match)
  const newEarned = useMemo(
    () => checkAchievements(stats, previouslyEarned),
    [stats, previouslyEarned],
  );
  // Only update if we have new achievements
  if (newEarned.length > earnedThisTour.length) {
    setEarnedThisTour(newEarned);
  }
  
  // Record a stop visit
  const recordStopVisit = useCallback((
    stopId: string,
    durationMs: number,
    expectedDurationMs: number
  ) => {
    const isRevisit = visitedStopsRef.current.has(stopId);
    visitedStopsRef.current.add(stopId);
    
    // Calculate if lingered (>2x expected time)
    const lingered = durationMs > expectedDurationMs * 2;
    
    // Update streak
    currentStreakRef.current += 1;
    
    setStats((prev) => ({
      ...prev,
      stopsVisited: prev.stopsVisited + (isRevisit ? 0 : 1),
      stopsLingered: prev.stopsLingered + (lingered ? 1 : 0),
      revisitedStops: prev.revisitedStops + (isRevisit ? 1 : 0),
      longestStreak: Math.max(prev.longestStreak, currentStreakRef.current),
    }));
  }, []);
  
  // Record a question
  const recordQuestion = useCallback(() => {
    setStats((prev) => ({
      ...prev,
      questionsAsked: prev.questionsAsked + 1,
    }));
  }, []);
  
  // Record a skip
  const recordSkip = useCallback(() => {
    currentStreakRef.current = 0; // Reset streak
    setStats((prev) => ({
      ...prev,
      stopsSkipped: prev.stopsSkipped + 1,
    }));
  }, []);
  
  // Record a favorite
  const recordFavorite = useCallback(() => {
    setStats((prev) => ({
      ...prev,
      favoritesAdded: prev.favoritesAdded + 1,
    }));
  }, []);
  
  // Record deep dive
  const recordDeepDive = useCallback(() => {
    setStats((prev) => ({
      ...prev,
      deepDivesRequested: prev.deepDivesRequested + 1,
    }));
  }, []);
  
  // Record pause
  const recordPause = useCallback(() => {
    setStats((prev) => ({
      ...prev,
      pausesTaken: prev.pausesTaken + 1,
    }));
  }, []);
  
  // Record gallery visit
  const recordGalleryVisit = useCallback((galleryName: string) => {
    setStats((prev) => {
      if (prev.galleriesVisited.includes(galleryName)) {
        return prev;
      }
      return {
        ...prev,
        galleriesVisited: [...prev.galleriesVisited, galleryName],
      };
    });
  }, []);
  
  // Record theme completed
  const recordThemeCompleted = useCallback((themeName: string) => {
    setStats((prev) => {
      if (prev.themesCompleted.includes(themeName)) {
        return prev;
      }
      return {
        ...prev,
        themesCompleted: [...prev.themesCompleted, themeName],
      };
    });
  }, []);
  
  // Record narrative complete
  const recordNarrativeComplete = useCallback(() => {
    setStats((prev) => ({
      ...prev,
      narrativeArcCompleted: true,
    }));
  }, []);
  
  // Record hidden gem
  const recordHiddenGem = useCallback(() => {
    setStats((prev) => ({
      ...prev,
      hiddenGemsFound: prev.hiddenGemsFound + 1,
    }));
  }, []);
  
  // Record revisit
  const recordRevisit = useCallback(() => {
    setStats((prev) => ({
      ...prev,
      revisitedStops: prev.revisitedStops + 1,
    }));
  }, []);
  
  // Get end of tour achievements
  const getEndAchievements = useCallback(() => {
    return getEndOfTourAchievements(earnedThisTour, 3);
  }, [earnedThisTour]);
  
  // Get achievement message
  const getAchievementMsg = useCallback(() => {
    const toShow = getEndOfTourAchievements(earnedThisTour, 3);
    return generateAchievementMessage(toShow, language);
  }, [earnedThisTour, language]);
  
  // Get subtle acknowledgment
  const getSubtleAck = useCallback((achievement: Achievement) => {
    return generateSubtleAcknowledgment(achievement, language);
  }, [language]);
  
  // Finalize tour and persist
  const finalizeTour = useCallback(() => {
    // Add newly earned achievements to persistent storage
    const newIds = earnedThisTour
      .filter((e) => e.achievement.oneTime)
      .map((e) => e.achievement.id);
    
    if (newIds.length > 0) {
      const updated = [...previouslyEarned, ...newIds];
      setPreviouslyEarned(updated);
      
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(updated));
      } catch {
        // Storage full or unavailable
      }
    }
    
    // Store final stats for this tour
    try {
      localStorage.setItem(STATS_KEY, JSON.stringify(stats));
    } catch {
      // Storage full or unavailable
    }
  }, [earnedThisTour, previouslyEarned, stats]);
  
  // Reset for new tour
  const reset = useCallback(() => {
    setStats(createInitialStats(options));
    setEarnedThisTour([]);
    tourStartTimeRef.current = Date.now();
    visitedStopsRef.current.clear();
    currentStreakRef.current = 0;
  }, [options]);
  
  return {
    stats,
    earnedThisTour,
    previouslyEarned,
    recordStopVisit,
    recordQuestion,
    recordSkip,
    recordFavorite,
    recordDeepDive,
    recordPause,
    recordGalleryVisit,
    recordThemeCompleted,
    recordNarrativeComplete,
    recordHiddenGem,
    recordRevisit,
    getEndOfTourAchievements: getEndAchievements,
    getAchievementMessage: getAchievementMsg,
    getSubtleAcknowledgment: getSubtleAck,
    hasNewAchievements: earnedThisTour.length > 0,
    finalizeTour,
    reset,
  };
}
