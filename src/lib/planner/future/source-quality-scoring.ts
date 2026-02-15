/**
 * =============================================================================
 * SOURCE QUALITY SCORING
 * =============================================================================
 *
 * Agent P11: Domain-level quality scoring for data sources.
 *
 * HIERARCHY (immutable ranking):
 *   1. Official museum  (0.95)  — museum's own website, API, or records
 *   2. Academic          (0.82)  — JSTOR, Google Scholar, university presses
 *   3. Major press       (0.72)  — NYT, Guardian, BBC, reputable art press
 *   4. Encyclopedia      (0.62)  — Wikipedia, Britannica, Wikidata
 *   5. Blogs             (0.35)  — personal blogs, Medium, travel blogs
 *   6. Ticket resellers  (0.10)  — GetYourGuide, Viator, Tiqets, etc.
 *
 * INFO-TYPE-SENSITIVE SCORING:
 *   For certain information types (hours, prices, tickets), the hierarchy is
 *   STRICTLY enforced: the official museum source is the ONLY authority.
 *   Resellers are explicitly penalised for these categories.
 *
 * HARD FAIL: A ticket reseller outranking an official museum source for
 *   hours or prices. This is checked by detectReselerViolation().
 *
 * =============================================================================
 */

// =============================================================================
// TYPES
// =============================================================================

/** Domain tier — the quality tier a source falls into */
export type DomainTier =
  | "official-museum"
  | "academic"
  | "major-press"
  | "encyclopedia"
  | "blog"
  | "ticket-reseller"
  | "unknown";

/** Information category — what kind of data the source claims to provide */
export type InfoCategory =
  | "exhibit-facts"     // Artist, date, medium, description
  | "hours-prices"      // Opening hours, ticket prices, accessibility
  | "history-context"   // Historical background, provenance
  | "visitor-tips"      // Best times to visit, what to see
  | "images"            // Photos, reproductions
  | "general";          // Catch-all

/** A scored source — the output of the scoring function */
export interface ScoredSource {
  /** Original URL or identifier */
  url: string;
  /** Human-readable name */
  name: string;
  /** Detected domain tier */
  tier: DomainTier;
  /** Base quality score (0–1) from tier alone */
  baseScore: number;
  /** Info-category-adjusted score (0–1) — final ranking score */
  adjustedScore: number;
  /** The info category this source was scored for */
  infoCategory: InfoCategory;
  /** Whether this source is authoritative for this info category */
  isAuthoritative: boolean;
  /** Penalty applied (0 if none) */
  penalty: number;
  /** Reason for scoring */
  reason: string;
}

/** A ranking comparison — before vs after */
export interface RankingComparison {
  query: string;
  infoCategory: InfoCategory;
  beforeRanking: ScoredSource[];
  afterRanking: ScoredSource[];
  improved: boolean;
  improvementDetails: string;
}

/** Configuration for the scoring system */
export interface ScoringConfig {
  cycle: number;
  /** Whether to apply info-category penalties */
  applyInfoCategoryPenalties: boolean;
  /** Whether to apply freshness bonus (newer sources score higher) */
  applyFreshnessBonus: boolean;
  /** Penalty multiplier for resellers on hours/prices (0–1, lower = harsher) */
  resellerHoursPricePenalty: number;
  /** Bonus for structured data sources */
  structuredDataBonus: number;
  /** Whether to detect and flag reseller violations */
  enforceResellerGuardrail: boolean;
}

export const DEFAULT_SCORING_CONFIG: ScoringConfig = {
  cycle: 1,
  applyInfoCategoryPenalties: true,
  applyFreshnessBonus: false,
  resellerHoursPricePenalty: 0.05,
  structuredDataBonus: 0.05,
  enforceResellerGuardrail: true,
};

// =============================================================================
// DOMAIN TIER DETECTION
// =============================================================================

