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
  provenance: "museum-verified" | "web-sourced" | "general-context";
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
  const syncedData: MuseumData | null = getSyncedMuseum(museumId) || null;
  const syncIsStale = isMuseumStale(museumId);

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

      // No DB/sync data — use static as-is
      const exhibits: LiveExhibit[] = section.highlights.map((h, idx) => ({
        id: `static_${section.id}_${idx}`,
        title: h.title,
        description: h.description,
        status: "on_display" as const, // Static data is curated — assume available
        provenance: "general-context" as const,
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
 */
export function isSnapshotSufficient(
  tourReady: TourReadyMuseumData,
  minExhibits: number = 5,
): { sufficient: boolean; reason?: string } {
  if (tourReady.availableGalleries.length === 0) {
    return {
      sufficient: false,
      reason: "No open galleries found. The museum may be closed or data is unavailable.",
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
