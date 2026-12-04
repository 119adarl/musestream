/**
 * =============================================================================
 * TOUR DOWNLOAD MANAGER
 * =============================================================================
 *
 * Orchestrates the complete pre-download of a tour for offline use:
 *
 *   Phase 1: Tour metadata + stop data    (~50KB, fast)
 *   Phase 2: TTS audio for all stops      (~30-80MB, slow — compressed to 64kbps)
 *   Phase 3: Stop images                  (~5-20MB)
 *   Phase 4: Floor plan SVGs              (~500KB)
 *
 * Features:
 *   - Progress tracking with phase-level granularity
 *   - Resumable downloads (skips already-cached items)
 *   - Audio compression (320kbps → 64kbps Opus, ~5× savings)
 *   - Differential updates (only re-download changed stops)
 *   - Cancellation support
 *   - SW cache priming (injects into Service Worker cache for intercept)
 *
 * Typical total: 50-100MB per tour (vs ~250-500MB uncompressed)
 */

import {
  getTourDb,
  estimateTourSize,
  checkStorageAvailability,
  type OfflineTour,
  type OfflineStop,
  type OfflineAudio,
  type OfflineImage,
  type DownloadProgress,
} from "./tour-db";
import { compressAudio, isOpusSupported } from "./audio-compressor";
import type { VisitPlan, VisitPlanStop } from "@/types/tour";

// =============================================================================
// TYPES
// =============================================================================

export interface DownloadOptions {
  /** Tour ID to download */
  tourId: string;
  /** The visit plan to download */
  plan: VisitPlan;
  /** Whether to compress audio (default: true) */
  compressAudio?: boolean;
  /** Whether to download images (default: true) */
  downloadImages?: boolean;
  /** Floor plan SVG URLs to cache */
  floorPlanUrls?: Array<{ floor: string; url: string }>;
  /** Callback for progress updates */
  onProgress?: (progress: DownloadProgressInfo) => void;
  /** Abort signal for cancellation */
  signal?: AbortSignal;
}

export interface DownloadProgressInfo {
  /** Current phase */
  phase: "estimating" | "metadata" | "audio" | "images" | "floorplans" | "complete" | "error";
  /** Overall 0-100 */
  percent: number;
  /** Bytes downloaded so far */
  downloadedBytes: number;
  /** Estimated total bytes */
  totalBytes: number;
  /** Items completed / total */
  itemsCompleted: number;
  itemsTotal: number;
  /** Current item being downloaded */
  currentItem: string;
  /** Phase-specific progress */
  phasePercent: number;
  /** Download speed (bytes/sec) */
  speedBps: number;
  /** Estimated time remaining (seconds) */
  etaSeconds: number;
  /** Error message if failed */
  error: string | null;
}

export interface DownloadResult {
  success: boolean;
  tourId: string;
  totalSizeBytes: number;
  audioSizeBytes: number;
  imageSizeBytes: number;
  durationMs: number;
  stopsDownloaded: number;
  audioCompressed: boolean;
  compressionRatio: number;
  error?: string;
}

// =============================================================================
// CONTENT HASH
// =============================================================================

async function hashContent(content: string): Promise<string> {
  const encoder = new TextEncoder();
  const data = encoder.encode(content);
  const hashBuffer = await crypto.subtle.digest("SHA-256", data);
  const hashArray = Array.from(new Uint8Array(hashBuffer));
  return hashArray.map((b) => b.toString(16).padStart(2, "0")).join("").slice(0, 16);
}

// =============================================================================
// DOWNLOAD MANAGER
// =============================================================================

export class TourDownloadManager {
  private aborted = false;
  private speedSamples: number[] = [];
  private downloadedBytes = 0;
  private startTime = 0;

