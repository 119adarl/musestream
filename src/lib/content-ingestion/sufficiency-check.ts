/**
 * =============================================================================
 * DATA SUFFICIENCY CHECK
 * =============================================================================
 * Validates that a museum has enough content for quality tour generation.
 *
 * The UNIFIED gate (`checkUnifiedSufficiency`) replaces the old two-gate
 * pattern (isSnapshotSufficient + checkDataSufficiencyInMemory) with a
 * single check that picks the most generous object count across all
 * sources and applies a reduced threshold for Tier 1/2 museums.
 */

import { prisma } from "@/lib/db";
import {
  type DataSufficiencyResult,
  MIN_OBJECTS_FOR_TOUR,
} from "./types";
import {
  MIN_GALLERIES_CONTENT_WARN,
  MIN_GALLERIES_SNAPSHOT,
  MIN_EXHIBITS,
  MIN_OBJECTS_FOR_TOUR_TIERED,
} from "../tour-readiness-thresholds";
import type { TourReadyMuseumData } from "@/lib/live-museum-data";

/**
 * Check if a museum has sufficient data for tour generation
 * 
 * Requirements:
 * - At least MIN_OBJECTS_FOR_TOUR (30) objects
 * - Official website must be known
 * - Preferably has API or IIIF source
 */
export async function checkDataSufficiency(
  museumId: string
): Promise<DataSufficiencyResult> {
  const reasons: string[] = [];
  const suggestions: string[] = [];
  
  // Get museum from database
  const museum = await prisma.museum.findUnique({
    where: { externalId: museumId },
    include: {
      _count: {
        select: {
          objects: true,
          galleries: true,
        },
      },
    },
  });
  
  if (!museum) {
    return {
      isSufficient: false,
      objectCount: 0,
      requiredMinimum: MIN_OBJECTS_FOR_TOUR,
      galleryCount: 0,
      hasOfficialWebsite: false,
      hasApiOrIiif: false,
      reasons: [`Museum "${museumId}" not found in database`],
      suggestions: ["Run content ingestion for this museum first"],
    };
  }
  
  const objectCount = museum._count.objects;
  const galleryCount = museum._count.galleries;
  const hasOfficialWebsite = !!museum.officialWebsite;
  const hasApiOrIiif = !!(museum.apiEndpoint || museum.iiifManifest);
  
  // Check object count (CRITICAL)
  if (objectCount < MIN_OBJECTS_FOR_TOUR) {
    reasons.push(
      `INSUFFICIENT_OBJECTS: Found ${objectCount} objects, need at least ${MIN_OBJECTS_FOR_TOUR}. ` +
      `Cannot generate a meaningful tour with fewer than ${MIN_OBJECTS_FOR_TOUR} objects.`
    );
    suggestions.push(
      "Run content sync to fetch more objects from museum sources",
      "Consider adding objects manually if API data is limited",
    );
  }
  
  // Check official website
  if (!hasOfficialWebsite) {
    reasons.push(
      "MISSING_OFFICIAL_WEBSITE: No official website recorded. " +
      "Official website is required for source verification."
    );
    suggestions.push("Add the museum's official website URL");
  }
  
  // Check data source quality
  if (!hasApiOrIiif) {
    reasons.push(
      "NO_PRIMARY_SOURCE: No API or IIIF manifest available. " +
      "Data quality may be lower without official API access."
    );
    suggestions.push(
      "Check if museum has a public API",
      "Look for IIIF collection manifests",
    );
  }
  
  // Check gallery count
  if (galleryCount < MIN_GALLERIES_CONTENT_WARN) {
    reasons.push(
      `LOW_GALLERY_COUNT: Only ${galleryCount} galleries found (recommend at least ${MIN_GALLERIES_CONTENT_WARN}). ` +
      "Tours work better with multiple gallery/section divisions."
    );
    suggestions.push("Add gallery/section information for better tour structure");
  }
  
  const isSufficient = 
    objectCount >= MIN_OBJECTS_FOR_TOUR && 
    hasOfficialWebsite;
  
  return {
    isSufficient,
    objectCount,
    requiredMinimum: MIN_OBJECTS_FOR_TOUR,
    galleryCount,
    hasOfficialWebsite,
    hasApiOrIiif,
    reasons,
    suggestions,
  };
}

