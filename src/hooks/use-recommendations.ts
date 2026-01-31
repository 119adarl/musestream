"use client";

/**
 * Recommendations Hook
 * 
 * Provides personalized exhibit recommendations based on
 * user behavior and interests during the tour.
 */

import { useState, useCallback, useEffect, useRef } from "react";
import type { VisitPlanStop, VisitPlan } from "@/types/tour";
import type { Language } from "@/lib/i18n/languages";
import {
  createEmptyProfile,
  updateProfile,
  generateRecommendations,
  generateMiniTour,
  getTopInterests,
  type InterestProfile,
  type Recommendation,
  type MiniTour,
} from "@/lib/recommendations";

/**
 * Storage key for persisting interest profile
 */
const PROFILE_STORAGE_KEY = "musestream-interest-profile";

/**
 * Hook return type
 */
interface UseRecommendationsReturn {
  /** Current recommendations */
  recommendations: Recommendation[];
  /** Generated mini-tour if available */
  miniTour: MiniTour | null;
  /** User's interest profile */
  profile: InterestProfile;
  /** Top interests summary */
  topInterests: { type: string; key: string; score: number }[];
  /** Whether recommendations are being generated */
  loading: boolean;
  /** Track time spent on a stop */
  trackStopView: (stop: VisitPlanStop, timeSpent: number) => void;
  /** Track a question asked about a stop */
  trackQuestion: (stop: VisitPlanStop) => void;
  /** Track a stop being skipped */
  trackSkip: (stop: VisitPlanStop) => void;
  /** Track a stop being favorited */
  trackFavorite: (stop: VisitPlanStop) => void;
  /** Refresh recommendations based on current profile */
  refreshRecommendations: () => void;
  /** Generate a mini-tour based on interests */
  generatePersonalMiniTour: () => void;
  /** Clear interest profile */
  clearProfile: () => void;
}

/**
 * Hook for personalized recommendations
 */
export function useRecommendations(
  visitPlan: VisitPlan | null,
  currentStopIndex: number,
  language: Language = "en"
): UseRecommendationsReturn {
  const [profile, setProfile] = useState<InterestProfile>(createEmptyProfile());
  const [recommendations, setRecommendations] = useState<Recommendation[]>([]);
  const [miniTour, setMiniTour] = useState<MiniTour | null>(null);
  const [loading, setLoading] = useState(false);
  const [topInterests, setTopInterests] = useState<{ type: string; key: string; score: number }[]>([]);
  
  // Track visited stops
  const visitedStopIdsRef = useRef<Set<string>>(new Set());
  
  // Load profile from storage on mount
  useEffect(() => {
    if (typeof window === "undefined") return;
    
    try {
      const stored = localStorage.getItem(PROFILE_STORAGE_KEY);
      if (stored) {
        const parsed = JSON.parse(stored) as InterestProfile;
        setProfile(parsed);
        setTopInterests(getTopInterests(parsed, 5));
      }
    } catch (e) {
      console.error("Failed to load interest profile:", e);
    }
  }, []);
  
  // Save profile to storage when it changes
  useEffect(() => {
    if (typeof window === "undefined") return;
    if (profile.stopsVisited === 0) return; // Don't save empty profile
    
    try {
      localStorage.setItem(PROFILE_STORAGE_KEY, JSON.stringify(profile));
    } catch (e) {
      console.error("Failed to save interest profile:", e);
    }
  }, [profile]);
  
  // Track visited stops
  useEffect(() => {
    if (visitPlan && currentStopIndex >= 0) {
      const currentStop = visitPlan.stops[currentStopIndex];
      if (currentStop) {
        visitedStopIdsRef.current.add(currentStop.id);
      }
    }
  }, [visitPlan, currentStopIndex]);
  
  // Generate recommendations when profile changes
  const refreshRecommendations = useCallback(() => {
    if (!visitPlan) return;
    
    setLoading(true);
    
    try {
      const currentStop = visitPlan.stops[currentStopIndex];
      const recs = generateRecommendations(
        profile,
        visitPlan.stops,
        visitedStopIdsRef.current,
        currentStop?.id,
        language,
        5
      );
      
      setRecommendations(recs);
      setTopInterests(getTopInterests(profile, 5));
    } finally {
      setLoading(false);
    }
  }, [visitPlan, currentStopIndex, profile, language]);
  
  // Auto-refresh recommendations when stop changes
  useEffect(() => {
    if (visitPlan && currentStopIndex >= 0) {
      refreshRecommendations();
    }
  }, [visitPlan, currentStopIndex, refreshRecommendations]);
  
  // Track time spent on a stop
  const trackStopView = useCallback((stop: VisitPlanStop, timeSpent: number) => {
    setProfile(prev => updateProfile(prev, stop, {
      timeSpent,
      askedQuestion: false,
      skipped: false,
      favorited: false,
    }));
  }, []);
  
  // Track a question asked
  const trackQuestion = useCallback((stop: VisitPlanStop) => {
    setProfile(prev => updateProfile(prev, stop, {
      timeSpent: 0,
      askedQuestion: true,
      skipped: false,
      favorited: false,
    }));
  }, []);
  
  // Track a skip
  const trackSkip = useCallback((stop: VisitPlanStop) => {
    setProfile(prev => updateProfile(prev, stop, {
      timeSpent: 0,
      askedQuestion: false,
      skipped: true,
      favorited: false,
    }));
  }, []);
  
  // Track a favorite
  const trackFavorite = useCallback((stop: VisitPlanStop) => {
    setProfile(prev => updateProfile(prev, stop, {
      timeSpent: 0,
      askedQuestion: false,
      skipped: false,
      favorited: true,
    }));
  }, []);
  
  // Generate a mini-tour
  const generatePersonalMiniTour = useCallback(() => {
    if (!visitPlan) return;
    
    setLoading(true);
    
    try {
      const tour = generateMiniTour(
        profile,
        visitPlan.stops,
        visitedStopIdsRef.current,
        language,
        5
      );
      
      setMiniTour(tour);
    } finally {
      setLoading(false);
    }
  }, [visitPlan, profile, language]);
  
  // Clear profile
  const clearProfile = useCallback(() => {
    setProfile(createEmptyProfile());
    setRecommendations([]);
    setMiniTour(null);
    setTopInterests([]);
    
    if (typeof window !== "undefined") {
      localStorage.removeItem(PROFILE_STORAGE_KEY);
    }
  }, []);
  
  return {
    recommendations,
    miniTour,
    profile,
    topInterests,
    loading,
    trackStopView,
    trackQuestion,
    trackSkip,
    trackFavorite,
    refreshRecommendations,
    generatePersonalMiniTour,
    clearProfile,
  };
}
