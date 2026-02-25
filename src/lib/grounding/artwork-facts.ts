/**
 * =============================================================================
 * ARTWORK FACT REGISTRY
 * =============================================================================
 *
 * The single source of truth for factual claims about artworks.
 * During museum sync, each artwork's structured data is extracted into an
 * ArtworkFactSheet. The scriptwriter may ONLY state facts that exist in
 * this registry. Any claim not traceable here must be hedged.
 *
 * Supports AIC, Met, and Rijksmuseum providers — each has a dedicated
 * extractor that maps provider-specific fields into the common schema.
 */

import type { MuseumData, MuseumArtwork } from "../providers/types";

// =============================================================================
// TYPES
// =============================================================================

export interface ArtworkFactSheet {
  /** Provider-assigned artwork ID (e.g., "met_12345", "aic_27992") */
  artworkId: string;
  /** Museum ID (e.g., "met", "aic", "rijks") */
  museumId: string;
  /** Canonical title from the museum API */
  title: string;
  /** Artist name as stated by the museum */
  artist: string | undefined;
  /** Date or date range as stated by the museum */
  date: string | undefined;
  /** Medium/materials */
  medium: string | undefined;
  /** Physical dimensions */
  dimensions: string | undefined;
  /** Gallery location (gallery number or name) */
  galleryLocation: string | undefined;
  /** Credit line / accession info */
  creditLine: string | undefined;
  /** Curatorial description from the museum */
  curatorialDescription: string | undefined;
  /** Culture / origin */
  culture: string | undefined;
  /** Period / era */
  period: string | undefined;
  /** URL to the museum's page for this object */
  sourceUrl: string | undefined;
  /** ISO timestamp when this fact sheet was last refreshed */
  lastVerifiedAt: string;
  /** Data provenance label */
  provenance: "museum-verified" | "web-sourced" | "general-context";
}

/**
 * Staleness tiers for fact sheets.
 * Controls the label shown in narration.
 */
export type FreshnessTier = "fresh" | "recent" | "stale";

export interface FreshnessResult {
  tier: FreshnessTier;
  ageMs: number;
  label: string;
}

// =============================================================================
// IN-MEMORY REGISTRY
// =============================================================================

const registry = new Map<string, ArtworkFactSheet>();

// =============================================================================
// PUBLIC API
// =============================================================================

/**
 * Store a fact sheet in the registry.
 * Keyed by `${museumId}:${artworkId}`.
 */
export function registerFact(fact: ArtworkFactSheet): void {
  const key = `${fact.museumId}:${fact.artworkId}`;
  registry.set(key, fact);
}

/**
 * Look up a fact sheet by museum and artwork ID.
 */
export function lookupFact(
  museumId: string,
  artworkId: string,
): ArtworkFactSheet | undefined {
  return registry.get(`${museumId}:${artworkId}`);
}

/**
 * Look up a fact sheet by title (fuzzy match within a museum).
 * Falls back to substring match if no exact match.
 */
export function lookupFactByTitle(
  museumId: string,
  title: string,
): ArtworkFactSheet | undefined {
  const normalizedTitle = title.toLowerCase().trim();

  for (const fact of registry.values()) {
    if (fact.museumId !== museumId) continue;
    if (fact.title.toLowerCase().trim() === normalizedTitle) return fact;
  }

  // Substring fallback
  for (const fact of registry.values()) {
    if (fact.museumId !== museumId) continue;
    if (
      fact.title.toLowerCase().includes(normalizedTitle) ||
      normalizedTitle.includes(fact.title.toLowerCase())
    ) {
      return fact;
    }
  }

  return undefined;
}

/**
 * Get all registered facts for a museum.
 */
export function getMuseumFacts(museumId: string): ArtworkFactSheet[] {
  const facts: ArtworkFactSheet[] = [];
  for (const fact of registry.values()) {
    if (fact.museumId === museumId) facts.push(fact);
  }
  return facts;
}

/**
 * Clear all facts for a museum (used before re-sync).
 */
export function clearMuseumFacts(museumId: string): number {
  let cleared = 0;
  for (const [key, fact] of registry.entries()) {
    if (fact.museumId === museumId) {
      registry.delete(key);
      cleared++;
    }
  }
  return cleared;
}

/**
 * Clear the entire registry (used in tests).
 */
export function clearAllFacts(): void {
  registry.clear();
}

/**
 * Get total count of registered facts.
 */
export function getFactCount(): number {
  return registry.size;
}

// =============================================================================
// FRESHNESS EVALUATION
// =============================================================================

