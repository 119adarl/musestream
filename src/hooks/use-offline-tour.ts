"use client";

/**
 * =============================================================================
 * useOfflineTour — Serves cached tour data when the network drops
 * =============================================================================
 *
 * This hook wraps the Dexie-based tour cache and the connectivity monitor
 * to provide a seamless offline experience on the visit page.
 *
 * PROVIDES:
 *   - cachedPlan      The cached VisitPlan (or null if not cached)
 *   - isUsingCache    Whether we're currently serving from cache
 *   - getCachedAudio  Get a blob URL for a stop's cached audio
 *   - cacheCurrentTour  Manually trigger caching of the current tour
 *   - offlineBannerMode  "hidden" | "cached" | "no-cache"
 *   - queueQuestion   Queue a question for when connectivity returns
 *   - pendingQuestionCount  Number of queued unanswered questions
 *   - queueMessage    Localized message for the queued question toast
 *
 * DESIGN:
 *   - Subscribes to connectivity changes
 *   - When offline + tour is cached → serves from cache seamlessly
 *   - When offline + no cache → shows OfflineFallback
 *   - When online → passes through (no interception)
 */

import { useState, useEffect, useCallback } from "react";
import type { VisitPlan } from "@/types/tour";
import { getConnectivityMonitor } from "@/lib/offline/connectivity";
import type { ConnectivityState, ConnectivityInfo } from "@/lib/offline/types";
import {
  cacheVisitPlan,
  getCachedVisitPlan,
  getCachedAudioUrl,
  isTourCached,
  countCachedAudioAhead,
} from "@/lib/offline/tour-cache-manager";
import {
  queueOfflineQuestion,
  getPendingQuestionCount,
  getQueueMessage,
  replayQueuedQuestions,
} from "@/lib/offline/question-queue";
import {
  cacheFloorPlan,
  getMuseumFloorPlans,
} from "@/lib/offline/floor-plan-store";

// =============================================================================
// TYPES
// =============================================================================

export type OfflineBannerMode = "hidden" | "cached" | "no-cache";

export interface UseOfflineTourOptions {
  /** The current tour ID (from the visit page) */
  tourId?: string;
  /** The live VisitPlan from the API */
  livePlan?: VisitPlan | null;
  /** Current stop index */
  currentStopIndex?: number;
  /** Language for localized messages */
  language?: string;
}

export interface UseOfflineTourResult {
  /** The plan to render — either the live plan or the cached plan */
  effectivePlan: VisitPlan | null;
  /** Whether we're currently serving from cache */
  isUsingCache: boolean;
  /** Whether the device is offline */
  isOffline: boolean;
  /** What to show in the offline banner */
  offlineBannerMode: OfflineBannerMode;
  /** Number of stops ahead with cached audio */
  cachedAudioAhead: number;
  /** Get a blob URL for a stop's cached audio */
  getCachedAudio: (stopId: string) => Promise<string | null>;
  /** Cache the current tour (called after generation) */
  cacheCurrentTour: (plan: VisitPlan) => Promise<void>;
  /** Manually cache all floorplan images for a tour (for "Download map" button) */
  cacheFloorplansManual: (plan: VisitPlan) => Promise<number>;
  /** Queue a question for when connectivity returns */
  queueQuestion: (stopId: string, stopTitle: string, question: string) => Promise<string>;
  /** Number of pending unanswered questions */
  pendingQuestionCount: number;
}

// =============================================================================
// HOOK
// =============================================================================

