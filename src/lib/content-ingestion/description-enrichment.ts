/**
 * =============================================================================
 * DESCRIPTION ENRICHMENT
 * =============================================================================
 * When a DB object lacks a proper description, try to synthesize one from
 * other available fields instead of discarding the object entirely.
 *
 * Enrichment cascade:
 *   1. description (already good — no enrichment needed)
 *   2. shortDescription
 *   3. significance
 *   4. visualDetails
 *   5. Generated from title + artist + medium + period (minimal)
 */

export type DescriptionQuality = "rich" | "adequate" | "minimal";

export interface EnrichmentResult {
  description: string;
  quality: DescriptionQuality;
  /** Which field(s) provided the text */
  strategy: string;
}

interface EnrichableObject {
  title: string;
  artist?: string | null;
  medium?: string | null;
  period?: string | null;
  date?: string | null;
  culture?: string | null;
  objectType?: string | null;
  description?: string | null;
  shortDescription?: string | null;
  significance?: string | null;
  visualDetails?: string | null;
}

const MIN_RICH = 80;
const MIN_ADEQUATE = 20;

function len(s: string | null | undefined): number {
  return s?.trim().length ?? 0;
}

export function enrichObjectDescription(obj: EnrichableObject): EnrichmentResult {
  // 1. Existing description is good enough
  if (len(obj.description) >= MIN_RICH) {
    return {
      description: obj.description!.trim(),
      quality: "rich",
      strategy: "description",
    };
  }

  // Collect usable fragments from all fields
  const fragments: string[] = [];
  const sources: string[] = [];

  if (len(obj.description) >= MIN_ADEQUATE) {
    fragments.push(obj.description!.trim());
    sources.push("description");
  }

  if (len(obj.shortDescription) >= 10) {
    fragments.push(obj.shortDescription!.trim());
    sources.push("shortDescription");
  }

  if (len(obj.significance) >= 10) {
    fragments.push(obj.significance!.trim());
    sources.push("significance");
  }

  if (len(obj.visualDetails) >= 10) {
    fragments.push(obj.visualDetails!.trim());
    sources.push("visualDetails");
  }

  // If we gathered enough fragments, combine them
  if (fragments.length > 0) {
    const combined = deduplicateFragments(fragments).join(" ");
    const quality: DescriptionQuality =
      combined.length >= MIN_RICH ? "rich" :
      combined.length >= MIN_ADEQUATE ? "adequate" : "minimal";
    return {
      description: combined,
      quality,
      strategy: sources.join("+"),
    };
  }

  // 5. Last resort: generate a minimal description from metadata
  const generated = generateMinimalDescription(obj);
  return {
    description: generated,
    quality: "minimal",
    strategy: "generated",
  };
}

function generateMinimalDescription(obj: EnrichableObject): string {
  const parts: string[] = [];

  const typeLabel = obj.objectType || "work";

  if (obj.artist) {
    parts.push(`A ${typeLabel} by ${obj.artist}`);
  } else {
    parts.push(`A ${typeLabel} titled "${obj.title}"`);
  }

  if (obj.date || obj.period) {
    parts.push(`from ${obj.date || obj.period}`);
  }

  if (obj.medium) {
    parts.push(`(${obj.medium})`);
  }

  if (obj.culture && !parts.some(p => p.includes(obj.culture!))) {
    parts.push(`representing ${obj.culture} artistic traditions`);
  }

  return parts.join(" ") + ".";
}

/**
 * Remove fragments that are substrings of other fragments
 * to avoid repetition when combining.
 */
function deduplicateFragments(fragments: string[]): string[] {
  if (fragments.length <= 1) return fragments;

  const sorted = [...fragments].sort((a, b) => b.length - a.length);
  const result: string[] = [sorted[0]];

  for (let i = 1; i < sorted.length; i++) {
    const candidate = sorted[i].toLowerCase();
    const alreadyCovered = result.some(
      (existing) => existing.toLowerCase().includes(candidate),
    );
    if (!alreadyCovered) {
      result.push(sorted[i]);
    }
  }

  return result;
}

// ─────────────────────────────────────────────────────────────────────────────
// Tour-level description quality metrics
// ─────────────────────────────────────────────────────────────────────────────

export interface DescriptionQualityMetrics {
  total: number;
  rich: number;
  adequate: number;
  minimal: number;
  /** 0–100 continuous score: 100 = all rich, 0 = all minimal */
  score: number;
  /** Breakdown per strategy used */
  strategies: Record<string, number>;
}

export function computeDescriptionQualityMetrics(
  results: EnrichmentResult[],
): DescriptionQualityMetrics {
  const metrics: DescriptionQualityMetrics = {
    total: results.length,
    rich: 0,
    adequate: 0,
    minimal: 0,
    score: 0,
    strategies: {},
  };

  if (results.length === 0) return metrics;

  for (const r of results) {
    metrics[r.quality]++;
    metrics.strategies[r.strategy] = (metrics.strategies[r.strategy] || 0) + 1;
  }

  // Weighted score: rich=100, adequate=60, minimal=20
  const raw =
    (metrics.rich * 100 + metrics.adequate * 60 + metrics.minimal * 20) /
    metrics.total;
  metrics.score = Math.round(raw);

  return metrics;
}
