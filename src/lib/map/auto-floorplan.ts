/**
 * =============================================================================
 * AUTO-FLOORPLAN GENERATOR
 * =============================================================================
 *
 * When a museum has no admin-uploaded floorplan images, this module generates
 * a simplified SVG floor plan from gallery data:
 *   - Rectangles representing galleries, labeled with gallery names
 *   - Arranged by floor number
 *   - Connected by corridors
 *   - Uses the museum's warm palette (terracotta, sage, warm grays)
 *
 * The output is a self-contained SVG data URI usable as FloorplanData.imageUrl.
 * Auto-generated floorplans are marked with source: "auto-generated" so the
 * TourMap component can distinguish them from real images.
 *
 * Walking order from static museum data (when available) is used to
 * approximate physical layout.
 */

import type { FloorplanData } from "@/components/tour-map";
import { MUSEUMS, type MuseumSection, type MuseumInfo } from "@/lib/museum-data";

// ── Colors (museum palette) ──────────────────────────────────────────────────

const COLORS = {
  bg: "#faf8f5",
  galleryFill: "#f5f0ea",
  galleryStroke: "#d4c8b8",
  galleryHighlight: "#c4704b",
  corridorStroke: "#c9bfb0",
  text: "#5c564e",
  textLight: "#8a8279",
  floorLabel: "#c4704b",
  entranceFill: "#e8e0d4",
};

const SVG_WIDTH = 800;
const SVG_HEIGHT = 600;

// ── Types ────────────────────────────────────────────────────────────────────

export interface GalleryInfo {
  id: string;
  name: string;
  floor: string | null;
  galleryNumber: string | null;
  objectCount: number;
  walkingOrder?: number;
}

export interface AutoFloorplanResult {
  floorplans: FloorplanData[];
  source: "auto-generated";
}

// ── Main entry point ─────────────────────────────────────────────────────────

/**
 * Generate simplified SVG floorplans from gallery data.
 * Falls back to static museum data for walking order when available.
 */
export function generateAutoFloorplans(
  museumId: string,
  galleries: GalleryInfo[],
): AutoFloorplanResult {
  if (galleries.length === 0) {
    return { floorplans: [], source: "auto-generated" };
  }

  // Enrich with walking order from static museum data
  const staticMuseum = MUSEUMS[museumId];
  const enriched = enrichWithWalkingOrder(galleries, staticMuseum);

  // Group galleries by floor
  const byFloor = groupByFloor(enriched);
  const floorKeys = Object.keys(byFloor).sort(compareFloorLabels);

  const floorplans: FloorplanData[] = floorKeys.map((floor, idx) => {
    const floorGalleries = byFloor[floor];
    const svg = generateFloorSVG(floor, floorGalleries, idx, floorKeys.length);

    return {
      id: `auto_${museumId}_${floor.replace(/\s+/g, "_").toLowerCase()}`,
      floor,
      floorLabel: floor,
      floorOrder: idx,
      imageUrl: svgToDataUri(svg),
      imageWidth: SVG_WIDTH,
      imageHeight: SVG_HEIGHT,
      description: "auto-generated",
    };
  });

  return { floorplans, source: "auto-generated" };
}

// ── SVG Generation ───────────────────────────────────────────────────────────

