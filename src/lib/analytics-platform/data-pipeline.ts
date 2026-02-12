/**
 * =============================================================================
 * DATA PIPELINE — Near-real-time and warehouse analytics processing
 * =============================================================================
 *
 * Defines the data pipeline architecture for moving events from collection
 * to queryable analytics stores.
 *
 * TWO PATHS:
 *
 *   1. REAL-TIME PATH (Kafka → Materialized Views / Redis)
 *      Latency: < 30s end-to-end
 *      Used for: live dashboards, real-time alerting, concurrent user counts
 *
 *   2. WAREHOUSE PATH (Kafka → S3 → BigQuery/Snowflake)
 *      Latency: 5-15 minutes
 *      Used for: cohort analysis, funnel reporting, partner QBRs, executive dashboards
 *
 * PIPELINE STAGES:
 *
 *   ┌────────────┐    ┌──────────┐    ┌───────────────┐    ┌───────────┐
 *   │ Collection  │───►│  Ingest  │───►│  Transform    │───►│  Serve    │
 *   │ /api/events │    │  (Kafka) │    │  (Enrichment  │    │ (BQ/Redis │
 *   └────────────┘    └──────────┘    │   + QA)       │    │  /Grafana)│
 *                                     └───────────────┘    └───────────┘
 *
 * =============================================================================
 */

import type { EnrichmentStage } from "./instrumentation";

// =============================================================================
// TYPES
// =============================================================================

export type PipelinePath = "real_time" | "warehouse" | "both";

export type PipelineStageType =
  | "ingestion"
  | "validation"
  | "deduplication"
  | "enrichment"
  | "transformation"
  | "routing"
  | "loading"
  | "materialization";

export interface PipelineStage {
  id: string;
  name: string;
  type: PipelineStageType;
  description: string;
  path: PipelinePath;
  /** Maximum acceptable processing latency for this stage */
  maxLatencyMs: number;
  /** Input topic/queue/table */
  input: string;
  /** Output topic/queue/table */
  output: string;
  /** Scaling strategy */
  scaling: ScalingConfig;
  /** Error handling for this stage */
  errorHandling: StageErrorHandling;
  /** Monitoring queries */
  monitoring: StageMonitoring;
}

export interface ScalingConfig {
  strategy: "auto" | "fixed" | "manual";
  minInstances: number;
  maxInstances: number;
  /** Metric that triggers scaling */
  scaleOnMetric: string;
  /** Threshold for scaling up */
  scaleUpThreshold: number;
}

export interface StageErrorHandling {
  /** What to do on processing error */
  onError: "retry" | "dead_letter" | "skip_and_log";
  /** Max retries before dead-lettering */
  maxRetries: number;
  /** Dead letter queue/topic */
  deadLetterOutput: string;
  /** Alert on dead letter rate threshold */
  alertThresholdPerMinute: number;
}

export interface StageMonitoring {
  /** Events processed per second */
  throughputMetric: string;
  /** Processing latency (p50, p95, p99) */
  latencyMetric: string;
  /** Error rate */
  errorRateMetric: string;
  /** Queue/topic lag */
  lagMetric: string;
}

// =============================================================================
// WAREHOUSE SCHEMA
// =============================================================================

export interface WarehouseTable {
  name: string;
  description: string;
  schema: WarehouseColumn[];
  /** Partitioning strategy */
  partitionBy: string;
  /** Clustering keys for query performance */
  clusterBy: string[];
  /** Data retention policy */
  retentionDays: number;
  /** Approximate row growth per day */
  estimatedRowsPerDay: string;
  /** Key queries this table serves */
  keyQueries: string[];
}

export interface WarehouseColumn {
  name: string;
  type: "STRING" | "INT64" | "FLOAT64" | "BOOL" | "TIMESTAMP" | "DATE" | "JSON" | "ARRAY<STRING>";
  description: string;
  nullable: boolean;
}

export interface MaterializedView {
  name: string;
  description: string;
  /** Source table(s) */
  sources: string[];
  /** Refresh strategy */
  refreshStrategy: "streaming" | "scheduled";
  /** Refresh interval (for scheduled) */
  refreshIntervalMinutes?: number;
  /** Query definition (SQL-like pseudo-code) */
  query: string;
  /** Downstream consumers */
  consumers: string[];
}

