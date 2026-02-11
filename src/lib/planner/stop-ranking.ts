/**
 * =============================================================================
 * STOP RANKING — Multi-dimensional grounded exhibit scoring
 * =============================================================================
 *
 * Agent P1: Data-to-Stops Optimizer
 *
 * Replaces the naive "theme-fit top-N" selection with a composite scorer
 * that evaluates every candidate exhibit on four GROUNDED axes:
 *
 *   1. UNIQUENESS         — how distinct is this from already-selected stops?
 *   2. CULTURAL SIGNIFICANCE — how rich is the grounded significance data?
 *   3. MATERIAL VARIETY   — does this add medium/period/culture diversity?
 *   4. NARRATIVE POTENTIAL — how much story, conflict, human connection exists?
 *
 * Hard rule: any exhibit without grounded metadata (title + at least one of
 * description, significance, period, culture, medium) is REJECTED outright.
 *
 * The optimizer runs iteratively — each cycle tightens thresholds and
 * reweights axes based on the previous cycle's "meaning-free" stop count.
 * =============================================================================
 */

import type { ExhibitData, TourTheme } from "./planner-types";

// =============================================================================
// TYPES
// =============================================================================

export interface ExhibitScore {
  /** Overall composite score 0–1 */
  composite: number;
  /** Sub-scores for diagnostics */
  uniqueness: number;
  culturalSignificance: number;
  materialVariety: number;
  narrativePotential: number;
  /** Theme fit (legacy dimension, still used) */
  themeFit: number;
  /** Whether this exhibit passes the grounded-metadata gate */
  isGrounded: boolean;
  /** Reasons the exhibit might be flagged as low-value */
  flags: string[];
}

export interface RankingConfig {
  /** Weight for theme fit [0–1] */
  wThemeFit: number;
  /** Weight for uniqueness [0–1] */
  wUniqueness: number;
  /** Weight for cultural significance [0–1] */
  wCulturalSignificance: number;
  /** Weight for material variety [0–1] */
  wMaterialVariety: number;
  /** Weight for narrative potential [0–1] */
  wNarrativePotential: number;
  /** Minimum composite score to be considered (0–1) */
  minCompositeScore: number;
  /** Minimum grounded metadata fields required (1–6) */
  minGroundedFields: number;
  /** Maximum allowed stops from same medium */
  maxSameMedium: number;
  /** Maximum allowed stops from same period */
  maxSamePeriod: number;
  /** Maximum allowed stops from same culture */
  maxSameCulture: number;
  /** Penalty for each duplicate medium/period/culture in the selected set */
  diversityPenalty: number;
  /** Cycle number (1–30) for progressive tuning */
  cycle: number;
}

export interface SelectionResult {
  /** Selected exhibits in order */
  selected: ExhibitData[];
  /** All scored exhibits (including rejected) */
  allScored: { exhibit: ExhibitData; score: ExhibitScore }[];
  /** Rejected exhibits and reasons */
  rejected: { exhibit: ExhibitData; reason: string }[];
  /** How many stops were flagged as "meaning-free" */
  meaningFreeCount: number;
  /** Config used for this selection */
  config: RankingConfig;
}

// =============================================================================
// DEFAULT CONFIG — Cycle 1 baseline
// =============================================================================

export const DEFAULT_RANKING_CONFIG: RankingConfig = {
  wThemeFit: 0.25,
  wUniqueness: 0.15,
  wCulturalSignificance: 0.25,
  wMaterialVariety: 0.15,
  wNarrativePotential: 0.20,
  minCompositeScore: 0.10,
  minGroundedFields: 2,
  maxSameMedium: 3,
  maxSamePeriod: 4,
  maxSameCulture: 4,
  diversityPenalty: 0.08,
  cycle: 1,
};

// =============================================================================
// GROUNDED METADATA GATE
// =============================================================================

/**
 * Count how many grounded metadata fields an exhibit has.
 * A field is "grounded" if it exists AND has substantive content (>3 chars).
 */
