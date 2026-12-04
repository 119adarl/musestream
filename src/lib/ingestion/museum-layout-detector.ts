/**
 * =============================================================================
 * MUSEUM LAYOUT AUTO-DETECTION FROM WEBSITES
 * =============================================================================
 *
 * Extracts physical layout information from museum websites to improve
 * walking directions and stop sequencing.
 *
 * Detection pipeline:
 *   1. FLOOR PLAN PAGE — Find "Floor Plan", "Gallery Map", "Plan Your Visit"
 *   2. GALLERY STRUCTURE — Extract gallery names, floor numbers, wings
 *   3. PDF FLOOR PLAN — Download and extract text from linked PDFs
 *   4. NAV STRUCTURE — Infer layout from website navigation menus
 *   5. LAYOUT TYPE — Classify as linear | hub-spoke | multi-floor | campus
 *
 * Output: DetectedMuseumLayout stored in the Museum record.
 */

import * as cheerio from "cheerio";

import { fetchPageSafe } from "./museum-website-scraper";
import { isPathAllowed, type RobotsRules } from "./exhibition-scraper";

/**
 * Derived from cheerio.load so these stay correct regardless of which cheerio
 * typings (bundled 1.x or the legacy @types/cheerio) the compiler resolves.
 */
type CheerioRoot = ReturnType<typeof cheerio.load>;
type CheerioSelection = ReturnType<CheerioRoot>;

// =============================================================================
// TYPES
// =============================================================================

/** Layout archetype — matches universal-walking-directions.ts */
export type LayoutType = "linear" | "hub-spoke" | "multi-floor" | "campus";

/** A gallery discovered from website parsing */
export interface DetectedGallery {
  name: string;
  floor?: string;
  wing?: string;
  /** Order this gallery appeared in the source page (lower = earlier/closer to entrance) */
  walkingOrder: number;
  /** Source of the data */
  source: "floor-plan-page" | "pdf-extract" | "nav-structure" | "collection-page";
}

/** A floor discovered from the layout */
export interface DetectedFloor {
  name: string;
  /** Numeric level if parseable (0 = ground, negative = basement) */
  level?: number;
  galleries: DetectedGallery[];
}

/** Full auto-detected museum layout */
export interface DetectedMuseumLayout {
  layoutType: LayoutType;
  floorCount: number;
  galleryNames: string[];
  floors: DetectedFloor[];
  /** Estimated walking order of gallery names (first = start near entrance) */
  walkingSequence: string[];
  /** Confidence in the detection (0-1) */
  confidence: number;
  /** How the layout was detected */
  detectedFrom: ("floor-plan-page" | "pdf-extract" | "nav-structure" | "collection-page")[];
  warnings: string[];
}

// =============================================================================
// CONSTANTS
// =============================================================================

/** Paths that likely contain floor plan or layout info (ordered by likelihood) */
const LAYOUT_PATHS = [
  "/visit",
  "/visit/floor-plan",
  "/floor-plan",
  "/visit/map",
  "/visit/galleries",
  "/galleries",
  "/plan-your-visit",
  "/floorplan",
  "/visit/gallery-map",
  "/gallery-map",
  "/map",
  "/visit/plan",
  "/plan",
  "/en/visit",
  "/en/visit/floor-plan",
  "/en/galleries",
];

/** Keywords that indicate a floor plan page */
const FLOOR_PLAN_KEYWORDS = [
  "floor plan", "floor map", "gallery map", "visitor map",
  "plan your visit", "museum map", "building map",
  "pianta", "plan du musée", "grundriss", "plano del museo",
  "plattegrond", "floorplan",
];

/** Patterns for extracting floor numbers from text */
const FLOOR_PATTERNS = [
  /(?:floor|level|étage|planta|stockwerk|piano)\s*(\d+|[A-Z])/gi,
  /(\d+)(?:st|nd|rd|th)\s*floor/gi,
  /(?:ground|main|lobby|basement|lower|upper)\s*(?:floor|level)/gi,
  /(?:first|second|third|fourth|fifth)\s*floor/gi,
  /(?:rez-de-chaussée|erdgeschoss|planta baja|piano terra)/gi,
];

