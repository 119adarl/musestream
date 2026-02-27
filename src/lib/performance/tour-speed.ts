/**
 * =============================================================================
 * TOUR SPEED OPTIMIZER — Sub-8-second start-to-first-audio pipeline
 * =============================================================================
 *
 * The critical path from "Start Tour" to first audio:
 *   1. Museum data sync (skip if cached)        → 0-2s
 *   2. Tour plan generation (LLM)               → 2-5s
 *   3. Script writing for stop 1                 → 1-2s
 *   4. TTS synthesis for stop 1                  → 1-3s
 *   5. Audio playback begins                     → immediate
 *
 * Optimization strategies:
 *   A. STREAMING PIPELINE: Start TTS for stop 1 while stops 2-N still generate
 *   B. PRE-COMPUTATION: Sync museum data during preference questions
 *   C. TEMPLATE CACHING: Cache plans for popular museums
 *   D. PERCEIVED SPEED: Show tour preview immediately, play warmup audio
 *   E. AUDIO PREFETCH: TTS for next 2 stops generated in background
 */

// =============================================================================
// TYPES
// =============================================================================

export type PipelineStage =
  | "museum_sync"
  | "plan_generation"
  | "script_writing"
  | "tts_synthesis"
  | "audio_ready"
  | "playing";

export interface PipelineMetrics {
  /** When the pipeline started (ms since epoch) */
  startedAt: number;
  /** Time spent in each stage (ms) */
  stageDurations: Partial<Record<PipelineStage, number>>;
  /** Total elapsed time from start to first audio (ms) */
  totalToFirstAudioMs: number | null;
  /** Whether museum data was pre-cached */
  museumDataCached: boolean;
  /** Whether a template was used */
  templateUsed: boolean;
  /** Whether streaming pipeline was used */
  streamingUsed: boolean;
}

export interface StreamingPipelineState {
  /** Current active stage */
  currentStage: PipelineStage;
  /** Stops that have completed script writing */
  scriptedStops: number;
  /** Stops that have completed TTS */
  synthesizedStops: number;
  /** Total stops in the tour */
  totalStops: number;
  /** Whether stop 1 audio is ready to play */
  firstStopReady: boolean;
  /** Accumulated metrics */
  metrics: PipelineMetrics;
}

// =============================================================================
// PERFORMANCE BUDGETS
// =============================================================================

export const TOUR_SPEED_BUDGETS = {
  /** Maximum time from "Start Tour" to first audio (ms) */
  startToFirstAudioMs: 8000,
  /** Maximum time for museum data sync (ms) */
  museumSyncMs: 2000,
  /** Maximum time for plan generation (ms) */
  planGenerationMs: 5000,
  /** Maximum time for stop 1 script (ms) */
  firstStopScriptMs: 2000,
  /** Maximum time for stop 1 TTS (ms) */
  firstStopTtsMs: 3000,
  /** Maximum total tour generation (ms) */
  totalGenerationMs: 15000,
} as const;

// =============================================================================
// PIPELINE TRACKER
// =============================================================================

/**
 * Tracks pipeline execution time and enforces budgets.
 */
export class PipelineTracker {
  private state: StreamingPipelineState;
  private stageStartTimes = new Map<PipelineStage, number>();

  constructor(totalStops: number = 10) {
    this.state = {
      currentStage: "museum_sync",
      scriptedStops: 0,
      synthesizedStops: 0,
      totalStops,
      firstStopReady: false,
      metrics: {
        startedAt: Date.now(),
        stageDurations: {},
        totalToFirstAudioMs: null,
        museumDataCached: false,
        templateUsed: false,
        streamingUsed: false,
      },
    };
  }

  /**
   * Record the start of a pipeline stage.
   */
  startStage(stage: PipelineStage): void {
    this.state.currentStage = stage;
    this.stageStartTimes.set(stage, Date.now());
  }

  /**
   * Record the completion of a pipeline stage.
   */
  completeStage(stage: PipelineStage): number {
    const startTime = this.stageStartTimes.get(stage);
    const duration = startTime ? Date.now() - startTime : 0;
    this.state.metrics.stageDurations[stage] = duration;
    return duration;
  }

  /**
   * Mark that the first stop's audio is ready.
   */
  markFirstStopReady(): void {
    this.state.firstStopReady = true;
    this.state.metrics.totalToFirstAudioMs = Date.now() - this.state.metrics.startedAt;
  }

  /**
   * Record a stop completing script writing.
   */
  recordStopScripted(): void {
    this.state.scriptedStops++;
  }

  /**
   * Record a stop completing TTS synthesis.
   */
  recordStopSynthesized(): void {
    this.state.synthesizedStops++;
  }

  /**
   * Check if the pipeline is within the speed budget.
   */
  isWithinBudget(): boolean {
    const elapsed = Date.now() - this.state.metrics.startedAt;
    return elapsed <= TOUR_SPEED_BUDGETS.startToFirstAudioMs;
  }