// =============================================================================
// PIPELINE STAGES
// =============================================================================

export const PIPELINE_STAGES: PipelineStage[] = [
  // ── Stage 1: Ingestion ────────────────────────────────────
  {
    id: "ingest",
    name: "Event Ingestion",
    type: "ingestion",
    description: "Receive raw events from collector endpoint, validate envelope schema, write to Kafka",
    path: "both",
    maxLatencyMs: 100,
    input: "POST /api/events/collect",
    output: "kafka://events.raw",
    scaling: {
      strategy: "auto",
      minInstances: 2,
      maxInstances: 10,
      scaleOnMetric: "requests_per_second",
      scaleUpThreshold: 500,
    },
    errorHandling: {
      onError: "dead_letter",
      maxRetries: 0,
      deadLetterOutput: "kafka://events.raw.dlq",
      alertThresholdPerMinute: 50,
    },
    monitoring: {
      throughputMetric: "pipeline_ingest_events_per_second",
      latencyMetric: "pipeline_ingest_latency_ms",
      errorRateMetric: "pipeline_ingest_error_rate",
      lagMetric: "pipeline_ingest_queue_depth",
    },
  },

  // ── Stage 2: Validation ───────────────────────────────────
  {
    id: "validate",
    name: "Schema Validation",
    type: "validation",
    description: "Validate event against contract schema, check required fields, enforce types",
    path: "both",
    maxLatencyMs: 50,
    input: "kafka://events.raw",
    output: "kafka://events.validated",
    scaling: {
      strategy: "auto",
      minInstances: 2,
      maxInstances: 8,
      scaleOnMetric: "consumer_lag",
      scaleUpThreshold: 10000,
    },
    errorHandling: {
      onError: "dead_letter",
      maxRetries: 0,
      deadLetterOutput: "kafka://events.validation_failures",
      alertThresholdPerMinute: 100,
    },
    monitoring: {
      throughputMetric: "pipeline_validate_events_per_second",
      latencyMetric: "pipeline_validate_latency_ms",
      errorRateMetric: "pipeline_validate_rejection_rate",
      lagMetric: "pipeline_validate_consumer_lag",
    },
  },

  // ── Stage 3: Deduplication ────────────────────────────────
  {
    id: "dedup",
    name: "Deduplication",
    type: "deduplication",
    description: "Remove duplicate events using event_id with a 24-hour dedup window (Redis-backed bloom filter)",
    path: "both",
    maxLatencyMs: 20,
    input: "kafka://events.validated",
    output: "kafka://events.deduped",
    scaling: {
      strategy: "auto",
      minInstances: 2,
      maxInstances: 6,
      scaleOnMetric: "consumer_lag",
      scaleUpThreshold: 5000,
    },
    errorHandling: {
      onError: "skip_and_log",
      maxRetries: 1,
      deadLetterOutput: "kafka://events.dedup_errors",
      alertThresholdPerMinute: 10,
    },
    monitoring: {
      throughputMetric: "pipeline_dedup_events_per_second",
      latencyMetric: "pipeline_dedup_latency_ms",
      errorRateMetric: "pipeline_dedup_duplicate_rate",
      lagMetric: "pipeline_dedup_consumer_lag",
    },
  },

  // ── Stage 4: Enrichment ───────────────────────────────────
  {
    id: "enrich",
    name: "Event Enrichment",
    type: "enrichment",
    description: "Attach user segment, experiment variants, museum metadata",
    path: "both",
    maxLatencyMs: 200,
    input: "kafka://events.deduped",
    output: "kafka://events.enriched",
    scaling: {
      strategy: "auto",
      minInstances: 2,
      maxInstances: 8,
      scaleOnMetric: "consumer_lag",
      scaleUpThreshold: 8000,
    },
    errorHandling: {
      onError: "retry",
      maxRetries: 3,
      deadLetterOutput: "kafka://events.enrichment_failures",
      alertThresholdPerMinute: 20,
    },
    monitoring: {
      throughputMetric: "pipeline_enrich_events_per_second",
      latencyMetric: "pipeline_enrich_latency_ms",
      errorRateMetric: "pipeline_enrich_error_rate",
      lagMetric: "pipeline_enrich_consumer_lag",
    },
  },

  // ── Stage 5A: Real-Time Routing ───────────────────────────
  {
    id: "route_realtime",
    name: "Real-Time Routing",
    type: "routing",
    description: "Route enriched events to real-time materialized views and Redis aggregates",
    path: "real_time",
    maxLatencyMs: 50,
    input: "kafka://events.enriched",
    output: "redis://rt_aggregates + materialized_views",
    scaling: {
      strategy: "auto",
      minInstances: 2,
      maxInstances: 6,
      scaleOnMetric: "consumer_lag",
      scaleUpThreshold: 5000,
    },
    errorHandling: {
      onError: "skip_and_log",
      maxRetries: 1,
      deadLetterOutput: "kafka://events.rt_routing_errors",
      alertThresholdPerMinute: 10,
    },
    monitoring: {
      throughputMetric: "pipeline_rt_route_events_per_second",
      latencyMetric: "pipeline_rt_route_latency_ms",
      errorRateMetric: "pipeline_rt_route_error_rate",
      lagMetric: "pipeline_rt_route_consumer_lag",
    },
  },

  // ── Stage 5B: Warehouse Loading ───────────────────────────
  {
    id: "load_warehouse",
    name: "Warehouse Loading",
    type: "loading",
    description: "Batch enriched events to S3 (Parquet) → BigQuery via scheduled load jobs",
    path: "warehouse",
    maxLatencyMs: 900000, // 15 minutes
    input: "kafka://events.enriched",
    output: "s3://musestream-events/ → bigquery://analytics.events",
    scaling: {
      strategy: "auto",
      minInstances: 1,
      maxInstances: 4,
      scaleOnMetric: "batch_size_pending",
      scaleUpThreshold: 100000,
    },
    errorHandling: {
      onError: "retry",
      maxRetries: 5,
      deadLetterOutput: "s3://musestream-events-dlq/",
      alertThresholdPerMinute: 5,
    },
    monitoring: {
      throughputMetric: "pipeline_warehouse_load_events_per_batch",
      latencyMetric: "pipeline_warehouse_load_latency_ms",
      errorRateMetric: "pipeline_warehouse_load_error_rate",
      lagMetric: "pipeline_warehouse_load_pending_batches",
    },
  },
];

