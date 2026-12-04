"use client";

/**
 * =============================================================================
 * USE LEARNING PROFILE - React hook for user learning
 * =============================================================================
 */

import { useState, useEffect, useCallback, useMemo, useRef } from "react";
import type { 
  UserLearningProfile, 
  ProfileAdaptation,
  TopicCategory,
  EngagementSignal,
} from "@/lib/user-profile/types";
import { EngagementTracker, createDefaultProfile } from "@/lib/user-profile/tracker";
import { ProfileAdapter, describeAdaptations } from "@/lib/user-profile/adapter";
import { getProfileStorage } from "@/lib/user-profile/storage";

// =============================================================================
// HOOK
// =============================================================================

export interface UseLearningProfileOptions {
  userId?: string;
  autoSave?: boolean;
  saveIntervalMs?: number;
}

export interface UseLearningProfileResult {
  /** Current profile */
  profile: UserLearningProfile;
  /** Adaptations for current tour */
  adaptations: ProfileAdaptation;
  /** Human-readable adaptation descriptions */
  adaptationDescriptions: string[];
  /** Is learning enabled */
  isLearning: boolean;
  /** Toggle learning */
  setLearning: (enabled: boolean) => void;
  
  // Tracking methods
  startStop: (stopId: string) => void;
  endStop: (stopId: string, topics: TopicCategory[]) => void;
  recordQuestion: (stopId: string, topics: TopicCategory[]) => void;
  recordSkip: (stopId: string, topics: TopicCategory[], percentPlayed: number) => void;
  recordReplay: (stopId: string, topics: TopicCategory[]) => void;
  recordMoreRequested: (stopId: string, topics: TopicCategory[]) => void;
  recordEvent: (signal: EngagementSignal, stopId: string, topics: TopicCategory[]) => void;
  
  // Profile methods
  saveProfile: () => void;
  resetProfile: () => void;
  exportProfile: () => string;
  
  // Adaptation helpers
  prefersTopic: (topic: TopicCategory) => boolean;
  shouldOfferDeeper: () => boolean;
  shouldShorten: () => boolean;
  getTopicHook: (topic: TopicCategory) => string | null;
}

export function useLearningProfile(
  options: UseLearningProfileOptions = {}
): UseLearningProfileResult {
  const { 
    userId = "default-user", 
    autoSave = true, 
    saveIntervalMs = 30000 
  } = options;
  
  const [storage] = useState(() => getProfileStorage());
  const [profile, setProfile] = useState<UserLearningProfile>(() => 
    storage.load(userId)
  );
  const [isLearning, setIsLearning] = useState(profile.learningEnabled);
  
  const trackerRef = useRef<EngagementTracker>(new EngagementTracker(profile));
  const adapter = useMemo(() => new ProfileAdapter(profile), [profile]);
  
  // Rebuild the tracker when the profile changes
  useEffect(() => {
    trackerRef.current = new EngagementTracker(profile);
  }, [profile]);
  
  // Auto-save interval
  useEffect(() => {
    if (!autoSave) return;
    
    const interval = setInterval(() => {
      const currentProfile = trackerRef.current.getProfile();
      storage.save(currentProfile);
    }, saveIntervalMs);
    
    return () => clearInterval(interval);
  }, [autoSave, saveIntervalMs, storage]);
  
  // Save on unmount
  useEffect(() => {
    return () => {
      const currentProfile = trackerRef.current.getProfile();
      storage.save(currentProfile);
    };
  }, [storage]);
  
  // Tracking methods
  const startStop = useCallback((stopId: string) => {
    if (!isLearning) return;
    trackerRef.current.startStop(stopId);
  }, [isLearning]);
  
  const endStop = useCallback((stopId: string, topics: TopicCategory[]) => {
    if (!isLearning) return;
    trackerRef.current.endStop(stopId, topics);
    setProfile(trackerRef.current.getProfile());
  }, [isLearning]);
  
  const recordQuestion = useCallback((stopId: string, topics: TopicCategory[]) => {
    if (!isLearning) return;
    trackerRef.current.recordQuestion(stopId, topics);
    setProfile(trackerRef.current.getProfile());
  }, [isLearning]);
  
  const recordSkip = useCallback((stopId: string, topics: TopicCategory[], percentPlayed: number) => {
    if (!isLearning) return;
    trackerRef.current.recordSkip(stopId, topics, percentPlayed);
    setProfile(trackerRef.current.getProfile());
  }, [isLearning]);
  
  const recordReplay = useCallback((stopId: string, topics: TopicCategory[]) => {
    if (!isLearning) return;
    trackerRef.current.recordReplay(stopId, topics);
    setProfile(trackerRef.current.getProfile());
  }, [isLearning]);
  
  const recordMoreRequested = useCallback((stopId: string, topics: TopicCategory[]) => {
    if (!isLearning) return;
    trackerRef.current.recordMoreRequested(stopId, topics);
    setProfile(trackerRef.current.getProfile());
  }, [isLearning]);
  
  const recordEvent = useCallback((signal: EngagementSignal, stopId: string, topics: TopicCategory[]) => {
    if (!isLearning) return;
    trackerRef.current.recordEvent(signal, stopId, topics, {});
    setProfile(trackerRef.current.getProfile());
  }, [isLearning]);
  
  // Profile methods
  const saveProfile = useCallback(() => {
    const currentProfile = trackerRef.current.getProfile();
    storage.save(currentProfile);
  }, [storage]);
  
  const resetProfile = useCallback(() => {
    const newProfile = createDefaultProfile(userId);
    storage.save(newProfile);
    setProfile(newProfile);
  }, [userId, storage]);
  
  const exportProfile = useCallback(() => {
    return storage.export(profile);
  }, [profile, storage]);
  
  // Adaptation helpers
  const prefersTopic = useCallback((topic: TopicCategory) => {
    return adapter.prefersTopic(topic);
  }, [adapter]);
  
  const shouldOfferDeeper = useCallback(() => {
    return adapter.shouldOfferDeeper();
  }, [adapter]);
  
  const shouldShorten = useCallback(() => {
    return adapter.shouldShorten();
  }, [adapter]);
  
  const getTopicHook = useCallback((topic: TopicCategory) => {
    return adapter.getTopicHook(topic);
  }, [adapter]);
  
  // Learning toggle
  const setLearning = useCallback((enabled: boolean) => {
    setIsLearning(enabled);
    const currentProfile = trackerRef.current.getProfile();
    currentProfile.learningEnabled = enabled;
    storage.save(currentProfile);
    setProfile({ ...currentProfile });
  }, [storage]);
  
  // Generate adaptations
  const adaptations = adapter.generateAdaptations();
  const adaptationDescriptions = describeAdaptations(adaptations);
  
  return {
    profile,
    adaptations,
    adaptationDescriptions,
    isLearning,
    setLearning,
    
    startStop,
    endStop,
    recordQuestion,
    recordSkip,
    recordReplay,
    recordMoreRequested,
    recordEvent,
    
    saveProfile,
    resetProfile,
    exportProfile,
    
    prefersTopic,
    shouldOfferDeeper,
    shouldShorten,
    getTopicHook,
  };
}
