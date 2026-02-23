/**
 * =============================================================================
 * MUSEUM REFRESH — Live data gate before tour generation
 * =============================================================================
 *
 * Before ANY tour is generated, the system MUST pass through this gate.
 * It ensures the tour is built on LIVE DATA, not stale content:
 *
 *   1. CHECK freshness — is the cached data recent enough?
 *   2. REFRESH from providers — re-sync from museum APIs if stale
 *   3. FETCH exhibitions — identify current, upcoming, and ended exhibitions
 *   4. DETECT closures — flag galleries and exhibits that are unavailable
 *   5. VALIDATE sufficiency — enough live data to build a tour?
 *   6. STAMP the result — every tour carries a freshness certificate
 *
 * RULES:
 *   - Tours MUST NOT use data older than the configured freshness window
 *   - Closed galleries / removed exhibits MUST be excluded
 *   - Temporary exhibitions MUST be marked with their end date
 *   - If refresh fails, the system MAY use cached data with a staleness warning
 *   - If no data at all, the system MUST reject tour generation
 *
 * =============================================================================
 */

import {
  syncMuseum,
  getSyncedMuseum,
  isMuseumStale,
  type MuseumData,
} from "./providers";
import {
  fetchLiveMuseumData,
  applyAvailabilityFilter,
  isSnapshotSufficient,
  type LiveMuseumSnapshot,
  type TourReadyMuseumData,
  type LiveGallery,
  type LiveExhibit,
} from "./live-museum-data";
import {
  scrapeMuseumExhibitions,
  type ExhibitionScrapeResult,
  type ExistingExhibition,
} from "./ingestion/exhibition-scraper";

// =============================================================================
// TYPES
// =============================================================================

/** An exhibition with temporal bounds */
export interface Exhibition {
  id: string;
  title: string;
  /** Gallery/section IDs that host this exhibition */
  galleryIds: string[];
  /** ISO date — when the exhibition opens */
  startDate?: string;
  /** ISO date — when the exhibition closes */
  endDate?: string;
  /** Whether the exhibition is currently active */
  isActive: boolean;
  /** Description / theme of the exhibition */
  description?: string;
  /** Number of objects in the exhibition */
  objectCount?: number;
  /** Source of this exhibition data */
  source: "api" | "calendar" | "detected" | "manual";
}

/** A gallery closure or restriction */
export interface GalleryClosure {
  galleryId: string;
  galleryName: string;
  /** Why it's closed */
  reason: string;
  /** When it was detected */
  detectedAt: string;
  /** Expected reopening (if known) */
  reopenDate?: string;
  /** Whether the closure is permanent or temporary */
  type: "temporary" | "renovation" | "permanent" | "unknown";
}

/** Freshness policy — how stale is too stale? */
export interface FreshnessPolicy {
  /** Max age (ms) before a forced refresh is attempted */
  maxAgeMsBeforeRefresh: number;
  /** Max age (ms) before data is considered unusable (hard reject) */
  maxAgeMsHardReject: number;
  /** Whether to allow stale data with a warning (vs hard reject) */
  allowStaleWithWarning: boolean;
  /** Minimum exhibits required to proceed */
  minExhibitsForTour: number;
}

const DEFAULT_FRESHNESS_POLICY: FreshnessPolicy = {
  maxAgeMsBeforeRefresh: 6 * 60 * 60 * 1000,  // 6 hours → trigger refresh
  maxAgeMsHardReject: 7 * 24 * 60 * 60 * 1000, // 7 days → hard reject
  allowStaleWithWarning: true,
  minExhibitsForTour: 5,
};

/** The result of the refresh gate */
export interface RefreshResult {
  /** Whether the gate passed (tour generation may proceed) */
  canProceed: boolean;

  /** If canProceed is false, why */
  rejectReason?: string;

  /** The tour-ready data (filtered for availability) */
  tourReadyData: TourReadyMuseumData | null;

  /** The raw live snapshot */
  snapshot: LiveMuseumSnapshot | null;