export function useOfflineTour(options: UseOfflineTourOptions = {}): UseOfflineTourResult {
  const {
    tourId,
    livePlan = null,
    currentStopIndex = 0,
    language = "en",
  } = options;

  // ── State ──────────────────────────────────────────────────────────────
  const [connectivity, setConnectivity] = useState<ConnectivityState>("online");
  const [cachedPlan, setCachedPlan] = useState<VisitPlan | null>(null);
  const [hasCachedTour, setHasCachedTour] = useState(false);
  const [cachedAudioAhead, setCachedAudioAhead] = useState(0);
  const [pendingQuestionCount, setPendingQuestionCount] = useState(0);

  const [monitor] = useState(() => getConnectivityMonitor());

  // ── Subscribe to connectivity ─────────────────────────────────────────
  useEffect(() => {
    const unsubscribe = monitor.subscribe((info: ConnectivityInfo) => {
      setConnectivity(info.state);
    });
    return unsubscribe;
  }, [monitor]);

  const isOffline = connectivity === "offline";

  // ── Clear cache state when the tour goes away (adjusted during render) ─
  const [lastTourId, setLastTourId] = useState(tourId);
  if (tourId !== lastTourId) {
    setLastTourId(tourId);
    if (!tourId) {
      setHasCachedTour(false);
      setCachedPlan(null);
    }
  }

  // ── Check cache status when tourId changes ────────────────────────────
  useEffect(() => {
    if (!tourId) return;

    let cancelled = false;

    (async () => {
      const cached = await isTourCached(tourId);
      if (cancelled) return;
      setHasCachedTour(cached);

      if (cached) {
        const plan = await getCachedVisitPlan(tourId);
        if (!cancelled) setCachedPlan(plan);
      }
    })();

    return () => { cancelled = true; };
  }, [tourId]);

  // ── No cached tour → no cached audio ahead (adjusted during render) ───
  const canCountAudio = Boolean(tourId) && hasCachedTour;
  const [couldCountAudio, setCouldCountAudio] = useState(canCountAudio);
  if (canCountAudio !== couldCountAudio) {
    setCouldCountAudio(canCountAudio);
    if (!canCountAudio) setCachedAudioAhead(0);
  }

  // ── Count cached audio ahead ──────────────────────────────────────────
  useEffect(() => {
    if (!tourId || !hasCachedTour) return;

    let cancelled = false;

    countCachedAudioAhead(tourId, currentStopIndex).then((count: number) => {
      if (!cancelled) setCachedAudioAhead(count);
    });

    return () => { cancelled = true; };
  }, [tourId, currentStopIndex, hasCachedTour]);

  // ── Track pending question count ──────────────────────────────────────
  useEffect(() => {
    if (!tourId) return;

    let cancelled = false;

    getPendingQuestionCount(tourId).then((count: number) => {
      if (!cancelled) setPendingQuestionCount(count);
    });

    return () => { cancelled = true; };
  }, [tourId, isOffline]);

  // ── Auto-cache tour after generation ──────────────────────────────────
  useEffect(() => {
    if (!livePlan || hasCachedTour) return;

    let cancelled = false;
    (async () => {
      try {
        await cacheVisitPlan(livePlan);
        if (!cancelled) {
          setHasCachedTour(true);
          setCachedPlan(livePlan);
          console.debug("[useOfflineTour] Auto-cached tour:", livePlan.id);
        }
      } catch (err) {
        console.warn("[useOfflineTour] Auto-cache failed:", err);
      }
    })();

    return () => { cancelled = true; };
  }, [livePlan?.id, hasCachedTour]);

  // ── Replay queued questions when coming back online ───────────────────
  useEffect(() => {
    if (isOffline || !tourId) return;

    getPendingQuestionCount(tourId).then((count: number) => setPendingQuestionCount(count));
  }, [isOffline, tourId]);

  // ── Derived state ─────────────────────────────────────────────────────

  // Which plan to render?
  const effectivePlan = isOffline && !livePlan && cachedPlan
    ? cachedPlan
    : livePlan;

  const isUsingCache = isOffline && effectivePlan === cachedPlan && cachedPlan !== null;

  // Banner mode
  let offlineBannerMode: OfflineBannerMode = "hidden";
  if (isOffline) {
    offlineBannerMode = hasCachedTour ? "cached" : "no-cache";
  }

  // ── Actions ───────────────────────────────────────────────────────────

  const getCachedAudio = useCallback(
    async (stopId: string): Promise<string | null> => {
      if (!tourId) return null;
      return getCachedAudioUrl(tourId, stopId);
    },
    [tourId]
  );

  const cacheCurrentTour = useCallback(
    async (plan: VisitPlan): Promise<void> => {
      try {
        await cacheVisitPlan(plan);
        setHasCachedTour(true);
        setCachedPlan(plan);

        // Also cache floorplan images for offline map access
        await cacheFloorplansForTour(plan);
      } catch (err) {
        console.warn("[useOfflineTour] Failed to cache tour:", err);
      }
    },
    []
  );

  const queueQuestion = useCallback(
    async (stopId: string, stopTitle: string, question: string): Promise<string> => {
      if (!tourId) return getQueueMessage("queued", language);

      await queueOfflineQuestion(tourId, stopId, stopTitle, question);
      setPendingQuestionCount((c) => c + 1);

      return getQueueMessage("queued", language);
    },
    [tourId, language]
  );

  const cacheFloorplansManual = useCallback(
    async (plan: VisitPlan): Promise<number> => {
      return cacheFloorplansForTour(plan);
    },
    []
  );

  return {
    effectivePlan,
    isUsingCache,
    isOffline,
    offlineBannerMode,
    cachedAudioAhead,
    getCachedAudio,
    cacheCurrentTour,
    cacheFloorplansManual,
    queueQuestion,
    pendingQuestionCount,
  };
}

// =============================================================================
// FLOORPLAN CACHING HELPER
// =============================================================================

/**
 * Download and cache all floorplan images for a tour.
 * Uses floorplanUrls from the VisitPlan if available,
 * otherwise fetches from the floorplan API.
 * Returns the number of successfully cached floorplans.
 */
async function cacheFloorplansForTour(plan: VisitPlan): Promise<number> {
  const entries = plan.floorplanUrls;
  if (!entries || entries.length === 0) return 0;

  let cached = 0;

  await Promise.allSettled(
    entries.map(async (entry) => {
      try {
        let svgData: string;

        if (entry.imageUrl.startsWith("data:")) {
          // Data URI — decode inline
          const base64Match = entry.imageUrl.match(/^data:[^;]+;base64,(.+)$/);
          if (base64Match) {
            svgData = atob(base64Match[1]);
          } else {
            svgData = decodeURIComponent(entry.imageUrl.split(",")[1] || "");
          }
        } else {
          const res = await fetch(entry.imageUrl);
          if (!res.ok) return;
          svgData = await res.text();
        }

        await cacheFloorPlan(plan.museumId, entry.floor, svgData, entry.imageUrl);

        // Also push to SW cache so URL-based requests are intercepted
        if ("serviceWorker" in navigator && navigator.serviceWorker.controller) {
          navigator.serviceWorker.controller.postMessage({
            type: "CACHE_FLOORPLAN",
            url: entry.imageUrl.startsWith("data:")
              ? `/floorplans/${plan.museumId}/${entry.floor}.svg`
              : entry.imageUrl,
            svgData,
          });
        }

        cached++;
      } catch {
        // Individual floorplan failed — others continue
      }
    })
  );

  if (cached > 0) {
    console.log(`[useOfflineTour] Cached ${cached}/${entries.length} floorplans for ${plan.museumId}`);
  }

  return cached;
}
