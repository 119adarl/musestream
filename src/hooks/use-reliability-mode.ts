"use client";

/**
 * =============================================================================
 * useReliabilityMode — React hook for low-connectivity reliability
 * =============================================================================
 *
 * Exposes the ReliabilityEngine's state machine to React components.
 *
 * PROVIDES:
 *   - tier            Current reliability tier (full | degraded | offline_ready | offline_bare)
 *   - capabilities    Boolean flags for what the UI can offer
 *   - statusMessage   Calm, human-readable message for the user
 *   - encouragement   Thoughtful offline encouragement
 *   - tourReadiness   Tour-specific readiness info
 *   - transition      Whether a tier transition just happened (for animations)
 *   - fetchWithFallback  Wrapped fetch that auto-falls back to cache
 *   - startBundle     Download an offline bundle for a tour
 *   - bundleProgress  Current bundle download progress
 *
 * DESIGN:
 *   - Subscribes to ReliabilityEngine + ConnectivityMonitor on mount
 *   - Auto-pins the active tour in the CacheStore (warm)
 *   - Emits UI-friendly events (not raw connectivity events)
 *   - Calm UX: no spinners >2s, no error modals, no blocking screens
 *
 * =============================================================================
 */

import { useState, useEffect, useCallback, useRef } from "react";

import type {
  ReliabilityState,
  ReliabilityTier,
  ReliabilityCapabilities,
  FallbackResult,
  TourReadiness,
} from "@/lib/offline/reliability-mode";

import {
  ReliabilityEngine,
  getReliabilityEngine,
  computeCapabilities,
  getStatusMessage,
} from "@/lib/offline/reliability-mode";

import type {
  BundleProgress,
  BundleBuildOptions,
  BundleManifest,
} from "@/lib/offline/prefetch-bundle";

import {
  BundleManager,
  getBundleManager,
  buildManifest,
} from "@/lib/offline/prefetch-bundle";

import {
  getCacheStore,
} from "@/lib/offline/cache-strategy";

import {
  getConnectivityMonitor,
} from "@/lib/offline/connectivity";

// =============================================================================
// HOOK RETURN TYPE
// =============================================================================

export interface UseReliabilityModeReturn {
  /** Current reliability tier */
  tier: ReliabilityTier;
  /** Human-readable status message (empty when fully online) */
  statusMessage: string;
  /** Calm encouragement for offline visitors */
  encouragement: string | null;
  /** Capability flags */
  capabilities: ReliabilityCapabilities;
  /** Whether a tier transition just happened (for animations/toasts) */
  justTransitioned: boolean;
  /** Previous tier (for detecting direction of transition) */
  previousTier: ReliabilityTier | null;
  /** Tour-specific readiness info */
  tourReadiness: TourReadiness | null;
  /** Whether the user is fully online */
  isOnline: boolean;
  /** Whether the user is in any offline/degraded state */
  isDegraded: boolean;
  /** Whether the user is completely offline */
  isOffline: boolean;

  // ── Actions ────────────────────────────────────────────────────────

  /** Fetch data with automatic fallback chain */
  fetchWithFallback: <T>(opts: {
    url: string;
    fetchInit?: RequestInit;
    cached?: { data: T; cachedAt: Date };
    fallback: T;
    critical?: boolean;
  }) => Promise<FallbackResult<T>>;

  /** Start downloading an offline bundle for a tour */
  startBundle: (opts: Omit<BundleBuildOptions, "onProgress" | "signal">) => void;

  /** Cancel any in-progress bundle download */
  cancelBundle: () => void;

  /** Current bundle download progress (null if not downloading) */
  bundleProgress: BundleProgress | null;

  /** Set the active tour (pins it in cache, computes readiness) */
  setActiveTour: (tourId: string | null) => void;

  /** Force refresh connectivity state */
  refreshConnectivity: () => Promise<void>;
}

// =============================================================================
// HOOK IMPLEMENTATION
// =============================================================================

