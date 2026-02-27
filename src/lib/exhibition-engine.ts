/**
 * =============================================================================
 * EXHIBITION ENGINE — Temporary/Special Exhibition Support
 * =============================================================================
 *
 * This engine handles the full lifecycle of temporary exhibitions:
 *
 *   1. INGESTION — Parse exhibition page URL → extract artworks, dates, themes
 *   2. STORAGE — In-memory store with expiry dates and provenance tracking
 *   3. BLENDED TOURS — Merge exhibition stops with permanent collection highlights
 *   4. DEPRECATION — Auto-expire content when the exhibition closes
 *   5. SURFACING — Provide exhibition data for start page banners
 *
 * Exhibition content is always labeled as "web-sourced" unless it comes from
 * a museum partner API ("museum-verified"). All dates are ISO 8601.
 *
 * =============================================================================
 */

import type { Language, FullLanguageRecord } from "./i18n/languages";
import { langRecord, getLocalizedTemplate } from "./i18n/languages";
import type { ExhibitCandidate } from "./narrative-first-builder";

// =============================================================================
// TYPES
// =============================================================================

/** Exhibition status lifecycle */
export type ExhibitionStatus =
  | "upcoming"       // Announced but not yet open
  | "active"         // Currently open to visitors
  | "closing_soon"   // Open but closing within 14 days
  | "closed"         // Past the end date
  | "deprecated";    // Content removed after grace period

/** Source of the exhibition data */
export type ExhibitionSource =
  | "partner_api"    // Museum partner pushed this data
  | "url_ingestion"  // Scraped from exhibition page URL
  | "manual"         // Manually curated by staff
  | "detected";      // Auto-detected from gallery names (museum-refresh.ts)

/** Data provenance for exhibition content */
export type ExhibitionProvenance =
  | "museum-verified"  // From partner API or confirmed by staff
  | "web-sourced"      // Scraped from museum website
  | "general-context"; // Enriched from Wikipedia/Wikidata

/** An artwork/object in a temporary exhibition */
export interface ExhibitionArtwork {
  id: string;
  title: string;
  artist?: string;
  date?: string;
  medium?: string;
  description?: string;
  imageUrl?: string;
  /** Gallery/room within the exhibition */
  galleryHint?: string;
  /** Is this a highlight/featured piece? */
  isHighlight?: boolean;
  /** On loan from another institution? */
  loanedFrom?: string;
  /** Data provenance */
  provenance: ExhibitionProvenance;
}

/** A temporary/special exhibition */
export interface TemporaryExhibition {
  /** Unique exhibition ID */
  id: string;
  /** Museum this exhibition belongs to */
  museumId: string;
  /** Exhibition title */
  title: string;
  /** Subtitle or tagline */
  subtitle?: string;
  /** Rich description */
  description?: string;
  /** Thematic keywords for tour matching */
  themes: string[];
  /** Artworks in this exhibition */
  artworks: ExhibitionArtwork[];
  /** Exhibition source URL (for ingestion tracking) */
  sourceUrl?: string;
  /** Where this data came from */
  source: ExhibitionSource;
  /** When the exhibition opens (ISO date) */
  startDate?: string;
  /** When the exhibition closes (ISO date) */
  endDate?: string;
  /** Current status */
  status: ExhibitionStatus;
  /** Which gallery IDs host this exhibition */
  galleryIds: string[];
  /** Floor(s) the exhibition spans */
  floors?: string[];
  /** Ticket price for the exhibition (if separate) */
  ticketInfo?: string;
  /** Whether this exhibition requires a separate ticket */
  isTicketed?: boolean;
  /** When this record was created */
  ingestedAt: string;
  /** When this record was last updated */
  updatedAt: string;
  /** When deprecation should occur (endDate + grace period) */
  deprecateAfter?: string;
}

