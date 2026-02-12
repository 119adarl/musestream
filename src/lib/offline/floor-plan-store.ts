/**
 * =============================================================================
 * OFFLINE FLOOR PLAN STORE
 * =============================================================================
 *
 * Manages static floor plan SVGs for offline-capable museum navigation.
 * No Google Maps tiles needed — we use pre-cached SVG floor plans with
 * stop markers overlaid dynamically.
 *
 * Architecture:
 *   - SVGs are stored in IndexedDB (via Dexie) during tour download
 *   - Also cached in Service Worker cache for URL interception
 *   - Floor plans are served from /floorplans/{museumId}/{floor}.svg
 *   - Client renders SVG inline with interactive stop markers
 *
 * Floor plan sources:
 *   1. Museum-provided SVGs (uploaded via admin)
 *   2. OCR-processed floor plan images (see floor-plan-ocr.ts)
 *   3. Manually created simplified diagrams
 */

import { getTourDb, type OfflineFloorPlan } from "./tour-db";

// =============================================================================
// TYPES
// =============================================================================

/** Stop marker on a floor plan */
export interface FloorPlanMarker {
  stopId: string;
  stopIndex: number;
  label: string;
  /** Normalized position (0-1) on the floor plan */
  x: number;
  y: number;
  /** Whether this is the current stop */
  isCurrent: boolean;
  /** Whether this stop has been visited */
  isVisited: boolean;
  /** Whether this stop is upcoming */
  isUpcoming: boolean;
}

/** Floor plan data for rendering */
export interface FloorPlanData {
  museumId: string;
  floor: string;
  svgContent: string;
  markers: FloorPlanMarker[];
  /** Whether this is from cache (offline) */
  isOffline: boolean;
}

// =============================================================================
// FLOOR PLAN STORE
// =============================================================================

/**
 * Get a floor plan SVG from offline storage.
 */
export async function getOfflineFloorPlan(
  museumId: string,
  floor: string
): Promise<string | null> {
  const db = getTourDb();
  const plan = await db.floorPlans.get(`${museumId}::${floor}`);
  return plan?.svgData ?? null;
}

/**
 * Get all cached floor plans for a museum.
 */
export async function getMuseumFloorPlans(
  museumId: string
): Promise<OfflineFloorPlan[]> {
  const db = getTourDb();
  return db.floorPlans.where("museumId").equals(museumId).toArray();
}

/**
 * Store a floor plan SVG for offline use.
 */
export async function cacheFloorPlan(
  museumId: string,
  floor: string,
  svgData: string,
  sourceUrl: string | null = null
): Promise<void> {
  const db = getTourDb();
  await db.floorPlans.put({
    id: `${museumId}::${floor}`,
    museumId,
    floor,
    svgData,
    sourceUrl,
    sizeBytes: new Blob([svgData]).size,
    cachedAt: new Date(),
  });
}

/**
 * Try to load a floor plan: first from IndexedDB, then from network,
 * then from Service Worker cache. Returns null if all fail.
 */
export async function loadFloorPlan(
  museumId: string,
  floor: string
): Promise<{ svgContent: string; isOffline: boolean } | null> {
  // 1. Try IndexedDB first (instant, works offline)
  const cached = await getOfflineFloorPlan(museumId, floor);
  if (cached) {
    return { svgContent: cached, isOffline: true };
  }

  // 2. Try network
  try {
    const url = `/floorplans/${museumId}/${floor}.svg`;
    const res = await fetch(url);
    if (res.ok) {
      const svgData = await res.text();
      // Cache for next time
      await cacheFloorPlan(museumId, floor, svgData, url);
      return { svgContent: svgData, isOffline: false };
    }
  } catch {
    // Network failed — that's fine
  }

  return null;
}

/**
 * Generate a simple placeholder floor plan SVG when no real one exists.
 * Shows gallery names in a grid layout.
 */
export function generatePlaceholderFloorPlan(
  galleries: Array<{ name: string; number?: string }>,
  width: number = 800,
  height: number = 600
): string {
  const cols = Math.ceil(Math.sqrt(galleries.length));
  const rows = Math.ceil(galleries.length / cols);
  const cellW = width / cols;
  const cellH = height / rows;

  let rects = "";
  for (let i = 0; i < galleries.length; i++) {
    const col = i % cols;
    const row = Math.floor(i / cols);
    const x = col * cellW + 4;
    const y = row * cellH + 4;
    const w = cellW - 8;
    const h = cellH - 8;

    const label = galleries[i].number
      ? `${galleries[i].number}: ${galleries[i].name}`
      : galleries[i].name;

    rects += `
      <rect x="${x}" y="${y}" width="${w}" height="${h}"
            rx="8" fill="#f5f0eb" stroke="#d4c8b8" stroke-width="1.5" />
      <text x="${x + w / 2}" y="${y + h / 2}" text-anchor="middle"
            dominant-baseline="central" font-size="12" fill="#6b5b4f"
            font-family="system-ui, sans-serif">${escapeXml(label)}</text>
    `;
  }

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}">
  <rect width="${width}" height="${height}" fill="#faf8f5" rx="12" />
  ${rects}
</svg>`;
}

function escapeXml(str: string): string {
  return str
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}