/** Patterns for wing names */
const WING_PATTERNS = [
  /(?:north|south|east|west|main|new|old)\s*wing/gi,
  /wing\s+[A-Z]/gi,
  /(?:aile|flügel|ala)\s+\w+/gi,
  /(?:pavilion|building|annex|extension)/gi,
];

/** Patterns for gallery identifiers */
const GALLERY_PATTERNS = [
  /gallery\s*(\d+[A-Z]?)/gi,
  /room\s*(\d+[A-Z]?)/gi,
  /salle?\s*(\d+[A-Z]?)/gi,
  /raum\s*(\d+[A-Z]?)/gi,
  /sala\s*(\d+[A-Z]?)/gi,
  /hall\s*(\d+[A-Z]?)/gi,
];

// =============================================================================
// MAIN ENTRY POINT
// =============================================================================

export interface LayoutDetectionOptions {
  /** Museum website base URL */
  websiteUrl: string;
  /** Existing robots rules (reuse from scraper) */
  robots?: RobotsRules;
  /** Skip robots.txt checking */
  skipRobots?: boolean;
  /** Custom fetcher (for testing) */
  fetcher?: typeof fetchPageSafe;
  /** Max pages to fetch for layout detection */
  maxPages?: number;
}

/**
 * Detect museum layout from the website.
 *
 * Tries multiple strategies in priority order:
 *   1. Dedicated floor plan page
 *   2. PDF floor plan extraction
 *   3. Navigation menu structure
 *   4. Collection page organization
 */
export async function detectMuseumLayout(
  options: LayoutDetectionOptions,
): Promise<DetectedMuseumLayout> {
  const {
    websiteUrl,
    robots,
    skipRobots = false,
    fetcher = fetchPageSafe,
    maxPages = 5,
  } = options;

  const warnings: string[] = [];
  const allGalleries: DetectedGallery[] = [];
  const detectedFrom: DetectedMuseumLayout["detectedFrom"] = [];
  let pagesFetched = 0;

  // ── Strategy 1: Floor plan / layout pages ─────────────────────────────
  for (const path of LAYOUT_PATHS) {
    if (pagesFetched >= maxPages) break;

    if (!skipRobots && robots && !isPathAllowed(path, robots)) continue;

    const url = new URL(path, websiteUrl).toString();
    const { html, ok } = await fetcher(url);
    pagesFetched++;

    if (!ok || !html || html.length < 200) continue;

    const $ = cheerio.load(html);
    const pageText = $("body").text().toLowerCase();

    const isFloorPlanPage = FLOOR_PLAN_KEYWORDS.some((kw) =>
      pageText.includes(kw),
    );

    if (isFloorPlanPage) {
      const galleries = extractGalleriesFromFloorPlanPage($, url);
      if (galleries.length > 0) {
        allGalleries.push(...galleries);
        if (!detectedFrom.includes("floor-plan-page")) {
          detectedFrom.push("floor-plan-page");
        }
      }

      // Check for linked PDF floor plans
      const pdfLinks = extractPdfLinks($, websiteUrl);
      if (pdfLinks.length > 0 && pagesFetched < maxPages) {
        for (const pdfUrl of pdfLinks.slice(0, 2)) {
          const pdfGalleries = await extractLayoutFromPdf(pdfUrl, fetcher);
          pagesFetched++;
          if (pdfGalleries.length > 0) {
            allGalleries.push(...pdfGalleries);
            if (!detectedFrom.includes("pdf-extract")) {
              detectedFrom.push("pdf-extract");
            }
          }
        }
      }
    }

    // Extract nav structure from every successfully fetched page
    const navGalleries = extractFromNavStructure($, url);
    if (navGalleries.length > 0) {
      allGalleries.push(...navGalleries);
      if (!detectedFrom.includes("nav-structure")) {
        detectedFrom.push("nav-structure");
      }
    }
  }

  // ── Strategy 2: Infer from collection page structure ──────────────────
  // Always attempt this if we haven't found enough galleries yet,
  // even if the layout page budget is exhausted.
  if (allGalleries.length < 3) {
    const collectionPaths = ["/collection", "/collections", "/en/collection"];
    for (const collectionPath of collectionPaths) {
      if (skipRobots || !robots || isPathAllowed(collectionPath, robots)) {
        const url = new URL(collectionPath, websiteUrl).toString();
        const { html, ok } = await fetcher(url);
        pagesFetched++;

        if (ok && html && html.length > 200) {
          const $ = cheerio.load(html);
          const inferred = inferLayoutFromCollectionPage($, url);
          if (inferred.length > 0) {
            allGalleries.push(...inferred);
            if (!detectedFrom.includes("collection-page")) {
              detectedFrom.push("collection-page");
            }
            break;
          }
        }
      }
    }
  }

  // ── Build the layout ──────────────────────────────────────────────────
  const deduped = deduplicateGalleries(allGalleries);
  const floors = groupIntoFloors(deduped);
  const layoutType = classifyLayoutType(floors, deduped);
  const walkingSequence = buildWalkingSequence(deduped);
  const galleryNames = deduped.map((g) => g.name);

  const confidence = computeConfidence(deduped, detectedFrom);

  if (deduped.length === 0) {
    warnings.push("No gallery layout detected from website");
  }

  return {
    layoutType,
    floorCount: Math.max(1, floors.length),
    galleryNames,
    floors,
    walkingSequence,
    confidence,
    detectedFrom,
    warnings,
  };
}