/**
 * Check data sufficiency using in-memory data (for providers without DB)
 */
export function checkDataSufficiencyInMemory(
  objectCount: number,
  galleryCount: number,
  hasOfficialWebsite: boolean,
  hasApiOrIiif: boolean
): DataSufficiencyResult {
  const reasons: string[] = [];
  const suggestions: string[] = [];
  
  if (objectCount < MIN_OBJECTS_FOR_TOUR) {
    reasons.push(
      `INSUFFICIENT_OBJECTS: Found ${objectCount} objects, need at least ${MIN_OBJECTS_FOR_TOUR}.`
    );
    suggestions.push("Sync more content from museum sources");
  }
  
  if (!hasOfficialWebsite) {
    reasons.push("MISSING_OFFICIAL_WEBSITE: No official website recorded.");
    suggestions.push("Add the museum's official website URL");
  }
  
  if (!hasApiOrIiif) {
    reasons.push("NO_PRIMARY_SOURCE: No API or IIIF manifest available.");
  }
  
  if (galleryCount < MIN_GALLERIES_CONTENT_WARN) {
    reasons.push(`LOW_GALLERY_COUNT: Only ${galleryCount} galleries found (recommend at least ${MIN_GALLERIES_CONTENT_WARN}).`);
  }
  
  return {
    isSufficient: objectCount >= MIN_OBJECTS_FOR_TOUR && hasOfficialWebsite,
    objectCount,
    requiredMinimum: MIN_OBJECTS_FOR_TOUR,
    galleryCount,
    hasOfficialWebsite,
    hasApiOrIiif,
    reasons,
    suggestions,
  };
}

/**
 * Format sufficiency check result for error messages
 */
export function formatSufficiencyError(result: DataSufficiencyResult): string {
  const lines = [
    "=== DATA SUFFICIENCY CHECK FAILED ===",
    "",
    `Objects: ${result.objectCount} / ${result.requiredMinimum} required`,
    `Galleries: ${result.galleryCount}`,
    `Official Website: ${result.hasOfficialWebsite ? "Yes" : "No"}`,
    `API/IIIF Source: ${result.hasApiOrIiif ? "Yes" : "No"}`,
    "",
    "REASONS:",
    ...result.reasons.map(r => `  • ${r}`),
    "",
    "SUGGESTIONS:",
    ...result.suggestions.map(s => `  → ${s}`),
  ];
  
  return lines.join("\n");
}

// =============================================================================
// UNIFIED SUFFICIENCY GATE
// =============================================================================

export type ObjectCountSource = "snapshot" | "db" | "synced" | "static";

export interface UnifiedSufficiencyInput {
  snapshotExhibitCount: number;
  snapshotGalleryCount: number;
  dbObjectCount: number;
  syncedObjectCount: number;
  staticObjectCount: number;
  dbGalleryCount: number;
  syncedGalleryCount: number;
  staticGalleryCount: number;
  hasOfficialWebsite: boolean;
  hasApiOrIiif: boolean;
  isStaticMuseum: boolean;
}

export interface UnifiedSufficiencyResult extends DataSufficiencyResult {
  winningSource: ObjectCountSource;
  winningCount: number;
  effectiveMinimum: number;
  allCounts: Record<ObjectCountSource, number>;
}

/**
 * Single unified sufficiency gate that replaces both `isSnapshotSufficient`
 * and `checkDataSufficiencyInMemory`.
 *
 * Rules:
 * - Static/curated museums always pass.
 * - Uses the MAX object count across all sources (most generous).
 * - For museums with Tier 1/2 data (API or IIIF), the threshold drops
 *   from MIN_OBJECTS_FOR_TOUR (30) to MIN_OBJECTS_FOR_TOUR_TIERED (15).
 * - Gallery count is checked against MIN_GALLERIES_SNAPSHOT (snapshot
 *   galleries) — advisory warnings still use MIN_GALLERIES_CONTENT_WARN.
 * - Logs which source provided the winning count.
 */
