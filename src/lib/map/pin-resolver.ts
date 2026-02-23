/**
 * =============================================================================
 * PIN COORDINATE RESOLVER
 * =============================================================================
 * Populates (pinFloor, pinX, pinY) on VisitPlanStops so the TourMap can
 * render stop pins immediately.
 *
 * Resolution cascade:
 *   1. Exact DB match — museumObject with non-null pin coordinates
 *   2. Fuzzy title match — Levenshtein distance ≤ 3 against DB objects
 *   3. Gallery-based estimation — distribute pins within the gallery's area
 *   4. Section-based estimation — spread pins across the floor based on
 *      section order and known floor count
 */

import { prisma } from "@/lib/db";
import { bigramSimilarity } from "@/lib/content-ingestion/deduplication";

export interface PinCoordinates {
  pinFloor: string;
  pinX: number;
  pinY: number;
}

export interface PinResolutionResult {
  stopTitle: string;
  pin: PinCoordinates | null;
  method: "db_exact" | "db_fuzzy" | "gallery_estimate" | "section_estimate" | "unresolved";
}

interface StopInput {
  title: string;
  sectionHint: string;
  order: number;
}

// ─────────────────────────────────────────────────────────────────────────────
// Levenshtein distance (compact implementation for short strings)
// ─────────────────────────────────────────────────────────────────────────────

function levenshtein(a: string, b: string): number {
  const la = a.length;
  const lb = b.length;
  if (la === 0) return lb;
  if (lb === 0) return la;

  const matrix: number[][] = Array.from({ length: la + 1 }, (_, i) =>
    Array.from({ length: lb + 1 }, (_, j) => (i === 0 ? j : j === 0 ? i : 0)),
  );

  for (let i = 1; i <= la; i++) {
    for (let j = 1; j <= lb; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      matrix[i][j] = Math.min(
        matrix[i - 1][j] + 1,
        matrix[i][j - 1] + 1,
        matrix[i - 1][j - 1] + cost,
      );
    }
  }

  return matrix[la][lb];
}

// ─────────────────────────────────────────────────────────────────────────────
// Main resolver
// ─────────────────────────────────────────────────────────────────────────────

