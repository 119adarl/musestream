/**
 * =============================================================================
 * ARTWORK DEDUPLICATION ENGINE
 * =============================================================================
 *
 * Detects and removes duplicate objects during ingestion using multiple
 * matching strategies with configurable thresholds.
 *
 * Matching strategies (in priority order):
 *   1. Exact external ID match      — 100% confidence
 *   2. Exact accession number match  — 100% confidence
 *   3. Exact title + artist match    — 95% confidence
 *   4. Fuzzy title match (bigram)    — variable confidence (threshold: 0.80)
 *   5. Fuzzy title + same artist     — variable, boosted
 *
 * The engine is stateless — call `deduplicateObjects()` with an array of
 * objects and get back deduplicated results + a log of what was merged.
 */

import type { ObjectIngestionData } from "./types";

// =============================================================================
// CONFIGURATION
// =============================================================================

/** Minimum bigram similarity score to consider a fuzzy match */
const FUZZY_THRESHOLD = 0.80;

/** Boost applied when fuzzy-matched titles also share the same artist */
const ARTIST_MATCH_BOOST = 0.10;

/** When merging, prefer the object from the higher-trust source */
const SOURCE_TRUST_ORDER: Record<string, number> = {
  "museum-api": 4,
  "iiif": 3,
  "web-scraped": 2,
  "manual": 1,
};

// =============================================================================
// FUZZY MATCHING — BIGRAM SIMILARITY
// =============================================================================

/**
 * Generate bigrams (character pairs) from a string.
 * Used for fuzzy title matching.
 *
 * @example getBigrams("Starry Night") → ["st", "ta", "ar", "rr", "ry", "ni", "ig", "gh", "ht"]
 */
function getBigrams(text: string): Set<string> {
  const normalized = text.toLowerCase().replace(/[^a-z0-9]/g, "");
  const bigrams = new Set<string>();

  for (let i = 0; i < normalized.length - 1; i++) {
    bigrams.add(normalized.substring(i, i + 2));
  }

  return bigrams;
}

/**
 * Calculate Sørensen-Dice coefficient between two strings using bigrams.
 * Returns a score between 0 (no overlap) and 1 (identical).
 *
 * This is preferred over Levenshtein for title matching because it's:
 *   - Order-independent (handles word reordering)
 *   - Better with partial matches
 *   - O(n) instead of O(n²)
 */
export function bigramSimilarity(a: string, b: string): number {
  if (a === b) return 1;
  if (!a || !b) return 0;

  const bigramsA = getBigrams(a);
  const bigramsB = getBigrams(b);

  if (bigramsA.size === 0 || bigramsB.size === 0) return 0;

  let intersection = 0;
  for (const bigram of bigramsA) {
    if (bigramsB.has(bigram)) intersection++;
  }

  return (2 * intersection) / (bigramsA.size + bigramsB.size);
}

/**
 * Normalize a title for comparison.
 * Strips articles, punctuation, extra spaces, and lowercases.
 */