export function countGroundedFields(exhibit: ExhibitData): number {
  let count = 0;
  if (exhibit.title && exhibit.title.length > 3) count++;
  if (exhibit.description && exhibit.description.length > 10) count++;
  if (exhibit.significance && exhibit.significance.length > 10) count++;
  if (exhibit.period && exhibit.period.length > 2) count++;
  if (exhibit.culture && exhibit.culture.length > 2) count++;
  if (exhibit.medium && exhibit.medium.length > 2) count++;
  if (exhibit.artist && exhibit.artist.length > 2) count++;
  if (exhibit.date && exhibit.date.length > 2) count++;
  if (exhibit.department && exhibit.department.length > 2) count++;
  if (exhibit.visualDetails && exhibit.visualDetails.length > 10) count++;
  return count;
}

/**
 * Hard gate: does this exhibit have enough grounded metadata to be
 * a meaningful tour stop?
 */
export function isGroundedExhibit(
  exhibit: ExhibitData,
  minFields: number,
): boolean {
  // Hard requirement: must have a real title
  if (!exhibit.title || exhibit.title.length < 4) return false;
  // Must have at least one substantive text field
  const hasSubstantiveText =
    (exhibit.description && exhibit.description.length > 20) ||
    (exhibit.significance && exhibit.significance.length > 20);
  if (!hasSubstantiveText) return false;
  return countGroundedFields(exhibit) >= minFields;
}

// =============================================================================
// MEANING-FREE STOP DETECTOR
// =============================================================================

/**
 * Detect whether a stop is "meaning-free" — i.e., it would produce
 * shallow, generic narration because it lacks grounded data to draw from.
 *
 * A stop is meaning-free if:
 *   1. No description AND no significance (nothing to say)
 *   2. No period AND no culture AND no date (no context anchor)
 *   3. No artist AND no medium (no craft story)
 *   4. Confidence is below threshold
 */
export function isMeaningFreeStop(exhibit: ExhibitData): {
  isMeaningFree: boolean;
  reasons: string[];
} {
  const reasons: string[] = [];

  // Check 1: No substantive text content
  const hasDescription = !!(exhibit.description && exhibit.description.length > 20);
  const hasSignificance = !!(exhibit.significance && exhibit.significance.length > 20);
  if (!hasDescription && !hasSignificance) {
    reasons.push("no-description-or-significance");
  }

  // Check 2: No temporal/cultural anchoring
  const hasPeriod = !!(exhibit.period && exhibit.period.length > 2);
  const hasCulture = !!(exhibit.culture && exhibit.culture.length > 2);
  const hasDate = !!(exhibit.date && exhibit.date.length > 2);
  if (!hasPeriod && !hasCulture && !hasDate) {
    reasons.push("no-temporal-or-cultural-anchor");
  }

  // Check 3: No craft/maker story
  const hasArtist = !!(exhibit.artist && exhibit.artist.length > 2);
  const hasMedium = !!(exhibit.medium && exhibit.medium.length > 2);
  if (!hasArtist && !hasMedium) {
    reasons.push("no-maker-or-craft-data");
  }

  // Check 4: Low confidence
  if (exhibit.confidence < 0.3) {
    reasons.push("very-low-confidence");
  }

  // Meaning-free if 2+ checks fail
  return {
    isMeaningFree: reasons.length >= 2,
    reasons,
  };
}

// =============================================================================
// SCORING FUNCTIONS — Each returns 0–1
// =============================================================================

/**
 * Score theme fit (carried forward from the original scoreThemeFit).
 */
export function scoreThemeFitNormalized(
  exhibit: ExhibitData,
  theme: TourTheme,
): number {
  const text = [
    exhibit.title,
    exhibit.description,
    exhibit.significance,
    exhibit.culture,
    exhibit.period,
    exhibit.department,
  ]
    .filter(Boolean)
    .join(" ")
    .toLowerCase();

  let hits = 0;
  for (const keyword of theme.keywords) {
    if (text.includes(keyword.toLowerCase())) {
      hits++;
    }
  }
  return Math.min(hits / Math.max(theme.keywords.length * 0.3, 1), 1);
}

