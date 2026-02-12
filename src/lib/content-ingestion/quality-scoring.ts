/**
 * =============================================================================
 * CONTENT QUALITY SCORING ENGINE
 * =============================================================================
 *
 * Scores museum content on multiple dimensions to determine readiness for
 * publication. Used by the admin approval workflow.
 *
 * Dimensions:
 *   - Completeness: How many fields are populated on each object
 *   - Accuracy: Source confidence × data source trust level
 *   - Freshness: How recently the data was synced
 *   - Coverage: Object count, gallery diversity, on-view ratio
 *   - Imagery: Percentage of objects with images
 *
 * Overall score = weighted average of dimension scores.
 * Score ≥ 0.7 = ready for auto-publish
 * Score 0.5-0.7 = needs admin review
 * Score < 0.5 = insufficient quality
 */

import type { ObjectIngestionData, GalleryIngestionData, IngestionResult } from "./types";

// =============================================================================
// TYPES
// =============================================================================

export interface QualityDimension {
  /** Dimension name */
  name: string;
  /** Score 0-1 */
  score: number;
  /** Weight in overall calculation */
  weight: number;
  /** Human-readable detail */
  detail: string;
  /** Issues found */
  issues: string[];
}

export interface QualityReport {
  /** Overall quality score (0-1) */
  overallScore: number;
  /** Quality grade */
  grade: "A" | "B" | "C" | "D" | "F";
  /** Recommendation */
  recommendation: "auto-publish" | "needs-review" | "insufficient";
  /** Individual dimension scores */
  dimensions: QualityDimension[];
  /** Summary stats */
  stats: {
    totalObjects: number;
    objectsWithImages: number;
    objectsWithDescriptions: number;
    objectsWithArtist: number;
    objectsWithDate: number;
    averageConfidence: number;
    galleryCount: number;
    uniqueDataSources: string[];
  };
  /** Top issues to address */
  topIssues: string[];
}

// =============================================================================
// DIMENSION WEIGHTS
// =============================================================================

const WEIGHTS = {
  completeness: 0.25,
  accuracy: 0.25,
  coverage: 0.20,
  imagery: 0.20,
  freshness: 0.10,
};

// =============================================================================
// SCORING FUNCTIONS
// =============================================================================

/**
 * Score object completeness (how many fields are populated).
 */
function scoreCompleteness(objects: ObjectIngestionData[]): QualityDimension {
  if (objects.length === 0) {
    return {
      name: "Completeness",
      score: 0,
      weight: WEIGHTS.completeness,
      detail: "No objects to score",
      issues: ["No objects ingested"],
    };
  }

  const importantFields: (keyof ObjectIngestionData)[] = [
    "title", "artist", "date", "medium", "description",
    "department", "objectType", "primaryImageUrl",
  ];

  let totalFieldsPopulated = 0;
  const totalPossible = objects.length * importantFields.length;

  const fieldStats: Record<string, number> = {};
  for (const field of importantFields) {
    fieldStats[field] = 0;
  }

  for (const obj of objects) {
    for (const field of importantFields) {
      if (obj[field]) {
        totalFieldsPopulated++;
        fieldStats[field]++;
      }
    }
  }

  const score = totalFieldsPopulated / totalPossible;
  const issues: string[] = [];

  for (const [field, count] of Object.entries(fieldStats)) {
    const pct = (count / objects.length) * 100;
    if (pct < 50) {
      issues.push(`Only ${pct.toFixed(0)}% of objects have "${field}"`);
    }
  }

  return {
    name: "Completeness",
    score,
    weight: WEIGHTS.completeness,
    detail: `${(score * 100).toFixed(0)}% of key fields populated across ${objects.length} objects`,
    issues,
  };
}

/**
 * Score data accuracy based on source trust and confidence levels.
 */
function scoreAccuracy(objects: ObjectIngestionData[]): QualityDimension {
  if (objects.length === 0) {
    return {
      name: "Accuracy",
      score: 0,
      weight: WEIGHTS.accuracy,
      detail: "No objects to score",
      issues: ["No objects ingested"],
    };
  }

  const sourceTrust: Record<string, number> = {
    "museum-api": 0.95,
    "iiif": 0.85,
    "web-scraped": 0.55,
    "manual": 0.70,
    "placeholder": 0.10,
  };

  let totalScore = 0;
  const issues: string[] = [];
  const sourceCounts: Record<string, number> = {};

  for (const obj of objects) {
    const trust = sourceTrust[obj.dataSource] ?? 0.5;
    const confidence = obj.confidence ?? 0.5;
    totalScore += trust * 0.6 + confidence * 0.4;

    sourceCounts[obj.dataSource] = (sourceCounts[obj.dataSource] || 0) + 1;
  }

  const score = totalScore / objects.length;

  // Flag low-trust sources
  for (const [source, count] of Object.entries(sourceCounts)) {
    const pct = (count / objects.length) * 100;
    if ((sourceTrust[source] ?? 0) < 0.7 && pct > 30) {
      issues.push(`${pct.toFixed(0)}% of objects from low-trust source "${source}"`);
    }
  }

  // Flag objects with very low confidence
  const lowConfidence = objects.filter((o) => (o.confidence ?? 0.5) < 0.3).length;
  if (lowConfidence > 0) {
    issues.push(`${lowConfidence} objects have confidence < 0.3`);
  }

  return {
    name: "Accuracy",
    score,
    weight: WEIGHTS.accuracy,
    detail: `Average trust/confidence: ${(score * 100).toFixed(0)}% across ${Object.keys(sourceCounts).length} sources`,
    issues,
  };
}