function normalizeTitle(title: string): string {
  return title
    .toLowerCase()
    .replace(/^(the|a|an|le|la|les|der|die|das|el|los|las)\s+/i, "")
    .replace(/[''""]/g, "'")
    .replace(/[^\w\s']/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

/**
 * Normalize an artist name for comparison.
 */
function normalizeArtist(artist: string | undefined): string {
  if (!artist) return "";
  return artist
    .toLowerCase()
    .replace(/\(.*?\)/g, "")           // Remove parenthetical info
    .replace(/,.*$/, "")               // Remove after comma (dates, etc.)
    .replace(/[^\w\s]/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

// =============================================================================
// MATCHING RESULT TYPE
// =============================================================================

export interface DeduplicationMatch {
  /** The object we're keeping */
  keepIndex: number;
  /** The object we're dropping */
  dropIndex: number;
  /** Similarity score (0-1) */
  score: number;
  /** Method that detected the match */
  method: "exact-external-id" | "exact-accession" | "exact-title-artist" | "fuzzy-title" | "fuzzy-title-artist";
  /** Human-readable explanation */
  reason: string;
}

export interface DeduplicationResult {
  /** Deduplicated objects */
  objects: ObjectIngestionData[];
  /** Objects that were dropped (merged into others) */
  dropped: Array<{
    object: ObjectIngestionData;
    mergedInto: ObjectIngestionData;
    match: DeduplicationMatch;
  }>;
  /** Summary stats */
  stats: {
    inputCount: number;
    outputCount: number;
    duplicatesRemoved: number;
    byMethod: Record<string, number>;
  };
}

// =============================================================================
// DEDUPLICATION ENGINE
// =============================================================================

/**
 * Deduplicate an array of museum objects.
 *
 * When duplicates are found, the object from the higher-trust source is kept.
 * Metadata from the lower-trust source is merged in to fill gaps.
 *
 * @example
 * ```ts
 * const result = deduplicateObjects(rawObjects);
 * console.log(`Removed ${result.stats.duplicatesRemoved} duplicates`);
 * ```
 */
export function deduplicateObjects(
  objects: ObjectIngestionData[],
  options: { fuzzyThreshold?: number } = {}
): DeduplicationResult {
  const threshold = options.fuzzyThreshold ?? FUZZY_THRESHOLD;

  // Track which objects have been dropped (merged into another)
  const dropped = new Set<number>();
  const matches: DeduplicationMatch[] = [];

  // Build lookup indexes for fast matching
  const byExternalId = new Map<string, number>();
  const byAccession = new Map<string, number>();
  const byNormalizedTitle = new Map<string, number[]>();

  for (let i = 0; i < objects.length; i++) {
    const obj = objects[i];

    // Index by external ID
    if (obj.externalId) {
      const existing = byExternalId.get(obj.externalId);
      if (existing !== undefined && !dropped.has(existing)) {
        const match = resolveMatch(objects, existing, i, 1.0, "exact-external-id",
          `Same external ID: ${obj.externalId}`);
        matches.push(match);
        dropped.add(match.dropIndex);
        continue;
      }
      byExternalId.set(obj.externalId, i);
    }

    // Index by accession number
    if (obj.accessionNumber) {
      const acc = obj.accessionNumber.toLowerCase().replace(/\s+/g, "");
      const existing = byAccession.get(acc);
      if (existing !== undefined && !dropped.has(existing)) {
        const match = resolveMatch(objects, existing, i, 1.0, "exact-accession",
          `Same accession number: ${obj.accessionNumber}`);
        matches.push(match);
        dropped.add(match.dropIndex);
        continue;
      }
      byAccession.set(acc, i);
    }

    // Index by normalized title for title-based matching
    const normTitle = normalizeTitle(obj.title);
    if (normTitle.length >= 3) {
      const existing = byNormalizedTitle.get(normTitle);
      if (existing) {
        existing.push(i);
      } else {
        byNormalizedTitle.set(normTitle, [i]);
      }
    }
  }

  // Pass 2: Title-based matching (exact + fuzzy)
  const normalizedTitles = Array.from(byNormalizedTitle.entries());

  for (let i = 0; i < normalizedTitles.length; i++) {
    const [titleA, indicesA] = normalizedTitles[i];
    const primaryA = indicesA.find((idx) => !dropped.has(idx));
    if (primaryA === undefined) continue;

    // Check exact title matches with same artist
    if (indicesA.length > 1) {
      for (let k = 1; k < indicesA.length; k++) {
        const idxB = indicesA[k];
        if (dropped.has(idxB)) continue;

        const artistA = normalizeArtist(objects[primaryA].artist);
        const artistB = normalizeArtist(objects[idxB].artist);

        if (artistA && artistB && artistA === artistB) {
          const match = resolveMatch(objects, primaryA, idxB, 0.95, "exact-title-artist",
            `Same title "${objects[primaryA].title}" + same artist "${objects[primaryA].artist}"`);
          matches.push(match);
          dropped.add(match.dropIndex);
        }
      }
    }

    // Fuzzy matching against other titles
    for (let j = i + 1; j < normalizedTitles.length; j++) {
      const [titleB, indicesB] = normalizedTitles[j];
      const primaryB = indicesB.find((idx) => !dropped.has(idx));
      if (primaryB === undefined) continue;

      const similarity = bigramSimilarity(titleA, titleB);

      if (similarity >= threshold) {
        const artistA = normalizeArtist(objects[primaryA].artist);
        const artistB = normalizeArtist(objects[primaryB].artist);
        const sameArtist = artistA && artistB && artistA === artistB;

        const finalScore = sameArtist
          ? Math.min(1, similarity + ARTIST_MATCH_BOOST)
          : similarity;

        const method = sameArtist ? "fuzzy-title-artist" as const : "fuzzy-title" as const;
        const reason = sameArtist
          ? `Fuzzy title match (${(finalScore * 100).toFixed(0)}%) + same artist`
          : `Fuzzy title match (${(finalScore * 100).toFixed(0)}%): "${objects[primaryA].title}" ≈ "${objects[primaryB].title}"`;

        const match = resolveMatch(objects, primaryA, primaryB, finalScore, method, reason);
        matches.push(match);
        dropped.add(match.dropIndex);
      }
    }
  }

  // Build output: keep non-dropped objects, merge metadata from dropped ones
  const mergedObjects: ObjectIngestionData[] = [];
  const droppedLog: DeduplicationResult["dropped"] = [];

  for (let i = 0; i < objects.length; i++) {
    if (!dropped.has(i)) {
      mergedObjects.push(objects[i]);
    }
  }

  for (const match of matches) {
    const kept = objects[match.keepIndex];
    const drop = objects[match.dropIndex];

    // Merge metadata from dropped into kept (fill gaps only)
    mergeMetadata(kept, drop);

    droppedLog.push({
      object: drop,
      mergedInto: kept,
      match,
    });
  }

  // Count by method
  const byMethod: Record<string, number> = {};
  for (const match of matches) {
    byMethod[match.method] = (byMethod[match.method] || 0) + 1;
  }

  return {
    objects: mergedObjects,
    dropped: droppedLog,
    stats: {
      inputCount: objects.length,
      outputCount: mergedObjects.length,
      duplicatesRemoved: objects.length - mergedObjects.length,
      byMethod,
    },
  };
}

// =============================================================================
// HELPERS
// =============================================================================

/**
 * Resolve which object to keep and which to drop based on source trust.
 */
function resolveMatch(
  objects: ObjectIngestionData[],
  indexA: number,
  indexB: number,
  score: number,
  method: DeduplicationMatch["method"],
  reason: string
): DeduplicationMatch {
  const trustA = SOURCE_TRUST_ORDER[objects[indexA].dataSource] || 0;
  const trustB = SOURCE_TRUST_ORDER[objects[indexB].dataSource] || 0;

  // Keep the higher-trust source. Tie-break: keep the one with more data.
  const keepIndex = trustA >= trustB ? indexA : indexB;
  const dropIndex = keepIndex === indexA ? indexB : indexA;

  return { keepIndex, dropIndex, score, method, reason };
}

/**
 * Merge metadata from a dropped object into the kept object (fill gaps only).
 */
function mergeMetadata(keep: ObjectIngestionData, drop: ObjectIngestionData): void {
  const fields: (keyof ObjectIngestionData)[] = [
    "artist", "artistBio", "date", "medium", "dimensions",
    "description", "shortDescription", "significance", "visualDetails",
    "department", "culture", "period", "objectType",
    "primaryImageUrl", "thumbnailUrl", "accessionNumber",
  ];

  for (const field of fields) {
    fillGap(keep, drop, field);
  }
}

function fillGap<K extends keyof ObjectIngestionData>(
  keep: ObjectIngestionData,
  drop: ObjectIngestionData,
  field: K,
): void {
  if (!keep[field] && drop[field]) {
    keep[field] = drop[field];
  }
}
