/**
 * =============================================================================
 * COHORT & RETENTION ANALYSIS — By audience mode and museum
 * =============================================================================
 *
 * Retention is the clearest signal that users find lasting value.
 * This module defines:
 *
 *   1. COHORT DEFINITIONS — How users are grouped for analysis
 *   2. RETENTION METRICS  — D1, D7, D14, D30, D60, D90 retention curves
 *   3. SEGMENTATION       — Breakdown by audience mode, museum, plan, country
 *   4. ANALYSIS QUERIES   — SQL templates for warehouse execution
 *   5. BENCHMARKS         — Targets and industry comparisons
 *
 * RETENTION DEFINITION:
 *   A user is "retained" if they have at least one session.started event
 *   within the retention window, measured from their FIRST session.started.
 *
 * =============================================================================
 */

// =============================================================================
// TYPES
// =============================================================================

export type CohortType = "signup_date" | "first_tour_date" | "first_paid_date" | "museum_first_visit";
export type RetentionWindow = "D1" | "D7" | "D14" | "D30" | "D60" | "D90";
export type CohortSegment = "audience_mode" | "museum_id" | "plan" | "country" | "device_type" | "entry_point" | "language";

export interface CohortDefinition {
  id: string;
  name: string;
  description: string;
  type: CohortType;
  /** SQL to identify cohort members and their cohort date */
  membershipQuery: string;
  /** Available segmentation dimensions */
  segments: CohortSegment[];
  /** Retention windows to compute */
  windows: RetentionWindow[];
  /** Benchmarks for each window */
  benchmarks: RetentionBenchmark[];
}

export interface RetentionBenchmark {
  window: RetentionWindow;
  target: number;
  industry_avg: number;
  description: string;
}

export interface RetentionQuery {
  id: string;
  name: string;
  description: string;
  /** Cohort this query applies to */
  cohortId: string;
  /** Segmentation dimension */
  segment?: CohortSegment;
  /** SQL template */
  sql: string;
  /** Output format */
  outputFormat: "curve" | "heatmap" | "table";
}

export interface RetentionResult {
  cohortDate: string;
  cohortSize: number;
  segment?: string;
  segmentValue?: string;
  retentionByWindow: Record<RetentionWindow, number>;
}

export interface CohortComparison {
  id: string;
  name: string;
  description: string;
  /** Two segments being compared */
  segmentA: { dimension: CohortSegment; value: string };
  segmentB: { dimension: CohortSegment; value: string };
  /** Hypothesis about the comparison */
  hypothesis: string;
  /** Expected winner */
  expectedWinner: "A" | "B" | "equal";
}

// =============================================================================
// COHORT DEFINITIONS
// =============================================================================

