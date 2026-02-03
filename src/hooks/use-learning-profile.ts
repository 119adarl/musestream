"use client";

/**
 * =============================================================================
 * USE LEARNING PROFILE - React hook for user learning
 * =============================================================================
 */

import { useState, useEffect, useCallback, useRef } from "react";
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
  
  const storageRef = useRef(getProfileStorage());
  const [profile, setProfile] = useState<UserLearningProfile>(() => 
    storageRef.current.load(userId)
  );
  const [isLearning, setIsLearning] = useState(profile.learningEnabled);
  
  const trackerRef = useRef<EngagementTracker>(new EngagementTracker(profile));
  const adapterRef = useRef<ProfileAdapter>(new ProfileAdapter(profile));
  
  // Update refs when profile changes
  useEffect(() => {
    trackerRef.current = new EngagementTracker(profile);
    adapterRef.current = new ProfileAdapter(profile);
  }, [profile]);
  
  // Auto-save interval
  useEffect(() => {
    if (!autoSave) return;
    
    const interval = setInterval(() => {
      const currentProfile = trackerRef.current.getProfile();
      storageRef.current.save(currentProfile);
    }, saveIntervalMs);
    
    return () => clearInterval(interval);
  }, [autoSave, saveIntervalMs]);
  
  // Save on unmount
  useEffect(() => {
    return () => {
      const currentProfile = trackerRef.current.getProfile();
      storageRef.current.save(currentProfile);
    };
  }, []);
  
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
    storageRef.current.save(currentProfile);
  }, []);
  
  const resetProfile = useCallback(() => {
    const newProfile = createDefaultProfile(userId);
    storageRef.current.save(newProfile);
    setProfile(newProfile);
  }, [userId]);
  
  const exportProfile = useCallback(() => {
    return storageRef.current.export(profile);
  }, [profile]);
  
  // Adaptation helpers
  const prefersTopic = useCallback((topic: TopicCategory) => {
    return adapterRef.current.prefersTopic(topic);
  }, []);
  
  const shouldOfferDeeper = useCallback(() => {
    return adapterRef.current.shouldOfferDeeper();
  }, []);
  
  const shouldShorten = useCallback(() => {
    return adapterRef.current.shouldShorten();
  }, []);
  
  const getTopicHook = useCallback((topic: TopicCategory) => {
    return adapterRef.current.getTopicHook(topic);
  }, []);
  
  // Learning toggle
  const setLearning = useCallback((enabled: boolean) => {
    setIsLearning(enabled);
    const currentProfile = trackerRef.current.getProfile();
    currentProfile.learningEnabled = enabled;
    storageRef.current.save(currentProfile);
    setProfile({ ...currentProfile });
  }, []);
  
  // Generate adaptations
  const adaptations = adapterRef.current.generateAdaptations();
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