/**
 * Score content coverage (object count, gallery distribution).
 */
function scoreCoverage(
  objects: ObjectIngestionData[],
  galleries: GalleryIngestionData[]
): QualityDimension {
  const issues: string[] = [];
  let score = 0;

  // Object count score (0-1): 30=minimum, 100=good, 300+=excellent
  const objectScore = Math.min(1, objects.length / 150);
  if (objects.length < 30) {
    issues.push(`Only ${objects.length} objects (minimum 30 for tour generation)`);
  }

  // Gallery count score
  const galleryScore = Math.min(1, galleries.length / 10);
  if (galleries.length < 3) {
    issues.push(`Only ${galleries.length} galleries (recommend at least 5)`);
  }

  // On-view ratio
  const onView = objects.filter((o) => o.isOnView !== false).length;
  const onViewRatio = objects.length > 0 ? onView / objects.length : 0;
  if (onViewRatio < 0.5) {
    issues.push(`Only ${(onViewRatio * 100).toFixed(0)}% of objects are on view`);
  }

  // Department diversity
  const departments = new Set(objects.map((o) => o.department).filter(Boolean));
  const deptScore = Math.min(1, departments.size / 5);

  score = objectScore * 0.4 + galleryScore * 0.2 + onViewRatio * 0.2 + deptScore * 0.2;

  return {
    name: "Coverage",
    score,
    weight: WEIGHTS.coverage,
    detail: `${objects.length} objects, ${galleries.length} galleries, ${departments.size} departments`,
    issues,
  };
}

/**
 * Score image availability.
 */
function scoreImagery(objects: ObjectIngestionData[]): QualityDimension {
  if (objects.length === 0) {
    return {
      name: "Imagery",
      score: 0,
      weight: WEIGHTS.imagery,
      detail: "No objects to score",
      issues: ["No objects ingested"],
    };
  }

  const withImage = objects.filter((o) => o.primaryImageUrl).length;
  const withThumbnail = objects.filter((o) => o.thumbnailUrl).length;
  const issues: string[] = [];

  const imageRatio = withImage / objects.length;
  const thumbnailRatio = withThumbnail / objects.length;

  const score = imageRatio * 0.7 + thumbnailRatio * 0.3;

  if (imageRatio < 0.5) {
    issues.push(`Only ${(imageRatio * 100).toFixed(0)}% of objects have images`);
  }

  return {
    name: "Imagery",
    score,
    weight: WEIGHTS.imagery,
    detail: `${withImage}/${objects.length} objects have primary images (${(imageRatio * 100).toFixed(0)}%)`,
    issues,
  };
}

/**
 * Score data freshness (based on sync time).
 */
function scoreFreshness(syncDurationMs?: number): QualityDimension {
  // For now, freshness is binary: was data just synced = fresh.
  // In production, this would check lastSyncedAt timestamp.
  const score = syncDurationMs !== undefined ? 1.0 : 0.5;

  return {
    name: "Freshness",
    score,
    weight: WEIGHTS.freshness,
    detail: syncDurationMs !== undefined
      ? `Freshly synced (${(syncDurationMs / 1000).toFixed(1)}s)`
      : "Unknown freshness",
    issues: syncDurationMs === undefined ? ["Sync timestamp unknown"] : [],
  };
}

// =============================================================================
// MAIN SCORING FUNCTION
// =============================================================================

/**
 * Generate a comprehensive quality report for ingested museum content.
 */
export function scoreContentQuality(
  objects: ObjectIngestionData[],
  galleries: GalleryIngestionData[],
  syncDurationMs?: number
): QualityReport {
  const dimensions: QualityDimension[] = [
    scoreCompleteness(objects),
    scoreAccuracy(objects),
    scoreCoverage(objects, galleries),
    scoreImagery(objects),
    scoreFreshness(syncDurationMs),
  ];

  // Calculate weighted overall score
  const totalWeight = dimensions.reduce((sum, d) => sum + d.weight, 0);
  const overallScore =
    dimensions.reduce((sum, d) => sum + d.score * d.weight, 0) / totalWeight;

  // Determine grade
  const grade: QualityReport["grade"] =
    overallScore >= 0.85 ? "A" :
    overallScore >= 0.70 ? "B" :
    overallScore >= 0.55 ? "C" :
    overallScore >= 0.40 ? "D" : "F";

  // Determine recommendation
  const recommendation: QualityReport["recommendation"] =
    overallScore >= 0.70 ? "auto-publish" :
    overallScore >= 0.50 ? "needs-review" : "insufficient";

  // Collect top issues
  const allIssues = dimensions.flatMap((d) => d.issues);
  const topIssues = allIssues.slice(0, 5);

  // Stats
  const stats = {
    totalObjects: objects.length,
    objectsWithImages: objects.filter((o) => o.primaryImageUrl).length,
    objectsWithDescriptions: objects.filter((o) => o.description).length,
    objectsWithArtist: objects.filter((o) => o.artist).length,
    objectsWithDate: objects.filter((o) => o.date).length,
    averageConfidence:
      objects.length > 0
        ? objects.reduce((sum, o) => sum + (o.confidence ?? 0.5), 0) / objects.length
        : 0,
    galleryCount: galleries.length,
    uniqueDataSources: [...new Set(objects.map((o) => o.dataSource))],
  };

  return {
    overallScore,
    grade,
    recommendation,
    dimensions,
    stats,
    topIssues,
  };
}

/**
 * Score content quality from a full ingestion result.
 */
export function scoreIngestionResult(result: IngestionResult): QualityReport {
  return scoreContentQuality(
    result.objects,
    result.galleries,
    result.stats.syncDurationMs
  );
}
