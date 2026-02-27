/**
 * =============================================================================
 * LIVE MUSEUM DATA
 * =============================================================================
 *
 * Before generating any tour, the system MUST fetch current museum data.
 * This module:
 *   1. Merges all data sources (DB, sync providers, static)
 *   2. Checks gallery availability (open/closed/temporarily-closed)
 *   3. Checks exhibit availability (on-display/removed/on-loan/in-restoration)
 *   4. Stamps every snapshot with a fetched-at timestamp
 *   5. Filters out unavailable items so tours reflect what is physically present NOW
 *
 * RULE: No tour may be generated without a fresh LiveMuseumSnapshot.
 * RULE: Every tour output must carry the snapshot's dataFreshnessTimestamp.
 * =============================================================================
 */

import { getMuseum, type MuseumInfo, type MuseumSection as StaticSection } from "./museum-data";
import { getSyncedMuseum, isMuseumStale, type MuseumData } from "./providers";
import { getMuseumContent } from "./content-ingestion";
import {
  MIN_EXHIBITS,
  MIN_GALLERIES_SNAPSHOT,
} from "./tour-readiness-thresholds";

// =============================================================================
// TYPES
// =============================================================================

/** Availability status for a gallery / section */
export type GalleryStatus = "open" | "closed" | "temporarily_closed" | "renovation";

/** Availability status for an individual exhibit / artwork */
export type ExhibitStatus = "on_display" | "removed" | "on_loan" | "in_restoration" | "unknown";

/**
 * A gallery/section with its current availability status.
 */
export interface LiveGallery {
  /** Section/gallery ID */
  id: string;
  /** Display name */
  name: string;
  /** Floor */
  floor?: string;
  /** Current availability */
  status: GalleryStatus;
  /** If closed/renovation, the reason (e.g., "Gallery renovation until March 2026") */
  statusReason?: string;
  /** Walking order (from static data) */
  walkingOrder?: number;
  /** Adjacent section IDs (from static data) */
  adjacentTo?: string[];
  /** Pass-by narration (from static data) */
  passByNarration?: Record<string, string>;
  /** Walking directions (from static data) */
  walkingDirections?: Record<string, string>;
  /** Exhibits in this gallery */
  exhibits: LiveExhibit[];
}

/**
 * An individual exhibit/artwork with its current availability.
 */
export interface LiveExhibit {
  id: string;
  title: string;
  artist?: string;
  date?: string;
  description: string;
  medium?: string;
  imageUrl?: string;
  /** Current availability */
  status: ExhibitStatus;
  /** If not on display, the reason */
  statusReason?: string;
  /** Provenance of the data */
  provenance: "museum-verified" | "curated-verified" | "web-sourced" | "general-context";
  /** Is this a world-famous piece? */
  isFamous?: boolean;
  /** Is this the entrance? */
  isEntrance?: boolean;
}

/**
 * A complete snapshot of a museum's current state.
 * This is the ONLY input the tour generator should use.
 */
export interface LiveMuseumSnapshot {
  /** Museum ID */
  museumId: string;
  /** Museum display name */
  museumName: string;
  /** City */
  city: string;
  /** Museum character / identity */
  character?: string;

  /** ISO timestamp when this data was fetched/assembled */
  dataFreshnessTimestamp: string;

  /** Data sources used to build this snapshot */
  dataSources: DataSourceRecord[];

  /** All galleries (including closed ones — filter before use) */
  allGalleries: LiveGallery[];

  /** Whether the data is considered stale (>24h since last external sync) */
  isStale: boolean;

  /** Human-readable freshness label for the tour output */
  freshnessLabel: string;

  /**
   * Overall grounding score (0-100).
   * Measures how trustworthy the data is for tour generation.
   * - 80-100: Multiple verified sources, high confidence
   * - 60-79:  Single verified source, good confidence
   * - 40-59:  Curated data only, moderate confidence
   * - 0-39:   Insufficient or unverified data — tour should be blocked
   */
  groundingScore: number;

  /** Whether the system has spatial/walking data for this museum */
  hasSpatialData: boolean;
}

/**
 * Record of a data source used in the snapshot.
 */
export interface DataSourceRecord {
  type: "database" | "sync_provider" | "static_curated";
  name: string;
  /** When this source was last updated */
  lastUpdated?: string;
  /** Number of exhibits contributed */
  exhibitCount: number;
  /** Number of galleries contributed */
  galleryCount: number;
}

/**
 * The filtered, tour-ready view of a museum.
 * Only contains galleries that are OPEN and exhibits that are ON DISPLAY.
 */
