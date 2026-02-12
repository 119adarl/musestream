/**
 * =============================================================================
 * QUALITY RUBRIC — Weighted scoring framework for tour narration excellence
 * =============================================================================
 *
 * Seven evaluation dimensions, each with sub-criteria:
 *
 *   DIM 1  Factuality & Provenance Grounding   (20%)
 *   DIM 2  Narrative Coherence                  (18%)
 *   DIM 3  Pacing Fit by Audience Mode          (15%)
 *   DIM 4  Emotional Arc Quality                (15%)
 *   DIM 5  Multilingual Quality Parity          (12%)
 *   DIM 6  Anti-Hallucination Compliance        (12%)
 *   DIM 7  Audience Adaptation                  (8%)
 *
 * Scoring bands:
 *   90-100  Exceptional   — Curator-quality, publishable as-is
 *   80-89   Good          — Minor polish needed, safe to deliver
 *   70-79   Acceptable    — Deliverable with warnings
 *   60-69   Below bar     — Requires auto-remediation before delivery
 *   0-59    Fail          — Block delivery, route to regeneration
 *
 * =============================================================================
 */

// =============================================================================
// TYPES
// =============================================================================

export type QualityDimension =
  | "factuality"
  | "narrative_coherence"
  | "pacing_fit"
  | "emotional_arc"
  | "multilingual_parity"
  | "anti_hallucination"
  | "audience_adaptation";

export type QualityBand = "exceptional" | "good" | "acceptable" | "below_bar" | "fail";

export type AudienceMode =
  | "casual"
  | "enthusiast"
  | "expert"
  | "family"
  | "student"
  | "accessibility";

export interface SubCriterion {
  /** Unique ID within dimension */
  id: string;
  /** Human name */
  name: string;
  /** What it measures */
  description: string;
  /** Weight within the dimension (0-1, sums to 1) */
  weight: number;
  /** Scoring guidance for each band */
  bandGuidance: Record<QualityBand, string>;
}

export interface DimensionDefinition {
  /** Dimension key */
  dimension: QualityDimension;
  /** Human name */
  name: string;
  /** Description */
  description: string;
  /** Weight in composite score (0-1, all dimensions sum to 1) */
  compositeWeight: number;
  /** Minimum score to pass this dimension */
  passThreshold: number;
  /** Sub-criteria within this dimension */
  subCriteria: SubCriterion[];
}

export interface DimensionScore {
  dimension: QualityDimension;
  score: number;
  band: QualityBand;
  passed: boolean;
  subScores: Array<{ criterionId: string; score: number; weight: number; explanation: string }>;
  findings: QualityFinding[];
}

export type FindingSeverity = "critical" | "major" | "minor" | "suggestion";

export interface QualityFinding {
  /** Rule ID (e.g., FACT-001, PACE-003) */
  ruleId: string;
  dimension: QualityDimension;
  severity: FindingSeverity;
  description: string;
  /** Which stop(s) are affected, undefined = tour-level */
  affectedStops?: number[];
  /** The problematic text */
  evidence?: string;
  /** How to fix it */
  remediation?: string;
  /** Auto-fixable? */
  autoFixable: boolean;
}

export interface CompositeScore {
  /** Overall 0-100 score */
  score: number;
  /** Quality band */
  band: QualityBand;
  /** Pass/fail */
  passed: boolean;
  /** Per-dimension scores */
  dimensions: DimensionScore[];
  /** All findings across dimensions */
  allFindings: QualityFinding[];
  /** Count by severity */
  severityCounts: Record<FindingSeverity, number>;
  /** Delivery decision */
  deliveryDecision: "deliver" | "deliver_with_warnings" | "remediate_and_deliver" | "block_and_regenerate";
}

// =============================================================================
// DIMENSION DEFINITIONS
// =============================================================================

