/**
 * =============================================================================
 * MONETIZATION EXPERIMENT FRAMEWORK — Comprehensive test suite
 * =============================================================================
 *
 * Validates:
 *   1.  Type constants and defaults
 *   2.  Deterministic hashing (uniformity + stability)
 *   3.  Bucket-to-variant mapping
 *   4.  ExperimentRegistry: register, validate, lifecycle
 *   5.  Assignment: deterministic, targeting, mutual exclusion, overrides
 *   6.  Guardrail evaluation and enforcement
 *   7.  Variant metrics computation
 *   8.  Statistical significance (Z-test, mean-test, normalCDF)
 *   9.  Experiment results & recommendation engine
 *  10.  Summary & report formatting
 *  11.  Sample size calculator
 *  12.  Experiment catalog completeness
 *  13.  Barrel exports
 *  14.  Edge cases
 */

import assert from "node:assert/strict";

// ── Types & Constants ─────────────────────────────────────────────────────────
import {
  DEFAULT_GUARDRAILS,
  DEFAULT_FREEMIUM_CONFIG,
  DEFAULT_TRIAL_CONFIG,
  DEFAULT_BUNDLE_CONFIG,
  DEFAULT_PAYWALL_CONFIG,
} from "../src/lib/billing/experiment-types";

import type {
  Experiment,
  ExperimentVariant,
  VariantMetrics,
  GuardrailCheck,
  FreemiumLimitConfig,
  TrialConfig,
} from "../src/lib/billing/experiment-types";

// ── Engine ────────────────────────────────────────────────────────────────────
import {
  hashToBucket,
  bucketToVariant,
  ExperimentRegistry,
} from "../src/lib/billing/experiment-engine";

// ── Catalog ───────────────────────────────────────────────────────────────────
import {
  EXPERIMENTS,
  EXPERIMENT_IDS,
  EXPERIMENT_COUNT,
} from "../src/lib/billing/experiment-variants";

// ── Metrics ───────────────────────────────────────────────────────────────────
import {
  computeVariantMetrics,
  computeExperimentResults,
  proportionZTest,
  meanZTest,
  normalCDF,
  determineRecommendation,
  generateSummary,
  formatExperimentReport,
  requiredSampleSize,
  estimatedDaysToSignificance,
} from "../src/lib/billing/experiment-metrics";

import type { VariantRawData } from "../src/lib/billing/experiment-metrics";
import { describe, it, expect } from "vitest";

