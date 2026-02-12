/**
 * =============================================================================
 * GROWTH REVIEW — Weekly growth review format + KPI tracking
 * =============================================================================
 *
 * Structured weekly growth review cadence:
 *
 *   MONDAY       Metrics pull: automated report generation
 *   TUESDAY      Growth team review: analyze metrics, discuss experiments
 *   WEDNESDAY    Action items due from previous review
 *   FRIDAY       Experiment readouts (if any reached significance)
 *
 * Review format:
 *   1. SCORECARD       North star + supporting metrics vs. targets
 *   2. EXPERIMENTS      Active experiments status, results, decisions
 *   3. FUNNEL ANALYSIS  Where are we losing users this week?
 *   4. COHORT HEALTH    Retention by signup week, churn by cohort
 *   5. ACTION ITEMS     Who does what by when?
 *
 * =============================================================================
 */

import type { ExperimentStatus } from "../billing/experiment-types";

// =============================================================================
// TYPES — SCORECARD
// =============================================================================

export type MetricStatus = "green" | "yellow" | "red";
export type MetricDirection = "up" | "down" | "flat";

export interface NorthStarMetric {
  name: string;
  description: string;
  /** Why this is our north star */
  rationale: string;
  currentValue: number;
  targetValue: number;
  unit: string;
  status: MetricStatus;
  weekOverWeekChange: number;
  direction: MetricDirection;
}

export interface SupportingMetric {
  id: string;
  name: string;
  category: "acquisition" | "activation" | "monetization" | "retention" | "engagement";
  currentValue: number;
  previousWeekValue: number;
  targetValue: number;
  unit: string;
  status: MetricStatus;
  weekOverWeekChange: number;
  direction: MetricDirection;
  /** Commentary for significant changes */
  commentary?: string;
}

export interface GrowthScorecard {
  weekOf: string;
  northStar: NorthStarMetric;
  supportingMetrics: SupportingMetric[];
  overallHealth: MetricStatus;
}

// =============================================================================
// NORTH STAR + SUPPORTING METRICS DEFINITIONS
// =============================================================================

export const NORTH_STAR_DEFINITION: Omit<NorthStarMetric, "currentValue" | "status" | "weekOverWeekChange" | "direction"> = {
  name: "Weekly Revenue (MRR / 4.33)",
  description: "Average weekly recurring revenue, smoothed across the month",
  rationale: "Revenue is the ultimate measure of growth. It compounds activation, monetization, and retention into a single number. When weekly revenue grows, we're winning.",
  targetValue: 25000, // $250/week target
  unit: "cents",
};

export const SUPPORTING_METRIC_DEFINITIONS: Omit<SupportingMetric, "currentValue" | "previousWeekValue" | "status" | "weekOverWeekChange" | "direction">[] = [
  { id: "signups_weekly", name: "Weekly Signups", category: "acquisition", targetValue: 500, unit: "users" },
  { id: "activation_rate", name: "Signup → First Tour Rate", category: "activation", targetValue: 60, unit: "%" },
  { id: "trial_starts_weekly", name: "Weekly Trial Starts", category: "monetization", targetValue: 100, unit: "trials" },
  { id: "trial_to_paid_rate", name: "Trial → Paid Rate", category: "monetization", targetValue: 22, unit: "%" },
  { id: "free_to_paid_rate", name: "Free → Paid Rate", category: "monetization", targetValue: 5, unit: "%" },
  { id: "arpu", name: "ARPU", category: "monetization", targetValue: 650, unit: "cents" },
  { id: "weekly_churn_rate", name: "Weekly Churn Rate", category: "retention", targetValue: 1.5, unit: "%" },
  { id: "d7_retention", name: "D7 Retention", category: "retention", targetValue: 35, unit: "%" },
  { id: "paywall_conversion", name: "Paywall → Purchase Rate", category: "monetization", targetValue: 12, unit: "%" },
  { id: "tours_per_user_weekly", name: "Tours/User (Weekly Active)", category: "engagement", targetValue: 2.5, unit: "tours" },
];

// =============================================================================
// TYPES — EXPERIMENT STATUS
// =============================================================================