// =============================================================================
// EXTRACTION: Floor plan pages
// =============================================================================

function extractGalleriesFromFloorPlanPage(
  $: CheerioRoot,
  sourceUrl: string,
): DetectedGallery[] {
  const galleries: DetectedGallery[] = [];
  const seen = new Set<string>();
  let order = 0;

  // Strategy A: Structured containers (floor → galleries)
  const floorContainers = $(
    '.floor, .level, [class*="floor-"], [data-floor], section[id*="floor"], section[id*="level"]',
  );

  if (floorContainers.length > 0) {
    floorContainers.each((_, floorEl) => {
      const $floor = $(floorEl);
      const floorName = extractFloorName($floor, $);
      const wingName = extractWingName($floor, $);

      const galleryEls = $floor.find(
        '.gallery, .room, [class*="gallery"], [class*="room"], li, h3, h4',
      );

      galleryEls.each((_, galEl) => {
        const name = $(galEl).text().trim();
        if (isValidGalleryName(name) && !seen.has(name.toLowerCase())) {
          seen.add(name.toLowerCase());
          galleries.push({
            name: name.slice(0, 120),
            floor: floorName,
            wing: wingName,
            walkingOrder: order++,
            source: "floor-plan-page",
          });
        }
      });
    });
  }

  // Strategy B: Map areas / interactive map labels
  $('area[alt], [class*="map-label"], [class*="map-pin"]').each((_, el) => {
    const name = ($(el).attr("alt") || $(el).text()).trim();
    if (isValidGalleryName(name) && !seen.has(name.toLowerCase())) {
      seen.add(name.toLowerCase());
      galleries.push({
        name: name.slice(0, 120),
        walkingOrder: order++,
        source: "floor-plan-page",
      });
    }
  });

  // Strategy C: Headings in floor plan sections
  if (galleries.length === 0) {
    const sectionHeadings = $(
      'h2, h3, h4',
    ).filter((_, el) => {
      const text = $(el).text().toLowerCase();
      return GALLERY_PATTERNS.some((p) => { p.lastIndex = 0; return p.test(text); }) ||
        text.includes("gallery") ||
        text.includes("room") ||
        text.includes("salle") ||
        text.includes("hall");
    });

    sectionHeadings.each((_, el) => {
      const name = $(el).text().trim();
      const floorName = findNearestFloor($(el), $);
      if (isValidGalleryName(name) && !seen.has(name.toLowerCase())) {
        seen.add(name.toLowerCase());
        galleries.push({
          name: name.slice(0, 120),
          floor: floorName,
          walkingOrder: order++,
          source: "floor-plan-page",
        });
      }
    });
  }

  return galleries;
}