/** Result of ingesting an exhibition from a URL */
export interface ExhibitionIngestionResult {
  success: boolean;
  exhibition?: TemporaryExhibition;
  /** Number of artworks extracted */
  artworkCount: number;
  /** Warnings from the ingestion process */
  warnings: string[];
  /** Error message if failed */
  error?: string;
}

/** Exhibition banner data for the start page */
export interface ExhibitionBanner {
  exhibitionId: string;
  title: string;
  subtitle?: string;
  /** "Ends March 15" or "Opening February 1" */
  dateLabel: string;
  /** Status badge text */
  statusBadge: string;
  /** Status badge color hint */
  statusColor: "green" | "amber" | "red" | "blue";
  /** Days remaining (negative = closed, null = no end date) */
  daysRemaining: number | null;
  /** Number of artworks */
  artworkCount: number;
  /** Whether the user can generate an exhibition-focused tour */
  canGenerateTour: boolean;
}

/** Exhibition tour blend mode */
export type ExhibitionTourMode =
  | "exhibition_only"     // Only exhibition artworks
  | "exhibition_focused"  // 60-70% exhibition, rest permanent collection
  | "blended"             // 40-50% exhibition, rest permanent collection
  | "permanent_with_peek" // Mainly permanent, 1-2 exhibition highlights

/** Configuration for blending exhibition content into tours */
export interface ExhibitionBlendConfig {
  mode: ExhibitionTourMode;
  /** Target number of exhibition stops */
  exhibitionStops: number;
  /** Target number of permanent collection stops */
  permanentStops: number;
  /** Total target stops */
  totalStops: number;
  /** Whether to start the tour at the exhibition */
  startAtExhibition: boolean;
  /** Narrative bridge text between exhibition and permanent sections */
  bridgeNarrative: string;
}

// =============================================================================
// IN-MEMORY STORE
// =============================================================================

/** In-memory exhibition store (keyed by museum ID → exhibition ID) */
const exhibitionStore = new Map<string, Map<string, TemporaryExhibition>>();

/**
 * Get or create the museum's exhibition map.
 */
function getMuseumExhibitions(museumId: string): Map<string, TemporaryExhibition> {
  if (!exhibitionStore.has(museumId)) {
    exhibitionStore.set(museumId, new Map());
  }
  return exhibitionStore.get(museumId)!;
}

// =============================================================================
// 1. EXHIBITION INGESTION
// =============================================================================

/**
 * Parse structured exhibition data from a URL's text content.
 * In production, this would use a headless browser or API.
 * For now, it extracts data from structured text/HTML patterns.
 */