export interface ExperimentReviewItem {
  experimentId: string;
  name: string;
  status: ExperimentStatus;
  daysRunning: number;
  sampleSize: number;
  /** Required sample size for significance */
  targetSampleSize: number;
  /** Primary metric lift vs control */
  primaryMetricLift: number | null;
  /** Is result significant? */
  isSignificant: boolean;
  /** Guardrails status */
  guardrailsOk: boolean;
  /** Recommended action */
  recommendation: "continue" | "ship" | "kill" | "extend" | "design_review";
  /** Notes from last review */
  notes: string;
}

// =============================================================================
// TYPES — FUNNEL SNAPSHOT
// =============================================================================

export interface FunnelSnapshot {
  funnelId: string;
  name: string;
  stages: FunnelStageSnapshot[];
  /** Biggest drop-off point */
  biggestLeakStage: string;
  /** Change in overall conversion vs last week */
  overallConversionChange: number;
}

export interface FunnelStageSnapshot {
  name: string;
  count: number;
  conversionFromPrevious: number;
  changeFromLastWeek: number;
}

// =============================================================================
// TYPES — COHORT HEALTH
// =============================================================================

export interface CohortHealthSnapshot {
  /** Signup week (e.g., "2026-W07") */
  cohortWeek: string;
  signups: number;
  activated: number;
  activationRate: number;
  converted: number;
  conversionRate: number;
  d7Retained: number;
  d7RetentionRate: number;
  d30Retained: number | null;
  d30RetentionRate: number | null;
  churned: number;
  churnRate: number;
  revenueGenerated: number;
  avgLTV: number;
}

// =============================================================================
// TYPES — REVIEW FORMAT
// =============================================================================

export interface WeeklyGrowthReview {
  weekOf: string;
  generatedAt: string;
  scorecard: GrowthScorecard;
  activeExperiments: ExperimentReviewItem[];
  funnels: FunnelSnapshot[];
  cohortHealth: CohortHealthSnapshot[];
  actionItems: ReviewActionItem[];
  /** Key takeaways (auto-generated + manual) */
  takeaways: string[];
  /** Decisions made during review */
  decisions: ReviewDecision[];
  /** Attendees */
  attendees: string[];
}

export interface ReviewActionItem {
  id: string;
  owner: string;
  description: string;
  dueDate: string;
  status: "open" | "in_progress" | "done" | "blocked";
  priority: "p0" | "p1" | "p2";
  /** From which section of the review */
  source: "scorecard" | "experiment" | "funnel" | "cohort" | "general";
}

export interface ReviewDecision {
  description: string;
  rationale: string;
  owner: string;
  decidedAt: string;
}

// =============================================================================
// FUNCTIONS — SCORECARD GENERATION
// =============================================================================

/** Compute metric status based on current vs target */
export function computeMetricStatus(current: number, target: number, lowerIsBetter: boolean = false): MetricStatus {
  const ratio = lowerIsBetter ? target / current : current / target;
  if (ratio >= 0.95) return "green";
  if (ratio >= 0.75) return "yellow";
  return "red";
}

/** Compute metric direction from week-over-week change */
export function computeDirection(changePercent: number): MetricDirection {
  if (changePercent > 2) return "up";
  if (changePercent < -2) return "down";
  return "flat";
}

/** Build a scorecard from current metric values */
export function buildScorecard(
  weekOf: string,
  northStarValue: number,
  metricValues: Record<string, { current: number; previousWeek: number }>,
): GrowthScorecard {
  // North star
  const nsDef = NORTH_STAR_DEFINITION;
  const nsWoW = northStarValue > 0 && metricValues["north_star"]
    ? ((northStarValue - metricValues["north_star"].previousWeek) / metricValues["north_star"].previousWeek) * 100
    : 0;

  const northStar: NorthStarMetric = {
    ...nsDef,
    currentValue: northStarValue,
    status: computeMetricStatus(northStarValue, nsDef.targetValue),
    weekOverWeekChange: Math.round(nsWoW * 10) / 10,
    direction: computeDirection(nsWoW),
  };

  // Supporting metrics
  const supportingMetrics: SupportingMetric[] = SUPPORTING_METRIC_DEFINITIONS.map((def) => {
    const data = metricValues[def.id] ?? { current: 0, previousWeek: 0 };
    const wow = data.previousWeek > 0
      ? ((data.current - data.previousWeek) / data.previousWeek) * 100
      : 0;
    const lowerIsBetter = def.id === "weekly_churn_rate";

    return {
      ...def,
      currentValue: data.current,
      previousWeekValue: data.previousWeek,
      status: computeMetricStatus(data.current, def.targetValue, lowerIsBetter),
      weekOverWeekChange: Math.round(wow * 10) / 10,
      direction: computeDirection(wow),
    };
  });

  // Overall health: green if north star is green, red if red, yellow otherwise
  const overallHealth = northStar.status;

  return { weekOf, northStar, supportingMetrics, overallHealth };
}