// =============================================================================
// EXTRACTION: PDF floor plans
// =============================================================================

function extractPdfLinks(
  $: CheerioRoot,
  baseUrl: string,
): string[] {
  const links: string[] = [];
  $('a[href$=".pdf"]').each((_, el) => {
    const href = $(el).attr("href");
    const text = $(el).text().toLowerCase();
    if (
      href &&
      (text.includes("floor") ||
        text.includes("map") ||
        text.includes("plan") ||
        text.includes("gallery") ||
        text.includes("visitor"))
    ) {
      try {
        links.push(new URL(href, baseUrl).toString());
      } catch {
        // invalid URL
      }
    }
  });
  return [...new Set(links)].slice(0, 3);
}

/**
 * Download a PDF and extract gallery labels via text extraction.
 * Uses a simple regex-based approach on the raw PDF bytes since
 * most floor plan PDFs embed gallery names as text objects.
 */
async function extractLayoutFromPdf(
  pdfUrl: string,
  fetcher: typeof fetchPageSafe,
): Promise<DetectedGallery[]> {
  const galleries: DetectedGallery[] = [];

  try {
    const response = await fetch(pdfUrl, {
      headers: {
        "User-Agent":
          "MuseStream/1.0 (Museum Tour Guide; +https://musestream.app/bot)",
      },
      signal: AbortSignal.timeout(15_000),
    });

    if (!response.ok) return galleries;

    const buffer = await response.arrayBuffer();
    const text = extractTextFromPdfBuffer(Buffer.from(buffer));

    if (!text || text.length < 20) return galleries;

    const seen = new Set<string>();
    let order = 0;

    // Extract gallery/room references
    for (const pattern of GALLERY_PATTERNS) {
      pattern.lastIndex = 0;
      let match: RegExpExecArray | null;
      while ((match = pattern.exec(text)) !== null) {
        const name = match[0].trim();
        if (!seen.has(name.toLowerCase())) {
          seen.add(name.toLowerCase());
          galleries.push({
            name,
            walkingOrder: order++,
            source: "pdf-extract",
          });
        }
      }
    }

    // Extract named galleries (e.g., "European Paintings", "Modern Art Wing")
    const namedGalleryPattern =
      /(?:gallery|wing|hall|pavilion|salle?|room):?\s+([A-Z][A-Za-z\s&''-]{3,40})/g;
    let namedMatch: RegExpExecArray | null;
    while ((namedMatch = namedGalleryPattern.exec(text)) !== null) {
      const name = namedMatch[1].trim();
      if (isValidGalleryName(name) && !seen.has(name.toLowerCase())) {
        seen.add(name.toLowerCase());
        galleries.push({
          name,
          walkingOrder: order++,
          source: "pdf-extract",
        });
      }
    }

    // Extract floor references
    for (const pattern of FLOOR_PATTERNS) {
      pattern.lastIndex = 0;
      let floorMatch: RegExpExecArray | null;
      while ((floorMatch = pattern.exec(text)) !== null) {
        const floorLabel = floorMatch[0].trim();
        for (const g of galleries) {
          if (!g.floor) g.floor = floorLabel;
        }
      }
    }
  } catch (err) {
    console.warn(
      `[LayoutDetector] PDF extraction failed for ${pdfUrl}:`,
      err instanceof Error ? err.message : err,
    );
  }

  return galleries;
}

/**
 * Extract readable text from PDF binary data.
 * Simple approach: decode text objects from the PDF stream.
 * Handles most PDFs with embedded text (not scanned images).
 */
