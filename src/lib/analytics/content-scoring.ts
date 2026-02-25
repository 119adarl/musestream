/**
 * =============================================================================
 * CONTENT QUALITY SCORING
 * =============================================================================
 *
 * Scores every generated narration script (0-100) based on:
 *   - Humanity check (natural speech markers)
 *   - Variation (no repetition)
 *   - Pacing compliance (word count per phase)
 *   - Fact verification (grounding quality)
 *   - Reading level appropriateness
 *   - Emotional arc compliance
 *   - Word count within range
 *
 * Tracks quality over time and generates alerts when quality drops.
 * =============================================================================
 */

// =============================================================================
// TYPES
// =============================================================================

export interface ContentScore {
  /** Overall score 0-100 */
  overall: number;
  /** Sub-scores by category */
  breakdown: ScoreBreakdown;
  /** Timestamp of scoring */
  scoredAt: string;
  /** Museum this content was generated for */
  museumId: string;
  /** Stop title */
  stopTitle: string;
  /** Warning flags */
  warnings: string[];
}

export interface ScoreBreakdown {
  humanity: number;
  variation: number;
  pacing: number;
  factVerification: number;
  readingLevel: number;
  emotionalArc: number;
  wordCount: number;
}

export interface ScriptInput {
  text: string;
  wordCount: number;
  readingGradeLevel: number;
  pacingPhase: "opening" | "middle" | "closing";
  hasConversationalStarters: boolean;
  hasDirectAddress: boolean;
  hasEmotionalLanguage: boolean;
  hasPauseMarkers: boolean;
  hasVariedSentenceLengths: boolean;
  uniqueWordsRatio: number;
  factCount: number;
  citedFactCount: number;
  emotionalTone: string;
  backReferences: string[];
}

export interface QualityTrend {
  museumId: string;
  period: string;
  avgScore: number;
  scoreCount: number;
  trend: "improving" | "stable" | "declining";
  trendMagnitude: number;
}

export interface QualityAlert {
  type: "museum_quality_low" | "overall_quality_drop" | "pacing_failure";
  severity: "warning" | "critical";
  museumId: string | null;
  message: string;
  avgScore: number;
  threshold: number;
  createdAt: string;
}

// =============================================================================
// SCORING WEIGHTS
// =============================================================================

const WEIGHTS: Record<keyof ScoreBreakdown, number> = {
  humanity: 0.20,
  variation: 0.10,
  pacing: 0.20,
  factVerification: 0.15,
  readingLevel: 0.10,
  emotionalArc: 0.15,
  wordCount: 0.10,
};

// =============================================================================
// WORD COUNT RANGES BY PACING PHASE
// =============================================================================

const WORD_RANGES: Record<string, { min: number; max: number }> = {
  opening: { min: 60, max: 120 },
  middle: { min: 100, max: 250 },
  closing: { min: 80, max: 200 },
};

// =============================================================================
// SCORING FUNCTIONS
// =============================================================================

export function scoreContent(input: ScriptInput, museumId: string, stopTitle: string): ContentScore {
  const breakdown = computeBreakdown(input);
  const overall = computeOverall(breakdown);
  const warnings = computeWarnings(input, breakdown);

  return {
    overall,
    breakdown,
    scoredAt: new Date().toISOString(),
    museumId,
    stopTitle,
    warnings,
  };
}

function computeBreakdown(input: ScriptInput): ScoreBreakdown {
  return {
    humanity: scoreHumanity(input),
    variation: scoreVariation(input),
    pacing: scorePacing(input),
    factVerification: scoreFactVerification(input),
    readingLevel: scoreReadingLevel(input),
    emotionalArc: scoreEmotionalArc(input),
    wordCount: scoreWordCount(input),
  };
}

function computeOverall(breakdown: ScoreBreakdown): number {
  let total = 0;
  for (const [key, weight] of Object.entries(WEIGHTS)) {
    total += breakdown[key as keyof ScoreBreakdown] * weight;
  }
  return Math.round(total);
}

function scoreHumanity(input: ScriptInput): number {
  let score = 0;
  const checks = [
    input.hasConversationalStarters,
    input.hasDirectAddress,
    input.hasEmotionalLanguage,
    input.hasPauseMarkers,
    input.hasVariedSentenceLengths,
  ];
  const passCount = checks.filter(Boolean).length;
  score = Math.round((passCount / checks.length) * 100);
  return score;
}

function scoreVariation(input: ScriptInput): number {
  const ratio = input.uniqueWordsRatio;
  if (ratio >= 0.6) return 100;
  if (ratio >= 0.4) return 70;
  if (ratio >= 0.3) return 50;
  return 30;
}

function scorePacing(input: ScriptInput): number {
  const range = WORD_RANGES[input.pacingPhase];
  if (!range) return 50;

  if (input.wordCount >= range.min && input.wordCount <= range.max) {
    return 100;
  }

  const distanceFromRange = input.wordCount < range.min
    ? range.min - input.wordCount
    : input.wordCount - range.max;
  const penalty = Math.min(50, distanceFromRange * 2);
  return Math.max(0, 100 - penalty);
}