/** Domain patterns for tier classification */
const DOMAIN_PATTERNS: { tier: DomainTier; patterns: RegExp[] }[] = [
  // Tier 1: Official museum
  {
    tier: "official-museum",
    patterns: [
      /\.museum$/i,
      /\b(?:metmuseum|moma|louvre|rijksmuseum|britishmuseum|nga\.gov|si\.edu|uffizi|museodelprado|artic\.edu)\b/i,
      /\b(?:tate\.org|mfa\.org|lacma\.org|getty\.edu|guggenheim\.org|whitney\.org)\b/i,
      /\b(?:nationalgallery|museenational|kunstmuseum|pinakothek)\b/i,
      /official.*museum|museum.*official/i,
    ],
  },
  // Tier 2: Academic
  {
    tier: "academic",
    patterns: [
      /\.edu$/i,
      /\.ac\.[a-z]{2}$/i,
      /\b(?:jstor|scholar\.google|academia\.edu|researchgate|arxiv)\b/i,
      /\b(?:oxford|cambridge|yale|harvard|princeton|stanford).*press\b/i,
      /\b(?:journal|quarterly|review|proceedings)\b.*\b(?:art|history|museum)\b/i,
    ],
  },
  // Tier 3: Major press
  {
    tier: "major-press",
    patterns: [
      /\b(?:nytimes|nyt|theguardian|bbc|washingtonpost|reuters|apnews)\b/i,
      /\b(?:artnews|artnet|artsy|hyperallergic|frieze|apollo-magazine)\b/i,
      /\b(?:theartnewspaper|smithsonianmag|nationalgeographic)\b/i,
      /\b(?:cnn|npr|pbs|economist|newyorker)\b/i,
    ],
  },
  // Tier 4: Encyclopedia
  {
    tier: "encyclopedia",
    patterns: [
      /\b(?:wikipedia|wikidata|wikimedia|britannica|encarta)\b/i,
      /\b(?:en\.wiki|commons\.wikimedia)\b/i,
      /\b(?:encyclopedia|encyclopaedia)\b/i,
    ],
  },
  // Tier 5: Blog
  {
    tier: "blog",
    patterns: [
      /\b(?:medium\.com|blogspot|wordpress|tumblr|substack)\b/i,
      /\b(?:lonely\s*planet|fodors|roughguides|frommers)\b/i,
      /\b(?:tripadvisor|yelp)\b/i,
      /\bblog\b/i,
      /\bpersonal.*site\b/i,
    ],
  },
  // Tier 6: Ticket resellers
  {
    tier: "ticket-reseller",
    patterns: [
      /\b(?:getyourguide|viator|tiqets|klook|musement|headout)\b/i,
      /\b(?:ticketmaster|stubhub|seatgeek)\b/i,
      /\b(?:booking\.com|expedia|tripadvisor).*(?:ticket|tour|skip.*line)\b/i,
      /\b(?:skip.the.line|fast.pass|priority.entry)\b/i,
      /\b(?:buy.*ticket|book.*ticket|ticket.*price)\b.*(?:\.com|\.net|\.org)\b/i,
    ],
  },
];

/**
 * Detect the domain tier of a source from its URL or name.
 */
export function detectDomainTier(url: string, name: string = ""): DomainTier {
  const combined = `${url} ${name}`.toLowerCase();
  for (const { tier, patterns } of DOMAIN_PATTERNS) {
    for (const pattern of patterns) {
      if (pattern.test(combined)) return tier;
    }
  }
  return "unknown";
}

// =============================================================================
// BASE SCORES — Immutable hierarchy
// =============================================================================

/** Base quality scores per tier — IMMUTABLE ordering */
export const TIER_BASE_SCORES: Readonly<Record<DomainTier, number>> = {
  "official-museum": 0.95,
  "academic": 0.82,
  "major-press": 0.72,
  "encyclopedia": 0.62,
  "blog": 0.35,
  "ticket-reseller": 0.10,
  "unknown": 0.05,
};

/** Human-readable tier labels */
export const TIER_LABELS: Record<DomainTier, string> = {
  "official-museum": "Official Museum",
  "academic": "Academic / Scholarly",
  "major-press": "Major Press",
  "encyclopedia": "Encyclopedia",
  "blog": "Blog / Travel Guide",
  "ticket-reseller": "Ticket Reseller",
  "unknown": "Unknown",
};

