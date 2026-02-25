/**
 * =============================================================================
 * USER BEHAVIOR INTELLIGENCE
 * =============================================================================
 *
 * Understands visitor patterns and predicts outcomes using simple heuristics:
 *
 *   1. VISITOR PATTERNS — When, how, and what visitors do
 *   2. PREDICTIVE MODELS — Duration, engagement, drop-off risk
 *   3. COHORT ANALYSIS — Compare segments for insights
 *   4. INTERVENTION ENGINE — Trigger actions when drop-off risk is high
 *
 * No ML required — statistical heuristics built on engagement signals.
 * All data is anonymized. No PII.
 * =============================================================================
 */

// =============================================================================
// TYPES
// =============================================================================

export interface VisitorPattern {
  avgStartHour: number;
  peakStartHour: number;
  avgTimeToStartSec: number;
  avgTourDurationSec: number;
  firstTimerCompletionRate: number;
  returnerCompletionRate: number;
  socialModeEngagement: Record<string, number>;
  preferenceCompletionCorrelations: PreferenceCorrelation[];
}

export interface PreferenceCorrelation {
  preference: string;
  value: string;
  completionRate: number;
  sampleSize: number;
}

export interface DurationPrediction {
  predictedDurationSec: number;
  confidence: "low" | "medium" | "high";
  basedOn: string;
}

export interface EngagementPrediction {
  stopIndex: number;
  stopTitle: string;
  predictedEngagement: "high" | "medium" | "low";
  reason: string;
}

export interface DropOffPrediction {
  risk: "low" | "medium" | "high";
  riskScore: number;
  signals: string[];
  suggestedIntervention: string | null;
}

export interface CohortComparison {
  cohortA: CohortSummary;
  cohortB: CohortSummary;
  winningCohort: "A" | "B" | "tie";
  differencePoints: number;
  insight: string;
}

export interface CohortSummary {
  label: string;
  sampleSize: number;
  avgCompletionRate: number;
  avgSatisfaction: number;
  avgDurationSec: number;
}

export interface Intervention {
  type: "encouragement" | "shorten" | "suggest_break" | "change_pace";
  message: string;
  triggerAt: string;
}

export interface VisitorSession {
  visitorId: string;
  isFirstTime: boolean;
  socialMode: "solo" | "couple" | "group" | "field_trip";
  guideCharacter: string;
  startHour: number;
  timeToStartSec: number;
  preferences: Record<string, string>;
  stopsCompleted: number;
  totalStops: number;
  currentStopEngagement: StopSignals;
}

export interface StopSignals {
  audioCompletionPct: number;
  timeSpentSec: number;
  expectedTimeSec: number;
  skippedPrevious: boolean;
  askedQuestion: boolean;
}

// =============================================================================
// 1. VISITOR PATTERNS
// =============================================================================

export function analyzeVisitorPatterns(
  sessions: Array<{
    startHour: number;
    timeToStartSec: number;
    tourDurationSec: number;
    isFirstTime: boolean;
    completionRate: number;
    socialMode: string;
    satisfaction: number;
    preferences: Record<string, string>;
  }>,
): VisitorPattern {
  if (sessions.length === 0) {
    return {
      avgStartHour: 12,
      peakStartHour: 11,
      avgTimeToStartSec: 30,
      avgTourDurationSec: 0,
      firstTimerCompletionRate: 0,
      returnerCompletionRate: 0,
      socialModeEngagement: {},
      preferenceCompletionCorrelations: [],
    };
  }

  const avgStartHour = Math.round(
    sessions.reduce((s, v) => s + v.startHour, 0) / sessions.length,
  );

  const hourCounts = new Map<number, number>();
  for (const s of sessions) {
    hourCounts.set(s.startHour, (hourCounts.get(s.startHour) || 0) + 1);
  }
  const peakStartHour = [...hourCounts.entries()]
    .sort((a, b) => b[1] - a[1])[0]?.[0] ?? 12;

  const avgTimeToStart = Math.round(
    sessions.reduce((s, v) => s + v.timeToStartSec, 0) / sessions.length,
  );

  const avgDuration = Math.round(
    sessions.reduce((s, v) => s + v.tourDurationSec, 0) / sessions.length,
  );

  const firstTimers = sessions.filter((s) => s.isFirstTime);
  const returners = sessions.filter((s) => !s.isFirstTime);

  const firstTimerRate = firstTimers.length > 0
    ? Math.round(firstTimers.reduce((s, v) => s + v.completionRate, 0) / firstTimers.length)
    : 0;
  const returnerRate = returners.length > 0
    ? Math.round(returners.reduce((s, v) => s + v.completionRate, 0) / returners.length)
    : 0;

  const socialModes = new Map<string, { sum: number; count: number }>();
  for (const s of sessions) {
    const entry = socialModes.get(s.socialMode) || { sum: 0, count: 0 };
    entry.sum += s.completionRate;
    entry.count++;
    socialModes.set(s.socialMode, entry);
  }
  const socialModeEngagement: Record<string, number> = {};
  for (const [mode, data] of socialModes) {
    socialModeEngagement[mode] = Math.round(data.sum / data.count);
  }

  const prefCorrelations = computePreferenceCorrelations(sessions);

  return {
    avgStartHour,
    peakStartHour,
    avgTimeToStartSec: avgTimeToStart,
    avgTourDurationSec: avgDuration,
    firstTimerCompletionRate: firstTimerRate,
    returnerCompletionRate: returnerRate,
    socialModeEngagement,
    preferenceCompletionCorrelations: prefCorrelations,
  };
}

