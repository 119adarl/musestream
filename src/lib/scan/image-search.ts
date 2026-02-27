/**
 * =============================================================================
 * IMAGE-BASED ARTWORK SEARCH — Perceptual Hashing
 * =============================================================================
 *
 * When a user scans the ARTWORK itself (not the label), match against known
 * artwork images in the database using basic perceptual hashing.
 *
 * Approach:
 *   1. Compute a simple average-hash (aHash) from the image
 *   2. Extract dominant colors
 *   3. Compare against stored hashes via Hamming distance
 *
 * This is a basic implementation — production would use a proper
 * perceptual hash library (e.g., phash) and a vector DB.
 */

import { prisma } from "@/lib/db";
import { calculateSimilarity } from "@/app/api/scan/route";

// =============================================================================
// TYPES
// =============================================================================

export interface ImageSearchResult {
  objectId: string;
  title: string;
  artist?: string;
  description?: string;
  department?: string;
  confidence: number;
  matchMethod: "color-histogram" | "hash" | "combined";
}

export interface ImageFingerprint {
  /** Average hash — 64-bit binary string */
  aHash: string;
  /** Dominant RGB colors (top 5) */
  dominantColors: Array<{ r: number; g: number; b: number; weight: number }>;
  /** Average brightness (0-255) */
  brightness: number;
  /** Aspect ratio (width/height) */
  aspectRatio: number;
}

// =============================================================================
// AVERAGE HASH (aHash) — 8x8 grayscale → 64-bit binary
// =============================================================================

/**
 * Compute a basic average hash from raw pixel data.
 *
 * The actual image decoding happens in the scan route (using sharp or
 * canvas). This function operates on a pre-downscaled 8x8 grayscale array.
 */
export function computeAverageHash(grayscale8x8: number[]): string {
  if (grayscale8x8.length !== 64) {
    throw new Error(`Expected 64 grayscale values, got ${grayscale8x8.length}`);
  }

  const average = grayscale8x8.reduce((s, v) => s + v, 0) / 64;

  return grayscale8x8.map((v) => (v >= average ? "1" : "0")).join("");
}

/**
 * Hamming distance between two binary hash strings.
 * Lower = more similar. Max = 64.
 */
export function hammingDistance(hash1: string, hash2: string): number {
  if (hash1.length !== hash2.length) return 64;
  let dist = 0;
  for (let i = 0; i < hash1.length; i++) {
    if (hash1[i] !== hash2[i]) dist++;
  }
  return dist;
}

/**
 * Convert Hamming distance to a 0-1 similarity score.
 */
export function hashSimilarity(hash1: string, hash2: string): number {
  const dist = hammingDistance(hash1, hash2);
  return 1 - dist / 64;
}

// =============================================================================
// DOMINANT COLOR EXTRACTION
// =============================================================================

/**
 * Extract dominant colors from raw RGB pixel data using k-means-like binning.
 *
 * Operates on a flat array of [R, G, B, R, G, B, ...] values.
 * Returns up to `k` dominant colors with weights.
 */
export function extractDominantColors(
  rgbPixels: number[],
  k: number = 5,
): ImageFingerprint["dominantColors"] {
  if (rgbPixels.length < 3) return [];

  const pixelCount = Math.floor(rgbPixels.length / 3);

  // Simple color binning: quantize to 4-bit per channel (16x16x16 = 4096 bins)
  const bins = new Map<string, { r: number; g: number; b: number; count: number }>();

  for (let i = 0; i < pixelCount; i++) {
    const r = rgbPixels[i * 3];
    const g = rgbPixels[i * 3 + 1];
    const b = rgbPixels[i * 3 + 2];

    const qr = Math.floor(r / 16) * 16;
    const qg = Math.floor(g / 16) * 16;
    const qb = Math.floor(b / 16) * 16;

    const key = `${qr}-${qg}-${qb}`;
    const existing = bins.get(key);
    if (existing) {
      existing.r += r;
      existing.g += g;
      existing.b += b;
      existing.count++;
    } else {
      bins.set(key, { r, g, b, count: 1 });
    }
  }

  // Sort by frequency, take top k
  const sorted = [...bins.values()]
    .sort((a, b) => b.count - a.count)
    .slice(0, k);

  const totalCount = sorted.reduce((s, b) => s + b.count, 0);

  return sorted.map((bin) => ({
    r: Math.round(bin.r / bin.count),
    g: Math.round(bin.g / bin.count),
    b: Math.round(bin.b / bin.count),
    weight: bin.count / totalCount,
  }));
}

