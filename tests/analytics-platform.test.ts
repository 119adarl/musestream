/**
 * =============================================================================
 * ANALYTICS PLATFORM — Comprehensive Test Suite
 * =============================================================================
 */

import { strict as assert } from "node:assert";

import {
  // Event Contracts
  EVENT_CONTRACTS,
  STANDARD_ENVELOPE,
  getContract,
  getContractsByDomain,
  getCriticalContracts,
  getContractsByOwner,
  validateEvent,
  getAllConsumers,
  isBackwardCompatible,

  // Instrumentation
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

  // Data Pipeline
  PIPELINE_STAGES,
  WAREHOUSE_TABLES,
  MATERIALIZED_VIEWS,
  getStagesForPath,
  calculateLatencyBudget,
  getWarehouseTable,
  getMaterializedView,
  estimateAnnualStorage,

  // Data Quality
  DATA_QUALITY_CHECKS,
  getChecksByCategory,
  getCriticalChecks,
  getChecksBySchedule,
  runCheck,
  generateReport,
  calculateQualityScore,

  // KPI Definitions
  KPI_DEFINITIONS,
  DASHBOARD_SPECS,
  getKPI,
  getKPIsByLevel,
  getKPIsByDomain,
  getKPIsForDashboard,
  getDashboardSpec,
  validateDashboards,
  evaluateThreshold,

  // Cohort Retention
  COHORT_DEFINITIONS,
  RETENTION_QUERIES,
  COHORT_COMPARISONS,
  getCohort,
  getQueriesForCohort,
  getBenchmark,
  evaluateRetention,
  getComparisonsForSegment,
  computeMockRetention,

  // Metric Alerting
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
} from "../src/lib/analytics-platform";
import { describe, it, expect } from "vitest";

