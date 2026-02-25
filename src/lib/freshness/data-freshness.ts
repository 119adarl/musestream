/**
 * =============================================================================
 * DATA FRESHNESS — Staleness Detection & Hedging Language
 * =============================================================================
 *
 * Tracks how old our data is for each museum and generates appropriate
 * hedging language so the guide never presents stale data as gospel truth.
 *
 * Freshness tiers:
 *   - FRESH  (<2h):  Full confidence, no hedging
 *   - RECENT (<6h):  Slight hedge: "as of a couple hours ago"
 *   - AGING  (<24h): Moderate hedge: "I haven't checked today"
 *   - STALE  (>24h): Strong hedge: "gallery arrangements may have changed"
 *
 * Integration points:
 *   - Narration: inject hedging into gallery location references
 *   - UI: subtle timestamp badges on gallery locations
 *   - Admin: per-museum freshness dashboard data
 * =============================================================================
 */

// =============================================================================
// TYPES
// =============================================================================

export type FreshnessTier = "fresh" | "recent" | "aging" | "stale";

export interface DataFreshnessRecord {
  museumId: string;
  source: "gallery_status" | "exhibitions" | "collection" | "hours";
  lastSyncedAt: Date;
  tier: FreshnessTier;
  ageMinutes: number;
  ageFormatted: string;
}

export interface MuseumFreshnessSummary {
  museumId: string;
  records: DataFreshnessRecord[];
  overallTier: FreshnessTier;
  staleCount: number;
  totalSources: number;
  needsRefresh: boolean;
}

// =============================================================================
// FRESHNESS STORE
// =============================================================================

const freshnessStore = new Map<string, Map<string, Date>>();

export function _clearFreshnessStore(): void {
  freshnessStore.clear();
}

export function recordSync(
  museumId: string,
  source: DataFreshnessRecord["source"],
  syncedAt?: Date,
): void {
  let museumMap = freshnessStore.get(museumId);
  if (!museumMap) {
    museumMap = new Map();
    freshnessStore.set(museumId, museumMap);
  }
  museumMap.set(source, syncedAt || new Date());
}

export function getLastSyncTime(
  museumId: string,
  source: DataFreshnessRecord["source"],
): Date | null {
  return freshnessStore.get(museumId)?.get(source) || null;
}

// =============================================================================
// TIER CALCULATION
// =============================================================================

const FRESH_THRESHOLD_MIN = 120;   // 2 hours
const RECENT_THRESHOLD_MIN = 360;  // 6 hours
const AGING_THRESHOLD_MIN = 1440;  // 24 hours

export function calculateFreshnessTier(ageMinutes: number): FreshnessTier {
  if (ageMinutes < FRESH_THRESHOLD_MIN) return "fresh";
  if (ageMinutes < RECENT_THRESHOLD_MIN) return "recent";
  if (ageMinutes < AGING_THRESHOLD_MIN) return "aging";
  return "stale";
}

export function formatAge(ageMinutes: number): string {
  if (ageMinutes < 1) return "just now";
  if (ageMinutes < 60) return `${Math.round(ageMinutes)} minutes ago`;
  const hours = Math.floor(ageMinutes / 60);
  if (hours < 24) return `${hours} hour${hours === 1 ? "" : "s"} ago`;
  const days = Math.floor(hours / 24);
  return `${days} day${days === 1 ? "" : "s"} ago`;
}

// =============================================================================
// FRESHNESS QUERY
// =============================================================================

export function getDataFreshness(
  museumId: string,
  source: DataFreshnessRecord["source"],
  nowOverride?: Date,
): DataFreshnessRecord {
  const now = nowOverride || new Date();
  const lastSync = getLastSyncTime(museumId, source);

  if (!lastSync) {
    return {
      museumId,
      source,
      lastSyncedAt: new Date(0),
      tier: "stale",
      ageMinutes: Infinity,
      ageFormatted: "never synced",
    };
  }

  const ageMinutes = (now.getTime() - lastSync.getTime()) / (60 * 1000);
  return {
    museumId,
    source,
    lastSyncedAt: lastSync,
    tier: calculateFreshnessTier(ageMinutes),
    ageMinutes,
    ageFormatted: formatAge(ageMinutes),
  };
}