export async function resolveStopPins(
  museumId: string,
  stops: StopInput[],
): Promise<PinResolutionResult[]> {
  if (stops.length === 0) return [];

  // Fetch all museum objects with pin coordinates in one query
  let dbObjects: {
    id: string;
    title: string;
    pinFloor: string | null;
    pinX: number | null;
    pinY: number | null;
    galleryId: string | null;
    department: string | null;
  }[] = [];

  try {
    dbObjects = await prisma.museumObject.findMany({
      where: { museumId, isOnView: true },
      select: {
        id: true,
        title: true,
        pinFloor: true,
        pinX: true,
        pinY: true,
        galleryId: true,
        department: true,
      },
    });
  } catch {
    console.warn("[PinResolver] DB unavailable — using estimation only");
  }

  // Build lookup indexes
  const objectsWithPins = dbObjects.filter(
    (o) => o.pinFloor != null && o.pinX != null && o.pinY != null,
  );
  const exactTitleMap = new Map<string, typeof objectsWithPins[0]>();
  for (const obj of objectsWithPins) {
    exactTitleMap.set(obj.title.toLowerCase().trim(), obj);
  }

  // Fetch galleries for floor mapping
  let galleries: { id: string; name: string; galleryNumber: string | null; floor: string | null }[] = [];
  try {
    galleries = await prisma.gallery.findMany({
      where: { museumId },
      select: { id: true, name: true, galleryNumber: true, floor: true },
    });
  } catch {
    // gallery data unavailable
  }

  const galleryFloorMap = new Map<string, string>();
  for (const g of galleries) {
    if (g.floor) {
      galleryFloorMap.set(g.id, g.floor);
      if (g.galleryNumber) galleryFloorMap.set(g.galleryNumber, g.floor);
      galleryFloorMap.set(g.name.toLowerCase(), g.floor);
    }
  }

  // Resolve each stop
  const results: PinResolutionResult[] = [];

  for (const stop of stops) {
    const titleLower = stop.title.toLowerCase().trim();

    // 1. Exact match
    const exact = exactTitleMap.get(titleLower);
    if (exact) {
      results.push({
        stopTitle: stop.title,
        pin: { pinFloor: exact.pinFloor!, pinX: exact.pinX!, pinY: exact.pinY! },
        method: "db_exact",
      });
      continue;
    }

    // 2. Fuzzy match (Levenshtein ≤ 3 AND bigram similarity > 0.6)
    let bestFuzzy: typeof objectsWithPins[0] | null = null;
    let bestDist = Infinity;

    for (const obj of objectsWithPins) {
      const objLower = obj.title.toLowerCase().trim();
      const dist = levenshtein(titleLower, objLower);
      if (dist <= 3 && dist < bestDist) {
        const sim = bigramSimilarity(titleLower, objLower);
        if (sim > 0.6) {
          bestDist = dist;
          bestFuzzy = obj;
        }
      }
    }

    if (bestFuzzy) {
      results.push({
        stopTitle: stop.title,
        pin: { pinFloor: bestFuzzy.pinFloor!, pinX: bestFuzzy.pinX!, pinY: bestFuzzy.pinY! },
        method: "db_fuzzy",
      });
      continue;
    }

    // 3. Gallery-based estimation
    const galleryPin = estimateFromGallery(stop, dbObjects, galleryFloorMap);
    if (galleryPin) {
      results.push({
        stopTitle: stop.title,
        pin: galleryPin,
        method: "gallery_estimate",
      });
      continue;
    }

    // 4. Section-based estimation from sectionHint
    const sectionPin = estimateFromSection(stop, stops.length, galleryFloorMap);
    if (sectionPin) {
      results.push({
        stopTitle: stop.title,
        pin: sectionPin,
        method: "section_estimate",
      });
      continue;
    }

    // 5. Unresolved — fall back to evenly distributed positions
    results.push({
      stopTitle: stop.title,
      pin: null,
      method: "unresolved",
    });
  }

  // Post-pass: fill unresolved pins with evenly distributed positions
  fillUnresolved(results, stops);

  logResolution(results);
  return results;
}

// ─────────────────────────────────────────────────────────────────────────────
// Estimation helpers
// ─────────────────────────────────────────────────────────────────────────────

function estimateFromGallery(
  stop: StopInput,
  dbObjects: { title: string; galleryId: string | null; department: string | null; pinFloor: string | null; pinX: number | null; pinY: number | null }[],
  galleryFloorMap: Map<string, string>,
): PinCoordinates | null {
  // Try to match stop's sectionHint to a gallery
  const hint = stop.sectionHint.toLowerCase();
  const galleryNumMatch = hint.match(/gallery\s*(\d+)/i) || hint.match(/room\s*(\d+)/i);
  const galleryNum = galleryNumMatch?.[1];

  // Find objects in the same gallery that DO have pins
  const sameGalleryPinned = dbObjects.filter((o) => {
    if (!o.pinFloor || o.pinX == null || o.pinY == null) return false;
    if (galleryNum && o.galleryId) {
      return o.galleryId.includes(galleryNum);
    }
    if (o.department && hint.includes(o.department.toLowerCase())) {
      return true;
    }
    return false;
  });

  if (sameGalleryPinned.length > 0) {
    // Average the positions of objects in the same gallery and add jitter
    const avgX = sameGalleryPinned.reduce((s, o) => s + o.pinX!, 0) / sameGalleryPinned.length;
    const avgY = sameGalleryPinned.reduce((s, o) => s + o.pinY!, 0) / sameGalleryPinned.length;
    const jitter = 0.02 + Math.random() * 0.03;
    const angle = Math.random() * Math.PI * 2;

    return {
      pinFloor: sameGalleryPinned[0].pinFloor!,
      pinX: clamp(avgX + Math.cos(angle) * jitter, 0, 1),
      pinY: clamp(avgY + Math.sin(angle) * jitter, 0, 1),
    };
  }

  // If we at least know the floor from the gallery mapping
  if (galleryNum) {
    const floor = galleryFloorMap.get(galleryNum);
    if (floor) {
      return distributeOnFloor(stop.order, floor);
    }
  }

  return null;
}

