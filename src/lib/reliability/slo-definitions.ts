/**
 * =============================================================================
 * SLO DEFINITIONS — Service Level Objectives, SLIs, Error Budgets, Burn-Rate
 * =============================================================================
 *
 * Defines SLOs for every critical user journey:
 *
 *   JOURNEY 1: Tour generation  — success rate + latency
 *   JOURNEY 2: TTS synthesis    — success rate + latency
 *   JOURNEY 3: Session restore  — success rate
 *   JOURNEY 4: Group tour sync  — reliability + latency
 *   JOURNEY 5: Billing webhook  — processing success rate
 *   JOURNEY 6: API overall      — availability + error rate
 *
 * Each SLO includes:
 *   • SLI definition (what we measure)
 *   • SLO target (what we promise)
 *   • Error budget (how much failure is acceptable)
 *   • Burn-rate alert thresholds (when to wake someone up)
 *   • PromQL expressions (how to query the metric)
 *
 * =============================================================================
 */

// =============================================================================
// TYPES
// =============================================================================

export type SLOCategory = "availability" | "latency" | "correctness" | "freshness";

export type BurnRateSeverity = "critical" | "high" | "medium" | "low";

export interface SLIDefinition {
  /** Human name */
  name: string;
  /** Category */
  category: SLOCategory;
  /** What we measure (plain English) */
  description: string;
  /** PromQL for good events */
  goodEventsQuery: string;
  /** PromQL for total events */
  totalEventsQuery: string;
  /** PromQL for the SLI ratio (good/total) */
  sliQuery: string;
  /** Unit for latency SLIs */
  unit?: string;
}

export interface SLOTarget {
  /** SLO target as a ratio (e.g., 0.995 = 99.5%) */
  target: number;
  /** Display string */
  targetDisplay: string;
  /** Rolling window (e.g., "30d") */
  window: string;
  /** Window in seconds */
  windowSeconds: number;
}

export interface ErrorBudget {
  /** Total budget as a ratio (1 - target) */
  budgetRatio: number;
  /** Budget in minutes per window (e.g., 99.5% over 30d = 216 min) */
  budgetMinutes: number;
  /** Current consumption estimation helper */
  consumptionQuery: string;
}

export interface BurnRateAlert {
  /** Alert name */
  name: string;
  /** Severity */
  severity: BurnRateSeverity;
  /** Burn rate multiplier (e.g., 14.4x = exhausts budget in 2h) */
  burnRate: number;
  /** Short window (fast burn detection) */
  shortWindow: string;
  /** Long window (sustained burn) */
  longWindow: string;
  /** Page (wake someone up) vs ticket (next business day) */
  action: "page" | "ticket";
  /** PromQL alert expression */
  alertQuery: string;
  /** Time to budget exhaustion at this burn rate */
  timeToExhaustion: string;
}

export interface SLODefinition {
  /** Unique ID */
  id: string;
  /** Human name */
  name: string;
  /** Which user journey */
  journey: string;
  /** SLI definition */
  sli: SLIDefinition;
  /** SLO target */
  target: SLOTarget;
  /** Error budget */
  errorBudget: ErrorBudget;
  /** Burn-rate alerts (multi-window) */
  burnRateAlerts: BurnRateAlert[];
  /** Associated runbook ID */
  runbookId: string;
  /** Dashboard panel ID */
  dashboardPanelId: string;
}

export interface SLOReviewEntry {
  sloId: string;
  period: string;
  sliActual: number;
  target: number;
  met: boolean;
  budgetRemaining: number;
  budgetConsumedPct: number;
  incidents: number;
  notes: string;
}

// =============================================================================
// SLO CATALOG
// =============================================================================

