/**
 * =============================================================================
 * RELIABILITY MODE — Connectivity-aware tour orchestrator
 * =============================================================================
 *
 * Ties together the offline primitives (ConnectivityMonitor, Cache, Prefetch,
 * Degradation, Messaging) into a single state machine that components consume.
 *
 * MODE LADDER (auto-promoted/demoted as connectivity changes):
 *
 *   FULL          → All live APIs available
 *   DEGRADED      → Slow/intermittent — prefer cache, queue writes
 *   OFFLINE_READY → No connection, but cached tour bundle present
 *   OFFLINE_BARE  → No connection, no cached tour — text-only stub
 *
 * API FALLBACK CHAIN (per request):
 *
 *   1. Try local cache (instant, zero-latency)
 *   2. Try live API (with tight timeout)
 *   3. If API fails → return cache (even stale)
 *   4. If no cache  → return structured fallback
 *
 * DESIGN RULES:
 *   - Tour NEVER stops because of a network issue
 *   - User always sees calm, clear UX (no spinners >2s)
 *   - Audio, text, and navigation degrade independently
 *   - All state transitions emit events for UI reactivity
 *
 * =============================================================================
 */

import type { ConnectivityState, ConnectivityInfo } from "./types";

// =============================================================================
// TYPES
// =============================================================================

/** The four reliability tiers */
export type ReliabilityTier =
  | "full"           // All APIs available, low latency
  | "degraded"       // Slow/intermittent — prefer cache, queue writes
  | "offline_ready"  // Offline but cached bundle available
  | "offline_bare";  // Offline with no cached content

/** Capability flags exposed to components */
export interface ReliabilityCapabilities {
  /** Can play audio for the current stop */
  canPlayAudio: boolean;
  /** Can navigate between stops */
  canNavigate: boolean;
  /** Can read narration text */
  canReadText: boolean;
  /** Can answer Q&A (requires live API) */
  canAskQuestions: boolean;
  /** Can generate a brand-new tour */
  canGenerateTour: boolean;
  /** Can share tour */
  canShare: boolean;
  /** Can submit feedback (queued if offline) */
  canSubmitFeedback: boolean;
  /** Can view floor plans */
  canViewFloorPlan: boolean;
  /** Can play walking directions */
  canPlayWalking: boolean;
  /** Whether to prefer cached data over live API */
  preferCache: boolean;
  /** Whether writes should be queued for later sync */
  queueWrites: boolean;
}

/** Tour-specific readiness */
export interface TourReadiness {
  /** Whether the tour has a complete cached bundle */
  hasBundle: boolean;
  /** Number of stops with cached audio */
  stopsWithAudio: number;
  /** Number of stops with cached text */
  stopsWithText: number;
  /** Number of stops with cached images */
  stopsWithImages: number;
  /** Whether floor plans are cached */
  hasFloorPlans: boolean;
  /** Total cached data size estimate (bytes) */
  cachedSizeBytes: number;
  /** Bundle freshness (time since last sync) */
  bundleAgeMs: number | null;
  /** Whether the bundle is considered stale */
  isStale: boolean;
}

/** A complete reliability mode snapshot */
export interface ReliabilityState {
  /** Current tier */
  tier: ReliabilityTier;
  /** Previous tier (for detecting transitions) */
  previousTier: ReliabilityTier | null;
  /** When the current tier was entered */
  tierChangedAt: Date;
  /** Connectivity info */
  connectivity: ConnectivityInfo;
  /** Capability flags */
  capabilities: ReliabilityCapabilities;
  /** Tour-specific readiness (null if no tour loaded) */
  tourReadiness: TourReadiness | null;
  /** Human-readable status message */
  statusMessage: string;
  /** Whether a tier transition just happened */
  justTransitioned: boolean;
  /** Calm encouragement for offline modes */
  encouragement: string | null;
}

