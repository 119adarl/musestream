/**
 * =============================================================================
 * MEMORY MANAGER — Audio, image, and state cleanup
 * =============================================================================
 *
 * Prevents memory leaks in long-running tours by:
 *   1. Revoking blob URLs after audio playback
 *   2. Clearing audio buffers for old stops
 *   3. Unloading images for non-visible stops
 *   4. Cleaning up state on navigation away
 *   5. Limiting concurrent resource loads
 */

// =============================================================================
// AUDIO CLEANUP
// =============================================================================

export interface AudioCleanupConfig {
  /** Keep audio buffers for this many stops behind current */
  keepBehindStops: number;
  /** Keep audio buffers for this many stops ahead */
  keepAheadStops: number;
  /** Maximum total cached audio buffers */
  maxCachedBuffers: number;
}

export const DEFAULT_AUDIO_CLEANUP: AudioCleanupConfig = {
  keepBehindStops: 1,
  keepAheadStops: 2,
  maxCachedBuffers: 5,
};

/**
 * Track active blob URLs for revocation.
 */
export class BlobUrlTracker {
  private urls = new Map<string, { url: string; createdAt: number }>();

  /**
   * Register a new blob URL.
   */
  register(stopId: string, url: string): void {
    const existing = this.urls.get(stopId);
    if (existing) {
      this.revoke(stopId);
    }
    this.urls.set(stopId, { url, createdAt: Date.now() });
  }

  /**
   * Revoke a specific blob URL.
   */
  revoke(stopId: string): void {
    const entry = this.urls.get(stopId);
    if (entry) {
      try {
        URL.revokeObjectURL(entry.url);
      } catch {
        // Already revoked or invalid
      }
      this.urls.delete(stopId);
    }
  }

  /**
   * Clean up blob URLs for stops outside the retention window.
   */
  cleanupForStopChange(
    currentIndex: number,
    stopIds: string[],
    config: AudioCleanupConfig = DEFAULT_AUDIO_CLEANUP,
  ): string[] {
    const revoked: string[] = [];
    const keepStart = Math.max(0, currentIndex - config.keepBehindStops);
    const keepEnd = Math.min(stopIds.length - 1, currentIndex + config.keepAheadStops);
    const keepSet = new Set(stopIds.slice(keepStart, keepEnd + 1));

    for (const [stopId] of this.urls) {
      if (!keepSet.has(stopId)) {
        this.revoke(stopId);
        revoked.push(stopId);
      }
    }

    return revoked;
  }

  /**
   * Revoke all tracked blob URLs (e.g., on unmount).
   */
  revokeAll(): string[] {
    const revoked: string[] = [];
    for (const [stopId] of this.urls) {
      this.revoke(stopId);
      revoked.push(stopId);
    }
    return revoked;
  }

  /**
   * Get count of active blob URLs.
   */
  get activeCount(): number {
    return this.urls.size;
  }
}

// =============================================================================
// IMAGE CLEANUP
// =============================================================================

export interface ImageCleanupConfig {
  /** Max concurrent image loads */
  maxConcurrentLoads: number;
  /** Keep images for this many stops around current */
  keepWindowStops: number;
}

export const DEFAULT_IMAGE_CLEANUP: ImageCleanupConfig = {
  maxConcurrentLoads: 3,
  keepWindowStops: 3,
};

/**
 * Track loaded images and manage the loading queue.
 */
export class ImageLoadManager {
  private loadedStops = new Set<string>();
  private activeLoads = 0;
  private config: ImageCleanupConfig;

  constructor(config: ImageCleanupConfig = DEFAULT_IMAGE_CLEANUP) {
    this.config = config;
  }

  /**
   * Check if an image load should proceed based on concurrency limits.
   */
  canLoad(): boolean {
    return this.activeLoads < this.config.maxConcurrentLoads;
  }

  /**
   * Record that an image load started.
   */
  startLoad(stopId: string): boolean {
    if (!this.canLoad()) return false;
    this.activeLoads++;
    return true;
  }