function computePreferenceCorrelations(
  sessions: Array<{ preferences: Record<string, string>; completionRate: number }>,
): PreferenceCorrelation[] {
  const buckets = new Map<string, { sum: number; count: number }>();

  for (const s of sessions) {
    for (const [key, value] of Object.entries(s.preferences)) {
      const label = `${key}=${value}`;
      const entry = buckets.get(label) || { sum: 0, count: 0 };
      entry.sum += s.completionRate;
      entry.count++;
      buckets.set(label, entry);
    }
  }

  return [...buckets.entries()]
    .filter(([, data]) => data.count >= 5)
    .map(([label, data]) => {
      const [preference, value] = label.split("=");
      return {
        preference,
        value,
        completionRate: Math.round(data.sum / data.count),
        sampleSize: data.count,
      };
    })
    .sort((a, b) => b.completionRate - a.completionRate);
}

// =============================================================================
// 2. PREDICTIVE MODELS (Simple Heuristics)
// =============================================================================

export function predictDuration(session: VisitorSession): DurationPrediction {
  let baseSec = 45 * 60;
  let confidence: DurationPrediction["confidence"] = "medium";
  const reasons: string[] = [];

  if (session.socialMode === "group" || session.socialMode === "field_trip") {
    baseSec *= 1.3;
    reasons.push("group mode adds ~30%");
  } else if (session.socialMode === "couple") {
    baseSec *= 1.1;
    reasons.push("couple mode adds ~10%");
  }

  if (session.isFirstTime) {
    baseSec *= 1.15;
    reasons.push("first-timers take ~15% longer");
  }

  if (session.totalStops <= 6) {
    baseSec *= 0.6;
    reasons.push("short tour (≤6 stops)");
  } else if (session.totalStops >= 10) {
    baseSec *= 1.2;
    reasons.push("long tour (≥10 stops)");
  }

  if (session.startHour >= 16) {
    baseSec *= 0.85;
    confidence = "medium";
    reasons.push("late start → shorter visit");
  }

  return {
    predictedDurationSec: Math.round(baseSec),
    confidence,
    basedOn: reasons.join("; ") || "default estimate",
  };
}

export function predictStopEngagement(
  stopIndex: number,
  stopTitle: string,
  totalStops: number,
  session: VisitorSession,
): EngagementPrediction {
  const position = stopIndex / Math.max(1, totalStops - 1);
  let predicted: EngagementPrediction["predictedEngagement"] = "medium";
  let reason: string;

  if (position <= 0.15) {
    predicted = "high";
    reason = "Early stops get highest attention (novelty effect)";
  } else if (position >= 0.85) {
    if (session.stopsCompleted >= totalStops - 2) {
      predicted = "high";
      reason = "Visitors who reach the end are highly engaged";
    } else {
      predicted = "low";
      reason = "Tour fatigue typical for late stops";
    }
  } else if (position >= 0.5 && position < 0.75) {
    predicted = "medium";
    reason = "Mid-tour engagement is typically moderate";
  } else {
    predicted = "medium";
    reason = "Standard engagement expected";
  }

  if (session.currentStopEngagement.skippedPrevious) {
    if (predicted === "high") predicted = "medium";
    else predicted = "low";
    reason += " (adjusted down: previous stop was skipped)";
  }

  return { stopIndex, stopTitle, predictedEngagement: predicted, reason };
}