/**
 * Score cultural significance based on grounded metadata richness.
 *
 * Factors:
 *   - Length of description + significance (more = richer)
 *   - Presence of period/culture/date
 *   - Data provenance confidence
 *   - Explicit significance text (weighted higher)
 */
export function scoreCulturalSignificance(exhibit: ExhibitData): number {
  let score = 0;

  // Description richness (up to 0.3)
  const descLen = (exhibit.description || "").length;
  score += Math.min(descLen / 400, 0.3);

  // Significance richness (up to 0.3) — weighted higher
  const sigLen = (exhibit.significance || "").length;
  score += Math.min(sigLen / 300, 0.3);

  // Period/culture/date anchoring (up to 0.2)
  if (exhibit.period) score += 0.07;
  if (exhibit.culture) score += 0.07;
  if (exhibit.date) score += 0.06;

  // Confidence boost (up to 0.2)
  score += Math.min(exhibit.confidence * 0.2, 0.2);

  return Math.min(score, 1);
}

/**
 * Score narrative potential — how much story, conflict, and
 * human connection this exhibit can generate.
 *
 * Based ONLY on grounded metadata (not invented):
 *   - Presence of artist bio / named creator
 *   - Conflict/tension keywords in description/significance
 *   - Visual details (enable sensory narration)
 *   - Story-rich keywords
 */
export function scoreNarrativePotential(exhibit: ExhibitData): number {
  let score = 0;

  // Artist / creator presence (0.15)
  if (exhibit.artist && exhibit.artist !== "Unknown") score += 0.10;
  if (exhibit.artistBio && exhibit.artistBio.length > 20) score += 0.05;

  // Visual details (enables vivid narration) (0.15)
  if (exhibit.visualDetails && exhibit.visualDetails.length > 20) score += 0.15;

  // Conflict / tension keywords (0.30)
  const text = `${exhibit.description || ""} ${exhibit.significance || ""}`.toLowerCase();
  const conflictKeywords = [
    "controversy", "debate", "struggle", "revolution", "break",
    "sacrifice", "mystery", "masterpiece", "famous", "iconic",
    "power", "death", "transform", "radical", "provocative",
    "stolen", "destroyed", "war", "rebellion", "exile",
    "forbidden", "secret", "lost", "rediscovered", "censored",
  ];
  const conflictHits = conflictKeywords.filter(k => text.includes(k)).length;
  score += Math.min(conflictHits * 0.06, 0.30);

  // Story-rich keywords (human connection) (0.20)
  const storyKeywords = [
    "born", "died", "created", "commissioned", "patron",
    "wife", "husband", "child", "family", "love", "grief",
    "poverty", "wealthy", "traveled", "discovered", "invented",
    "refused", "demanded", "survived", "escaped", "returned",
  ];
  const storyHits = storyKeywords.filter(k => text.includes(k)).length;
  score += Math.min(storyHits * 0.05, 0.20);

  // Description length bonus (more to work with) (0.10)
  const totalText = (exhibit.description || "").length + (exhibit.significance || "").length;
  score += Math.min(totalText / 800, 0.10);

  // Medium presence (0.05) — enables craft discussion
  if (exhibit.medium) score += 0.05;

  return Math.min(score, 1);
}

/**
 * Score uniqueness relative to already-selected exhibits.
 * Higher = more different from what's already selected.
 *
 * Dimensions checked:
 *   - Medium overlap
 *   - Period overlap
 *   - Culture overlap
 *   - Department overlap
 *   - Artist overlap (same artist = strong penalty)
 */
