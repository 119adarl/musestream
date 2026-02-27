/**
 * =============================================================================
 * FEEDBACK LOOP — Turn Analytics INTO Improvements
 * =============================================================================
 *
 *   1. AUTO-FLAG — Detect low-performing content by metrics thresholds
 *   2. VISITOR SUGGESTIONS — Collect, categorize, and queue free-text feedback
 *   3. WEEKLY REPORT — Automated summary of best/worst content + actions
 *
 * Privacy: suggestions are anonymized at collection time.
 * =============================================================================
 */

import type { ContentScore } from "./content-scoring";

// =============================================================================
// TYPES
// =============================================================================

export type FlagReason =
  | "high_skip_rate"
  | "low_audio_completion"
  | "high_qa_rate"
  | "low_satisfaction"
  | "low_quality_score";

export type FlagAction =
  | "regenerate_narration"
  | "shorten_narration"
  | "add_clarity"
  | "improve_data"
  | "review_manually";

export interface ContentFlag {
  stopTitle: string;
  museumId: string;
  reason: FlagReason;
  metric: string;
  value: number;
  threshold: number;
  suggestedAction: FlagAction;
  flaggedAt: string;
  resolved: boolean;
}

export type FeedbackCategory =
  | "content_quality"
  | "audio_quality"
  | "navigation"
  | "pacing"
  | "missing_content"
  | "technical_issue"
  | "other";

export interface VisitorFeedback {
  id: string;
  tourId: string;
  museumId: string;
  text: string;
  category: FeedbackCategory;
  sentiment: "positive" | "neutral" | "negative";
  createdAt: string;
  reviewed: boolean;
}

export interface WeeklyReport {
  periodStart: string;
  periodEnd: string;
  generatedAt: string;
  summary: ReportSummary;
  topPerformers: PerformanceSummary[];
  bottomPerformers: PerformanceSummary[];
  abTestResults: ABTestSummary[];
  dataFreshnessAlerts: string[];
  suggestedActions: SuggestedAction[];
}

export interface ReportSummary {
  totalTours: number;
  avgCompletionRate: number;
  avgSatisfaction: number;
  avgQualityScore: number;
  newUsers: number;
  returningUsers: number;
}

export interface PerformanceSummary {
  stopTitle: string;
  museumId: string;
  avgAudioCompletion: number;
  skipRate: number;
  replayRate: number;
  satisfaction: number;
}

export interface ABTestSummary {
  experimentId: string;
  name: string;
  status: "running" | "concluded";
  winnerId: string | null;
  confidence: number;
}

export interface SuggestedAction {
  priority: "high" | "medium" | "low";
  target: string;
  action: string;
  reason: string;
}

// =============================================================================
// 1. AUTO-FLAG LOW-PERFORMING CONTENT
// =============================================================================

export interface StopPerformance {
  stopTitle: string;
  museumId: string;
  skipRate: number;
  audioCompletionRate: number;
  qaRate: number;
  satisfaction: number;
  qualityScore: number;
  tourCount: number;
}

const FLAG_THRESHOLDS: Array<{
  reason: FlagReason;
  metricKey: keyof StopPerformance;
  direction: "above" | "below";
  threshold: number;
  action: FlagAction;
}> = [
  { reason: "high_skip_rate", metricKey: "skipRate", direction: "above", threshold: 40, action: "regenerate_narration" },
  { reason: "low_audio_completion", metricKey: "audioCompletionRate", direction: "below", threshold: 30, action: "shorten_narration" },
  { reason: "high_qa_rate", metricKey: "qaRate", direction: "above", threshold: 50, action: "add_clarity" },
  { reason: "low_satisfaction", metricKey: "satisfaction", direction: "below", threshold: 2, action: "review_manually" },
  { reason: "low_quality_score", metricKey: "qualityScore", direction: "below", threshold: 50, action: "improve_data" },
];

export function flagLowPerformers(
  stops: StopPerformance[],
  minTourCount: number = 10,
): ContentFlag[] {
  const flags: ContentFlag[] = [];

  for (const stop of stops) {
    if (stop.tourCount < minTourCount) continue;

    for (const rule of FLAG_THRESHOLDS) {
      const value = stop[rule.metricKey] as number;
      const triggered = rule.direction === "above"
        ? value > rule.threshold
        : value < rule.threshold;

      if (triggered) {
        flags.push({
          stopTitle: stop.stopTitle,
          museumId: stop.museumId,
          reason: rule.reason,
          metric: rule.metricKey,
          value,
          threshold: rule.threshold,
          suggestedAction: rule.action,
          flaggedAt: new Date().toISOString(),
          resolved: false,
        });
      }
    }
  }

  return flags;
}

// =============================================================================
// 2. VISITOR FEEDBACK — Categorization
// =============================================================================

const CATEGORY_KEYWORDS: Record<FeedbackCategory, string[]> = {
  content_quality: ["boring", "interesting", "accurate", "wrong", "mistake", "error", "loved", "amazing", "story", "facts"],
  audio_quality: ["voice", "sound", "audio", "volume", "quality", "robotic", "natural", "speed", "fast", "slow"],
  navigation: ["lost", "direction", "find", "where", "map", "walk", "route", "stairs", "elevator"],
  pacing: ["long", "short", "rushed", "slow", "pace", "too many", "too few", "quick", "hurry"],
  missing_content: ["missing", "no info", "didn't cover", "wanted more", "about", "why not"],
  technical_issue: ["crash", "bug", "broken", "glitch", "freeze", "error", "loading", "battery"],
  other: [],
};