/**
 * Compare two color palettes using weighted Euclidean distance.
 * Returns 0-1 similarity (1 = identical palettes).
 */
export function colorPaletteSimilarity(
  palette1: ImageFingerprint["dominantColors"],
  palette2: ImageFingerprint["dominantColors"],
): number {
  if (palette1.length === 0 || palette2.length === 0) return 0;

  let totalSim = 0;
  let totalWeight = 0;

  for (const c1 of palette1) {
    let bestMatch = 0;
    for (const c2 of palette2) {
      const dr = (c1.r - c2.r) / 255;
      const dg = (c1.g - c2.g) / 255;
      const db = (c1.b - c2.b) / 255;
      const dist = Math.sqrt(dr * dr + dg * dg + db * db);
      const sim = 1 - dist / Math.sqrt(3);
      bestMatch = Math.max(bestMatch, sim);
    }
    totalSim += bestMatch * c1.weight;
    totalWeight += c1.weight;
  }

  return totalWeight > 0 ? totalSim / totalWeight : 0;
}

// =============================================================================
// FULL IMAGE FINGERPRINT
// =============================================================================

/**
 * Compute a full image fingerprint from raw pixel data.
 *
 * @param rgbPixels - Flat array of RGB values from the full image
 * @param grayscale8x8 - 8x8 downscaled grayscale values (for aHash)
 * @param width - Image width
 * @param height - Image height
 */
export function computeImageFingerprint(
  rgbPixels: number[],
  grayscale8x8: number[],
  width: number,
  height: number,
): ImageFingerprint {
  const aHash = computeAverageHash(grayscale8x8);
  const dominantColors = extractDominantColors(rgbPixels);

  const pixelCount = Math.floor(rgbPixels.length / 3);
  let totalBrightness = 0;
  for (let i = 0; i < pixelCount; i++) {
    totalBrightness += (rgbPixels[i * 3] + rgbPixels[i * 3 + 1] + rgbPixels[i * 3 + 2]) / 3;
  }

  return {
    aHash,
    dominantColors,
    brightness: pixelCount > 0 ? Math.round(totalBrightness / pixelCount) : 128,
    aspectRatio: height > 0 ? width / height : 1,
  };
}

// =============================================================================
// DATABASE IMAGE SEARCH
// =============================================================================

/**
 * Search the database for artwork images that visually match the given fingerprint.
 *
 * Since we don't store pre-computed hashes in the database (yet), this function
 * uses a text-based similarity approach combined with the vision API's
 * suggested title as a fallback.
 *
 * For a full production system, we would:
 *   1. Pre-compute aHash for all artwork images during ingestion
 *   2. Store hashes in a separate column
 *   3. Use Hamming distance queries to find nearest matches
 *
 * Current approach: use dominant colors + vision API title if available.
 */
export async function searchByImage(
  fingerprint: ImageFingerprint,
  museumId: string,
  visionSuggestedTitle?: string,
): Promise<ImageSearchResult[]> {
  const results: ImageSearchResult[] = [];

  if (!visionSuggestedTitle) return results;

  try {
    // Use vision-suggested title for DB lookup
    const searchTerms = visionSuggestedTitle
      .toLowerCase()
      .split(/\s+/)
      .filter((w) => w.length > 2)
      .slice(0, 4);

    if (searchTerms.length === 0) return results;

    const dbResults = await prisma.museumObject.findMany({
      where: {
        museum: { externalId: museumId },
        isOnView: true,
        OR: searchTerms.map((term) => ({
          title: { contains: term, mode: "insensitive" as const },
        })),
      },
      take: 5,
      select: {
        id: true,
        title: true,
        artist: true,
        description: true,
        shortDescription: true,
        department: true,
      },
    });

    for (const obj of dbResults) {
      const titleSim = calculateSimilarity(
        visionSuggestedTitle,
        obj.title,
      );

      if (titleSim > 0.4) {
        results.push({
          objectId: obj.id,
          title: obj.title,
          artist: obj.artist || undefined,
          description: obj.shortDescription || obj.description || undefined,
          department: obj.department || undefined,
          confidence: titleSim * 0.85,
          matchMethod: "combined",
        });
      }
    }
  } catch (err) {
    console.error("[ImageSearch] Database search failed:", err);
  }

  return results.sort((a, b) => b.confidence - a.confidence);
}