export const SLO_CATALOG: SLODefinition[] = [
  // ═══════════════════════════════════════════════════════════════════════════
  // JOURNEY 1: TOUR GENERATION
  // ═══════════════════════════════════════════════════════════════════════════

  {
    id: "slo-tour-gen-success",
    name: "Tour Generation Success Rate",
    journey: "Tour Generation",
    sli: {
      name: "Tour generation success ratio",
      category: "availability",
      description: "Fraction of tour generation requests that complete successfully (HTTP 2xx) within the pipeline timeout",
      goodEventsQuery: 'sum(musestream_tour_generations_total{success="true"})',
      totalEventsQuery: "sum(musestream_tour_generations_total)",
      sliQuery: 'sum(musestream_tour_generations_total{success="true"}) / sum(musestream_tour_generations_total)',
    },
    target: {
      target: 0.995,
      targetDisplay: "99.5%",
      window: "30d",
      windowSeconds: 2_592_000,
    },
    errorBudget: {
      budgetRatio: 0.005,
      budgetMinutes: 216, // 0.5% of 30 days
      consumptionQuery: '1 - (sum(musestream_tour_generations_total{success="true"}) / sum(musestream_tour_generations_total))',
    },
    burnRateAlerts: [
      {
        name: "TourGenBurnRateCritical",
        severity: "critical",
        burnRate: 14.4,
        shortWindow: "5m",
        longWindow: "1h",
        action: "page",
        alertQuery: '(1 - (sum(rate(musestream_tour_generations_total{success="true"}[1h])) / sum(rate(musestream_tour_generations_total[1h])))) / 0.005 > 14.4',
        timeToExhaustion: "2 hours",
      },
      {
        name: "TourGenBurnRateHigh",
        severity: "high",
        burnRate: 6,
        shortWindow: "30m",
        longWindow: "6h",
        action: "page",
        alertQuery: '(1 - (sum(rate(musestream_tour_generations_total{success="true"}[6h])) / sum(rate(musestream_tour_generations_total[6h])))) / 0.005 > 6',
        timeToExhaustion: "5 hours",
      },
      {
        name: "TourGenBurnRateMedium",
        severity: "medium",
        burnRate: 3,
        shortWindow: "2h",
        longWindow: "1d",
        action: "ticket",
        alertQuery: '(1 - (sum(rate(musestream_tour_generations_total{success="true"}[1d])) / sum(rate(musestream_tour_generations_total[1d])))) / 0.005 > 3',
        timeToExhaustion: "10 hours",
      },
    ],
    runbookId: "RB-001",
    dashboardPanelId: "slo-tour-gen",
  },

  {
    id: "slo-tour-gen-latency",
    name: "Tour Generation Latency (P95)",
    journey: "Tour Generation",
    sli: {
      name: "Tour generation P95 latency",
      category: "latency",
      description: "95th percentile latency for tour generation requests must be under 15 seconds",
      goodEventsQuery: 'sum(musestream_tour_generation_duration_ms_bucket{le="15000"})',
      totalEventsQuery: 'sum(musestream_tour_generation_duration_ms_bucket{le="+Inf"})',
      sliQuery: 'histogram_quantile(0.95, sum(rate(musestream_tour_generation_duration_ms_bucket[5m])) by (le))',
      unit: "ms",
    },
    target: {
      target: 0.95,
      targetDisplay: "P95 < 15s",
      window: "30d",
      windowSeconds: 2_592_000,
    },
    errorBudget: {
      budgetRatio: 0.05,
      budgetMinutes: 2_160,
      consumptionQuery: '1 - (sum(musestream_tour_generation_duration_ms_bucket{le="15000"}) / sum(musestream_tour_generation_duration_ms_bucket{le="+Inf"}))',
    },
    burnRateAlerts: [
      {
        name: "TourGenLatencyCritical",
        severity: "critical",
        burnRate: 14.4,
        shortWindow: "5m",
        longWindow: "1h",
        action: "page",
        alertQuery: 'histogram_quantile(0.95, sum(rate(musestream_tour_generation_duration_ms_bucket[5m])) by (le)) > 15000',
        timeToExhaustion: "2 hours",
      },
    ],
    runbookId: "RB-002",
    dashboardPanelId: "slo-tour-latency",
  },

  // ═══════════════════════════════════════════════════════════════════════════
  // JOURNEY 2: TTS SYNTHESIS
  // ═══════════════════════════════════════════════════════════════════════════

  {
    id: "slo-tts-success",
    name: "TTS Synthesis Success Rate",
    journey: "TTS Synthesis",
    sli: {
      name: "TTS request success ratio",
      category: "availability",
      description: "Fraction of TTS requests that return usable audio (from any provider or cache)",
      goodEventsQuery: 'sum(musestream_http_requests_total{route="/api/voice/tts",status=~"2.."})',
      totalEventsQuery: 'sum(musestream_http_requests_total{route="/api/voice/tts"})',
      sliQuery: 'sum(musestream_http_requests_total{route="/api/voice/tts",status=~"2.."}) / sum(musestream_http_requests_total{route="/api/voice/tts"})',
    },
    target: {
      target: 0.999,
      targetDisplay: "99.9%",
      window: "30d",
      windowSeconds: 2_592_000,
    },
    errorBudget: {
      budgetRatio: 0.001,
      budgetMinutes: 43,
      consumptionQuery: 'sum(musestream_http_requests_total{route="/api/voice/tts",status=~"5.."}) / sum(musestream_http_requests_total{route="/api/voice/tts"})',
    },
    burnRateAlerts: [
      {
        name: "TTSBurnRateCritical",
        severity: "critical",
        burnRate: 14.4,
        shortWindow: "5m",
        longWindow: "1h",
        action: "page",
        alertQuery: '(sum(rate(musestream_http_requests_total{route="/api/voice/tts",status=~"5.."}[1h])) / sum(rate(musestream_http_requests_total{route="/api/voice/tts"}[1h]))) / 0.001 > 14.4',
        timeToExhaustion: "2 hours",
      },
      {
        name: "TTSBurnRateHigh",
        severity: "high",
        burnRate: 6,
        shortWindow: "30m",
        longWindow: "6h",
        action: "page",
        alertQuery: '(sum(rate(musestream_http_requests_total{route="/api/voice/tts",status=~"5.."}[6h])) / sum(rate(musestream_http_requests_total{route="/api/voice/tts"}[6h]))) / 0.001 > 6',
        timeToExhaustion: "5 hours",
      },
    ],
    runbookId: "RB-003",
    dashboardPanelId: "slo-tts-success",
  },

  {
    id: "slo-tts-latency",
    name: "TTS Synthesis Latency (P95 + P50)",
    journey: "TTS Synthesis",
    sli: {
      name: "TTS request P95 latency",
      category: "latency",
      description: "P95 latency for TTS requests must be under 3 seconds; P50 under 500ms (cache hits)",
      goodEventsQuery: 'sum(musestream_tts_request_duration_ms_bucket{le="3000"})',
      totalEventsQuery: 'sum(musestream_tts_request_duration_ms_bucket{le="+Inf"})',
      sliQuery: 'histogram_quantile(0.95, sum(rate(musestream_tts_request_duration_ms_bucket[5m])) by (le))',
      unit: "ms",
    },
    target: {
      target: 0.95,
      targetDisplay: "P95 < 3s, P50 < 500ms",
      window: "30d",
      windowSeconds: 2_592_000,
    },
    errorBudget: {
      budgetRatio: 0.05,
      budgetMinutes: 2_160,
      consumptionQuery: '1 - (sum(musestream_tts_request_duration_ms_bucket{le="3000"}) / sum(musestream_tts_request_duration_ms_bucket{le="+Inf"}))',
    },
    burnRateAlerts: [
      {
        name: "TTSLatencyCritical",
        severity: "critical",
        burnRate: 14.4,
        shortWindow: "5m",
        longWindow: "1h",
        action: "page",
        alertQuery: 'histogram_quantile(0.95, sum(rate(musestream_tts_request_duration_ms_bucket[5m])) by (le)) > 3000',
        timeToExhaustion: "2 hours",
      },
    ],
    runbookId: "RB-004",
    dashboardPanelId: "slo-tts-latency",
  },

  // ═══════════════════════════════════════════════════════════════════════════
  // JOURNEY 3: SESSION RESTORE
  // ═══════════════════════════════════════════════════════════════════════════

  {
    id: "slo-session-restore",
    name: "Session Restore Success Rate",
    journey: "Session Restore",
    sli: {
      name: "Session restore success ratio",
      category: "availability",
      description: "Fraction of session restore attempts (returning visitor resumes tour) that succeed",
      goodEventsQuery: 'sum(musestream_http_requests_total{route="/api/session/restore",status=~"2.."})',
      totalEventsQuery: 'sum(musestream_http_requests_total{route="/api/session/restore"})',
      sliQuery: 'sum(musestream_http_requests_total{route="/api/session/restore",status=~"2.."}) / sum(musestream_http_requests_total{route="/api/session/restore"})',
    },
    target: {
      target: 0.999,
      targetDisplay: "99.9%",
      window: "30d",
      windowSeconds: 2_592_000,
    },
    errorBudget: {
      budgetRatio: 0.001,
      budgetMinutes: 43,
      consumptionQuery: 'sum(musestream_http_requests_total{route="/api/session/restore",status=~"5.."}) / sum(musestream_http_requests_total{route="/api/session/restore"})',
    },
    burnRateAlerts: [
      {
        name: "SessionRestoreCritical",
        severity: "critical",
        burnRate: 14.4,
        shortWindow: "5m",
        longWindow: "1h",
        action: "page",
        alertQuery: '(sum(rate(musestream_http_requests_total{route="/api/session/restore",status=~"5.."}[1h])) / sum(rate(musestream_http_requests_total{route="/api/session/restore"}[1h]))) / 0.001 > 14.4',
        timeToExhaustion: "2 hours",
      },
    ],
    runbookId: "RB-005",
    dashboardPanelId: "slo-session-restore",
  },

  // ═══════════════════════════════════════════════════════════════════════════
  // JOURNEY 4: GROUP TOUR SYNC
  // ═══════════════════════════════════════════════════════════════════════════

  {
    id: "slo-group-sync",
    name: "Group Tour Sync Reliability",
    journey: "Group Tour Sync",
    sli: {
      name: "Group sync message delivery success",
      category: "correctness",
      description: "Fraction of group sync messages delivered within 2 seconds to all group members",
      goodEventsQuery: 'sum(musestream_http_requests_total{route=~"/api/group/.*",status=~"2.."})',
      totalEventsQuery: 'sum(musestream_http_requests_total{route=~"/api/group/.*"})',
      sliQuery: 'sum(musestream_http_requests_total{route=~"/api/group/.*",status=~"2.."}) / sum(musestream_http_requests_total{route=~"/api/group/.*"})',
    },
    target: {
      target: 0.995,
      targetDisplay: "99.5%",
      window: "30d",
      windowSeconds: 2_592_000,
    },
    errorBudget: {
      budgetRatio: 0.005,
      budgetMinutes: 216,
      consumptionQuery: 'sum(musestream_http_requests_total{route=~"/api/group/.*",status=~"5.."}) / sum(musestream_http_requests_total{route=~"/api/group/.*"})',
    },
    burnRateAlerts: [
      {
        name: "GroupSyncCritical",
        severity: "critical",
        burnRate: 14.4,
        shortWindow: "5m",
        longWindow: "1h",
        action: "page",
        alertQuery: '(sum(rate(musestream_http_requests_total{route=~"/api/group/.*",status=~"5.."}[1h])) / sum(rate(musestream_http_requests_total{route=~"/api/group/.*"}[1h]))) / 0.005 > 14.4',
        timeToExhaustion: "2 hours",
      },
    ],
    runbookId: "RB-006",
    dashboardPanelId: "slo-group-sync",
  },

  // ═══════════════════════════════════════════════════════════════════════════
  // JOURNEY 5: BILLING WEBHOOKS
  // ═══════════════════════════════════════════════════════════════════════════

  {
    id: "slo-billing-webhook",
    name: "Billing Webhook Processing",
    journey: "Billing",
    sli: {
      name: "Webhook processing success ratio",
      category: "correctness",
      description: "Fraction of Stripe webhooks processed successfully (not dead-lettered)",
      goodEventsQuery: 'sum(musestream_http_requests_total{route="/api/webhooks/stripe",status="200"})',
      totalEventsQuery: 'sum(musestream_http_requests_total{route="/api/webhooks/stripe"})',
      sliQuery: 'sum(musestream_http_requests_total{route="/api/webhooks/stripe",status="200"}) / sum(musestream_http_requests_total{route="/api/webhooks/stripe"})',
    },
    target: {
      target: 0.999,
      targetDisplay: "99.9%",
      window: "30d",
      windowSeconds: 2_592_000,
    },
    errorBudget: {
      budgetRatio: 0.001,
      budgetMinutes: 43,
      consumptionQuery: 'sum(musestream_http_requests_total{route="/api/webhooks/stripe",status="500"}) / sum(musestream_http_requests_total{route="/api/webhooks/stripe"})',
    },
    burnRateAlerts: [
      {
        name: "BillingWebhookCritical",
        severity: "critical",
        burnRate: 14.4,
        shortWindow: "5m",
        longWindow: "1h",
        action: "page",
        alertQuery: '(sum(rate(musestream_http_requests_total{route="/api/webhooks/stripe",status="500"}[1h])) / sum(rate(musestream_http_requests_total{route="/api/webhooks/stripe"}[1h]))) / 0.001 > 14.4',
        timeToExhaustion: "2 hours",
      },
    ],
    runbookId: "RB-007",
    dashboardPanelId: "slo-billing-webhook",
  },

  // ═══════════════════════════════════════════════════════════════════════════
  // JOURNEY 6: API OVERALL
  // ═══════════════════════════════════════════════════════════════════════════

  {
    id: "slo-api-availability",
    name: "API Overall Availability",
    journey: "Platform",
    sli: {
      name: "API request success ratio",
      category: "availability",
      description: "Fraction of all API requests that return non-5xx responses",
      goodEventsQuery: 'sum(musestream_http_requests_total{status!~"5.."})',
      totalEventsQuery: "sum(musestream_http_requests_total)",
      sliQuery: 'sum(musestream_http_requests_total{status!~"5.."}) / sum(musestream_http_requests_total)',
    },
    target: {
      target: 0.999,
      targetDisplay: "99.9%",
      window: "30d",
      windowSeconds: 2_592_000,
    },
    errorBudget: {
      budgetRatio: 0.001,
      budgetMinutes: 43,
      consumptionQuery: 'sum(musestream_http_requests_total{status=~"5.."}) / sum(musestream_http_requests_total)',
    },
    burnRateAlerts: [
      {
        name: "APIAvailabilityCritical",
        severity: "critical",
        burnRate: 14.4,
        shortWindow: "5m",
        longWindow: "1h",
        action: "page",
        alertQuery: '(sum(rate(musestream_http_requests_total{status=~"5.."}[1h])) / sum(rate(musestream_http_requests_total[1h]))) / 0.001 > 14.4',
        timeToExhaustion: "2 hours",
      },
      {
        name: "APIAvailabilityHigh",
        severity: "high",
        burnRate: 6,
        shortWindow: "30m",
        longWindow: "6h",
        action: "page",
        alertQuery: '(sum(rate(musestream_http_requests_total{status=~"5.."}[6h])) / sum(rate(musestream_http_requests_total[6h]))) / 0.001 > 6',
        timeToExhaustion: "5 hours",
      },
      {
        name: "APIAvailabilityMedium",
        severity: "medium",
        burnRate: 1,
        shortWindow: "6h",
        longWindow: "3d",
        action: "ticket",
        alertQuery: '(sum(rate(musestream_http_requests_total{status=~"5.."}[3d])) / sum(rate(musestream_http_requests_total[3d]))) / 0.001 > 1',
        timeToExhaustion: "30 days",
      },
    ],
    runbookId: "RB-008",
    dashboardPanelId: "slo-api-avail",
  },
];