const SENTIMENT_SIGNALS: Record<"positive" | "negative", string[]> = {
  positive: ["great", "amazing", "loved", "excellent", "wonderful", "fantastic", "perfect", "best", "thank", "enjoyed"],
  negative: ["bad", "terrible", "awful", "boring", "wrong", "hate", "worst", "disappointed", "confusing", "annoying"],
};

export function categorizeFeedback(
  text: string,
  tourId: string,
  museumId: string,
): VisitorFeedback {
  const lower = text.toLowerCase();
  let category: FeedbackCategory = "other";
  let bestMatchCount = 0;

  for (const [cat, keywords] of Object.entries(CATEGORY_KEYWORDS)) {
    const matchCount = keywords.filter((kw) => lower.includes(kw)).length;
    if (matchCount > bestMatchCount) {
      bestMatchCount = matchCount;
      category = cat as FeedbackCategory;
    }
  }

  const positiveHits = SENTIMENT_SIGNALS.positive.filter((w) => lower.includes(w)).length;
  const negativeHits = SENTIMENT_SIGNALS.negative.filter((w) => lower.includes(w)).length;
  const sentiment: VisitorFeedback["sentiment"] =
    positiveHits > negativeHits ? "positive" :
    negativeHits > positiveHits ? "negative" : "neutral";

  return {
    id: `fb_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
    tourId,
    museumId,
    text,
    category,
    sentiment,
    createdAt: new Date().toISOString(),
    reviewed: false,
  };
}

/**
 * Summarize common feedback themes from a batch of feedback entries.
 */
export function summarizeFeedbackThemes(
  feedback: VisitorFeedback[],
): Array<{ category: FeedbackCategory; count: number; sentiment: string; sampleTexts: string[] }> {
  const buckets = new Map<FeedbackCategory, { count: number; positive: number; negative: number; texts: string[] }>();

  for (const fb of feedback) {
    const entry = buckets.get(fb.category) || { count: 0, positive: 0, negative: 0, texts: [] };
    entry.count++;
    if (fb.sentiment === "positive") entry.positive++;
    if (fb.sentiment === "negative") entry.negative++;
    if (entry.texts.length < 3) entry.texts.push(fb.text);
    buckets.set(fb.category, entry);
  }

  return [...buckets.entries()]
    .map(([category, data]) => ({
      category,
      count: data.count,
      sentiment: data.positive > data.negative ? "mostly positive" : data.negative > data.positive ? "mostly negative" : "mixed",
      sampleTexts: data.texts,
    }))
    .sort((a, b) => b.count - a.count);
}

// =============================================================================
// 3. WEEKLY QUALITY REPORT
// =============================================================================

export function generateWeeklyReport(params: {
  periodStart: string;
  periodEnd: string;
  totalTours: number;
  avgCompletionRate: number;
  avgSatisfaction: number;
  avgQualityScore: number;
  newUsers: number;
  returningUsers: number;
  stopPerformances: PerformanceSummary[];
  abTests: ABTestSummary[];
  dataFreshnessAlerts: string[];
}): WeeklyReport {
  const sorted = [...params.stopPerformances].sort(
    (a, b) => b.avgAudioCompletion - a.avgAudioCompletion,
  );

  const topPerformers = sorted.slice(0, 10);
  const bottomPerformers = sorted.slice(-10).reverse();

  const suggestedActions: SuggestedAction[] = [];

  for (const bottom of bottomPerformers) {
    if (bottom.skipRate > 40) {
      suggestedActions.push({
        priority: "high",
        target: `${bottom.stopTitle} (${bottom.museumId})`,
        action: "Regenerate narration script",
        reason: `Skip rate ${bottom.skipRate}% exceeds 40% threshold`,
      });
    }
    if (bottom.avgAudioCompletion < 30) {
      suggestedActions.push({
        priority: "high",
        target: `${bottom.stopTitle} (${bottom.museumId})`,
        action: "Shorten narration to improve completion",
        reason: `Audio completion ${bottom.avgAudioCompletion}% below 30% threshold`,
      });
    }
  }

  for (const test of params.abTests) {
    if (test.status === "concluded" && test.winnerId) {
      suggestedActions.push({
        priority: "medium",
        target: test.name,
        action: `Deploy A/B test winner: variant "${test.winnerId}"`,
        reason: `Test concluded with ${test.confidence}% confidence`,
      });
    }
  }

  for (const alert of params.dataFreshnessAlerts) {
    suggestedActions.push({
      priority: "low",
      target: alert,
      action: "Refresh museum data",
      reason: "Data may be stale",
    });
  }

  return {
    periodStart: params.periodStart,
    periodEnd: params.periodEnd,
    generatedAt: new Date().toISOString(),
    summary: {
      totalTours: params.totalTours,
      avgCompletionRate: params.avgCompletionRate,
      avgSatisfaction: params.avgSatisfaction,
      avgQualityScore: params.avgQualityScore,
      newUsers: params.newUsers,
      returningUsers: params.returningUsers,
    },
    topPerformers,
    bottomPerformers,
    abTestResults: params.abTests,
    dataFreshnessAlerts: params.dataFreshnessAlerts,
    suggestedActions,
  };
}
