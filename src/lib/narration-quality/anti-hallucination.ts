/**
 * =============================================================================
 * ANTI-HALLUCINATION — Policies + confidence-aware wording engine
 * =============================================================================
 *
 * Three pillars:
 *
 *   1. DETECTION    — Pattern-based + heuristic hallucination detector
 *   2. PREVENTION   — Prompt constraints and generation policies
 *   3. MITIGATION   — Confidence-aware rewording when uncertainty is detected
 *
 * Hallucination taxonomy:
 *   - Fabricated specifics (gallery numbers, prices, visitor counts)
 *   - Invented attributions (wrong artist, wrong date)
 *   - False authority (claiming consensus where none exists)
 *   - Temporal confusion (anachronistic claims)
 *   - Over-extrapolation (dramatic interpretations without basis)
 *
 * Confidence levels:
 *   HIGH (0.9+)  — Curator-verified fact, museum database match
 *   MEDIUM (0.6-0.9) — Plausible from context, not verified
 *   LOW (0.3-0.6) — Speculative, requires hedging
 *   VERY LOW (<0.3) — Should be omitted or heavily hedged
 *
 * =============================================================================
 */

// =============================================================================
// TYPES
// =============================================================================

export type HallucinationType =
  | "fabricated_specific"
  | "invented_attribution"
  | "false_authority"
  | "temporal_confusion"
  | "over_extrapolation"
  | "unsourced_statistic"
  | "fabricated_location";

export type ConfidenceLevel = "high" | "medium" | "low" | "very_low";

export interface HallucinationSignal {
  /** Type of hallucination */
  type: HallucinationType;
  /** The text that triggered the signal */
  evidence: string;
  /** Which stop */
  stopIndex: number;
  /** Confidence that this IS a hallucination (higher = more likely fabricated) */
  hallucinationConfidence: number;
  /** Suggested rewrite */
  suggestedRewrite: string;
  /** Severity */
  severity: "critical" | "high" | "medium" | "low";
}

export interface HallucinationReport {
  /** Total signals found */
  totalSignals: number;
  /** Signals by type */
  byType: Record<HallucinationType, number>;
  /** Signals by stop */
  byStop: Map<number, HallucinationSignal[]>;
  /** All signals */
  signals: HallucinationSignal[];
  /** Overall hallucination risk score (0-100, lower = better) */
  riskScore: number;
  /** Pass/fail */
  passed: boolean;
}

export interface ConfidenceAnnotation {
  /** The claim text */
  claim: string;
  /** Confidence level */
  level: ConfidenceLevel;
  /** Numeric confidence (0-1) */
  score: number;
  /** Source type backing this claim */
  source: "museum_db" | "curator_verified" | "catalog" | "general_knowledge" | "inferred" | "generated";
  /** Whether the wording already reflects appropriate confidence */
  wordingAppropriate: boolean;
  /** Suggested rewording if confidence is low */
  suggestedWording?: string;
}

export interface AntiHallucinationPolicy {
  /** Policy ID */
  id: string;
  /** Policy name */
  name: string;
  /** What it prevents */
  description: string;
  /** Detection patterns */
  detectionPatterns: RegExp[];
  /** Auto-fixable? */
  autoFixable: boolean;
  /** Fix strategy */
  fixStrategy: string;
  /** Priority */
  priority: "critical" | "high" | "medium";
}

// =============================================================================
// DETECTION PATTERNS
// =============================================================================

