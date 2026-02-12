/**
 * =============================================================================
 * DATA QUALITY — Monitors for missing events, duplicates, schema drift, outliers
 * =============================================================================
 *
 * DATA TRUST = f(completeness, accuracy, timeliness, consistency)
 *
 * This module defines automated checks that run continuously against the event
 * stream and warehouse to catch data quality issues BEFORE they corrupt dashboards.
 *
 * CHECK CATEGORIES:
 *   1. COMPLETENESS  — Missing events, unexpected volume drops
 *   2. DUPLICATES    — Exact and fuzzy duplicate detection
 *   3. SCHEMA DRIFT  — Unexpected property additions, type changes, missing fields
 *   4. OUTLIERS      — Anomalous values, impossible combinations
 *   5. FRESHNESS     — Data arrival latency, stale tables
 *   6. CONSISTENCY   — Cross-event invariant checks (e.g., completed tour has started event)
 *
 * SEVERITY:
 *   critical  → Page on-call, block dashboard refresh
 *   high      → Slack alert #data-quality, auto-investigate
 *   medium    → Logged, included in daily quality report
 *   low       → Tracked, reviewed weekly
 *
 * =============================================================================
 */

// =============================================================================
// TYPES
// =============================================================================

export type QualityCheckCategory =
  | "completeness"
  | "duplicates"
  | "schema_drift"
  | "outlier"
  | "freshness"
  | "consistency";

export type CheckSeverity = "critical" | "high" | "medium" | "low";
export type CheckSchedule = "streaming" | "hourly" | "daily" | "weekly";

export interface DataQualityCheck {
  id: string;
  name: string;
  description: string;
  category: QualityCheckCategory;
  severity: CheckSeverity;
  schedule: CheckSchedule;
  /** SQL or pseudo-code query that implements the check */
  query: string;
  /** Expected result (pass condition) */
  passCondition: string;
  /** What to do when the check fails */
  onFailure: FailureAction;
  /** Who is responsible for investigating failures */
  owner: string;
  /** Events or tables this check applies to */
  scope: string[];
}

export interface FailureAction {
  /** Alert channel(s) */
  alertChannels: string[];
  /** Should dashboard refresh be blocked? */
  blockDashboard: boolean;
  /** Auto-remediation if available */
  autoRemediation?: string;
  /** Runbook link */
  runbook: string;
}

export interface DataQualityReport {
  reportDate: string;
  totalChecks: number;
  passed: number;
  failed: number;
  checkResults: CheckResult[];
  overallScore: number;
}

export interface CheckResult {
  checkId: string;
  status: "pass" | "fail" | "warning" | "skip";
  message: string;
  value?: number;
  threshold?: number;
  timestamp: string;
}

export interface SchemaRegistry {
  eventName: string;
  version: string;
  properties: SchemaField[];
  registeredAt: string;
}

export interface SchemaField {
  name: string;
  type: string;
  required: boolean;
  /** Has this field been seen in recent events? */
  observedInLast24h: boolean;
}

// =============================================================================
// DATA QUALITY CHECKS
// =============================================================================