export function parseExhibitionPage(
  pageText: string,
  museumId: string,
  sourceUrl: string,
): ExhibitionIngestionResult {
  const warnings: string[] = [];

  if (!pageText || pageText.trim().length < 50) {
    return { success: false, artworkCount: 0, warnings: [], error: "Page text too short or empty" };
  }

  if (!museumId || !museumId.trim()) {
    return { success: false, artworkCount: 0, warnings: [], error: "Museum ID is required" };
  }

  // Extract exhibition title — first heading-like line
  const title = extractTitle(pageText);
  if (!title) {
    return { success: false, artworkCount: 0, warnings: [], error: "Could not extract exhibition title" };
  }

  // Extract dates
  const dates = extractDates(pageText);
  if (dates.startDate) warnings.push(`Detected start date: ${dates.startDate}`);
  if (dates.endDate) warnings.push(`Detected end date: ${dates.endDate}`);

  // Extract artworks
  const artworks = extractArtworks(pageText, museumId);
  if (artworks.length === 0) {
    warnings.push("No artworks could be extracted — exhibition will have description only");
  }

  // Extract themes
  const themes = extractThemes(pageText, title);

  // Extract description
  const description = extractDescription(pageText, title);

  // Determine status
  const status = determineStatus(dates.startDate, dates.endDate);

  // Build deprecation date (30 days after end)
  const deprecateAfter = dates.endDate
    ? new Date(new Date(dates.endDate).getTime() + 30 * 24 * 60 * 60 * 1000).toISOString().split("T")[0]
    : undefined;

  const id = `exh_${museumId}_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;

  const exhibition: TemporaryExhibition = {
    id,
    museumId,
    title,
    subtitle: extractSubtitle(pageText, title),
    description,
    themes,
    artworks,
    sourceUrl,
    source: "url_ingestion",
    startDate: dates.startDate,
    endDate: dates.endDate,
    status,
    galleryIds: [],
    ingestedAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    deprecateAfter,
  };

  return {
    success: true,
    exhibition,
    artworkCount: artworks.length,
    warnings,
  };
}

/**
 * Ingest an exhibition from parsed data and store it.
 */
export function ingestExhibition(
  exhibition: TemporaryExhibition,
): TemporaryExhibition {
  const map = getMuseumExhibitions(exhibition.museumId);
  map.set(exhibition.id, exhibition);
  return exhibition;
}

/**
 * Manually create an exhibition (partner/staff).
 */
export function createExhibition(
  data: Omit<TemporaryExhibition, "id" | "ingestedAt" | "updatedAt" | "status" | "deprecateAfter">,
): TemporaryExhibition {
  const id = `exh_${data.museumId}_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
  const status = determineStatus(data.startDate, data.endDate);
  const deprecateAfter = data.endDate
    ? new Date(new Date(data.endDate).getTime() + 30 * 24 * 60 * 60 * 1000).toISOString().split("T")[0]
    : undefined;

  const exhibition: TemporaryExhibition = {
    ...data,
    id,
    status,
    ingestedAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    deprecateAfter,
  };

  const map = getMuseumExhibitions(exhibition.museumId);
  map.set(exhibition.id, exhibition);
  return exhibition;
}

// =============================================================================
// 2. EXHIBITION QUERIES
// =============================================================================

/**
 * Get all exhibitions for a museum.
 */
export function getExhibitions(museumId: string): TemporaryExhibition[] {
  const map = getMuseumExhibitions(museumId);
  return Array.from(map.values());
}

/**
 * Get only active/current exhibitions for a museum.
 */
export function getActiveExhibitions(museumId: string): TemporaryExhibition[] {
  return getExhibitions(museumId).filter(
    e => e.status === "active" || e.status === "closing_soon",
  );
}

/**
 * Get exhibitions closing within N days.
 */
export function getExhibitionsEndingSoon(museumId: string, withinDays: number = 14): TemporaryExhibition[] {
  const now = Date.now();
  const cutoff = now + withinDays * 24 * 60 * 60 * 1000;
  return getExhibitions(museumId).filter(e => {
    if (e.status !== "active" && e.status !== "closing_soon") return false;
    if (!e.endDate) return false;
    const end = new Date(e.endDate).getTime();
    return end <= cutoff && end >= now;
  });
}

/**
 * Get a specific exhibition by ID.
 */
export function getExhibitionById(museumId: string, exhibitionId: string): TemporaryExhibition | null {
  const map = getMuseumExhibitions(museumId);
  return map.get(exhibitionId) || null;
}

// =============================================================================
// 3. AUTOMATIC DEPRECATION
// =============================================================================

/** Grace period in days after closing before content is fully deprecated */
const DEPRECATION_GRACE_DAYS = 30;

/**
 * Run the deprecation sweep for a museum.
 * - Exhibitions past their end date → "closed"
 * - Exhibitions past their deprecation date → "deprecated" (content removed)
 * - Exhibitions within 14 days of closing → "closing_soon"
 * Returns the number of exhibitions affected.
 */