  /**
   * Record that an image load completed.
   */
  completeLoad(stopId: string): void {
    this.activeLoads = Math.max(0, this.activeLoads - 1);
    this.loadedStops.add(stopId);
  }

  /**
   * Determine which stop images should be unloaded.
   */
  getStopsToUnload(
    currentIndex: number,
    allStopIds: string[],
  ): string[] {
    const keepStart = Math.max(0, currentIndex - this.config.keepWindowStops);
    const keepEnd = Math.min(allStopIds.length - 1, currentIndex + this.config.keepWindowStops);
    const keepSet = new Set(allStopIds.slice(keepStart, keepEnd + 1));

    const toUnload: string[] = [];
    for (const stopId of this.loadedStops) {
      if (!keepSet.has(stopId)) {
        toUnload.push(stopId);
        this.loadedStops.delete(stopId);
      }
    }
    return toUnload;
  }

  /**
   * Get count of currently loaded images.
   */
  get loadedCount(): number {
    return this.loadedStops.size;
  }

  /**
   * Get count of active loads.
   */
  get pendingCount(): number {
    return this.activeLoads;
  }
}

// =============================================================================
// STATE CLEANUP — prevent leaks on navigation
// =============================================================================

export interface CleanupTask {
  name: string;
  cleanup: () => void;
}

/**
 * Registry for cleanup tasks that run when leaving the visit page.
 */
export class CleanupRegistry {
  private tasks: CleanupTask[] = [];

  /**
   * Register a cleanup task.
   */
  register(name: string, cleanup: () => void): void {
    this.tasks.push({ name, cleanup });
  }

  /**
   * Run all cleanup tasks (e.g., on unmount).
   */
  runAll(): { completed: string[]; failed: string[] } {
    const completed: string[] = [];
    const failed: string[] = [];

    for (const task of this.tasks) {
      try {
        task.cleanup();
        completed.push(task.name);
      } catch {
        failed.push(task.name);
      }
    }

    this.tasks = [];
    return { completed, failed };
  }

  /**
   * Get count of registered tasks.
   */
  get taskCount(): number {
    return this.tasks.length;
  }
}

// =============================================================================
// AUDIO CONTEXT MONITOR
// =============================================================================

export type AudioContextState = "running" | "suspended" | "closed" | "unknown";

/**
 * Monitor the Web Audio API AudioContext state.
 */
export function getAudioContextState(): AudioContextState {
  if (typeof window === "undefined") return "unknown";

  const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!AudioCtx) return "unknown";

  try {
    const ctx = new AudioCtx();
    const state = ctx.state as AudioContextState;
    ctx.close().catch(() => {});
    return state;
  } catch {
    return "unknown";
  }
}

// =============================================================================
// MEMORY USAGE ESTIMATION
// =============================================================================

export interface MemorySnapshot {
  /** Estimated audio cache size (bytes) */
  audioCacheBytes: number;
  /** Number of active blob URLs */
  activeBlobUrls: number;
  /** Number of loaded images */
  loadedImages: number;
  /** Pending cleanup tasks */
  pendingCleanupTasks: number;
  /** JS heap size if available (bytes) */
  jsHeapSize: number | null;
}

/**
 * Take a memory snapshot (approximate).
 */
export function takeMemorySnapshot(
  blobTracker: BlobUrlTracker,
  imageManager: ImageLoadManager,
  cleanupRegistry: CleanupRegistry,
): MemorySnapshot {
  let jsHeapSize: number | null = null;

  if (typeof performance !== "undefined" && "memory" in performance) {
    const mem = (performance as unknown as { memory: { usedJSHeapSize: number } }).memory;
    jsHeapSize = mem.usedJSHeapSize;
  }

  return {
    audioCacheBytes: blobTracker.activeCount * 500_000,
    activeBlobUrls: blobTracker.activeCount,
    loadedImages: imageManager.loadedCount,
    pendingCleanupTasks: cleanupRegistry.taskCount,
    jsHeapSize,
  };
}