const DETECTION_RULES: Array<{
  type: HallucinationType;
  patterns: RegExp[];
  severity: HallucinationSignal["severity"];
  rewriteTemplate: (match: string) => string;
}> = [
  {
    type: "fabricated_specific",
    patterns: [
      /\b(exactly|precisely)\s+\d[\d,]*\b/gi,
      /\$\d[\d,]*(\.\d{2})?\s+(million|billion|thousand)/gi,
      /\b\d[\d,]*\s+visitors?\s+(per|each|every)\s+(year|month|day)\b/gi,
    ],
    severity: "high",
    rewriteTemplate: (match) => `[Remove or hedge: "${match.slice(0, 40)}..."]`,
  },
  {
    type: "fabricated_location",
    patterns: [
      /\b(room|gallery|hall)\s+\d{3,}\b/gi,
      /\b(wing|floor|level)\s+\d{2,}\b/gi,
    ],
    severity: "critical",
    rewriteTemplate: (match) => `this section of the museum`,
  },
  {
    type: "false_authority",
    patterns: [
      /\bwithout (a )?doubt\b/gi,
      /\bthe definitive\b/gi,
      /\bwithout question\b/gi,
      /\bundeniably\b/gi,
      /\bunquestionably\b/gi,
      /\bthe only (surviving|remaining|known)\b/gi,
    ],
    severity: "medium",
    rewriteTemplate: (match) => match
      .replace(/without (a )?doubt/gi, "many scholars believe")
      .replace(/the definitive/gi, "widely regarded as a significant")
      .replace(/without question/gi, "it is widely accepted that")
      .replace(/undeniably/gi, "remarkably")
      .replace(/unquestionably/gi, "notably")
      .replace(/the only (surviving|remaining|known)/gi, "one of the few $1"),
  },
  {
    type: "unsourced_statistic",
    patterns: [
      /\b(studies show|research proves|scientists confirm|experts agree)\b/gi,
      /\b\d{1,2}%\s+of\s+(all|most|many)\b/gi,
    ],
    severity: "high",
    rewriteTemplate: (match) => match
      .replace(/studies show/gi, "some research suggests")
      .replace(/research proves/gi, "scholarly work indicates")
      .replace(/scientists confirm/gi, "researchers have explored")
      .replace(/experts agree/gi, "many experts suggest"),
  },
  {
    type: "temporal_confusion",
    patterns: [
      /\b(in|during|around)\s+\d{4}\s+(the artist|they|he|she)\s+(created|painted|sculpted|built)\b/gi,
    ],
    severity: "medium",
    rewriteTemplate: (match) => match, // Needs contextual verification
  },
  {
    type: "over_extrapolation",
    patterns: [
      /\b(clearly|obviously|certainly)\s+(intended|meant|wanted|designed)\b/gi,
      /\bthe artist (must have|certainly|obviously) (felt|experienced|known)\b/gi,
    ],
    severity: "low",
    rewriteTemplate: (match) => match
      .replace(/clearly (intended|meant)/gi, "may have $1")
      .replace(/obviously (intended|meant)/gi, "possibly $1")
      .replace(/certainly (intended|meant)/gi, "likely $1")
      .replace(/must have (felt|experienced)/gi, "perhaps $1")
      .replace(/certainly (felt|experienced)/gi, "may have $1")
      .replace(/obviously (known|felt)/gi, "possibly $1"),
  },
];

// =============================================================================
// CONFIDENCE-AWARE WORDING
// =============================================================================

const CONFIDENCE_WORDING: Record<ConfidenceLevel, {
  prefixes: string[];
  connectors: string[];
  qualifiers: string[];
}> = {
  high: {
    prefixes: ["", "In fact,", "Notably,"],
    connectors: ["is", "was", "represents"],
    qualifiers: [],
  },
  medium: {
    prefixes: ["According to art historians,", "It is widely believed that", "Evidence suggests"],
    connectors: ["is thought to be", "is widely considered", "appears to be"],
    qualifiers: ["widely", "generally", "commonly"],
  },
  low: {
    prefixes: ["Some scholars suggest", "One interpretation holds that", "It has been proposed that"],
    connectors: ["may be", "might represent", "could suggest"],
    qualifiers: ["possibly", "perhaps", "potentially"],
  },
  very_low: {
    prefixes: ["The details remain uncertain, but", "While the evidence is limited,", "Though unconfirmed,"],
    connectors: ["might have been", "is sometimes thought to be", "has been speculatively linked to"],
    qualifiers: ["speculatively", "tentatively", "cautiously"],
  },
};

