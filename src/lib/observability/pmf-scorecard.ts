/**
 * =============================================================================
 * PMF SCORECARD — Weekly product-market fit health check
 * =============================================================================
 *
 * Computes a weekly PMF scorecard with 5 key metrics:
 *
 *   1. Sean Ellis Score     — "Very disappointed" % from PMF survey
 *   2. NPS                  — Net Promoter Score
 *   3. Activation Rate      — % users who complete tour + engagement
 *   4. Week-over-Week Retention — Returning users / previous week users
 *   5. Free-to-Paid Conversion — Paid subscribers / total signups in cohort
 *
 * The scorecard is computed from database queries and cached for 1 hour.
 * It can be triggered by:
 *   - Cron job (weekly)
 *   - Admin API (on-demand)
 *   - Test harness (with mock data)
 *
 * Overall PMF grade:
 *   A (strong PMF)  — Sean Ellis >= 40% AND NPS >= 50
 *   B (early PMF)   — Sean Ellis >= 30% AND NPS >= 30
 *   C (approaching) — Sean Ellis >= 20% OR NPS >= 20
 *   D (pre-PMF)     — Below all thresholds
 *
 * =============================================================================
 */

import {
  pmfSeanEllisScore,
  pmfWeeklyRetentionPct,
  pmfActivationRatePct,
  pmfNpsScore,
  pmfFreeToPayConversionPct,
} from "./funnel-metrics";
import { registry } from "./metrics";

// =============================================================================
// TYPES
// =============================================================================

export type PMFGrade = "A" | "B" | "C" | "D";

export interface PMFScorecard {
  /** When this scorecard was computed */
  computedAt: string;
  /** ISO week (e.g., "2026-W07") */
  week: string;

  /** Sean Ellis score: % who'd be "very disappointed" */
  seanEllisScore: number;
  /** Net Promoter Score (-100 to 100) */
  npsScore: number;
  /** Activation rate (%) */
  activationRate: number;
  /** Week-over-week retention (%) */
  weeklyRetention: number;
  /** Free-to-paid conversion rate (%) */
  freeToPayConversion: number;

  /** Overall PMF grade */
  grade: PMFGrade;

  /** Raw counts for context */
  counts: {
    totalUsersInCohort: number;
    activatedUsers: number;
    returningUsers: number;
    previousWeekUsers: number;
    paidConversions: number;
    npsResponses: number;
    seanEllisResponses: number;
    toursCompleted: number;
    toursAbandoned: number;
  };

  /** Funnel conversion rates (step → step %) */
  funnel: {
    landingToMuseumSelect: number;
    museumSelectToTourStart: number;
    tourStartToFirstAudio: number;
    firstAudioToCompletion: number;
    completionToReturnVisit: number;
    returnVisitToPayment: number;
    overallLandingToPayment: number;
  };

  /** Trend vs previous week (+/- percentage points) */
  trends: {
    seanEllisDelta: number;
    npsDelta: number;
    activationDelta: number;
    retentionDelta: number;
    conversionDelta: number;
  };
}

/** Data provider interface — allows injection for testing */
export interface ScorecardDataProvider {
  /** Get user counts for the given ISO week */
  getUserCounts(week: string): Promise<{
    totalUsers: number;
    activatedUsers: number;
    returningUsers: number;
    previousWeekUsers: number;
    paidConversions: number;
  }>;

  /** Get NPS data for the week */
  getNPSData(week: string): Promise<{
    promoters: number;
    passives: number;
    detractors: number;
    total: number;
  }>;

  /** Get Sean Ellis survey data */
  getSeanEllisData(week: string): Promise<{
    veryDisappointed: number;
    somewhatDisappointed: number;
    notDisappointed: number;
    total: number;
  }>;

  /** Get funnel step counts for the week */
  getFunnelCounts(week: string): Promise<{
    landing: number;
    museumSelected: number;
    tourStarted: number;
    firstAudio: number;
    tourCompleted: number;
    tourAbandoned: number;
    returnVisit: number;
    checkoutStarted: number;
    paidConversion: number;
  }>;

  /** Get the previous week's scorecard (for trends) */
  getPreviousScorecard(week: string): Promise<PMFScorecard | null>;
}

// =============================================================================
// SCORECARD COMPUTATION
// =============================================================================

/**
 * Compute the weekly PMF scorecard.
 *
 * @param week - ISO week string (e.g., "2026-W07")
 * @param provider - Data provider (database queries or mock)
 */
