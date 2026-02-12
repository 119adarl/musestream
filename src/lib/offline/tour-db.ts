/**
 * =============================================================================
 * OFFLINE TOUR DATABASE — Dexie.js IndexedDB
 * =============================================================================
 *
 * Production-grade IndexedDB layer using Dexie.js for:
 *   - Tour data persistence (stops, scripts, metadata)
 *   - Audio blob storage (compressed 64kbps opus)
 *   - Floor plan SVG storage
 *   - Analytics event queue (background sync)
 *   - Differential update version tracking
 *
 * Schema versioning is managed by Dexie — safe schema migrations
 * happen automatically on version bump.
 */

import Dexie, { type Table } from "dexie";

// =============================================================================
// TABLE TYPES
// =============================================================================

/** A downloaded tour for offline use */
export interface OfflineTour {
  tourId: string;
  museumId: string;
  themeName: string;
  themeQuestion: string;
  estimatedDurationMin: number;
  openingScript: string;
  closingScript: string;
  /** Data version — incremented on every sync. Used for diff updates. */
  dataVersion: number;
  /** Content hash of the full tour — quick equality check */
  contentHash: string;
  downloadedAt: Date;
  lastAccessedAt: Date;
  /** Total download size in bytes */
  totalSizeBytes: number;
  /** Tour status */
  status: "downloading" | "complete" | "partial" | "stale";
}

/** A single stop within a downloaded tour */
export interface OfflineStop {
  /** Composite key: `${tourId}::${stopId}` */
  id: string;
  tourId: string;
  stopId: string;
  stopIndex: number;
  title: string;
  description: string;
  ssml: string | null;
  sectionHint: string;
  walkingDirections: string | null;
  imageUrl: string | null;
  qaContext: string | null;
  /** Per-stop content version for differential updates */
  contentVersion: number;
  /** Content hash — if unchanged, skip re-download */
  contentHash: string;
}

/** Cached audio blob */
export interface OfflineAudio {
  /** Key: `${tourId}::${stopId}::${type}` */
  id: string;
  tourId: string;
  stopId: string;
  type: "narration" | "opening" | "closing" | "transition";
  /** Audio data as ArrayBuffer (not Blob — Dexie serializes better) */
  data: ArrayBuffer;
  /** MIME type */
  mimeType: string;
  /** Duration in seconds */
  durationSeconds: number;
  /** Size in bytes */
  sizeBytes: number;
  /** Bitrate (kbps) — 64 for compressed, 320 for original */
  bitrate: number;
  /** Whether this was compressed client-side */
  compressed: boolean;
}

/** Cached floor plan SVG */
export interface OfflineFloorPlan {
  /** Key: `${museumId}::${floor}` */
  id: string;
  museumId: string;
  floor: string;
  /** SVG markup */
  svgData: string;
  /** Original source URL */
  sourceUrl: string | null;
  /** Size in bytes */
  sizeBytes: number;
  cachedAt: Date;
}

/** Cached artwork/stop image */
export interface OfflineImage {
  /** URL hash as key */
  id: string;
  url: string;
  tourId: string;
  /** Image data as ArrayBuffer */
  data: ArrayBuffer;
  mimeType: string;
  sizeBytes: number;
}

/** Queued analytics event for background sync */
export interface QueuedAnalyticsEvent {
  id?: number; // Auto-increment
  endpoint: string;
  method: string;
  headers: Record<string, string>;
  body: string;
  createdAt: Date;
  retryCount: number;
  /** Max age before we discard (ms) */
  maxAge: number;
}

/** Download progress tracking */
export interface DownloadProgress {
  tourId: string;
  totalItems: number;
  completedItems: number;
  totalBytes: number;
  downloadedBytes: number;
  currentPhase: "metadata" | "audio" | "images" | "floorplans" | "complete" | "error";
  error: string | null;
  startedAt: Date;
  updatedAt: Date;
}

// =============================================================================
// DATABASE CLASS
// =============================================================================

class TourDatabase extends Dexie {
  tours!: Table<OfflineTour, string>;
  stops!: Table<OfflineStop, string>;
  audio!: Table<OfflineAudio, string>;
  floorPlans!: Table<OfflineFloorPlan, string>;
  images!: Table<OfflineImage, string>;
  analyticsQueue!: Table<QueuedAnalyticsEvent, number>;
  downloadProgress!: Table<DownloadProgress, string>;