export function useReliabilityMode(): UseReliabilityModeReturn {
  // ── State ────────────────────────────────────────────────────────────

  const [state, setState] = useState<ReliabilityState>(() => {
    const engine = getReliabilityEngine();
    return engine.getState();
  });

  const [bundleProgress, setBundleProgress] = useState<BundleProgress | null>(null);
  const [activeTourId, setActiveTourId] = useState<string | null>(null);

  // ── Refs ─────────────────────────────────────────────────────────────

  const engineRef = useRef<ReliabilityEngine>(getReliabilityEngine());
  const bundleManagerRef = useRef<BundleManager>(getBundleManager());
  const abortRef = useRef<AbortController | null>(null);
  const startedRef = useRef(false);

  // ── Lifecycle ────────────────────────────────────────────────────────

  useEffect(() => {
    const engine = engineRef.current;

    // Start the engine if not already started
    if (!startedRef.current) {
      const monitor = getConnectivityMonitor();
      engine.start((cb) => monitor.subscribe(cb));
      startedRef.current = true;
    }

    // Subscribe to state changes
    const unsub = engine.subscribe((newState) => {
      setState(newState);
    });

    return () => {
      unsub();
    };
  }, []);

  // ── Active tour management ───────────────────────────────────────────

  const setActiveTour = useCallback((tourId: string | null) => {
    const cache = getCacheStore();
    const engine = engineRef.current;
    const bundleMgr = bundleManagerRef.current;

    // Unpin previous tour
    if (activeTourId) {
      cache.unpinTour(activeTourId);
    }

    // Pin new tour
    if (tourId) {
      cache.pinTour(tourId);
      const readiness = bundleMgr.getTourReadiness(tourId);
      engine.setTourReadiness(readiness);
    } else {
      engine.setTourReadiness(null);
    }

    setActiveTourId(tourId);
  }, [activeTourId]);

  // ── Fetch with fallback ──────────────────────────────────────────────

  const fetchWithFallback = useCallback(
    async <T>(opts: {
      url: string;
      fetchInit?: RequestInit;
      cached?: { data: T; cachedAt: Date };
      fallback: T;
      critical?: boolean;
    }): Promise<FallbackResult<T>> => {
      return engineRef.current.fetchWithFallback(opts);
    },
    [],
  );

  // ── Bundle download ──────────────────────────────────────────────────

  const startBundle = useCallback(
    (opts: Omit<BundleBuildOptions, "onProgress" | "signal">) => {
      // Cancel any existing download
      abortRef.current?.abort();
      const controller = new AbortController();
      abortRef.current = controller;

      const manifest = buildManifest({
        ...opts,
        onProgress: setBundleProgress,
        signal: controller.signal,
      });

      setBundleProgress({
        status: "building",
        totalResources: manifest.resources.length,
        cachedResources: 0,
        criticalCached: 0,
        criticalTotal: manifest.resources.filter((r) => r.critical).length,
        downloadedBytes: 0,
        totalBytes: manifest.totalSizeBytes,
        currentResource: "Building manifest...",
        percent: 0,
        speedBps: 0,
        etaSeconds: 0,
        warnings: [],
        error: null,
      });

      bundleManagerRef.current
        .download(manifest, {
          onProgress: setBundleProgress,
          signal: controller.signal,
        })
        .then((finalProgress) => {
          setBundleProgress(finalProgress);

          // Update tour readiness
          if (activeTourId === opts.tourId) {
            const readiness = bundleManagerRef.current.getTourReadiness(opts.tourId);
            engineRef.current.setTourReadiness(readiness);
          }
        })
        .catch(() => {
          // Handled via progress callback
        });
    },
    [activeTourId],
  );

  const cancelBundle = useCallback(() => {
    abortRef.current?.abort();
    abortRef.current = null;
    setBundleProgress(null);
  }, []);

  // ── Refresh connectivity ─────────────────────────────────────────────

  const refreshConnectivity = useCallback(async () => {
    const monitor = getConnectivityMonitor();
    await monitor.refresh();
  }, []);

  // ── Derived values ───────────────────────────────────────────────────

  const isOnline = state.tier === "full";
  const isDegraded = state.tier !== "full";
  const isOffline = state.tier === "offline_ready" || state.tier === "offline_bare";

  // ── Return ───────────────────────────────────────────────────────────

  return {
    tier: state.tier,
    statusMessage: state.statusMessage,
    encouragement: state.encouragement,
    capabilities: state.capabilities,
    justTransitioned: state.justTransitioned,
    previousTier: state.previousTier,
    tourReadiness: state.tourReadiness,
    isOnline,
    isDegraded,
    isOffline,
    fetchWithFallback,
    startBundle,
    cancelBundle,
    bundleProgress,
    setActiveTour,
    refreshConnectivity,
  };
}
