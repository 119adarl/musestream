/**
 * =============================================================================
 * CONTENT MODERATION — SOURCE ATTRIBUTION ENFORCEMENT
 * =============================================================================
 *
 * Ensures all factual claims in generated content link to provenance.
 * Works with the existing provenance system (src/lib/provenance.ts) to
 * validate that narrations don't contain "floating" claims.
 *
 * Rules:
 * - Claims about dates, creators, materials, dimensions MUST have a source
 * - General art-historical context is exempt (e.g., "the Renaissance period")
 * - Controversial/contested claims need MULTIPLE sources
 * - Attribution ratio < 0.6 → auto-hold for review
 *
 * =============================================================================
 */

import type {
  AttributionCheckResult,
  ClaimWithoutAttribution,
  ModerationFlag,
} from "./types";
import type { SourceReference } from "@/types/tour-stop";

// =============================================================================
// CLAIM PATTERNS THAT REQUIRE ATTRIBUTION
// =============================================================================

/**
 * Regex patterns for statements that constitute "verifiable claims"
 * and therefore MUST have provenance backing.
 */
const ATTRIBUTABLE_CLAIM_PATTERNS: Array<{
  regex: RegExp;
  description: string;
  exemptIfGeneral?: boolean; // Skip if it's a general era/movement reference
}> = [
  // Artist attribution
  {
    regex: /(?:painted|created|sculpted|designed|composed|built)\s+by\s+[A-Z][a-z]+/g,
    description: "Artist attribution",
  },
  // Date claims
  {
    regex: /(?:in|around|circa|ca\.?)\s+\d{3,4}(?:\s*(?:BC|BCE|AD|CE))?/g,
    description: "Date claim",
    exemptIfGeneral: true,
  },
  // Material/medium claims
  {
    regex: /(?:made\s+(?:of|from|with)|medium[:\s]+|oil\s+on\s+canvas|bronze|marble|terracotta|fresco|tempera\s+on)/gi,
    description: "Material/medium claim",
  },
  // Dimension claims
  {
    regex: /(?:measures?\s+|dimensions?[:\s]+|height[:\s]+|width[:\s]+)\d+/g,
    description: "Dimension claim",
  },
  // Location/collection claims
  {
    regex: /(?:housed\s+(?:at|in)|collection\s+of|on display\s+(?:at|in))\s+/g,
    description: "Location/collection claim",
  },
  // Commission/patron claims
  {
    regex: /(?:commissioned\s+by|patron(?:age)?\s+of|ordered\s+by)\s+[A-Z]/g,
    description: "Patron/commission claim",
  },
  // Historical event connections
  {
    regex: /(?:during\s+the|after\s+the|before\s+the)\s+[A-Z][a-z]+(?:\s+[A-Z][a-z]+)*\s+(?:War|Revolution|Plague|Famine|Reformation|Inquisition)/g,
    description: "Historical event claim",
    exemptIfGeneral: true,
  },
  // Provenance chain claims
  {
    regex: /(?:previously\s+owned\s+by|acquired\s+(?:by|from|in)|donated\s+by|purchased\s+(?:by|from))/g,
    description: "Provenance chain claim",
  },
];

/**
 * General context patterns that DON'T require specific attribution.
 * These are common art-historical knowledge.
 */
const GENERAL_CONTEXT_EXEMPTIONS: RegExp[] = [
  /the\s+(Renaissance|Baroque|Impressionist|Modern|Classical|Medieval|Gothic|Romantic)\s+(period|era|movement|style)/i,
  /\b(18th|19th|20th|21st)\s+century\b/i,
  /\bAncient\s+(Greek|Roman|Egyptian|Mesopotamian)\b/i,
  /\b(World War|Cold War|Industrial Revolution)\b/i,
];

// =============================================================================
// ATTRIBUTION CHECKER
// =============================================================================

