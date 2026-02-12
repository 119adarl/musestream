/**
 * =============================================================================
 * ANALYTICS PLATFORM — Public API
 * =============================================================================
 *
 * Barrel export for the analytics data platform. This module provides:
 *
 *   1. Event Contracts   — Unified event schema with versioning and ownership
 *   2. Instrumentation   — Client + server tracking standards
 *   3. Data Pipeline     — Near-real-time and warehouse processing
 *   4. Data Quality      — Automated monitors for completeness, duplicates, drift
 *   5. KPI Definitions   — Single source of truth for all metrics + dashboards
 *   6. Cohort Retention  — Retention analysis by audience mode and museum
 *   7. Metric Alerting   — Anomaly detection and alerting
 *
 * =============================================================================
 */

// ── Event Contracts ─────────────────────────────────────────
export type {
  EventContract,
  EnvelopeSchema,
  ContractProperty,
  ContractConsumer,
  ValidationRule,
  PropertyType,
  EventDomain,
  OwnerTeam,
} from "./event-contracts";

export {
  STANDARD_ENVELOPE,
  EVENT_CONTRACTS,
  getContract,
  getContractsByDomain,
  getCriticalContracts,
  getContractsByOwner,
  validateEvent,
  getAllConsumers,
  isBackwardCompatible,
} from "./event-contracts";

// ── Instrumentation ─────────────────────────────────────────
export type {
  InstrumentationConfig,
  RetryPolicy,
  EnrichmentRule,
  SamplingRule,
  PrivacyRule,
  TrackingImplementationPlan,
  InstrumentationSource,
  TransportMode,
  EnrichmentStage,
} from "./instrumentation";

export {
  CLIENT_INSTRUMENTATION,
  SERVER_INSTRUMENTATION,
  ENRICHMENT_RULES,
  SAMPLING_RULES,
  PRIVACY_RULES,
  TRACKING_PLAN,
  calculateRetryDelay,
  getSamplingRate,
  getEnrichmentsByStage,
  getPrivacyRulesByStage,
  getTrackingPlan,
  findUnplannedEvents,
} from "./instrumentation";

// ── Data Pipeline ───────────────────────────────────────────
export type {
  PipelineStage,
  ScalingConfig,
  StageErrorHandling,
  StageMonitoring,
  WarehouseTable,
  WarehouseColumn,
  MaterializedView,
  PipelinePath,
  PipelineStageType,
} from "./data-pipeline";

export {
  PIPELINE_STAGES,
  WAREHOUSE_TABLES,
  MATERIALIZED_VIEWS,
  getStagesForPath,
  calculateLatencyBudget,
  getWarehouseTable,
  getMaterializedView,
  estimateAnnualStorage,
} from "./data-pipeline";

// ── Data Quality ────────────────────────────────────────────
export type {
  DataQualityCheck,
  FailureAction,
  DataQualityReport,
  CheckResult,
  SchemaRegistry,
  SchemaField,
  QualityCheckCategory,
  CheckSeverity,
  CheckSchedule,
} from "./data-quality";

export {
  DATA_QUALITY_CHECKS,
  getChecksByCategory,
  getCriticalChecks,
  getChecksBySchedule,
  runCheck,
  generateReport,
  calculateQualityScore,
} from "./data-quality";

// ── KPI Definitions ─────────────────────────────────────────
export type {
  KPIDefinition,
  MetricThreshold,
  DashboardSpec,
  DashboardSection,
  MetricLevel,
  MetricDomain,
  AggregationType,
  TimeGrain,
  DashboardFamily,
} from "./kpi-definitions";

export {
  KPI_DEFINITIONS,
  DASHBOARD_SPECS,
  getKPI,
  getKPIsByLevel,
  getKPIsByDomain,
  getKPIsForDashboard,
  getDashboardSpec,
  validateDashboards,
  evaluateThreshold,
} from "./kpi-definitions";

// ── Cohort Retention ────────────────────────────────────────
export type {
  CohortDefinition,
  RetentionBenchmark,
  RetentionQuery,
  RetentionResult,
  CohortComparison,
  CohortType,
  RetentionWindow,
  CohortSegment,
} from "./cohort-retention";

export {
  COHORT_DEFINITIONS,
  RETENTION_QUERIES,
  COHORT_COMPARISONS,
  getCohort,
  getQueriesForCohort,
  getBenchmark,
  evaluateRetention,
  getComparisonsForSegment,
  computeMockRetention,
} from "./cohort-retention";

// ── Metric Alerting ─────────────────────────────────────────
export type {
  AlertRule,
  DetectionConfig,
  AlertRouting,
  AlertContext,
  AlertSuppressionRule,
  AlertEscalation,
  EscalationLevel,
  AlertSeverity,
  AlertChannel,
  DetectionMethod,
  EscalationPolicy,
} from "./metric-alerting";

export {
  ALERT_RULES,
  SUPPRESSION_RULES,
  ESCALATION_POLICIES,
  getAlertRule,
  getEnabledAlerts,
  getAlertsBySeverity,
  getAlertsForKPI,
  evaluateStaticThreshold,
  evaluateZScore,
  evaluatePercentageChange,
  isSuppressed,
  getEscalationPolicy,
  getCurrentEscalationLevel,
} from "./metric-alerting";
