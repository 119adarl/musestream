/**
 * =============================================================================
 * LIVE GALLERY STATUS SERVICE
 * =============================================================================
 *
 * Checks gallery availability in real-time by querying museum APIs:
 *   - AIC: /galleries endpoint → is_closed status
 *   - Met: /objects endpoint → GalleryNumber (empty = not on view)
 *   - Rijks: detail endpoint → location field (null = not displayed)
 *
 * Results are cached for 30 minutes — museums don't change gallery status
 * every minute, and we need to avoid hammering their APIs.
 *
 * If a check fails (network error), returns last known status with a
 * staleness flag so the caller can decide whether to trust it.
 *
 * Feeds into the gallery-status store for mid-tour rerouting.
 * =============================================================================
 */

import { safeFetch } from "@/lib/safe-fetch";
import {
  updateGalleryStatus,
  batchUpdateGalleryStatus,
  type GalleryStatusUpdate,
  type RealTimeGalleryStatus,
} from "@/lib/gallery-status";

// =============================================================================
// TYPES
// =============================================================================

export interface GalleryAvailability {
  galleryId: string;
  open: boolean;
  lastChecked: string;
  reason?: string;
  isStale: boolean;
  source: "api" | "cache" | "fallback";
}

export type GalleryStatusMap = Map<string, GalleryAvailability>;

interface CachedGalleryCheck {
  result: GalleryStatusMap;
  fetchedAt: number;
}

// =============================================================================
// CACHE (30-minute TTL)
// =============================================================================

const CACHE_TTL_MS = 30 * 60 * 1000;
const galleryCheckCache = new Map<string, CachedGalleryCheck>();

function getCachedResult(museumId: string): GalleryStatusMap | null {
  const cached = galleryCheckCache.get(museumId);
  if (!cached) return null;
  if (Date.now() - cached.fetchedAt > CACHE_TTL_MS) return null;
  return cached.result;
}

function setCachedResult(museumId: string, result: GalleryStatusMap): void {
  galleryCheckCache.set(museumId, { result, fetchedAt: Date.now() });
}

function getStaleResult(museumId: string): GalleryStatusMap | null {
  const cached = galleryCheckCache.get(museumId);
  if (!cached) return null;
  const staleMap: GalleryStatusMap = new Map();
  for (const [id, entry] of cached.result) {
    staleMap.set(id, { ...entry, isStale: true, source: "cache" });
  }
  return staleMap;
}

// =============================================================================
// PUBLIC API
// =============================================================================

/**
 * Check gallery availability for specific gallery IDs at a museum.
 * Returns a Map of galleryId → availability status.
 *
 * Workflow:
 *   1. Check 30-min cache → return immediately if fresh
 *   2. Fetch from museum API → cache + update gallery-status store
 *   3. On failure → return stale cache with staleness flag
 */
export async function getGalleryStatus(
  museumId: string,
  galleryIds: string[],
): Promise<GalleryStatusMap> {
  const cached = getCachedResult(museumId);
  if (cached) {
    const filtered: GalleryStatusMap = new Map();
    for (const gid of galleryIds) {
      const entry = cached.get(gid);
      if (entry) filtered.set(gid, entry);
      else filtered.set(gid, { galleryId: gid, open: true, lastChecked: new Date().toISOString(), isStale: false, source: "fallback" });
    }
    return filtered;
  }

  try {
    const fullMap = await fetchGalleryStatusFromAPI(museumId);
    setCachedResult(museumId, fullMap);
    syncToStatusStore(museumId, fullMap);

    const filtered: GalleryStatusMap = new Map();
    for (const gid of galleryIds) {
      const entry = fullMap.get(gid);
      if (entry) filtered.set(gid, entry);
      else filtered.set(gid, { galleryId: gid, open: true, lastChecked: new Date().toISOString(), isStale: false, source: "fallback" });
    }
    return filtered;
  } catch (err) {
    console.warn(`[LiveStatus] API check failed for ${museumId}, using stale cache:`, err);
    const stale = getStaleResult(museumId);
    if (stale) {
      const filtered: GalleryStatusMap = new Map();
      for (const gid of galleryIds) {
        const entry = stale.get(gid);
        if (entry) filtered.set(gid, entry);
        else filtered.set(gid, { galleryId: gid, open: true, lastChecked: new Date().toISOString(), isStale: true, source: "cache" });
      }
      return filtered;
    }
    const fallback: GalleryStatusMap = new Map();
    for (const gid of galleryIds) {
      fallback.set(gid, { galleryId: gid, open: true, lastChecked: new Date().toISOString(), isStale: true, source: "fallback" });
    }
    return fallback;
  }
}

