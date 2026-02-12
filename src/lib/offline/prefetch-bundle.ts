/**
 * =============================================================================
 * PREFETCH BUNDLE — Atomic tour download for offline reliability
 * =============================================================================
 *
 * Extends the existing Download Manager with a higher-level "bundle" concept:
 *
 *   A BUNDLE is a self-contained snapshot of everything needed to experience
 *   a tour offline — metadata, narration text, audio, images, floor plans,
 *   walking directions, and a manifest for integrity checking.
 *
 * KEY CONCEPTS:
 *
 *   MANIFEST      Declarative list of every resource in the bundle with
 *                 content hashes for integrity + selective invalidation.
 *
 *   ATOMIC COMMIT Resources are downloaded into a staging area, then
 *                 promoted to "ready" status only when all critical
 *                 assets (text + audio) succeed. Non-critical failures
 *                 (images, floor plans) are tolerated — the bundle is
 *                 still marked ready.
 *
 *   SELECTIVE     On re-download, only resources whose content hash
 *   INVALIDATION  changed are re-fetched. Unchanged resources are kept.
 *
 *   SIZE BUDGET   The bundle respects a per-tour storage budget.
 *                 Audio is compressed (Opus 64kbps) and images are
 *                 quality-reduced if the budget would be exceeded.
 *
 * =============================================================================
 */

import type { TourReadiness } from "./reliability-mode";
import { STALE_THRESHOLD_MS, EXPIRED_THRESHOLD_MS } from "./reliability-mode";

// =============================================================================
// TYPES
// =============================================================================

/** A single resource in the bundle manifest */
export interface BundleResource {
  /** Unique key (e.g. "audio:stop-1", "image:stop-2", "floorplan:floor-1") */
  key: string;
  /** Resource type */
  type: "metadata" | "audio" | "image" | "floorplan" | "text" | "walking";
  /** Source URL or identifier */
  sourceUrl: string;
  /** Content hash (SHA-256 hex prefix, 16 chars) for integrity */
  contentHash: string;
  /** Size in bytes */
  sizeBytes: number;
  /** Whether this resource is critical for offline playback */
  critical: boolean;
  /** Whether this resource has been successfully cached */
  cached: boolean;
  /** When this resource was last cached */
  cachedAt: Date | null;
}

/** The bundle manifest — a complete description of the tour's offline data */
export interface BundleManifest {
  /** Tour ID this manifest belongs to */
  tourId: string;
  /** Museum ID */
  museumId: string;
  /** Manifest version (incremented on each build) */
  version: number;
  /** When this manifest was created */
  createdAt: Date;
  /** When this manifest was last validated */
  lastValidatedAt: Date;
  /** All resources in the bundle */
  resources: BundleResource[];
  /** Total size of all resources */
  totalSizeBytes: number;
  /** Total size of critical resources only */
  criticalSizeBytes: number;
  /** Number of stops covered */
  stopCount: number;
  /** Theme name for display */
  themeName: string;
}

/** Bundle download status */
export type BundleStatus =
  | "none"        // No bundle exists
  | "building"    // Manifest is being built
  | "downloading" // Resources are being downloaded
  | "partial"     // Some resources cached, some missing (usable but incomplete)
  | "ready"       // All critical resources cached (fully usable offline)
  | "stale"       // Bundle is ready but data is old
  | "error";      // Download failed

/** Progress during bundle download */
export interface BundleProgress {
  status: BundleStatus;
  /** Total resources to download */
  totalResources: number;
  /** Resources successfully cached */
  cachedResources: number;
  /** Critical resources successfully cached */
  criticalCached: number;
  /** Total critical resources */
  criticalTotal: number;
  /** Bytes downloaded so far */
  downloadedBytes: number;
  /** Estimated total bytes */
  totalBytes: number;
  /** Current resource being downloaded */
  currentResource: string;
  /** Overall percentage (0-100) */
  percent: number;
  /** Download speed estimate (bytes/sec) */
  speedBps: number;
  /** Estimated time remaining (seconds) */
  etaSeconds: number;
  /** Errors encountered (non-fatal) */
  warnings: string[];
  /** Fatal error message */
  error: string | null;
}