// =============================================================================
// WAREHOUSE TABLES
// =============================================================================

export const WAREHOUSE_TABLES: WarehouseTable[] = [
  {
    name: "events",
    description: "All analytics events (single source of truth)",
    schema: [
      { name: "event_id", type: "STRING", description: "Unique event ID (UUID)", nullable: false },
      { name: "event_name", type: "STRING", description: "Event name (e.g., tour.started)", nullable: false },
      { name: "event_domain", type: "STRING", description: "Event domain (e.g., tour, checkout)", nullable: false },
      { name: "timestamp", type: "TIMESTAMP", description: "Event timestamp (client clock)", nullable: false },
      { name: "received_at", type: "TIMESTAMP", description: "Server receive timestamp", nullable: false },
      { name: "user_id_hash", type: "STRING", description: "SHA-256 hashed user ID", nullable: false },
      { name: "session_id", type: "STRING", description: "Session ID", nullable: false },
      { name: "device_type", type: "STRING", description: "Device category", nullable: false },
      { name: "platform", type: "STRING", description: "Client platform", nullable: false },
      { name: "country", type: "STRING", description: "Country code", nullable: true },
      { name: "locale", type: "STRING", description: "User locale (BCP 47)", nullable: false },
      { name: "schema_version", type: "STRING", description: "Event schema version", nullable: false },
      { name: "properties", type: "JSON", description: "Event-specific properties (semi-structured)", nullable: false },
      { name: "user_segment", type: "STRING", description: "User segment at event time", nullable: true },
      { name: "experiment_variants", type: "JSON", description: "Active experiment variants", nullable: true },
      { name: "event_date", type: "DATE", description: "Partitioning date (derived from timestamp)", nullable: false },
    ],
    partitionBy: "event_date",
    clusterBy: ["event_name", "user_id_hash", "session_id"],
    retentionDays: 730, // 2 years
    estimatedRowsPerDay: "50,000-200,000",
    keyQueries: [
      "Funnel analysis (session → tour → completion → payment)",
      "DAU/WAU/MAU counts",
      "Cohort retention curves",
      "Revenue attribution",
    ],
  },

  {
    name: "sessions",
    description: "Sessionized view of user activity",
    schema: [
      { name: "session_id", type: "STRING", description: "Session ID", nullable: false },
      { name: "user_id_hash", type: "STRING", description: "Hashed user ID", nullable: false },
      { name: "session_start", type: "TIMESTAMP", description: "First event in session", nullable: false },
      { name: "session_end", type: "TIMESTAMP", description: "Last event in session", nullable: false },
      { name: "duration_minutes", type: "FLOAT64", description: "Session duration", nullable: false },
      { name: "event_count", type: "INT64", description: "Events in session", nullable: false },
      { name: "tours_started", type: "INT64", description: "Tours started", nullable: false },
      { name: "tours_completed", type: "INT64", description: "Tours completed", nullable: false },
      { name: "audio_minutes", type: "FLOAT64", description: "Total audio listened", nullable: false },
      { name: "revenue_cents", type: "INT64", description: "Revenue generated in session", nullable: false },
      { name: "entry_point", type: "STRING", description: "Session entry point", nullable: true },
      { name: "device_type", type: "STRING", description: "Device", nullable: false },
      { name: "country", type: "STRING", description: "Country", nullable: true },
      { name: "session_date", type: "DATE", description: "Partition date", nullable: false },
    ],
    partitionBy: "session_date",
    clusterBy: ["user_id_hash"],
    retentionDays: 730,
    estimatedRowsPerDay: "10,000-50,000",
    keyQueries: [
      "Session duration distribution",
      "Sessions per user per week",
      "Session-to-purchase conversion",
    ],
  },

  {
    name: "daily_kpis",
    description: "Pre-computed daily KPIs for fast dashboard queries",
    schema: [
      { name: "date", type: "DATE", description: "Report date", nullable: false },
      { name: "metric_name", type: "STRING", description: "KPI name", nullable: false },
      { name: "dimension", type: "STRING", description: "Breakdown dimension (overall, by museum, by plan)", nullable: false },
      { name: "dimension_value", type: "STRING", description: "Dimension value", nullable: false },
      { name: "value", type: "FLOAT64", description: "Metric value", nullable: false },
      { name: "previous_day_value", type: "FLOAT64", description: "Previous day value (for DoD)", nullable: true },
      { name: "seven_day_avg", type: "FLOAT64", description: "7-day moving average", nullable: true },
      { name: "computed_at", type: "TIMESTAMP", description: "When this row was computed", nullable: false },
    ],
    partitionBy: "date",
    clusterBy: ["metric_name", "dimension"],
    retentionDays: 1095, // 3 years
    estimatedRowsPerDay: "500-2,000",
    keyQueries: [
      "Executive dashboard (daily KPI trends)",
      "Week-over-week comparison",
      "Anomaly detection (value vs 7-day avg)",
    ],
  },

  {
    name: "partner_metrics",
    description: "Museum partner performance metrics for QBR reporting",
    schema: [
      { name: "date", type: "DATE", description: "Report date", nullable: false },
      { name: "partner_id", type: "STRING", description: "Partner museum ID", nullable: false },
      { name: "museum_id", type: "STRING", description: "Museum ID", nullable: false },
      { name: "tours_served", type: "INT64", description: "Tours delivered", nullable: false },
      { name: "tours_completed", type: "INT64", description: "Tours completed (≥80%)", nullable: false },
      { name: "unique_visitors", type: "INT64", description: "Unique visitors using MuseStream", nullable: false },
      { name: "avg_completion_pct", type: "FLOAT64", description: "Average completion %", nullable: false },
      { name: "avg_rating", type: "FLOAT64", description: "Average tour rating", nullable: true },
      { name: "revenue_share_cents", type: "INT64", description: "Revenue share owed", nullable: false },
      { name: "nps_score", type: "FLOAT64", description: "NPS score for this museum", nullable: true },
    ],
    partitionBy: "date",
    clusterBy: ["partner_id"],
    retentionDays: 1095,
    estimatedRowsPerDay: "50-200",
    keyQueries: [
      "Partner QBR reports (monthly/quarterly roll-ups)",
      "Partner health ranking",
      "Revenue share calculation",
    ],
  },
];