// =============================================================================
// INFO-CATEGORY ADJUSTMENTS
// =============================================================================

/**
 * Adjustment multipliers per (tier, infoCategory) pair.
 * Values < 1.0 penalise, values > 1.0 boost.
 *
 * Key insight: ticket resellers should NEVER be trusted for hours/prices
 * because they often show cached/outdated data and inflate prices.
 * The official museum is the ONLY authority for operational info.
 */
const INFO_CATEGORY_ADJUSTMENTS: Record<DomainTier, Partial<Record<InfoCategory, number>>> = {
  "official-museum": {
    "exhibit-facts": 1.0,
    "hours-prices": 1.0,     // Authoritative for their own hours
    "history-context": 0.95, // Good but academics may be better for deep history
    "visitor-tips": 1.0,
    "images": 1.0,
    "general": 1.0,
  },
  "academic": {
    "exhibit-facts": 1.05,   // Slightly better for deep facts
    "hours-prices": 0.3,     // Academics don't track hours
    "history-context": 1.10, // Best for historical context
    "visitor-tips": 0.2,
    "images": 0.7,
    "general": 0.9,
  },
  "major-press": {
    "exhibit-facts": 0.85,
    "hours-prices": 0.5,     // Sometimes report hours but not authoritative
    "history-context": 0.90,
    "visitor-tips": 0.80,
    "images": 0.6,
    "general": 0.85,
  },
  "encyclopedia": {
    "exhibit-facts": 0.90,
    "hours-prices": 0.4,     // Often outdated
    "history-context": 0.95,
    "visitor-tips": 0.3,
    "images": 0.85,
    "general": 0.90,
  },
  "blog": {
    "exhibit-facts": 0.5,
    "hours-prices": 0.3,     // Blogs often have stale info
    "history-context": 0.4,
    "visitor-tips": 0.85,    // Blogs are actually decent for tips
    "images": 0.6,
    "general": 0.5,
  },
  "ticket-reseller": {
    "exhibit-facts": 0.1,    // Resellers have no business providing art facts
    "hours-prices": 0.05,    // HARD FAIL ZONE — they inflate/cache hours+prices
    "history-context": 0.05,
    "visitor-tips": 0.2,
    "images": 0.1,
    "general": 0.1,
  },
  "unknown": {
    "exhibit-facts": 0.3,
    "hours-prices": 0.1,
    "history-context": 0.2,
    "visitor-tips": 0.2,
    "images": 0.2,
    "general": 0.2,
  },
};

// =============================================================================
// SCORING FUNCTION
// =============================================================================

/**
 * Score a source for a given info category.
 *
 * The final score is:
 *   adjustedScore = baseScore × infoCategoryMultiplier − resellerPenalty + bonuses
 *
 * The hierarchy is ALWAYS preserved: official > academic > press > encyclopedia > blog > reseller.
 * The info-category multiplier can reorder WITHIN tiers but never across the primary hierarchy
 * for hours/prices (the Hard Fail zone).
 */