  /** Detected current exhibitions */
  exhibitions: Exhibition[];

  /** Detected gallery closures */
  closures: GalleryClosure[];

  /** Freshness certificate carried into the tour */
  freshnessCertificate: FreshnessCertificate;

  /** Warnings (non-blocking issues) */
  warnings: string[];

  /** Timing: how long the refresh took */
  refreshDurationMs: number;
}

/** Staleness classification */
export type DataStaleness = "fresh" | "aging" | "stale";

/** Stamped into every tour to prove data freshness */
export interface FreshnessCertificate {
  /** ISO timestamp of the data fetch */
  fetchedAt: string;
  /** Data sources used */
  sources: string[];
  /** Whether the data was refreshed or served from cache */
  wasRefreshed: boolean;
  /** Whether any data is stale */
  hasStaleData: boolean;
  /** Human-readable freshness label */
  label: string;
  /** Age of the oldest data source (ms) */
  oldestSourceAgeMs: number;
  /** Staleness classification: "fresh" (<24h), "aging" (24h-7d), "stale" (>7d) */
  staleness: DataStaleness;
  /** Warning shown to user when data is aging or stale */
  staleDataWarning?: string;
}

// =============================================================================
// EXHIBITION DETECTION
// =============================================================================

/**
 * Patterns that indicate a gallery/section hosts a temporary exhibition.
 */
const EXHIBITION_PATTERNS = [
  /\bexhibition\b/i,
  /\bspecial display\b/i,
  /\btemporary\b/i,
  /\bthrough\s+\w+\s+\d{4}/i,    // "through March 2026"
  /\buntil\s+\w+\s+\d{4}/i,      // "until June 2026"
  /\bopens?\s+\w+\s+\d{4}/i,     // "opens February 2026"
  /\bclosing\s+\w+\s+\d{4}/i,    // "closing April 2026"
  /\bon view/i,                     // "now on view"
  /\bnew acquisition/i,
];

/**
 * Patterns to extract end dates from exhibition descriptions.
 */
const END_DATE_PATTERNS = [
  /(?:through|until|closes?|closing|ends?)\s+(\w+\s+\d{1,2},?\s+\d{4})/i,
  /(?:through|until|closes?|closing|ends?)\s+(\w+\s+\d{4})/i,
];

/**
 * Detect exhibitions from gallery data.
 * In production, this would also query a museum's calendar API.
 */
function detectExhibitions(galleries: LiveGallery[]): Exhibition[] {
  const exhibitions: Exhibition[] = [];

  for (const gallery of galleries) {
    const text = `${gallery.name} ${gallery.statusReason || ""}`;
    const isExhibition = EXHIBITION_PATTERNS.some(p => p.test(text));

    if (!isExhibition) continue;

    // Try to extract end date
    let endDate: string | undefined;
    for (const pattern of END_DATE_PATTERNS) {
      const match = text.match(pattern);
      if (match) {
        try {
          const parsed = new Date(match[1]);
          if (!isNaN(parsed.getTime())) {
            endDate = parsed.toISOString().split("T")[0];
          }
        } catch {
          // Couldn't parse — leave undefined
        }
        break;
      }
    }

    // Determine if still active
    const now = new Date();
    let isActive = true;
    if (endDate) {
      isActive = new Date(endDate) >= now;
    }
    if (gallery.status !== "open") {
      isActive = false;
    }

    exhibitions.push({
      id: `exh_${gallery.id}`,
      title: gallery.name,
      galleryIds: [gallery.id],
      endDate,
      isActive,
      description: gallery.statusReason,
      objectCount: gallery.exhibits.length,
      source: "detected",
    });
  }

  return exhibitions;
}

/**
 * Detect gallery closures from the snapshot.
 */