export async function computeScorecard(
  week: string,
  provider: ScorecardDataProvider,
): Promise<PMFScorecard> {
  // Fetch all data in parallel
  const [users, nps, seanEllis, funnel, prevScorecard] = await Promise.all([
    provider.getUserCounts(week),
    provider.getNPSData(week),
    provider.getSeanEllisData(week),
    provider.getFunnelCounts(week),
    provider.getPreviousScorecard(week),
  ]);

  // ── Compute metrics ────────────────────────────────────────────────

  // Sean Ellis: % very disappointed / total respondents
  const seanEllisScore = seanEllis.total > 0
    ? Math.round((seanEllis.veryDisappointed / seanEllis.total) * 100)
    : 0;

  // NPS: (promoters - detractors) / total * 100
  const npsScore = nps.total > 0
    ? Math.round(((nps.promoters - nps.detractors) / nps.total) * 100)
    : 0;

  // Activation rate
  const activationRate = users.totalUsers > 0
    ? Math.round((users.activatedUsers / users.totalUsers) * 100)
    : 0;

  // Week-over-week retention
  const weeklyRetention = users.previousWeekUsers > 0
    ? Math.round((users.returningUsers / users.previousWeekUsers) * 100)
    : 0;

  // Free-to-paid conversion
  const freeToPayConversion = users.totalUsers > 0
    ? Math.round((users.paidConversions / users.totalUsers) * 1000) / 10 // One decimal
    : 0;

  // ── Funnel conversion rates ────────────────────────────────────────

  const safeDiv = (a: number, b: number): number =>
    b > 0 ? Math.round((a / b) * 1000) / 10 : 0;

  const funnelRates = {
    landingToMuseumSelect: safeDiv(funnel.museumSelected, funnel.landing),
    museumSelectToTourStart: safeDiv(funnel.tourStarted, funnel.museumSelected),
    tourStartToFirstAudio: safeDiv(funnel.firstAudio, funnel.tourStarted),
    firstAudioToCompletion: safeDiv(funnel.tourCompleted, funnel.firstAudio),
    completionToReturnVisit: safeDiv(funnel.returnVisit, funnel.tourCompleted),
    returnVisitToPayment: safeDiv(funnel.paidConversion, funnel.returnVisit),
    overallLandingToPayment: safeDiv(funnel.paidConversion, funnel.landing),
  };

  // ── Trends ─────────────────────────────────────────────────────────

  const trends = {
    seanEllisDelta: prevScorecard ? seanEllisScore - prevScorecard.seanEllisScore : 0,
    npsDelta: prevScorecard ? npsScore - prevScorecard.npsScore : 0,
    activationDelta: prevScorecard ? activationRate - prevScorecard.activationRate : 0,
    retentionDelta: prevScorecard ? weeklyRetention - prevScorecard.weeklyRetention : 0,
    conversionDelta: prevScorecard ? freeToPayConversion - prevScorecard.freeToPayConversion : 0,
  };

  // ── Grade ──────────────────────────────────────────────────────────

  const grade = computeGrade(seanEllisScore, npsScore);

  // ── Update Prometheus gauges ───────────────────────────────────────

  registry.set(pmfSeanEllisScore, {}, seanEllisScore);
  registry.set(pmfWeeklyRetentionPct, {}, weeklyRetention);
  registry.set(pmfActivationRatePct, {}, activationRate);
  registry.set(pmfNpsScore, {}, npsScore);
  registry.set(pmfFreeToPayConversionPct, {}, freeToPayConversion);

  return {
    computedAt: new Date().toISOString(),
    week,
    seanEllisScore,
    npsScore,
    activationRate,
    weeklyRetention,
    freeToPayConversion,
    grade,
    counts: {
      totalUsersInCohort: users.totalUsers,
      activatedUsers: users.activatedUsers,
      returningUsers: users.returningUsers,
      previousWeekUsers: users.previousWeekUsers,
      paidConversions: users.paidConversions,
      npsResponses: nps.total,
      seanEllisResponses: seanEllis.total,
      toursCompleted: funnel.tourCompleted,
      toursAbandoned: funnel.tourAbandoned,
    },
    funnel: funnelRates,
    trends,
  };
}

// =============================================================================
// GRADE COMPUTATION
// =============================================================================

export function computeGrade(seanEllisScore: number, npsScore: number): PMFGrade {
  if (seanEllisScore >= 40 && npsScore >= 50) return "A";
  if (seanEllisScore >= 30 && npsScore >= 30) return "B";
  if (seanEllisScore >= 20 || npsScore >= 20) return "C";
  return "D";
}

// =============================================================================
// FORMAT FOR DISPLAY
// =============================================================================

/**
 * Format the scorecard as a human-readable report (for Slack, email, CI).
 */