/**
 * Force a fresh check, bypassing cache.
 */
export async function refreshGalleryStatus(museumId: string): Promise<GalleryStatusMap> {
  galleryCheckCache.delete(museumId);
  const fullMap = await fetchGalleryStatusFromAPI(museumId);
  setCachedResult(museumId, fullMap);
  syncToStatusStore(museumId, fullMap);
  return fullMap;
}

/**
 * Clear the cache for a museum (e.g., after a known gallery change).
 */
export function clearGalleryCache(museumId: string): void {
  galleryCheckCache.delete(museumId);
}

/** Exported for testing */
export function _clearAllCaches(): void {
  galleryCheckCache.clear();
}

// =============================================================================
// PRE-TOUR: VERIFY STOP AVAILABILITY
// =============================================================================

export interface StopAvailabilityInput {
  id: string;
  title: string;
  galleryId?: string;
  sectionHint?: string;
  /** Fallback candidates from the same section/theme for replacement */
  fallbackExhibitIds?: string[];
}

export interface ClosedStopInfo {
  stopId: string;
  title: string;
  galleryId: string;
  reason?: string;
}

export interface StopAvailabilityResult {
  /** Stops confirmed as available */
  available: StopAvailabilityInput[];
  /** Stops whose galleries are closed */
  closed: ClosedStopInfo[];
  /** Replacement stops swapped in for closed ones */
  replacements: StopAvailabilityInput[];
  /** Fraction of original stops that are unavailable (0-1) */
  unavailableRatio: number;
  /** True if >40% stops are unavailable — caller should alert user */
  highUnavailability: boolean;
  /** Any data staleness warnings */
  staleData: boolean;
}

/**
 * Before generating a tour, verify every planned stop's gallery is open.
 * If closed: remove, find replacements, log closure, flag high unavailability.
 */
export async function verifyStopAvailability(
  museumId: string,
  stops: StopAvailabilityInput[],
  allFallbackStops?: StopAvailabilityInput[],
): Promise<StopAvailabilityResult> {
  const galleryIds = stops
    .map((s) => s.galleryId)
    .filter((g): g is string => !!g);

  const uniqueGalleryIds = [...new Set(galleryIds)];

  if (uniqueGalleryIds.length === 0) {
    return {
      available: stops,
      closed: [],
      replacements: [],
      unavailableRatio: 0,
      highUnavailability: false,
      staleData: false,
    };
  }

  const statusMap = await getGalleryStatus(museumId, uniqueGalleryIds);

  const available: StopAvailabilityInput[] = [];
  const closed: ClosedStopInfo[] = [];
  let hasStaleData = false;

  for (const stop of stops) {
    if (!stop.galleryId) {
      available.push(stop);
      continue;
    }

    const status = statusMap.get(stop.galleryId);
    if (!status) {
      available.push(stop);
      continue;
    }

    if (status.isStale) hasStaleData = true;

    if (status.open) {
      available.push(stop);
    } else {
      closed.push({
        stopId: stop.id,
        title: stop.title,
        galleryId: stop.galleryId,
        reason: status.reason,
      });
    }
  }

  // Find replacement stops from fallbacks
  const replacements: StopAvailabilityInput[] = [];
  if (closed.length > 0 && allFallbackStops) {
    const closedIds = new Set(closed.map((c) => c.stopId));
    const availableIds = new Set(available.map((a) => a.id));

    for (const fallback of allFallbackStops) {
      if (replacements.length >= closed.length) break;
      if (closedIds.has(fallback.id) || availableIds.has(fallback.id)) continue;

      const fbStatus = fallback.galleryId
        ? statusMap.get(fallback.galleryId)
        : undefined;
      if (!fbStatus || fbStatus.open) {
        replacements.push(fallback);
        availableIds.add(fallback.id);
      }
    }
  }

  const unavailableRatio = stops.length > 0 ? closed.length / stops.length : 0;

  return {
    available: [...available, ...replacements],
    closed,
    replacements,
    unavailableRatio,
    highUnavailability: unavailableRatio > 0.4,
    staleData: hasStaleData,
  };
}