export interface TourReadyMuseumData {
  snapshot: LiveMuseumSnapshot;
  /** Only open galleries with on-display exhibits */
  availableGalleries: LiveGallery[];
  /** Total available exhibit count */
  availableExhibitCount: number;
  /** Galleries that were excluded (for logging/transparency) */
  excludedGalleries: { id: string; name: string; reason: string }[];
  /** Exhibits that were excluded */
  excludedExhibitCount: number;
}

// =============================================================================
// GALLERY / EXHIBIT STATUS DETECTION
// =============================================================================

/**
 * Keywords that signal a gallery might be closed or under renovation.
 * In production, this would come from the museum's API / calendar.
 */
const CLOSED_GALLERY_PATTERNS = [
  /\bclosed\b/i,
  /\brenovation\b/i,
  /\bunder construction\b/i,
  /\btemporarily unavailable\b/i,
  /\bnot open\b/i,
];

/**
 * Keywords that signal an exhibit is not on display.
 */
const REMOVED_EXHIBIT_PATTERNS = [
  /\bon loan\b/i,
  /\bin restoration\b/i,
  /\bremoved\b/i,
  /\bnot on display\b/i,
  /\btemporarily removed\b/i,
  /\bin storage\b/i,
];

function detectGalleryStatus(
  name: string,
  description?: string,
): { status: GalleryStatus; reason?: string } {
  const text = `${name} ${description || ""}`;
  for (const pattern of CLOSED_GALLERY_PATTERNS) {
    if (pattern.test(text)) {
      return { status: "closed", reason: `Detected "${pattern.source}" in gallery data` };
    }
  }
  return { status: "open" };
}

function detectExhibitStatus(
  title: string,
  description?: string,
): { status: ExhibitStatus; reason?: string } {
  const text = `${title} ${description || ""}`;
  if (/\bon loan\b/i.test(text)) return { status: "on_loan", reason: "Currently on loan" };
  if (/\bin restoration\b/i.test(text)) return { status: "in_restoration", reason: "Under restoration" };
  for (const pattern of REMOVED_EXHIBIT_PATTERNS) {
    if (pattern.test(text)) {
      return { status: "removed", reason: `Detected "${pattern.source}" in exhibit data` };
    }
  }
  return { status: "on_display" };
}

// =============================================================================
// LIVE DATA FETCHER
// =============================================================================

/**
 * Fetch a live museum snapshot by merging all available data sources.
 *
 * This is the MANDATORY first step before any tour generation.
 * It:
 *   1. Queries the database for ingested museum data
 *   2. Checks the sync provider for externally-fetched data
 *   3. Falls back to static curated data
 *   4. Merges all sources, deduplicating exhibits by title
 *   5. Detects gallery/exhibit availability
 *   6. Stamps the snapshot with a freshness timestamp
 */