  constructor() {
    super("musestream-offline");

    this.version(1).stores({
      tours: "tourId, museumId, downloadedAt, lastAccessedAt, status",
      stops: "id, tourId, stopId, [tourId+stopIndex]",
      audio: "id, tourId, stopId, [tourId+type]",
      floorPlans: "id, museumId",
      images: "id, tourId, url",
      analyticsQueue: "++id, endpoint, createdAt",
      downloadProgress: "tourId, currentPhase",
    });
  }
}

// =============================================================================
// SINGLETON
// =============================================================================

let db: TourDatabase | null = null;

export function getTourDb(): TourDatabase {
  if (!db) {
    db = new TourDatabase();
  }
  return db;
}

// =============================================================================
// HELPER: Storage estimation
// =============================================================================

/**
 * Estimate how much storage a tour will need before downloading.
 * Returns estimate in bytes. Typical range: 50-100MB per tour.
 *
 * Breakdown:
 *   - Audio: ~1MB per minute of narration at 64kbps opus
 *   - Images: ~200KB per stop (compressed thumbnails)
 *   - Tour data: ~50KB (JSON metadata, scripts)
 *   - Floor plans: ~500KB (SVG)
 */
export function estimateTourSize(
  stopCount: number,
  estimatedDurationMin: number,
  hasFloorPlans: boolean
): {
  totalBytes: number;
  audioBytes: number;
  imageBytes: number;
  dataBytes: number;
  floorPlanBytes: number;
  humanReadable: string;
} {
  // 64kbps opus ≈ 480KB per minute of audio
  const audioBytes = Math.round(estimatedDurationMin * 480 * 1024);
  // ~200KB per stop image (compressed)
  const imageBytes = stopCount * 200 * 1024;
  // JSON metadata ~50KB
  const dataBytes = 50 * 1024;
  // Floor plan SVGs ~500KB total
  const floorPlanBytes = hasFloorPlans ? 500 * 1024 : 0;

  const totalBytes = audioBytes + imageBytes + dataBytes + floorPlanBytes;

  const mb = totalBytes / (1024 * 1024);
  const humanReadable = mb < 1 ? `${Math.round(mb * 1024)} KB` : `${mb.toFixed(1)} MB`;

  return { totalBytes, audioBytes, imageBytes, dataBytes, floorPlanBytes, humanReadable };
}

/**
 * Check available storage and whether we can fit a tour.
 */
export async function checkStorageAvailability(requiredBytes: number): Promise<{
  available: boolean;
  usedBytes: number;
  quotaBytes: number;
  remainingBytes: number;
  percentUsed: number;
}> {
  const estimate = await navigator.storage?.estimate?.();
  const usedBytes = estimate?.usage ?? 0;
  const quotaBytes = estimate?.quota ?? 0;
  const remainingBytes = quotaBytes - usedBytes;

  return {
    available: remainingBytes > requiredBytes * 1.2, // 20% headroom
    usedBytes,
    quotaBytes,
    remainingBytes,
    percentUsed: quotaBytes > 0 ? (usedBytes / quotaBytes) * 100 : 0,
  };
}

/**
 * Get total offline storage used by MuseStream.
 */
export async function getOfflineStorageStats(): Promise<{
  tourCount: number;
  totalSizeBytes: number;
  audioSizeBytes: number;
  imageSizeBytes: number;
  humanReadable: string;
}> {
  const tourDb = getTourDb();

  const tours = await tourDb.tours.count();

  const audioItems = await tourDb.audio.toArray();
  const audioSizeBytes = audioItems.reduce((sum, a) => sum + a.sizeBytes, 0);

  const imageItems = await tourDb.images.toArray();
  const imageSizeBytes = imageItems.reduce((sum, i) => sum + i.sizeBytes, 0);

  const totalSizeBytes = audioSizeBytes + imageSizeBytes;
  const mb = totalSizeBytes / (1024 * 1024);

  return {
    tourCount: tours,
    totalSizeBytes,
    audioSizeBytes,
    imageSizeBytes,
    humanReadable: mb < 1 ? `${Math.round(mb * 1024)} KB` : `${mb.toFixed(1)} MB`,
  };
}

export type { TourDatabase };
