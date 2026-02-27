/**
 * =============================================================================
 * PRE-TOUR DOWNLOAD — Smart Background Caching
 * =============================================================================
 *
 * After tour generation, immediately starts background caching with smart
 * prioritization:
 *
 *   Priority 1: Current stop + next 2 stops (audio + text)
 *   Priority 2: Remaining stops in order (audio)
 *   Priority 3: All stop images (lower priority than audio)
 *   Priority 4: Q&A fact sheets for all stops
 *
 * Features:
 *   - Tour starts immediately — doesn't wait for full download
 *   - Progress tracking per stop for UI feedback
 *   - WiFi-only option respects metered connections
 *   - Cancellable when user ends tour early
 *   - Size estimate shown before starting
 *
 * =============================================================================
 */

import { getTourDb, estimateTourSize, type OfflineStop, type OfflineAudio, type OfflineImage } from "./tour-db";

// =============================================================================
// TYPES
// =============================================================================

export type DownloadPhase = "queued" | "audio" | "images" | "qa_context" | "complete" | "cancelled" | "error";

export interface PreDownloadProgress {
  phase: DownloadPhase;
  /** Overall 0-100 */
  percent: number;
  /** Stops completed vs total */
  stopsCompleted: number;
  stopsTotal: number;
  /** Human-readable status */
  statusText: string;
  /** Bytes downloaded so far */
  downloadedBytes: number;
  /** Estimated total bytes */
  estimatedTotalBytes: number;
  /** Current item being downloaded */
  currentItem: string;
}

export interface PreDownloadOptions {
  tourId: string;
  stops: PreDownloadStop[];
  currentStopIndex: number;
  /** Only download on WiFi (default: false) */
  wifiOnly?: boolean;
  /** Callback for progress updates */
  onProgress?: (progress: PreDownloadProgress) => void;
}

export interface PreDownloadStop {
  stopId: string;
  title: string;
  narrationText: string;
  walkingDirections: string | null;
  audioUrl: string | null;
  imageUrl: string | null;
  qaContext: string | null;
}

export interface PreDownloadResult {
  success: boolean;
  audiosCached: number;
  imagesCached: number;
  totalBytes: number;
  cancelled: boolean;
}

export interface SizeEstimate {
  totalBytes: number;
  audioBytes: number;
  imageBytes: number;
  textBytes: number;
  humanReadable: string;
  stopCount: number;
}

// =============================================================================
// SIZE ESTIMATION
// =============================================================================

/**
 * Estimate total download size for a tour before starting.
 * Shows this to the user so they can decide to proceed.
 */
export function estimateDownloadSize(
  stopCount: number,
  estimatedDurationMin: number,
): SizeEstimate {
  const est = estimateTourSize(stopCount, estimatedDurationMin, false);
  return {
    totalBytes: est.totalBytes,
    audioBytes: est.audioBytes,
    imageBytes: est.imageBytes,
    textBytes: est.dataBytes,
    humanReadable: est.humanReadable,
    stopCount,
  };
}

// =============================================================================
// PRIORITY ORDERING
// =============================================================================

/**
 * Order stops for download with smart prioritization.
 * Current + next 2 first, then remaining in order.
 */
export function prioritizeStops(
  stops: PreDownloadStop[],
  currentIndex: number,
): PreDownloadStop[] {
  if (stops.length === 0) return [];

  const clamped = Math.max(0, Math.min(currentIndex, stops.length - 1));

  // Priority band: current + next 2
  const priorityEnd = Math.min(clamped + 3, stops.length);
  const priority = stops.slice(clamped, priorityEnd);

  // Remaining: everything before current and everything after the priority band
  const before = stops.slice(0, clamped);
  const after = stops.slice(priorityEnd);

  return [...priority, ...after, ...before];
}

// =============================================================================
// PRE-DOWNLOAD MANAGER
// =============================================================================

