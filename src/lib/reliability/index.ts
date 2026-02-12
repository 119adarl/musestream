/**
 * =============================================================================
 * RELIABILITY PROGRAM — Barrel Export
 * =============================================================================
 *
 * Complete reliability engineering program for MuseStream:
 *
 *   SLO DEFINITIONS        — SLOs/SLIs, error budgets, burn-rate alerts
 *   CIRCUIT BREAKER         — Circuit breaker, retry-with-jitter, idempotency
 *   DEGRADATION PATHS       — Graceful degradation for dependency failures
 *   CHAOS TESTS             — Load tests + chaos engineering scenarios
 *   RUNBOOKS                — Top 10 failure mode runbooks
 *   RELIABILITY DASHBOARDS  — Engineering + business health dashboards
 *
 * =============================================================================
 */

// ── SLO Definitions ──────────────────────────────────────────────────────
export {
  SLO_CATALOG,
  computeErrorBudget,
  checkBurnRate,
  generateSLOReview,
  getSLO,
  getSLOsByJourney,
  getAllBurnRateAlerts,
} from "./slo-definitions";
export type {
  SLODefinition,
  SLIDefinition,
  SLOTarget,
  ErrorBudget,
  BurnRateAlert,
  SLOReviewEntry,
  SLOCategory,
  BurnRateSeverity,
} from "./slo-definitions";

// ── Circuit Breaker + Retry + Idempotency ──────────────────────────────
export {
  CircuitBreaker,
  CircuitOpenError,
  retryWithJitter,
  computeRetryDelay,
  IdempotencyKeyManager,
  Bulkhead,
  elevenLabsBreaker,
  edgeTTSBreaker,
  dbBreaker,
  redisBreaker,
  llmBreaker,
  ttsBulkhead,
  llmBulkhead,
} from "./circuit-breaker";
export type {
  CircuitState,
  CircuitBreakerConfig,
  CircuitBreakerState,
  RetryConfig,
  RetryResult,
} from "./circuit-breaker";

// ── Degradation Paths ──────────────────────────────────────────────────
export {
  DEGRADATION_PATHS,
  LRUCache,
  DependencyHealthTracker,
  executeWithFallbacks,
  healthTracker,
} from "./degradation-paths";
export type {
  DependencyName,
  DegradationLevel,
  FallbackStep,
  DegradationPath,
  DependencyHealthStatus,
  SystemHealthSnapshot,
} from "./degradation-paths";

// ── Chaos Tests ────────────────────────────────────────────────────────
export {
  CHAOS_SCENARIOS,
  LOAD_TEST_PROFILES,
  simulateChaosScenario,
  simulateLoadTest,
  formatChaosReport,
  formatLoadTestReport,
} from "./chaos-tests";
export type {
  ChaosScenario,
  ChaosTestResult,
  ChaosObservation,
  ChaosAction,
  LoadTestProfile,
  LoadStage,
  LoadSuccessCriteria,
  LoadTestResult,
  LoadStageResult,
} from "./chaos-tests";

// ── Runbooks ───────────────────────────────────────────────────────────
export {
  RUNBOOK_CATALOG,
  getRunbook,
  getRunbookForAlert,
  formatRunbook,
} from "./runbooks";
export type { Runbook, RunbookStep } from "./runbooks";

// ── Reliability Dashboards ─────────────────────────────────────────────
export {
  ENGINEERING_RELIABILITY_DASHBOARD,
  BUSINESS_RELIABILITY_DASHBOARD,
  ALERTING_RULES,
  getAlertsBySeverity,
  getAlertRule,
  exportDashboardsJSON,
  exportAlertRulesYAML,
} from "./reliability-dashboards";
export type { AlertRule } from "./reliability-dashboards";