export const COHORT_DEFINITIONS: CohortDefinition[] = [
  {
    id: "cohort_signup",
    name: "Signup Cohort",
    description: "Users grouped by the week they first signed up. The foundational cohort for overall retention.",
    type: "signup_date",
    membershipQuery: `
      SELECT
        user_id_hash,
        DATE_TRUNC('week', MIN(timestamp)) AS cohort_week
      FROM events
      WHERE event_name = 'session.started'
      GROUP BY user_id_hash
    `,
    segments: ["plan", "country", "device_type", "entry_point"],
    windows: ["D1", "D7", "D14", "D30", "D60", "D90"],
    benchmarks: [
      { window: "D1", target: 40, industry_avg: 25, description: "Day 1 retention: did user come back the next day?" },
      { window: "D7", target: 25, industry_avg: 15, description: "Week 1 retention: regular engagement signal" },
      { window: "D14", target: 18, industry_avg: 10, description: "2-week retention: habit forming" },
      { window: "D30", target: 12, industry_avg: 7, description: "Monthly retention: long-term value signal" },
      { window: "D60", target: 8, industry_avg: 4, description: "2-month retention: power user segment" },
      { window: "D90", target: 6, industry_avg: 3, description: "Quarterly retention: loyal base" },
    ],
  },

  {
    id: "cohort_first_tour",
    name: "First Tour Cohort",
    description: "Users grouped by when they started their first tour. Activation-specific retention.",
    type: "first_tour_date",
    membershipQuery: `
      SELECT
        user_id_hash,
        DATE_TRUNC('week', MIN(timestamp)) AS cohort_week
      FROM events
      WHERE event_name = 'tour.started'
        AND (properties->>'is_first_tour')::boolean = true
      GROUP BY user_id_hash
    `,
    segments: ["audience_mode", "museum_id", "plan", "language"],
    windows: ["D1", "D7", "D14", "D30", "D60", "D90"],
    benchmarks: [
      { window: "D1", target: 50, industry_avg: 30, description: "Post-first-tour D1: strongest signal of product-market fit" },
      { window: "D7", target: 30, industry_avg: 18, description: "First tour → second visit within a week" },
      { window: "D14", target: 22, industry_avg: 12, description: "2-week return after first tour" },
      { window: "D30", target: 15, industry_avg: 8, description: "Monthly return: became a repeat museum-goer" },
      { window: "D60", target: 10, industry_avg: 5, description: "2-month: strong retention" },
      { window: "D90", target: 8, industry_avg: 3, description: "3-month: loyal user" },
    ],
  },

  {
    id: "cohort_museum_first_visit",
    name: "Museum First Visit Cohort",
    description: "Users grouped by their first visit to a specific museum. Measures museum-level stickiness.",
    type: "museum_first_visit",
    membershipQuery: `
      SELECT
        user_id_hash,
        properties->>'museum_id' AS museum_id,
        DATE_TRUNC('week', MIN(timestamp)) AS cohort_week
      FROM events
      WHERE event_name = 'tour.started'
      GROUP BY user_id_hash, properties->>'museum_id'
    `,
    segments: ["museum_id", "audience_mode", "plan"],
    windows: ["D7", "D30", "D90"],
    benchmarks: [
      { window: "D7", target: 15, industry_avg: 8, description: "Return to same museum within a week" },
      { window: "D30", target: 8, industry_avg: 4, description: "Return to same museum within a month" },
      { window: "D90", target: 5, industry_avg: 2, description: "Return to same museum within a quarter" },
    ],
  },

  {
    id: "cohort_paid_conversion",
    name: "Paid Conversion Cohort",
    description: "Users grouped by when they first became paying customers.",
    type: "first_paid_date",
    membershipQuery: `
      SELECT
        user_id_hash,
        DATE_TRUNC('week', MIN(timestamp)) AS cohort_week
      FROM events
      WHERE event_name = 'checkout.completed'
      GROUP BY user_id_hash
    `,
    segments: ["plan", "country"],
    windows: ["D30", "D60", "D90"],
    benchmarks: [
      { window: "D30", target: 85, industry_avg: 70, description: "Paid users active after 1 month (renewal signal)" },
      { window: "D60", target: 75, industry_avg: 55, description: "Paid users active after 2 months" },
      { window: "D90", target: 65, industry_avg: 45, description: "Paid users active after 3 months (stable subscribers)" },
    ],
  },
];

// =============================================================================
// RETENTION ANALYSIS QUERIES
// =============================================================================