export function scoreUniqueness(
  exhibit: ExhibitData,
  alreadySelected: ExhibitData[],
): number {
  if (alreadySelected.length === 0) return 1.0; // First exhibit is maximally unique

  let overlapCount = 0;
  let maxOverlapWithSingle = 0;

  for (const selected of alreadySelected) {
    let pairOverlap = 0;

    // Same medium
    if (
      exhibit.medium && selected.medium &&
      exhibit.medium.toLowerCase() === selected.medium.toLowerCase()
    ) {
      pairOverlap += 0.2;
    }

    // Same period
    if (
      exhibit.period && selected.period &&
      exhibit.period.toLowerCase() === selected.period.toLowerCase()
    ) {
      pairOverlap += 0.15;
    }

    // Same culture
    if (
      exhibit.culture && selected.culture &&
      exhibit.culture.toLowerCase() === selected.culture.toLowerCase()
    ) {
      pairOverlap += 0.15;
    }

    // Same department
    if (
      exhibit.department && selected.department &&
      exhibit.department.toLowerCase() === selected.department.toLowerCase()
    ) {
      pairOverlap += 0.1;
    }

    // Same artist (strong penalty)
    if (
      exhibit.artist && selected.artist &&
      exhibit.artist.toLowerCase() === selected.artist.toLowerCase() &&
      exhibit.artist.toLowerCase() !== "unknown"
    ) {
      pairOverlap += 0.3;
    }

    overlapCount += pairOverlap;
    maxOverlapWithSingle = Math.max(maxOverlapWithSingle, pairOverlap);
  }

  // Average overlap across selected set, penalized by worst case
  const avgOverlap = overlapCount / alreadySelected.length;
  const penalty = avgOverlap * 0.6 + maxOverlapWithSingle * 0.4;

  return Math.max(0, 1.0 - penalty);
}

/**
 * Score material variety contribution: does adding this exhibit
 * increase the diversity of mediums, periods, and cultures?
 */
export function scoreMaterialVariety(
  exhibit: ExhibitData,
  alreadySelected: ExhibitData[],
  config: RankingConfig,
): number {
  if (alreadySelected.length === 0) return 1.0;

  let score = 0.5; // Neutral baseline

  // Medium diversity
  if (exhibit.medium) {
    const mediumLower = exhibit.medium.toLowerCase();
    const sameMediumCount = alreadySelected.filter(
      s => s.medium && s.medium.toLowerCase() === mediumLower,
    ).length;
    if (sameMediumCount === 0) {
      score += 0.2; // New medium = bonus
    } else if (sameMediumCount >= config.maxSameMedium) {
      score -= config.diversityPenalty * 2; // Too many = penalty
    } else {
      score -= config.diversityPenalty * sameMediumCount * 0.5;
    }
  }

  // Period diversity
  if (exhibit.period) {
    const periodLower = exhibit.period.toLowerCase();
    const samePeriodCount = alreadySelected.filter(
      s => s.period && s.period.toLowerCase() === periodLower,
    ).length;
    if (samePeriodCount === 0) {
      score += 0.15;
    } else if (samePeriodCount >= config.maxSamePeriod) {
      score -= config.diversityPenalty * 1.5;
    }
  }

  // Culture diversity
  if (exhibit.culture) {
    const cultureLower = exhibit.culture.toLowerCase();
    const sameCultureCount = alreadySelected.filter(
      s => s.culture && s.culture.toLowerCase() === cultureLower,
    ).length;
    if (sameCultureCount === 0) {
      score += 0.15;
    } else if (sameCultureCount >= config.maxSameCulture) {
      score -= config.diversityPenalty * 1.5;
    }
  }

  return Math.max(0, Math.min(1, score));
}

// =============================================================================
// COMPOSITE SCORER
// =============================================================================

/**
 * Compute the full multi-dimensional score for an exhibit candidate.
 */
