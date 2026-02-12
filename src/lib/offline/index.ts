/**
 * =============================================================================
 * OFFLINE-FIRST SYSTEM
 * =============================================================================
 *
 * PRINCIPLE: Zero network requests during an active tour.
 *
 * Components:
 *
 * 1. SERVICE WORKER (Workbox 7)
 *    - Asset caching: StaleWhileRevalidate for app shell
 *    - Audio caching: CacheFirst for pre-downloaded tour audio
 *    - Background sync: Queued analytics replayed on reconnect
 *
 * 2. TOUR DATABASE (Dexie.js IndexedDB)
 *    - Versioned schema with Dexie migrations
 *    - Stores: tours, stops, audio, images, floorPlans, analyticsQueue
 *    - Differential updates via content hashing per stop
 *
 * 3. DOWNLOAD MANAGER
 *    - Pre-downloads entire tour: metadata → audio → images → floor plans
 *    - Audio compression: 320kbps MP3 → 64kbps Opus (~5× savings)
 *    - Progress tracking with phase-level granularity
 *    - Resumable and cancellable downloads
 *
 * 4. CONNECTIVITY MONITOR
 *    - Tracks online/offline/slow/intermittent states
 *    - Provides reliable connection info via subscriber pattern
 *
 * 5. BACKGROUND SYNC
 *    - Analytics events queued in IndexedDB
 *    - Replayed in FIFO order on reconnect
 *    - Max 24h retention, exponential backoff
 *
 * 6. GRACEFUL DEGRADATION
 *    - Feature gates: Q&A disabled, audio/nav available offline
 *    - Reactive — features unlock when online again
 *
 * 7. FLOOR PLAN STORE
 *    - Static SVG floor plans cached in IndexedDB + SW cache
 *    - No Google Maps tiles needed
 *
 * 8. RELIABILITY MODE (new)
 *    - Tier-based state machine: full → degraded → offline_ready → offline_bare
 *    - API fallback chain: cache → live → stale_cache → structured fallback
 *    - Tour never stops because of a network issue
 *
 * 9. PREFETCH BUNDLE (new)
 *    - Atomic tour download with manifest + integrity checks
 *    - Selective invalidation via content hashing
 *    - Storage budget enforcement
 *
 * 10. CACHE STRATEGY (new)
 *     - Tiered staleness: hot → warm → stale → expired
 *     - LRU eviction with warm/cold tour pinning
 *     - 500MB default storage budget
 *
 * Target: 50-100MB per tour, 95% cellular data reduction.
 */

// ─── Types ───────────────────────────────────────────────────────────────────
export type {
  ConnectivityState,
  ConnectivityInfo,
  CachedItem,
  CachedTour,
  CachedStop,
  CacheStats,
  OfflineCapabilities,
  LimitedFeature,
  PrefetchConfig,
  SyncState,
  PendingAction,
} from "./types";

export { DEFAULT_PREFETCH_CONFIG } from "./types";

// ─── Connectivity ────────────────────────────────────────────────────────────
export { ConnectivityMonitor, getConnectivityMonitor } from "./connectivity";

// ─── Legacy Cache (backward compat) ─────────────────────────────────────────
export { OfflineCache, getOfflineCache } from "./cache";

// ─── Prefetch ────────────────────────────────────────────────────────────────
export { PrefetchService, getPrefetchService } from "./prefetch";

// ─── Messaging ───────────────────────────────────────────────────────────────
export { OfflineMessaging, getOfflineMessaging } from "./messaging";

// ─── Tour Database (Dexie.js) ────────────────────────────────────────────────
export {
  getTourDb,
  estimateTourSize,
  checkStorageAvailability,
  getOfflineStorageStats,
  type OfflineTour,
  type OfflineStop,
  type OfflineAudio,
  type OfflineFloorPlan,
  type OfflineImage,
  type QueuedAnalyticsEvent,
  type DownloadProgress,
} from "./tour-db";

// ─── Download Manager ────────────────────────────────────────────────────────
export {
  TourDownloadManager,
  getTourDownloadManager,
  type DownloadOptions,
  type DownloadProgressInfo,
  type DownloadResult,
} from "./download-manager";

// ─── Audio Compression ──────────────────────────────────────────────────────
export {
  compressAudio,
  isOpusSupported,
  type CompressionResult,
} from "./audio-compressor";

// ─── Background Sync ────────────────────────────────────────────────────────
export {
  AnalyticsSyncManager,
  getAnalyticsSyncManager,
} from "./background-sync";

// ─── Graceful Degradation ───────────────────────────────────────────────────
export {
  computeDegradationState,
  getOfflineSummary,
  type DegradationState,
  type FeatureGate,
  type FeatureStatus,
} from "./graceful-degradation";

// ─── Floor Plan Store ───────────────────────────────────────────────────────
export {
  getOfflineFloorPlan,
  getMuseumFloorPlans,
  cacheFloorPlan,
  loadFloorPlan,
  generatePlaceholderFloorPlan,
  type FloorPlanMarker,
  type FloorPlanData,
} from "./floor-plan-store";

// ─── Service Worker Registration ────────────────────────────────────────────
export {
  registerServiceWorker,
  applyServiceWorkerUpdate,
  getSWCacheStats,
  isServiceWorkerActive,
} from "./sw-registration";

// ─── Reliability Mode (low-connectivity orchestrator) ───────────────────────
export {
  ReliabilityEngine,
  getReliabilityEngine,
  determineTier,
  computeCapabilities,
  getStatusMessage,
  STALE_THRESHOLD_MS,
  EXPIRED_THRESHOLD_MS,
  DEGRADED_API_TIMEOUT_MS,
  NORMAL_API_TIMEOUT_MS,
  type ReliabilityTier,
  type ReliabilityCapabilities,
  type TourReadiness,
  type ReliabilityState,
  type FallbackResult,
  type ReliabilityListener,
} from "./reliability-mode";

// ─── Prefetch Bundle (atomic offline download) ──────────────────────────────
export {
  BundleManager,
  getBundleManager,
  buildManifest,
  simpleHash,
  DEFAULT_MAX_BUNDLE_SIZE,
  type BundleResource,
  type BundleManifest,
  type BundleStatus,
  type BundleProgress,
  type BundleBuildOptions,
  type BundleStopInput,
} from "./prefetch-bundle";

// ─── Cache Strategy (tiered staleness + LRU) ───────────────────────────────
export {
  CacheStore,
  getCacheStore,
  determineFreshness,
  shouldRevalidate,
  shouldShowWarning,
  DEFAULT_CACHE_CONFIG,
  type CacheFreshness,
  type CacheEntry,
  type CacheLookup,
  type CacheStrategyStats,
  type CacheStrategyConfig,
} from "./cache-strategy";
