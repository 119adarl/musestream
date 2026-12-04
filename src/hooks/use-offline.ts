/**
 * =============================================================================
 * USE OFFLINE HOOK - React integration for offline-first behavior
 * =============================================================================
 */

import { useState, useEffect, useCallback } from "react";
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
  
  // Shared service singletons, resolved once per hook instance
  const [monitor] = useState(() => getConnectivityMonitor());
  const [cache] = useState(() => getOfflineCache());
  const [prefetch] = useState(() => getPrefetchService());
  const [messaging] = useState(() => getOfflineMessaging());
  
  // Set language
  useEffect(() => {
    messaging.setLanguage(language);
  }, [messaging, language]);
  
  // Subscribe to connectivity changes
  useEffect(() => {
    const unsubscribe = monitor.subscribe(setConnectivity);
    return unsubscribe;
  }, [monitor]);
  
  // Clear cache state when the tour goes away (adjusted during render)
  const [lastTourId, setLastTourId] = useState(tourId);
  if (tourId !== lastTourId) {
    setLastTourId(tourId);
    if (!tourId) {
      setIsTourCached(false);
      setCachedTour(null);
    }
  }

  // Check if tour is cached
  useEffect(() => {
    if (!tourId) return;
    
    const checkCache = async () => {
      const tour = await cache.getTour(tourId);
      setIsTourCached(tour !== null);
      setCachedTour(tour);
    };
    
    checkCache();
  }, [cache, tourId]);
  
  // No cached tour → nothing cached ahead (adjusted during render)
  const hasCachedTour = cachedTour !== null;
  const [hadCachedTour, setHadCachedTour] = useState(hasCachedTour);
  if (hasCachedTour !== hadCachedTour) {
    setHadCachedTour(hasCachedTour);
    if (!hasCachedTour) setCachedStopsAhead(0);
  }

  // Check cached stops ahead
  useEffect(() => {
    if (!cachedTour) return;
    
    const checkAudio = async () => {
      let count = 0;
      const upcoming = cachedTour.stops.slice(currentStopIndex + 1);
      
      for (const stop of upcoming) {
        const hasAudio = await cache.hasAudio(stop.stopId);
        if (hasAudio) count++;
        else break; // Stop at first uncached
      }
      
      setCachedStopsAhead(count);
    };
    
    checkAudio();
  }, [cache, cachedTour, currentStopIndex]);
  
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
        userMessage: messaging.getFeatureMessage("newTour", false),
      },
    ] : [],
  };
  
  // Messages
  const statusMessage = isOffline ? messaging.getStatusMessage("offline") 
    : isDegraded ? messaging.getStatusMessage(connectivity.state)
    : null;
  
  const encouragement = isOffline ? messaging.getEncouragement() : null;
  
  const stillWorks = isOffline ? [
    capabilities.canContinueTour ? messaging.getFeatureMessage("tour", false) : "",
    capabilities.canPlayCurrentStop ? messaging.getFeatureMessage("audio", false) : "",
    capabilities.canAnswerQuestions ? messaging.getFeatureMessage("qa", true) : "",
  ].filter(Boolean) : [];
  
  // Actions
  const prefetchUpcoming = useCallback(() => {
    if (!cachedTour) return;
    prefetch.prefetchUpcoming(cachedTour, currentStopIndex);
  }, [prefetch, cachedTour, currentStopIndex]);
  
  const clearCache = useCallback(async () => {
    await cache.clear();
    setIsTourCached(false);
    setCachedStopsAhead(0);
    setCachedTour(null);
  }, [cache]);
  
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