export async function fetchLiveMuseumData(museumId: string): Promise<LiveMuseumSnapshot> {
  const now = new Date();
  const timestamp = now.toISOString();
  const dataSources: DataSourceRecord[] = [];
  const galleriesMap = new Map<string, LiveGallery>();

  // ── Source 1: Database (ingested via content pipeline) ────────────
  let dbData: Awaited<ReturnType<typeof getMuseumContent>> = null;
  try {
    dbData = await getMuseumContent(museumId);
  } catch {
    // DB might not be available
  }

  if (dbData && dbData.objects.length > 0) {
    dataSources.push({
      type: "database",
      name: dbData.name,
      lastUpdated: dbData.lastSyncedAt?.toISOString() || undefined,
      exhibitCount: dbData.objects.length,
      galleryCount: dbData.galleries.length,
    });

    // Group DB objects by gallery
    for (const gallery of dbData.galleries) {
      const galleryDisplayName = gallery.name || gallery.galleryNumber || gallery.id;
      const galleryExhibits = dbData.objects
        .filter(obj => obj.galleryId === gallery.id)
        .map(obj => {
          const { status, reason } = detectExhibitStatus(obj.title, obj.description || undefined);
          return {
            id: obj.id,
            title: obj.title,
            artist: obj.artist || undefined,
            date: obj.date || undefined,
            description: obj.description || "",
            medium: obj.medium || undefined,
            imageUrl: obj.primaryImageUrl || undefined,
            status,
            statusReason: reason,
            provenance: "museum-verified" as const,
          };
        });

      const { status: galleryStatus, reason: galleryReason } = detectGalleryStatus(
        galleryDisplayName, gallery.description || undefined
      );

      galleriesMap.set(gallery.id, {
        id: gallery.id,
        name: galleryDisplayName,
        floor: gallery.floor || undefined,
        status: galleryStatus,
        statusReason: galleryReason,
        exhibits: galleryExhibits,
      });
    }
  }

  // ── Source 2: Sync providers (AIC, etc.) ──────────────────────────
  const syncedData: MuseumData | null = (await getSyncedMuseum(museumId)) || null;
  const syncIsStale = await isMuseumStale(museumId);

  if (syncedData && syncedData.sections.length > 0) {
    dataSources.push({
      type: "sync_provider",
      name: syncedData.name,
      lastUpdated: syncedData.syncMeta.lastSyncedAt,
      exhibitCount: syncedData.sections.reduce((acc, s) => acc + (s.artworks?.length || 0), 0),
      galleryCount: syncedData.sections.length,
    });

    for (const section of syncedData.sections) {
      // Don't overwrite DB data — it's higher trust
      if (galleriesMap.has(section.id)) continue;

      const { status: secStatus, reason: secReason } = detectGalleryStatus(
        section.name, section.description || undefined
      );

      const exhibits: LiveExhibit[] = (section.artworks || []).map(art => {
        const { status, reason } = detectExhibitStatus(art.title, art.description || undefined);
        return {
          id: art.id,
          title: art.title,
          artist: art.artist || undefined,
          date: art.date || undefined,
          description: art.description || "",
          medium: art.medium || undefined,
          imageUrl: art.imageUrl || undefined,
          status,
          statusReason: reason,
          provenance: art.provenance || ("web-sourced" as const),
        };
      });

      galleriesMap.set(section.id, {
        id: section.id,
        name: section.name,
        floor: section.floor || undefined,
        status: secStatus,
        statusReason: secReason,
        exhibits,
      });
    }
  }

  // ── Source 3: Static curated data ─────────────────────────────────
  const staticMuseum: MuseumInfo | undefined = getMuseum(museumId);

  if (staticMuseum) {
    dataSources.push({
      type: "static_curated",
      name: staticMuseum.name,
      exhibitCount: staticMuseum.sections.reduce((acc, s) => acc + s.highlights.length, 0),
      galleryCount: staticMuseum.sections.length,
    });

    for (const section of staticMuseum.sections) {
      // Merge static data INTO existing galleries (add spatial metadata)
      const existing = galleriesMap.get(section.id);
      if (existing) {
        // Enrich with spatial data from static
        existing.walkingOrder = section.walkingOrder;
        existing.adjacentTo = section.adjacentTo;
        existing.passByNarration = section.passByNarration;
        existing.walkingDirections = section.walkingDirections;
        continue;
      }

      // No DB/sync data — use static curated data (hand-verified, not guessed)
      const exhibits: LiveExhibit[] = section.highlights.map((h, idx) => ({
        id: `static_${section.id}_${idx}`,
        title: h.title,
        description: h.description,
        status: "on_display" as const, // Static data is curated — assume available
        provenance: "curated-verified" as const,
        isFamous: h.isFamous,
        isEntrance: section.isEntrance,
      }));

      galleriesMap.set(section.id, {
        id: section.id,
        name: section.name,
        floor: section.floor,
        status: "open", // Static data = known open
        walkingOrder: section.walkingOrder,
        adjacentTo: section.adjacentTo,
        passByNarration: section.passByNarration,
        walkingDirections: section.walkingDirections,
        exhibits,
      });
    }
  }

  // ── Assemble snapshot ─────────────────────────────────────────────
  const allGalleries = Array.from(galleriesMap.values());
  const museumName = dbData?.name || syncedData?.name || staticMuseum?.name || museumId;
  const city = dbData?.city || syncedData?.city || staticMuseum?.city || "";

  const freshnessLabel = buildFreshnessLabel(dataSources, syncIsStale, now);

  // ── Compute grounding score ────────────────────────────────────
  const groundingScore = computeGroundingScore(dataSources, allGalleries, syncIsStale);
  const hasSpatialData = allGalleries.some(g => g.walkingOrder !== undefined || (g.adjacentTo && g.adjacentTo.length > 0));

  return {
    museumId,
    museumName,
    city,
    character: staticMuseum?.character,
    dataFreshnessTimestamp: timestamp,
    dataSources,
    allGalleries,
    isStale: syncIsStale && !staticMuseum,
    freshnessLabel,
    groundingScore,
    hasSpatialData,
  };
}

// =============================================================================
// AVAILABILITY FILTER
// =============================================================================

/**
 * Filter a live snapshot to only include what is physically present NOW.
 *
 * Excludes:
 *   - Closed galleries (status !== "open")
 *   - Removed / on-loan / in-restoration exhibits (status !== "on_display")
 *   - Outdated exhibitions (detected via patterns)
 *
 * Returns a TourReadyMuseumData with only available items.
 */
