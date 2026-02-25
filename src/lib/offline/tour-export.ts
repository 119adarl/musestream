/**
 * =============================================================================
 * TOUR EXPORT — Download & Import Tour Packages
 * =============================================================================
 *
 * Packages an entire cached tour into a single downloadable JSON bundle
 * that can be imported later for truly offline (zero-WiFi) museum visits.
 *
 * Use cases:
 *   - Museums with no WiFi at all
 *   - International travelers downloading on hotel WiFi
 *   - Pre-planning at home before visiting
 *
 * Bundle format: JSON with base64-encoded audio/image data.
 * Typically 30-80MB depending on tour length.
 *
 * =============================================================================
 */

import { getTourDb, type OfflineTour, type OfflineStop, type OfflineAudio, type OfflineImage } from "./tour-db";

// =============================================================================
// TYPES
// =============================================================================

export interface TourBundle {
  version: 1;
  exportedAt: string;
  tour: OfflineTour;
  stops: OfflineStop[];
  audio: BundledAudio[];
  images: BundledImage[];
  visitPlanJson: string | null;
}

interface BundledAudio {
  id: string;
  tourId: string;
  stopId: string;
  type: OfflineAudio["type"];
  /** Base64-encoded audio data */
  dataBase64: string;
  mimeType: string;
  durationSeconds: number;
  sizeBytes: number;
}

interface BundledImage {
  id: string;
  url: string;
  tourId: string;
  /** Base64-encoded image data */
  dataBase64: string;
  mimeType: string;
  sizeBytes: number;
}

export interface ExportProgress {
  phase: "reading" | "encoding" | "packaging" | "complete";
  percent: number;
  currentItem: string;
}

export interface ExportResult {
  success: boolean;
  sizeBytes: number;
  humanReadable: string;
  stopCount: number;
  audioCount: number;
  imageCount: number;
}

export interface ImportResult {
  success: boolean;
  tourId: string;
  stopCount: number;
  audioCount: number;
  imageCount: number;
  error?: string;
}

// =============================================================================
// SIZE ESTIMATION
// =============================================================================

/**
 * Estimate the export size for a cached tour (before exporting).
 * Base64 encoding adds ~33% overhead.
 */
export async function estimateExportSize(tourId: string): Promise<{
  estimatedBytes: number;
  humanReadable: string;
  audioCount: number;
  imageCount: number;
  stopCount: number;
}> {
  const db = getTourDb();

  const audioItems = await db.audio.where("tourId").equals(tourId).toArray();
  const imageItems = await db.images.where("tourId").equals(tourId).toArray();
  const stopCount = await db.stops.where("tourId").equals(tourId).count();

  const rawAudioBytes = audioItems.reduce((sum, a) => sum + a.sizeBytes, 0);
  const rawImageBytes = imageItems.reduce((sum, i) => sum + i.sizeBytes, 0);

  // Base64 adds ~33% overhead + JSON structure ~1KB per entry
  const estimatedBytes = Math.round(
    (rawAudioBytes + rawImageBytes) * 1.34 +
    stopCount * 2048 +
    4096,
  );

  const mb = estimatedBytes / (1024 * 1024);
  const humanReadable = mb < 1 ? `${Math.round(mb * 1024)} KB` : `${mb.toFixed(1)} MB`;

  return {
    estimatedBytes,
    humanReadable,
    audioCount: audioItems.length,
    imageCount: imageItems.length,
    stopCount,
  };
}

// =============================================================================
// EXPORT
// =============================================================================

/**
 * Export a cached tour as a downloadable JSON bundle.
 */