// =============================================================================
// ERROR BUDGET COMPUTATION
// =============================================================================

/** Compute error budget status for an SLO given current SLI measurement */
export function computeErrorBudget(
  slo: SLODefinition,
  currentSLI: number,
  windowElapsedPct: number,
): {
  budgetTotal: number;
  budgetConsumed: number;
  budgetRemaining: number;
  budgetRemainingPct: number;
  onTrack: boolean;
  projectedExhaustion: string | null;
} {
  const budgetTotal = slo.errorBudget.budgetRatio;
  const errorRate = 1 - currentSLI;
  const budgetConsumed = errorRate;
  const budgetRemaining = Math.max(0, budgetTotal - budgetConsumed);
  const budgetRemainingPct = budgetTotal > 0 ? (budgetRemaining / budgetTotal) * 100 : 100;

  const idealConsumed = budgetTotal * windowElapsedPct;
  const onTrack = budgetConsumed <= idealConsumed * 1.1; // 10% tolerance

  let projectedExhaustion: string | null = null;
  if (windowElapsedPct > 0 && budgetConsumed > 0) {
    const burnRate = budgetConsumed / windowElapsedPct;
    if (burnRate > 1) {
      const hoursRemaining = ((budgetTotal - budgetConsumed) / (burnRate * budgetTotal)) * (slo.target.windowSeconds / 3600);
      projectedExhaustion = `${Math.round(hoursRemaining)}h`;
    }
  }

  return { budgetTotal, budgetConsumed, budgetRemaining, budgetRemainingPct, onTrack, projectedExhaustion };
}