/**
 * Start background pre-download of a tour's assets.
 *
 * Returns an AbortController that can be used to cancel downloads
 * (e.g., when the user ends the tour early).
 */
export function startPreDownload(
  options: PreDownloadOptions,
): { abort: () => void; result: Promise<PreDownloadResult> } {
  const controller = new AbortController();

  const result = runPreDownload(options, controller.signal);

  return {
    abort: () => controller.abort(),
    result,
  };
}

async function runPreDownload(
  options: PreDownloadOptions,
  signal: AbortSignal,
): Promise<PreDownloadResult> {
  const { tourId, stops, currentStopIndex, wifiOnly = false, onProgress } = options;

  const db = getTourDb();
  let downloadedBytes = 0;
  let audiosCached = 0;
  let imagesCached = 0;
  const estimatedTotal = stops.length * (500 * 1024 + 200 * 1024); // rough estimate

  const report = (update: Partial<PreDownloadProgress>) => {
    onProgress?.({
      phase: "queued",
      percent: 0,
      stopsCompleted: 0,
      stopsTotal: stops.length,
      statusText: "",
      downloadedBytes,
      estimatedTotalBytes: estimatedTotal,
      currentItem: "",
      ...update,
    });
  };

  // Check WiFi-only preference
  if (wifiOnly) {
    const conn = (navigator as Navigator & { connection?: { type?: string; saveData?: boolean } }).connection;
    if (conn?.type === "cellular" || conn?.saveData) {
      report({ phase: "queued", statusText: "Waiting for WiFi..." });
      return { success: false, audiosCached: 0, imagesCached: 0, totalBytes: 0, cancelled: false };
    }
  }

  const ordered = prioritizeStops(stops, currentStopIndex);

  try {
    // Phase 1: Cache narration text + walking directions for all stops (fast, small)
    for (let i = 0; i < ordered.length; i++) {
      if (signal.aborted) throw new DOMException("Aborted", "AbortError");

      const stop = ordered[i];
      const stopRecord: OfflineStop = {
        id: `${tourId}::${stop.stopId}`,
        tourId,
        stopId: stop.stopId,
        stopIndex: stops.indexOf(stop),
        title: stop.title,
        description: stop.narrationText,
        ssml: null,
        sectionHint: "",
        walkingDirections: stop.walkingDirections,
        imageUrl: stop.imageUrl,
        qaContext: stop.qaContext,
        contentVersion: 1,
        contentHash: String(stop.narrationText.length),
      };

      await db.stops.put(stopRecord);
    }

    // Phase 2: Download audio for each stop (priority ordered)
    for (let i = 0; i < ordered.length; i++) {
      if (signal.aborted) throw new DOMException("Aborted", "AbortError");

      const stop = ordered[i];

      report({
        phase: "audio",
        percent: Math.round((i / ordered.length) * 70),
        stopsCompleted: i,
        stopsTotal: ordered.length,
        statusText: `Downloading tour for offline use... ${Math.round((i / ordered.length) * 100)}% (${i} of ${ordered.length} stops)`,
        currentItem: stop.title,
      });

      if (!stop.audioUrl) continue;

      // Skip if already cached
      const audioKey = `${tourId}::${stop.stopId}::narration`;
      const existing = await db.audio.get(audioKey);
      if (existing) {
        audiosCached++;
        continue;
      }

      try {
        const resp = await fetch(stop.audioUrl, { signal });
        if (!resp.ok) continue;

        const data = await resp.arrayBuffer();
        const mimeType = resp.headers.get("content-type") || "audio/mpeg";

        const audioRecord: OfflineAudio = {
          id: audioKey,
          tourId,
          stopId: stop.stopId,
          type: "narration",
          data,
          mimeType,
          durationSeconds: 0,
          sizeBytes: data.byteLength,
          bitrate: 64,
          compressed: false,
        };

        await db.audio.put(audioRecord);
        downloadedBytes += data.byteLength;
        audiosCached++;
      } catch (err) {
        if (signal.aborted) throw err;
        // Individual audio download failed — continue with next stop
      }
    }

    // Phase 3: Download images (lower priority)
    const imageStops = ordered.filter((s) => s.imageUrl);
    for (let i = 0; i < imageStops.length; i++) {
      if (signal.aborted) throw new DOMException("Aborted", "AbortError");

      const stop = imageStops[i];

      report({
        phase: "images",
        percent: 70 + Math.round((i / Math.max(imageStops.length, 1)) * 25),
        stopsCompleted: audiosCached,
        stopsTotal: ordered.length,
        statusText: `Caching images... ${i + 1} of ${imageStops.length}`,
        currentItem: stop.title,
      });

      const imageId = `img::${tourId}::${stop.stopId}`;
      const existing = await db.images.get(imageId);
      if (existing) {
        imagesCached++;
        continue;
      }

      try {
        const resp = await fetch(stop.imageUrl!, { signal });
        if (!resp.ok) continue;

        const data = await resp.arrayBuffer();
        const mimeType = resp.headers.get("content-type") || "image/jpeg";

        const imageRecord: OfflineImage = {
          id: imageId,
          url: stop.imageUrl!,
          tourId,
          data,
          mimeType,
          sizeBytes: data.byteLength,
        };

        await db.images.put(imageRecord);
        downloadedBytes += data.byteLength;
        imagesCached++;
      } catch (err) {
        if (signal.aborted) throw err;
      }
    }

    // Phase 4: Store Q&A context
    for (const stop of ordered) {
      if (signal.aborted) throw new DOMException("Aborted", "AbortError");
      if (!stop.qaContext) continue;

      await db.stops.update(`${tourId}::${stop.stopId}`, {
        qaContext: stop.qaContext,
      });
    }

    report({
      phase: "complete",
      percent: 100,
      stopsCompleted: ordered.length,
      stopsTotal: ordered.length,
      statusText: "Tour downloaded for offline use",
      currentItem: "",
    });

    // Update tour status
    await db.tours.update(tourId, {
      status: "complete",
      totalSizeBytes: downloadedBytes,
    }).catch(() => {});

    return { success: true, audiosCached, imagesCached, totalBytes: downloadedBytes, cancelled: false };
  } catch (err) {
    if (err instanceof DOMException && err.name === "AbortError") {
      report({ phase: "cancelled", statusText: "Download cancelled" });
      return { success: false, audiosCached, imagesCached, totalBytes: downloadedBytes, cancelled: true };
    }

    report({ phase: "error", statusText: "Download failed" });
    return { success: false, audiosCached, imagesCached, totalBytes: downloadedBytes, cancelled: false };
  }
}

// =============================================================================
// CACHE STATUS CHECK
// =============================================================================

export interface StopCacheStatus {
  stopId: string;
  hasAudio: boolean;
  hasImage: boolean;
  hasText: boolean;
  hasQAContext: boolean;
}

/**
 * Check which assets are cached for each stop.
 * Used for hybrid mode (some cached, some not).
 */
export async function getStopCacheStatuses(
  tourId: string,
  stopIds: string[],
): Promise<StopCacheStatus[]> {
  const db = getTourDb();
  const statuses: StopCacheStatus[] = [];

  for (const stopId of stopIds) {
    const stop = await db.stops.get(`${tourId}::${stopId}`);
    const audio = await db.audio.get(`${tourId}::${stopId}::narration`);
    const image = stop?.imageUrl
      ? await db.images.get(`img::${tourId}::${stopId}`)
      : null;

    statuses.push({
      stopId,
      hasAudio: audio != null,
      hasImage: image != null || !stop?.imageUrl,
      hasText: stop != null && stop.description.length > 0,
      hasQAContext: stop?.qaContext != null && stop.qaContext.length > 0,
    });
  }

  return statuses;
}