export function formatScorecard(sc: PMFScorecard): string {
  const lines: string[] = [];
  const trend = (val: number): string =>
    val > 0 ? `(+${val})` : val < 0 ? `(${val})` : "(=)";

  const gradeEmoji = { A: "🟢", B: "🟡", C: "🟠", D: "🔴" }[sc.grade];

  lines.push(`╔═══════════════════════════════════════════════════════╗`);
  lines.push(`║       PMF SCORECARD — ${sc.week}                     ║`);
  lines.push(`╚═══════════════════════════════════════════════════════╝`);
  lines.push(``);
  lines.push(`  Overall Grade: ${gradeEmoji} ${sc.grade}`);
  lines.push(``);
  lines.push(`── Key Metrics ─────────────────────────────────────────`);
  lines.push(`  Sean Ellis Score:     ${sc.seanEllisScore}% ${trend(sc.trends.seanEllisDelta)}`);
  lines.push(`  NPS:                  ${sc.npsScore} ${trend(sc.trends.npsDelta)}`);
  lines.push(`  Activation Rate:      ${sc.activationRate}% ${trend(sc.trends.activationDelta)}`);
  lines.push(`  Weekly Retention:     ${sc.weeklyRetention}% ${trend(sc.trends.retentionDelta)}`);
  lines.push(`  Free→Paid Conv:       ${sc.freeToPayConversion}% ${trend(sc.trends.conversionDelta)}`);
  lines.push(``);
  lines.push(`── Funnel ──────────────────────────────────────────────`);
  lines.push(`  Landing → Museum:     ${sc.funnel.landingToMuseumSelect}%`);
  lines.push(`  Museum → Tour Start:  ${sc.funnel.museumSelectToTourStart}%`);
  lines.push(`  Tour Start → Audio:   ${sc.funnel.tourStartToFirstAudio}%`);
  lines.push(`  Audio → Completion:   ${sc.funnel.firstAudioToCompletion}%`);
  lines.push(`  Completion → Return:  ${sc.funnel.completionToReturnVisit}%`);
  lines.push(`  Return → Payment:     ${sc.funnel.returnVisitToPayment}%`);
  lines.push(`  Overall L→P:          ${sc.funnel.overallLandingToPayment}%`);
  lines.push(``);
  lines.push(`── Volumes ─────────────────────────────────────────────`);
  lines.push(`  Users in cohort:      ${sc.counts.totalUsersInCohort}`);
  lines.push(`  Tours completed:      ${sc.counts.toursCompleted}`);
  lines.push(`  Tours abandoned:      ${sc.counts.toursAbandoned}`);
  lines.push(`  NPS responses:        ${sc.counts.npsResponses}`);
  lines.push(`  Paid conversions:     ${sc.counts.paidConversions}`);
  lines.push(``);
  lines.push(`═════════════════════════════════════════════════════════`);
  lines.push(`  ${gradeEmoji} Grade ${sc.grade}: ${gradeDescription(sc.grade)}`);
  lines.push(`═════════════════════════════════════════════════════════`);

  return lines.join("\n");
}

function gradeDescription(grade: PMFGrade): string {
  switch (grade) {
    case "A": return "Strong PMF. Focus on scaling growth channels.";
    case "B": return "Early PMF signals. Double down on what's working.";
    case "C": return "Approaching PMF. Identify and fix key dropoff points.";
    case "D": return "Pre-PMF. Talk to users, iterate on core value prop.";
  }
}

// =============================================================================
// ISO WEEK HELPERS
// =============================================================================

/**
 * Get the ISO week string for a date (e.g., "2026-W07").
 *
 * Uses UTC getters consistently to avoid timezone-shift bugs.
 */
export function getISOWeek(date: Date = new Date()): string {
  // Use UTC getters to avoid local-time day shifts
  const d = new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()));
  d.setUTCDate(d.getUTCDate() + 4 - (d.getUTCDay() || 7));
  const yearStart = new Date(Date.UTC(d.getUTCFullYear(), 0, 1));
  const weekNo = Math.ceil(((d.getTime() - yearStart.getTime()) / 86400000 + 1) / 7);
  return `${d.getUTCFullYear()}-W${String(weekNo).padStart(2, "0")}`;
}

/**
 * Get the previous ISO week string.
 */
export function getPreviousISOWeek(week: string): string {
  // Parse "2026-W07" → date → subtract 7 days → get ISO week
  const match = week.match(/^(\d{4})-W(\d{2})$/);
  if (!match) return week;

  const year = parseInt(match[1], 10);
  const weekNum = parseInt(match[2], 10);

  // Approximate: Jan 4 is always in week 1
  const jan4 = new Date(Date.UTC(year, 0, 4));
  const dayOfWeek = jan4.getUTCDay() || 7;
  const mondayW1 = new Date(jan4.getTime() - (dayOfWeek - 1) * 86400000);
  const targetMonday = new Date(mondayW1.getTime() + (weekNum - 1) * 7 * 86400000);
  const prevMonday = new Date(targetMonday.getTime() - 7 * 86400000);

  return getISOWeek(prevMonday);
}