/** Fallback result from the API fallback chain */
export interface FallbackResult<T> {
  /** The data (from cache or API or fallback) */
  data: T;
  /** Where the data came from */
  source: "live" | "cache" | "stale_cache" | "fallback";
  /** Latency in ms (0 for cache) */
  latencyMs: number;
  /** Whether data should be refreshed when possible */
  shouldRefresh: boolean;
  /** Warning message (if degraded) */
  warning?: string;
}

/** Listener for state changes */
export type ReliabilityListener = (state: ReliabilityState) => void;

// =============================================================================
// CONSTANTS
// =============================================================================

/** How old a cache entry can be before it's "stale" (6 hours) */
export const STALE_THRESHOLD_MS = 6 * 60 * 60 * 1000;

/** How old a cache entry can be before it's "expired" (7 days) */
export const EXPIRED_THRESHOLD_MS = 7 * 24 * 60 * 60 * 1000;

/** API timeout for degraded mode (shorter than normal) */
export const DEGRADED_API_TIMEOUT_MS = 3000;

/** API timeout for normal mode */
export const NORMAL_API_TIMEOUT_MS = 10000;

/** Encouragement messages for offline visitors */
const OFFLINE_ENCOURAGEMENTS = [
  "The art isn't going anywhere. Take your time.",
  "Sometimes the best viewing happens without a phone connection.",
  "You're in a museum. The important things are right in front of you.",
  "This is a good moment to just look.",
  "Great museums were enjoyed for centuries without WiFi.",
];

// =============================================================================
// TIER DETERMINATION
// =============================================================================

/**
 * Determine the reliability tier from connectivity + tour readiness.
 */
export function determineTier(
  connectivity: ConnectivityInfo,
  tourReadiness: TourReadiness | null,
): ReliabilityTier {
  const { state } = connectivity;

  if (state === "online") return "full";

  if (state === "slow" || state === "intermittent") return "degraded";

  // Offline
  if (tourReadiness && tourReadiness.hasBundle && tourReadiness.stopsWithText > 0) {
    return "offline_ready";
  }

  return "offline_bare";
}

// =============================================================================
// CAPABILITIES FROM TIER
// =============================================================================

/**
 * Compute capabilities from reliability tier and tour readiness.
 */
export function computeCapabilities(
  tier: ReliabilityTier,
  tourReadiness: TourReadiness | null,
): ReliabilityCapabilities {
  switch (tier) {
    case "full":
      return {
        canPlayAudio: true,
        canNavigate: true,
        canReadText: true,
        canAskQuestions: true,
        canGenerateTour: true,
        canShare: true,
        canSubmitFeedback: true,
        canViewFloorPlan: true,
        canPlayWalking: true,
        preferCache: false,
        queueWrites: false,
      };

    case "degraded":
      return {
        canPlayAudio: true,
        canNavigate: true,
        canReadText: true,
        canAskQuestions: true, // Still works, just slower
        canGenerateTour: true,
        canShare: true,
        canSubmitFeedback: true,
        canViewFloorPlan: true,
        canPlayWalking: true,
        preferCache: true,     // Prefer cached data for speed
        queueWrites: true,     // Queue non-critical writes
      };

    case "offline_ready":
      return {
        canPlayAudio: tourReadiness?.stopsWithAudio ? tourReadiness.stopsWithAudio > 0 : false,
        canNavigate: true,
        canReadText: true,
        canAskQuestions: false,
        canGenerateTour: false,
        canShare: false,
        canSubmitFeedback: true, // Queued
        canViewFloorPlan: tourReadiness?.hasFloorPlans ?? false,
        canPlayWalking: tourReadiness?.stopsWithAudio ? tourReadiness.stopsWithAudio > 0 : false,
        preferCache: true,
        queueWrites: true,
      };

    case "offline_bare":
      return {
        canPlayAudio: false,
        canNavigate: false,
        canReadText: false,
        canAskQuestions: false,
        canGenerateTour: false,
        canShare: false,
        canSubmitFeedback: true, // Queued
        canViewFloorPlan: false,
        canPlayWalking: false,
        preferCache: true,
        queueWrites: true,
      };
  }
}