function generateFloorSVG(
  floorLabel: string,
  galleries: GalleryInfo[],
  floorIdx: number,
  totalFloors: number,
): string {
  const sorted = [...galleries].sort((a, b) =>
    (a.walkingOrder ?? 999) - (b.walkingOrder ?? 999),
  );

  const positions = layoutGalleries(sorted);
  const corridors = buildCorridors(positions);

  const gallerySvg = positions.map((pos) => {
    const isEntrance = pos.gallery.name.toLowerCase().includes("entrance")
      || pos.gallery.walkingOrder === 0;

    return `
    <g>
      <!-- Gallery rectangle -->
      <rect
        x="${pos.x}" y="${pos.y}"
        width="${pos.w}" height="${pos.h}"
        rx="8" ry="8"
        fill="${isEntrance ? COLORS.entranceFill : COLORS.galleryFill}"
        stroke="${COLORS.galleryStroke}"
        stroke-width="1.5"
      />
      <!-- Gallery name -->
      <text
        x="${pos.x + pos.w / 2}" y="${pos.y + pos.h / 2 - 4}"
        text-anchor="middle" dominant-baseline="central"
        fill="${COLORS.text}"
        font-family="Georgia, serif"
        font-size="12"
        font-weight="600"
      >${escapeXml(truncate(pos.gallery.name, 22))}</text>
      <!-- Object count -->
      ${pos.gallery.objectCount > 0 ? `
      <text
        x="${pos.x + pos.w / 2}" y="${pos.y + pos.h / 2 + 14}"
        text-anchor="middle" dominant-baseline="central"
        fill="${COLORS.textLight}"
        font-family="system-ui, sans-serif"
        font-size="10"
      >${pos.gallery.objectCount} work${pos.gallery.objectCount !== 1 ? "s" : ""}</text>` : ""}
      ${isEntrance ? `
      <text
        x="${pos.x + pos.w / 2}" y="${pos.y + pos.h - 8}"
        text-anchor="middle"
        fill="${COLORS.floorLabel}"
        font-family="system-ui, sans-serif"
        font-size="9"
        font-weight="700"
        letter-spacing="0.5"
      >ENTRANCE</text>` : ""}
    </g>`;
  });

  const corridorSvg = corridors.map(
    (c) => `
    <line
      x1="${c.x1}" y1="${c.y1}" x2="${c.x2}" y2="${c.y2}"
      stroke="${COLORS.corridorStroke}"
      stroke-width="2"
      stroke-dasharray="6 4"
      stroke-linecap="round"
    />`,
  );

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${SVG_WIDTH} ${SVG_HEIGHT}" width="${SVG_WIDTH}" height="${SVG_HEIGHT}">
  <defs>
    <filter id="shadow" x="-4%" y="-4%" width="108%" height="108%">
      <feDropShadow dx="0" dy="1" stdDeviation="3" flood-color="#00000010"/>
    </filter>
  </defs>

  <!-- Background -->
  <rect width="${SVG_WIDTH}" height="${SVG_HEIGHT}" fill="${COLORS.bg}" rx="12"/>

  <!-- Floor label -->
  <text
    x="${SVG_WIDTH / 2}" y="36"
    text-anchor="middle"
    fill="${COLORS.floorLabel}"
    font-family="Georgia, serif"
    font-size="18"
    font-weight="700"
  >${escapeXml(floorLabel)}</text>

  <!-- Floor subtitle -->
  <text
    x="${SVG_WIDTH / 2}" y="54"
    text-anchor="middle"
    fill="${COLORS.textLight}"
    font-family="system-ui, sans-serif"
    font-size="11"
  >${galleries.length} galler${galleries.length !== 1 ? "ies" : "y"} on this floor</text>

  <!-- Corridors -->
  ${corridorSvg.join("\n")}

  <!-- Galleries -->
  <g filter="url(#shadow)">
    ${gallerySvg.join("\n")}
  </g>
</svg>`;
}

// ── Layout Engine ────────────────────────────────────────────────────────────

interface GalleryPosition {
  gallery: GalleryInfo;
  x: number;
  y: number;
  w: number;
  h: number;
}

interface Corridor {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
}

/**
 * Arrange gallery rectangles in a natural museum-like layout.
 * Uses walking order to place galleries in a serpentine pattern.
 */
function layoutGalleries(galleries: GalleryInfo[]): GalleryPosition[] {
  const n = galleries.length;
  if (n === 0) return [];

  const marginX = 60;
  const marginTop = 75;
  const marginBottom = 30;
  const gapX = 24;
  const gapY = 24;

  const usableW = SVG_WIDTH - marginX * 2;
  const usableH = SVG_HEIGHT - marginTop - marginBottom;

  // Determine grid dimensions
  const cols = Math.min(n, Math.ceil(Math.sqrt(n * 1.5)));
  const rows = Math.ceil(n / cols);

  const cellW = (usableW - gapX * (cols - 1)) / cols;
  const cellH = Math.min((usableH - gapY * (rows - 1)) / rows, 120);
  const galW = Math.min(cellW, 180);
  const galH = Math.min(cellH, 90);

  const positions: GalleryPosition[] = [];

  for (let i = 0; i < n; i++) {
    const row = Math.floor(i / cols);
    // Serpentine: odd rows go right-to-left
    const colInRow = i % cols;
    const col = row % 2 === 0 ? colInRow : Math.min(cols, n - row * cols) - 1 - colInRow;

    const galleriesInRow = Math.min(cols, n - row * cols);
    const rowWidth = galleriesInRow * galW + (galleriesInRow - 1) * gapX;
    const rowOffsetX = (usableW - rowWidth) / 2;

    const x = marginX + rowOffsetX + col * (galW + gapX);
    const y = marginTop + row * (galH + gapY);

    positions.push({ gallery: galleries[i], x, y, w: galW, h: galH });
  }

  return positions;
}

/**
 * Build corridor lines connecting adjacent galleries.
 */
function buildCorridors(positions: GalleryPosition[]): Corridor[] {
  const corridors: Corridor[] = [];

  for (let i = 0; i < positions.length - 1; i++) {
    const a = positions[i];
    const b = positions[i + 1];

    const ax = a.x + a.w / 2;
    const ay = a.y + a.h / 2;
    const bx = b.x + b.w / 2;
    const by = b.y + b.h / 2;

    corridors.push({ x1: ax, y1: ay, x2: bx, y2: by });
  }

  return corridors;
}

// ── Helpers ──────────────────────────────────────────────────────────────────

function enrichWithWalkingOrder(
  galleries: GalleryInfo[],
  museum: MuseumInfo | undefined,
): GalleryInfo[] {
  if (!museum) return galleries;

  return galleries.map((g) => {
    // Match by name similarity
    const match = museum.sections.find(
      (s) => s.name.toLowerCase() === g.name.toLowerCase()
        || s.id === g.id
        || (g.galleryNumber && s.id.includes(g.galleryNumber)),
    );

    return { ...g, walkingOrder: match?.walkingOrder ?? g.walkingOrder };
  });
}

function groupByFloor(
  galleries: GalleryInfo[],
): Record<string, GalleryInfo[]> {
  const groups: Record<string, GalleryInfo[]> = {};

  for (const g of galleries) {
    const floor = g.floor || "Main Floor";
    if (!groups[floor]) groups[floor] = [];
    groups[floor].push(g);
  }

  return groups;
}

function compareFloorLabels(a: string, b: string): number {
  const aNum = extractNum(a);
  const bNum = extractNum(b);
  return aNum - bNum;
}

function extractNum(label: string): number {
  if (/ground|main|entrada|lobby/i.test(label)) return 0;
  if (/basement|sous|under|mezzanine/i.test(label)) return -1;
  const m = label.match(/(\d+)/);
  return m ? parseInt(m[1], 10) : 0;
}

function escapeXml(s: string): string {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

function truncate(s: string, max: number): string {
  return s.length > max ? s.slice(0, max - 1) + "…" : s;
}

function svgToDataUri(svg: string): string {
  const encoded = encodeURIComponent(svg)
    .replace(/'/g, "%27")
    .replace(/"/g, "%22");
  return `data:image/svg+xml,${encoded}`;
}