function extractTextFromPdfBuffer(buffer: Buffer): string {
  const raw = buffer.toString("latin1");
  const textChunks: string[] = [];

  // Extract text between parentheses in PDF text objects: (text)Tj
  const tjPattern = /\(([^)]{1,200})\)\s*Tj/g;
  let match: RegExpExecArray | null;
  while ((match = tjPattern.exec(raw)) !== null) {
    const decoded = match[1]
      .replace(/\\n/g, "\n")
      .replace(/\\r/g, "")
      .replace(/\\\(/g, "(")
      .replace(/\\\)/g, ")")
      .replace(/\\\\/g, "\\");
    if (decoded.trim().length > 0) {
      textChunks.push(decoded.trim());
    }
  }

  // Also try TJ array operator: [(text1) 0 (text2)] TJ
  const tjArrayPattern = /\[([^\]]{1,500})\]\s*TJ/gi;
  while ((match = tjArrayPattern.exec(raw)) !== null) {
    const inner = match[1];
    const subPattern = /\(([^)]{1,200})\)/g;
    let sub: RegExpExecArray | null;
    while ((sub = subPattern.exec(inner)) !== null) {
      const decoded = sub[1]
        .replace(/\\n/g, "\n")
        .replace(/\\\(/g, "(")
        .replace(/\\\)/g, ")")
        .replace(/\\\\/g, "\\");
      if (decoded.trim().length > 0) {
        textChunks.push(decoded.trim());
      }
    }
  }

  return textChunks.join(" ");
}

// =============================================================================
// EXTRACTION: Navigation structure
// =============================================================================

function extractFromNavStructure(
  $: CheerioRoot,
  sourceUrl: string,
): DetectedGallery[] {
  const galleries: DetectedGallery[] = [];
  const seen = new Set<string>();
  let order = 0;

  // Look for navigation menus that mirror physical layout
  const navSelectors = [
    'nav a[href*="gallery"]',
    'nav a[href*="collection"]',
    'nav a[href*="floor"]',
    'nav a[href*="wing"]',
    '.sidebar a[href*="gallery"]',
    '.sidebar a[href*="department"]',
    '.menu a[href*="gallery"]',
    'ul.departments li a',
    'ul.galleries li a',
    '[class*="department"] a',
    '[class*="navigation"] a[href*="gallery"]',
  ];

  for (const selector of navSelectors) {
    $(selector).each((_, el) => {
      const name = $(el).text().trim();
      if (isValidGalleryName(name) && !seen.has(name.toLowerCase())) {
        seen.add(name.toLowerCase());
        galleries.push({
          name: name.slice(0, 120),
          walkingOrder: order++,
          source: "nav-structure",
        });
      }
    });
  }

  return galleries;
}

// =============================================================================
// EXTRACTION: Collection page structure
// =============================================================================

/**
 * Infer gallery layout from how the collection page organizes content.
 * Museums typically mirror their physical layout in their website navigation.
 */
function inferLayoutFromCollectionPage(
  $: CheerioRoot,
  sourceUrl: string,
): DetectedGallery[] {
  const galleries: DetectedGallery[] = [];
  const seen = new Set<string>();
  let order = 0;

  // Department / section headings on collection pages
  const sectionSelectors = [
    'h2, h3',
    '.department-name',
    '.section-title',
    '.collection-category',
    '[class*="department"]',
    '[class*="section-head"]',
  ];

  for (const selector of sectionSelectors) {
    $(selector).each((_, el) => {
      const name = $(el).text().trim();
      if (
        isValidSectionName(name) &&
        !seen.has(name.toLowerCase()) &&
        name.length < 80
      ) {
        seen.add(name.toLowerCase());
        galleries.push({
          name: name.slice(0, 120),
          walkingOrder: order++,
          source: "collection-page",
        });
      }
    });
  }

  // Filter / facet options often correspond to physical departments
  $('select[name*="department"] option, [data-department], [data-filter*="department"]').each(
    (_, el) => {
      const name = ($(el).attr("value") || $(el).text()).trim();
      if (
        isValidSectionName(name) &&
        !seen.has(name.toLowerCase()) &&
        name.length > 2 &&
        name.length < 80
      ) {
        seen.add(name.toLowerCase());
        galleries.push({
          name,
          walkingOrder: order++,
          source: "collection-page",
        });
      }
    },
  );

  return galleries;
}