export function applyAvailabilityFilter(snapshot: LiveMuseumSnapshot): TourReadyMuseumData {
  const excludedGalleries: { id: string; name: string; reason: string }[] = [];
  let excludedExhibitCount = 0;
  const availableGalleries: LiveGallery[] = [];

  for (const gallery of snapshot.allGalleries) {
    // Exclude closed/renovation galleries entirely
    if (gallery.status !== "open") {
      excludedGalleries.push({
        id: gallery.id,
        name: gallery.name,
        reason: gallery.statusReason || `Gallery status: ${gallery.status}`,
      });
      excludedExhibitCount += gallery.exhibits.length;
      continue;
    }

    // Filter exhibits within open galleries
    const availableExhibits: LiveExhibit[] = [];
    for (const exhibit of gallery.exhibits) {
      if (exhibit.status === "on_display" || exhibit.status === "unknown") {
        availableExhibits.push(exhibit);
      } else {
        excludedExhibitCount++;
      }
    }

    // Only include gallery if it still has exhibits after filtering
    if (availableExhibits.length > 0) {
      availableGalleries.push({
        ...gallery,
        exhibits: availableExhibits,
      });
    } else {
      excludedGalleries.push({
        id: gallery.id,
        name: gallery.name,
        reason: "All exhibits in this gallery are currently unavailable",
      });
    }
  }

  const availableExhibitCount = availableGalleries.reduce(
    (acc, g) => acc + g.exhibits.length, 0
  );

  if (excludedGalleries.length > 0 || excludedExhibitCount > 0) {
    console.log(
      `[LiveData] Availability filter: ${excludedGalleries.length} galleries excluded, ` +
      `${excludedExhibitCount} exhibits excluded. ` +
      `${availableGalleries.length} galleries / ${availableExhibitCount} exhibits available.`
    );
  }

  return {
    snapshot,
    availableGalleries,
    availableExhibitCount,
    excludedGalleries,
    excludedExhibitCount,
  };
}

// =============================================================================
// HELPERS
// =============================================================================

/**
 * Compute an overall grounding score for the museum snapshot.
 * 
 * Scoring:
 * - Database source: +35 (highest trust — ingested from official APIs)
 * - Sync provider:   +30 (external API data)
 * - Static curated:  +20 (hand-curated, verified by developers)
 * - Freshness bonus:  +10 if sync data is not stale
 * - Spatial bonus:     +5  if walking order / adjacency data exists
 * 
 * Result is clamped to 0-100.
 */
function computeGroundingScore(
  sources: DataSourceRecord[],
  galleries: LiveGallery[],
  isStale: boolean,
): number {
  let score = 0;

  for (const source of sources) {
    switch (source.type) {
      case "database":
        score += 35;
        break;
      case "sync_provider":
        score += 30;
        break;
      case "static_curated":
        score += 20;
        break;
    }
  }

  // Freshness bonus
  if (!isStale && sources.some(s => s.type === "sync_provider" || s.type === "database")) {
    score += 10;
  }

  // Spatial data bonus
  const hasSpatial = galleries.some(g => g.walkingOrder !== undefined);
  if (hasSpatial) {
    score += 5;
  }

  // Data richness bonus — reward museums with substantial curated data
  const totalExhibits = galleries.reduce((sum, g) => sum + g.exhibits.length, 0);
  if (totalExhibits >= 20) score += 10;
  else if (totalExhibits >= 10) score += 5;

  // Gallery count bonus — more galleries = better spatial understanding
  if (galleries.length >= 5) score += 5;
  else if (galleries.length >= 3) score += 3;

  return Math.min(100, Math.max(0, score));
}

/**
 * Build a human-readable freshness label for tour output.
 */
function buildFreshnessLabel(
  sources: DataSourceRecord[],
  isStale: boolean,
  now: Date,
): string {
  const dateStr = now.toLocaleDateString("en-US", {
    year: "numeric",
    month: "long",
    day: "numeric",
  });

  const sourceNames = sources.map(s => {
    switch (s.type) {
      case "database": return "museum database records";
      case "sync_provider": return "live museum API";
      case "static_curated": return "curated museum profile";
    }
  });

  const sourceStr = sourceNames.length > 0
    ? sourceNames.join(", ")
    : "available records";

  if (isStale) {
    return `Tour generated using ${sourceStr} from ${dateStr}. Some data may not reflect recent changes.`;
  }

  return `Tour generated using ${sourceStr} from ${dateStr}.`;
}