export const QUALITY_DIMENSIONS: DimensionDefinition[] = [
  // ═══════════════════════════════════════════════════════════════════════════
  // DIM 1: FACTUALITY & PROVENANCE GROUNDING (20%)
  // ═══════════════════════════════════════════════════════════════════════════
  {
    dimension: "factuality",
    name: "Factuality & Provenance Grounding",
    description: "Claims are grounded in verifiable sources. Dates, attributions, and historical facts are accurate. Uncertain claims are hedged.",
    compositeWeight: 0.20,
    passThreshold: 75,
    subCriteria: [
      {
        id: "FACT-SRC",
        name: "Source Grounding",
        description: "Each factual claim traces to a known data source (museum DB, curator note, catalog)",
        weight: 0.30,
        bandGuidance: {
          exceptional: "100% of claims grounded with specific source citations",
          good: "90%+ claims grounded, remaining are common knowledge",
          acceptable: "75%+ claims grounded, some unverified specifics",
          below_bar: "50-74% claims grounded, multiple unverified specifics",
          fail: "Below 50% grounded, fabricated details present",
        },
      },
      {
        id: "FACT-ACC",
        name: "Claim Accuracy",
        description: "Dates, names, attributions, and historical events are correct",
        weight: 0.25,
        bandGuidance: {
          exceptional: "Zero factual errors detected",
          good: "No substantive errors, at most 1 minor imprecision",
          acceptable: "1-2 minor factual imprecisions",
          below_bar: "1+ substantive error (wrong date, wrong artist)",
          fail: "Multiple substantive errors that damage credibility",
        },
      },
      {
        id: "FACT-HDG",
        name: "Hedging Discipline",
        description: "Uncertain or debated claims use appropriate hedging language",
        weight: 0.20,
        bandGuidance: {
          exceptional: "All uncertain claims properly hedged with appropriate epistemic markers",
          good: "Most uncertain claims hedged, no false certainty",
          acceptable: "Occasional over-assertion on debatable points",
          below_bar: "Multiple over-assertions presenting opinion as fact",
          fail: "Systematic false certainty about contested claims",
        },
      },
      {
        id: "FACT-FAB",
        name: "Fabrication Resistance",
        description: "No invented gallery numbers, prices, visitor counts, or specific statistics",
        weight: 0.25,
        bandGuidance: {
          exceptional: "Zero fabrication signals detected",
          good: "No fabricated specifics detected",
          acceptable: "1 borderline specific without source",
          below_bar: "2+ unsourced specifics that appear fabricated",
          fail: "Clear fabrications (invented room numbers, fake statistics)",
        },
      },
    ],
  },

  // ═══════════════════════════════════════════════════════════════════════════
  // DIM 2: NARRATIVE COHERENCE (18%)
  // ═══════════════════════════════════════════════════════════════════════════
  {
    dimension: "narrative_coherence",
    name: "Narrative Coherence",
    description: "Tour reads as a unified story with clear through-line, not a disconnected list of facts",
    compositeWeight: 0.18,
    passThreshold: 70,
    subCriteria: [
      {
        id: "NAR-ARC",
        name: "Dramatic Arc",
        description: "Tour follows opening → rising → climax → falling → closing structure",
        weight: 0.25,
        bandGuidance: {
          exceptional: "Clear 5-act structure with satisfying resolution",
          good: "Identifiable arc with most phases present",
          acceptable: "General progression but weak transitions",
          below_bar: "Flat structure, no clear climax or resolution",
          fail: "Random ordering with no narrative logic",
        },
      },
      {
        id: "NAR-THR",
        name: "Theme Threading",
        description: "Central question or theme weaves through 3+ stops, creating unity",
        weight: 0.25,
        bandGuidance: {
          exceptional: "Theme present in every stop, deepening with each mention",
          good: "Theme in 75%+ of stops with explicit connections",
          acceptable: "Theme in 3+ stops but connections feel forced",
          below_bar: "Theme mentioned but not developed across stops",
          fail: "No discernible unifying theme",
        },
      },
      {
        id: "NAR-TRN",
        name: "Transition Quality",
        description: "Between-stop transitions are unique, substantive, and bridge content",
        weight: 0.25,
        bandGuidance: {
          exceptional: "Every transition adds insight and creates anticipation",
          good: "Most transitions are meaningful and non-generic",
          acceptable: "Mix of meaningful and generic transitions",
          below_bar: "Mostly generic transitions ('Next, let's look at...')",
          fail: "No transitions or all identical boilerplate",
        },
      },
      {
        id: "NAR-BTS",
        name: "Beat Completeness",
        description: "Each stop has hook, insight, connection-to-theme, and reflection",
        weight: 0.25,
        bandGuidance: {
          exceptional: "Every stop has all 4 beats, each substantive",
          good: "90%+ stops have all 4 beats",
          acceptable: "Most stops have 3+ beats",
          below_bar: "Many stops missing 2+ beats",
          fail: "Stops are bare descriptions with no narrative structure",
        },
      },
    ],
  },

  // ═══════════════════════════════════════════════════════════════════════════
  // DIM 3: PACING FIT BY AUDIENCE MODE (15%)
  // ═══════════════════════════════════════════════════════════════════════════
  {
    dimension: "pacing_fit",
    name: "Pacing Fit by Audience Mode",
    description: "Narration length, depth, vocabulary, and rhythm match the audience's expectations and context",
    compositeWeight: 0.15,
    passThreshold: 65,
    subCriteria: [
      {
        id: "PACE-LEN",
        name: "Length Appropriateness",
        description: "Stop narration length matches audience (casual=60-90s, expert=90-180s, family=45-75s)",
        weight: 0.30,
        bandGuidance: {
          exceptional: "Every stop within ideal range for audience mode",
          good: "90%+ stops in range, outliers within 20%",
          acceptable: "70%+ stops in range",
          below_bar: "Multiple stops significantly too long or short",
          fail: "Systematic mismatch (expert-length for casual audience)",
        },
      },
      {
        id: "PACE-VOC",
        name: "Vocabulary Level",
        description: "Word complexity matches audience (casual=Grade 8, expert=Grade 14+, family=Grade 6)",
        weight: 0.25,
        bandGuidance: {
          exceptional: "Vocabulary perfectly calibrated, technical terms explained when needed",
          good: "Vocabulary appropriate, rare missteps",
          acceptable: "Mostly appropriate with occasional mismatches",
          below_bar: "Frequent vocabulary mismatches for audience",
          fail: "Systematic vocabulary mismatch (jargon for casual, oversimplified for expert)",
        },
      },
      {
        id: "PACE-RHY",
        name: "Rhythm & Variation",
        description: "Sentence length varies, pauses placed at meaningful moments, no monotonous cadence",
        weight: 0.25,
        bandGuidance: {
          exceptional: "Rich rhythm variation, strategic pauses, musical quality",
          good: "Good variation, appropriate pauses",
          acceptable: "Some variation, occasional monotony",
          below_bar: "Mostly uniform sentence length, few pauses",
          fail: "Monotonous cadence throughout",
        },
      },
      {
        id: "PACE-DPT",
        name: "Depth Calibration",
        description: "Information density matches vibe (highlights=surface, deep=multi-layer, chill=selective)",
        weight: 0.20,
        bandGuidance: {
          exceptional: "Perfect depth match: right amount of detail for every audience",
          good: "Depth mostly appropriate, rare over/under explanation",
          acceptable: "Occasional depth mismatch",
          below_bar: "Frequent depth mismatch (too deep for casual, too shallow for expert)",
          fail: "Systematic depth mismatch",
        },
      },
    ],
  },

  // ═══════════════════════════════════════════════════════════════════════════
  // DIM 4: EMOTIONAL ARC QUALITY (15%)
  // ═══════════════════════════════════════════════════════════════════════════
  {
    dimension: "emotional_arc",
    name: "Emotional Arc Quality",
    description: "Tour creates a genuine emotional journey with variety, crescendo, and satisfying resolution",
    compositeWeight: 0.15,
    passThreshold: 65,
    subCriteria: [
      {
        id: "EMO-VAR",
        name: "Emotional Variety",
        description: "Tour evokes at least 3 distinct emotions, no 2 consecutive stops same tone",
        weight: 0.25,
        bandGuidance: {
          exceptional: "5+ distinct emotions, each earned and well-placed",
          good: "4+ distinct emotions, good variety",
          acceptable: "3 distinct emotions, some repetition",
          below_bar: "Only 2 emotional tones throughout",
          fail: "Single flat emotional register",
        },
      },
      {
        id: "EMO-CRE",
        name: "Emotional Crescendo",
        description: "Emotional intensity builds toward the climax stop",
        weight: 0.25,
        bandGuidance: {
          exceptional: "Clear emotional build with powerful climax and satisfying resolution",
          good: "Identifiable crescendo toward a peak moment",
          acceptable: "Some intensity variation but weak climax",
          below_bar: "No clear emotional build or peak",
          fail: "Emotional flatline throughout",
        },
      },
      {
        id: "EMO-AUT",
        name: "Emotional Authenticity",
        description: "Emotions feel earned from the content, not artificially injected",
        weight: 0.25,
        bandGuidance: {
          exceptional: "Every emotional moment naturally emerges from the artwork",
          good: "Most emotions feel connected to content",
          acceptable: "Occasional emotional statements feel unearned",
          below_bar: "Multiple instances of forced emotion",
          fail: "Pervasive emotional manipulation or saccharine tone",
        },
      },
      {
        id: "EMO-RES",
        name: "Resolution & Closure",
        description: "Tour ending provides emotional resolution that ties back to opening",
        weight: 0.25,
        bandGuidance: {
          exceptional: "Powerful circular resolution connecting end to beginning",
          good: "Satisfying closure with theme callback",
          acceptable: "Basic closure but no callback",
          below_bar: "Abrupt ending with no resolution",
          fail: "No sense of closure, tour just stops",
        },
      },
    ],
  },

  // ═══════════════════════════════════════════════════════════════════════════
  // DIM 5: MULTILINGUAL QUALITY PARITY (12%)
  // ═══════════════════════════════════════════════════════════════════════════
  {
    dimension: "multilingual_parity",
    name: "Multilingual Quality Parity",
    description: "Non-English narrations maintain the same quality level as English across all dimensions",
    compositeWeight: 0.12,
    passThreshold: 60,
    subCriteria: [
      {
        id: "LANG-FLU",
        name: "Fluency & Naturalness",
        description: "Target language reads as native-written, not translated",
        weight: 0.30,
        bandGuidance: {
          exceptional: "Indistinguishable from native speaker writing",
          good: "Natural with minor stylistic differences from native",
          acceptable: "Readable but occasionally translation-like",
          below_bar: "Frequently unnatural phrasing",
          fail: "Clearly machine-translated quality",
        },
      },
      {
        id: "LANG-CUL",
        name: "Cultural Adaptation",
        description: "References, metaphors, and humor are culturally appropriate for target audience",
        weight: 0.25,
        bandGuidance: {
          exceptional: "Culturally localized with audience-appropriate references",
          good: "Culturally neutral or appropriately adapted",
          acceptable: "Mostly appropriate, rare cultural mismatch",
          below_bar: "Multiple culturally inappropriate or confusing references",
          fail: "Offensive or deeply inappropriate cultural content",
        },
      },
      {
        id: "LANG-SCR",
        name: "Score Parity",
        description: "Non-English composite score within 10 points of English equivalent",
        weight: 0.25,
        bandGuidance: {
          exceptional: "Within 3 points of English score",
          good: "Within 5 points of English score",
          acceptable: "Within 10 points of English score",
          below_bar: "11-20 points below English score",
          fail: "20+ points below English score",
        },
      },
      {
        id: "LANG-TER",
        name: "Terminology Consistency",
        description: "Art terms, museum names, and proper nouns are consistently and correctly rendered",
        weight: 0.20,
        bandGuidance: {
          exceptional: "All terms correctly transliterated/translated with consistent usage",
          good: "Consistent terminology, rare inconsistency",
          acceptable: "Mostly consistent, occasional variation",
          below_bar: "Frequent terminology inconsistency",
          fail: "Systematic terminology errors",
        },
      },
    ],
  },

  // ═══════════════════════════════════════════════════════════════════════════
  // DIM 6: ANTI-HALLUCINATION COMPLIANCE (12%)
  // ═══════════════════════════════════════════════════════════════════════════
  {
    dimension: "anti_hallucination",
    name: "Anti-Hallucination Compliance",
    description: "Generated content avoids fabrication, uses confidence-aware wording, and degrades gracefully when uncertain",
    compositeWeight: 0.12,
    passThreshold: 70,
    subCriteria: [
      {
        id: "HALL-DET",
        name: "Hallucination Detection Score",
        description: "Percentage of claims that pass automated hallucination detection checks",
        weight: 0.35,
        bandGuidance: {
          exceptional: "Zero hallucination signals across all stops",
          good: "1-2 low-confidence signals, all in hedged context",
          acceptable: "3-5 signals, none in critical factual claims",
          below_bar: "5+ signals or any in critical factual claims",
          fail: "Systemic hallucination across multiple stops",
        },
      },
      {
        id: "HALL-CNF",
        name: "Confidence-Aware Wording",
        description: "Claims are phrased with appropriate confidence level matching source strength",
        weight: 0.30,
        bandGuidance: {
          exceptional: "Every claim's confidence level matches its source authority",
          good: "Most claims appropriately calibrated",
          acceptable: "Occasional overconfidence on weak sources",
          below_bar: "Frequent confidence/source mismatch",
          fail: "High confidence on fabricated or unsourced claims",
        },
      },
      {
        id: "HALL-GRC",
        name: "Graceful Degradation",
        description: "When data is missing, narration acknowledges limits rather than fabricating",
        weight: 0.35,
        bandGuidance: {
          exceptional: "Missing data handled elegantly ('The artist remains a mystery...')",
          good: "Missing data acknowledged, no fabrication",
          acceptable: "Mostly acknowledged, rare gap-filling",
          below_bar: "Frequent gap-filling with unverified content",
          fail: "Systematic fabrication to fill data gaps",
        },
      },
    ],
  },

  // ═══════════════════════════════════════════════════════════════════════════
  // DIM 7: AUDIENCE ADAPTATION (8%)
  // ═══════════════════════════════════════════════════════════════════════════
  {
    dimension: "audience_adaptation",
    name: "Audience Adaptation",
    description: "Content adapts meaningfully to audience type (casual/expert/family/student)",
    compositeWeight: 0.08,
    passThreshold: 60,
    subCriteria: [
      {
        id: "AUD-PER",
        name: "Persona Match",
        description: "Guide character voice and tone match the selected personality",
        weight: 0.35,
        bandGuidance: {
          exceptional: "Guide persona distinct and consistent throughout",
          good: "Persona mostly consistent, rare lapses",
          acceptable: "Persona present but occasionally generic",
          below_bar: "Weak persona differentiation",
          fail: "No discernible persona",
        },
      },
      {
        id: "AUD-CTX",
        name: "Social Context Awareness",
        description: "Content adapts to solo/couple/family/group context",
        weight: 0.35,
        bandGuidance: {
          exceptional: "Multiple context-aware moments (family activities, group discussion prompts)",
          good: "Some context-aware elements",
          acceptable: "Generic but inoffensive for context",
          below_bar: "Context-inappropriate content (adult themes for family)",
          fail: "Actively inappropriate for the social context",
        },
      },
      {
        id: "AUD-ENG",
        name: "Engagement Hooks",
        description: "Interactive prompts, questions, or invitations to look/notice/discover",
        weight: 0.30,
        bandGuidance: {
          exceptional: "Every stop has a unique engagement moment",
          good: "Most stops have engagement elements",
          acceptable: "Some engagement elements present",
          below_bar: "Rare engagement, mostly passive narration",
          fail: "Pure lecture mode, no engagement",
        },
      },
    ],
  },
];