// =============================================================================
// MATERIALIZED VIEWS (real-time aggregates)
// =============================================================================

export const MATERIALIZED_VIEWS: MaterializedView[] = [
  {
    name: "mv_active_tours",
    description: "Currently active tour count by museum (real-time)",
    sources: ["events"],
    refreshStrategy: "streaming",
    query: `
      SELECT museum_id, COUNT(DISTINCT tour_id)
      FROM events
      WHERE event_name = 'tour.started'
        AND timestamp > NOW() - INTERVAL '2 hours'
        AND tour_id NOT IN (
          SELECT tour_id FROM events WHERE event_name = 'tour.completed'
        )
      GROUP BY museum_id
    `,
    consumers: ["real_time_dashboard", "partner_dashboard"],
  },
  {
    name: "mv_hourly_funnel",
    description: "Hourly funnel metrics for live product dashboard",
    sources: ["events"],
    refreshStrategy: "scheduled",
    refreshIntervalMinutes: 5,
    query: `
      SELECT
        DATE_TRUNC('hour', timestamp) AS hour,
        COUNT(DISTINCT CASE WHEN event_name = 'session.started' THEN session_id END) AS sessions,
        COUNT(DISTINCT CASE WHEN event_name = 'tour.started' THEN session_id END) AS tour_starts,
        COUNT(DISTINCT CASE WHEN event_name = 'tour.completed' THEN session_id END) AS tour_completions,
        COUNT(DISTINCT CASE WHEN event_name = 'checkout.completed' THEN session_id END) AS purchases
      FROM events
      WHERE event_date >= CURRENT_DATE - 2
      GROUP BY 1
    `,
    consumers: ["product_dashboard", "growth_dashboard"],
  },
  {
    name: "mv_revenue_realtime",
    description: "Rolling 24-hour revenue by plan and billing cycle",
    sources: ["events"],
    refreshStrategy: "streaming",
    query: `
      SELECT
        properties->>'plan_id' AS plan,
        properties->>'billing_cycle' AS cycle,
        SUM((properties->>'amount_cents')::int) AS total_cents,
        COUNT(*) AS transactions
      FROM events
      WHERE event_name = 'checkout.completed'
        AND timestamp > NOW() - INTERVAL '24 hours'
      GROUP BY 1, 2
    `,
    consumers: ["monetization_dashboard", "executive_dashboard"],
  },
  {
    name: "mv_error_rate",
    description: "Rolling error rate by type and severity (15-minute windows)",
    sources: ["events"],
    refreshStrategy: "streaming",
    query: `
      SELECT
        DATE_TRUNC('15 minutes', timestamp) AS window,
        properties->>'error_type' AS error_type,
        properties->>'severity' AS severity,
        COUNT(*) AS error_count
      FROM events
      WHERE event_name = 'system.error'
        AND timestamp > NOW() - INTERVAL '6 hours'
      GROUP BY 1, 2, 3
    `,
    consumers: ["reliability_dashboard", "alerting"],
  },
];