const FRESH_THRESHOLD_MS = 24 * 60 * 60 * 1000; // 24 hours
const RECENT_THRESHOLD_MS = 7 * 24 * 60 * 60 * 1000; // 7 days

/**
 * Evaluate the freshness of a fact sheet.
 */
export function evaluateFreshness(fact: ArtworkFactSheet): FreshnessResult {
  const ageMs = Date.now() - new Date(fact.lastVerifiedAt).getTime();

  if (ageMs <= FRESH_THRESHOLD_MS) {
    return { tier: "fresh", ageMs, label: "museum-verified" };
  }

  if (ageMs <= RECENT_THRESHOLD_MS) {
    const days = Math.ceil(ageMs / (24 * 60 * 60 * 1000));
    return {
      tier: "recent",
      ageMs,
      label: `last verified ${days} day${days === 1 ? "" : "s"} ago`,
    };
  }

  const days = Math.ceil(ageMs / (24 * 60 * 60 * 1000));
  return {
    tier: "stale",
    ageMs,
    label: `data is ${days} days old — may be outdated`,
  };
}

// =============================================================================
// EXTRACTION FROM MUSEUM DATA
// =============================================================================

/**
 * Extract and register fact sheets from a synced MuseumData payload.
 * Called after each successful museum sync.
 */
export function extractAndRegisterFacts(museumData: MuseumData): number {
  let count = 0;
  const now = new Date().toISOString();

  for (const section of museumData.sections) {
    for (const artwork of section.artworks) {
      const fact = extractFactFromArtwork(
        artwork,
        museumData.id,
        section.name,
        now,
      );
      registerFact(fact);
      count++;
    }
  }

  return count;
}

/**
 * Extract a fact sheet from a single MuseumArtwork.
 */
function extractFactFromArtwork(
  artwork: MuseumArtwork,
  museumId: string,
  sectionName: string,
  timestamp: string,
): ArtworkFactSheet {
  return {
    artworkId: artwork.id,
    museumId,
    title: artwork.title,
    artist: artwork.artist,
    date: artwork.date,
    medium: artwork.medium,
    dimensions: undefined, // MuseumArtwork doesn't carry dimensions; enriched below
    galleryLocation: artwork.galleryId
      ? `Gallery ${artwork.galleryId}`
      : sectionName,
    creditLine: undefined,
    curatorialDescription: artwork.description,
    culture: undefined,
    period: undefined,
    sourceUrl: undefined,
    lastVerifiedAt: timestamp,
    provenance: artwork.provenance === "museum-verified"
      ? "museum-verified"
      : artwork.provenance === "web-sourced"
        ? "web-sourced"
        : "general-context",
  };
}

// =============================================================================
// MUSEUM-SPECIFIC ENRICHMENT (Met, AIC, Rijks extended fields)
// =============================================================================

/**
 * Extended artwork data from the Met API (beyond what MuseumArtwork carries).
 */
export interface MetExtendedFields {
  objectID: number;
  dimensions?: string;
  creditLine?: string;
  culture?: string;
  period?: string;
  objectURL?: string;
  accessionNumber?: string;
}

/**
 * Enrich a fact sheet with Met-specific extended fields.
 */
export function enrichWithMetData(
  artworkId: string,
  fields: MetExtendedFields,
): void {
  const fact = lookupFact("met", artworkId);
  if (!fact) return;

  if (fields.dimensions) fact.dimensions = fields.dimensions;
  if (fields.creditLine) fact.creditLine = fields.creditLine;
  if (fields.culture) fact.culture = fields.culture;
  if (fields.period) fact.period = fields.period;
  if (fields.objectURL) fact.sourceUrl = fields.objectURL;
}

/**
 * Extended artwork data from the AIC API.
 */
export interface AICExtendedFields {
  id: number;
  dimensions?: string;
  credit_line?: string;
  place_of_origin?: string;
  date_display?: string;
}

/**
 * Enrich a fact sheet with AIC-specific extended fields.
 */
export function enrichWithAICData(
  artworkId: string,
  fields: AICExtendedFields,
): void {
  const fact = lookupFact("aic", artworkId);
  if (!fact) return;

  if (fields.dimensions) fact.dimensions = fields.dimensions;
  if (fields.credit_line) fact.creditLine = fields.credit_line;
  if (fields.place_of_origin) fact.culture = fields.place_of_origin;
}

/**
 * Extended artwork data from the Rijksmuseum API.
 */
export interface RijksExtendedFields {
  objectNumber: string;
  subTitle?: string;
  physicalMedium?: string;
  dimensions?: Array<{ type: string; value: string; unit: string }>;
  acquisition?: { creditLine?: string };
}

