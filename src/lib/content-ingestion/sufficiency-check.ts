/**
 * =============================================================================
 * DATA SUFFICIENCY CHECK
 * =============================================================================
 * Validates that a museum has enough content for quality tour generation
 * 
 * RULE: Tour generation MUST REFUSE if object count < MIN_OBJECTS_FOR_TOUR (30)
 */

import { prisma } from "@/lib/db";
import {
  type DataSufficiencyResult,
  MIN_OBJECTS_FOR_TOUR,
} from "./types";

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
  if (galleryCount < 3) {
    reasons.push(
      `LOW_GALLERY_COUNT: Only ${galleryCount} galleries found. ` +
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
  
  if (galleryCount < 3) {
    reasons.push(`LOW_GALLERY_COUNT: Only ${galleryCount} galleries found.`);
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
