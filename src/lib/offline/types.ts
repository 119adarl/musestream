/**
 * =============================================================================
 * OFFLINE-FIRST SYSTEM - Types
 * =============================================================================
 * 
 * Principle: The app should NEVER break.
 * 
 * - Cache aggressively
 * - Degrade gracefully
 * - Communicate calmly
 */

// =============================================================================
// CONNECTIVITY STATE
// =============================================================================

export type ConnectivityState = 
  | "online"           // Full connectivity
  | "slow"             // Connected but slow (> 2s latency)
  | "intermittent"     // Flaky connection
  | "offline";         // No connection

export interface ConnectivityInfo {
  state: ConnectivityState;
  /** Estimated latency in ms */
  latencyMs: number | null;
  /** Last time we had full connectivity */
  lastOnlineAt: Date | null;
  /** Whether we're on metered connection (mobile data) */
  isMetered: boolean;
  /** Effective connection type */
  effectiveType: "slow-2g" | "2g" | "3g" | "4g" | null;
}

// =============================================================================
// CACHE TYPES
// =============================================================================

export interface CachedItem<T> {
  data: T;
  cachedAt: Date;
  expiresAt: Date | null;
  version: string;
  source: "api" | "prefetch" | "offline_generation";
}

export interface CacheStats {
  totalItems: number;
  totalSizeBytes: number;
  oldestItem: Date | null;
  hitRate: number;
  missRate: number;
}

// =============================================================================
// TOUR CACHE
// =============================================================================

export interface CachedStop {
  stopId: string;
  title: string;
  /** Plain text for display */
  description: string;
  /** SSML for TTS (if available) */
  ssml: string | null;
  /** Pre-generated audio blob URL */
  audioUrl: string | null;
  /** Audio duration in seconds */
  audioDurationSeconds: number | null;
  /** Section/gallery hint */
  sectionHint: string;
  /** Walking directions from previous stop */
  walkingDirections: string | null;
  /** Image URL (cached separately) */
  imageUrl: string | null;
  /** Q&A context for this stop */
  qaContext: string | null;
}

export interface CachedTour {
  tourId: string;
  museumId: string;
  themeName: string;
  themeQuestion: string;
  stops: CachedStop[];
  /** Total estimated duration */
  estimatedDurationMin: number;
  /** Opening narration */
  openingScript: string;
  openingAudioUrl: string | null;
  /** Closing narration */
  closingScript: string;
  closingAudioUrl: string | null;
  /** Cached at timestamp */
  cachedAt: Date;
}

// =============================================================================
// OFFLINE CAPABILITIES
// =============================================================================

export interface OfflineCapabilities {
  /** Can continue the current tour */
  canContinueTour: boolean;
  /** Can play audio for current stop */
  canPlayCurrentStop: boolean;
  /** Number of upcoming stops with cached audio */
  cachedStopsAhead: number;
  /** Can answer questions (limited to cached context) */
  canAnswerQuestions: boolean;
  /** Can use navigation */
  canNavigate: boolean;
  /** Can generate new tours (no - requires API) */
  canGenerateTour: boolean;
  /** Specific features that are limited */
  limitedFeatures: LimitedFeature[];
}

export interface LimitedFeature {
  feature: string;
  reason: string;
  /** Calm message to show user */
  userMessage: string;
}

// =============================================================================
// PREFETCH STRATEGY
// =============================================================================

export interface PrefetchConfig {
  /** Number of stops ahead to prefetch audio */
  stopsAhead: number;
  /** Whether to prefetch on metered connections */
  prefetchOnMetered: boolean;
  /** Max prefetch size in MB */
  maxPrefetchSizeMB: number;
  /** Whether to prefetch images */
  prefetchImages: boolean;
}

export const DEFAULT_PREFETCH_CONFIG: PrefetchConfig = {
  stopsAhead: 3,
  prefetchOnMetered: false, // Respect data usage
  maxPrefetchSizeMB: 50,
  prefetchImages: true,
};

// =============================================================================
// SYNC STATE
// =============================================================================

export interface SyncState {
  /** Last successful sync */
  lastSyncAt: Date | null;
  /** Pending actions to sync */
  pendingActions: PendingAction[];
  /** Whether sync is in progress */
  isSyncing: boolean;
  /** Sync error if any */
  syncError: string | null;
}

export interface PendingAction {
  id: string;
  type: "question_asked" | "stop_visited" | "tour_completed" | "feedback";
  payload: Record<string, unknown>;
  createdAt: Date;
  retryCount: number;
}
