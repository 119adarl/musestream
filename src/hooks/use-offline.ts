/**
 * =============================================================================
 * USE OFFLINE HOOK - React integration for offline-first behavior
 * =============================================================================
 */

import { useState, useEffect, useCallback, useRef } from "react";
import type { 
  ConnectivityInfo, 
  OfflineCapabilities, 
  CachedTour,
} from "@/lib/offline/types";
import { getConnectivityMonitor } from "@/lib/offline/connectivity";
import { getOfflineCache } from "@/lib/offline/cache";
import { getPrefetchService } from "@/lib/offline/prefetch";
import { getOfflineMessaging } from "@/lib/offline/messaging";
import type { SupportedLanguage } from "@/lib/narration/types";

// =============================================================================
// TYPES
// =============================================================================

export interface UseOfflineOptions {
  language?: SupportedLanguage;
  tourId?: string;
  currentStopIndex?: number;
}

export interface UseOfflineResult {
  /** Current connectivity state */
  connectivity: ConnectivityInfo;
  /** Whether we're truly offline */
  isOffline: boolean;
  /** Whether connection is degraded (slow/intermittent) */
  isDegraded: boolean;
  /** What capabilities we have */
  capabilities: OfflineCapabilities;
  /** Offline status message */
  statusMessage: string | null;
  /** Encouragement message */
  encouragement: string | null;
  /** What still works */
  stillWorks: string[];
  /** Whether tour is cached */
  isTourCached: boolean;
  /** Number of upcoming stops with cached audio */
  cachedStopsAhead: number;
  /** Trigger prefetch */
  prefetchUpcoming: () => void;
  /** Clear cache */
  clearCache: () => Promise<void>;
}

// =============================================================================
// HOOK
// =============================================================================

export function useOffline(options: UseOfflineOptions = {}): UseOfflineResult {
  const { language = "en", tourId, currentStopIndex = 0 } = options;
  
  const [connectivity, setConnectivity] = useState<ConnectivityInfo>({
    state: "online",
    latencyMs: null,
    lastOnlineAt: new Date(),
    isMetered: false,
    effectiveType: null,
  });
  
  const [isTourCached, setIsTourCached] = useState(false);
  const [cachedStopsAhead, setCachedStopsAhead] = useState(0);
  const [cachedTour, setCachedTour] = useState<CachedTour | null>(null);
  
  const monitorRef = useRef(getConnectivityMonitor());
  const cacheRef = useRef(getOfflineCache());
  const prefetchRef = useRef(getPrefetchService());
  const messagingRef = useRef(getOfflineMessaging());
  
  // Set language
  useEffect(() => {
    messagingRef.current.setLanguage(language);
  }, [language]);
  
  // Subscribe to connectivity changes
  useEffect(() => {
    const unsubscribe = monitorRef.current.subscribe(setConnectivity);
    return unsubscribe;
  }, []);
  
  // Check if tour is cached
  useEffect(() => {
    if (!tourId) {
      setIsTourCached(false);
      setCachedTour(null);
      return;
    }
    
    const checkCache = async () => {
      const tour = await cacheRef.current.getTour(tourId);
      setIsTourCached(tour !== null);
      setCachedTour(tour);
    };
    
    checkCache();
  }, [tourId]);
  
  // Check cached stops ahead
  useEffect(() => {
    if (!cachedTour) {
      setCachedStopsAhead(0);
      return;
    }
    
    const checkAudio = async () => {
      let count = 0;
      const upcoming = cachedTour.stops.slice(currentStopIndex + 1);
      
      for (const stop of upcoming) {
        const hasAudio = await cacheRef.current.hasAudio(stop.stopId);
        if (hasAudio) count++;
        else break; // Stop at first uncached
      }
      
      setCachedStopsAhead(count);
    };
    
    checkAudio();
  }, [cachedTour, currentStopIndex]);
  
  // Derived state
  const isOffline = connectivity.state === "offline";
  const isDegraded = connectivity.state === "slow" || connectivity.state === "intermittent";
  
  // Calculate capabilities
  const capabilities: OfflineCapabilities = {
    canContinueTour: isTourCached,
    canPlayCurrentStop: cachedStopsAhead >= 0 || !isOffline,
    cachedStopsAhead,
    canAnswerQuestions: isTourCached, // Limited to cached context
    canNavigate: isTourCached,
    canGenerateTour: !isOffline,
    limitedFeatures: isOffline ? [
      {
        feature: "newTour",
        reason: "Requires network",
        userMessage: messagingRef.current.getFeatureMessage("newTour", false),
      },
    ] : [],
  };
  
  // Messages
  const statusMessage = isOffline ? messagingRef.current.getStatusMessage("offline") 
    : isDegraded ? messagingRef.current.getStatusMessage(connectivity.state)
    : null;
  
  const encouragement = isOffline ? messagingRef.current.getEncouragement() : null;
  
  const stillWorks = isOffline ? [
    capabilities.canContinueTour ? messagingRef.current.getFeatureMessage("tour", false) : "",
    capabilities.canPlayCurrentStop ? messagingRef.current.getFeatureMessage("audio", false) : "",
    capabilities.canAnswerQuestions ? messagingRef.current.getFeatureMessage("qa", true) : "",
  ].filter(Boolean) : [];
  
  // Actions
  const prefetchUpcoming = useCallback(() => {
    if (!cachedTour) return;
    prefetchRef.current.prefetchUpcoming(cachedTour, currentStopIndex);
  }, [cachedTour, currentStopIndex]);
  
  const clearCache = useCallback(async () => {
    await cacheRef.current.clear();
    setIsTourCached(false);
    setCachedStopsAhead(0);
    setCachedTour(null);
  }, []);
  
  return {
    connectivity,
    isOffline,
    isDegraded,
    capabilities,
    statusMessage,
    encouragement,
    stillWorks,
    isTourCached,
    cachedStopsAhead,
    prefetchUpcoming,
    clearCache,
  };
}