// =============================================================================
// MID-TOUR: REROUTE ON GALLERY CLOSURE
// =============================================================================

export interface RerouteResult {
  /** Whether rerouting was needed */
  needed: boolean;
  /** Gallery that was found closed */
  closedGalleryId?: string;
  /** Title of the stop that was affected */
  closedStopTitle?: string;
  /** Replacement stop (if one was found) */
  replacement?: StopAvailabilityInput;
  /** Spoken text for the guide to naturally redirect */
  spokenRedirect: string;
}

/**
 * Mid-tour heartbeat check (called every 15 min).
 * Checks if the next planned stop's gallery is still open.
 */
export async function checkMidTourReroute(
  museumId: string,
  nextStop: StopAvailabilityInput,
  fallbackStops?: StopAvailabilityInput[],
): Promise<RerouteResult> {
  if (!nextStop.galleryId) {
    return { needed: false, spokenRedirect: "" };
  }

  // Force a fresh check — bypass cache for mid-tour checks
  clearGalleryCache(museumId);
  const statusMap = await getGalleryStatus(museumId, [nextStop.galleryId]);
  const status = statusMap.get(nextStop.galleryId);

  if (!status || status.open) {
    return { needed: false, spokenRedirect: "" };
  }

  // Gallery is closed — find replacement
  let replacement: StopAvailabilityInput | undefined;
  if (fallbackStops && fallbackStops.length > 0) {
    for (const fb of fallbackStops) {
      if (fb.id === nextStop.id) continue;
      if (!fb.galleryId) {
        replacement = fb;
        break;
      }
      const fbStatus = await getGalleryStatus(museumId, [fb.galleryId]);
      const fbEntry = fbStatus.get(fb.galleryId);
      if (!fbEntry || fbEntry.open) {
        replacement = fb;
        break;
      }
    }
  }

  const spoken = replacement
    ? `I just checked and the gallery with "${nextStop.title}" is closed right now. But don't worry — let me take you somewhere equally fascinating instead. We're heading to "${replacement.title}".`
    : `I just checked and the gallery with "${nextStop.title}" is closed right now. Let's skip ahead to the next open gallery.`;

  return {
    needed: true,
    closedGalleryId: nextStop.galleryId,
    closedStopTitle: nextStop.title,
    replacement,
    spokenRedirect: spoken,
  };
}

// =============================================================================
// MUSEUM-SPECIFIC FETCHERS
// =============================================================================

async function fetchGalleryStatusFromAPI(museumId: string): Promise<GalleryStatusMap> {
  switch (museumId) {
    case "aic": return fetchAICGalleryStatus();
    case "met": return fetchMetGalleryStatus();
    case "rijks": return fetchRijksGalleryStatus();
    default: return new Map();
  }
}

// ── AIC: /galleries endpoint has is_closed ──────────────────────────────────

interface AICGalleryResponse {
  data: Array<{
    id: number;
    title: string;
    is_closed: boolean;
    floor?: string;
  }>;
}

async function fetchAICGalleryStatus(): Promise<GalleryStatusMap> {
  const result = await safeFetch<AICGalleryResponse>(
    "https://api.artic.edu/api/v1/galleries?limit=100&fields=id,title,is_closed,floor",
    { timeout: 10_000 },
  );

  const map: GalleryStatusMap = new Map();
  const now = new Date().toISOString();

  if (!result.success || !result.data?.data) return map;

  for (const gallery of result.data.data) {
    const galleryId = `gallery_${gallery.id}`;
    map.set(galleryId, {
      galleryId,
      open: !gallery.is_closed,
      lastChecked: now,
      reason: gallery.is_closed ? "Closed per AIC gallery schedule" : undefined,
      isStale: false,
      source: "api",
    });
  }

  return map;
}