export function scoreExhibit(
  exhibit: ExhibitData,
  theme: TourTheme,
  alreadySelected: ExhibitData[],
  config: RankingConfig,
): ExhibitScore {
  const flags: string[] = [];

  // Grounded gate
  const grounded = isGroundedExhibit(exhibit, config.minGroundedFields);
  if (!grounded) {
    flags.push("fails-grounded-gate");
  }

  // Meaning-free check
  const mf = isMeaningFreeStop(exhibit);
  if (mf.isMeaningFree) {
    flags.push(...mf.reasons.map(r => `meaning-free:${r}`));
  }

  // Individual scores
  const themeFit = scoreThemeFitNormalized(exhibit, theme);
  const culturalSignificance = scoreCulturalSignificance(exhibit);
  const narrativePotential = scoreNarrativePotential(exhibit);
  const uniqueness = scoreUniqueness(exhibit, alreadySelected);
  const materialVariety = scoreMaterialVariety(exhibit, alreadySelected, config);

  // Composite — base weighted sum
  let composite =
    config.wThemeFit * themeFit +
    config.wCulturalSignificance * culturalSignificance +
    config.wNarrativePotential * narrativePotential +
    config.wUniqueness * uniqueness +
    config.wMaterialVariety * materialVariety;

  // Heavy penalty for meaning-free stops — these should only be selected
  // as a last resort when no better candidates exist
  if (mf.isMeaningFree) {
    composite *= 0.3; // 70% penalty
  }

  return {
    composite,
    uniqueness,
    culturalSignificance,
    materialVariety,
    narrativePotential,
    themeFit,
    isGrounded: grounded,
    flags,
  };
}

// =============================================================================
// OPTIMAL STOP SELECTION — Greedy with diversity enforcement
// =============================================================================

/**
 * Select the optimal set of stops from a candidate pool.
 *
 * Strategy: greedy selection with rescoring at each step.
 *   1. Gate: reject all ungrounded exhibits
 *   2. Score all remaining candidates
 *   3. Select the highest-scoring candidate
 *   4. Re-score remaining candidates (uniqueness/variety change)
 *   5. Repeat until target count reached
 *
 * This ensures diversity because uniqueness and variety scores
 * change dynamically as the selected set grows.
 */
export function selectOptimalStops(
  candidates: ExhibitData[],
  theme: TourTheme,
  targetCount: number,
  config: RankingConfig,
): SelectionResult {
  const selected: ExhibitData[] = [];
  const rejected: { exhibit: ExhibitData; reason: string }[] = [];
  const allScored: { exhibit: ExhibitData; score: ExhibitScore }[] = [];

  // Phase 1: Gate ungrounded exhibits
  const pool: ExhibitData[] = [];
  for (const exhibit of candidates) {
    if (!isGroundedExhibit(exhibit, config.minGroundedFields)) {
      rejected.push({
        exhibit,
        reason: `Fails grounded-metadata gate (${countGroundedFields(exhibit)} fields, need ${config.minGroundedFields})`,
      });
    } else {
      pool.push(exhibit);
    }
  }

  // Phase 2: Greedy selection with dynamic rescoring
  const remaining = new Set(pool.map((_, i) => i));

  while (selected.length < targetCount && remaining.size > 0) {
    let bestIdx = -1;
    let bestScore: ExhibitScore | null = null;

    for (const idx of remaining) {
      const exhibit = pool[idx];
      const score = scoreExhibit(exhibit, theme, selected, config);

      // Track for diagnostics
      allScored.push({ exhibit, score });

      if (score.composite < config.minCompositeScore) {
        continue; // Below threshold
      }

      if (!bestScore || score.composite > bestScore.composite) {
        bestIdx = idx;
        bestScore = score;
      }
    }

    if (bestIdx === -1) {
      // No more viable candidates
      break;
    }

    selected.push(pool[bestIdx]);
    remaining.delete(bestIdx);
  }

  // Phase 3: Count meaning-free stops in the selected set
  let meaningFreeCount = 0;
  for (const exhibit of selected) {
    const mf = isMeaningFreeStop(exhibit);
    if (mf.isMeaningFree) {
      meaningFreeCount++;
    }
  }

  return {
    selected,
    allScored,
    rejected,
    meaningFreeCount,
    config,
  };
}

// =============================================================================
// PROGRESSIVE CONFIG TUNING — Adjusts weights across 30 cycles
// =============================================================================

/**
 * Generate a RankingConfig for a specific optimization cycle.
 *
 * Strategy:
 *   Cycles 1–5:   Establish baseline with default weights
 *   Cycles 6–10:  Increase cultural significance weight
 *   Cycles 11–15: Increase narrative potential weight
 *   Cycles 16–20: Tighten diversity enforcement
 *   Cycles 21–25: Raise minimum composite score
 *   Cycles 26–30: Fine-tune with aggressive meaning-free elimination
 */