describe("Analytics Platform", () => {
  it("passes all assertions", () => {

// =============================================================================
// TEST RUNNER
// =============================================================================

let passed = 0;
let failed = 0;
const failures: string[] = [];

function test(name: string, fn: () => void) {
  try {
    fn();
    passed++;
  } catch (e: any) {
    failed++;
    failures.push(`FAIL: ${name}\n  ${e.message}`);
  }
}

// =============================================================================
// 1. EVENT CONTRACTS
// =============================================================================

test("Event contracts: catalog is non-empty", () => {
  assert.ok(EVENT_CONTRACTS.length >= 6, `Expected ≥ 6 contracts, got ${EVENT_CONTRACTS.length}`);
});

test("Event contracts: every contract has required fields", () => {
  for (const c of EVENT_CONTRACTS) {
    assert.ok(c.name, `Contract missing name`);
    assert.ok(c.description, `${c.name} missing description`);
    assert.ok(c.domain, `${c.name} missing domain`);
    assert.ok(c.version, `${c.name} missing version`);
    assert.ok(c.owner, `${c.name} missing owner`);
    assert.ok(c.consumers.length > 0, `${c.name} has no consumers`);
    assert.ok(c.properties.length > 0, `${c.name} has no properties`);
  }
});

test("Event contracts: names follow {domain}.{action} convention", () => {
  for (const c of EVENT_CONTRACTS) {
    assert.ok(/^[a-z]+\.[a-z_]+$/.test(c.name), `Invalid event name format: ${c.name}`);
  }
});

test("Event contracts: versions are semver", () => {
  for (const c of EVENT_CONTRACTS) {
    assert.ok(/^\d+\.\d+\.\d+$/.test(c.version), `Invalid version for ${c.name}: ${c.version}`);
  }
});

test("Event contracts: no duplicate names", () => {
  const names = EVENT_CONTRACTS.map((c) => c.name);
  const unique = new Set(names);
  assert.equal(names.length, unique.size, "Duplicate contract names found");
});

test("Standard envelope: has required fields", () => {
  assert.ok(STANDARD_ENVELOPE.event_id);
  assert.ok(STANDARD_ENVELOPE.event_name);
  assert.ok(STANDARD_ENVELOPE.timestamp);
  assert.ok(STANDARD_ENVELOPE.user_id);
  assert.ok(STANDARD_ENVELOPE.session_id);
  assert.ok(STANDARD_ENVELOPE.extra.length > 0);
});

test("getContract: finds existing contract", () => {
  const c = getContract("tour.started");
  assert.ok(c);
  assert.equal(c.domain, "tour");
});

test("getContract: returns undefined for unknown", () => {
  assert.equal(getContract("nonexistent.event"), undefined);
});

test("getContractsByDomain: filters correctly", () => {
  const tourContracts = getContractsByDomain("tour");
  assert.ok(tourContracts.length >= 2);
  for (const c of tourContracts) assert.equal(c.domain, "tour");
});

test("getCriticalContracts: returns only critical", () => {
  const critical = getCriticalContracts();
  assert.ok(critical.length > 0);
  for (const c of critical) assert.equal(c.critical, true);
});

test("getContractsByOwner: filters by owner", () => {
  const productContracts = getContractsByOwner("product");
  assert.ok(productContracts.length > 0);
  for (const c of productContracts) assert.equal(c.owner, "product");
});

test("validateEvent: passes for valid payload", () => {
  const result = validateEvent("tour.started", {
    tour_id: "t-123",
    museum_id: "met",
    museum_name: "Met",
    tour_style: "standard",
    planned_stops: 12,
    is_first_tour: true,
    plan: "free",
    audience_mode: "adult",
    language: "en-US",
  });
  assert.equal(result.valid, true);
  assert.equal(result.errors.length, 0);
});

test("validateEvent: fails for missing required property", () => {
  const result = validateEvent("tour.started", { tour_id: "t-123" });
  assert.equal(result.valid, false);
  assert.ok(result.errors.length > 0);
  assert.ok(result.errors.some((e) => e.includes("museum_id")));
});

test("validateEvent: fails for invalid enum value", () => {
  const result = validateEvent("tour.started", {
    tour_id: "t-123",
    museum_id: "met",
    museum_name: "Met",
    tour_style: "invalid_style",
    planned_stops: 12,
    is_first_tour: true,
    plan: "free",
    audience_mode: "adult",
    language: "en-US",
  });
  assert.equal(result.valid, false);
  assert.ok(result.errors.some((e) => e.includes("tour_style")));
});

test("validateEvent: fails for unknown event", () => {
  const result = validateEvent("nonexistent.event", {});
  assert.equal(result.valid, false);
  assert.ok(result.errors[0].includes("Unknown event"));
});

test("getAllConsumers: returns sorted unique list", () => {
  const consumers = getAllConsumers();
  assert.ok(consumers.length > 0);
  assert.ok(consumers.includes("warehouse"));
  // Verify sorted
  for (let i = 1; i < consumers.length; i++) {
    assert.ok(consumers[i] >= consumers[i - 1], "Consumers should be sorted");
  }
});

test("isBackwardCompatible: detects compatible change", () => {
  const old = [{ name: "a", type: "string" as const, required: true, description: "", example: "", addedInVersion: "1.0.0" }];
  const next = [
    ...old,
    { name: "b", type: "number" as const, required: false, description: "", example: "", addedInVersion: "1.1.0" },
  ];
  const result = isBackwardCompatible(old, next);
  assert.equal(result.compatible, true);
});

test("isBackwardCompatible: detects breaking removal", () => {
  const old = [
    { name: "a", type: "string" as const, required: true, description: "", example: "", addedInVersion: "1.0.0" },
    { name: "b", type: "number" as const, required: false, description: "", example: "", addedInVersion: "1.0.0" },
  ];
  const next = [{ name: "a", type: "string" as const, required: true, description: "", example: "", addedInVersion: "1.0.0" }];
  const result = isBackwardCompatible(old, next);
  assert.equal(result.compatible, false);
  assert.ok(result.breakingChanges.some((c) => c.includes("Removed")));
});

test("isBackwardCompatible: detects breaking type change", () => {
  const old = [{ name: "a", type: "string" as const, required: true, description: "", example: "", addedInVersion: "1.0.0" }];
  const next = [{ name: "a", type: "number" as const, required: true, description: "", example: "", addedInVersion: "1.0.0" }];
  const result = isBackwardCompatible(old, next);
  assert.equal(result.compatible, false);
  assert.ok(result.breakingChanges.some((c) => c.includes("Changed type")));
});

// =============================================================================
// 2. INSTRUMENTATION
// =============================================================================

test("Client instrumentation: uses beacon transport", () => {
  assert.equal(CLIENT_INSTRUMENTATION.source, "client");
  assert.ok(CLIENT_INSTRUMENTATION.transportPreference.includes("beacon"));
  assert.equal(CLIENT_INSTRUMENTATION.offlineQueueEnabled, true);
});

test("Server instrumentation: uses internal transport", () => {
  assert.equal(SERVER_INSTRUMENTATION.source, "server");
  assert.ok(SERVER_INSTRUMENTATION.collectorEndpoint.includes("internal://"));
  assert.equal(SERVER_INSTRUMENTATION.offlineQueueEnabled, false);
});

test("Client batch size is reasonable for poor connectivity", () => {
  assert.ok(CLIENT_INSTRUMENTATION.batchSize <= 20, "Batch too large for museum wifi");
  assert.ok(CLIENT_INSTRUMENTATION.flushIntervalMs >= 3000, "Flush too frequent");
});

test("Enrichment rules: has all 3 stages", () => {
  const stages = new Set(ENRICHMENT_RULES.map((r) => r.stage));
  assert.ok(stages.has("collection"));
  assert.ok(stages.has("pipeline"));
  assert.ok(stages.has("warehouse_load"));
});

test("Enrichment rules: all have unique IDs", () => {
  const ids = ENRICHMENT_RULES.map((r) => r.id);
  assert.equal(ids.length, new Set(ids).size, "Duplicate enrichment rule IDs");
});

test("Sampling rules: critical events are always sampled at 100%", () => {
  const criticalPatterns = ["tour.*", "checkout.*", "system.error"];
  for (const pattern of criticalPatterns) {
    const rule = SAMPLING_RULES.find((r) => r.eventPattern === pattern);
    assert.ok(rule, `Missing sampling rule for ${pattern}`);
    assert.equal(rule!.sampleRate, 1.0, `${pattern} must be sampled at 100%`);
  }
});

test("Privacy rules: PII is handled", () => {
  assert.ok(PRIVACY_RULES.length >= 3);
  const ops = new Set(PRIVACY_RULES.map((r) => r.operation));
  assert.ok(ops.has("hash_sha256"), "Must have hashing for user IDs");
  assert.ok(ops.has("redact"), "Must have redaction for PII");
});

test("calculateRetryDelay: exponential with jitter", () => {
  const policy = CLIENT_INSTRUMENTATION.retryPolicy;
  const d0 = calculateRetryDelay(0, policy);
  const d1 = calculateRetryDelay(1, policy);
  const d5 = calculateRetryDelay(5, policy);
  assert.ok(d0 >= 0, "Delay must be non-negative");
  assert.ok(d5 <= policy.maxDelayMs, "Delay must be capped");
});

test("calculateRetryDelay: fixed strategy", () => {
  const delay = calculateRetryDelay(3, { maxRetries: 5, baseDelayMs: 100, maxDelayMs: 1000, backoffStrategy: "fixed" });
  assert.equal(delay, 100);
});

test("getSamplingRate: returns 1.0 for tour events", () => {
  assert.equal(getSamplingRate("tour.started"), 1.0);
  assert.equal(getSamplingRate("tour.completed"), 1.0);
});

test("getSamplingRate: defaults to 1.0 for unknown events", () => {
  assert.equal(getSamplingRate("unknown.weird_event"), 1.0);
});

test("getEnrichmentsByStage: filters correctly", () => {
  const collection = getEnrichmentsByStage("collection");
  assert.ok(collection.length >= 2);
  for (const r of collection) assert.equal(r.stage, "collection");
});

test("getPrivacyRulesByStage: filters correctly", () => {
  const collectionRules = getPrivacyRulesByStage("collection");
  assert.ok(collectionRules.length >= 1);
});

test("Tracking plan: covers critical events", () => {
  assert.ok(TRACKING_PLAN.length >= 5);
  const planned = new Set(TRACKING_PLAN.map((p) => p.eventName));
  assert.ok(planned.has("tour.started"));
  assert.ok(planned.has("checkout.completed"));
  assert.ok(planned.has("session.started"));
});

test("getTrackingPlan: finds plan for tour.started", () => {
  const plan = getTrackingPlan("tour.started");
  assert.ok(plan);
  assert.equal(plan!.clientOrServer, "server");
});

test("findUnplannedEvents: identifies events without tracking plans", () => {
  const unplanned = findUnplannedEvents(EVENT_CONTRACTS);
  // All may or may not be planned — just verify it returns an array
  assert.ok(Array.isArray(unplanned));
});

// =============================================================================
// 3. DATA PIPELINE
// =============================================================================

test("Pipeline stages: correct count and order", () => {
  assert.ok(PIPELINE_STAGES.length >= 6, `Expected ≥ 6 stages, got ${PIPELINE_STAGES.length}`);
});

test("Pipeline stages: all have unique IDs", () => {
  const ids = PIPELINE_STAGES.map((s) => s.id);
  assert.equal(ids.length, new Set(ids).size);
});

test("Pipeline stages: has ingestion, validation, dedup, enrichment, routing, loading", () => {
  const types = new Set(PIPELINE_STAGES.map((s) => s.type));
  assert.ok(types.has("ingestion"));
  assert.ok(types.has("validation"));
  assert.ok(types.has("deduplication"));
  assert.ok(types.has("enrichment"));
  assert.ok(types.has("routing"));
  assert.ok(types.has("loading"));
});

test("Pipeline stages: every stage has error handling", () => {
  for (const s of PIPELINE_STAGES) {
    assert.ok(s.errorHandling, `${s.id} missing errorHandling`);
    assert.ok(s.errorHandling.deadLetterOutput, `${s.id} missing dead letter output`);
  }
});

test("Pipeline stages: every stage has monitoring", () => {
  for (const s of PIPELINE_STAGES) {
    assert.ok(s.monitoring.throughputMetric, `${s.id} missing throughput metric`);
    assert.ok(s.monitoring.latencyMetric, `${s.id} missing latency metric`);
  }
});

test("getStagesForPath: real_time path", () => {
  const rt = getStagesForPath("real_time");
  assert.ok(rt.length >= 5, "Real-time path should include shared + RT-only stages");
  assert.ok(rt.some((s) => s.type === "routing"));
});

test("getStagesForPath: warehouse path", () => {
  const wh = getStagesForPath("warehouse");
  assert.ok(wh.length >= 5);
  assert.ok(wh.some((s) => s.type === "loading"));
});

test("calculateLatencyBudget: real-time is under 1 second", () => {
  const rtBudget = calculateLatencyBudget("real_time");
  assert.ok(rtBudget < 1000, `Real-time budget ${rtBudget}ms exceeds 1000ms`);
});

test("Warehouse tables: has events, sessions, daily_kpis, partner_metrics", () => {
  const names = WAREHOUSE_TABLES.map((t) => t.name);
  assert.ok(names.includes("events"));
  assert.ok(names.includes("sessions"));
  assert.ok(names.includes("daily_kpis"));
  assert.ok(names.includes("partner_metrics"));
});

test("Warehouse tables: events table is partitioned by date", () => {
  const events = getWarehouseTable("events");
  assert.ok(events);
  assert.equal(events!.partitionBy, "event_date");
});

test("Warehouse tables: all have retention policy", () => {
  for (const t of WAREHOUSE_TABLES) {
    assert.ok(t.retentionDays > 0, `${t.name} has no retention policy`);
  }
});

test("Materialized views: has real-time views", () => {
  assert.ok(MATERIALIZED_VIEWS.length >= 4);
  const streaming = MATERIALIZED_VIEWS.filter((v) => v.refreshStrategy === "streaming");
  assert.ok(streaming.length >= 2, "Should have streaming materialized views");
});

test("getMaterializedView: finds by name", () => {
  const mv = getMaterializedView("mv_active_tours");
  assert.ok(mv);
  assert.equal(mv!.refreshStrategy, "streaming");
});

test("estimateAnnualStorage: returns estimates for all tables", () => {
  const estimates = estimateAnnualStorage();
  assert.equal(estimates.length, WAREHOUSE_TABLES.length);
  for (const e of estimates) {
    assert.ok(e.table);
    assert.ok(e.estimatedRowsPerYear);
  }
});

// =============================================================================
// 4. DATA QUALITY
// =============================================================================

test("Data quality checks: has all categories", () => {
  const categories = new Set(DATA_QUALITY_CHECKS.map((c) => c.category));
  assert.ok(categories.has("completeness"));
  assert.ok(categories.has("duplicates"));
  assert.ok(categories.has("schema_drift"));
  assert.ok(categories.has("outlier"));
  assert.ok(categories.has("freshness"));
  assert.ok(categories.has("consistency"));
});

test("Data quality checks: all have unique IDs", () => {
  const ids = DATA_QUALITY_CHECKS.map((c) => c.id);
  assert.equal(ids.length, new Set(ids).size);
});

test("Data quality checks: all have owner and runbook", () => {
  for (const c of DATA_QUALITY_CHECKS) {
    assert.ok(c.owner, `${c.id} missing owner`);
    assert.ok(c.onFailure.runbook, `${c.id} missing runbook`);
  }
});

test("Data quality checks: critical checks have pagerduty routing", () => {
  const critical = getCriticalChecks();
  assert.ok(critical.length >= 2);
  for (const c of critical) {
    assert.ok(
      c.onFailure.alertChannels.includes("pagerduty"),
      `Critical check ${c.id} must page`,
    );
  }
});

test("getChecksByCategory: completeness checks", () => {
  const completeness = getChecksByCategory("completeness");
  assert.ok(completeness.length >= 2);
  for (const c of completeness) assert.equal(c.category, "completeness");
});

test("getChecksBySchedule: streaming checks exist", () => {
  const streaming = getChecksBySchedule("streaming");
  assert.ok(streaming.length >= 1);
});

test("runCheck: returns pass for no violations", () => {
  const check = DATA_QUALITY_CHECKS[0];
  const result = runCheck(check, 0);
  assert.equal(result.status, "pass");
  assert.ok(result.message.includes("PASS"));
});

test("runCheck: returns fail for critical violations", () => {
  const critical = getCriticalChecks()[0];
  const result = runCheck(critical, 5);
  assert.equal(result.status, "fail");
  assert.ok(result.message.includes("FAIL"));
});

test("generateReport: correct summary", () => {
  const results = DATA_QUALITY_CHECKS.map((c) => runCheck(c, 0)); // all pass
  const report = generateReport(results);
  assert.equal(report.totalChecks, DATA_QUALITY_CHECKS.length);
  assert.equal(report.passed, report.totalChecks);
  assert.equal(report.failed, 0);
  assert.ok(report.overallScore >= 0 && report.overallScore <= 100);
});

test("calculateQualityScore: perfect score for all passes", () => {
  const results = DATA_QUALITY_CHECKS.map((c) => runCheck(c, 0));
  const score = calculateQualityScore(results);
  assert.equal(score, 100);
});

test("calculateQualityScore: lower score when checks fail", () => {
  const results = DATA_QUALITY_CHECKS.map((c) => runCheck(c, 5));
  const score = calculateQualityScore(results);
  assert.ok(score < 100, "Score should be less than 100 with failures");
});

// =============================================================================
// 5. KPI DEFINITIONS
// =============================================================================

test("KPI catalog: has all levels", () => {
  const levels = new Set(KPI_DEFINITIONS.map((k) => k.level));
  assert.ok(levels.has("L0_north_star"));
  assert.ok(levels.has("L1_executive"));
  assert.ok(levels.has("L2_team"));
});

test("KPI catalog: exactly 1 north star", () => {
  const northStar = getKPIsByLevel("L0_north_star");
  assert.equal(northStar.length, 1, "Should have exactly 1 north star metric");
  assert.equal(northStar[0].id, "ns_weekly_tours_completed");
});

test("KPI catalog: all have unique IDs", () => {
  const ids = KPI_DEFINITIONS.map((k) => k.id);
  assert.equal(ids.length, new Set(ids).size);
});

test("KPI catalog: all have SQL definitions", () => {
  for (const k of KPI_DEFINITIONS) {
    assert.ok(k.sql.trim().length > 0, `${k.id} missing SQL definition`);
  }
});

test("KPI catalog: all have at least one time grain", () => {
  for (const k of KPI_DEFINITIONS) {
    assert.ok(k.timeGrains.length > 0, `${k.id} has no time grains`);
  }
});

test("KPI catalog: domains cover product, reliability, monetization, partnership", () => {
  const domains = new Set(KPI_DEFINITIONS.map((k) => k.domain));
  assert.ok(domains.has("product"));
  assert.ok(domains.has("reliability"));
  assert.ok(domains.has("monetization"));
  assert.ok(domains.has("partnership"));
});

test("getKPI: finds by id", () => {
  const kpi = getKPI("l1_dau");
  assert.ok(kpi);
  assert.equal(kpi!.name, "Daily Active Users");
});

test("getKPIsByLevel: L1 executive metrics", () => {
  const l1 = getKPIsByLevel("L1_executive");
  assert.ok(l1.length >= 5);
  for (const k of l1) assert.equal(k.level, "L1_executive");
});

test("getKPIsByDomain: monetization KPIs", () => {
  const mon = getKPIsByDomain("monetization");
  assert.ok(mon.length >= 3);
  for (const k of mon) assert.equal(k.domain, "monetization");
});

test("getKPIsForDashboard: executive pack has north star + L1", () => {
  const exec = getKPIsForDashboard("executive_pack");
  assert.ok(exec.length >= 5);
  assert.ok(exec.some((k) => k.level === "L0_north_star"));
});

test("Dashboard specs: has all 5 families", () => {
  assert.equal(DASHBOARD_SPECS.length, 5);
  const ids = DASHBOARD_SPECS.map((d) => d.id);
  assert.ok(ids.includes("product_funnel"));
  assert.ok(ids.includes("reliability"));
  assert.ok(ids.includes("monetization"));
  assert.ok(ids.includes("partner_outcomes"));
  assert.ok(ids.includes("executive_pack"));
});

test("Dashboard specs: all metric references are valid", () => {
  const result = validateDashboards();
  assert.equal(result.valid, true, `Invalid dashboard references: ${result.errors.join(", ")}`);
});

test("getDashboardSpec: finds executive pack", () => {
  const spec = getDashboardSpec("executive_pack");
  assert.ok(spec);
  assert.ok(spec!.sections.length >= 3);
});

test("evaluateThreshold: good for high value (higher is better)", () => {
  assert.equal(evaluateThreshold("l1_dau", 5000), "good");
});

test("evaluateThreshold: warning for mid value (higher is better)", () => {
  assert.equal(evaluateThreshold("l1_dau", 3500), "warning");
});

test("evaluateThreshold: critical for low value (higher is better)", () => {
  assert.equal(evaluateThreshold("l1_dau", 1000), "critical");
});

test("evaluateThreshold: good for low error rate (lower is better)", () => {
  assert.equal(evaluateThreshold("l2_error_rate", 0.05), "good");
});

test("evaluateThreshold: critical for high error rate (lower is better)", () => {
  assert.equal(evaluateThreshold("l2_error_rate", 2.0), "critical");
});

test("evaluateThreshold: unknown for metric without thresholds", () => {
  assert.equal(evaluateThreshold("l1_wau", 3000), "unknown");
});

// =============================================================================
// 6. COHORT RETENTION
// =============================================================================

test("Cohort definitions: has 4 cohort types", () => {
  assert.equal(COHORT_DEFINITIONS.length, 4);
});

test("Cohort definitions: all have benchmarks", () => {
  for (const c of COHORT_DEFINITIONS) {
    assert.ok(c.benchmarks.length > 0, `${c.id} has no benchmarks`);
    for (const b of c.benchmarks) {
      assert.ok(b.target > b.industry_avg, `${c.id} ${b.window}: target should exceed industry avg`);
    }
  }
});

test("Cohort definitions: all have membership queries", () => {
  for (const c of COHORT_DEFINITIONS) {
    assert.ok(c.membershipQuery.trim().length > 0, `${c.id} missing membership query`);
  }
});

test("getCohort: finds signup cohort", () => {
  const c = getCohort("cohort_signup");
  assert.ok(c);
  assert.equal(c!.type, "signup_date");
});

test("Retention queries: has at least 4 queries", () => {
  assert.ok(RETENTION_QUERIES.length >= 4);
});

test("Retention queries: all have SQL", () => {
  for (const q of RETENTION_QUERIES) {
    assert.ok(q.sql.trim().length > 0, `${q.id} missing SQL`);
  }
});

test("getQueriesForCohort: returns matching queries", () => {
  const signupQueries = getQueriesForCohort("cohort_signup");
  assert.ok(signupQueries.length >= 1);
  for (const q of signupQueries) assert.equal(q.cohortId, "cohort_signup");
});

test("getBenchmark: finds D7 benchmark for signup cohort", () => {
  const b = getBenchmark("cohort_signup", "D7");
  assert.ok(b);
  assert.equal(b!.window, "D7");
  assert.ok(b!.target > 0);
});

test("evaluateRetention: above target", () => {
  assert.equal(evaluateRetention("cohort_signup", "D7", 30), "above_target");
});

test("evaluateRetention: above industry avg", () => {
  assert.equal(evaluateRetention("cohort_signup", "D7", 20), "above_industry");
});

test("evaluateRetention: below industry avg", () => {
  assert.equal(evaluateRetention("cohort_signup", "D7", 5), "below_industry");
});

test("evaluateRetention: unknown for bad cohort", () => {
  assert.equal(evaluateRetention("nonexistent", "D7", 50), "unknown");
});

test("Cohort comparisons: has meaningful comparisons", () => {
  assert.ok(COHORT_COMPARISONS.length >= 3);
  for (const cc of COHORT_COMPARISONS) {
    assert.ok(cc.hypothesis.length > 0, `${cc.id} missing hypothesis`);
  }
});

test("getComparisonsForSegment: finds audience_mode comparisons", () => {
  const comps = getComparisonsForSegment("audience_mode");
  assert.ok(comps.length >= 1);
});

test("computeMockRetention: produces valid curve", () => {
  const result = computeMockRetention(1000, 40);
  assert.equal(result.cohortSize, 1000);
  assert.ok(result.retentionByWindow.D1 > result.retentionByWindow.D90, "Retention should decay");
  assert.equal(result.retentionByWindow.D1, 40);
});

// =============================================================================
// 7. METRIC ALERTING
// =============================================================================

test("Alert rules: has alerts for key domains", () => {
  const owners = new Set(ALERT_RULES.map((r) => r.routing.ownerTeam));
  assert.ok(owners.has("product"));
  assert.ok(owners.has("growth"));
  assert.ok(owners.has("engineering"));
  assert.ok(owners.has("platform"));
});

test("Alert rules: all have unique IDs", () => {
  const ids = ALERT_RULES.map((r) => r.id);
  assert.equal(ids.length, new Set(ids).size);
});

test("Alert rules: all have runbook links", () => {
  for (const r of ALERT_RULES) {
    assert.ok(r.context.runbookLink, `${r.id} missing runbook`);
    assert.ok(r.context.suggestedAction, `${r.id} missing suggested action`);
  }
});

test("Alert rules: P1 alerts route to pagerduty", () => {
  const p1 = getAlertsBySeverity("P1_page");
  assert.ok(p1.length >= 2);
  for (const r of p1) {
    assert.ok(r.routing.channels.includes("pagerduty"), `P1 ${r.id} must page`);
  }
});

test("getEnabledAlerts: all alerts are enabled by default", () => {
  const enabled = getEnabledAlerts();
  assert.equal(enabled.length, ALERT_RULES.length);
});

test("getAlertsForKPI: finds alerts for l2_error_rate", () => {
  const alerts = getAlertsForKPI("l2_error_rate");
  assert.ok(alerts.length >= 1);
});

test("evaluateStaticThreshold: triggers above threshold", () => {
  const rule = getAlertRule("alert_error_rate_spike")!;
  assert.equal(evaluateStaticThreshold(rule, 2.0), true);
  assert.equal(evaluateStaticThreshold(rule, 0.5), false);
});

test("evaluateStaticThreshold: triggers below threshold", () => {
  const rule = getAlertRule("alert_completion_rate_drop")!;
  assert.equal(evaluateStaticThreshold(rule, 40), true);  // 40 < 50
  assert.equal(evaluateStaticThreshold(rule, 60), false); // 60 > 50
});

test("evaluateStaticThreshold: returns false for non-static method", () => {
  const rule = getAlertRule("alert_tour_start_drop")!; // percentage_change method
  assert.equal(evaluateStaticThreshold(rule, 100), false);
});

test("evaluateZScore: detects anomaly", () => {
  assert.equal(evaluateZScore(100, 50, 10, 2.5), true); // z=5
  assert.equal(evaluateZScore(55, 50, 10, 2.5), false);  // z=0.5
});

test("evaluateZScore: handles zero stddev", () => {
  assert.equal(evaluateZScore(100, 50, 0, 2.5), false);
});

test("evaluatePercentageChange: detects revenue drop", () => {
  assert.equal(evaluatePercentageChange(40, 100, -50), true);  // -60% <= -50%
  assert.equal(evaluatePercentageChange(80, 100, -50), false); // -20% > -50%
});

test("evaluatePercentageChange: handles zero previous", () => {
  assert.equal(evaluatePercentageChange(10, 0, -50), true); // any change from 0
  assert.equal(evaluatePercentageChange(0, 0, -50), false);  // 0 to 0 = no change
});

test("Suppression rules: exist and have conditions", () => {
  assert.ok(SUPPRESSION_RULES.length >= 2);
  for (const r of SUPPRESSION_RULES) {
    assert.ok(r.condition.length > 0, `${r.id} missing condition`);
  }
});

test("Escalation policies: cover revenue, reliability, data", () => {
  assert.ok(ESCALATION_POLICIES.length >= 3);
  const ids = ESCALATION_POLICIES.map((p) => p.id);
  assert.ok(ids.includes("esc_revenue"));
  assert.ok(ids.includes("esc_reliability"));
  assert.ok(ids.includes("esc_data_quality"));
});

test("Escalation policies: levels are ordered by delay", () => {
  for (const policy of ESCALATION_POLICIES) {
    for (let i = 1; i < policy.levels.length; i++) {
      assert.ok(
        policy.levels[i].delayMinutes >= policy.levels[i - 1].delayMinutes,
        `${policy.id} levels not ordered by delay`,
      );
    }
  }
});

test("getCurrentEscalationLevel: returns correct level", () => {
  const policy = getEscalationPolicy("esc_revenue")!;
  const l0 = getCurrentEscalationLevel(policy, 0);
  assert.equal(l0!.level, 1);
  const l15 = getCurrentEscalationLevel(policy, 15);
  assert.equal(l15!.level, 2);
  const l30 = getCurrentEscalationLevel(policy, 30);
  assert.equal(l30!.level, 3);
});

test("getCurrentEscalationLevel: returns undefined for negative elapsed", () => {
  const policy = getEscalationPolicy("esc_revenue")!;
  const level = getCurrentEscalationLevel(policy, -1);
  assert.equal(level, undefined);
});

// =============================================================================
// CROSS-MODULE INTEGRITY
// =============================================================================

test("Cross-module: every KPI in a dashboard exists in KPI catalog", () => {
  const result = validateDashboards();
  assert.equal(result.valid, true, `Dashboard validation failed: ${result.errors.join("; ")}`);
});

test("Cross-module: every alert references a valid KPI", () => {
  const kpiIds = new Set(KPI_DEFINITIONS.map((k) => k.id));
  for (const rule of ALERT_RULES) {
    assert.ok(kpiIds.has(rule.kpiId), `Alert ${rule.id} references unknown KPI: ${rule.kpiId}`);
  }
});

test("Cross-module: event contract consumers match pipeline outputs", () => {
  const consumers = getAllConsumers();
  assert.ok(consumers.includes("warehouse"), "Must have warehouse consumer");
  assert.ok(consumers.includes("real_time_dashboard"), "Must have real-time consumer");
});

test("Cross-module: cohort source events exist in contracts", () => {
  const contractNames = new Set(EVENT_CONTRACTS.map((c) => c.name));
  for (const query of RETENTION_QUERIES) {
    const cohort = getCohort(query.cohortId);
    if (!cohort) continue;
    // Cohort queries reference events like 'session.started' and 'tour.started'
    // which should exist in the contract catalog
    if (cohort.membershipQuery.includes("'session.started'")) {
      assert.ok(contractNames.has("session.started"), "session.started must be contracted");
    }
    if (cohort.membershipQuery.includes("'tour.started'")) {
      assert.ok(contractNames.has("tour.started"), "tour.started must be contracted");
    }
  }
});

// =============================================================================
// RESULTS
// =============================================================================

console.log(`\n${"═".repeat(60)}`);
console.log("  ANALYTICS PLATFORM TEST RESULTS");
console.log(`${"═".repeat(60)}`);
console.log(`  ✓ ${passed} passed`);
if (failed > 0) {
  console.log(`  ✗ ${failed} failed`);
  console.log(`${"─".repeat(60)}`);
  for (const f of failures) console.log(`  ${f}`);
}
console.log(`${"═".repeat(60)}`);
console.log(`  Total: ${passed + failed} | Passed: ${passed} | Failed: ${failed}`);
console.log(`${"═".repeat(60)}\n`);



    expect(failed).toBe(0);
  });
});