// ── Met: sample on-view objects to infer gallery availability ────────────────

interface MetObjectResponse {
  objectID: number;
  GalleryNumber: string;
  department: string;
  title: string;
}

async function fetchMetGalleryStatus(): Promise<GalleryStatusMap> {
  const map: GalleryStatusMap = new Map();
  const now = new Date().toISOString();

  // The Met doesn't have a dedicated gallery status endpoint.
  // We check a sample of highlighted objects to see if their
  // GalleryNumber is populated (= on view) or empty (= not on view).
  const deptIds = [11, 21, 13, 6, 10];
  const galleryNumbers = new Set<string>();

  for (const deptId of deptIds) {
    const searchResult = await safeFetch<{ objectIDs: number[] | null }>(
      `https://collectionapi.metmuseum.org/public/collection/v1/search?isHighlight=true&isOnView=true&departmentId=${deptId}&q=*`,
      { timeout: 10_000 },
    );

    if (!searchResult.success || !searchResult.data?.objectIDs) continue;

    const sampleIds = searchResult.data.objectIDs.slice(0, 3);
    for (const objId of sampleIds) {
      const objResult = await safeFetch<MetObjectResponse>(
        `https://collectionapi.metmuseum.org/public/collection/v1/objects/${objId}`,
        { timeout: 10_000 },
      );

      if (objResult.success && objResult.data) {
        const gn = objResult.data.GalleryNumber;
        if (gn) galleryNumbers.add(gn);

        const deptKey = `dept_${deptId}`;
        const isOnView = !!gn;
        map.set(deptKey, {
          galleryId: deptKey,
          open: isOnView,
          lastChecked: now,
          reason: isOnView ? undefined : "Department section may not be on view currently",
          isStale: false,
          source: "api",
        });
      }
    }
  }

  return map;
}

// ── Rijks: detail endpoint → location field ─────────────────────────────────

async function fetchRijksGalleryStatus(): Promise<GalleryStatusMap> {
  const map: GalleryStatusMap = new Map();
  const now = new Date().toISOString();
  const apiKey = process.env.RIJKS_API_KEY;
  if (!apiKey) return map;

  const collectionTypes = ["painting", "print", "sculpture"];

  for (const type of collectionTypes) {
    const result = await safeFetch<{ artObjects: Array<{ objectNumber: string }> }>(
      `https://www.rijksmuseum.nl/api/en/collection?key=${apiKey}&ps=3&type=${type}&toppieces=True&imgonly=True`,
      { timeout: 10_000 },
    );

    if (!result.success || !result.data?.artObjects) continue;

    for (const obj of result.data.artObjects.slice(0, 2)) {
      const detailResult = await safeFetch<{ artObject: { location: string | null } }>(
        `https://www.rijksmuseum.nl/api/en/collection/${obj.objectNumber}?key=${apiKey}`,
        { timeout: 10_000 },
      );

      if (detailResult.success && detailResult.data?.artObject) {
        const loc = detailResult.data.artObject.location;
        const sectionId = `type_${type}`;
        map.set(sectionId, {
          galleryId: sectionId,
          open: loc !== null && loc !== "",
          lastChecked: now,
          reason: !loc ? `${type} section may not be on display currently` : undefined,
          isStale: false,
          source: "api",
        });
      }
    }
  }

  return map;
}

// =============================================================================
// SYNC TO GALLERY-STATUS STORE
// =============================================================================

function syncToStatusStore(museumId: string, statusMap: GalleryStatusMap): void {
  const updates: GalleryStatusUpdate[] = [];
  const now = new Date().toISOString();

  for (const [galleryId, availability] of statusMap) {
    const status: RealTimeGalleryStatus = availability.open ? "open" : "closed";
    updates.push({
      galleryId,
      museumId,
      status,
      reason: availability.reason,
      source: "partner_api",
      updatedAt: now,
      confidence: availability.isStale ? 0.5 : 1.0,
    });
  }

  if (updates.length > 0) {
    batchUpdateGalleryStatus(updates);
  }
}