export async function exportTour(
  tourId: string,
  onProgress?: (progress: ExportProgress) => void,
): Promise<{ bundle: TourBundle; result: ExportResult }> {
  const db = getTourDb();

  onProgress?.({ phase: "reading", percent: 0, currentItem: "Reading tour data..." });

  const tour = await db.tours.get(tourId);
  if (!tour) {
    throw new Error(`Tour ${tourId} not found in cache`);
  }

  const stops = await db.stops
    .where("tourId").equals(tourId)
    .sortBy("stopIndex");

  const audioItems = await db.audio.where("tourId").equals(tourId).toArray();
  const imageItems = await db.images.where("tourId").equals(tourId).toArray();

  // Read VisitPlan JSON from localStorage
  let visitPlanJson: string | null = null;
  if (typeof window !== "undefined") {
    visitPlanJson = window.localStorage.getItem(`musestream:visitplan:${tourId}`);
  }

  onProgress?.({ phase: "encoding", percent: 20, currentItem: "Encoding audio..." });

  // Encode audio to base64
  const bundledAudio: BundledAudio[] = [];
  for (let i = 0; i < audioItems.length; i++) {
    const item = audioItems[i];
    onProgress?.({
      phase: "encoding",
      percent: 20 + Math.round((i / Math.max(audioItems.length, 1)) * 50),
      currentItem: `Audio ${i + 1}/${audioItems.length}`,
    });

    bundledAudio.push({
      id: item.id,
      tourId: item.tourId,
      stopId: item.stopId,
      type: item.type,
      dataBase64: arrayBufferToBase64(item.data),
      mimeType: item.mimeType,
      durationSeconds: item.durationSeconds,
      sizeBytes: item.sizeBytes,
    });
  }

  onProgress?.({ phase: "encoding", percent: 70, currentItem: "Encoding images..." });

  // Encode images to base64
  const bundledImages: BundledImage[] = [];
  for (let i = 0; i < imageItems.length; i++) {
    const item = imageItems[i];
    onProgress?.({
      phase: "encoding",
      percent: 70 + Math.round((i / Math.max(imageItems.length, 1)) * 20),
      currentItem: `Image ${i + 1}/${imageItems.length}`,
    });

    bundledImages.push({
      id: item.id,
      url: item.url,
      tourId: item.tourId,
      dataBase64: arrayBufferToBase64(item.data),
      mimeType: item.mimeType,
      sizeBytes: item.sizeBytes,
    });
  }

  onProgress?.({ phase: "packaging", percent: 90, currentItem: "Creating bundle..." });

  const bundle: TourBundle = {
    version: 1,
    exportedAt: new Date().toISOString(),
    tour,
    stops,
    audio: bundledAudio,
    images: bundledImages,
    visitPlanJson,
  };

  const json = JSON.stringify(bundle);
  const sizeBytes = new Blob([json]).size;
  const mb = sizeBytes / (1024 * 1024);

  onProgress?.({ phase: "complete", percent: 100, currentItem: "Export complete" });

  return {
    bundle,
    result: {
      success: true,
      sizeBytes,
      humanReadable: mb < 1 ? `${Math.round(mb * 1024)} KB` : `${mb.toFixed(1)} MB`,
      stopCount: stops.length,
      audioCount: bundledAudio.length,
      imageCount: bundledImages.length,
    },
  };
}

/**
 * Trigger a browser download of the tour bundle.
 */
export function downloadBundle(bundle: TourBundle, filename?: string): void {
  const json = JSON.stringify(bundle);
  const blob = new Blob([json], { type: "application/json" });
  const url = URL.createObjectURL(blob);

  const a = document.createElement("a");
  a.href = url;
  a.download = filename || `musestream-tour-${bundle.tour.tourId.slice(0, 8)}.json`;
  a.click();

  URL.revokeObjectURL(url);
}

// =============================================================================
// IMPORT
// =============================================================================

/**
 * Import a previously exported tour bundle into the local cache.
 */
export async function importTour(
  bundle: TourBundle,
  onProgress?: (progress: ExportProgress) => void,
): Promise<ImportResult> {
  if (bundle.version !== 1) {
    return {
      success: false,
      tourId: "",
      stopCount: 0,
      audioCount: 0,
      imageCount: 0,
      error: `Unsupported bundle version: ${bundle.version}`,
    };
  }

  const db = getTourDb();

  try {
    onProgress?.({ phase: "reading", percent: 0, currentItem: "Importing tour data..." });

    // Import tour metadata
    await db.tours.put(bundle.tour);

    // Import stops
    await db.stops.bulkPut(bundle.stops);

    onProgress?.({ phase: "encoding", percent: 20, currentItem: "Restoring audio..." });

    // Decode and import audio
    let audioImported = 0;
    for (let i = 0; i < bundle.audio.length; i++) {
      const item = bundle.audio[i];
      onProgress?.({
        phase: "encoding",
        percent: 20 + Math.round((i / Math.max(bundle.audio.length, 1)) * 50),
        currentItem: `Audio ${i + 1}/${bundle.audio.length}`,
      });

      const data = base64ToArrayBuffer(item.dataBase64);
      await db.audio.put({
        id: item.id,
        tourId: item.tourId,
        stopId: item.stopId,
        type: item.type,
        data,
        mimeType: item.mimeType,
        durationSeconds: item.durationSeconds,
        sizeBytes: data.byteLength,
        bitrate: 64,
        compressed: false,
      });
      audioImported++;
    }

    onProgress?.({ phase: "encoding", percent: 70, currentItem: "Restoring images..." });

    // Decode and import images
    let imagesImported = 0;
    for (let i = 0; i < bundle.images.length; i++) {
      const item = bundle.images[i];
      onProgress?.({
        phase: "encoding",
        percent: 70 + Math.round((i / Math.max(bundle.images.length, 1)) * 20),
        currentItem: `Image ${i + 1}/${bundle.images.length}`,
      });

      const data = base64ToArrayBuffer(item.dataBase64);
      await db.images.put({
        id: item.id,
        url: item.url,
        tourId: item.tourId,
        data,
        mimeType: item.mimeType,
        sizeBytes: data.byteLength,
      });
      imagesImported++;
    }

    // Restore VisitPlan JSON to localStorage
    if (bundle.visitPlanJson && typeof window !== "undefined") {
      window.localStorage.setItem(
        `musestream:visitplan:${bundle.tour.tourId}`,
        bundle.visitPlanJson,
      );
    }

    onProgress?.({ phase: "complete", percent: 100, currentItem: "Import complete" });

    return {
      success: true,
      tourId: bundle.tour.tourId,
      stopCount: bundle.stops.length,
      audioCount: audioImported,
      imageCount: imagesImported,
    };
  } catch (err) {
    return {
      success: false,
      tourId: bundle.tour.tourId || "",
      stopCount: 0,
      audioCount: 0,
      imageCount: 0,
      error: err instanceof Error ? err.message : String(err),
    };
  }
}