export const RETENTION_QUERIES: RetentionQuery[] = [
  {
    id: "rq_overall_retention_curve",
    name: "Overall Retention Curve",
    description: "Weekly cohort retention curve across all users",
    cohortId: "cohort_signup",
    sql: `
      WITH cohorts AS (
        SELECT user_id_hash, DATE_TRUNC('week', MIN(timestamp)) AS cohort_week
        FROM events WHERE event_name = 'session.started'
        GROUP BY user_id_hash
      ),
      activity AS (
        SELECT DISTINCT user_id_hash, DATE_TRUNC('week', timestamp) AS active_week
        FROM events WHERE event_name = 'session.started'
      )
      SELECT
        c.cohort_week,
        COUNT(DISTINCT c.user_id_hash) AS cohort_size,
        COUNT(DISTINCT CASE WHEN a.active_week = c.cohort_week + INTERVAL '1 day' THEN c.user_id_hash END)::float /
          NULLIF(COUNT(DISTINCT c.user_id_hash), 0) * 100 AS d1,
        COUNT(DISTINCT CASE WHEN a.active_week = c.cohort_week + INTERVAL '7 days' THEN c.user_id_hash END)::float /
          NULLIF(COUNT(DISTINCT c.user_id_hash), 0) * 100 AS d7,
        COUNT(DISTINCT CASE WHEN a.active_week = c.cohort_week + INTERVAL '30 days' THEN c.user_id_hash END)::float /
          NULLIF(COUNT(DISTINCT c.user_id_hash), 0) * 100 AS d30
      FROM cohorts c
      LEFT JOIN activity a ON c.user_id_hash = a.user_id_hash
      GROUP BY c.cohort_week
      ORDER BY c.cohort_week DESC
    `,
    outputFormat: "curve",
  },

  {
    id: "rq_retention_by_audience_mode",
    name: "Retention by Audience Mode",
    description: "Compare retention curves across audience modes (adult, family, expert, accessibility)",
    cohortId: "cohort_first_tour",
    segment: "audience_mode",
    sql: `
      WITH first_tours AS (
        SELECT
          user_id_hash,
          DATE_TRUNC('week', MIN(timestamp)) AS cohort_week,
          (MIN(properties->>'audience_mode')) AS audience_mode
        FROM events
        WHERE event_name = 'tour.started' AND (properties->>'is_first_tour')::boolean = true
        GROUP BY user_id_hash
      ),
      activity AS (
        SELECT DISTINCT user_id_hash, DATE(timestamp) AS active_date
        FROM events WHERE event_name = 'session.started'
      )
      SELECT
        ft.audience_mode,
        ft.cohort_week,
        COUNT(DISTINCT ft.user_id_hash) AS cohort_size,
        COUNT(DISTINCT CASE WHEN a.active_date BETWEEN ft.cohort_week + 6 AND ft.cohort_week + 8 THEN ft.user_id_hash END)::float /
          NULLIF(COUNT(DISTINCT ft.user_id_hash), 0) * 100 AS d7,
        COUNT(DISTINCT CASE WHEN a.active_date BETWEEN ft.cohort_week + 28 AND ft.cohort_week + 32 THEN ft.user_id_hash END)::float /
          NULLIF(COUNT(DISTINCT ft.user_id_hash), 0) * 100 AS d30
      FROM first_tours ft
      LEFT JOIN activity a ON ft.user_id_hash = a.user_id_hash
      GROUP BY ft.audience_mode, ft.cohort_week
      ORDER BY ft.audience_mode, ft.cohort_week DESC
    `,
    outputFormat: "heatmap",
  },

  {
    id: "rq_retention_by_museum",
    name: "Retention by Museum",
    description: "Museum-level retention: which museums drive the best repeat usage?",
    cohortId: "cohort_museum_first_visit",
    segment: "museum_id",
    sql: `
      WITH first_visit AS (
        SELECT
          user_id_hash,
          properties->>'museum_id' AS museum_id,
          DATE_TRUNC('week', MIN(timestamp)) AS cohort_week
        FROM events WHERE event_name = 'tour.started'
        GROUP BY user_id_hash, properties->>'museum_id'
      ),
      activity AS (
        SELECT DISTINCT user_id_hash, DATE(timestamp) AS active_date
        FROM events WHERE event_name = 'session.started'
      )
      SELECT
        fv.museum_id,
        fv.cohort_week,
        COUNT(DISTINCT fv.user_id_hash) AS cohort_size,
        COUNT(DISTINCT CASE WHEN a.active_date BETWEEN fv.cohort_week + 28 AND fv.cohort_week + 32 THEN fv.user_id_hash END)::float /
          NULLIF(COUNT(DISTINCT fv.user_id_hash), 0) * 100 AS d30
      FROM first_visit fv
      LEFT JOIN activity a ON fv.user_id_hash = a.user_id_hash
      GROUP BY fv.museum_id, fv.cohort_week
      HAVING COUNT(DISTINCT fv.user_id_hash) >= 50  -- only museums with enough data
      ORDER BY d30 DESC
    `,
    outputFormat: "table",
  },

  {
    id: "rq_paid_retention",
    name: "Paid User Retention",
    description: "Retention of paying customers — critical for churn prediction",
    cohortId: "cohort_paid_conversion",
    segment: "plan",
    sql: `
      WITH paid_users AS (
        SELECT
          user_id_hash,
          DATE_TRUNC('week', MIN(timestamp)) AS cohort_week,
          MIN(properties->>'plan_id') AS plan
        FROM events WHERE event_name = 'checkout.completed'
        GROUP BY user_id_hash
      ),
      activity AS (
        SELECT DISTINCT user_id_hash, DATE(timestamp) AS active_date
        FROM events WHERE event_name = 'session.started'
      )
      SELECT
        pu.plan,
        pu.cohort_week,
        COUNT(DISTINCT pu.user_id_hash) AS cohort_size,
        COUNT(DISTINCT CASE WHEN a.active_date BETWEEN pu.cohort_week + 28 AND pu.cohort_week + 32 THEN pu.user_id_hash END)::float /
          NULLIF(COUNT(DISTINCT pu.user_id_hash), 0) * 100 AS d30,
        COUNT(DISTINCT CASE WHEN a.active_date BETWEEN pu.cohort_week + 58 AND pu.cohort_week + 62 THEN pu.user_id_hash END)::float /
          NULLIF(COUNT(DISTINCT pu.user_id_hash), 0) * 100 AS d60,
        COUNT(DISTINCT CASE WHEN a.active_date BETWEEN pu.cohort_week + 88 AND pu.cohort_week + 92 THEN pu.user_id_hash END)::float /
          NULLIF(COUNT(DISTINCT pu.user_id_hash), 0) * 100 AS d90
      FROM paid_users pu
      LEFT JOIN activity a ON pu.user_id_hash = a.user_id_hash
      GROUP BY pu.plan, pu.cohort_week
      ORDER BY pu.plan, pu.cohort_week DESC
    `,
    outputFormat: "curve",
  },
];