// =============================================================================
// LAYOUT CLASSIFICATION
// =============================================================================

/**
 * Classify the overall museum layout based on detected structure.
 */
export function classifyLayoutType(
  floors: DetectedFloor[],
  galleries: DetectedGallery[],
): LayoutType {
  const floorCount = floors.length;
  const hasWings = galleries.some((g) => g.wing);
  const uniqueWings = new Set(galleries.map((g) => g.wing).filter(Boolean));

  // Campus: multiple buildings or named pavilions
  const campusKeywords = ["building", "pavilion", "annex", "campus"];
  const hasCampusElements = galleries.some((g) =>
    campusKeywords.some((k) => g.name.toLowerCase().includes(k) || g.wing?.toLowerCase().includes(k)),
  );
  if (hasCampusElements) return "campus";

  // Multi-floor: 3+ floors
  if (floorCount >= 3) return "multi-floor";

  // Hub-spoke: central hall with radiating wings
  if (hasWings && uniqueWings.size >= 2) return "hub-spoke";

  // Multi-floor: 2 floors
  if (floorCount === 2) return "multi-floor";

  // Linear: single floor, galleries in sequence
  return "linear";
}

// =============================================================================
// HELPERS
// =============================================================================

function extractFloorName(
  $el: CheerioSelection,
  $: CheerioRoot,
): string | undefined {
  const dataFloor = $el.attr("data-floor") || $el.attr("id");
  if (dataFloor) {
    const floorMatch = dataFloor.match(/floor[-_]?(\d+|[a-z]+)/i);
    if (floorMatch) return `Floor ${floorMatch[1]}`;
  }

  const text = $el.find("h2, h3, .floor-title, .level-title").first().text().trim();
  for (const pattern of FLOOR_PATTERNS) {
    pattern.lastIndex = 0;
    const match = pattern.exec(text);
    if (match) return match[0].trim();
  }

  return undefined;
}

function extractWingName(
  $el: CheerioSelection,
  $: CheerioRoot,
): string | undefined {
  const text = $el.text();
  for (const pattern of WING_PATTERNS) {
    pattern.lastIndex = 0;
    const match = pattern.exec(text);
    if (match) return match[0].trim();
  }
  return undefined;
}

function findNearestFloor(
  $el: CheerioSelection,
  $: CheerioRoot,
): string | undefined {
  let current = $el;
  for (let i = 0; i < 5; i++) {
    const parent = current.parent();
    if (parent.length === 0) break;

    const dataFloor = parent.attr("data-floor");
    if (dataFloor) return dataFloor;

    const parentText = parent.find("h2, h3").first().text();
    for (const pattern of FLOOR_PATTERNS) {
      pattern.lastIndex = 0;
      const match = pattern.exec(parentText);
      if (match) return match[0].trim();
    }

    current = parent;
  }
  return undefined;
}

function isValidGalleryName(name: string): boolean {
  if (!name || name.length < 2 || name.length > 120) return false;
  // Reject navigation/footer/menu text
  const rejectPatterns = [
    /^(home|about|contact|search|login|sign|menu|close|back|next|previous|skip)$/i,
    /^(©|copyright|privacy|terms|cookie)/i,
    /^\d{4}$/,
    /^[^a-zA-Z\u00C0-\u024F\u0400-\u04FF\u0590-\u05FF\u0600-\u06FF\u3000-\u9FFF]+$/,
  ];
  return !rejectPatterns.some((p) => p.test(name.trim()));
}

function isValidSectionName(name: string): boolean {
  if (!isValidGalleryName(name)) return false;
  // Additional filters for section names from collection pages
  const rejectSections = [
    /^(all|view all|see all|show more|load more|filter|sort|reset)/i,
    /^(page|results|items|objects|artworks)\s*\d/i,
  ];
  return !rejectSections.some((p) => p.test(name.trim()));
}