// =============================================================================
// STATUS MESSAGES
// =============================================================================

/**
 * Generate a calm, human-readable status message for the current tier.
 */
export function getStatusMessage(
  tier: ReliabilityTier,
  tourReadiness: TourReadiness | null,
): string {
  switch (tier) {
    case "full":
      return "";

    case "degraded":
      return "Connection is a bit slow — your tour continues from saved data.";

    case "offline_ready": {
      const audioCount = tourReadiness?.stopsWithAudio ?? 0;
      if (audioCount > 0) {
        return `You're offline, but your tour is saved. ${audioCount} stops ready to play.`;
      }
      return "You're offline. Your tour text and directions are available.";
    }

    case "offline_bare":
      return "You're offline and no tour is saved. Connect to WiFi to start exploring.";
  }
}

// =============================================================================
// RELIABILITY ENGINE
// =============================================================================

/**
 * The main reliability mode engine.
 *
 * Usage:
 *   const engine = new ReliabilityEngine();
 *   engine.subscribe((state) => updateUI(state));
 *   engine.setTourReadiness({ hasBundle: true, ... });
 *   const result = await engine.fetchWithFallback('/api/tour/123', cachedTour);
 */
export class ReliabilityEngine {
  private tier: ReliabilityTier = "full";
  private previousTier: ReliabilityTier | null = null;
  private tierChangedAt: Date = new Date();
  private connectivity: ConnectivityInfo = {
    state: "online",
    latencyMs: null,
    lastOnlineAt: new Date(),
    isMetered: false,
    effectiveType: null,
  };
  private tourReadiness: TourReadiness | null = null;
  private listeners = new Set<ReliabilityListener>();
  private connectivityUnsub: (() => void) | null = null;

  /**
   * Start monitoring. Call this once when the app/page loads.
   * Pass the ConnectivityMonitor's subscribe function.
   */
  start(subscribe: (cb: (info: ConnectivityInfo) => void) => () => void): void {
    this.connectivityUnsub = subscribe((info) => {
      this.connectivity = info;
      this.recalculate();
    });
  }

  /**
   * Stop monitoring and clean up.
   */
  stop(): void {
    this.connectivityUnsub?.();
    this.connectivityUnsub = null;
    this.listeners.clear();
  }

  /**
   * Update tour-specific readiness (call when a tour loads or bundle status changes).
   */
  setTourReadiness(readiness: TourReadiness | null): void {
    this.tourReadiness = readiness;
    this.recalculate();
  }

  /**
   * Subscribe to reliability state changes.
   */
  subscribe(listener: ReliabilityListener): () => void {
    this.listeners.add(listener);
    // Immediately emit current state
    listener(this.getState());
    return () => this.listeners.delete(listener);
  }

  /**
   * Get current state snapshot.
   */
  getState(): ReliabilityState {
    return {
      tier: this.tier,
      previousTier: this.previousTier,
      tierChangedAt: this.tierChangedAt,
      connectivity: this.connectivity,
      capabilities: computeCapabilities(this.tier, this.tourReadiness),
      tourReadiness: this.tourReadiness,
      statusMessage: getStatusMessage(this.tier, this.tourReadiness),
      justTransitioned: this.previousTier !== null && this.previousTier !== this.tier,
      encouragement: this.tier === "offline_ready" || this.tier === "offline_bare"
        ? OFFLINE_ENCOURAGEMENTS[Math.floor(Math.random() * OFFLINE_ENCOURAGEMENTS.length)]
        : null,
    };
  }

  /**
   * Get the appropriate API timeout for the current tier.
   */
  getApiTimeout(): number {
    return this.tier === "degraded" ? DEGRADED_API_TIMEOUT_MS : NORMAL_API_TIMEOUT_MS;
  }