export function runDeprecationSweep(museumId: string): DeprecationResult {
  const map = getMuseumExhibitions(museumId);
  const now = new Date();
  const result: DeprecationResult = {
    checked: 0,
    closedCount: 0,
    deprecatedCount: 0,
    closingSoonCount: 0,
    removedIds: [],
  };

  for (const [id, exh] of map.entries()) {
    result.checked++;

    if (exh.status === "deprecated") continue;

    // Check deprecation (30 days past end)
    if (exh.deprecateAfter && new Date(exh.deprecateAfter) <= now) {
      exh.status = "deprecated";
      exh.updatedAt = now.toISOString();
      // Remove artwork content but keep metadata for analytics
      exh.artworks = [];
      exh.description = undefined;
      result.deprecatedCount++;
      result.removedIds.push(id);
      continue;
    }

    // Check closed (past end date)
    if (exh.endDate && new Date(exh.endDate) < now && exh.status !== "closed") {
      exh.status = "closed";
      exh.updatedAt = now.toISOString();
      result.closedCount++;
      continue;
    }

    // Check closing soon (within 14 days)
    if (exh.endDate && exh.status === "active") {
      const daysUntilClose = (new Date(exh.endDate).getTime() - now.getTime()) / (24 * 60 * 60 * 1000);
      if (daysUntilClose <= 14 && daysUntilClose > 0) {
        exh.status = "closing_soon";
        exh.updatedAt = now.toISOString();
        result.closingSoonCount++;
      }
    }

    // Check upcoming → active
    if (exh.status === "upcoming" && exh.startDate && new Date(exh.startDate) <= now) {
      // If there's an end date and it's passed, go straight to closed
      if (exh.endDate && new Date(exh.endDate) < now) {
        exh.status = "closed";
      } else {
        exh.status = "active";
      }
      exh.updatedAt = now.toISOString();
    }
  }

  return result;
}

export interface DeprecationResult {
  checked: number;
  closedCount: number;
  deprecatedCount: number;
  closingSoonCount: number;
  removedIds: string[];
}

// =============================================================================
// 4. BLENDED TOUR GENERATION
// =============================================================================

/**
 * Convert exhibition artworks to ExhibitCandidates for tour building.
 */
export function exhibitionToExhibitCandidates(
  exhibition: TemporaryExhibition,
): ExhibitCandidate[] {
  return exhibition.artworks.map((artwork, i) => ({
    id: artwork.id,
    title: artwork.title,
    artist: artwork.artist,
    description: artwork.description || `Part of the exhibition "${exhibition.title}".`,
    location: artwork.galleryHint || exhibition.title,
    section: `Exhibition: ${exhibition.title}`,
    medium: artwork.medium,
    imageUrl: artwork.imageUrl,
    isFamous: artwork.isHighlight,
    tags: [...exhibition.themes, "temporary-exhibition"],
    period: artwork.date,
  }));
}

/**
 * Calculate the optimal blend configuration for a tour that includes
 * a temporary exhibition alongside the permanent collection.
 */
export function calculateBlendConfig(
  exhibition: TemporaryExhibition,
  targetStops: number,
  mode: ExhibitionTourMode,
  language: Language = "en",
): ExhibitionBlendConfig {
  const exhibitionArtworkCount = exhibition.artworks.length;

  let exhibitionStops: number;
  let permanentStops: number;
  let startAtExhibition: boolean;

  switch (mode) {
    case "exhibition_only":
      exhibitionStops = Math.min(exhibitionArtworkCount, targetStops);
      permanentStops = 0;
      startAtExhibition = true;
      break;

    case "exhibition_focused":
      // 60-70% exhibition
      exhibitionStops = Math.min(
        exhibitionArtworkCount,
        Math.round(targetStops * 0.65),
      );
      permanentStops = targetStops - exhibitionStops;
      startAtExhibition = true;
      break;

    case "blended":
      // 40-50% exhibition
      exhibitionStops = Math.min(
        exhibitionArtworkCount,
        Math.round(targetStops * 0.45),
      );
      permanentStops = targetStops - exhibitionStops;
      startAtExhibition = false;
      break;

    case "permanent_with_peek":
      // 1-2 exhibition highlights only
      exhibitionStops = Math.min(exhibitionArtworkCount, 2);
      permanentStops = targetStops - exhibitionStops;
      startAtExhibition = false;
      break;
  }

  // Ensure we have at least 1 exhibition stop
  if (exhibitionStops < 1 && exhibitionArtworkCount > 0) {
    exhibitionStops = 1;
    permanentStops = Math.max(0, targetStops - 1);
  }

  const totalStops = exhibitionStops + permanentStops;

  const bridgeNarrative = buildBridgeNarrative(exhibition.title, mode, language);

  return {
    mode,
    exhibitionStops,
    permanentStops,
    totalStops,
    startAtExhibition,
    bridgeNarrative,
  };
}