export function configForCycle(
  cycle: number,
  prevMeaningFreeRate?: number,
): RankingConfig {
  const base = { ...DEFAULT_RANKING_CONFIG, cycle };

  if (cycle <= 5) {
    // Phase 1: Baseline — slight progressive increase in grounding requirements
    base.minGroundedFields = Math.min(2 + Math.floor((cycle - 1) / 2), 3);
    return base;
  }

  if (cycle <= 10) {
    // Phase 2: Boost cultural significance
    base.wCulturalSignificance = 0.25 + (cycle - 5) * 0.02; // 0.27–0.35
    base.wThemeFit = 0.25 - (cycle - 5) * 0.01;             // 0.24–0.20
    base.minGroundedFields = 3;
    return base;
  }

  if (cycle <= 15) {
    // Phase 3: Boost narrative potential
    base.wCulturalSignificance = 0.35;
    base.wNarrativePotential = 0.20 + (cycle - 10) * 0.02;  // 0.22–0.30
    base.wThemeFit = 0.20 - (cycle - 10) * 0.01;            // 0.19–0.15
    base.minGroundedFields = 3;
    base.minCompositeScore = 0.12;
    return base;
  }

  if (cycle <= 20) {
    // Phase 4: Tighten diversity
    base.wCulturalSignificance = 0.35;
    base.wNarrativePotential = 0.30;
    base.wThemeFit = 0.15;
    base.wUniqueness = 0.15 + (cycle - 15) * 0.01;          // 0.16–0.20
    base.wMaterialVariety = 0.15 + (cycle - 15) * 0.01;     // 0.16–0.20
    // Reduce other weights proportionally to sum to ~1
    const totalW = base.wThemeFit + base.wCulturalSignificance + base.wNarrativePotential + base.wUniqueness + base.wMaterialVariety;
    base.wThemeFit /= totalW;
    base.wCulturalSignificance /= totalW;
    base.wNarrativePotential /= totalW;
    base.wUniqueness /= totalW;
    base.wMaterialVariety /= totalW;
    base.maxSameMedium = 2;
    base.maxSamePeriod = 3;
    base.maxSameCulture = 3;
    base.diversityPenalty = 0.10 + (cycle - 15) * 0.01;
    base.minGroundedFields = 4;
    base.minCompositeScore = 0.15;
    return base;
  }

  if (cycle <= 25) {
    // Phase 5: Raise composite floor
    base.wCulturalSignificance = 0.30;
    base.wNarrativePotential = 0.28;
    base.wThemeFit = 0.12;
    base.wUniqueness = 0.15;
    base.wMaterialVariety = 0.15;
    base.maxSameMedium = 2;
    base.maxSamePeriod = 3;
    base.maxSameCulture = 3;
    base.diversityPenalty = 0.15;
    base.minGroundedFields = 4;
    base.minCompositeScore = 0.15 + (cycle - 20) * 0.02;    // 0.17–0.25
    return base;
  }

  // Phase 6 (cycles 26–30): Aggressive meaning-free elimination
  base.wCulturalSignificance = 0.30;
  base.wNarrativePotential = 0.28;
  base.wThemeFit = 0.12;
  base.wUniqueness = 0.15;
  base.wMaterialVariety = 0.15;
  base.maxSameMedium = 2;
  base.maxSamePeriod = 3;
  base.maxSameCulture = 3;
  base.diversityPenalty = 0.18;
  base.minGroundedFields = 4 + Math.floor((cycle - 25) / 3); // 4–5
  base.minCompositeScore = 0.25 + (cycle - 25) * 0.01;       // 0.26–0.30

  // If previous cycle had meaning-free stops, further tighten
  if (prevMeaningFreeRate && prevMeaningFreeRate > 0) {
    base.minCompositeScore += prevMeaningFreeRate * 0.1;
    base.wNarrativePotential += 0.02;
    base.wCulturalSignificance += 0.02;
    // Re-normalize
    const totalW = base.wThemeFit + base.wCulturalSignificance + base.wNarrativePotential + base.wUniqueness + base.wMaterialVariety;
    base.wThemeFit /= totalW;
    base.wCulturalSignificance /= totalW;
    base.wNarrativePotential /= totalW;
    base.wUniqueness /= totalW;
    base.wMaterialVariety /= totalW;
  }

  return base;
}