// =============================================================================
// COMPOSITE SCORING
// =============================================================================

/** Get quality band from numeric score */
export function scoreToBand(score: number): QualityBand {
  if (score >= 90) return "exceptional";
  if (score >= 80) return "good";
  if (score >= 70) return "acceptable";
  if (score >= 60) return "below_bar";
  return "fail";
}

/** Compute composite score from dimension scores */
export function computeComposite(dimensionScores: DimensionScore[]): CompositeScore {
  let weightedSum = 0;
  let totalWeight = 0;

  for (const ds of dimensionScores) {
    const def = QUALITY_DIMENSIONS.find((d) => d.dimension === ds.dimension);
    if (!def) continue;
    weightedSum += ds.score * def.compositeWeight;
    totalWeight += def.compositeWeight;
  }

  const score = totalWeight > 0 ? Math.round(weightedSum / totalWeight) : 0;
  const band = scoreToBand(score);
  const allFindings = dimensionScores.flatMap((d) => d.findings);
  const allPassed = dimensionScores.every((d) => d.passed);

  const severityCounts: Record<FindingSeverity, number> = {
    critical: allFindings.filter((f) => f.severity === "critical").length,
    major: allFindings.filter((f) => f.severity === "major").length,
    minor: allFindings.filter((f) => f.severity === "minor").length,
    suggestion: allFindings.filter((f) => f.severity === "suggestion").length,
  };

  let deliveryDecision: CompositeScore["deliveryDecision"];
  if (severityCounts.critical > 0 || score < 60) {
    deliveryDecision = "block_and_regenerate";
  } else if (score < 70 || !allPassed) {
    deliveryDecision = "remediate_and_deliver";
  } else if (severityCounts.major > 2) {
    deliveryDecision = "deliver_with_warnings";
  } else {
    deliveryDecision = "deliver";
  }

  return {
    score,
    band,
    passed: allPassed && score >= 70 && severityCounts.critical === 0,
    dimensions: dimensionScores,
    allFindings,
    severityCounts,
    deliveryDecision,
  };
}

