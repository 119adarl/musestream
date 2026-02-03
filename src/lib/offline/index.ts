/**
 * =============================================================================
 * OFFLINE-FIRST SYSTEM
 * =============================================================================
 * 
 * PRINCIPLE: The app should NEVER break.
 * 
 * Components:
 * 
 * 1. CONNECTIVITY MONITOR
 *    - Tracks online/offline/slow/intermittent states
 *    - Respects data saver mode
 *    - Provides reliable connection info
 * 
 * 2. OFFLINE CACHE (IndexedDB)
 *    - Tours, stops, audio, images
 *    - Automatic cleanup of old data
 *    - Size-aware caching
 * 
 * 3. PREFETCH SERVICE
 *    - Proactively caches upcoming stops
 *    - Respects connection quality
 *    - Battery and data-aware
 * 
 * 4. OFFLINE MESSAGING
 *    - Calm, clear communication
 *    - Multi-language support
 *    - What works, what's limited
 * 
 * Usage:
 * 
 *   import { 
 *     getConnectivityMonitor,
 *     getOfflineCache,
 *     getPrefetchService,
 *     getOfflineMessaging
 *   } from '@/lib/offline';
 * 
 *   // Monitor connectivity
 *   const monitor = getConnectivityMonitor();
 *   monitor.subscribe((info) => {
 *     console.log('Connection:', info.state);
 *   });
 * 
 *   // Cache a tour
 *   const cache = getOfflineCache();
 *   await cache.cacheTour(tour);
 * 
 *   // Prefetch upcoming stops
 *   const prefetch = getPrefetchService();
 *   await prefetch.prefetchUpcoming(tour, currentStopIndex);
 * 
 *   // Get offline messaging
 *   const messaging = getOfflineMessaging();
 *   messaging.setLanguage('es');
 *   const status = messaging.generateOfflineStatus(capabilities);
 */

// Types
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

// Connectivity
export {
  ConnectivityMonitor,
  getConnectivityMonitor,
} from "./connectivity";

// Cache
export {
  OfflineCache,
  getOfflineCache,
} from "./cache";

// Prefetch
export {
  PrefetchService,
  getPrefetchService,
} from "./prefetch";

// Messaging
export {
  OfflineMessaging,
  getOfflineMessaging,
} from "./messaging";