/**
 * Merge exhibition candidates with permanent collection candidates
 * according to the blend configuration.
 */
export function blendExhibitCandidates(
  exhibitionCandidates: ExhibitCandidate[],
  permanentCandidates: ExhibitCandidate[],
  config: ExhibitionBlendConfig,
): ExhibitCandidate[] {
  // Select exhibition stops (prefer highlights)
  const exhSorted = [...exhibitionCandidates].sort((a, b) => {
    if (a.isFamous && !b.isFamous) return -1;
    if (!a.isFamous && b.isFamous) return 1;
    return 0;
  });
  const selectedExh = exhSorted.slice(0, config.exhibitionStops);

  // Select permanent stops (filter out duplicates)
  const exhTitles = new Set(selectedExh.map(e => e.title.toLowerCase()));
  const availablePerm = permanentCandidates.filter(
    p => !exhTitles.has(p.title.toLowerCase()),
  );
  const selectedPerm = availablePerm.slice(0, config.permanentStops);

  // Merge in the right order
  if (config.startAtExhibition) {
    return [...selectedExh, ...selectedPerm];
  } else {
    // Interleave: start with permanent, add exhibition in the middle
    const midpoint = Math.floor(selectedPerm.length / 2);
    return [
      ...selectedPerm.slice(0, midpoint),
      ...selectedExh,
      ...selectedPerm.slice(midpoint),
    ];
  }
}

// =============================================================================
// 5. START PAGE BANNER
// =============================================================================

/**
 * Build exhibition banner data for the start page.
 */
export function buildExhibitionBanners(
  museumId: string,
  language: Language = "en",
): ExhibitionBanner[] {
  // Run a deprecation sweep first to ensure status is current
  runDeprecationSweep(museumId);

  const exhibitions = getExhibitions(museumId).filter(
    e => e.status === "active" || e.status === "closing_soon" || e.status === "upcoming",
  );

  return exhibitions.map(exh => {
    const daysRemaining = exh.endDate
      ? Math.ceil((new Date(exh.endDate).getTime() - Date.now()) / (24 * 60 * 60 * 1000))
      : null;

    let statusBadge: string;
    let statusColor: ExhibitionBanner["statusColor"];
    let dateLabel: string;

    if (exh.status === "upcoming") {
      statusBadge = language === "es" ? "Próximamente" : language === "he" ? "בקרוב" : "Coming Soon";
      statusColor = "blue";
      dateLabel = exh.startDate
        ? (language === "es" ? `Abre el ${formatDateLabel(exh.startDate, language)}`
          : language === "he" ? `נפתח ב-${formatDateLabel(exh.startDate, language)}`
          : `Opens ${formatDateLabel(exh.startDate, language)}`)
        : "";
    } else if (exh.status === "closing_soon" || (daysRemaining !== null && daysRemaining <= 14 && daysRemaining > 0)) {
      statusBadge = language === "es" ? "Últimos días" : language === "he" ? "ימים אחרונים" : "Closing Soon";
      statusColor = "red";
      dateLabel = exh.endDate
        ? (language === "es" ? `Cierra el ${formatDateLabel(exh.endDate, language)}`
          : language === "he" ? `נסגר ב-${formatDateLabel(exh.endDate, language)}`
          : `Ends ${formatDateLabel(exh.endDate, language)}`)
        : "";
    } else {
      statusBadge = language === "es" ? "Ahora" : language === "he" ? "עכשיו" : "Now Showing";
      statusColor = "green";
      dateLabel = exh.endDate
        ? (language === "es" ? `Hasta ${formatDateLabel(exh.endDate, language)}`
          : language === "he" ? `עד ${formatDateLabel(exh.endDate, language)}`
          : `Through ${formatDateLabel(exh.endDate, language)}`)
        : (language === "es" ? "Sin fecha de cierre" : language === "he" ? "ללא תאריך סגירה" : "Ongoing");
    }

    return {
      exhibitionId: exh.id,
      title: exh.title,
      subtitle: exh.subtitle,
      dateLabel,
      statusBadge,
      statusColor,
      daysRemaining,
      artworkCount: exh.artworks.length,
      canGenerateTour: exh.status !== "upcoming" && exh.artworks.length >= 3,
    };
  });
}