  /**
   * Pre-download an entire tour for offline use.
   */
  async download(options: DownloadOptions): Promise<DownloadResult> {
    const {
      tourId,
      plan,
      compressAudio: shouldCompress = true,
      downloadImages = true,
      floorPlanUrls = [],
      onProgress,
      signal,
    } = options;

    this.aborted = false;
    this.downloadedBytes = 0;
    this.startTime = Date.now();

    // Listen for abort
    signal?.addEventListener("abort", () => {
      this.aborted = true;
    });

    const db = getTourDb();

    // Phase weights for progress calculation
    const PHASE_WEIGHTS = { metadata: 5, audio: 70, images: 20, floorplans: 5 };

    const totalStops = plan.stops?.length ?? 0;

    // Estimate total size
    const estimate = estimateTourSize(
      totalStops,
      plan.estimatedDurationMin ?? 45,
      floorPlanUrls.length > 0
    );

    const report = (update: Partial<DownloadProgressInfo>) => {
      if (onProgress) {
        const elapsed = Date.now() - this.startTime;
        const speedBps = elapsed > 0 ? (this.downloadedBytes / elapsed) * 1000 : 0;
        const remaining = estimate.totalBytes - this.downloadedBytes;
        const etaSeconds = speedBps > 0 ? remaining / speedBps : 0;

        onProgress({
          phase: "estimating",
          percent: 0,
          downloadedBytes: this.downloadedBytes,
          totalBytes: estimate.totalBytes,
          itemsCompleted: 0,
          itemsTotal: totalStops,
          currentItem: "",
          phasePercent: 0,
          speedBps,
          etaSeconds,
          error: null,
          ...update,
        });
      }
    };

    try {
      // Check storage availability
      report({ phase: "estimating", currentItem: "Checking storage..." });
      const storage = await checkStorageAvailability(estimate.totalBytes);
      if (!storage.available) {
        throw new Error(
          `Not enough storage. Need ${(estimate.totalBytes / 1024 / 1024).toFixed(0)}MB, ` +
          `${(storage.remainingBytes / 1024 / 1024).toFixed(0)}MB available.`
        );
      }

      // ===================================================================
      // PHASE 1: METADATA
      // ===================================================================
      report({ phase: "metadata", percent: 0, currentItem: "Saving tour data..." });

      const tourContentHash = await hashContent(JSON.stringify(plan));

      // Check for differential update
      const existingTour = await db.tours.get(tourId);
      const isUpdate = existingTour !== null;

      const tourRecord: OfflineTour = {
        tourId,
        museumId: plan.museumId ?? "",
        // Same VisitPlan → OfflineTour mapping as tour-cache-manager.ts
        themeName: plan.museumName ?? "",
        themeQuestion: "",
        estimatedDurationMin: plan.estimatedDurationMin ?? 45,
        openingScript: plan.orientationText ?? "",
        closingScript: plan.reflectiveConclusionText ?? "",
        dataVersion: (existingTour?.dataVersion ?? 0) + 1,
        contentHash: tourContentHash,
        downloadedAt: new Date(),
        lastAccessedAt: new Date(),
        totalSizeBytes: 0,
        status: "downloading",
      };

      await db.tours.put(tourRecord);

      // Save stops
      const stops = plan.stops ?? [];
      let stopsUpdated = 0;

      for (let i = 0; i < stops.length; i++) {
        if (this.aborted) throw new Error("Download cancelled");

        const stop = stops[i];
        const stopContent = JSON.stringify(stop);
        const stopHash = await hashContent(stopContent);

        // Differential update: skip unchanged stops
        const existingStop = await db.stops.get(`${tourId}::${stop.id}`);
        if (existingStop && existingStop.contentHash === stopHash) {
          continue; // No change — skip
        }

        // Narration text lives in narrative.spokenNarration or legacy shortSpokenText
        const narrationText =
          stop.narrative?.spokenNarration ?? stop.shortSpokenText ?? "";

        const offlineStop: OfflineStop = {
          id: `${tourId}::${stop.id}`,
          tourId,
          stopId: stop.id,
          stopIndex: i,
          title: stop.title ?? "",
          description: narrationText,
          ssml: null,
          sectionHint: stop.sectionHint ?? "",
          walkingDirections: stop.walkingInstruction ?? null,
          imageUrl: stop.imageUrl ?? null,
          qaContext: narrationText || null,
          contentVersion: tourRecord.dataVersion,
          contentHash: stopHash,
        };

        await db.stops.put(offlineStop);
        stopsUpdated++;
      }

      report({
        phase: "metadata",
        percent: PHASE_WEIGHTS.metadata,
        phasePercent: 100,
        currentItem: `${stopsUpdated} stops saved`,
      });

      // ===================================================================
      // PHASE 2: AUDIO (biggest phase — 70% of progress)
      // ===================================================================
      let audioTotalBytes = 0;
      let totalCompressionRatio = 0;
      let audioCount = 0;

      // Collect all audio items to download
      const audioItems: Array<{
        stopId: string;
        type: OfflineAudio["type"];
        ssml: string;
        label: string;
      }> = [];

      // Opening/closing audio
      if (plan.orientationText) {
        audioItems.push({
          stopId: "__opening__",
          type: "opening",
          ssml: plan.orientationText,
          label: "Opening narration",
        });
      }
      if (plan.reflectiveConclusionText) {
        audioItems.push({
          stopId: "__closing__",
          type: "closing",
          ssml: plan.reflectiveConclusionText,
          label: "Closing narration",
        });
      }

      // Stop narrations
      for (const stop of stops) {
        const ssml = stop.narrative?.spokenNarration ?? stop.shortSpokenText;
        if (ssml) {
          audioItems.push({
            stopId: stop.id,
            type: "narration",
            ssml,
            label: stop.title ?? `Stop ${stop.id}`,
          });
        }
      }

      for (let i = 0; i < audioItems.length; i++) {
        if (this.aborted) throw new Error("Download cancelled");

        const item = audioItems[i];
        const audioKey = `${tourId}::${item.stopId}::${item.type}`;

        // Skip if already cached
        const existing = await db.audio.get(audioKey);
        if (existing) {
          audioTotalBytes += existing.sizeBytes;
          audioCount++;
          continue;
        }

        report({
          phase: "audio",
          percent: PHASE_WEIGHTS.metadata +
            (i / audioItems.length) * PHASE_WEIGHTS.audio,
          phasePercent: (i / audioItems.length) * 100,
          currentItem: item.label,
          itemsCompleted: i,
          itemsTotal: audioItems.length,
        });

        try {
          // Fetch TTS audio
          const ttsResponse = await fetch("/api/voice/tts", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              text: item.ssml,
              useLongform: true,
            }),
            signal,
          });

          if (!ttsResponse.ok) continue;

          const ttsData = await ttsResponse.json();

          if (ttsData.audioUrl) {
            const audioRes = await fetch(ttsData.audioUrl, { signal });
            if (!audioRes.ok) continue;

            const originalBuffer = await audioRes.arrayBuffer();
            let finalData: ArrayBuffer = originalBuffer;
            let mimeType = "audio/mpeg";
            let bitrate = 320;
            let compressed = false;
            let ratio = 1;
            const duration = ttsData.durationSeconds ?? 0;

            // Compress if enabled and Opus is supported
            if (shouldCompress && isOpusSupported()) {
              const result = await compressAudio(originalBuffer);
              if (result.usedOpus) {
                finalData = result.data;
                mimeType = result.mimeType;
                bitrate = result.bitrate;
                compressed = true;
                ratio = result.ratio;
              }
            }

            const audioRecord: OfflineAudio = {
              id: audioKey,
              tourId,
              stopId: item.stopId,
              type: item.type,
              data: finalData,
              mimeType,
              durationSeconds: duration,
              sizeBytes: finalData.byteLength,
              bitrate,
              compressed,
            };

            await db.audio.put(audioRecord);

            // Also prime the Service Worker cache
            this.primeSWCache(item.stopId, finalData, mimeType);

            audioTotalBytes += finalData.byteLength;
            this.downloadedBytes += finalData.byteLength;
            totalCompressionRatio += ratio;
            audioCount++;
          }
        } catch (err) {
          if (this.aborted) throw new Error("Download cancelled");
          console.warn(`[Download] Audio failed for ${item.label}:`, err);
        }
      }

      report({
        phase: "audio",
        percent: PHASE_WEIGHTS.metadata + PHASE_WEIGHTS.audio,
        phasePercent: 100,
        currentItem: `${audioCount} audio files (${(audioTotalBytes / 1024 / 1024).toFixed(1)}MB)`,
      });

      // ===================================================================
      // PHASE 3: IMAGES
      // ===================================================================
      let imageTotalBytes = 0;

      if (downloadImages) {
        const imageUrls = stops
          .map((s) => s.imageUrl ?? s.imageUrlSmall)
          .filter((url): url is string => !!url);

        for (let i = 0; i < imageUrls.length; i++) {
          if (this.aborted) throw new Error("Download cancelled");

          const url = imageUrls[i];
          const imageId = await hashContent(url);

          // Skip if already cached
          const existing = await db.images.get(imageId);
          if (existing) {
            imageTotalBytes += existing.sizeBytes;
            continue;
          }

          report({
            phase: "images",
            percent: PHASE_WEIGHTS.metadata + PHASE_WEIGHTS.audio +
              (i / imageUrls.length) * PHASE_WEIGHTS.images,
            phasePercent: (i / imageUrls.length) * 100,
            currentItem: `Image ${i + 1}/${imageUrls.length}`,
          });

          try {
            const res = await fetch(url, { signal });
            if (!res.ok) continue;

            const data = await res.arrayBuffer();
            const mimeType = res.headers.get("content-type") || "image/jpeg";

            const imageRecord: OfflineImage = {
              id: imageId,
              url,
              tourId,
              data,
              mimeType,
              sizeBytes: data.byteLength,
            };

            await db.images.put(imageRecord);
            imageTotalBytes += data.byteLength;
            this.downloadedBytes += data.byteLength;
          } catch (err) {
            if (this.aborted) throw new Error("Download cancelled");
            console.warn(`[Download] Image failed:`, err);
          }
        }
      }

      // ===================================================================
      // PHASE 4: FLOOR PLANS
      // ===================================================================
      for (let i = 0; i < floorPlanUrls.length; i++) {
        if (this.aborted) throw new Error("Download cancelled");

        const { floor, url } = floorPlanUrls[i];

        report({
          phase: "floorplans",
          percent: PHASE_WEIGHTS.metadata + PHASE_WEIGHTS.audio + PHASE_WEIGHTS.images +
            (i / floorPlanUrls.length) * PHASE_WEIGHTS.floorplans,
          phasePercent: (i / floorPlanUrls.length) * 100,
          currentItem: `Floor plan: ${floor}`,
        });

        try {
          const res = await fetch(url, { signal });
          if (!res.ok) continue;

          const svgData = await res.text();
          const museumId = plan.museumId ?? "";

          await db.floorPlans.put({
            id: `${museumId}::${floor}`,
            museumId,
            floor,
            svgData,
            sourceUrl: url,
            sizeBytes: new Blob([svgData]).size,
            cachedAt: new Date(),
          });

          // Prime SW cache for floor plans too
          if (navigator.serviceWorker?.controller) {
            navigator.serviceWorker.controller.postMessage({
              type: "CACHE_FLOORPLAN",
              url: `/floorplans/${museumId}/${floor}.svg`,
              svgData,
            });
          }
        } catch (err) {
          if (this.aborted) throw new Error("Download cancelled");
          console.warn(`[Download] Floor plan failed:`, err);
        }
      }

      // ===================================================================
      // COMPLETE
      // ===================================================================
      const totalSizeBytes = audioTotalBytes + imageTotalBytes;
      const avgCompressionRatio = audioCount > 0 ? totalCompressionRatio / audioCount : 1;

      await db.tours.update(tourId, {
        totalSizeBytes,
        status: "complete",
      });

      report({
        phase: "complete",
        percent: 100,
        phasePercent: 100,
        currentItem: "Download complete",
        downloadedBytes: totalSizeBytes,
        totalBytes: totalSizeBytes,
      });

      return {
        success: true,
        tourId,
        totalSizeBytes,
        audioSizeBytes: audioTotalBytes,
        imageSizeBytes: imageTotalBytes,
        durationMs: Date.now() - this.startTime,
        stopsDownloaded: stops.length,
        audioCompressed: shouldCompress && isOpusSupported(),
        compressionRatio: avgCompressionRatio,
      };
    } catch (err) {
      const errorMsg = err instanceof Error ? err.message : String(err);

      await db.tours.update(tourId, { status: "partial" }).catch(() => {});

      report({
        phase: "error",
        percent: 0,
        currentItem: errorMsg,
        error: errorMsg,
      });

      return {
        success: false,
        tourId,
        totalSizeBytes: 0,
        audioSizeBytes: 0,
        imageSizeBytes: 0,
        durationMs: Date.now() - this.startTime,
        stopsDownloaded: 0,
        audioCompressed: false,
        compressionRatio: 1,
        error: errorMsg,
      };
    }
  }

  /**
   * Check for differential updates — compare current cached version
   * to the latest tour and return which stops changed.
   */
  async checkForUpdates(
    tourId: string,
    latestPlan: VisitPlan
  ): Promise<{
    hasUpdates: boolean;
    changedStopIds: string[];
    newStopIds: string[];
    removedStopIds: string[];
  }> {
    const db = getTourDb();
    const existing = await db.tours.get(tourId);

    if (!existing) {
      return {
        hasUpdates: true,
        changedStopIds: [],
        newStopIds: (latestPlan.stops ?? []).map((s) => s.id),
        removedStopIds: [],
      };
    }

    const latestHash = await hashContent(JSON.stringify(latestPlan));
    if (existing.contentHash === latestHash) {
      return { hasUpdates: false, changedStopIds: [], newStopIds: [], removedStopIds: [] };
    }

    // Find changed stops
    const latestStops = latestPlan.stops ?? [];
    const changedStopIds: string[] = [];
    const newStopIds: string[] = [];

    for (const stop of latestStops) {
      const cachedStop = await db.stops.get(`${tourId}::${stop.id}`);
      if (!cachedStop) {
        newStopIds.push(stop.id);
        continue;
      }

      const stopHash = await hashContent(JSON.stringify(stop));
      if (cachedStop.contentHash !== stopHash) {
        changedStopIds.push(stop.id);
      }
    }

    // Find removed stops
    const latestIds = new Set(latestStops.map((s) => s.id));
    const cachedStops = await db.stops.where("tourId").equals(tourId).toArray();
    const removedStopIds = cachedStops
      .filter((s) => !latestIds.has(s.stopId))
      .map((s) => s.stopId);

    return {
      hasUpdates: changedStopIds.length > 0 || newStopIds.length > 0 || removedStopIds.length > 0,
      changedStopIds,
      newStopIds,
      removedStopIds,
    };
  }

  /**
   * Delete a downloaded tour and all its assets.
   */
  async deleteTour(tourId: string): Promise<void> {
    const db = getTourDb();

    await db.transaction("rw", [db.tours, db.stops, db.audio, db.images], async () => {
      await db.tours.delete(tourId);
      await db.stops.where("tourId").equals(tourId).delete();
      await db.audio.where("tourId").equals(tourId).delete();
      await db.images.where("tourId").equals(tourId).delete();
    });
  }

  /**
   * Prime the Service Worker cache with an audio file.
   */
  private primeSWCache(stopId: string, data: ArrayBuffer, mimeType: string): void {
    if (navigator.serviceWorker?.controller) {
      navigator.serviceWorker.controller.postMessage({
        type: "CACHE_AUDIO",
        url: `/api/voice/tts?stopId=${stopId}`,
        audioData: data,
      });
    }
  }
}

// =============================================================================
// SINGLETON
// =============================================================================

let downloadManager: TourDownloadManager | null = null;

export function getTourDownloadManager(): TourDownloadManager {
  if (!downloadManager) {
    downloadManager = new TourDownloadManager();
  }
  return downloadManager;
}