  /**
   * Get elapsed time since pipeline start.
   */
  elapsedMs(): number {
    return Date.now() - this.state.metrics.startedAt;
  }

  /**
   * Get the full pipeline state (for UI display).
   */
  getState(): StreamingPipelineState {
    return { ...this.state };
  }

  /**
   * Get final metrics.
   */
  getMetrics(): PipelineMetrics {
    return { ...this.state.metrics };
  }
}

// =============================================================================
// PRE-COMPUTATION — Warm caches during preference questions
// =============================================================================

const precomputePromises = new Map<string, Promise<void>>();

/**
 * Pre-fetch museum data while the user answers preference questions.
 * Returns immediately; the fetch runs in background.
 */
export function precomputeMuseumData(museumId: string): void {
  if (precomputePromises.has(museumId)) return;

  const promise = fetch(`/api/museum/${museumId}/sync`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ background: true }),
  })
    .then(() => {})
    .catch(() => {})
    .finally(() => {
      precomputePromises.delete(museumId);
    });

  precomputePromises.set(museumId, promise);
}

/**
 * Check if museum data has been pre-computed.
 */
export function isMuseumPrecomputed(museumId: string): boolean {
  return !precomputePromises.has(museumId);
}

// =============================================================================
// TOUR TEMPLATE CACHE — reuse plans for popular museums
// =============================================================================

export interface TourTemplate {
  museumId: string;
  /** Hash of preferences that generated this template */
  preferencesHash: string;
  /** The generated visit plan (without personalization) */
  planSkeleton: unknown;
  /** When the template was created */
  createdAt: number;
  /** Number of times this template was used */
  useCount: number;
}

const templateCache = new Map<string, TourTemplate>();

/**
 * Build a cache key from museum ID + preferences.
 */
export function buildTemplateKey(museumId: string, preferences: Record<string, unknown> = {}): string {
  const sortedEntries = Object.entries(preferences).sort(([a], [b]) => a.localeCompare(b));
  return `${museumId}:${JSON.stringify(sortedEntries)}`;
}

/**
 * Store a tour template for reuse.
 */
export function cacheTourTemplate(
  museumId: string,
  preferences: Record<string, unknown>,
  planSkeleton: unknown,
): void {
  const key = buildTemplateKey(museumId, preferences);
  templateCache.set(key, {
    museumId,
    preferencesHash: key,
    planSkeleton,
    createdAt: Date.now(),
    useCount: 0,
  });
}

/**
 * Look up a cached tour template.
 */
export function getCachedTemplate(
  museumId: string,
  preferences: Record<string, unknown> = {},
): TourTemplate | null {
  const key = buildTemplateKey(museumId, preferences);
  const template = templateCache.get(key);
  if (!template) return null;

  const ageMs = Date.now() - template.createdAt;
  const MAX_AGE_MS = 7 * 24 * 60 * 60 * 1000;
  if (ageMs > MAX_AGE_MS) {
    templateCache.delete(key);
    return null;
  }

  template.useCount++;
  return template;
}

// =============================================================================
// WARMUP AUDIO — Short clip played while tour generates
// =============================================================================

export interface WarmupClip {
  language: string;
  text: string;
  durationSec: number;
}

export const WARMUP_CLIPS: Record<string, WarmupClip> = {
  en: {
    language: "en",
    text: "Let me prepare your tour. This will just take a moment.",
    durationSec: 3,
  },
  es: {
    language: "es",
    text: "Déjame preparar tu recorrido. Solo tomará un momento.",
    durationSec: 3,
  },
  he: {
    language: "he",
    text: "תן לי להכין את הסיור שלך. זה ייקח רק רגע.",
    durationSec: 3,
  },
};

/**
 * Get the warmup clip text for a language.
 */
export function getWarmupClip(language: string): WarmupClip {
  return WARMUP_CLIPS[language] || WARMUP_CLIPS.en;
}

// =============================================================================
// AUDIO PREFETCH STRATEGY
// =============================================================================

export interface PrefetchStrategy {
  /** How many stops ahead to prefetch */
  lookahead: number;
  /** Max concurrent prefetch requests */
  maxConcurrent: number;
  /** Only prefetch on WiFi */
  wifiOnly: boolean;
}

export const DEFAULT_PREFETCH_STRATEGY: PrefetchStrategy = {
  lookahead: 2,
  maxConcurrent: 1,
  wifiOnly: false,
};

/**
 * Determine which stops should be prefetched based on current position.
 */
export function getStopsToPrefetch(
  currentIndex: number,
  totalStops: number,
  strategy: PrefetchStrategy = DEFAULT_PREFETCH_STRATEGY,
): number[] {
  const indices: number[] = [];
  for (let i = 1; i <= strategy.lookahead; i++) {
    const idx = currentIndex + i;
    if (idx < totalStops) indices.push(idx);
  }
  return indices;
}