/**
 * Import from a File object (e.g., from a file input).
 */
export async function importTourFromFile(
  file: File,
  onProgress?: (progress: ExportProgress) => void,
): Promise<ImportResult> {
  try {
    const text = await file.text();
    const bundle = JSON.parse(text) as TourBundle;
    return importTour(bundle, onProgress);
  } catch (err) {
    return {
      success: false,
      tourId: "",
      stopCount: 0,
      audioCount: 0,
      imageCount: 0,
      error: `Invalid tour file: ${err instanceof Error ? err.message : String(err)}`,
    };
  }
}

// =============================================================================
// CACHE CLEANUP
// =============================================================================

/**
 * Remove all cached tours older than the specified number of days.
 */
export async function cleanupOldTours(maxAgeDays: number = 7): Promise<{
  removed: number;
  freedBytes: number;
}> {
  const db = getTourDb();
  const cutoff = new Date(Date.now() - maxAgeDays * 24 * 60 * 60 * 1000);

  const oldTours = await db.tours.where("downloadedAt").below(cutoff).toArray();
  let freedBytes = 0;

  for (const tour of oldTours) {
    const audioItems = await db.audio.where("tourId").equals(tour.tourId).toArray();
    const imageItems = await db.images.where("tourId").equals(tour.tourId).toArray();

    freedBytes += audioItems.reduce((sum, a) => sum + a.sizeBytes, 0);
    freedBytes += imageItems.reduce((sum, i) => sum + i.sizeBytes, 0);

    await db.stops.where("tourId").equals(tour.tourId).delete();
    await db.audio.where("tourId").equals(tour.tourId).delete();
    await db.images.where("tourId").equals(tour.tourId).delete();
    await db.tours.delete(tour.tourId);

    if (typeof window !== "undefined") {
      window.localStorage.removeItem(`musestream:visitplan:${tour.tourId}`);
    }
  }

  return { removed: oldTours.length, freedBytes };
}

/**
 * Get total cache size and tour count.
 */
export async function getCacheOverview(): Promise<{
  tourCount: number;
  totalSizeBytes: number;
  humanReadable: string;
  oldestTourDate: Date | null;
}> {
  const db = getTourDb();
  const tours = await db.tours.toArray();
  const totalSizeBytes = tours.reduce((sum, t) => sum + t.totalSizeBytes, 0);
  const mb = totalSizeBytes / (1024 * 1024);

  const oldest = tours.length > 0
    ? tours.reduce((min, t) => (t.downloadedAt < min ? t.downloadedAt : min), tours[0].downloadedAt)
    : null;

  return {
    tourCount: tours.length,
    totalSizeBytes,
    humanReadable: mb < 1 ? `${Math.round(mb * 1024)} KB` : `${mb.toFixed(1)} MB`,
    oldestTourDate: oldest,
  };
}

// =============================================================================
// UTILITIES
// =============================================================================

function arrayBufferToBase64(buffer: ArrayBuffer): string {
  const bytes = new Uint8Array(buffer);
  let binary = "";
  for (let i = 0; i < bytes.byteLength; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary);
}

function base64ToArrayBuffer(base64: string): ArrayBuffer {
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes.buffer;
}