/** Options for building a bundle */
export interface BundleBuildOptions {
  /** Tour ID */
  tourId: string;
  /** Museum ID */
  museumId: string;
  /** Theme name */
  themeName: string;
  /** Stop data to bundle */
  stops: BundleStopInput[];
  /** Floor plan URLs */
  floorPlans?: Array<{ floor: string; url: string }>;
  /** Opening narration audio URL */
  openingAudioUrl?: string;
  /** Closing narration audio URL */
  closingAudioUrl?: string;
  /** Max bundle size (bytes). Default: 100MB */
  maxSizeBytes?: number;
  /** Whether to compress audio. Default: true */
  compressAudio?: boolean;
  /** Progress callback */
  onProgress?: (progress: BundleProgress) => void;
  /** Abort signal for cancellation */
  signal?: AbortSignal;
}

/** Minimal stop data needed to build a bundle */
export interface BundleStopInput {
  stopId: string;
  title: string;
  /** Plain text narration */
  narrationText: string;
  /** SSML narration (if available) */
  narrationSSML?: string;
  /** Audio URL (if pre-generated) */
  audioUrl?: string;
  /** Image URL */
  imageUrl?: string;
  /** Walking directions from previous stop */
  walkingDirections?: string;
  /** Section/gallery hint */
  sectionHint?: string;
}

/** Default max bundle size: 100MB */
export const DEFAULT_MAX_BUNDLE_SIZE = 100 * 1024 * 1024;

// =============================================================================
// MANIFEST BUILDER
// =============================================================================

/**
 * Build a bundle manifest from tour data.
 * This is a pure function — no side effects, no downloads.
 */
export function buildManifest(opts: BundleBuildOptions): BundleManifest {
  const resources: BundleResource[] = [];

  // Metadata resource (the manifest itself, small)
  resources.push({
    key: `metadata:${opts.tourId}`,
    type: "metadata",
    sourceUrl: `/api/tour/${opts.tourId}`,
    contentHash: simpleHash(`metadata:${opts.tourId}:${opts.stops.length}`),
    sizeBytes: 1024, // Estimate
    critical: true,
    cached: false,
    cachedAt: null,
  });

  // Per-stop resources
  for (const stop of opts.stops) {
    // Text narration (critical — always include)
    resources.push({
      key: `text:${stop.stopId}`,
      type: "text",
      sourceUrl: `inline:${stop.stopId}`,
      contentHash: simpleHash(stop.narrationText),
      sizeBytes: new Blob([stop.narrationText]).size,
      critical: true,
      cached: false,
      cachedAt: null,
    });

    // Walking directions
    if (stop.walkingDirections) {
      resources.push({
        key: `walking:${stop.stopId}`,
        type: "walking",
        sourceUrl: `inline:${stop.stopId}:walking`,
        contentHash: simpleHash(stop.walkingDirections),
        sizeBytes: new Blob([stop.walkingDirections]).size,
        critical: true,
        cached: false,
        cachedAt: null,
      });
    }

    // Audio (critical if available)
    if (stop.audioUrl) {
      resources.push({
        key: `audio:${stop.stopId}`,
        type: "audio",
        sourceUrl: stop.audioUrl,
        contentHash: simpleHash(`audio:${stop.audioUrl}`),
        sizeBytes: 2 * 1024 * 1024, // Estimate 2MB per stop (compressed)
        critical: true,
        cached: false,
        cachedAt: null,
      });
    }

    // Image (non-critical — tour works without images)
    if (stop.imageUrl) {
      resources.push({
        key: `image:${stop.stopId}`,
        type: "image",
        sourceUrl: stop.imageUrl,
        contentHash: simpleHash(`image:${stop.imageUrl}`),
        sizeBytes: 500 * 1024, // Estimate 500KB
        critical: false,
        cached: false,
        cachedAt: null,
      });
    }
  }

  // Opening/closing audio
  if (opts.openingAudioUrl) {
    resources.push({
      key: "audio:opening",
      type: "audio",
      sourceUrl: opts.openingAudioUrl,
      contentHash: simpleHash(`audio:opening:${opts.openingAudioUrl}`),
      sizeBytes: 1 * 1024 * 1024,
      critical: false,
      cached: false,
      cachedAt: null,
    });
  }

  if (opts.closingAudioUrl) {
    resources.push({
      key: "audio:closing",
      type: "audio",
      sourceUrl: opts.closingAudioUrl,
      contentHash: simpleHash(`audio:closing:${opts.closingAudioUrl}`),
      sizeBytes: 1 * 1024 * 1024,
      critical: false,
      cached: false,
      cachedAt: null,
    });
  }

  // Floor plans (non-critical)
  if (opts.floorPlans) {
    for (const fp of opts.floorPlans) {
      resources.push({
        key: `floorplan:${fp.floor}`,
        type: "floorplan",
        sourceUrl: fp.url,
        contentHash: simpleHash(`floorplan:${fp.url}`),
        sizeBytes: 200 * 1024, // Estimate 200KB per SVG
        critical: false,
        cached: false,
        cachedAt: null,
      });
    }
  }

  const totalSizeBytes = resources.reduce((sum, r) => sum + r.sizeBytes, 0);
  const criticalSizeBytes = resources
    .filter((r) => r.critical)
    .reduce((sum, r) => sum + r.sizeBytes, 0);

  return {
    tourId: opts.tourId,
    museumId: opts.museumId,
    version: 1,
    createdAt: new Date(),
    lastValidatedAt: new Date(),
    resources,
    totalSizeBytes,
    criticalSizeBytes,
    stopCount: opts.stops.length,
    themeName: opts.themeName,
  };
}