export const DATA_QUALITY_CHECKS: DataQualityCheck[] = [
  // ── Completeness ──────────────────────────────────────────

  {
    id: "dq_missing_critical_events",
    name: "Critical Event Volume Drop",
    description: "Alert if critical event volume drops below 50% of 7-day average for a 1-hour window",
    category: "completeness",
    severity: "critical",
    schedule: "hourly",
    query: `
      WITH hourly_counts AS (
        SELECT event_name, DATE_TRUNC('hour', timestamp) AS hour, COUNT(*) AS cnt
        FROM events
        WHERE event_name IN ('tour.started', 'session.started', 'checkout.completed')
          AND timestamp > NOW() - INTERVAL '8 days'
        GROUP BY 1, 2
      ),
      baselines AS (
        SELECT event_name, AVG(cnt) AS avg_hourly
        FROM hourly_counts
        WHERE hour < NOW() - INTERVAL '1 day'
        GROUP BY 1
      )
      SELECT h.event_name, h.cnt, b.avg_hourly
      FROM hourly_counts h JOIN baselines b ON h.event_name = b.event_name
      WHERE h.hour = DATE_TRUNC('hour', NOW() - INTERVAL '1 hour')
        AND h.cnt < b.avg_hourly * 0.5
    `,
    passCondition: "Query returns 0 rows (no events below threshold)",
    onFailure: {
      alertChannels: ["pagerduty", "slack_data_quality"],
      blockDashboard: true,
      autoRemediation: "Check pipeline health; verify collector endpoint is receiving events",
      runbook: "runbooks/data-quality/missing-critical-events.md",
    },
    owner: "platform",
    scope: ["tour.started", "session.started", "checkout.completed"],
  },

  {
    id: "dq_zero_events_window",
    name: "Zero Events in Window",
    description: "Alert if no events arrive for a 15-minute window (total system failure signal)",
    category: "completeness",
    severity: "critical",
    schedule: "streaming",
    query: `
      SELECT COUNT(*) AS event_count
      FROM events
      WHERE timestamp > NOW() - INTERVAL '15 minutes'
    `,
    passCondition: "event_count > 0",
    onFailure: {
      alertChannels: ["pagerduty", "slack_data_quality"],
      blockDashboard: true,
      autoRemediation: "Check Kafka cluster health, verify collector endpoint, check deployment status",
      runbook: "runbooks/data-quality/zero-events.md",
    },
    owner: "platform",
    scope: ["*"],
  },

  {
    id: "dq_event_coverage",
    name: "Event Contract Coverage",
    description: "All contracted events should have non-zero volume in the last 24 hours",
    category: "completeness",
    severity: "medium",
    schedule: "daily",
    query: `
      SELECT c.event_name
      FROM event_contracts c
      LEFT JOIN (
        SELECT DISTINCT event_name FROM events WHERE event_date = CURRENT_DATE - 1
      ) e ON c.event_name = e.event_name
      WHERE e.event_name IS NULL
    `,
    passCondition: "Query returns 0 rows (all events represented)",
    onFailure: {
      alertChannels: ["slack_data_quality"],
      blockDashboard: false,
      runbook: "runbooks/data-quality/missing-event-types.md",
    },
    owner: "platform",
    scope: ["*"],
  },

  // ── Duplicates ────────────────────────────────────────────

  {
    id: "dq_exact_duplicates",
    name: "Exact Duplicate Events",
    description: "Detect events with identical event_id (dedup stage failure)",
    category: "duplicates",
    severity: "high",
    schedule: "hourly",
    query: `
      SELECT event_id, COUNT(*) AS dupes
      FROM events
      WHERE event_date = CURRENT_DATE
      GROUP BY event_id
      HAVING COUNT(*) > 1
    `,
    passCondition: "Query returns 0 rows (no duplicates)",
    onFailure: {
      alertChannels: ["slack_data_quality"],
      blockDashboard: false,
      autoRemediation: "Trigger dedup reprocessing for affected event_ids",
      runbook: "runbooks/data-quality/duplicate-events.md",
    },
    owner: "platform",
    scope: ["*"],
  },

  {
    id: "dq_near_duplicates",
    name: "Near-Duplicate Events",
    description: "Detect likely duplicates: same user, event, and timestamp within 2 seconds",
    category: "duplicates",
    severity: "medium",
    schedule: "daily",
    query: `
      SELECT user_id_hash, event_name, COUNT(*) AS cluster_size
      FROM events
      WHERE event_date = CURRENT_DATE - 1
      GROUP BY user_id_hash, event_name, DATE_TRUNC('second', timestamp) / 2
      HAVING COUNT(*) > 3
    `,
    passCondition: "Cluster count < 0.1% of total events",
    onFailure: {
      alertChannels: ["slack_data_quality"],
      blockDashboard: false,
      runbook: "runbooks/data-quality/near-duplicates.md",
    },
    owner: "platform",
    scope: ["*"],
  },

  // ── Schema Drift ──────────────────────────────────────────

  {
    id: "dq_unexpected_properties",
    name: "Unexpected Event Properties",
    description: "Detect events containing properties not in the contract schema",
    category: "schema_drift",
    severity: "medium",
    schedule: "daily",
    query: `
      SELECT event_name, property_name
      FROM (
        SELECT event_name, JSONB_OBJECT_KEYS(properties) AS property_name
        FROM events
        WHERE event_date = CURRENT_DATE - 1
      ) observed
      LEFT JOIN event_contract_properties expected
        ON observed.event_name = expected.event_name
        AND observed.property_name = expected.property_name
      WHERE expected.property_name IS NULL
    `,
    passCondition: "Query returns 0 rows (no unexpected properties)",
    onFailure: {
      alertChannels: ["slack_data_quality"],
      blockDashboard: false,
      runbook: "runbooks/data-quality/schema-drift.md",
    },
    owner: "platform",
    scope: ["*"],
  },

  {
    id: "dq_missing_required_fields",
    name: "Missing Required Fields",
    description: "Events with NULL values in required fields",
    category: "schema_drift",
    severity: "high",
    schedule: "hourly",
    query: `
      SELECT event_name, COUNT(*) AS violations
      FROM events
      WHERE event_date >= CURRENT_DATE - 1
        AND (user_id_hash IS NULL OR session_id IS NULL OR event_name IS NULL)
      GROUP BY event_name
    `,
    passCondition: "Query returns 0 rows",
    onFailure: {
      alertChannels: ["slack_data_quality", "pagerduty"],
      blockDashboard: true,
      autoRemediation: "Quarantine affected events; investigate collector validation bypass",
      runbook: "runbooks/data-quality/missing-required-fields.md",
    },
    owner: "platform",
    scope: ["*"],
  },

  {
    id: "dq_schema_version_mismatch",
    name: "Schema Version Mismatch",
    description: "Events arriving with schema version not matching current contract",
    category: "schema_drift",
    severity: "medium",
    schedule: "daily",
    query: `
      SELECT event_name, schema_version, COUNT(*) AS cnt
      FROM events
      WHERE event_date = CURRENT_DATE - 1
      GROUP BY 1, 2
      HAVING schema_version != (
        SELECT version FROM event_contracts WHERE name = events.event_name
      )
    `,
    passCondition: "Query returns 0 rows or only previous version (grace period)",
    onFailure: {
      alertChannels: ["slack_data_quality"],
      blockDashboard: false,
      runbook: "runbooks/data-quality/schema-version-mismatch.md",
    },
    owner: "platform",
    scope: ["*"],
  },

  // ── Outliers ──────────────────────────────────────────────

  {
    id: "dq_impossible_values",
    name: "Impossible Property Values",
    description: "Detect clearly invalid values (negative durations, >100% completion, future timestamps)",
    category: "outlier",
    severity: "high",
    schedule: "hourly",
    query: `
      SELECT event_name, 'negative_duration' AS issue, COUNT(*) AS cnt
      FROM events
      WHERE event_name = 'tour.completed'
        AND (properties->>'duration_minutes')::float < 0
        AND event_date >= CURRENT_DATE - 1
      GROUP BY 1

      UNION ALL

      SELECT event_name, 'over_100_pct' AS issue, COUNT(*) AS cnt
      FROM events
      WHERE event_name = 'tour.completed'
        AND (properties->>'completion_pct')::float > 100
        AND event_date >= CURRENT_DATE - 1
      GROUP BY 1

      UNION ALL

      SELECT event_name, 'future_timestamp' AS issue, COUNT(*) AS cnt
      FROM events
      WHERE timestamp > NOW() + INTERVAL '5 minutes'
        AND event_date >= CURRENT_DATE - 1
      GROUP BY 1
    `,
    passCondition: "Query returns 0 rows",
    onFailure: {
      alertChannels: ["slack_data_quality"],
      blockDashboard: false,
      autoRemediation: "Flag events for review; check client clock drift",
      runbook: "runbooks/data-quality/impossible-values.md",
    },
    owner: "product",
    scope: ["tour.completed", "*"],
  },

  {
    id: "dq_outlier_session_duration",
    name: "Session Duration Outliers",
    description: "Sessions longer than 8 hours or shorter than 1 second are suspect",
    category: "outlier",
    severity: "low",
    schedule: "daily",
    query: `
      SELECT session_id, duration_minutes
      FROM sessions
      WHERE session_date = CURRENT_DATE - 1
        AND (duration_minutes > 480 OR duration_minutes < 0.017)
    `,
    passCondition: "Outlier sessions < 0.5% of total",
    onFailure: {
      alertChannels: ["slack_data_quality"],
      blockDashboard: false,
      runbook: "runbooks/data-quality/session-outliers.md",
    },
    owner: "product",
    scope: ["sessions"],
  },

  // ── Freshness ─────────────────────────────────────────────

  {
    id: "dq_warehouse_freshness",
    name: "Warehouse Data Freshness",
    description: "Verify warehouse tables are updated within SLA (15 minutes for events, 1 hour for aggregates)",
    category: "freshness",
    severity: "high",
    schedule: "streaming",
    query: `
      SELECT table_name, MAX(received_at) AS latest, NOW() - MAX(received_at) AS staleness
      FROM (
        SELECT 'events' AS table_name, received_at FROM events
        UNION ALL
        SELECT 'daily_kpis', computed_at FROM daily_kpis
      ) t
      GROUP BY table_name
      HAVING staleness > CASE
        WHEN table_name = 'events' THEN INTERVAL '15 minutes'
        WHEN table_name = 'daily_kpis' THEN INTERVAL '2 hours'
      END
    `,
    passCondition: "Query returns 0 rows (all tables within freshness SLA)",
    onFailure: {
      alertChannels: ["slack_data_quality", "pagerduty"],
      blockDashboard: true,
      autoRemediation: "Trigger warehouse load job manually; check pipeline lag",
      runbook: "runbooks/data-quality/warehouse-freshness.md",
    },
    owner: "platform",
    scope: ["events", "daily_kpis"],
  },

  // ── Consistency ───────────────────────────────────────────

  {
    id: "dq_orphan_completions",
    name: "Orphan Tour Completions",
    description: "tour.completed events without matching tour.started event (data loss signal)",
    category: "consistency",
    severity: "high",
    schedule: "daily",
    query: `
      SELECT c.tour_id
      FROM events c
      LEFT JOIN events s ON c.properties->>'tour_id' = s.properties->>'tour_id'
        AND s.event_name = 'tour.started'
      WHERE c.event_name = 'tour.completed'
        AND c.event_date = CURRENT_DATE - 1
        AND s.event_id IS NULL
    `,
    passCondition: "Orphan rate < 1% of total completions",
    onFailure: {
      alertChannels: ["slack_data_quality"],
      blockDashboard: false,
      autoRemediation: "Back-fill missing tour.started events from server logs if possible",
      runbook: "runbooks/data-quality/orphan-completions.md",
    },
    owner: "product",
    scope: ["tour.started", "tour.completed"],
  },

  {
    id: "dq_revenue_reconciliation",
    name: "Revenue Reconciliation",
    description: "Compare event-based revenue with Stripe-reported revenue (must be within 2%)",
    category: "consistency",
    severity: "critical",
    schedule: "daily",
    query: `
      WITH event_revenue AS (
        SELECT SUM((properties->>'amount_cents')::int) AS event_total
        FROM events
        WHERE event_name = 'checkout.completed' AND event_date = CURRENT_DATE - 1
      ),
      stripe_revenue AS (
        SELECT SUM(amount) AS stripe_total FROM stripe_payments WHERE date = CURRENT_DATE - 1
      )
      SELECT event_total, stripe_total,
             ABS(event_total - stripe_total)::float / NULLIF(stripe_total, 0) AS drift_pct
      FROM event_revenue, stripe_revenue
      WHERE ABS(event_total - stripe_total)::float / NULLIF(stripe_total, 0) > 0.02
    `,
    passCondition: "Query returns 0 rows (drift < 2%)",
    onFailure: {
      alertChannels: ["pagerduty", "slack_data_quality", "slack_finance"],
      blockDashboard: true,
      runbook: "runbooks/data-quality/revenue-reconciliation.md",
    },
    owner: "growth",
    scope: ["checkout.completed"],
  },
];