export function checkUnifiedSufficiency(
  input: UnifiedSufficiencyInput,
): UnifiedSufficiencyResult {
  const reasons: string[] = [];
  const suggestions: string[] = [];

  // Static museums are hand-curated — always sufficient
  if (input.isStaticMuseum) {
    const best = pickBestSource(input);
    return {
      isSufficient: true,
      objectCount: best.count,
      requiredMinimum: 0,
      galleryCount: Math.max(input.snapshotGalleryCount, input.dbGalleryCount, input.syncedGalleryCount, input.staticGalleryCount),
      hasOfficialWebsite: input.hasOfficialWebsite,
      hasApiOrIiif: input.hasApiOrIiif,
      reasons: [],
      suggestions: [],
      winningSource: best.source,
      winningCount: best.count,
      effectiveMinimum: 0,
      allCounts: allCounts(input),
    };
  }

  const best = pickBestSource(input);

  const effectiveMinimum = input.hasApiOrIiif
    ? MIN_OBJECTS_FOR_TOUR_TIERED
    : MIN_OBJECTS_FOR_TOUR;

  const galleryCount = Math.max(
    input.snapshotGalleryCount,
    input.dbGalleryCount,
    input.syncedGalleryCount,
    input.staticGalleryCount,
  );

  // Object count check against the effective threshold
  if (best.count < effectiveMinimum) {
    reasons.push(
      `INSUFFICIENT_OBJECTS: Best count is ${best.count} (from ${best.source}), ` +
      `need at least ${effectiveMinimum}${input.hasApiOrIiif ? " (reduced for Tier 1/2 source)" : ""}.`,
    );
    suggestions.push(
      "Run content sync to fetch more objects from museum sources",
      "Consider adding objects manually if API data is limited",
    );
  }

  // Gallery count — hard check uses snapshot threshold
  if (galleryCount < MIN_GALLERIES_SNAPSHOT) {
    reasons.push(
      `INSUFFICIENT_GALLERIES: Only ${galleryCount} gallery/galleries found ` +
      `(need at least ${MIN_GALLERIES_SNAPSHOT}). The museum may be closed or data is unavailable.`,
    );
    suggestions.push("Verify the museum's gallery data is up to date");
  }

  // Official website — advisory (included in reasons but not blocking on its own)
  if (!input.hasOfficialWebsite) {
    reasons.push(
      "MISSING_OFFICIAL_WEBSITE: No official website recorded. " +
      "Official website improves source verification.",
    );
    suggestions.push("Add the museum's official website URL");
  }

  // API/IIIF — advisory
  if (!input.hasApiOrIiif) {
    reasons.push(
      "NO_PRIMARY_SOURCE: No API or IIIF manifest available. " +
      "Data quality may be lower without official API access.",
    );
    suggestions.push(
      "Check if museum has a public API",
      "Look for IIIF collection manifests",
    );
  }

  // Advisory gallery warning
  if (galleryCount < MIN_GALLERIES_CONTENT_WARN && galleryCount >= MIN_GALLERIES_SNAPSHOT) {
    reasons.push(
      `LOW_GALLERY_COUNT: Only ${galleryCount} galleries found ` +
      `(recommend at least ${MIN_GALLERIES_CONTENT_WARN}). Tours work better with multiple gallery/section divisions.`,
    );
    suggestions.push("Add gallery/section information for better tour structure");
  }

  const isSufficient =
    best.count >= effectiveMinimum &&
    galleryCount >= MIN_GALLERIES_SNAPSHOT;

  return {
    isSufficient,
    objectCount: best.count,
    requiredMinimum: effectiveMinimum,
    galleryCount,
    hasOfficialWebsite: input.hasOfficialWebsite,
    hasApiOrIiif: input.hasApiOrIiif,
    reasons,
    suggestions,
    winningSource: best.source,
    winningCount: best.count,
    effectiveMinimum,
    allCounts: allCounts(input),
  };
}

function pickBestSource(
  input: UnifiedSufficiencyInput,
): { source: ObjectCountSource; count: number } {
  const sources: { source: ObjectCountSource; count: number }[] = [
    { source: "snapshot", count: input.snapshotExhibitCount },
    { source: "db", count: input.dbObjectCount },
    { source: "synced", count: input.syncedObjectCount },
    { source: "static", count: input.staticObjectCount },
  ];
  sources.sort((a, b) => b.count - a.count);
  return sources[0];
}

function allCounts(
  input: UnifiedSufficiencyInput,
): Record<ObjectCountSource, number> {
  return {
    snapshot: input.snapshotExhibitCount,
    db: input.dbObjectCount,
    synced: input.syncedObjectCount,
    static: input.staticObjectCount,
  };
}
