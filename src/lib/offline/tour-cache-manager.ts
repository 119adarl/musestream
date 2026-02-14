/**
 * =============================================================================
 * TOUR CACHE MANAGER — Bridges VisitPlan ↔ Dexie offline storage
 * =============================================================================
 *
 * When a tour is generated, this module:
 *   1. Persists the VisitPlan JSON into the Dexie `tours` + `stops` tables
 *   2. Downloads and caches all pre-generated audio URLs as ArrayBuffers
 *   3. On retrieval, reconstructs a VisitPlan from cached data
 *
 * The visit page calls `getCachedVisitPlan()` when offline to seamlessly
 * continue the tour without any network requests.
 */

import { getTourDb } from "./tour-db";
import type {
  OfflineTour,
  OfflineStop,
  OfflineAudio,
} from "./tour-db";
import type { VisitPlan, VisitPlanStop } from "@/types/tour";

// =============================================================================
// CACHE A VISIT PLAN
// =============================================================================

/**
 * Cache an entire VisitPlan + its audio into IndexedDB (Dexie).
 *
 * This is called immediately after tour generation succeeds. It runs in the
 * background — the tour starts playing while caching happens.
 *
 * @returns Number of audio blobs successfully cached
 */
export async function cacheVisitPlan(plan: VisitPlan): Promise<number> {
  const db = getTourDb();

  // ── 1. Persist tour metadata ──────────────────────────────────────────────
  const tourRecord: OfflineTour = {
    tourId: plan.id,
    museumId: plan.museumId,
    themeName: plan.museumName,
    themeQuestion: "",
    estimatedDurationMin: plan.estimatedDurationMin,
    openingScript: plan.orientationText ?? "",
    closingScript: plan.reflectiveConclusionText ?? "",
    dataVersion: 1,
    contentHash: simpleHash(JSON.stringify(plan)),
    downloadedAt: new Date(),
    lastAccessedAt: new Date(),
    totalSizeBytes: 0,
    status: "downloading",
  };

  await db.tours.put(tourRecord);

  // ── 2. Persist each stop ──────────────────────────────────────────────────
  const stopRecords: OfflineStop[] = plan.stops.map(
    (stop: VisitPlanStop, idx: number) => {
      // Narration text lives in narrative.spokenNarration or legacy shortSpokenText
      const narrationText =
        stop.narrative?.spokenNarration ?? stop.shortSpokenText ?? "";

      return {
        id: `${plan.id}::${stop.id}`,
        tourId: plan.id,
        stopId: stop.id,
        stopIndex: idx,
        title: stop.title,
        description: narrationText,
        ssml: null,
        sectionHint: stop.sectionHint ?? "",
        walkingDirections: stop.walkingInstruction ?? null,
        imageUrl: null, // Images cached separately
        qaContext: null,
        contentVersion: 1,
        contentHash: simpleHash(stop.id + narrationText),
      };
    }
  );

  await db.stops.bulkPut(stopRecords);

  // ── 3. Store the full VisitPlan JSON for perfect reconstruction ────────
  // We store it as a "metadata" entry in the tours table via a separate key.
  // This lets us return the exact original object on cache hit.
  try {
    // Use localStorage as a quick JSON store for the full plan
    // (Dexie tours table has a fixed schema — this avoids schema migration)
    if (typeof window !== "undefined") {
      const key = `musestream:visitplan:${plan.id}`;
      window.localStorage.setItem(key, JSON.stringify(plan));
    }
  } catch {
    // localStorage full or unavailable — stop records are still cached
  }

  // ── 4. Download and cache audio for each stop ─────────────────────────
  let audioCached = 0;

  const audioPromises = plan.stops.map(async (stop: VisitPlanStop) => {
    const audioUrl = (stop as VisitPlanStop & { audioUrl?: string }).audioUrl;
    if (!audioUrl) return;

    try {
      const resp = await fetch(audioUrl);
      if (!resp.ok) return;

      const arrayBuffer = await resp.arrayBuffer();
      const mimeType = resp.headers.get("content-type") || "audio/mpeg";

      const audioRecord: OfflineAudio = {
        id: `${plan.id}::${stop.id}::narration`,
        tourId: plan.id,
        stopId: stop.id,
        type: "narration",
        data: arrayBuffer,
        mimeType,
        durationSeconds: stop.durationMin * 60,
        sizeBytes: arrayBuffer.byteLength,
        bitrate: 64,
        compressed: false,
      };

      await db.audio.put(audioRecord);
      audioCached++;
    } catch {
      // Audio download failed — stop data is still cached (text-only fallback)
    }
  });

  await Promise.allSettled(audioPromises);

  // ── 5. Update tour status ─────────────────────────────────────────────
  const totalSize = await db.audio
    .where("tourId")
    .equals(plan.id)
    .toArray()
    .then((items) => items.reduce((sum, a) => sum + a.sizeBytes, 0));

  await db.tours.update(plan.id, {
    status: audioCached > 0 ? "complete" : "partial",
    totalSizeBytes: totalSize,
  });

  console.log(
    `[OfflineCache] Cached tour ${plan.id}: ${stopRecords.length} stops, ${audioCached} audio blobs, ${(totalSize / 1024 / 1024).toFixed(1)} MB`
  );

  return audioCached;
}

