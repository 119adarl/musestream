/**
 * =============================================================================
 * DATA QUALITY — Health scoring & status types
 * =============================================================================
 *
 * Central definitions for museum data health indicators used by:
 *   - GET /api/admin/data-quality
 *   - POST /api/cron/data-freshness
 *   - The admin Data Quality Dashboard page
 *
 * Health levels:
 *   GREEN  — >50 objects, synced <24h
 *   YELLOW — 20-50 objects OR synced 1-7 days ago
 *   RED    — <20 objects OR synced >7 days OR sync failed
 *
 * =============================================================================
 */

// =============================================================================
// TYPES
// =============================================================================

export type HealthLevel = "green" | "yellow" | "red";

export interface MuseumHealthRecord {
  id: string;
  externalId: string;
  name: string;
  city: string;
  country: string | null;

  // Counts
  objectCount: number;
  galleryCount: number;

  // Sync status
  lastSyncedAt: string | null;
  syncStatus: string;
  syncError: string | null;

  // Data sufficiency
  dataSufficiencyScore: number; // 0-1
  sufficiencyReasons: string[];

  // Quality from IngestionJob
  qualityScore: number | null;
  qualityBreakdown: Record<string, number> | null;

  // Sources
  hasOfficialWebsite: boolean;
  hasApi: boolean;
  hasIiif: boolean;

  // Health
  healthLevel: HealthLevel;
  healthReasons: string[];

  // Recent ingestion jobs
  recentJobs: IngestionJobSummary[];
}

export interface IngestionJobSummary {
  id: string;
  source: string;
  status: string;
  progress: number;
  objectsFound: number;
  objectsIngested: number;
  qualityScore: number | null;
  errorMessage: string | null;
  startedAt: string | null;
  completedAt: string | null;
  durationMs: number | null;
}

export interface TourSimulationResult {
  museumId: string;
  success: boolean;
  stopsCount: number;
  estimatedDurationMin: number;
  qualityGateResults: QualityGateCheck[];
  errors: string[];
  warnings: string[];
}

export interface QualityGateCheck {
  name: string;
  passed: boolean;
  message: string;
}

export interface DataFreshnessAlert {
  museumId: string;
  museumName: string;
  previousLevel: HealthLevel;
  currentLevel: HealthLevel;
  reasons: string[];
  timestamp: string;
}

// =============================================================================
// HEALTH COMPUTATION
// =============================================================================

/**
 * Thresholds for health level computation.
 */
const THRESHOLDS = {
  green: {
    minObjects: 50,
    maxSyncAgeHours: 24,
  },
  yellow: {
    minObjects: 20,
    maxSyncAgeDays: 7,
  },
} as const;

/**
 * Compute the health level for a museum based on its data state.
 */
export function computeHealthLevel(
  objectCount: number,
  lastSyncedAt: Date | null,
  syncStatus: string,
): { level: HealthLevel; reasons: string[] } {
  const reasons: string[] = [];
  const now = Date.now();

  // Immediate red: sync failed
  if (syncStatus === "failed") {
    reasons.push("Last sync failed");
    return { level: "red", reasons };
  }

  // Check object count (>50 for green, per spec)
  const isObjectCountGreen = objectCount > THRESHOLDS.green.minObjects;
  const isObjectCountYellow =
    objectCount >= THRESHOLDS.yellow.minObjects && objectCount <= THRESHOLDS.green.minObjects;
  const isObjectCountRed = objectCount < THRESHOLDS.yellow.minObjects;

  // Check sync freshness
  let syncAgeHours = Infinity;
  if (lastSyncedAt) {
    syncAgeHours = (now - lastSyncedAt.getTime()) / (1000 * 60 * 60);
  }

  const isSyncGreen = syncAgeHours < THRESHOLDS.green.maxSyncAgeHours;
  const isSyncYellow =
    syncAgeHours >= THRESHOLDS.green.maxSyncAgeHours &&
    syncAgeHours < THRESHOLDS.yellow.maxSyncAgeDays * 24;
  const isSyncRed =
    !lastSyncedAt || syncAgeHours >= THRESHOLDS.yellow.maxSyncAgeDays * 24;

  // Build reasons
  if (isObjectCountRed) {
    reasons.push(`Only ${objectCount} objects (need at least ${THRESHOLDS.yellow.minObjects})`);
  } else if (isObjectCountYellow) {
    reasons.push(
      `${objectCount} objects (good: ${THRESHOLDS.green.minObjects}+ is ideal)`,
    );
  }

  if (isSyncRed) {
    if (!lastSyncedAt) {
      reasons.push("Never synced");
    } else {
      reasons.push(`Last synced ${Math.round(syncAgeHours / 24)} days ago`);
    }
  } else if (isSyncYellow) {
    reasons.push(`Last synced ${Math.round(syncAgeHours)} hours ago`);
  }

  // Determine overall level (worst wins)
  if (isObjectCountRed || isSyncRed) {
    return { level: "red", reasons };
  }
  if (isObjectCountYellow || isSyncYellow) {
    return { level: "yellow", reasons };
  }

  if (reasons.length === 0) {
    reasons.push("All checks passed");
  }
  return { level: "green", reasons };
}

/**
 * Compute a 0-1 data sufficiency score from museum metrics.
 * Used for the dashboard column without needing a Prisma call.
 */
export function computeSufficiencyScore(
  objectCount: number,
  galleryCount: number,
  hasWebsite: boolean,
  hasApiOrIiif: boolean,
): { score: number; reasons: string[] } {
  const reasons: string[] = [];
  let score = 0;

  // Objects: 0-0.4
  const objScore = Math.min(objectCount / 100, 1) * 0.4;
  score += objScore;
  if (objectCount < 30) {
    reasons.push(`Need at least 30 objects (have ${objectCount})`);
  }

  // Galleries: 0-0.2
  const galScore = Math.min(galleryCount / 10, 1) * 0.2;
  score += galScore;
  if (galleryCount < 3) {
    reasons.push(`Need at least 3 galleries (have ${galleryCount})`);
  }

  // Website: 0.2
  if (hasWebsite) {
    score += 0.2;
  } else {
    reasons.push("Missing official website");
  }

  // API/IIIF: 0.2
  if (hasApiOrIiif) {
    score += 0.2;
  } else {
    reasons.push("No API or IIIF source");
  }

  return { score: Math.round(score * 100) / 100, reasons };
}