// =============================================================================
// ANTI-HALLUCINATION POLICIES
// =============================================================================

export const ANTI_HALLUCINATION_POLICIES: AntiHallucinationPolicy[] = [
  {
    id: "AHP-001",
    name: "No Fabricated Locations",
    description: "Never invent gallery numbers, room numbers, or specific floor locations that aren't in the source data",
    detectionPatterns: [/\b(room|gallery|hall)\s+\d{3,}\b/gi],
    autoFixable: true,
    fixStrategy: "Replace with generic location reference ('this section of the museum')",
    priority: "critical",
  },
  {
    id: "AHP-002",
    name: "No Fabricated Statistics",
    description: "Never invent visitor counts, prices, sales figures, or specific numeric claims",
    detectionPatterns: [
      /\b(exactly|precisely)\s+\d[\d,]*\b/gi,
      /\$\d[\d,]*(\.\d{2})?\s+(million|billion|thousand)/gi,
    ],
    autoFixable: true,
    fixStrategy: "Remove the specific number or replace with qualitative description",
    priority: "critical",
  },
  {
    id: "AHP-003",
    name: "No False Certainty",
    description: "Never present uncertain or debated claims as established fact",
    detectionPatterns: [
      /\bwithout (a )?doubt\b/gi,
      /\bundeniably\b/gi,
      /\bunquestionably\b/gi,
    ],
    autoFixable: true,
    fixStrategy: "Replace absolutist language with hedged alternatives",
    priority: "high",
  },
  {
    id: "AHP-004",
    name: "Source-Aware Attribution",
    description: "Attribution claims must match provided data. Unknown artists must be acknowledged, not invented.",
    detectionPatterns: [],
    autoFixable: false,
    fixStrategy: "Cross-reference with museum data. Use 'attributed to' or 'anonymous' when uncertain.",
    priority: "critical",
  },
  {
    id: "AHP-005",
    name: "Graceful Data Gaps",
    description: "When information is missing, acknowledge the gap elegantly rather than fabricating",
    detectionPatterns: [],
    autoFixable: false,
    fixStrategy: "Use curiosity-framing: 'The identity of the artist remains a mystery...'",
    priority: "high",
  },
  {
    id: "AHP-006",
    name: "Confidence-Calibrated Wording",
    description: "Claim wording must match the confidence level of its source",
    detectionPatterns: [],
    autoFixable: true,
    fixStrategy: "Apply confidence-level-appropriate prefixes and qualifiers",
    priority: "high",
  },
];

// =============================================================================
// CORE FUNCTIONS
// =============================================================================

/** Scan a narration text for hallucination signals */
export function detectHallucinations(
  texts: string[],
): HallucinationReport {
  const signals: HallucinationSignal[] = [];
  const byType: Record<HallucinationType, number> = {
    fabricated_specific: 0,
    invented_attribution: 0,
    false_authority: 0,
    temporal_confusion: 0,
    over_extrapolation: 0,
    unsourced_statistic: 0,
    fabricated_location: 0,
  };
  const byStop = new Map<number, HallucinationSignal[]>();

  for (let stopIndex = 0; stopIndex < texts.length; stopIndex++) {
    const text = texts[stopIndex];

    for (const rule of DETECTION_RULES) {
      for (const pattern of rule.patterns) {
        // Reset lastIndex for global patterns
        pattern.lastIndex = 0;
        const matches = text.match(pattern);
        if (matches) {
          for (const match of matches) {
            const signal: HallucinationSignal = {
              type: rule.type,
              evidence: match,
              stopIndex,
              hallucinationConfidence: rule.severity === "critical" ? 0.9 : rule.severity === "high" ? 0.7 : 0.5,
              suggestedRewrite: rule.rewriteTemplate(match),
              severity: rule.severity,
            };

            signals.push(signal);
            byType[rule.type]++;

            if (!byStop.has(stopIndex)) byStop.set(stopIndex, []);
            byStop.get(stopIndex)!.push(signal);
          }
        }
      }
    }
  }

  // Risk score: 0 = no risk, 100 = maximum risk
  const criticalCount = signals.filter((s) => s.severity === "critical").length;
  const highCount = signals.filter((s) => s.severity === "high").length;
  const medCount = signals.filter((s) => s.severity === "medium").length;
  const riskScore = Math.min(100, criticalCount * 25 + highCount * 15 + medCount * 5);

  return {
    totalSignals: signals.length,
    byType,
    byStop,
    signals,
    riskScore,
    passed: criticalCount === 0 && riskScore < 30,
  };
}