// =============================================================================
// DIAGNOSTIC HELPERS
// =============================================================================

/**
 * Summarize a selection result for reporting.
 */
export function summarizeSelection(result: SelectionResult): string {
  const lines: string[] = [];
  const { selected, rejected, meaningFreeCount, config } = result;

  lines.push(`[Cycle ${config.cycle}] Selected ${selected.length} stops, rejected ${rejected.length}, meaning-free: ${meaningFreeCount}`);
  lines.push(`  Weights: theme=${config.wThemeFit.toFixed(2)} cult=${config.wCulturalSignificance.toFixed(2)} narr=${config.wNarrativePotential.toFixed(2)} uniq=${config.wUniqueness.toFixed(2)} var=${config.wMaterialVariety.toFixed(2)}`);
  lines.push(`  Thresholds: minComposite=${config.minCompositeScore.toFixed(2)} minFields=${config.minGroundedFields} diversityPenalty=${config.diversityPenalty.toFixed(2)}`);

  if (selected.length > 0) {
    lines.push(`  Stops:`);
    for (let i = 0; i < selected.length; i++) {
      const e = selected[i];
      const mediums = new Set(selected.map(s => s.medium).filter(Boolean));
      const periods = new Set(selected.map(s => s.period).filter(Boolean));
      const cultures = new Set(selected.map(s => s.culture).filter(Boolean));
      if (i === 0) {
        lines.push(`  Diversity: ${mediums.size} mediums, ${periods.size} periods, ${cultures.size} cultures`);
      }
      const mf = isMeaningFreeStop(e);
      const flag = mf.isMeaningFree ? " [MEANING-FREE]" : "";
      lines.push(`    ${i + 1}. "${e.title}" (${e.medium || "?"} / ${e.period || "?"} / ${e.culture || "?"})${flag}`);
    }
  }

  return lines.join("\n");
}

/**
 * Compare two selection results for before/after reporting.
 */
export function compareSelections(
  before: SelectionResult,
  after: SelectionResult,
): {
  addedTitles: string[];
  removedTitles: string[];
  meaningFreeReduction: number;
  meaningFreeReductionPct: number;
  diversityBefore: { mediums: number; periods: number; cultures: number };
  diversityAfter: { mediums: number; periods: number; cultures: number };
} {
  const beforeTitles = new Set(before.selected.map(e => e.title));
  const afterTitles = new Set(after.selected.map(e => e.title));

  const addedTitles = after.selected
    .filter(e => !beforeTitles.has(e.title))
    .map(e => e.title);
  const removedTitles = before.selected
    .filter(e => !afterTitles.has(e.title))
    .map(e => e.title);

  const meaningFreeReduction = before.meaningFreeCount - after.meaningFreeCount;
  const meaningFreeReductionPct = before.meaningFreeCount > 0
    ? (meaningFreeReduction / before.meaningFreeCount) * 100
    : (after.meaningFreeCount === 0 ? 100 : 0);

  const diversityBefore = {
    mediums: new Set(before.selected.map(e => e.medium).filter(Boolean)).size,
    periods: new Set(before.selected.map(e => e.period).filter(Boolean)).size,
    cultures: new Set(before.selected.map(e => e.culture).filter(Boolean)).size,
  };
  const diversityAfter = {
    mediums: new Set(after.selected.map(e => e.medium).filter(Boolean)).size,
    periods: new Set(after.selected.map(e => e.period).filter(Boolean)).size,
    cultures: new Set(after.selected.map(e => e.culture).filter(Boolean)).size,
  };

  return {
    addedTitles,
    removedTitles,
    meaningFreeReduction,
    meaningFreeReductionPct,
    diversityBefore,
    diversityAfter,
  };
}