// =============================================================================
// RETRIEVE A CACHED VISIT PLAN
// =============================================================================

/**
 * Retrieve a full VisitPlan from the cache.
 *
 * Tries localStorage first (perfect reconstruction), then falls back to
 * rebuilding from Dexie stops.
 */
export async function getCachedVisitPlan(tourId: string): Promise<VisitPlan | null> {
  // ── Try localStorage (exact JSON) ─────────────────────────────────────
  if (typeof window !== "undefined") {
    try {
      const key = `musestream:visitplan:${tourId}`;
      const raw = window.localStorage.getItem(key);
      if (raw) {
        const plan = JSON.parse(raw) as VisitPlan;
        // Update last accessed
        const db = getTourDb();
        await db.tours.update(tourId, { lastAccessedAt: new Date() }).catch(() => {});
        return plan;
      }
    } catch {
      // Fall through to Dexie reconstruction
    }
  }

  // ── Rebuild from Dexie ────────────────────────────────────────────────
  const db = getTourDb();
  const tourMeta = await db.tours.get(tourId);
  if (!tourMeta) return null;

  const stops = await db.stops
    .where("tourId")
    .equals(tourId)
    .sortBy("stopIndex");

  if (stops.length === 0) return null;

  // Update last accessed
  await db.tours.update(tourId, { lastAccessedAt: new Date() }).catch(() => {});

  // Reconstruct a minimal VisitPlan (good enough for offline playback)
  const reconstructed: VisitPlan = {
    id: tourId,
    museumId: tourMeta.museumId,
    museumName: tourMeta.themeName,
    createdAt: tourMeta.downloadedAt.toISOString(),
    estimatedDurationMin: tourMeta.estimatedDurationMin,
    stops: stops.map((s) => ({
      id: s.stopId,
      order: s.stopIndex + 1,
      title: s.title,
      sectionHint: s.sectionHint,
      durationMin: 3,
      spokenNarration: s.description,
      walkingDirections: s.walkingDirections,
      imageUrl: s.imageUrl,
    })) as unknown as VisitPlanStop[],
    conflicts: [],
    orientationText: tourMeta.openingScript || undefined,
    reflectiveConclusionText: tourMeta.closingScript || undefined,
  };

  return reconstructed;
}

// =============================================================================
// GET CACHED AUDIO FOR A STOP
// =============================================================================

/**
 * Retrieve cached audio as an object URL for immediate playback.
 */
export async function getCachedAudioUrl(
  tourId: string,
  stopId: string,
  type: "narration" | "opening" | "closing" | "transition" = "narration"
): Promise<string | null> {
  const db = getTourDb();
  const key = `${tourId}::${stopId}::${type}`;

  const audio = await db.audio.get(key);
  if (!audio) return null;

  const blob = new Blob([audio.data], { type: audio.mimeType });
  return URL.createObjectURL(blob);
}

// =============================================================================
// CHECK IF A TOUR IS CACHED
// =============================================================================

export async function isTourCached(tourId: string): Promise<boolean> {
  const db = getTourDb();
  const tour = await db.tours.get(tourId);
  return tour != null && (tour.status === "complete" || tour.status === "partial");
}

/**
 * Count how many stops ahead have cached audio.
 */
export async function countCachedAudioAhead(
  tourId: string,
  currentStopIndex: number
): Promise<number> {
  const db = getTourDb();
  const stops = await db.stops
    .where("tourId")
    .equals(tourId)
    .sortBy("stopIndex");

  let count = 0;
  for (const stop of stops.slice(currentStopIndex + 1)) {
    const key = `${tourId}::${stop.stopId}::narration`;
    const audio = await db.audio.get(key);
    if (audio) count++;
    else break; // Stop at first gap
  }

  return count;
}

// =============================================================================
// CLEANUP
// =============================================================================

/**
 * Remove tours older than `days` from the cache.
 */
export async function pruneOldTours(days: number = 7): Promise<number> {
  const db = getTourDb();
  const cutoff = new Date(Date.now() - days * 24 * 60 * 60 * 1000);

  const oldTours = await db.tours
    .where("downloadedAt")
    .below(cutoff)
    .toArray();

  for (const tour of oldTours) {
    await db.stops.where("tourId").equals(tour.tourId).delete();
    await db.audio.where("tourId").equals(tour.tourId).delete();
    await db.tours.delete(tour.tourId);

    if (typeof window !== "undefined") {
      window.localStorage.removeItem(`musestream:visitplan:${tour.tourId}`);
    }
  }

  if (oldTours.length > 0) {
    console.log(`[OfflineCache] Pruned ${oldTours.length} tour(s) older than ${days} days`);
  }

  return oldTours.length;
}

// =============================================================================
// UTILITY
// =============================================================================

function simpleHash(str: string): string {
  let hash = 0;
  for (let i = 0; i < str.length; i++) {
    const ch = str.charCodeAt(i);
    hash = ((hash << 5) - hash) + ch;
    hash = hash & hash;
  }
  return Math.abs(hash).toString(36);
}