/** Annotate claims with confidence levels */
export function annotateConfidence(
  claims: Array<{ text: string; hasSource: boolean; sourceVerified: boolean; hasHedging: boolean }>,
): ConfidenceAnnotation[] {
  return claims.map((claim) => {
    let level: ConfidenceLevel;
    let score: number;
    let source: ConfidenceAnnotation["source"];

    if (claim.sourceVerified) {
      level = "high";
      score = 0.95;
      source = "curator_verified";
    } else if (claim.hasSource) {
      level = "medium";
      score = 0.7;
      source = "museum_db";
    } else if (claim.hasHedging) {
      level = "low";
      score = 0.4;
      source = "inferred";
    } else {
      level = "very_low";
      score = 0.2;
      source = "generated";
    }

    const wording = CONFIDENCE_WORDING[level];
    const wordingAppropriate = (level === "high" && !claim.hasHedging) ||
      (level !== "high" && claim.hasHedging);

    let suggestedWording: string | undefined;
    if (!wordingAppropriate && level !== "high") {
      const prefix = wording.prefixes[Math.floor(Math.random() * wording.prefixes.length)];
      suggestedWording = `${prefix} ${claim.text.charAt(0).toLowerCase()}${claim.text.slice(1)}`;
    }

    return {
      claim: claim.text,
      level,
      score,
      source,
      wordingAppropriate,
      suggestedWording,
    };
  });
}

/** Apply automatic hallucination fixes to a text */
export function autoFixHallucinations(text: string): { fixed: string; changesApplied: number } {
  let result = text;
  let changes = 0;

  for (const rule of DETECTION_RULES) {
    if (!["fabricated_location", "false_authority", "unsourced_statistic", "over_extrapolation"].includes(rule.type)) continue;

    for (const pattern of rule.patterns) {
      pattern.lastIndex = 0;
      let matchCount = 0;
      result = result.replace(pattern, (match) => {
        matchCount++;
        return rule.rewriteTemplate(match);
      });
      changes += matchCount;
    }
  }

  return { fixed: result, changesApplied: changes };
}

/** Get confidence wording templates for a given level */
export function getConfidenceWording(level: ConfidenceLevel): typeof CONFIDENCE_WORDING["high"] {
  return CONFIDENCE_WORDING[level];
}

/** Get all anti-hallucination policies */
export function getPolicies(): AntiHallucinationPolicy[] {
  return ANTI_HALLUCINATION_POLICIES;
}

/** Check if a text violates any critical policies */
export function checkPolicyViolations(text: string): Array<{ policyId: string; match: string }> {
  const violations: Array<{ policyId: string; match: string }> = [];

  for (const policy of ANTI_HALLUCINATION_POLICIES) {
    for (const pattern of policy.detectionPatterns) {
      pattern.lastIndex = 0;
      const matches = text.match(pattern);
      if (matches) {
        for (const match of matches) {
          violations.push({ policyId: policy.id, match });
        }
      }
    }
  }

  return violations;
}