describe("Monetization Experiments", () => {
  it("passes all assertions", async () => {

// =============================================================================
// HELPERS
// =============================================================================

let passed = 0;
let failed = 0;

function test(name: string, fn: () => void): void {
  try {
    fn();
    passed++;
    console.log(`  ✓ ${name}`);
  } catch (err) {
    failed++;
    console.error(`  ✗ ${name}`);
    console.error(`    ${err}`);
  }
}

function makeExperiment(overrides: Partial<Experiment> = {}): Experiment {
  return {
    id: "test-exp",
    name: "Test Experiment",
    hypothesis: "Test hypothesis",
    surface: "freemium_limits",
    status: "draft",
    variants: [
      {
        id: "control",
        name: "Control",
        description: "Status quo",
        weight: 50,
        isControl: true,
        config: { ...DEFAULT_FREEMIUM_CONFIG },
      },
      {
        id: "treatment",
        name: "Treatment",
        description: "Test variant",
        weight: 50,
        isControl: false,
        config: { ...DEFAULT_FREEMIUM_CONFIG, freeTourLimit: 3 },
      },
    ],
    guardrails: { ...DEFAULT_GUARDRAILS },
    createdAt: new Date(),
    startedAt: null,
    stoppedAt: null,
    stopReason: null,
    targetAudience: null,
    exclusionGroup: null,
    tags: ["test"],
    ...overrides,
  };
}

function makeRawData(overrides: Partial<VariantRawData> = {}): VariantRawData {
  return {
    variantId: "control",
    usersAssigned: 1000,
    usersConverted: 50,
    trialConverted: 30,
    trialTotal: 100,
    totalRevenueCents: 25000,
    payingUsers: 50,
    retainedDay1: 500,
    retainedDay7: 350,
    retainedDay30: 200,
    churned: 80,
    toursCompleted: 2000,
    stopsCompleted: 16000,
    toursStarted: 2500,
    qaUsers: 300,
    npsResponses: [
      { score: 10 }, { score: 9 }, { score: 8 }, { score: 7 },
      { score: 6 }, { score: 5 }, { score: 3 }, { score: 2 },
    ],
    paywallViews: 400,
    paywallClicks: 100,
    checkoutStarts: 60,
    checkoutCompletes: 50,
    ...overrides,
  };
}

function makeControlMetrics(overrides: Partial<VariantMetrics> = {}): VariantMetrics {
  return {
    variantId: "control",
    sampleSize: 1000,
    totalRevenueCents: 25000,
    arpuCents: 25,
    conversionRate: 0.05,
    trialConversionRate: 0.30,
    aovCents: 500,
    projectedLtvCents: 900,
    retentionDay1: 0.50,
    retentionDay7: 0.35,
    retentionDay30: 0.20,
    churnRate: 0.08,
    avgToursCompleted: 2.0,
    avgStopsPerTour: 6.4,
    qaUsageRate: 0.30,
    npsScore: 25,
    paywallViewRate: 0.40,
    paywallCTR: 0.25,
    checkoutCompletionRate: 0.83,
    ...overrides,
  };
}

// =============================================================================
// TESTS
// =============================================================================

console.log("\n╔═══════════════════════════════════════════════════════════╗");
console.log("║  MONETIZATION EXPERIMENT FRAMEWORK — Test Suite         ║");
console.log("╚═══════════════════════════════════════════════════════════╝");

// ─── Phase 1: Type Constants & Defaults ────────────────────────────────────

console.log("\n─── Phase 1: Type Constants & Defaults ───");

test("DEFAULT_GUARDRAILS has sensible values", () => {
  assert.equal(typeof DEFAULT_GUARDRAILS.minSampleSize, "number");
  assert.ok(DEFAULT_GUARDRAILS.minSampleSize >= 50);
  assert.ok(DEFAULT_GUARDRAILS.maxExposurePct > 0 && DEFAULT_GUARDRAILS.maxExposurePct <= 100);
  assert.ok(DEFAULT_GUARDRAILS.cooldownDays >= 1);
});

test("DEFAULT_FREEMIUM_CONFIG matches current production", () => {
  assert.equal(DEFAULT_FREEMIUM_CONFIG.freeTourLimit, 1);
  assert.equal(DEFAULT_FREEMIUM_CONFIG.freeWalkingAudio, true);
  assert.equal(DEFAULT_FREEMIUM_CONFIG.freeQAEnabled, true);
  assert.equal(DEFAULT_FREEMIUM_CONFIG.freeQALimit, 3);
});

test("DEFAULT_TRIAL_CONFIG has correct defaults", () => {
  assert.equal(DEFAULT_TRIAL_CONFIG.trialDurationDays, 7);
  assert.equal(DEFAULT_TRIAL_CONFIG.trialPlan, "plus");
  assert.equal(DEFAULT_TRIAL_CONFIG.requireCreditCard, false);
  assert.equal(DEFAULT_TRIAL_CONFIG.gracePeriodDays, 0);
  assert.ok(DEFAULT_TRIAL_CONFIG.trialFeatures.length > 0);
});

test("DEFAULT_BUNDLE_CONFIG has correct defaults", () => {
  assert.equal(DEFAULT_BUNDLE_CONFIG.offerType, "annual_discount");
  assert.equal(DEFAULT_BUNDLE_CONFIG.discountPct, 20);
  assert.equal(DEFAULT_BUNDLE_CONFIG.hasDeadline, false);
});

test("DEFAULT_PAYWALL_CONFIG has correct defaults", () => {
  assert.ok(DEFAULT_PAYWALL_CONFIG.headline.length > 0);
  assert.equal(DEFAULT_PAYWALL_CONFIG.highlightPlan, "plus");
  assert.equal(DEFAULT_PAYWALL_CONFIG.showFreeOption, true);
  assert.equal(DEFAULT_PAYWALL_CONFIG.showSocialProof, false);
});

// ─── Phase 2: Deterministic Hashing ───────────────────────────────────────

console.log("\n─── Phase 2: Deterministic Hashing ───");

test("hashToBucket is deterministic", () => {
  const h1 = hashToBucket("user-123:exp-abc");
  const h2 = hashToBucket("user-123:exp-abc");
  assert.equal(h1, h2);
});

test("hashToBucket produces different results for different inputs", () => {
  const h1 = hashToBucket("user-123:exp-abc");
  const h2 = hashToBucket("user-456:exp-abc");
  const h3 = hashToBucket("user-123:exp-xyz");
  // Very unlikely to be all the same
  assert.ok(h1 !== h2 || h1 !== h3, "Hash should vary with input");
});

test("hashToBucket returns values in [0, 9999]", () => {
  for (let i = 0; i < 100; i++) {
    const bucket = hashToBucket(`user-${i}:test`);
    assert.ok(bucket >= 0, `Bucket ${bucket} should be >= 0`);
    assert.ok(bucket < 10000, `Bucket ${bucket} should be < 10000`);
  }
});

test("hashToBucket has reasonable distribution", () => {
  // Test that buckets are roughly uniform across 4 quartiles
  const quartiles = [0, 0, 0, 0];
  const n = 1000;
  for (let i = 0; i < n; i++) {
    const bucket = hashToBucket(`dist-test-user-${i}:exp-dist`);
    quartiles[Math.floor(bucket / 2500)]++;
  }
  // Each quartile should have roughly 25% ± 10%
  for (let q = 0; q < 4; q++) {
    const pct = quartiles[q] / n;
    assert.ok(pct > 0.15 && pct < 0.35, `Quartile ${q}: ${(pct * 100).toFixed(1)}% (expected ~25%)`);
  }
});

// ─── Phase 3: Bucket-to-Variant Mapping ───────────────────────────────────

console.log("\n─── Phase 3: Bucket-to-Variant Mapping ───");

test("bucketToVariant maps 50/50 split correctly", () => {
  const variants = [
    { id: "control", weight: 50 },
    { id: "treatment", weight: 50 },
  ];
  assert.equal(bucketToVariant(0, variants), "control");
  assert.equal(bucketToVariant(4999, variants), "control");
  assert.equal(bucketToVariant(5000, variants), "treatment");
  assert.equal(bucketToVariant(9999, variants), "treatment");
});

test("bucketToVariant maps 70/30 split correctly", () => {
  const variants = [
    { id: "control", weight: 70 },
    { id: "treatment", weight: 30 },
  ];
  assert.equal(bucketToVariant(0, variants), "control");
  assert.equal(bucketToVariant(6999, variants), "control");
  assert.equal(bucketToVariant(7000, variants), "treatment");
  assert.equal(bucketToVariant(9999, variants), "treatment");
});

test("bucketToVariant maps 3-way split correctly", () => {
  const variants = [
    { id: "a", weight: 33 },
    { id: "b", weight: 34 },
    { id: "c", weight: 33 },
  ];
  // a: 0-3299, b: 3300-6699, c: 6700-9999
  assert.equal(bucketToVariant(0, variants), "a");
  assert.equal(bucketToVariant(5000, variants), "b");
  assert.equal(bucketToVariant(9999, variants), "c");
});

// ─── Phase 4: ExperimentRegistry Lifecycle ────────────────────────────────

console.log("\n─── Phase 4: ExperimentRegistry Lifecycle ───");

test("register validates and stores experiment", () => {
  const reg = new ExperimentRegistry();
  reg.register(makeExperiment());
  assert.ok(reg.get("test-exp"));
});

test("register rejects experiment with no control", () => {
  const reg = new ExperimentRegistry();
  assert.throws(() => {
    reg.register(makeExperiment({
      variants: [
        { id: "a", name: "A", description: "A", weight: 50, isControl: false, config: {} },
        { id: "b", name: "B", description: "B", weight: 50, isControl: false, config: {} },
      ],
    }));
  }, /exactly one control/);
});

test("register rejects experiment with weights != 100", () => {
  const reg = new ExperimentRegistry();
  assert.throws(() => {
    reg.register(makeExperiment({
      variants: [
        { id: "control", name: "C", description: "C", weight: 60, isControl: true, config: {} },
        { id: "treatment", name: "T", description: "T", weight: 60, isControl: false, config: {} },
      ],
    }));
  }, /weights sum to 120/);
});

test("register rejects experiment with duplicate variant IDs", () => {
  const reg = new ExperimentRegistry();
  assert.throws(() => {
    reg.register(makeExperiment({
      variants: [
        { id: "same", name: "C", description: "C", weight: 50, isControl: true, config: {} },
        { id: "same", name: "T", description: "T", weight: 50, isControl: false, config: {} },
      ],
    }));
  }, /duplicate variant/);
});

test("lifecycle: draft → running → paused → running → completed", () => {
  const reg = new ExperimentRegistry();
  reg.register(makeExperiment());

  assert.equal(reg.get("test-exp")!.status, "draft");

  reg.start("test-exp");
  assert.equal(reg.get("test-exp")!.status, "running");
  assert.ok(reg.get("test-exp")!.startedAt);

  reg.pause("test-exp", "manual_pause");
  assert.equal(reg.get("test-exp")!.status, "paused");
  assert.equal(reg.get("test-exp")!.stopReason, "manual_pause");

  reg.resume("test-exp");
  assert.equal(reg.get("test-exp")!.status, "running");

  reg.complete("test-exp");
  assert.equal(reg.get("test-exp")!.status, "completed");
});

test("lifecycle: cannot start a running experiment", () => {
  const reg = new ExperimentRegistry();
  reg.register(makeExperiment());
  reg.start("test-exp");
  assert.throws(() => reg.start("test-exp"), /status is running/);
});

test("kill changes status to killed", () => {
  const reg = new ExperimentRegistry();
  reg.register(makeExperiment());
  reg.start("test-exp");
  reg.kill("test-exp", "guardrail_revenue");
  assert.equal(reg.get("test-exp")!.status, "killed");
  assert.equal(reg.get("test-exp")!.stopReason, "guardrail_revenue");
});

test("mutual exclusion prevents starting conflicting experiments", () => {
  const reg = new ExperimentRegistry();
  reg.register(makeExperiment({ id: "exp-1", exclusionGroup: "pricing" }));
  reg.register(makeExperiment({ id: "exp-2", exclusionGroup: "pricing" }));

  reg.start("exp-1");
  assert.throws(() => reg.start("exp-2"), /same exclusion group/);
});

test("list filters by status and surface", () => {
  const reg = new ExperimentRegistry();
  reg.register(makeExperiment({ id: "a", surface: "freemium_limits" }));
  reg.register(makeExperiment({ id: "b", surface: "trial" }));
  reg.start("a");

  assert.equal(reg.list({ status: "running" }).length, 1);
  assert.equal(reg.list({ surface: "trial" }).length, 1);
  assert.equal(reg.list().length, 2);
});

// ─── Phase 5: Assignment ──────────────────────────────────────────────────

console.log("\n─── Phase 5: Assignment ───");

test("assignment is deterministic for same user+experiment", () => {
  const reg = new ExperimentRegistry();
  reg.register(makeExperiment());
  reg.start("test-exp");

  const a1 = reg.assign("test-exp", "user-42");
  const a2 = reg.assign("test-exp", "user-42");
  assert.ok(a1 && a2);
  assert.equal(a1.variantId, a2.variantId);
  assert.equal(a1.bucket, a2.bucket);
});

test("assignment returns null for non-running experiment", () => {
  const reg = new ExperimentRegistry();
  reg.register(makeExperiment());
  assert.equal(reg.assign("test-exp", "user-1"), null); // Still draft
});

test("assignment respects targeting (plan filter)", () => {
  const reg = new ExperimentRegistry();
  reg.register(makeExperiment({
    targetAudience: { plans: ["free"] },
  }));
  reg.start("test-exp");

  const freeUser = reg.assign("test-exp", "user-1", { plan: "free" });
  const proUser = reg.assign("test-exp", "user-2", { plan: "pro" });
  assert.ok(freeUser); // Free user matches
  assert.equal(proUser, null); // Pro user filtered out
});

test("assignment respects targeting (minToursCompleted)", () => {
  const reg = new ExperimentRegistry();
  reg.register(makeExperiment({
    targetAudience: { minToursCompleted: 5 },
  }));
  reg.start("test-exp");

  const newUser = reg.assign("test-exp", "user-1", { toursCompleted: 2 });
  const vetUser = reg.assign("test-exp", "user-2", { toursCompleted: 10 });
  assert.equal(newUser, null);
  assert.ok(vetUser);
});

test("assignAll returns assignments across all running experiments", () => {
  const reg = new ExperimentRegistry();
  reg.register(makeExperiment({ id: "exp-a", exclusionGroup: null }));
  reg.register(makeExperiment({ id: "exp-b", exclusionGroup: null }));
  reg.start("exp-a");
  reg.start("exp-b");

  const all = reg.assignAll("user-99");
  assert.equal(all.length, 2);
});

test("override forces a specific variant", () => {
  const reg = new ExperimentRegistry();
  reg.register(makeExperiment());
  reg.start("test-exp");

  reg.setOverride("admin-user", "test-exp", "treatment");
  const assignment = reg.assign("test-exp", "admin-user");
  assert.ok(assignment);
  assert.equal(assignment!.variantId, "treatment");
  assert.equal(assignment!.bucket, -1); // Override marker
});

test("clearOverride restores normal assignment", () => {
  const reg = new ExperimentRegistry();
  reg.register(makeExperiment());
  reg.start("test-exp");

  reg.setOverride("user-1", "test-exp", "treatment");
  reg.clearOverride("user-1", "test-exp");

  const assignment = reg.assign("test-exp", "user-1");
  assert.ok(assignment);
  assert.ok(assignment!.bucket >= 0); // Normal bucket, not override
});

// ─── Phase 6: Guardrail Evaluation ────────────────────────────────────────

console.log("\n─── Phase 6: Guardrail Evaluation ───");

test("guardrails pass when metrics are healthy", () => {
  const reg = new ExperimentRegistry();
  reg.register(makeExperiment({
    guardrails: {
      ...DEFAULT_GUARDRAILS,
      minArpuCents: 20,
      maxConversionDropPct: 5,
      minRetentionDay7Pct: 30,
      minSampleSize: 100,
      maxDurationDays: 30,
      cooldownDays: 7,
      maxExposurePct: 50,
    },
  }));
  reg.start("test-exp");

  const control = makeControlMetrics();
  const treatment = makeControlMetrics({ variantId: "treatment", arpuCents: 28, conversionRate: 0.06 });

  const check = reg.evaluateGuardrails("test-exp", control, treatment);
  assert.equal(check.allPass, true);
  assert.equal(check.action, "continue");
});

test("guardrails skip evaluation when sample too small", () => {
  const reg = new ExperimentRegistry();
  reg.register(makeExperiment({
    guardrails: { ...DEFAULT_GUARDRAILS, minSampleSize: 500 },
  }));
  reg.start("test-exp");

  const control = makeControlMetrics();
  const treatment = makeControlMetrics({ variantId: "treatment", sampleSize: 50 });

  const check = reg.evaluateGuardrails("test-exp", control, treatment);
  assert.equal(check.allPass, true); // Too early to evaluate
  assert.ok(check.checks[0].message.includes("too early"));
});

test("guardrail triggers on ARPU drop below floor", () => {
  const reg = new ExperimentRegistry();
  reg.register(makeExperiment({
    guardrails: { ...DEFAULT_GUARDRAILS, minArpuCents: 30, minSampleSize: 50 },
  }));
  reg.start("test-exp");

  const control = makeControlMetrics({ arpuCents: 35 });
  const treatment = makeControlMetrics({ variantId: "treatment", sampleSize: 200, arpuCents: 20 });

  const check = reg.evaluateGuardrails("test-exp", control, treatment);
  assert.equal(check.allPass, false);
  assert.equal(check.action, "kill"); // ARPU is critical
  assert.ok(check.checks.some((c) => c.name === "min_arpu" && !c.passed));
});

test("guardrail triggers on conversion drop", () => {
  const reg = new ExperimentRegistry();
  reg.register(makeExperiment({
    guardrails: { ...DEFAULT_GUARDRAILS, maxConversionDropPct: 2, minSampleSize: 50 },
  }));
  reg.start("test-exp");

  const control = makeControlMetrics({ conversionRate: 0.10 });
  const treatment = makeControlMetrics({
    variantId: "treatment", sampleSize: 200, conversionRate: 0.05,
  }); // 5pp drop

  const check = reg.evaluateGuardrails("test-exp", control, treatment);
  assert.equal(check.allPass, false);
  assert.equal(check.action, "kill"); // Conversion is critical
});

test("guardrail triggers on retention drop (pause, not kill)", () => {
  const reg = new ExperimentRegistry();
  reg.register(makeExperiment({
    guardrails: {
      ...DEFAULT_GUARDRAILS,
      minRetentionDay7Pct: 30,
      minSampleSize: 50,
      minArpuCents: undefined,
      maxConversionDropPct: undefined,
    },
  }));
  reg.start("test-exp");

  const control = makeControlMetrics({ retentionDay7: 0.35 });
  const treatment = makeControlMetrics({
    variantId: "treatment", sampleSize: 200, retentionDay7: 0.20,
  }); // 20% < 30% floor

  const check = reg.evaluateGuardrails("test-exp", control, treatment);
  assert.equal(check.allPass, false);
  assert.equal(check.action, "pause"); // Retention → pause
});

test("enforceGuardrails auto-pauses experiment", () => {
  const reg = new ExperimentRegistry();
  reg.register(makeExperiment({
    guardrails: {
      ...DEFAULT_GUARDRAILS,
      minRetentionDay7Pct: 40,
      minSampleSize: 50,
      minArpuCents: undefined,
      maxConversionDropPct: undefined,
    },
  }));
  reg.start("test-exp");

  const control = makeControlMetrics();
  const treatment = makeControlMetrics({
    variantId: "treatment", sampleSize: 200, retentionDay7: 0.25,
  });

  reg.enforceGuardrails("test-exp", control, treatment);
  assert.equal(reg.get("test-exp")!.status, "paused");
});

// ─── Phase 7: Variant Metrics Computation ─────────────────────────────────

console.log("\n─── Phase 7: Variant Metrics Computation ───");

test("computeVariantMetrics calculates all fields correctly", () => {
  const metrics = computeVariantMetrics(makeRawData());

  assert.equal(metrics.sampleSize, 1000);
  assert.equal(metrics.arpuCents, 25); // 25000 / 1000
  assert.equal(metrics.conversionRate, 0.05); // 50/1000
  assert.equal(metrics.trialConversionRate, 0.30); // 30/100
  assert.equal(metrics.retentionDay1, 0.50); // 500/1000
  assert.equal(metrics.retentionDay7, 0.35); // 350/1000
  assert.equal(metrics.retentionDay30, 0.20); // 200/1000
  assert.equal(metrics.churnRate, 0.08); // 80/1000
  assert.equal(metrics.avgToursCompleted, 2.0); // 2000/1000
  assert.ok(Math.abs(metrics.avgStopsPerTour - 6.4) < 0.01); // 16000/2500
  assert.equal(metrics.qaUsageRate, 0.30); // 300/1000
  assert.equal(metrics.paywallViewRate, 0.40); // 400/1000
  assert.equal(metrics.paywallCTR, 0.25); // 100/400
  assert.ok(Math.abs(metrics.checkoutCompletionRate - 0.833) < 0.01); // 50/60
});

test("computeVariantMetrics handles NPS calculation", () => {
  const metrics = computeVariantMetrics(makeRawData({
    npsResponses: [
      { score: 10 }, { score: 10 }, { score: 9 }, { score: 9 },
      { score: 8 }, { score: 7 }, { score: 6 }, { score: 3 },
      { score: 2 }, { score: 1 },
    ],
  }));

  // Promoters (9,10): 4, Detractors (0-6): 4, Passive (7-8): 2
  // NPS = (4 - 4) / 10 * 100 = 0
  assert.equal(metrics.npsScore, 0);
});

test("computeVariantMetrics handles zero users gracefully", () => {
  const metrics = computeVariantMetrics(makeRawData({ usersAssigned: 0 }));
  assert.ok(Number.isFinite(metrics.arpuCents));
  assert.ok(Number.isFinite(metrics.conversionRate));
});

test("computeVariantMetrics handles null trial data", () => {
  const metrics = computeVariantMetrics(makeRawData({ trialTotal: null }));
  assert.equal(metrics.trialConversionRate, null);
});

test("projected LTV is capped at 36 months", () => {
  const metrics = computeVariantMetrics(makeRawData({
    churned: 0, // 0 churn → would be infinite LTV
  }));
  assert.ok(metrics.projectedLtvCents < 1000000); // Sanity cap
});

// ─── Phase 8: Statistical Significance ────────────────────────────────────

console.log("\n─── Phase 8: Statistical Significance ───");

test("normalCDF(0) = 0.5", () => {
  const result = normalCDF(0);
  assert.ok(Math.abs(result - 0.5) < 0.001);
});

test("normalCDF approximation is accurate for standard values", () => {
  // CDF(-1.96) ≈ 0.025, CDF(1.96) ≈ 0.975
  // Abramowitz & Stegun approximation has ~1e-5 max error, use 0.005 tolerance
  assert.ok(Math.abs(normalCDF(-1.96) - 0.025) < 0.005, `normalCDF(-1.96)=${normalCDF(-1.96)}`);
  assert.ok(Math.abs(normalCDF(1.96) - 0.975) < 0.005, `normalCDF(1.96)=${normalCDF(1.96)}`);
  // CDF(0) = 0.5 (already tested above) verifies the base case
  // Check monotonicity
  assert.ok(normalCDF(-2) < normalCDF(-1));
  assert.ok(normalCDF(-1) < normalCDF(0));
  assert.ok(normalCDF(0) < normalCDF(1));
  assert.ok(normalCDF(1) < normalCDF(2));
});

test("proportionZTest detects significant difference", () => {
  // Large sample, big difference → should be significant
  const result = proportionZTest(50, 1000, 100, 1000);
  assert.equal(result.isSignificant, true);
  assert.ok(result.pValue < 0.05);
  assert.ok(result.relativeLift > 0); // Treatment better
});

test("proportionZTest detects non-significant difference", () => {
  // Small sample, tiny difference → should not be significant
  const result = proportionZTest(5, 100, 6, 100);
  assert.equal(result.isSignificant, false);
  assert.ok(result.pValue > 0.05);
});

test("proportionZTest handles zero denominators", () => {
  const result = proportionZTest(0, 0, 0, 0);
  assert.equal(result.isSignificant, false);
  assert.equal(result.pValue, 1);
});

test("meanZTest detects significant ARPU difference", () => {
  const result = meanZTest(25, 12, 1000, 35, 15, 1000);
  assert.equal(result.isSignificant, true);
  assert.ok(result.relativeLift > 0);
});

test("meanZTest handles zero std dev", () => {
  const result = meanZTest(25, 0, 1000, 25, 0, 1000);
  // No variance → can't determine significance
  assert.ok(Number.isFinite(result.pValue));
});

// ─── Phase 9: Experiment Results & Recommendations ────────────────────────

console.log("\n─── Phase 9: Experiment Results & Recommendations ───");

test("computeExperimentResults produces full results", () => {
  const control = makeRawData({ variantId: "control" });
  const treatment = makeRawData({
    variantId: "treatment",
    usersConverted: 80, // Better conversion
    totalRevenueCents: 35000,
  });

  const results = computeExperimentResults("test-exp", control, treatment);

  assert.equal(results.experimentId, "test-exp");
  assert.equal(results.variantMetrics.length, 2);
  assert.ok(results.significance.length >= 4); // At least conversion, retention, CTR, ARPU
  assert.ok(["ship_treatment", "keep_control", "extend", "kill"].includes(results.recommendation));
  assert.ok(results.summary.length > 0);
});

test("recommendation: ship_treatment when conversion is significantly better", () => {
  const rec = determineRecommendation(
    [
      {
        metric: "conversion_rate",
        controlValue: 0.05,
        treatmentValue: 0.08,
        significance: {
          isSignificant: true,
          zScore: 3.5,
          pValue: 0.0004,
          confidenceLevel: 0.95,
          relativeLift: 0.60,
          liftCI: { lower: 0.30, upper: 0.90 },
          mde: 0.10,
        },
      },
      {
        metric: "retention_day7",
        controlValue: 0.35,
        treatmentValue: 0.36,
        significance: {
          isSignificant: false,
          zScore: 0.5,
          pValue: 0.62,
          confidenceLevel: 0.95,
          relativeLift: 0.03,
          liftCI: { lower: -0.05, upper: 0.11 },
          mde: 0.10,
        },
      },
    ],
    false,
    makeControlMetrics(),
    makeControlMetrics({ variantId: "treatment", conversionRate: 0.08 }),
  );

  assert.equal(rec, "ship_treatment");
});

test("recommendation: keep_control when guardrail triggered", () => {
  const rec = determineRecommendation([], true, makeControlMetrics(), makeControlMetrics());
  assert.equal(rec, "keep_control");
});

test("recommendation: keep_control when metric significantly negative", () => {
  const rec = determineRecommendation(
    [{
      metric: "conversion_rate",
      controlValue: 0.05,
      treatmentValue: 0.02,
      significance: {
        isSignificant: true,
        zScore: -3.0,
        pValue: 0.002,
        confidenceLevel: 0.95,
        relativeLift: -0.60,
        liftCI: { lower: -0.80, upper: -0.40 },
        mde: 0.10,
      },
    }],
    false,
    makeControlMetrics(),
    makeControlMetrics({ variantId: "treatment", conversionRate: 0.02 }),
  );

  assert.equal(rec, "keep_control");
});

test("recommendation: extend when not enough data", () => {
  const rec = determineRecommendation(
    [{
      metric: "conversion_rate",
      controlValue: 0.05,
      treatmentValue: 0.06,
      significance: {
        isSignificant: false,
        zScore: 1.0,
        pValue: 0.32,
        confidenceLevel: 0.95,
        relativeLift: 0.20,
        liftCI: { lower: -0.10, upper: 0.50 },
        mde: 0.30,
      },
    }],
    false,
    makeControlMetrics(),
    makeControlMetrics({ variantId: "treatment" }),
  );

  assert.equal(rec, "extend");
});

// ─── Phase 10: Summary & Report Formatting ────────────────────────────────

console.log("\n─── Phase 10: Summary & Report Formatting ───");

test("generateSummary includes all key sections", () => {
  const summary = generateSummary(
    "test-exp",
    makeControlMetrics(),
    makeControlMetrics({ variantId: "treatment", conversionRate: 0.08 }),
    [{
      metric: "conversion_rate",
      controlValue: 0.05,
      treatmentValue: 0.08,
      significance: {
        isSignificant: true,
        zScore: 3.5,
        pValue: 0.0004,
        confidenceLevel: 0.95,
        relativeLift: 0.60,
        liftCI: { lower: 0.30, upper: 0.90 },
        mde: 0.10,
      },
    }],
    "ship_treatment",
  );

  assert.ok(summary.includes("test-exp"));
  assert.ok(summary.includes("Key Metrics"));
  assert.ok(summary.includes("Conversion"));
  assert.ok(summary.includes("Statistical Significance"));
  assert.ok(summary.includes("Recommendation"));
  assert.ok(summary.includes("SHIP TREATMENT"));
});

test("formatExperimentReport produces compact report", () => {
  const results = computeExperimentResults(
    "report-test",
    makeRawData({ variantId: "control" }),
    makeRawData({ variantId: "treatment", usersConverted: 80 }),
  );

  const report = formatExperimentReport(results);
  assert.ok(report.includes("report-test"));
  assert.ok(report.includes("lift"));
});

// ─── Phase 11: Sample Size Calculator ─────────────────────────────────────

console.log("\n─── Phase 11: Sample Size Calculator ───");

test("requiredSampleSize returns reasonable number for 5% baseline, 10% MDE", () => {
  const n = requiredSampleSize(0.05, 0.10);
  assert.ok(n > 1000, `Expected >1000, got ${n}`);
  assert.ok(n < 1000000, `Expected <1M, got ${n}`);
});

test("requiredSampleSize decreases with higher baseline", () => {
  const nLow = requiredSampleSize(0.01, 0.20);
  const nHigh = requiredSampleSize(0.10, 0.20);
  assert.ok(nLow > nHigh, "Lower baselines need more samples");
});

test("requiredSampleSize decreases with larger MDE", () => {
  const nSmall = requiredSampleSize(0.05, 0.05);
  const nLarge = requiredSampleSize(0.05, 0.50);
  assert.ok(nSmall > nLarge, "Larger effects need fewer samples");
});

test("estimatedDaysToSignificance calculates correctly", () => {
  const days = estimatedDaysToSignificance(5000, 100, 2);
  assert.equal(days, 100); // 10000 total / 100 per day = 100 days
});

test("estimatedDaysToSignificance handles zero traffic", () => {
  const days = estimatedDaysToSignificance(5000, 0);
  assert.equal(days, Infinity);
});

// ─── Phase 12: Experiment Catalog ─────────────────────────────────────────

console.log("\n─── Phase 12: Experiment Catalog ───");

test("catalog has 10 pre-defined experiments", () => {
  assert.equal(EXPERIMENT_COUNT, 10);
  assert.equal(EXPERIMENT_IDS.length, 10);
});

test("all catalog experiments have valid structure", () => {
  const reg = new ExperimentRegistry();
  for (const exp of Object.values(EXPERIMENTS)) {
    // Should not throw — means validation passes
    reg.register({ ...exp, id: `catalog-${exp.id}` } as Experiment);
  }
});

test("all catalog experiments start in draft status", () => {
  for (const exp of Object.values(EXPERIMENTS)) {
    assert.equal(exp.status, "draft", `${exp.id} should be draft`);
  }
});

test("catalog covers all surfaces", () => {
  const surfaces = new Set(Object.values(EXPERIMENTS).map((e) => e.surface));
  assert.ok(surfaces.has("freemium_limits"));
  assert.ok(surfaces.has("trial"));
  assert.ok(surfaces.has("bundle"));
  assert.ok(surfaces.has("paywall"));
});

test("each exclusion group has multiple experiments", () => {
  const groups = new Map<string, number>();
  for (const exp of Object.values(EXPERIMENTS)) {
    if (exp.exclusionGroup) {
      groups.set(exp.exclusionGroup, (groups.get(exp.exclusionGroup) ?? 0) + 1);
    }
  }
  // Each group should have ≥2 experiments (otherwise exclusion is pointless)
  for (const [group, count] of groups) {
    assert.ok(count >= 2, `Exclusion group "${group}" has only ${count} experiments`);
  }
});

test("all catalog experiments have hypotheses", () => {
  for (const exp of Object.values(EXPERIMENTS)) {
    assert.ok(exp.hypothesis.length > 20, `${exp.id} needs a real hypothesis`);
  }
});

// ─── Phase 13: Barrel Exports ─────────────────────────────────────────────

console.log("\n─── Phase 13: Barrel Exports ───");

test("billing/index.ts exports experiment framework components", async () => {
  const barrel = await import("../src/lib/billing/index");

  // Types & constants
  assert.ok(typeof barrel.DEFAULT_GUARDRAILS === "object");
  assert.ok(typeof barrel.DEFAULT_FREEMIUM_CONFIG === "object");
  assert.ok(typeof barrel.DEFAULT_TRIAL_CONFIG === "object");
  assert.ok(typeof barrel.DEFAULT_BUNDLE_CONFIG === "object");
  assert.ok(typeof barrel.DEFAULT_PAYWALL_CONFIG === "object");

  // Engine
  assert.ok(typeof barrel.ExperimentRegistry === "function");
  assert.ok(typeof barrel.getExperimentRegistry === "function");
  assert.ok(typeof barrel.hashToBucket === "function");
  assert.ok(typeof barrel.bucketToVariant === "function");

  // Catalog
  assert.ok(typeof barrel.EXPERIMENTS === "object");
  assert.ok(Array.isArray(barrel.EXPERIMENT_IDS));
  assert.equal(typeof barrel.EXPERIMENT_COUNT, "number");

  // Metrics
  assert.ok(typeof barrel.computeVariantMetrics === "function");
  assert.ok(typeof barrel.computeExperimentResults === "function");
  assert.ok(typeof barrel.proportionZTest === "function");
  assert.ok(typeof barrel.meanZTest === "function");
  assert.ok(typeof barrel.normalCDF === "function");
  assert.ok(typeof barrel.determineRecommendation === "function");
  assert.ok(typeof barrel.generateSummary === "function");
  assert.ok(typeof barrel.formatExperimentReport === "function");
  assert.ok(typeof barrel.requiredSampleSize === "function");
  assert.ok(typeof barrel.estimatedDaysToSignificance === "function");
});

test("billing/index.ts still exports legacy billing components", async () => {
  const barrel = await import("../src/lib/billing/index");

  assert.ok(typeof barrel.PLANS === "object");
  assert.ok(typeof barrel.getPlan === "function");
  assert.ok(typeof barrel.isUpgrade === "function");
  assert.ok(typeof barrel.isLimitReached === "function");
});

// ─── Phase 14: Edge Cases ─────────────────────────────────────────────────

console.log("\n─── Phase 14: Edge Cases ───");

test("hashToBucket handles empty string", () => {
  const bucket = hashToBucket("");
  assert.ok(bucket >= 0 && bucket < 10000);
});

test("hashToBucket handles very long strings", () => {
  const bucket = hashToBucket("x".repeat(100000));
  assert.ok(bucket >= 0 && bucket < 10000);
});

test("assignment with no user context still works", () => {
  const reg = new ExperimentRegistry();
  reg.register(makeExperiment({ targetAudience: { plans: ["free"] } }));
  reg.start("test-exp");

  // No context passed — targeting can't filter
  const result = reg.assign("test-exp", "user-1");
  assert.ok(result); // Should still assign
});

test("computeVariantMetrics with all zeros", () => {
  const metrics = computeVariantMetrics({
    variantId: "zero",
    usersAssigned: 0,
    usersConverted: 0,
    trialConverted: 0,
    trialTotal: 0,
    totalRevenueCents: 0,
    payingUsers: 0,
    retainedDay1: 0,
    retainedDay7: 0,
    retainedDay30: 0,
    churned: 0,
    toursCompleted: 0,
    stopsCompleted: 0,
    toursStarted: 0,
    qaUsers: 0,
    paywallViews: 0,
    paywallClicks: 0,
    checkoutStarts: 0,
    checkoutCompletes: 0,
  });

  assert.ok(Number.isFinite(metrics.arpuCents));
  assert.ok(Number.isFinite(metrics.conversionRate));
  assert.ok(Number.isFinite(metrics.projectedLtvCents));
});

test("proportionZTest with extreme values", () => {
  // 100% vs 0% — maximally different
  const result = proportionZTest(1000, 1000, 0, 1000);
  assert.equal(result.isSignificant, true);
  assert.ok(result.relativeLift < 0); // Treatment is worse (0 vs 100%)
});

test("requiredSampleSize with zero MDE returns Infinity", () => {
  const n = requiredSampleSize(0.05, 0);
  assert.equal(n, Infinity);
});

// =============================================================================
// SUMMARY
// =============================================================================

console.log("\n═══════════════════════════════════════════════════════════");
console.log(`  Results: ${passed} passed, ${failed} failed, ${passed + failed} total`);
console.log("═══════════════════════════════════════════════════════════\n");

if (failed > 0) {
}


    expect(failed).toBe(0);
  });
});