// =============================================================================
// HELPERS
// =============================================================================

/**
 * Extract exhibition title from page text.
 */
export function extractTitle(text: string): string | null {
  const lines = text.split("\n").map(l => l.trim()).filter(Boolean);

  // Look for a line that looks like a title (not too long, not a date, not a URL)
  for (const line of lines.slice(0, 10)) {
    if (line.length > 150) continue;
    if (line.length < 3) continue;
    if (/^(http|www\.)/i.test(line)) continue;
    if (/^\d{1,2}[\/\-]\d{1,2}[\/\-]\d{2,4}$/.test(line)) continue;
    // Skip lines that are clearly not titles
    if (/^(buy tickets|hours|directions|about|contact|visit)/i.test(line)) continue;
    return line;
  }

  return null;
}

/**
 * Extract subtitle (second significant line after title).
 */
function extractSubtitle(text: string, title: string): string | undefined {
  const lines = text.split("\n").map(l => l.trim()).filter(Boolean);
  let foundTitle = false;
  for (const line of lines) {
    if (!foundTitle && line === title) { foundTitle = true; continue; }
    if (foundTitle && line.length > 10 && line.length < 200) {
      if (/^(buy tickets|hours|directions)/i.test(line)) continue;
      return line;
    }
  }
  return undefined;
}

/**
 * Extract start and end dates from text.
 */
export function extractDates(text: string): { startDate?: string; endDate?: string } {
  const result: { startDate?: string; endDate?: string } = {};

  // Pattern: "Month DD, YYYY – Month DD, YYYY" or "Month DD–Month DD, YYYY"
  const rangePatterns = [
    /(\w+\s+\d{1,2},?\s+\d{4})\s*[–—\-]\s*(\w+\s+\d{1,2},?\s+\d{4})/i,
    /(\w+\s+\d{1,2})\s*[–—\-]\s*(\w+\s+\d{1,2},?\s+\d{4})/i,
  ];

  for (const pattern of rangePatterns) {
    const match = text.match(pattern);
    if (match) {
      try {
        const start = new Date(match[1]);
        if (!isNaN(start.getTime())) result.startDate = start.toISOString().split("T")[0];
      } catch { /* skip */ }
      try {
        const end = new Date(match[2]);
        if (!isNaN(end.getTime())) result.endDate = end.toISOString().split("T")[0];
      } catch { /* skip */ }
      if (result.startDate || result.endDate) return result;
    }
  }

  // Pattern: "through/until Month DD, YYYY"
  const endPatterns = [
    /(?:through|until|closes?|closing|ends?)\s+(\w+\s+\d{1,2},?\s+\d{4})/i,
    /(?:through|until|closes?|closing|ends?)\s+(\w+\s+\d{4})/i,
  ];
  for (const pattern of endPatterns) {
    const match = text.match(pattern);
    if (match) {
      try {
        const end = new Date(match[1]);
        if (!isNaN(end.getTime())) result.endDate = end.toISOString().split("T")[0];
      } catch { /* skip */ }
      break;
    }
  }

  // Pattern: "opens/opening Month DD, YYYY"
  const startPatterns = [
    /(?:opens?|opening|begins?)\s+(\w+\s+\d{1,2},?\s+\d{4})/i,
  ];
  for (const pattern of startPatterns) {
    const match = text.match(pattern);
    if (match) {
      try {
        const start = new Date(match[1]);
        if (!isNaN(start.getTime())) result.startDate = start.toISOString().split("T")[0];
      } catch { /* skip */ }
      break;
    }
  }

  return result;
}