function scoreFactVerification(input: ScriptInput): number {
  if (input.factCount === 0) return 100;
  const ratio = input.citedFactCount / input.factCount;
  return Math.round(ratio * 100);
}

function scoreReadingLevel(input: ScriptInput): number {
  const level = input.readingGradeLevel;
  if (level >= 6 && level <= 10) return 100;
  if (level >= 4 && level <= 12) return 80;
  if (level < 4) return 60;
  return Math.max(0, 100 - (level - 12) * 10);
}

function scoreEmotionalArc(input: ScriptInput): number {
  let score = 50;

  if (input.hasEmotionalLanguage) score += 20;

  if (input.pacingPhase === "closing" && input.backReferences.length > 0) {
    score += 30;
  } else if (input.pacingPhase === "closing") {
    score -= 10;
  }

  if (input.emotionalTone && input.emotionalTone !== "neutral") {
    score += 10;
  }

  return Math.min(100, Math.max(0, score));
}

function scoreWordCount(input: ScriptInput): number {
  const range = WORD_RANGES[input.pacingPhase];
  if (!range) return 50;

  if (input.wordCount >= range.min && input.wordCount <= range.max) return 100;
  if (input.wordCount < range.min) {
    const deficit = range.min - input.wordCount;
    return Math.max(0, 100 - deficit * 3);
  }
  const excess = input.wordCount - range.max;
  return Math.max(0, 100 - excess * 2);
}

function computeWarnings(input: ScriptInput, breakdown: ScoreBreakdown): string[] {
  const warnings: string[] = [];

  if (breakdown.humanity < 50) {
    warnings.push("Low humanity score — narration may sound robotic");
  }
  if (breakdown.pacing < 50) {
    warnings.push(`Word count ${input.wordCount} is outside range for ${input.pacingPhase} phase`);
  }
  if (breakdown.factVerification < 50) {
    warnings.push("Many facts are uncited — check grounding");
  }
  if (breakdown.readingLevel < 60) {
    warnings.push(`Reading level (grade ${input.readingGradeLevel}) may be too high or low`);
  }

  return warnings;
}

// =============================================================================
// QUALITY TREND TRACKING
// =============================================================================

export function computeQualityTrend(
  museumId: string,
  scores: ContentScore[],
  periodLabel: string = "7d",
): QualityTrend {
  if (scores.length === 0) {
    return {
      museumId,
      period: periodLabel,
      avgScore: 0,
      scoreCount: 0,
      trend: "stable",
      trendMagnitude: 0,
    };
  }

  const avg = Math.round(scores.reduce((s, c) => s + c.overall, 0) / scores.length);
  const midpoint = Math.floor(scores.length / 2);
  const firstHalf = scores.slice(0, midpoint);
  const secondHalf = scores.slice(midpoint);

  const firstAvg = firstHalf.length > 0
    ? firstHalf.reduce((s, c) => s + c.overall, 0) / firstHalf.length
    : avg;
  const secondAvg = secondHalf.length > 0
    ? secondHalf.reduce((s, c) => s + c.overall, 0) / secondHalf.length
    : avg;

  const diff = secondAvg - firstAvg;
  let trend: QualityTrend["trend"] = "stable";
  if (diff > 5) trend = "improving";
  else if (diff < -5) trend = "declining";

  return {
    museumId,
    period: periodLabel,
    avgScore: avg,
    scoreCount: scores.length,
    trend,
    trendMagnitude: Math.round(Math.abs(diff) * 10) / 10,
  };
}

// =============================================================================
// QUALITY ALERTS
// =============================================================================

export function checkQualityAlerts(
  scores: ContentScore[],
  threshold: number = 70,
): QualityAlert[] {
  const alerts: QualityAlert[] = [];

  if (scores.length === 0) return alerts;

  const overallAvg = Math.round(scores.reduce((s, c) => s + c.overall, 0) / scores.length);
  if (overallAvg < threshold) {
    alerts.push({
      type: "overall_quality_drop",
      severity: overallAvg < 50 ? "critical" : "warning",
      museumId: null,
      message: `Overall content quality dropped to ${overallAvg} (threshold: ${threshold})`,
      avgScore: overallAvg,
      threshold,
      createdAt: new Date().toISOString(),
    });
  }

  const byMuseum = new Map<string, ContentScore[]>();
  for (const score of scores) {
    const list = byMuseum.get(score.museumId) || [];
    list.push(score);
    byMuseum.set(score.museumId, list);
  }

  for (const [museumId, museumScores] of byMuseum) {
    const museumAvg = Math.round(
      museumScores.reduce((s, c) => s + c.overall, 0) / museumScores.length,
    );
    if (museumAvg < threshold) {
      alerts.push({
        type: "museum_quality_low",
        severity: museumAvg < 50 ? "critical" : "warning",
        museumId,
        message: `Museum "${museumId}" content quality is ${museumAvg} (threshold: ${threshold})`,
        avgScore: museumAvg,
        threshold,
        createdAt: new Date().toISOString(),
      });
    }
  }

  return alerts;
}