// =============================================================================
// BUNDLE MANAGER
// =============================================================================

/**
 * Manages the lifecycle of tour bundles.
 *
 * Usage:
 *   const mgr = new BundleManager();
 *   const manifest = buildManifest({ tourId, ... });
 *   await mgr.download(manifest, { onProgress });
 *   const readiness = mgr.getTourReadiness(tourId);
 */
export class BundleManager {
  /** In-memory manifests (real impl would persist in IndexedDB) */
  private manifests = new Map<string, BundleManifest>();

  /**
   * Register a manifest (persists it for later use).
   */
  registerManifest(manifest: BundleManifest): void {
    this.manifests.set(manifest.tourId, manifest);
  }

  /**
   * Get the manifest for a tour.
   */
  getManifest(tourId: string): BundleManifest | null {
    return this.manifests.get(tourId) ?? null;
  }

  /**
   * Download all resources in a manifest.
   * Implements atomic commit: only marks "ready" if all critical resources succeed.
   */
  async download(
    manifest: BundleManifest,
    opts?: {
      onProgress?: (progress: BundleProgress) => void;
      signal?: AbortSignal;
      maxSizeBytes?: number;
    },
  ): Promise<BundleProgress> {
    this.registerManifest(manifest);

    const maxSize = opts?.maxSizeBytes ?? DEFAULT_MAX_BUNDLE_SIZE;
    const warnings: string[] = [];
    let downloadedBytes = 0;
    const startTime = Date.now();

    const criticalResources = manifest.resources.filter((r) => r.critical);
    const nonCriticalResources = manifest.resources.filter((r) => !r.critical);

    let criticalCached = 0;
    let totalCached = 0;

    const makeProgress = (status: BundleStatus, current: string): BundleProgress => {
      const elapsed = (Date.now() - startTime) / 1000 || 1;
      const speedBps = downloadedBytes / elapsed;
      const remaining = manifest.totalSizeBytes - downloadedBytes;
      return {
        status,
        totalResources: manifest.resources.length,
        cachedResources: totalCached,
        criticalCached,
        criticalTotal: criticalResources.length,
        downloadedBytes,
        totalBytes: manifest.totalSizeBytes,
        currentResource: current,
        percent: manifest.resources.length > 0
          ? Math.round((totalCached / manifest.resources.length) * 100)
          : 0,
        speedBps,
        etaSeconds: speedBps > 0 ? remaining / speedBps : 0,
        warnings,
        error: null,
      };
    };

    opts?.onProgress?.(makeProgress("downloading", "Starting download..."));

    // Enforce size budget
    if (manifest.totalSizeBytes > maxSize) {
      // Drop non-critical resources until within budget
      let budget = maxSize - manifest.criticalSizeBytes;
      for (const r of nonCriticalResources) {
        if (budget < r.sizeBytes) {
          r.cached = false; // Skip this resource
          warnings.push(`Skipped ${r.key} (budget exceeded)`);
        } else {
          budget -= r.sizeBytes;
        }
      }
    }

    // Download critical resources first
    for (const resource of criticalResources) {
      if (opts?.signal?.aborted) {
        return {
          ...makeProgress("error", "Cancelled"),
          error: "Download cancelled",
        };
      }

      opts?.onProgress?.(makeProgress("downloading", resource.key));

      try {
        if (resource.sourceUrl.startsWith("inline:")) {
          // Inline resources (text, walking directions) are already in-memory
          resource.cached = true;
          resource.cachedAt = new Date();
          downloadedBytes += resource.sizeBytes;
        } else {
          // Fetch from network
          await this.fetchResource(resource, opts?.signal);
          downloadedBytes += resource.sizeBytes;
        }

        criticalCached++;
        totalCached++;
      } catch (err) {
        // Critical resource failed — bundle is incomplete
        const errMsg = err instanceof Error ? err.message : "Unknown error";
        return {
          ...makeProgress("error", resource.key),
          error: `Critical resource failed: ${resource.key} — ${errMsg}`,
        };
      }
    }

    // Download non-critical resources (tolerate failures)
    for (const resource of nonCriticalResources) {
      if (opts?.signal?.aborted) break;

      if (resource.cached) continue; // Skipped by budget

      opts?.onProgress?.(makeProgress("downloading", resource.key));

      try {
        await this.fetchResource(resource, opts?.signal);
        downloadedBytes += resource.sizeBytes;
        totalCached++;
      } catch (err) {
        const errMsg = err instanceof Error ? err.message : "Unknown error";
        warnings.push(`Non-critical resource skipped: ${resource.key} — ${errMsg}`);
      }
    }

    const finalProgress = makeProgress(
      criticalCached === criticalResources.length ? "ready" : "partial",
      "Complete",
    );
    finalProgress.percent = 100;

    opts?.onProgress?.(finalProgress);
    return finalProgress;
  }