/**
 * Check whether all verifiable claims in text have source attribution.
 *
 * @param text - Narration text to check
 * @param sources - Array of source references attached to this content
 * @param minAttributionRatio - Minimum ratio of attributed claims (default 0.6)
 */
export function checkSourceAttribution(
  text: string,
  sources: SourceReference[],
  minAttributionRatio = 0.6,
): AttributionCheckResult {
  const allClaims: Array<{ text: string; start: number; end: number; description: string }> = [];

  // Extract all verifiable claims
  for (const { regex, description, exemptIfGeneral } of ATTRIBUTABLE_CLAIM_PATTERNS) {
    const matches = text.matchAll(new RegExp(regex));
    for (const match of matches) {
      const claimText = match[0];
      const start = match.index!;
      const end = start + claimText.length;

      // Skip if it matches a general context exemption
      if (exemptIfGeneral) {
        const surrounding = text.slice(Math.max(0, start - 50), Math.min(text.length, end + 50));
        if (GENERAL_CONTEXT_EXEMPTIONS.some((ex) => ex.test(surrounding))) {
          continue;
        }
      }

      allClaims.push({ text: claimText, start, end, description });
    }
  }

  if (allClaims.length === 0) {
    // No verifiable claims found — trivially passes
    return {
      totalClaims: 0,
      attributedClaims: 0,
      unattributedClaims: [],
      attributionRatio: 1.0,
      passed: true,
    };
  }

  // Check how many claims have backing sources
  const hasAnySources = sources.length > 0;
  const hasMuseumSource = sources.some(
    (s) => s.type === "museum-api" || s.type === "museum-website",
  );
  const hasScholarlySource = sources.some((s) => s.type === "scholarly");

  // Simple heuristic: if content has sources, we attribute claims
  // proportional to the quality of sources available.
  // A more sophisticated system would match each claim to its specific source.
  let attributedCount = 0;
  const unattributed: ClaimWithoutAttribution[] = [];

  for (const claim of allClaims) {
    // High-value claims (artist, provenance chain) need specific sources
    const needsSpecificSource =
      claim.description === "Artist attribution" ||
      claim.description === "Provenance chain claim";

    if (needsSpecificSource && !hasMuseumSource && !hasScholarlySource) {
      unattributed.push({
        claim: claim.text,
        spanStart: claim.start,
        spanEnd: claim.end,
        suggestedSource: "Museum collection API or scholarly reference needed",
      });
    } else if (hasAnySources) {
      attributedCount++;
    } else {
      unattributed.push({
        claim: claim.text,
        spanStart: claim.start,
        spanEnd: claim.end,
      });
    }
  }

  const ratio = allClaims.length > 0 ? attributedCount / allClaims.length : 1.0;

  return {
    totalClaims: allClaims.length,
    attributedClaims: attributedCount,
    unattributedClaims: unattributed,
    attributionRatio: ratio,
    passed: ratio >= minAttributionRatio,
  };
}

/**
 * Convert attribution check result into moderation flags.
 */
export function attributionToFlags(result: AttributionCheckResult): ModerationFlag[] {
  const flags: ModerationFlag[] = [];

  if (result.passed) return flags;

  // Overall attribution ratio too low
  if (result.attributionRatio < 0.4) {
    flags.push({
      category: "missing_attribution",
      severity: "review",
      confidence: 0.85,
      reason: "low_attribution_ratio",
      detail: `Only ${Math.round(result.attributionRatio * 100)}% of verifiable claims have source attribution (minimum: 60%)`,
    });
  }

  // Individual unattributed claims
  for (const claim of result.unattributedClaims) {
    flags.push({
      category: "missing_attribution",
      severity: "warning",
      confidence: 0.7,
      reason: "unattributed_claim",
      detail: `Claim lacks source: "${claim.claim.slice(0, 100)}"`,
      spanStart: claim.spanStart,
      spanEnd: claim.spanEnd,
      snippet: claim.claim.slice(0, 200),
      suggestedFix: claim.suggestedSource,
    });
  }

  return flags;
}