/**
 * Extract artworks from exhibition page text.
 * Looks for patterns like "Artist, Title, Year" or structured list items.
 */
export function extractArtworks(text: string, museumId: string): ExhibitionArtwork[] {
  const artworks: ExhibitionArtwork[] = [];
  const lines = text.split("\n").map(l => l.trim()).filter(Boolean);
  const seen = new Set<string>();

  for (const line of lines) {
    // Pattern: "Title by Artist" or "Artist, Title, Year"
    const byPattern = /^(.+?)\s+by\s+(.+?)(?:,\s*(\d{4}))?$/i;
    const commaPattern = /^([A-Z][^,]+),\s*([^,]+?)(?:,\s*(\d{4}(?:\s*[–—-]\s*\d{4})?))?(?:,\s*(.+))?$/;

    let match = line.match(byPattern);
    if (match) {
      const title = match[1].trim();
      const artist = match[2].trim();
      if (title.length > 2 && title.length < 150 && !seen.has(title.toLowerCase())) {
        seen.add(title.toLowerCase());
        artworks.push({
          id: `exhart_${museumId}_${artworks.length}`,
          title,
          artist,
          date: match[3]?.trim(),
          provenance: "web-sourced",
        });
      }
      continue;
    }

    match = line.match(commaPattern);
    if (match) {
      const part1 = match[1].trim();
      const part2 = match[2].trim();
      // Heuristic: if part1 starts with uppercase and part2 looks like a title
      if (part1.length > 2 && part2.length > 2 && part1.length < 80 && part2.length < 150) {
        if (!seen.has(part2.toLowerCase())) {
          seen.add(part2.toLowerCase());
          artworks.push({
            id: `exhart_${museumId}_${artworks.length}`,
            title: part2,
            artist: part1,
            date: match[3]?.trim(),
            medium: match[4]?.trim(),
            provenance: "web-sourced",
          });
        }
      }
    }
  }

  return artworks;
}

/**
 * Extract thematic keywords from text.
 */
export function extractThemes(text: string, title: string): string[] {
  const themes: string[] = [];
  const combined = `${title} ${text}`.toLowerCase();

  const themeKeywords = [
    "impressionism", "modernism", "contemporary", "abstract", "surrealism",
    "photography", "sculpture", "installation", "video art", "performance",
    "portrait", "landscape", "still life", "war", "revolution", "identity",
    "gender", "race", "climate", "nature", "technology", "fashion",
    "architecture", "design", "ancient", "medieval", "renaissance",
    "baroque", "romantic", "expressionism", "pop art", "minimalism",
    "conceptual", "feminist", "political", "social", "cultural",
    "retrospective", "debut", "solo show", "group show",
  ];

  for (const keyword of themeKeywords) {
    if (combined.includes(keyword)) {
      themes.push(keyword);
    }
  }

  return themes.slice(0, 8); // Cap at 8 themes
}

/**
 * Extract a description paragraph from text.
 */