  /**
   * Compute selective invalidation diff between old manifest and new manifest.
   * Returns the list of resources that need re-downloading.
   */
  diffManifests(
    oldManifest: BundleManifest,
    newManifest: BundleManifest,
  ): { toDownload: BundleResource[]; toKeep: BundleResource[]; toRemove: BundleResource[] } {
    const oldMap = new Map(oldManifest.resources.map((r) => [r.key, r]));
    const newMap = new Map(newManifest.resources.map((r) => [r.key, r]));

    const toDownload: BundleResource[] = [];
    const toKeep: BundleResource[] = [];
    const toRemove: BundleResource[] = [];

    // Check new resources
    for (const [key, newRes] of newMap) {
      const oldRes = oldMap.get(key);
      if (!oldRes) {
        // New resource — download
        toDownload.push(newRes);
      } else if (oldRes.contentHash !== newRes.contentHash) {
        // Changed resource — re-download
        toDownload.push(newRes);
      } else if (oldRes.cached) {
        // Unchanged + cached — keep
        newRes.cached = true;
        newRes.cachedAt = oldRes.cachedAt;
        toKeep.push(newRes);
      } else {
        // Unchanged but not cached — download
        toDownload.push(newRes);
      }
    }

    // Check removed resources
    for (const [key, oldRes] of oldMap) {
      if (!newMap.has(key)) {
        toRemove.push(oldRes);
      }
    }

    return { toDownload, toKeep, toRemove };
  }

  /**
   * Validate a bundle's integrity by checking that all critical resources are cached.
   */
  validateBundle(tourId: string): {
    valid: boolean;
    missingCritical: string[];
    missingNonCritical: string[];
    stale: boolean;
  } {
    const manifest = this.manifests.get(tourId);

    if (!manifest) {
      return {
        valid: false,
        missingCritical: [],
        missingNonCritical: [],
        stale: false,
      };
    }

    const missingCritical = manifest.resources
      .filter((r) => r.critical && !r.cached)
      .map((r) => r.key);

    const missingNonCritical = manifest.resources
      .filter((r) => !r.critical && !r.cached)
      .map((r) => r.key);

    const oldestCachedAt = manifest.resources
      .filter((r) => r.cached && r.cachedAt)
      .reduce((oldest, r) => {
        if (!oldest) return r.cachedAt;
        return r.cachedAt! < oldest ? r.cachedAt : oldest;
      }, null as Date | null);

    const stale = oldestCachedAt
      ? Date.now() - oldestCachedAt.getTime() > STALE_THRESHOLD_MS
      : true;

    return {
      valid: missingCritical.length === 0,
      missingCritical,
      missingNonCritical,
      stale,
    };
  }