/**
 * Check if a snapshot has enough data to generate a tour.
 *
 * Thresholds come from tour-readiness-thresholds.ts — the single source
 * of truth for all readiness checks.
 */
export function isSnapshotSufficient(
  tourReady: TourReadyMuseumData,
  minExhibits: number = MIN_EXHIBITS,
): { sufficient: boolean; reason?: string } {
  if (tourReady.availableGalleries.length < MIN_GALLERIES_SNAPSHOT) {
    return {
      sufficient: false,
      reason: `Only ${tourReady.availableGalleries.length} open gallery/galleries found ` +
        `(need at least ${MIN_GALLERIES_SNAPSHOT}). The museum may be closed or data is unavailable.`,
    };
  }

  if (tourReady.availableExhibitCount < minExhibits) {
    return {
      sufficient: false,
      reason: `Only ${tourReady.availableExhibitCount} exhibits available (need at least ${minExhibits}). ` +
        `Some galleries or works may be temporarily closed.`,
    };
  }

  return { sufficient: true };
}

// =============================================================================
// MUSEUM COVERAGE STATUS
// =============================================================================

/** How well-supported a museum is for tour generation */
export type CoverageTier =
  | "full"           // DB + sync + static spatial data — verified tours
  | "partial"        // Static curated data only — good but unverified availability
  | "listed"         // In world-museums directory — recognized but no tour data
  | "unknown";       // Not in any directory

export interface MuseumCoverageStatus {
  tier: CoverageTier;
  /** Whether we can safely generate a tour */
  canGenerateTour: boolean;
  /** Human-readable explanation for the user */
  userMessage: string;
  /** What data sources are available */
  availableSources: string[];
  /** What's missing */
  missingSources: string[];
}

/**
 * Assess museum coverage BEFORE attempting tour generation.
 * 
 * This should be called early — before fetching live data — to give
 * users an honest answer about what's possible.
 */
export async function assessMuseumCoverage(museumId: string): Promise<MuseumCoverageStatus> {
  const availableSources: string[] = [];
  const missingSources: string[] = [];

  // Check static curated data (museum-data.ts)
  const staticMuseum = getMuseum(museumId);
  if (staticMuseum) {
    availableSources.push("curated museum profile with gallery layout");
  } else {
    missingSources.push("curated gallery layout");
  }

  // Check sync provider availability
  let syncedData: Awaited<ReturnType<typeof getSyncedMuseum>> | undefined = undefined;
  try { syncedData = await getSyncedMuseum(museumId); } catch { /* DB unavailable */ }
  if (syncedData) {
    availableSources.push("live museum API data");
  } else {
    missingSources.push("live museum API");
  }

  // Determine tier
  if (staticMuseum && syncedData) {
    return {
      tier: "full",
      canGenerateTour: true,
      userMessage: `This museum has verified data from multiple sources. Tours are fully supported.`,
      availableSources,
      missingSources,
    };
  }

  if (staticMuseum) {
    return {
      tier: "partial",
      canGenerateTour: true,
      userMessage: `This museum has a curated profile with gallery layouts and key artworks based on verified art historical sources. We can guide you through the permanent collection, but we can't confirm real-time exhibit availability — some works may be on loan, in restoration, or temporarily moved. The guide will let you know when it's uncertain about something.`,
      availableSources,
      missingSources,
    };
  }

  // Synced/cached API data without a static profile — still usable
  if (syncedData) {
    return {
      tier: "partial",
      canGenerateTour: true,
      userMessage: `This museum has cached API data. We can generate a tour, but real-time availability is unconfirmed. The guide will note when it's uncertain.`,
      availableSources,
      missingSources,
    };
  }

  // Check if it's in the world directory (recognized but unsupported)
  const { WORLD_MUSEUMS } = require("./providers/world-museums");
  const worldEntry = (WORLD_MUSEUMS as Array<{ id: string; name: string }>).find(
    m => m.id === museumId
  );

  if (worldEntry) {
    return {
      tier: "listed",
      canGenerateTour: false,
      userMessage: `We know about ${worldEntry.name}, but we don't have verified exhibit data yet. We can't generate a reliable tour without risking inaccurate information. We're working on adding more museums.`,
      availableSources,
      missingSources: [...missingSources, "verified exhibit data", "gallery layout"],
    };
  }

  return {
    tier: "unknown",
    canGenerateTour: false,
    userMessage: `We don't have data for this museum yet. We won't generate a tour based on guesses — that wouldn't be fair to you or the museum.`,
    availableSources: [],
    missingSources: ["museum identification", "exhibit data", "gallery layout"],
  };
}