// =============================================================================
// COHORT COMPARISONS (for product insights)
// =============================================================================

export const COHORT_COMPARISONS: CohortComparison[] = [
  {
    id: "cc_family_vs_adult",
    name: "Family vs Adult Mode Retention",
    description: "Do family mode users retain better? (hypothesis: shared experience → higher recall)",
    segmentA: { dimension: "audience_mode", value: "family" },
    segmentB: { dimension: "audience_mode", value: "adult" },
    hypothesis: "Family mode users have 20% higher D30 retention due to shared experience memory",
    expectedWinner: "A",
  },
  {
    id: "cc_mobile_vs_desktop",
    name: "Mobile vs Desktop Retention",
    description: "In-museum mobile users vs at-home desktop users",
    segmentA: { dimension: "device_type", value: "mobile" },
    segmentB: { dimension: "device_type", value: "desktop" },
    hypothesis: "Mobile users who use MuseStream in-museum have higher activation but lower D30 (use-case specific)",
    expectedWinner: "B",
  },
  {
    id: "cc_qr_vs_organic",
    name: "QR Code Entry vs Organic",
    description: "Users who entered via museum QR code vs organic discovery",
    segmentA: { dimension: "entry_point", value: "qr_code" },
    segmentB: { dimension: "entry_point", value: "direct" },
    hypothesis: "QR code users have stronger intent and higher D7 retention",
    expectedWinner: "A",
  },
  {
    id: "cc_en_vs_es_retention",
    name: "English vs Spanish Retention",
    description: "Retention parity across primary languages",
    segmentA: { dimension: "language", value: "en" },
    segmentB: { dimension: "language", value: "es" },
    hypothesis: "Spanish users should have parity retention if localization quality is high",
    expectedWinner: "equal",
  },
];

// =============================================================================
// FUNCTIONS
// =============================================================================

/** Get a cohort definition by ID */
export function getCohort(id: string): CohortDefinition | undefined {
  return COHORT_DEFINITIONS.find((c) => c.id === id);
}

/** Get all retention queries for a cohort */
export function getQueriesForCohort(cohortId: string): RetentionQuery[] {
  return RETENTION_QUERIES.filter((q) => q.cohortId === cohortId);
}

/** Get benchmarks for a cohort and window */
export function getBenchmark(cohortId: string, window: RetentionWindow): RetentionBenchmark | undefined {
  const cohort = COHORT_DEFINITIONS.find((c) => c.id === cohortId);
  return cohort?.benchmarks.find((b) => b.window === window);
}

/** Evaluate retention against benchmark */
export function evaluateRetention(
  cohortId: string,
  window: RetentionWindow,
  actual: number,
): "above_target" | "above_industry" | "below_industry" | "unknown" {
  const benchmark = getBenchmark(cohortId, window);
  if (!benchmark) return "unknown";

  if (actual >= benchmark.target) return "above_target";
  if (actual >= benchmark.industry_avg) return "above_industry";
  return "below_industry";
}

/** Get all comparisons involving a specific segment dimension */
export function getComparisonsForSegment(dimension: CohortSegment): CohortComparison[] {
  return COHORT_COMPARISONS.filter(
    (c) => c.segmentA.dimension === dimension || c.segmentB.dimension === dimension,
  );
}

/** Compute a mock retention result for testing */
export function computeMockRetention(cohortSize: number, baseRetention: number): RetentionResult {
  const windows: RetentionWindow[] = ["D1", "D7", "D14", "D30", "D60", "D90"];
  const decay = 0.6; // each subsequent window retains 60% of previous

  const retentionByWindow: Record<RetentionWindow, number> = {} as Record<RetentionWindow, number>;
  let current = baseRetention;
  for (const w of windows) {
    retentionByWindow[w] = Math.round(current * 10) / 10;
    current *= decay;
  }

  return {
    cohortDate: "2026-02-01",
    cohortSize,
    retentionByWindow,
  };
}