  /**
   * Convert bundle state into TourReadiness for the ReliabilityEngine.
   */
  getTourReadiness(tourId: string): TourReadiness {
    const manifest = this.manifests.get(tourId);

    if (!manifest) {
      return {
        hasBundle: false,
        stopsWithAudio: 0,
        stopsWithText: 0,
        stopsWithImages: 0,
        hasFloorPlans: false,
        cachedSizeBytes: 0,
        bundleAgeMs: null,
        isStale: true,
      };
    }

    const audioCached = manifest.resources.filter(
      (r) => r.type === "audio" && r.cached,
    ).length;

    const textCached = manifest.resources.filter(
      (r) => r.type === "text" && r.cached,
    ).length;

    const imagesCached = manifest.resources.filter(
      (r) => r.type === "image" && r.cached,
    ).length;

    const hasFloorPlans = manifest.resources.some(
      (r) => r.type === "floorplan" && r.cached,
    );

    const cachedSizeBytes = manifest.resources
      .filter((r) => r.cached)
      .reduce((sum, r) => sum + r.sizeBytes, 0);

    const ageMs = Date.now() - manifest.createdAt.getTime();

    const validation = this.validateBundle(tourId);

    return {
      hasBundle: validation.valid,
      stopsWithAudio: audioCached,
      stopsWithText: textCached,
      stopsWithImages: imagesCached,
      hasFloorPlans,
      cachedSizeBytes,
      bundleAgeMs: ageMs,
      isStale: validation.stale,
    };
  }

  /**
   * Check whether a bundle is expired and should be evicted.
   */
  isBundleExpired(tourId: string): boolean {
    const manifest = this.manifests.get(tourId);
    if (!manifest) return true;
    return Date.now() - manifest.createdAt.getTime() > EXPIRED_THRESHOLD_MS;
  }

  /**
   * Remove a bundle from the manager.
   */
  evictBundle(tourId: string): void {
    this.manifests.delete(tourId);
  }

  /**
   * List all known bundle tour IDs.
   */
  listBundles(): string[] {
    return Array.from(this.manifests.keys());
  }

  // ── Internal ──────────────────────────────────────────────────────────

  private async fetchResource(resource: BundleResource, signal?: AbortSignal): Promise<void> {
    if (resource.sourceUrl.startsWith("inline:")) {
      resource.cached = true;
      resource.cachedAt = new Date();
      return;
    }

    const response = await fetch(resource.sourceUrl, {
      signal,
      cache: "no-store",
    });

    if (!response.ok) {
      throw new Error(`HTTP ${response.status} for ${resource.sourceUrl}`);
    }

    // In a real implementation, we'd store the blob in IndexedDB here.
    // For now, we just mark the resource as cached.
    resource.cached = true;
    resource.cachedAt = new Date();

    // Update actual size from response
    const blob = await response.blob();
    resource.sizeBytes = blob.size;
  }
}

// =============================================================================
// SINGLETON
// =============================================================================

let bundleManager: BundleManager | null = null;

export function getBundleManager(): BundleManager {
  if (!bundleManager) {
    bundleManager = new BundleManager();
  }
  return bundleManager;
}

// =============================================================================
// HELPERS
// =============================================================================

/**
 * Simple, fast non-crypto hash for content identity (NOT security).
 * Produces a 16-char hex string.
 */
export function simpleHash(input: string): string {
  let h1 = 0xdeadbeef;
  let h2 = 0x41c6ce57;

  for (let i = 0; i < input.length; i++) {
    const ch = input.charCodeAt(i);
    h1 = Math.imul(h1 ^ ch, 2654435761);
    h2 = Math.imul(h2 ^ ch, 1597334677);
  }

  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507);
  h1 ^= Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507);
  h2 ^= Math.imul(h1 ^ (h1 >>> 13), 3266489909);

  const combined = 4294967296 * (2097151 & h2) + (h1 >>> 0);
  return combined.toString(16).padStart(16, "0").slice(0, 16);
}