export function getMuseumFreshnessSummary(
  museumId: string,
  nowOverride?: Date,
): MuseumFreshnessSummary {
  const sources: DataFreshnessRecord["source"][] = [
    "gallery_status", "exhibitions", "collection", "hours",
  ];

  const records = sources.map((s) => getDataFreshness(museumId, s, nowOverride));

  const tierPriority: Record<FreshnessTier, number> = {
    fresh: 0, recent: 1, aging: 2, stale: 3,
  };

  const overallTier = records.reduce<FreshnessTier>(
    (worst, r) => (tierPriority[r.tier] > tierPriority[worst] ? r.tier : worst),
    "fresh",
  );

  const staleCount = records.filter((r) => r.tier === "stale").length;

  return {
    museumId,
    records,
    overallTier,
    staleCount,
    totalSources: sources.length,
    needsRefresh: staleCount > 0,
  };
}

// =============================================================================
// HEDGING LANGUAGE GENERATION
// =============================================================================

export interface HedgingResult {
  /** Whether hedging is needed at all */
  needsHedging: boolean;
  /** Narration-friendly hedging prefix/suffix */
  spokenHedge: string;
  /** UI badge text */
  uiBadge: string;
  /** Freshness tier */
  tier: FreshnessTier;
}

/**
 * Generate hedging language for gallery location references in narration.
 *
 * FRESH:  "This piece is in Gallery 204."
 * RECENT: "This piece is usually in Gallery 204."
 * AGING:  "This piece is usually in Gallery 204 — but I haven't been
 *          able to check the latest gallery info today, so if it's
 *          not there, check with a staff member."
 * STALE:  "This piece is usually in Gallery 204 — but gallery
 *          arrangements can change, so if it's not there, ask a
 *          staff member. My information might be a bit out of date."
 */
export function generateLocationHedging(
  museumId: string,
  galleryLabel: string,
  nowOverride?: Date,
): HedgingResult {
  const freshness = getDataFreshness(museumId, "gallery_status", nowOverride);

  switch (freshness.tier) {
    case "fresh":
      return {
        needsHedging: false,
        spokenHedge: "",
        uiBadge: `Updated ${freshness.ageFormatted}`,
        tier: "fresh",
      };

    case "recent":
      return {
        needsHedging: true,
        spokenHedge: `This piece is usually in ${galleryLabel}.`,
        uiBadge: `Data from ${freshness.ageFormatted}`,
        tier: "recent",
      };

    case "aging":
      return {
        needsHedging: true,
        spokenHedge: `This piece is usually in ${galleryLabel} — but I haven't been able to check the museum's latest info today, so if it's not there, check with a staff member.`,
        uiBadge: `Data from ${freshness.ageFormatted}`,
        tier: "aging",
      };

    case "stale":
      return {
        needsHedging: true,
        spokenHedge: `This piece is usually in ${galleryLabel} — but gallery arrangements can change, and my information might be a bit out of date. If it's not there, ask a staff member.`,
        uiBadge: `Data from ${freshness.ageFormatted} — may be outdated`,
        tier: "stale",
      };
  }
}

/**
 * Generate a general staleness warning for the start of a tour.
 */
export function generateTourStartFreshnessWarning(
  museumId: string,
  nowOverride?: Date,
): string | null {
  const summary = getMuseumFreshnessSummary(museumId, nowOverride);

  if (summary.overallTier === "fresh" || summary.overallTier === "recent") {
    return null;
  }

  if (summary.overallTier === "stale") {
    return "I haven't been able to check the museum's latest information recently. Some galleries or exhibitions might have changed. I'll let you know if something looks different from what I expected.";
  }

  return "I haven't checked the museum's latest info today. Galleries might have changed since my last update.";
}