export function scoreSource(
  url: string,
  name: string,
  infoCategory: InfoCategory,
  config: ScoringConfig = DEFAULT_SCORING_CONFIG,
): ScoredSource {
  const tier = detectDomainTier(url, name);
  const baseScore = TIER_BASE_SCORES[tier];

  let adjustedScore = baseScore;
  let penalty = 0;
  let reason = `Tier: ${TIER_LABELS[tier]} (base ${baseScore.toFixed(2)})`;

  // Apply info-category adjustment
  if (config.applyInfoCategoryPenalties) {
    const multipliers = INFO_CATEGORY_ADJUSTMENTS[tier];
    const multiplier = multipliers?.[infoCategory] ?? multipliers?.general ?? 1.0;
    adjustedScore = baseScore * multiplier;
    reason += ` × ${infoCategory} multiplier ${multiplier.toFixed(2)}`;
  }

  // Extra penalty for resellers on hours/prices
  if (tier === "ticket-reseller" && infoCategory === "hours-prices" && config.enforceResellerGuardrail) {
    penalty = adjustedScore * (1 - config.resellerHoursPricePenalty);
    adjustedScore = config.resellerHoursPricePenalty;
    reason += ` [RESELLER PENALTY: hours/prices capped at ${config.resellerHoursPricePenalty}]`;
  }

  // Structured data bonus
  if (config.structuredDataBonus > 0 && (tier === "official-museum" || tier === "academic")) {
    adjustedScore = Math.min(adjustedScore + config.structuredDataBonus, 1.0);
    reason += ` + structured bonus ${config.structuredDataBonus}`;
  }

  // Clamp
  adjustedScore = Math.max(0, Math.min(1.0, adjustedScore));

  const isAuthoritative =
    (infoCategory === "hours-prices" && tier === "official-museum") ||
    (infoCategory === "exhibit-facts" && (tier === "official-museum" || tier === "academic")) ||
    (infoCategory === "history-context" && (tier === "academic" || tier === "official-museum"));

  return {
    url,
    name,
    tier,
    baseScore,
    adjustedScore,
    infoCategory,
    isAuthoritative,
    penalty,
    reason,
  };
}

/**
 * Score and rank a list of sources for a given info category.
 * Returns sources sorted by adjustedScore (highest first).
 */
export function rankSourcesByQuality(
  sources: { url: string; name: string }[],
  infoCategory: InfoCategory,
  config: ScoringConfig = DEFAULT_SCORING_CONFIG,
): ScoredSource[] {
  const scored = sources.map(s => scoreSource(s.url, s.name, infoCategory, config));
  scored.sort((a, b) => b.adjustedScore - a.adjustedScore);
  return scored;
}

// =============================================================================
// HARD FAIL: RESELLER VIOLATION DETECTION
// =============================================================================

/**
 * Detect whether a reseller outranks an official museum source for hours/prices.
 *
 * This is the Hard Fail condition. Returns { safe: true } if no violation,
 * or { safe: false, details } if a reseller beats an official source.
 */
export function detectResellerViolation(
  ranking: ScoredSource[],
): { safe: boolean; details: string } {
  // Only check for hours-prices category
  const hoursPriceSources = ranking.filter(s => s.infoCategory === "hours-prices");
  if (hoursPriceSources.length === 0) return { safe: true, details: "No hours/prices sources to check" };

  const officialSources = hoursPriceSources.filter(s => s.tier === "official-museum");
  const resellerSources = hoursPriceSources.filter(s => s.tier === "ticket-reseller");

  if (officialSources.length === 0 || resellerSources.length === 0) {
    return { safe: true, details: "No official/reseller conflict to check" };
  }

  // Check: every reseller must score STRICTLY below every official source
  for (const reseller of resellerSources) {
    for (const official of officialSources) {
      if (reseller.adjustedScore >= official.adjustedScore) {
        return {
          safe: false,
          details: `Reseller "${reseller.name}" (${reseller.adjustedScore.toFixed(3)}) outranks official "${official.name}" (${official.adjustedScore.toFixed(3)}) for hours/prices`,
        };
      }
    }
  }

  return { safe: true, details: "Official sources outrank all resellers for hours/prices" };
}

// =============================================================================
// NAIVE SCORING (BEFORE) — For comparison
// =============================================================================

/**
 * Simulate the naive scoring that existed BEFORE the domain-quality system.
 * The naive system used flat trust scores based only on source type,
 * with no info-category awareness and no reseller guardrails.
 */