// =============================================================================
// FUNCTIONS
// =============================================================================

/** Get pipeline stages for a specific path */
export function getStagesForPath(path: PipelinePath): PipelineStage[] {
  return PIPELINE_STAGES.filter((s) => s.path === path || s.path === "both");
}

/** Calculate total pipeline latency budget for a path */
export function calculateLatencyBudget(path: PipelinePath): number {
  return getStagesForPath(path).reduce((sum, s) => sum + s.maxLatencyMs, 0);
}

/** Get warehouse table by name */
export function getWarehouseTable(name: string): WarehouseTable | undefined {
  return WAREHOUSE_TABLES.find((t) => t.name === name);
}

/** Get materialized view by name */
export function getMaterializedView(name: string): MaterializedView | undefined {
  return MATERIALIZED_VIEWS.find((v) => v.name === name);
}

/** Calculate total estimated storage per year (rough) */
export function estimateAnnualStorage(): { table: string; estimatedRowsPerYear: string }[] {
  return WAREHOUSE_TABLES.map((t) => ({
    table: t.name,
    estimatedRowsPerYear: t.estimatedRowsPerDay.replace(
      /(\d[\d,]*)-(\d[\d,]*)/,
      (_, lo, hi) => {
        const parseLo = parseInt(lo.replace(/,/g, "")) * 365;
        const parseHi = parseInt(hi.replace(/,/g, "")) * 365;
        return `${(parseLo / 1_000_000).toFixed(1)}M-${(parseHi / 1_000_000).toFixed(1)}M`;
      },
    ),
  }));
}