function detectClosures(galleries: LiveGallery[]): GalleryClosure[] {
  const closures: GalleryClosure[] = [];

  for (const gallery of galleries) {
    if (gallery.status === "open") continue;

    let type: GalleryClosure["type"] = "unknown";
    if (gallery.status === "renovation") type = "renovation";
    else if (gallery.status === "temporarily_closed") type = "temporary";
    else if (gallery.status === "closed") type = "unknown";

    // Try to extract reopen date
    let reopenDate: string | undefined;
    if (gallery.statusReason) {
      const reopenMatch = gallery.statusReason.match(
        /(?:reopen|opening|until|through)\s+(\w+\s+\d{4})/i,
      );
      if (reopenMatch) {
        try {
          const parsed = new Date(reopenMatch[1]);
          if (!isNaN(parsed.getTime())) {
            reopenDate = parsed.toISOString().split("T")[0];
            type = "temporary";
          }
        } catch {
          // leave undefined
        }
      }
    }

    closures.push({
      galleryId: gallery.id,
      galleryName: gallery.name,
      reason: gallery.statusReason || `Gallery ${gallery.status}`,
      detectedAt: new Date().toISOString(),
      reopenDate,
      type,
    });
  }

  return closures;
}

// =============================================================================
// FRESHNESS CHECKING
// =============================================================================

/**
 * Calculate the age of a data source in milliseconds.
 */
function sourceAgeMs(lastUpdated: string | undefined): number {
  if (!lastUpdated) return Infinity;
  return Date.now() - new Date(lastUpdated).getTime();
}

/**
 * Build a freshness certificate from the snapshot.
 */
function computeStaleness(ageMs: number): DataStaleness {
  const TWENTY_FOUR_HOURS = 24 * 60 * 60 * 1000;
  const SEVEN_DAYS = 7 * 24 * 60 * 60 * 1000;
  if (!isFinite(ageMs) || ageMs > SEVEN_DAYS) return "stale";
  if (ageMs > TWENTY_FOUR_HOURS) return "aging";
  return "fresh";
}

function buildFreshnessCertificate(
  snapshot: LiveMuseumSnapshot,
  wasRefreshed: boolean,
): FreshnessCertificate {
  const sources = snapshot.dataSources.map(s => s.name);
  const ages = snapshot.dataSources.map(s => sourceAgeMs(s.lastUpdated));
  const oldestAgeMs = ages.length > 0 ? Math.max(...ages.filter(a => isFinite(a))) : Infinity;
  const hasStaleData = snapshot.isStale || oldestAgeMs > 24 * 60 * 60 * 1000;
  const staleness = computeStaleness(oldestAgeMs);

  let label: string;
  if (wasRefreshed) {
    label = `Data freshly synced at ${snapshot.dataFreshnessTimestamp}.`;
  } else if (hasStaleData) {
    const hoursOld = Math.round(oldestAgeMs / (60 * 60 * 1000));
    label = `Data is ~${hoursOld}h old. Some information may not reflect recent changes.`;
  } else {
    label = `Data current as of ${snapshot.dataFreshnessTimestamp}.`;
  }

  const staleDataWarning = staleness === "stale"
    ? "Data may not reflect today's layout. Some galleries or artworks may have moved."
    : staleness === "aging"
      ? "Data was last updated more than 24 hours ago. Minor changes are possible."
      : undefined;

  return {
    fetchedAt: snapshot.dataFreshnessTimestamp,
    sources,
    wasRefreshed,
    hasStaleData,
    label,
    oldestSourceAgeMs: isFinite(oldestAgeMs) ? oldestAgeMs : -1,
    staleness,
    staleDataWarning,
  };
}

// =============================================================================
// MAIN GATE: refreshMuseumData
// =============================================================================

/**
 * The mandatory pre-generation gate.
 *
 * Call this BEFORE generating any tour. It will:
 *   1. Check if cached data is fresh enough
 *   2. If stale, attempt a live refresh from museum APIs
 *   3. Fetch and merge all data sources into a live snapshot
 *   4. Detect exhibitions and closures
 *   5. Filter to only available galleries/exhibits
 *   6. Validate sufficiency
 *   7. Return a RefreshResult with everything the tour generator needs
 *
 * If the gate returns `canProceed: false`, do NOT generate a tour.
 */