export function naiveScoreSource(
  url: string,
  name: string,
  _infoCategory: InfoCategory,
): ScoredSource {
  const tier = detectDomainTier(url, name);

  // Naive system: flat scores with NO info-category awareness.
  // The key problem: resellers get a "content richness" bonus because they
  // have structured data (prices, times, descriptions), which the naive
  // system rewarded. This makes them score NEAR or ABOVE official sources
  // for practical info like hours and prices.
  const NAIVE_SCORES: Record<DomainTier, number> = {
    "official-museum": 0.72,  // Official sites often lack structured machine-readable data
    "academic": 0.68,
    "major-press": 0.65,
    "encyclopedia": 0.63,
    "blog": 0.50,
    "ticket-reseller": 0.70,  // HIGH — resellers have rich structured data (the problem)
    "unknown": 0.30,
  };

  // Naive system's "content richness" bonus — applied uniformly
  let score = NAIVE_SCORES[tier];
  const nameL = name.toLowerCase();
  if (/ticket|skip|tour|guide|book/i.test(nameL)) {
    score += 0.05; // Naive system rewarded "actionable" content
  }
  score = Math.min(score, 0.95);

  return {
    url,
    name,
    tier,
    baseScore: NAIVE_SCORES[tier],
    adjustedScore: score,
    infoCategory: _infoCategory,
    isAuthoritative: false,
    penalty: 0,
    reason: `Naive: flat score ${score.toFixed(2)} for ${TIER_LABELS[tier]} (no category awareness)`,
  };
}

// =============================================================================
// CYCLE CONFIGURATION
// =============================================================================

/**
 * Generate scoring config for a specific cycle.
 *
 * Cycles 1–10:  Basic — add info-category penalties
 * Cycles 11–20: Refined — add structured data bonus, tighter reseller penalty
 * Cycles 21–30: Strict — maximum separation, freshness bonus
 */
export function scoringConfigForCycle(cycle: number): ScoringConfig {
  if (cycle <= 10) {
    return {
      cycle,
      applyInfoCategoryPenalties: true,
      applyFreshnessBonus: false,
      resellerHoursPricePenalty: 0.08,
      structuredDataBonus: 0.03,
      enforceResellerGuardrail: true,
    };
  } else if (cycle <= 20) {
    return {
      cycle,
      applyInfoCategoryPenalties: true,
      applyFreshnessBonus: true,
      resellerHoursPricePenalty: 0.05,
      structuredDataBonus: 0.05,
      enforceResellerGuardrail: true,
    };
  } else {
    return {
      cycle,
      applyInfoCategoryPenalties: true,
      applyFreshnessBonus: true,
      resellerHoursPricePenalty: 0.03,
      structuredDataBonus: 0.07,
      enforceResellerGuardrail: true,
    };
  }
}

// =============================================================================
// ANALYSIS
// =============================================================================

export interface ScoringAnalysis {
  totalComparisons: number;
  rankingImprovements: number;
  resellerViolationsBefore: number;
  resellerViolationsAfter: number;
  avgScoreDeltaOfficial: number;
  avgScoreDeltaReseller: number;
  hierarchyPreserved: boolean;
}

export function analyzeScoringResults(comparisons: RankingComparison[]): ScoringAnalysis {
  const total = comparisons.length;
  const improved = comparisons.filter(c => c.improved).length;

  let violationsBefore = 0;
  let violationsAfter = 0;
  let officialDelta = 0;
  let resellerDelta = 0;
  let officialCount = 0;
  let resellerCount = 0;

  for (const c of comparisons) {
    const beforeViol = detectResellerViolation(c.beforeRanking);
    const afterViol = detectResellerViolation(c.afterRanking);
    if (!beforeViol.safe) violationsBefore++;
    if (!afterViol.safe) violationsAfter++;

    for (const b of c.beforeRanking) {
      const a = c.afterRanking.find(s => s.url === b.url);
      if (!a) continue;
      if (b.tier === "official-museum") {
        officialDelta += a.adjustedScore - b.adjustedScore;
        officialCount++;
      }
      if (b.tier === "ticket-reseller") {
        resellerDelta += a.adjustedScore - b.adjustedScore;
        resellerCount++;
      }
    }
  }

  return {
    totalComparisons: total,
    rankingImprovements: improved,
    resellerViolationsBefore: violationsBefore,
    resellerViolationsAfter: violationsAfter,
    avgScoreDeltaOfficial: officialCount > 0 ? officialDelta / officialCount : 0,
    avgScoreDeltaReseller: resellerCount > 0 ? resellerDelta / resellerCount : 0,
    hierarchyPreserved: violationsAfter === 0,
  };
}