function extractDescription(text: string, title: string): string | undefined {
  const lines = text.split("\n").map(l => l.trim()).filter(Boolean);
  let afterTitle = false;

  for (const line of lines) {
    if (line === title) { afterTitle = true; continue; }
    if (afterTitle && line.length > 60 && line.length < 1000) {
      // Looks like a description paragraph
      if (!/^(buy tickets|hours|directions|about|contact|visit)/i.test(line)) {
        return line.slice(0, 500);
      }
    }
  }

  // Fallback: longest paragraph-like line
  const candidates = lines.filter(l => l.length > 80 && l.length < 1000);
  if (candidates.length > 0) {
    return candidates[0].slice(0, 500);
  }

  return undefined;
}

/**
 * Determine exhibition status from dates.
 */
export function determineStatus(startDate?: string, endDate?: string): ExhibitionStatus {
  const now = new Date();

  if (endDate && new Date(endDate) < now) return "closed";

  if (startDate && new Date(startDate) > now) return "upcoming";

  if (endDate) {
    const daysLeft = (new Date(endDate).getTime() - now.getTime()) / (24 * 60 * 60 * 1000);
    if (daysLeft <= 14) return "closing_soon";
  }

  return "active";
}

/**
 * Format a date for display.
 */
export function formatDateLabel(isoDate: string, language: Language = "en"): string {
  try {
    const date = new Date(isoDate);
    const locale = language === "es" ? "es-ES" : language === "he" ? "he-IL" : "en-US";
    return date.toLocaleDateString(locale, { month: "long", day: "numeric", year: "numeric" });
  } catch {
    return isoDate;
  }
}

/**
 * Build a bridge narrative for transitioning between exhibition and permanent collection.
 */
function buildBridgeNarrative(
  exhibitionTitle: string,
  mode: ExhibitionTourMode,
  language: Language,
): string {
  const bridges: FullLanguageRecord<Record<ExhibitionTourMode, string>> = langRecord({
    en: {
      exhibition_only: `Let's explore "${exhibitionTitle}" together — a temporary show that won't be here forever.`,
      exhibition_focused: `We'll spend most of our time in "${exhibitionTitle}", but I want to show you a few permanent pieces that connect beautifully.`,
      blended: `We'll weave between "${exhibitionTitle}" and the permanent collection — you'll see how they talk to each other.`,
      permanent_with_peek: `I have a surprise — there's a temporary show called "${exhibitionTitle}" that I want to give you a peek at.`,
    },
    es: {
      exhibition_only: `Vamos a explorar "${exhibitionTitle}" juntos — una muestra temporal que no estará aquí para siempre.`,
      exhibition_focused: `Pasaremos la mayor parte del tiempo en "${exhibitionTitle}", pero quiero mostrarte algunas piezas permanentes que conectan bellamente.`,
      blended: `Vamos a tejer entre "${exhibitionTitle}" y la colección permanente — verás cómo dialogan entre sí.`,
      permanent_with_peek: `Tengo una sorpresa — hay una muestra temporal llamada "${exhibitionTitle}" que quiero mostrarte.`,
    },
    he: {
      exhibition_only: `בואו נחקור את "${exhibitionTitle}" ביחד — תערוכה זמנית שלא תהיה כאן לנצח.`,
      exhibition_focused: `נבלה את רוב הזמן ב-"${exhibitionTitle}", אבל אני רוצה להראות לכם כמה יצירות קבועות שמתחברות יפהפה.`,
      blended: `נשזור בין "${exhibitionTitle}" לבין האוסף הקבוע — תראו איך הם מדברים אחד עם השני.`,
      permanent_with_peek: `יש לי הפתעה — יש תערוכה זמנית בשם "${exhibitionTitle}" שאני רוצה לתת לכם הצצה אליה.`,
    },
  });

  return bridges[language]?.[mode] || bridges.en[mode];
}

/**
 * Reset exhibition store (for testing).
 */
export function _resetStore(): void {
  exhibitionStore.clear();
}