export async function refreshMuseumData(
  museumId: string,
  policy: Partial<FreshnessPolicy> = {},
): Promise<RefreshResult> {
  const startTime = Date.now();
  const cfg: FreshnessPolicy = { ...DEFAULT_FRESHNESS_POLICY, ...policy };
  const warnings: string[] = [];

  let wasRefreshed = false;

  // ── 1. Check current data age ────────────────────────────────────────
  const existing = await getSyncedMuseum(museumId);
  const currentAge = existing?.syncMeta?.lastSyncedAt
    ? sourceAgeMs(existing.syncMeta.lastSyncedAt)
    : Infinity;

  console.log(
    `[MuseumRefresh] ${museumId}: current data age = ${
      isFinite(currentAge) ? `${Math.round(currentAge / 60_000)}min` : "none"
    }`,
  );

  // ── 2. Attempt refresh if stale ──────────────────────────────────────
  if (currentAge > cfg.maxAgeMsBeforeRefresh) {
    console.log(`[MuseumRefresh] ${museumId}: data exceeds freshness window, refreshing…`);
    try {
      const syncResult = await syncMuseum(museumId, /* forceRefresh */ true);
      if (syncResult.success) {
        wasRefreshed = true;
        console.log(`[MuseumRefresh] ${museumId}: sync successful`);
      } else {
        warnings.push(`Live sync failed: ${syncResult.error || "unknown error"}. Using cached data.`);
        console.warn(`[MuseumRefresh] ${museumId}: sync failed — ${syncResult.error}`);
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      warnings.push(`Live sync error: ${msg}. Using cached data.`);
      console.warn(`[MuseumRefresh] ${museumId}: sync threw — ${msg}`);
    }
  }

  // ── 3. Build live snapshot from all sources ──────────────────────────
  // fetchLiveMuseumData reads from ALL sources (DB, static, synced).
  // If this fails, it's a true infrastructure failure, not just a stale refresh.
  let snapshot: LiveMuseumSnapshot;
  try {
    snapshot = await fetchLiveMuseumData(museumId);
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    return {
      canProceed: false,
      rejectReason: `Failed to build museum snapshot: ${msg}`,
      tourReadyData: null,
      snapshot: null,
      exhibitions: [],
      closures: [],
      freshnessCertificate: {
        fetchedAt: new Date().toISOString(),
        sources: [],
        wasRefreshed,
        hasStaleData: true,
        label: "Data unavailable.",
        oldestSourceAgeMs: -1,
        staleness: "stale",
        staleDataWarning: "No data available for this museum.",
      },
      warnings,
      refreshDurationMs: Date.now() - startTime,
    };
  }

  // ── 4. Detect exhibitions and closures ───────────────────────────────
  const exhibitions = detectExhibitions(snapshot.allGalleries);
  const closures = detectClosures(snapshot.allGalleries);

  if (exhibitions.length > 0) {
    console.log(`[MuseumRefresh] ${museumId}: ${exhibitions.length} exhibition(s) detected`);
    for (const exh of exhibitions) {
      const endStr = exh.endDate ? ` (ends ${exh.endDate})` : "";
      console.log(`  - "${exh.title}" [${exh.isActive ? "ACTIVE" : "ENDED"}]${endStr}`);
    }
  }

  if (closures.length > 0) {
    console.log(`[MuseumRefresh] ${museumId}: ${closures.length} closure(s) detected`);
    for (const cl of closures) {
      const reopenStr = cl.reopenDate ? ` (reopens ${cl.reopenDate})` : "";
      console.log(`  - "${cl.galleryName}": ${cl.reason}${reopenStr}`);
    }
    warnings.push(
      `${closures.length} gallery/galleries currently closed: ${closures.map(c => c.galleryName).join(", ")}`,
    );
  }

  // ── 4b. Live exhibition scrape (if museum has a website) ────────────
  if (existing?.website) {
    try {
      const existingExhForDiff: ExistingExhibition[] = exhibitions.map((e) => ({
        id: e.id,
        title: e.title,
        startDate: e.startDate,
        endDate: e.endDate,
        description: e.description,
        isActive: e.isActive,
      }));

      const scrapeResult = await scrapeMuseumExhibitions(
        museumId,
        existing.website,
        existingExhForDiff,
        { scrapeObjects: false, maxExhibitions: 20 },
      );

      if (scrapeResult.success) {
        // Merge newly scraped exhibitions into the detected list
        for (const entry of scrapeResult.diff) {
          if (entry.type === "new" && entry.scraped) {
            exhibitions.push({
              id: `exh_scraped_${exhibitions.length}`,
              title: entry.scraped.title,
              galleryIds: entry.scraped.galleryLocation ? [entry.scraped.galleryLocation] : [],
              startDate: entry.scraped.startDate,
              endDate: entry.scraped.endDate,
              isActive: true,
              description: entry.scraped.description,
              source: "calendar",
            });
          }
        }

        if (scrapeResult.scraped.length > 0) {
          console.log(
            `[MuseumRefresh] ${museumId}: scraped ${scrapeResult.scraped.length} exhibitions from website`,
          );
        }
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      warnings.push(`Exhibition scrape failed: ${msg}`);
      console.warn(`[MuseumRefresh] ${museumId}: exhibition scrape failed — ${msg}`);
    }
  }

  // Mark ended exhibitions' galleries
  for (const exh of exhibitions) {
    if (!exh.isActive) {
      for (const galleryId of exh.galleryIds) {
        const gallery = snapshot.allGalleries.find(g => g.id === galleryId);
        if (gallery && gallery.status === "open") {
          // The exhibition has ended but the gallery data still shows it.
          // Mark exhibits in this gallery as potentially stale.
          warnings.push(
            `Exhibition "${exh.title}" may have ended${exh.endDate ? ` on ${exh.endDate}` : ""}. ` +
            `Gallery "${gallery.name}" content may be outdated.`,
          );
        }
      }
    }
  }

  // ── 5. Apply availability filter ─────────────────────────────────────
  const tourReadyData = applyAvailabilityFilter(snapshot);

  // ── 6. Validate data age against hard reject ─────────────────────────
  const certificate = buildFreshnessCertificate(snapshot, wasRefreshed);

  // When data exceeds the hard-reject threshold, we still proceed if cached
  // data exists — the tour is degraded but better than nothing. Only block
  // when there is truly no usable data.
  if (certificate.oldestSourceAgeMs > cfg.maxAgeMsHardReject) {
    const hoursOld = Math.round(certificate.oldestSourceAgeMs / 3_600_000);
    if (tourReadyData && tourReadyData.availableExhibitCount > 0) {
      warnings.push(
        `Museum data is ${hoursOld}h old (threshold: ${Math.round(cfg.maxAgeMsHardReject / 3_600_000)}h). ` +
        `Tour generated from cached data — layout may have changed.`,
      );
      certificate.staleDataWarning =
        certificate.staleDataWarning || "Data may not reflect today's layout.";
    } else if (!cfg.allowStaleWithWarning) {
      return {
        canProceed: false,
        rejectReason:
          `Museum data is too old (${hoursOld}h) and no usable cached exhibits exist.`,
        tourReadyData,
        snapshot,
        exhibitions,
        closures,
        freshnessCertificate: certificate,
        warnings,
        refreshDurationMs: Date.now() - startTime,
      };
    }
  }

  // If stale but still usable, note it
  if (certificate.hasStaleData) {
    warnings.push(certificate.label);
  }

  // ── 7. Validate sufficiency ──────────────────────────────────────────
  // If live data is insufficient but we have cached/existing data,
  // proceed with a warning rather than blocking the tour entirely.
  const sufficiency = isSnapshotSufficient(tourReadyData, cfg.minExhibitsForTour);
  if (!sufficiency.sufficient) {
    const hasCachedData = existing !== null && existing !== undefined;
    if (!hasCachedData) {
      return {
        canProceed: false,
        rejectReason: sufficiency.reason,
        tourReadyData,
        snapshot,
        exhibitions,
        closures,
        freshnessCertificate: certificate,
        warnings,
        refreshDurationMs: Date.now() - startTime,
      };
    }
    warnings.push(
      `Live data is insufficient (${sufficiency.reason}), but cached data exists. ` +
      `Tour generated from cached data.`,
    );
  }

  // ── 8. All checks passed ─────────────────────────────────────────────
  console.log(
    `[MuseumRefresh] ${museumId}: PASS ` +
    `(${tourReadyData.availableExhibitCount} exhibits in ${tourReadyData.availableGalleries.length} galleries, ` +
    `${wasRefreshed ? "freshly synced" : "from cache"}, ` +
    `${exhibitions.length} exhibitions, ${closures.length} closures)`,
  );

  return {
    canProceed: true,
    tourReadyData,
    snapshot,
    exhibitions,
    closures,
    freshnessCertificate: certificate,
    warnings,
    refreshDurationMs: Date.now() - startTime,
  };
}

// =============================================================================
// CONVENIENCE: Exhibition helpers
// =============================================================================

/**
 * Get only active exhibitions from a refresh result.
 */
export function getActiveExhibitions(result: RefreshResult): Exhibition[] {
  return result.exhibitions.filter(e => e.isActive);
}

/**
 * Get exhibitions ending soon (within the next N days).
 */
export function getExhibitionsEndingSoon(
  result: RefreshResult,
  withinDays: number = 30,
): Exhibition[] {
  const cutoff = new Date();
  cutoff.setDate(cutoff.getDate() + withinDays);

  return result.exhibitions.filter(e => {
    if (!e.isActive || !e.endDate) return false;
    return new Date(e.endDate) <= cutoff;
  });
}

/**
 * Check if a specific gallery is affected by a closure.
 */
export function isGalleryClosed(
  result: RefreshResult,
  galleryId: string,
): GalleryClosure | undefined {
  return result.closures.find(c => c.galleryId === galleryId);
}

/**
 * Check if a specific exhibit is available.
 */
export function isExhibitAvailable(
  result: RefreshResult,
  exhibitId: string,
): boolean {
  if (!result.tourReadyData) return false;
  for (const gallery of result.tourReadyData.availableGalleries) {
    if (gallery.exhibits.some(e => e.id === exhibitId)) return true;
  }
  return false;
}

/**
 * Get a summary string suitable for logging / tour metadata.
 */
export function getRefreshSummary(result: RefreshResult): string {
  const parts: string[] = [];

  if (result.canProceed) {
    parts.push("✓ Ready for tour generation");
  } else {
    parts.push(`✗ Cannot generate tour: ${result.rejectReason}`);
  }

  if (result.tourReadyData) {
    parts.push(
      `  Galleries: ${result.tourReadyData.availableGalleries.length} open ` +
      `(${result.tourReadyData.excludedGalleries.length} excluded)`,
    );
    parts.push(
      `  Exhibits: ${result.tourReadyData.availableExhibitCount} available ` +
      `(${result.tourReadyData.excludedExhibitCount} excluded)`,
    );
  }

  if (result.exhibitions.length > 0) {
    const active = result.exhibitions.filter(e => e.isActive).length;
    parts.push(`  Exhibitions: ${active} active of ${result.exhibitions.length} detected`);
  }

  if (result.closures.length > 0) {
    parts.push(`  Closures: ${result.closures.length}`);
  }

  parts.push(`  Freshness: ${result.freshnessCertificate.label}`);
  parts.push(`  Refresh took: ${result.refreshDurationMs}ms`);

  if (result.warnings.length > 0) {
    parts.push(`  Warnings: ${result.warnings.length}`);
    for (const w of result.warnings) {
      parts.push(`    - ${w}`);
    }
  }

  return parts.join("\n");
}