function estimateFromSection(
  stop: StopInput,
  totalStops: number,
  galleryFloorMap: Map<string, string>,
): PinCoordinates | null {
  const hint = stop.sectionHint.toLowerCase();

  // Try to extract floor from sectionHint
  const floorMatch = hint.match(/(\d+)(?:st|nd|rd|th)?\s*floor/i)
    || hint.match(/floor\s*(\d+)/i)
    || hint.match(/level\s*(\d+)/i);
  const floor = floorMatch ? floorMatch[1] : null;

  // Check gallery floor map for section names
  let resolvedFloor = floor;
  if (!resolvedFloor) {
    for (const [key, val] of galleryFloorMap) {
      if (hint.includes(key)) {
        resolvedFloor = val;
        break;
      }
    }
  }

  if (resolvedFloor) {
    return distributeOnFloor(stop.order, resolvedFloor);
  }

  return null;
}

function distributeOnFloor(order: number, floor: string): PinCoordinates {
  // Distribute pins in a gentle arc across the floor
  const t = (order - 1) / Math.max(1, 10);
  const margin = 0.1;
  const range = 1 - 2 * margin;

  return {
    pinFloor: floor,
    pinX: clamp(margin + t * range + (Math.random() - 0.5) * 0.04, 0.05, 0.95),
    pinY: clamp(0.3 + Math.sin(t * Math.PI) * 0.3 + (Math.random() - 0.5) * 0.04, 0.05, 0.95),
  };
}

function fillUnresolved(results: PinResolutionResult[], stops: StopInput[]): void {
  // For any remaining unresolved pins, distribute them evenly
  const unresolvedIndices = results
    .map((r, i) => (r.pin === null ? i : -1))
    .filter((i) => i >= 0);

  if (unresolvedIndices.length === 0) return;

  // Try to infer the floor from nearby resolved stops
  const defaultFloor = results.find((r) => r.pin)?.pin?.pinFloor ?? "1";

  for (let k = 0; k < unresolvedIndices.length; k++) {
    const idx = unresolvedIndices[k];
    const stop = stops[idx];

    // Check if a neighbor stop has a resolved floor
    const nearbyFloor = findNearbyFloor(results, idx) ?? defaultFloor;

    results[idx] = {
      ...results[idx],
      pin: distributeOnFloor(stop.order, nearbyFloor),
      method: "section_estimate",
    };
  }
}

function findNearbyFloor(results: PinResolutionResult[], idx: number): string | null {
  // Look at adjacent resolved stops for floor info
  for (let d = 1; d <= 3; d++) {
    if (idx - d >= 0 && results[idx - d].pin) return results[idx - d].pin!.pinFloor;
    if (idx + d < results.length && results[idx + d].pin) return results[idx + d].pin!.pinFloor;
  }
  return null;
}

function clamp(v: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, v));
}

function logResolution(results: PinResolutionResult[]): void {
  const counts = { db_exact: 0, db_fuzzy: 0, gallery_estimate: 0, section_estimate: 0, unresolved: 0 };
  for (const r of results) counts[r.method]++;

  const resolved = results.filter((r) => r.pin !== null).length;
  console.log(
    `[PinResolver] ${resolved}/${results.length} stops have pin coordinates ` +
    `(exact=${counts.db_exact}, fuzzy=${counts.db_fuzzy}, ` +
    `gallery=${counts.gallery_estimate}, section=${counts.section_estimate}, ` +
    `unresolved=${counts.unresolved})`,
  );
}