/** Generate auto-takeaways from scorecard */
export function generateTakeaways(scorecard: GrowthScorecard): string[] {
  const takeaways: string[] = [];

  // North star commentary
  if (scorecard.northStar.status === "red") {
    takeaways.push(`ALERT: North star (${scorecard.northStar.name}) is ${scorecard.northStar.weekOverWeekChange}% WoW — below target. Immediate attention needed.`);
  } else if (scorecard.northStar.direction === "up") {
    takeaways.push(`North star (${scorecard.northStar.name}) up ${scorecard.northStar.weekOverWeekChange}% WoW — positive momentum.`);
  }

  // Red metrics
  const reds = scorecard.supportingMetrics.filter((m) => m.status === "red");
  if (reds.length > 0) {
    takeaways.push(`${reds.length} metric(s) in RED: ${reds.map((m) => m.name).join(", ")}. Root cause analysis needed.`);
  }

  // Big movers (positive)
  const bigUp = scorecard.supportingMetrics.filter((m) => m.weekOverWeekChange > 10);
  for (const m of bigUp) {
    takeaways.push(`${m.name} up ${m.weekOverWeekChange}% WoW — investigate what drove this improvement.`);
  }

  // Big movers (negative)
  const bigDown = scorecard.supportingMetrics.filter((m) => m.weekOverWeekChange < -10);
  for (const m of bigDown) {
    takeaways.push(`${m.name} down ${m.weekOverWeekChange}% WoW — needs investigation.`);
  }

  if (takeaways.length === 0) {
    takeaways.push("All metrics stable and on track. Focus on experiment velocity.");
  }

  return takeaways;
}

// =============================================================================
// REVIEW TEMPLATE
// =============================================================================

/** Generate a blank weekly review template */
export function createReviewTemplate(weekOf: string, attendees: string[]): WeeklyGrowthReview {
  return {
    weekOf,
    generatedAt: new Date().toISOString(),
    scorecard: {
      weekOf,
      northStar: {
        ...NORTH_STAR_DEFINITION,
        currentValue: 0,
        status: "yellow",
        weekOverWeekChange: 0,
        direction: "flat",
      },
      supportingMetrics: [],
      overallHealth: "yellow",
    },
    activeExperiments: [],
    funnels: [],
    cohortHealth: [],
    actionItems: [],
    takeaways: [],
    decisions: [],
    attendees,
  };
}

/** Get review cadence schedule */
export function getReviewSchedule(): {
  day: string;
  time: string;
  activity: string;
  owner: string;
  duration: string;
}[] {
  return [
    { day: "Monday", time: "09:00", activity: "Automated metrics pull + scorecard generation", owner: "system", duration: "automatic" },
    { day: "Tuesday", time: "10:00", activity: "Weekly Growth Review meeting", owner: "Growth PM", duration: "45 min" },
    { day: "Tuesday", time: "11:00", activity: "Distribute action items from review", owner: "Growth PM", duration: "15 min" },
    { day: "Wednesday", time: "17:00", activity: "Action items from previous review due", owner: "various", duration: "n/a" },
    { day: "Thursday", time: "14:00", activity: "Experiment design reviews (as needed)", owner: "Growth PM + Eng", duration: "30 min" },
    { day: "Friday", time: "10:00", activity: "Experiment readouts (if any reached significance)", owner: "Growth PM", duration: "30 min" },
    { day: "Friday", time: "15:00", activity: "Weekly growth update email to leadership", owner: "Growth PM", duration: "15 min" },
  ];
}