// =============================================================================
// FUNCTIONS
// =============================================================================

/** Get all checks by category */
export function getChecksByCategory(category: QualityCheckCategory): DataQualityCheck[] {
  return DATA_QUALITY_CHECKS.filter((c) => c.category === category);
}

/** Get all critical checks */
export function getCriticalChecks(): DataQualityCheck[] {
  return DATA_QUALITY_CHECKS.filter((c) => c.severity === "critical");
}

/** Get checks by schedule */
export function getChecksBySchedule(schedule: CheckSchedule): DataQualityCheck[] {
  return DATA_QUALITY_CHECKS.filter((c) => c.schedule === schedule);
}

/** Simulate running a quality check (returns mock result) */
export function runCheck(check: DataQualityCheck, mockValue?: number): CheckResult {
  const passed = mockValue === undefined || mockValue === 0;
  return {
    checkId: check.id,
    status: passed ? "pass" : check.severity === "critical" ? "fail" : "warning",
    message: passed
      ? `${check.name}: PASS`
      : `${check.name}: FAIL — found ${mockValue} violations`,
    value: mockValue,
    timestamp: new Date().toISOString(),
  };
}

/** Generate a quality report for all checks */
export function generateReport(results: CheckResult[]): DataQualityReport {
  const passed = results.filter((r) => r.status === "pass").length;
  const failed = results.filter((r) => r.status === "fail").length;
  const score = results.length > 0 ? Math.round((passed / results.length) * 100) : 100;

  return {
    reportDate: new Date().toISOString().split("T")[0],
    totalChecks: results.length,
    passed,
    failed,
    checkResults: results,
    overallScore: score,
  };
}

/** Calculate overall data quality score (0-100) */
export function calculateQualityScore(results: CheckResult[]): number {
  if (results.length === 0) return 100;

  const weights: Record<string, number> = { critical: 4, high: 3, medium: 2, low: 1 };
  let totalWeight = 0;
  let passedWeight = 0;

  for (const result of results) {
    const check = DATA_QUALITY_CHECKS.find((c) => c.id === result.checkId);
    const weight = weights[check?.severity ?? "medium"];
    totalWeight += weight;
    if (result.status === "pass") passedWeight += weight;
  }

  return totalWeight > 0 ? Math.round((passedWeight / totalWeight) * 100) : 100;
}