// =============================================================================
// 3. DROP-OFF RISK PREDICTION
// =============================================================================

export function predictDropOffRisk(session: VisitorSession): DropOffPrediction {
  let riskScore = 0;
  const signals: string[] = [];

  const progress = session.totalStops > 0
    ? session.stopsCompleted / session.totalStops
    : 0;

  if (session.currentStopEngagement.audioCompletionPct < 30 && session.stopsCompleted > 1) {
    riskScore += 30;
    signals.push("Low audio completion at current stop");
  }

  if (session.currentStopEngagement.skippedPrevious) {
    riskScore += 25;
    signals.push("Skipped previous stop");
  }

  if (session.currentStopEngagement.timeSpentSec < session.currentStopEngagement.expectedTimeSec * 0.3) {
    riskScore += 20;
    signals.push("Spending much less time than expected");
  }

  if (progress >= 0.3 && progress <= 0.5 && !session.currentStopEngagement.askedQuestion) {
    riskScore += 10;
    signals.push("Mid-tour disengagement zone");
  }

  if (session.isFirstTime && progress < 0.3) {
    riskScore += 10;
    signals.push("First-time visitor still in early exploration");
  }

  const risk: DropOffPrediction["risk"] = riskScore >= 50 ? "high" : riskScore >= 25 ? "medium" : "low";

  let suggestedIntervention: string | null = null;
  if (risk === "high") {
    suggestedIntervention = selectIntervention(signals).message;
  }

  return { risk, riskScore: Math.min(100, riskScore), signals, suggestedIntervention };
}

function selectIntervention(signals: string[]): Intervention {
  if (signals.some((s) => s.includes("audio completion"))) {
    return {
      type: "shorten",
      message: "Would you like me to keep things shorter? I can give you the highlights.",
      triggerAt: "current_stop_end",
    };
  }
  if (signals.some((s) => s.includes("Skipped"))) {
    return {
      type: "change_pace",
      message: "Let me switch things up — the next piece has a fascinating story.",
      triggerAt: "next_stop_start",
    };
  }
  return {
    type: "encouragement",
    message: "You're doing great! Just a few more amazing pieces to see.",
    triggerAt: "walking_transition",
  };
}

// =============================================================================
// 4. COHORT ANALYSIS
// =============================================================================

export function compareCohorts(
  labelA: string,
  dataA: Array<{ completionRate: number; satisfaction: number; durationSec: number }>,
  labelB: string,
  dataB: Array<{ completionRate: number; satisfaction: number; durationSec: number }>,
): CohortComparison {
  const summaryA = summarizeCohort(labelA, dataA);
  const summaryB = summarizeCohort(labelB, dataB);

  const diff = summaryA.avgCompletionRate - summaryB.avgCompletionRate;
  const winning: "A" | "B" | "tie" = Math.abs(diff) < 3 ? "tie" : diff > 0 ? "A" : "B";

  const winLabel = winning === "A" ? labelA : winning === "B" ? labelB : "neither";
  const insight = winning === "tie"
    ? `"${labelA}" and "${labelB}" perform similarly (${summaryA.avgCompletionRate}% vs ${summaryB.avgCompletionRate}%)`
    : `"${winLabel}" has ${Math.abs(diff)} percentage points higher completion rate`;

  return {
    cohortA: summaryA,
    cohortB: summaryB,
    winningCohort: winning,
    differencePoints: Math.round(Math.abs(diff)),
    insight,
  };
}

function summarizeCohort(
  label: string,
  data: Array<{ completionRate: number; satisfaction: number; durationSec: number }>,
): CohortSummary {
  if (data.length === 0) {
    return { label, sampleSize: 0, avgCompletionRate: 0, avgSatisfaction: 0, avgDurationSec: 0 };
  }
  return {
    label,
    sampleSize: data.length,
    avgCompletionRate: Math.round(data.reduce((s, d) => s + d.completionRate, 0) / data.length),
    avgSatisfaction: Math.round((data.reduce((s, d) => s + d.satisfaction, 0) / data.length) * 10) / 10,
    avgDurationSec: Math.round(data.reduce((s, d) => s + d.durationSec, 0) / data.length),
  };
}