/**
 * Enrich a fact sheet with Rijks-specific extended fields.
 */
export function enrichWithRijksData(
  artworkId: string,
  fields: RijksExtendedFields,
): void {
  const fact = lookupFact("rijks", artworkId);
  if (!fact) return;

  if (fields.dimensions && fields.dimensions.length > 0) {
    fact.dimensions = fields.dimensions
      .map((d) => `${d.value} ${d.unit} (${d.type})`)
      .join(", ");
  }
  if (fields.acquisition?.creditLine) {
    fact.creditLine = fields.acquisition.creditLine;
  }
}

// =============================================================================
// FACT CHECKING HELPERS
// =============================================================================

/**
 * Check if a specific factual claim is supported by the registry.
 * Returns the matching fact sheet field and value, or undefined if ungrounded.
 */
export function verifyClaimAgainstFacts(
  museumId: string,
  artworkTitle: string,
  claim: string,
): { field: string; registryValue: string; match: "exact" | "partial" } | undefined {
  const fact = lookupFactByTitle(museumId, artworkTitle);
  if (!fact) return undefined;

  const normalizedClaim = claim.toLowerCase().trim();

  const checkableFields: Array<{ field: string; value: string | undefined }> = [
    { field: "title", value: fact.title },
    { field: "artist", value: fact.artist },
    { field: "date", value: fact.date },
    { field: "medium", value: fact.medium },
    { field: "dimensions", value: fact.dimensions },
    { field: "galleryLocation", value: fact.galleryLocation },
    { field: "creditLine", value: fact.creditLine },
    { field: "culture", value: fact.culture },
    { field: "period", value: fact.period },
    { field: "curatorialDescription", value: fact.curatorialDescription },
  ];

  for (const { field, value } of checkableFields) {
    if (!value) continue;
    const normalizedValue = value.toLowerCase().trim();

    if (normalizedClaim.includes(normalizedValue) || normalizedValue.includes(normalizedClaim)) {
      return { field, registryValue: value, match: "exact" };
    }

    // Partial: check if significant tokens overlap
    const claimTokens = new Set(normalizedClaim.split(/\s+/).filter((t) => t.length > 3));
    const valueTokens = normalizedValue.split(/\s+/).filter((t) => t.length > 3);
    const overlapCount = valueTokens.filter((t) => claimTokens.has(t)).length;

    if (valueTokens.length > 0 && overlapCount / valueTokens.length >= 0.5) {
      return { field, registryValue: value, match: "partial" };
    }
  }

  return undefined;
}

/**
 * Check whether an artwork has sufficient structured data for factual narration.
 * If false, the scriptwriter should use only visual observation prompts.
 */
export function hasStructuredData(
  museumId: string,
  artworkId: string,
): boolean {
  const fact = lookupFact(museumId, artworkId);
  if (!fact) return false;

  let fieldCount = 0;
  if (fact.artist) fieldCount++;
  if (fact.date) fieldCount++;
  if (fact.medium) fieldCount++;
  if (fact.curatorialDescription) fieldCount++;

  return fieldCount >= 2;
}

/**
 * Check whether an artwork has a curatorial description.
 */
export function hasCuratorialDescription(
  museumId: string,
  artworkId: string,
): boolean {
  const fact = lookupFact(museumId, artworkId);
  return !!fact?.curatorialDescription;
}

/**
 * Compute a data richness score (0-1) for an artwork.
 * Used to set factConfidence on VisitPlanStop.
 */
export function computeDataRichness(
  museumId: string,
  artworkId: string,
): number {
  const fact = lookupFact(museumId, artworkId);
  if (!fact) return 0;

  let score = 0;
  const weights: Array<{ field: keyof ArtworkFactSheet; weight: number }> = [
    { field: "title", weight: 0.05 },
    { field: "artist", weight: 0.15 },
    { field: "date", weight: 0.1 },
    { field: "medium", weight: 0.1 },
    { field: "dimensions", weight: 0.05 },
    { field: "galleryLocation", weight: 0.05 },
    { field: "curatorialDescription", weight: 0.3 },
    { field: "culture", weight: 0.1 },
    { field: "period", weight: 0.1 },
  ];

  for (const { field, weight } of weights) {
    if (fact[field]) score += weight;
  }

  // Provenance bonus
  if (fact.provenance === "museum-verified") score = Math.min(1, score + 0.05);

  // Freshness penalty
  const freshness = evaluateFreshness(fact);
  if (freshness.tier === "stale") score *= 0.8;
  else if (freshness.tier === "recent") score *= 0.95;

  return Math.round(score * 100) / 100;
}