function deduplicateGalleries(
  galleries: DetectedGallery[],
): DetectedGallery[] {
  const seen = new Set<string>();
  const result: DetectedGallery[] = [];

  // Prefer floor-plan-page > pdf-extract > nav-structure > collection-page
  const priority: Record<DetectedGallery["source"], number> = {
    "floor-plan-page": 0,
    "pdf-extract": 1,
    "nav-structure": 2,
    "collection-page": 3,
  };

  const sorted = [...galleries].sort(
    (a, b) => priority[a.source] - priority[b.source],
  );

  for (const g of sorted) {
    const key = g.name.toLowerCase().replace(/\s+/g, " ").trim();
    if (!seen.has(key)) {
      seen.add(key);
      result.push(g);
    }
  }

  return result;
}

function groupIntoFloors(
  galleries: DetectedGallery[],
): DetectedFloor[] {
  const floorMap = new Map<string, DetectedGallery[]>();

  for (const g of galleries) {
    const floorKey = g.floor || "Unknown";
    if (!floorMap.has(floorKey)) {
      floorMap.set(floorKey, []);
    }
    floorMap.get(floorKey)!.push(g);
  }

  const floors: DetectedFloor[] = [];
  for (const [name, gs] of floorMap) {
    const level = parseFloorLevel(name);
    floors.push({
      name,
      level,
      galleries: gs.sort((a, b) => a.walkingOrder - b.walkingOrder),
    });
  }

  // Sort floors by level (ground first, then ascending)
  return floors.sort((a, b) => (a.level ?? 0) - (b.level ?? 0));
}

function parseFloorLevel(name: string): number | undefined {
  const lower = name.toLowerCase();
  if (lower.includes("basement") || lower.includes("lower")) return -1;
  if (lower.includes("ground") || lower.includes("main") || lower.includes("lobby")) return 0;
  if (lower.includes("rez-de-chaussée") || lower.includes("erdgeschoss") || lower.includes("planta baja")) return 0;
  const numMatch = lower.match(/(\d+)/);
  if (numMatch) return parseInt(numMatch[1], 10);
  if (lower.includes("first") || lower === "1") return 1;
  if (lower.includes("second") || lower === "2") return 2;
  if (lower.includes("third") || lower === "3") return 3;
  return undefined;
}

function buildWalkingSequence(
  galleries: DetectedGallery[],
): string[] {
  return [...galleries]
    .sort((a, b) => a.walkingOrder - b.walkingOrder)
    .map((g) => g.name);
}

function computeConfidence(
  galleries: DetectedGallery[],
  sources: DetectedMuseumLayout["detectedFrom"],
): number {
  if (galleries.length === 0) return 0;

  let score = 0.3; // base for finding anything

  // More galleries = higher confidence
  if (galleries.length >= 3) score += 0.1;
  if (galleries.length >= 6) score += 0.1;
  if (galleries.length >= 10) score += 0.1;

  // Floor plan page is highest confidence source
  if (sources.includes("floor-plan-page")) score += 0.2;
  if (sources.includes("pdf-extract")) score += 0.1;

  // Multiple sources = cross-validation
  if (sources.length >= 2) score += 0.1;

  return Math.min(1, score);
}

// =============================================================================
// EXPORTS FOR TESTING
// =============================================================================

export {
  extractGalleriesFromFloorPlanPage as _extractGalleriesFromFloorPlanPage,
  extractFromNavStructure as _extractFromNavStructure,
  inferLayoutFromCollectionPage as _inferLayoutFromCollectionPage,
  extractTextFromPdfBuffer as _extractTextFromPdfBuffer,
  isValidGalleryName as _isValidGalleryName,
  parseFloorLevel as _parseFloorLevel,
  deduplicateGalleries as _deduplicateGalleries,
  extractPdfLinks as _extractPdfLinks,
};