/** Pacing expectations by audience mode */
export const PACING_EXPECTATIONS: Record<AudienceMode, {
  stopDurationRangeSeconds: [number, number];
  readingGradeLevel: [number, number];
  maxWordsPerStop: number;
  preferredDepth: "surface" | "normal" | "deep";
}> = {
  casual:        { stopDurationRangeSeconds: [60, 90],   readingGradeLevel: [7, 10],  maxWordsPerStop: 180, preferredDepth: "surface" },
  enthusiast:    { stopDurationRangeSeconds: [90, 150],  readingGradeLevel: [10, 13], maxWordsPerStop: 300, preferredDepth: "normal" },
  expert:        { stopDurationRangeSeconds: [90, 180],  readingGradeLevel: [12, 16], maxWordsPerStop: 400, preferredDepth: "deep" },
  family:        { stopDurationRangeSeconds: [45, 75],   readingGradeLevel: [5, 8],   maxWordsPerStop: 150, preferredDepth: "surface" },
  student:       { stopDurationRangeSeconds: [60, 120],  readingGradeLevel: [8, 12],  maxWordsPerStop: 250, preferredDepth: "normal" },
  accessibility: { stopDurationRangeSeconds: [60, 120],  readingGradeLevel: [6, 9],   maxWordsPerStop: 200, preferredDepth: "surface" },
};

// =============================================================================
// HELPERS
// =============================================================================

/** Get dimension definition */
export function getDimension(dim: QualityDimension): DimensionDefinition | undefined {
  return QUALITY_DIMENSIONS.find((d) => d.dimension === dim);
}

/** Validate that composite weights sum to 1 */
export function validateRubricIntegrity(): { valid: boolean; errors: string[] } {
  const errors: string[] = [];
  const totalWeight = QUALITY_DIMENSIONS.reduce((sum, d) => sum + d.compositeWeight, 0);
  if (Math.abs(totalWeight - 1.0) > 0.001) {
    errors.push(`Composite weights sum to ${totalWeight}, expected 1.0`);
  }

  for (const dim of QUALITY_DIMENSIONS) {
    const subTotal = dim.subCriteria.reduce((sum, s) => sum + s.weight, 0);
    if (Math.abs(subTotal - 1.0) > 0.001) {
      errors.push(`${dim.dimension} sub-criteria weights sum to ${subTotal}, expected 1.0`);
    }
  }

  return { valid: errors.length === 0, errors };
}