/** Check if a burn rate triggers an alert */
export function checkBurnRate(
  slo: SLODefinition,
  currentErrorRate: number,
): BurnRateAlert | null {
  for (const alert of slo.burnRateAlerts) {
    const burnRate = currentErrorRate / slo.errorBudget.budgetRatio;
    if (burnRate >= alert.burnRate) {
      return alert;
    }
  }
  return null;
}

// =============================================================================
// SLO REVIEW TEMPLATE
// =============================================================================

/** Generate a weekly SLO review report */
export function generateSLOReview(
  entries: SLOReviewEntry[],
  weekLabel: string,
): string {
  const lines: string[] = [];
  lines.push("═══════════════════════════════════════════════════════════════════");
  lines.push(`  WEEKLY SLO REVIEW — ${weekLabel}`);
  lines.push("═══════════════════════════════════════════════════════════════════");
  lines.push("");

  const met = entries.filter((e) => e.met).length;
  const missed = entries.filter((e) => !e.met).length;
  lines.push(`  SUMMARY: ${met} met, ${missed} missed, ${entries.length} total`);
  lines.push("");

  for (const entry of entries) {
    const slo = SLO_CATALOG.find((s) => s.id === entry.sloId);
    const status = entry.met ? "MET" : "MISSED";
    const icon = entry.met ? "  " : "* ";

    lines.push(`${icon}[${status.padEnd(6)}] ${slo?.name || entry.sloId}`);
    lines.push(`           SLI: ${(entry.sliActual * 100).toFixed(3)}%  |  Target: ${(entry.target * 100).toFixed(1)}%`);
    const remainPct = 100 - entry.budgetConsumedPct;
    lines.push(`           Budget: ${remainPct.toFixed(1)}% remaining  |  Incidents: ${entry.incidents}`);
    if (entry.notes) lines.push(`           Notes: ${entry.notes}`);
    lines.push("");
  }

  lines.push("  ACTION ITEMS:");
  for (const entry of entries.filter((e) => !e.met)) {
    const slo = SLO_CATALOG.find((s) => s.id === entry.sloId);
    lines.push(`    - ${slo?.name}: Review runbook ${slo?.runbookId}, schedule remediation`);
  }
  for (const entry of entries.filter((e) => e.budgetConsumedPct > 50 && e.met)) {
    const slo = SLO_CATALOG.find((s) => s.id === entry.sloId);
    lines.push(`    - ${slo?.name}: Budget at ${entry.budgetConsumedPct.toFixed(0)}% — proactive investigation recommended`);
  }

  lines.push("");
  lines.push("═══════════════════════════════════════════════════════════════════");
  return lines.join("\n");
}

// =============================================================================
// HELPERS
// =============================================================================

/** Get SLO by ID */
export function getSLO(id: string): SLODefinition | undefined {
  return SLO_CATALOG.find((s) => s.id === id);
}

/** Get all SLOs for a journey */
export function getSLOsByJourney(journey: string): SLODefinition[] {
  return SLO_CATALOG.filter((s) => s.journey === journey);
}

/** Get all burn-rate alerts across all SLOs */
export function getAllBurnRateAlerts(): Array<{ slo: SLODefinition; alert: BurnRateAlert }> {
  return SLO_CATALOG.flatMap((slo) =>
    slo.burnRateAlerts.map((alert) => ({ slo, alert })),
  );
}