  /**
   * Fetch with fallback chain:
   *   1. Cache (if preferCache or offline)
   *   2. Live API (with timeout)
   *   3. Stale cache (if API fails)
   *   4. Structured fallback
   */
  async fetchWithFallback<T>(opts: {
    /** API URL to fetch */
    url: string;
    /** Fetch init options */
    fetchInit?: RequestInit;
    /** Cached data (if available) */
    cached?: { data: T; cachedAt: Date };
    /** Structured fallback if nothing else works */
    fallback: T;
    /** Whether this is a critical request (affects timeout) */
    critical?: boolean;
  }): Promise<FallbackResult<T>> {
    const { url, fetchInit, cached, fallback, critical } = opts;
    const caps = computeCapabilities(this.tier, this.tourReadiness);

    // STEP 1: If offline, return cache or fallback immediately
    if (this.tier === "offline_ready" || this.tier === "offline_bare") {
      if (cached) {
        const age = Date.now() - cached.cachedAt.getTime();
        return {
          data: cached.data,
          source: age > STALE_THRESHOLD_MS ? "stale_cache" : "cache",
          latencyMs: 0,
          shouldRefresh: true,
          warning: age > STALE_THRESHOLD_MS ? "Using saved data (may be outdated)" : undefined,
        };
      }
      return {
        data: fallback,
        source: "fallback",
        latencyMs: 0,
        shouldRefresh: true,
        warning: "No saved data available — showing limited content",
      };
    }

    // STEP 2: If degraded + preferCache + have cache, return cache first
    if (caps.preferCache && cached) {
      const age = Date.now() - cached.cachedAt.getTime();
      if (age < STALE_THRESHOLD_MS) {
        // Fresh cache — return immediately, refresh in background
        this.backgroundRefresh(url, fetchInit).catch(() => {});
        return {
          data: cached.data,
          source: "cache",
          latencyMs: 0,
          shouldRefresh: false, // background refresh handles it
        };
      }
    }

    // STEP 3: Try live API
    const timeout = critical ? NORMAL_API_TIMEOUT_MS : this.getApiTimeout();
    const start = Date.now();

    try {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), timeout);

      const response = await fetch(url, {
        ...fetchInit,
        signal: controller.signal,
      });

      clearTimeout(timer);

      if (!response.ok) {
        throw new Error(`HTTP ${response.status}`);
      }

      const data = await response.json() as T;
      const latencyMs = Date.now() - start;

      return {
        data,
        source: "live",
        latencyMs,
        shouldRefresh: false,
      };
    } catch {
      // API failed — fall back to cache
      if (cached) {
        const age = Date.now() - cached.cachedAt.getTime();
        return {
          data: cached.data,
          source: age > STALE_THRESHOLD_MS ? "stale_cache" : "cache",
          latencyMs: Date.now() - start,
          shouldRefresh: true,
          warning: "Couldn't reach the server — using your saved data",
        };
      }

      return {
        data: fallback,
        source: "fallback",
        latencyMs: Date.now() - start,
        shouldRefresh: true,
        warning: "Couldn't connect — showing limited content",
      };
    }
  }

  // ── Internal ──────────────────────────────────────────────────────────

  private recalculate(): void {
    const newTier = determineTier(this.connectivity, this.tourReadiness);

    if (newTier !== this.tier) {
      this.previousTier = this.tier;
      this.tier = newTier;
      this.tierChangedAt = new Date();
    }

    this.emit();
  }

  private emit(): void {
    const state = this.getState();
    this.listeners.forEach((l) => {
      try { l(state); } catch { /* listeners must not crash engine */ }
    });
  }

  private async backgroundRefresh(url: string, init?: RequestInit): Promise<void> {
    try {
      await fetch(url, {
        ...init,
        signal: AbortSignal.timeout(NORMAL_API_TIMEOUT_MS),
      });
    } catch {
      // Silent — background refresh is best-effort
    }
  }
}

// =============================================================================
// SINGLETON
// =============================================================================

let engine: ReliabilityEngine | null = null;

export function getReliabilityEngine(): ReliabilityEngine {
  if (!engine) {
    engine = new ReliabilityEngine();
  }
  return engine;
}
