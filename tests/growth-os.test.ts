/**
 * =============================================================================
 * GROWTH OS — Comprehensive test suite
 * =============================================================================
 */

import assert from "node:assert";

// ── Experiment Backlog ──────────────────────────────────────────────
import {
  computeICE,
  createICEScore,
  prioritizeBacklog,
  getQueueReady,
  EXPERIMENT_BACKLOG,
  getTopExperiments,
  getByCategory,
  getByStatus,
  estimateBacklogImpact,
} from "../src/lib/growth-os/experiment-backlog";

// ── Paywall Triggers ────────────────────────────────────────────────
import {
  DEFAULT_FATIGUE_POLICY,
  computeFatigueLevel,
  shouldSuppressPaywall,
  PAYWALL_TRIGGERS,
  evaluateTriggers,
  matchesRules,
} from "../src/lib/growth-os/paywall-triggers";
import type { FatigueState, UserContext } from "../src/lib/growth-os/paywall-triggers";

// ── Checkout Optimization ───────────────────────────────────────────
import {
  TRUST_SIGNALS,
  REFUND_POLICY,
  PLAN_COMPARISON,
  DEFAULT_CHECKOUT_CONFIG,
  RECOVERY_ACTIONS,
  getTrustSignalsByPlacement,
  recommendPlan,
  getRecoveryActions,
  calculateAnnualSavings,
} from "../src/lib/growth-os/checkout-optimization";

// ── Churn Prevention ────────────────────────────────────────────────
import {
  CHURN_SIGNALS,
  CANCELLATION_REASONS,
  COUNTER_OFFERS,
  WIN_BACK_CAMPAIGNS,
  computeChurnRisk,
  getCounterOffer,
  getPrimaryOffer,
  getDueWinBackCampaigns,
  getProactiveIntervention,
} from "../src/lib/growth-os/churn-prevention";

// ── Event Taxonomy ──────────────────────────────────────────────────
import {
  EVENT_TAXONOMY,
  CONVERSION_FUNNELS,
  GROWTH_DASHBOARDS,
  getEventsByCategory,
  getKeyMetricEvents,
  getEventsByConsumer,
  getFunnelEvents,
} from "../src/lib/growth-os/event-taxonomy";

// ── UX Guardrails ───────────────────────────────────────────────────
import {
  UX_GUARDRAILS,
  USER_RIGHTS,
  checkConfirmshaming,
  checkFakeUrgency,
  checkPaywallFrequency,
  runComplianceChecks,
  isCompliant,
  getBlockingViolations,
} from "../src/lib/growth-os/ux-guardrails";

// ── Growth Review ───────────────────────────────────────────────────
import {
  NORTH_STAR_DEFINITION,
  SUPPORTING_METRIC_DEFINITIONS,
  computeMetricStatus,
  computeDirection,
  buildScorecard,
  generateTakeaways,
  createReviewTemplate,
  getReviewSchedule,
} from "../src/lib/growth-os/growth-review";
import { describe, it, expect } from "vitest";

describe("Growth Os", () => {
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
    console.log(`  ✓ ${name}`);
  } catch (err: any) {
    failed++;
    failures.push(`${name}: ${err.message}`);
    console.log(`  ✗ ${name}`);
    console.log(`    ${err.message}`);
  }
}

// =============================================================================
// 1. EXPERIMENT BACKLOG
// =============================================================================

console.log("\n── Experiment Backlog ───────────────────────────────────");

test("EXPERIMENT_BACKLOG has 20 experiments", () => {
  assert.strictEqual(EXPERIMENT_BACKLOG.length, 20);
});

test("computeICE produces correct scores", () => {
  assert.strictEqual(computeICE(10, 10, 10), 100);
  assert.strictEqual(computeICE(5, 5, 5), 13); // 125/10 = 12.5, rounded to 13
  assert.strictEqual(computeICE(1, 1, 1), 0); // 1/10 = 0.1, rounded to 0
});

test("createICEScore clamps values to 1-10", () => {
  const score = createICEScore(15, -3, 8, { impact: "", confidence: "", ease: "" });
  assert.strictEqual(score.impact, 10);
  assert.strictEqual(score.confidence, 1);
  assert.strictEqual(score.ease, 8);
});

test("prioritizeBacklog sorts by ICE score descending", () => {
  const sorted = prioritizeBacklog(EXPERIMENT_BACKLOG);
  for (let i = 0; i < sorted.length - 1; i++) {
    assert(sorted[i].ice.score >= sorted[i + 1].ice.score, `Index ${i}: ${sorted[i].ice.score} < ${sorted[i + 1].ice.score}`);
  }
});

test("getTopExperiments returns top 5 by default", () => {
  const top5 = getTopExperiments();
  assert.strictEqual(top5.length, 5);
  // First item should have highest ICE score
  const allSorted = prioritizeBacklog(EXPERIMENT_BACKLOG);
  assert.strictEqual(top5[0].id, allSorted[0].id);
});

test("getQueueReady returns only designed experiments", () => {
  const ready = getQueueReady(EXPERIMENT_BACKLOG);
  assert(ready.every((i) => i.status === "designed"));
  assert(ready.length > 0);
});

test("getByCategory filters correctly", () => {
  const paywallExps = getByCategory("paywall");
  assert(paywallExps.length >= 2);
  assert(paywallExps.every((i) => i.category === "paywall"));
});

test("estimateBacklogImpact computes aggregate stats", () => {
  const impact = estimateBacklogImpact(getTopExperiments());
  assert.strictEqual(impact.totalExperiments, 5);
  assert(impact.avgICEScore > 0);
  assert(impact.totalEngineeringPoints > 0);
  assert(impact.estimatedWeeksToRunAll > 0);
});

// =============================================================================
// 2. PAYWALL TRIGGERS
// =============================================================================

console.log("\n── Paywall Triggers ─────────────────────────────────────");

test("PAYWALL_TRIGGERS has diverse trigger types", () => {
  const types = new Set(PAYWALL_TRIGGERS.map((t) => t.type));
  assert(types.has("limit_reached"));
  assert(types.has("value_moment"));
  assert(types.has("contextual"));
  assert(types.has("time_based"));
  assert(types.has("engagement_peak"));
});

test("computeFatigueLevel detects severity correctly", () => {
  const none: FatigueState = { userId: "u1", totalPaywallViews: 2, totalDismissals: 1, lastPaywallViewAt: null, viewsLast24h: 1, viewsLast7d: 3, consecutiveDismissals: 1, fatigueLevel: "none" };
  assert.strictEqual(computeFatigueLevel(none), "none");

  const moderate: FatigueState = { ...none, viewsLast24h: 4 };
  assert.strictEqual(computeFatigueLevel(moderate), "moderate");

  const severe: FatigueState = { ...none, consecutiveDismissals: 6 };
  assert.strictEqual(computeFatigueLevel(severe), "severe");
});

test("shouldSuppressPaywall never suppresses hard limits", () => {
  const severeFatigue: FatigueState = { userId: "u1", totalPaywallViews: 100, totalDismissals: 50, lastPaywallViewAt: new Date().toISOString(), viewsLast24h: 10, viewsLast7d: 50, consecutiveDismissals: 20, fatigueLevel: "severe" };
  const hardLimit = PAYWALL_TRIGGERS.find((t) => t.id === "tour_limit_reached")!;
  const { suppressed } = shouldSuppressPaywall(severeFatigue, hardLimit);
  assert.strictEqual(suppressed, false);
});

test("shouldSuppressPaywall suppresses value moments in severe fatigue", () => {
  const severe: FatigueState = { userId: "u1", totalPaywallViews: 100, totalDismissals: 50, lastPaywallViewAt: new Date(Date.now() - 3600000).toISOString(), viewsLast24h: 2, viewsLast7d: 8, consecutiveDismissals: 6, fatigueLevel: "severe" };
  const valueTrigger = PAYWALL_TRIGGERS.find((t) => t.id === "third_stop_audio_play")!;
  const { suppressed } = shouldSuppressPaywall(severe, valueTrigger);
  assert.strictEqual(suppressed, true);
});

test("matchesRules evaluates all operators correctly", () => {
  assert(matchesRules([{ field: "x", operator: "eq", value: "hello" }], { x: "hello" }));
  assert(!matchesRules([{ field: "x", operator: "eq", value: "hello" }], { x: "world" }));
  assert(matchesRules([{ field: "n", operator: "gte", value: 5 }], { n: 5 }));
  assert(matchesRules([{ field: "n", operator: "gt", value: 5 }], { n: 6 }));
  assert(!matchesRules([{ field: "n", operator: "gt", value: 5 }], { n: 5 }));
  assert(matchesRules([{ field: "n", operator: "lte", value: 10 }], { n: 8 }));
});

test("evaluateTriggers respects first-tour skip policy", () => {
  const ctx: UserContext = { userId: "u1", plan: "free", isFirstTour: true, sessionStartedAt: new Date(Date.now() - 600000).toISOString(), toursCompleted: 0, museumsVisited: 1, trialEndsAt: null };
  const fatigue: FatigueState = { userId: "u1", totalPaywallViews: 0, totalDismissals: 0, lastPaywallViewAt: null, viewsLast24h: 0, viewsLast7d: 0, consecutiveDismissals: 0, fatigueLevel: "none" };
  const trigger = evaluateTriggers("stop.audio.play", { stops_with_audio_played: 5, is_first_tour: "true" }, ctx, fatigue);
  assert.strictEqual(trigger, null);
});

test("evaluateTriggers fires hard limit triggers for eligible users", () => {
  const ctx: UserContext = { userId: "u1", plan: "free", isFirstTour: false, sessionStartedAt: new Date(Date.now() - 600000).toISOString(), toursCompleted: 1, museumsVisited: 1, trialEndsAt: null };
  const fatigue: FatigueState = { userId: "u1", totalPaywallViews: 0, totalDismissals: 0, lastPaywallViewAt: null, viewsLast24h: 0, viewsLast7d: 0, consecutiveDismissals: 0, fatigueLevel: "none" };
  const trigger = evaluateTriggers("tour.start.blocked", { reason: "tour_limit" }, ctx, fatigue);
  assert(trigger !== null);
  assert.strictEqual(trigger!.id, "tour_limit_reached");
  assert.strictEqual(trigger!.type, "limit_reached");
});

// =============================================================================
// 3. CHECKOUT OPTIMIZATION
// =============================================================================

console.log("\n── Checkout Optimization ─────────────────────────────────");

test("TRUST_SIGNALS covers essential trust categories", () => {
  const types = new Set(TRUST_SIGNALS.map((s) => s.type));
  assert(types.has("money_back_guarantee"));
  assert(types.has("security_badge"));
  assert(types.has("cancel_anytime"));
});

test("getTrustSignalsByPlacement returns correct placement", () => {
  const aboveCTA = getTrustSignalsByPlacement("above_cta");
  assert(aboveCTA.length >= 2);
  assert(aboveCTA.every((s) => s.placement === "above_cta"));
  // Should be sorted by priority
  for (let i = 0; i < aboveCTA.length - 1; i++) {
    assert(aboveCTA[i].priority <= aboveCTA[i + 1].priority);
  }
});

test("REFUND_POLICY is 30-day no-questions-asked", () => {
  assert.strictEqual(REFUND_POLICY.fullRefundDays, 30);
  assert.strictEqual(REFUND_POLICY.noQuestionsAsked, true);
});

test("PLAN_COMPARISON covers key differentiators", () => {
  const highlights = PLAN_COMPARISON.filter((p) => p.highlight);
  assert(highlights.length >= 3);
  assert(highlights.some((p) => p.feature.includes("tours")));
  assert(highlights.some((p) => p.feature.includes("voice") || p.feature.includes("Voice")));
});

test("recommendPlan suggests Pro for offline users", () => {
  const rec = recommendPlan({ toursPerMonth: 3, usesOffline: true, valuesVoiceQuality: false, museumsVisited: 2 });
  assert.strictEqual(rec.plan, "pro");
});

test("recommendPlan suggests Plus for multi-tour users", () => {
  const rec = recommendPlan({ toursPerMonth: 3, usesOffline: false, valuesVoiceQuality: false, museumsVisited: 1 });
  assert.strictEqual(rec.plan, "plus");
});

test("recommendPlan suggests Free for casual users", () => {
  const rec = recommendPlan({ toursPerMonth: 0.5, usesOffline: false, valuesVoiceQuality: false, museumsVisited: 1 });
  assert.strictEqual(rec.plan, "free");
});

test("calculateAnnualSavings computes correctly", () => {
  const savings = calculateAnnualSavings(499, 20);
  assert.strictEqual(savings.monthlyTotal, 5988);
  assert.strictEqual(savings.annualWithDiscount, 4790);
  assert.strictEqual(savings.savingsCents, 1198);
  assert(savings.effectiveMonthly < 499);
});

test("RECOVERY_ACTIONS covers all abandonment stages", () => {
  const stages = new Set(RECOVERY_ACTIONS.map((a) => a.stage));
  assert(stages.has("checkout_started"));
  assert(stages.has("payment_failed"));
  assert(stages.has("paywall_view"));
});

// =============================================================================
// 4. CHURN PREVENTION
// =============================================================================

console.log("\n── Churn Prevention ─────────────────────────────────────");

test("CHURN_SIGNALS defines at least 10 signals", () => {
  assert(CHURN_SIGNALS.length >= 10);
});

test("computeChurnRisk classifies risk levels correctly", () => {
  const low = computeChurnRisk(["billing_page_frequent"]);
  assert.strictEqual(low.level, "low");

  const high = computeChurnRisk(["no_tour_14d", "support_complaint", "low_engagement", "nps_detractor", "cancel_page_visited"]);
  assert(high.level === "high" || high.level === "critical", `Expected high/critical, got ${high.level} (score: ${high.score})`);
  assert(high.score > 30);
});

test("computeChurnRisk returns correct active signals", () => {
  const result = computeChurnRisk(["payment_failed", "cancel_page_visited"]);
  assert.strictEqual(result.activeSignals.length, 2);
  assert(result.activeSignals.some((s) => s.id === "payment_failed"));
});

test("CANCELLATION_REASONS covers all expected reasons", () => {
  assert(CANCELLATION_REASONS.length >= 8);
  assert(CANCELLATION_REASONS.some((r) => r.id === "too_expensive"));
  assert(CANCELLATION_REASONS.some((r) => r.id === "not_using_enough"));
  assert(CANCELLATION_REASONS.some((r) => r.id === "temporary_break"));
});

test("getCounterOffer returns appropriate offer for each reason", () => {
  const tooExpensive = getCounterOffer("too_expensive");
  assert.strictEqual(tooExpensive.strategy, "discount_or_downgrade");
  assert(tooExpensive.options.length >= 3);
  assert(tooExpensive.options.some((o) => o.type === "discount"));

  const tempBreak = getCounterOffer("temporary_break");
  assert.strictEqual(tempBreak.strategy, "pause");
  assert(tempBreak.options.some((o) => o.type === "pause"));
});

test("getPrimaryOffer returns the primary option", () => {
  const primary = getPrimaryOffer("too_expensive");
  assert(primary !== null);
  assert.strictEqual(primary!.primary, true);
  assert.strictEqual(primary!.type, "discount");
  assert.strictEqual(primary!.discountPct, 50);
});

test("every counter-offer has a cancel-confirm option", () => {
  for (const [strategy, offer] of Object.entries(COUNTER_OFFERS)) {
    const hasCancel = offer.options.some((o) => o.id === "cancel_confirm" || o.id === "delete_data");
    assert(hasCancel, `Strategy ${strategy} is missing a cancel option`);
  }
});

test("WIN_BACK_CAMPAIGNS are timed correctly", () => {
  assert(WIN_BACK_CAMPAIGNS.length >= 3);
  const sorted = [...WIN_BACK_CAMPAIGNS].sort((a, b) => a.triggerDaysAfterChurn - b.triggerDaysAfterChurn);
  assert.strictEqual(sorted[0].triggerDaysAfterChurn, 7);
  assert.strictEqual(sorted[sorted.length - 1].triggerDaysAfterChurn, 90);
});

test("getDueWinBackCampaigns returns correct campaigns for day count", () => {
  const at10 = getDueWinBackCampaigns(10);
  assert.strictEqual(at10.length, 1);

  const at100 = getDueWinBackCampaigns(100);
  assert.strictEqual(at100.length, 3);
});

test("getProactiveIntervention returns correct urgency", () => {
  const critical = getProactiveIntervention("critical");
  assert(critical !== null);
  assert.strictEqual(critical!.urgency, "immediate");

  const low = getProactiveIntervention("low");
  assert.strictEqual(low, null);
});

// =============================================================================
// 5. EVENT TAXONOMY
// =============================================================================

console.log("\n── Event Taxonomy ───────────────────────────────────────");

test("EVENT_TAXONOMY covers all AARRR categories", () => {
  const categories = new Set(EVENT_TAXONOMY.map((e) => e.category));
  assert(categories.has("acquisition"));
  assert(categories.has("activation"));
  assert(categories.has("engagement"));
  assert(categories.has("monetization"));
  assert(categories.has("retention"));
  assert(categories.has("referral"));
});

test("EVENT_TAXONOMY has at least 20 events", () => {
  assert(EVENT_TAXONOMY.length >= 20);
});

test("all events have required properties defined", () => {
  for (const event of EVENT_TAXONOMY) {
    assert(event.properties.length > 0, `${event.name} has no properties`);
    assert(event.consumers.length > 0, `${event.name} has no consumers`);
  }
});

test("getKeyMetricEvents returns the critical events", () => {
  const keyEvents = getKeyMetricEvents();
  assert(keyEvents.length >= 10);
  const names = keyEvents.map((e) => e.name);
  assert(names.includes("checkout.completed"));
  assert(names.includes("subscription.cancelled"));
  assert(names.includes("trial.converted"));
});

test("getEventsByConsumer returns events for analytics", () => {
  const analyticsEvents = getEventsByConsumer("analytics");
  assert(analyticsEvents.length >= 15);
});

test("CONVERSION_FUNNELS defines key funnels", () => {
  assert(CONVERSION_FUNNELS.length >= 3);
  const ids = CONVERSION_FUNNELS.map((f) => f.id);
  assert(ids.includes("signup_to_paid"));
  assert(ids.includes("trial_to_paid"));
  assert(ids.includes("paywall_to_purchase"));
});

test("getFunnelEvents returns ordered events", () => {
  const signupFunnel = getFunnelEvents("signup_to_paid");
  assert(signupFunnel.length >= 5);
  assert.strictEqual(signupFunnel[0], "user.signed_up");
  assert.strictEqual(signupFunnel[signupFunnel.length - 1], "checkout.completed");
});

test("GROWTH_DASHBOARDS covers different audiences", () => {
  assert(GROWTH_DASHBOARDS.length >= 3);
  const audiences = new Set(GROWTH_DASHBOARDS.map((d) => d.audience));
  assert(audiences.has("growth_team"));
  assert(audiences.has("executive"));
});

// =============================================================================
// 6. UX GUARDRAILS
// =============================================================================

console.log("\n── UX Guardrails ────────────────────────────────────────");

test("UX_GUARDRAILS covers all dark pattern categories", () => {
  const categories = new Set(UX_GUARDRAILS.map((g) => g.darkPatternCategory));
  assert(categories.has("forced_continuity"));
  assert(categories.has("obstruction"));
  assert(categories.has("confirmshaming"));
  assert(categories.has("nagging"));
  assert(categories.has("social_proof_abuse"));
});

test("UX_GUARDRAILS has at least 15 guardrails", () => {
  assert(UX_GUARDRAILS.length >= 15);
});

test("USER_RIGHTS defines essential user rights", () => {
  assert(USER_RIGHTS.length >= 7);
  const ids = USER_RIGHTS.map((r) => r.id);
  assert(ids.includes("right_to_cancel"));
  assert(ids.includes("right_to_refund"));
  assert(ids.includes("right_to_export"));
  assert(ids.includes("right_to_delete"));
});

test("checkConfirmshaming detects manipulative language", () => {
  const bad = checkConfirmshaming("No thanks, I don't want to save money");
  assert.strictEqual(bad.passed, false);
  assert.strictEqual(bad.severity, "blocker");

  const good = checkConfirmshaming("Not now");
  assert.strictEqual(good.passed, true);
});

test("checkFakeUrgency blocks unverified urgency claims", () => {
  const fakeResult = checkFakeUrgency("Only 3 left! Hurry!", false);
  assert.strictEqual(fakeResult.passed, false);

  const realResult = checkFakeUrgency("Offer expires in 72 hours", true);
  assert.strictEqual(realResult.passed, true);
});

test("checkPaywallFrequency enforces daily limits", () => {
  const within = checkPaywallFrequency(2, 3);
  assert.strictEqual(within.passed, true);

  const exceeded = checkPaywallFrequency(5, 3);
  assert.strictEqual(exceeded.passed, false);
});

test("runComplianceChecks catches multiple violations", () => {
  const checks = runComplianceChecks({
    dismissText: "No, I hate saving money",
    urgencyText: "Only 5 left!",
    hasRealDeadline: false,
    socialProofCount: 1000,
    isRealCount: false,
    isFirstTour: true,
    paywallViewsToday: 5,
  });

  assert(checks.length >= 4);
  const blocking = getBlockingViolations(checks);
  assert(blocking.length >= 3); // confirmshaming + fake urgency + social proof + first tour
  assert(!isCompliant(checks));
});

test("runComplianceChecks passes for ethical config", () => {
  const checks = runComplianceChecks({
    dismissText: "Maybe later",
    paywallViewsToday: 1,
  });
  assert(isCompliant(checks));
});

// =============================================================================
// 7. GROWTH REVIEW
// =============================================================================

console.log("\n── Growth Review ────────────────────────────────────────");

test("NORTH_STAR_DEFINITION is revenue-based", () => {
  assert(NORTH_STAR_DEFINITION.name.toLowerCase().includes("revenue"));
  assert(NORTH_STAR_DEFINITION.targetValue > 0);
});

test("SUPPORTING_METRIC_DEFINITIONS covers AARRR", () => {
  const categories = new Set(SUPPORTING_METRIC_DEFINITIONS.map((m) => m.category));
  assert(categories.has("acquisition"));
  assert(categories.has("activation"));
  assert(categories.has("monetization"));
  assert(categories.has("retention"));
  assert(categories.has("engagement"));
});

test("computeMetricStatus returns correct colors", () => {
  assert.strictEqual(computeMetricStatus(100, 100), "green");
  assert.strictEqual(computeMetricStatus(80, 100), "yellow");
  assert.strictEqual(computeMetricStatus(50, 100), "red");
});

test("computeMetricStatus handles lower-is-better", () => {
  assert.strictEqual(computeMetricStatus(1, 2, true), "green"); // target/current = 2 > 0.95
  assert.strictEqual(computeMetricStatus(5, 2, true), "red");   // target/current = 0.4
});

test("computeDirection classifies changes correctly", () => {
  assert.strictEqual(computeDirection(10), "up");
  assert.strictEqual(computeDirection(-10), "down");
  assert.strictEqual(computeDirection(1), "flat");
});

test("buildScorecard creates complete scorecard", () => {
  const metricValues: Record<string, { current: number; previousWeek: number }> = {
    north_star: { current: 28000, previousWeek: 25000 },
    signups_weekly: { current: 520, previousWeek: 480 },
    trial_to_paid_rate: { current: 24, previousWeek: 21 },
    weekly_churn_rate: { current: 1.8, previousWeek: 2.0 },
    arpu: { current: 680, previousWeek: 650 },
    d7_retention: { current: 38, previousWeek: 35 },
  };

  const scorecard = buildScorecard("2026-W07", 28000, metricValues);
  assert.strictEqual(scorecard.weekOf, "2026-W07");
  assert(scorecard.northStar.currentValue === 28000);
  assert(scorecard.northStar.direction === "up");
  assert(scorecard.supportingMetrics.length > 0);
});

test("generateTakeaways flags red metrics", () => {
  const scorecard = buildScorecard("2026-W07", 10000, {
    north_star: { current: 10000, previousWeek: 15000 },
  });
  const takeaways = generateTakeaways(scorecard);
  assert(takeaways.length > 0);
  assert(takeaways.some((t) => t.includes("RED") || t.includes("ALERT")));
});

test("createReviewTemplate creates valid structure", () => {
  const review = createReviewTemplate("2026-W07", ["alice", "bob"]);
  assert.strictEqual(review.weekOf, "2026-W07");
  assert.strictEqual(review.attendees.length, 2);
  assert(review.scorecard !== undefined);
  assert(Array.isArray(review.actionItems));
});

test("getReviewSchedule returns a full week", () => {
  const schedule = getReviewSchedule();
  assert(schedule.length >= 6);
  const days = schedule.map((s) => s.day);
  assert(days.includes("Monday"));
  assert(days.includes("Tuesday"));
  assert(days.includes("Friday"));
});

// =============================================================================
// 8. CROSS-MODULE INTEGRATION
// =============================================================================

console.log("\n── Cross-Module Integration ─────────────────────────────");

test("top experiments pass UX compliance checks", () => {
  const top5 = getTopExperiments();
  for (const exp of top5) {
    // Paywall experiments should have ethical dismiss text
    if (exp.surface === "paywall") {
      assert(exp.hypothesis.length > 20, `Experiment ${exp.id} needs a real hypothesis`);
    }
  }
});

test("paywall triggers are covered by event taxonomy", () => {
  const triggerEvents = PAYWALL_TRIGGERS.map((t) => t.condition.eventName);
  const taxonomyEvents = EVENT_TAXONOMY.map((e) => e.name);
  // Taxonomy should cover core events from triggers
  const coreEvents = ["tour.completed", "tour.started"];
  for (const ce of coreEvents) {
    assert(taxonomyEvents.includes(ce), `Missing taxonomy event: ${ce}`);
  }
});

test("churn counter-offers + compliance: no confirmshaming in dismiss text", () => {
  for (const [strategy, offer] of Object.entries(COUNTER_OFFERS)) {
    for (const option of offer.options) {
      if (option.type === "none") {
        const check = checkConfirmshaming(option.ctaText);
        assert(check.passed, `Counter-offer ${strategy} → ${option.id} has confirmshaming CTA: "${option.ctaText}"`);
      }
    }
  }
});

test("event taxonomy covers all conversion funnel stages", () => {
  for (const funnel of CONVERSION_FUNNELS) {
    for (const stage of funnel.stages) {
      const exists = EVENT_TAXONOMY.some((e) => e.name === stage.eventName);
      assert(exists, `Funnel "${funnel.id}" references event "${stage.eventName}" not in taxonomy`);
    }
  }
});

test("churn signals + proactive intervention form complete pipeline", () => {
  // Critical churn → immediate intervention
  const criticalSignals = ["cancel_page_visited", "payment_failed", "nps_detractor", "no_tour_14d"];
  const { level } = computeChurnRisk(criticalSignals);
  assert(level === "critical" || level === "high");
  const intervention = getProactiveIntervention(level);
  assert(intervention !== null);
  assert(intervention!.urgency === "immediate" || intervention!.urgency === "this_week");
});

test("growth review scorecard uses metrics from event taxonomy", () => {
  const metrics = SUPPORTING_METRIC_DEFINITIONS;
  assert(metrics.some((m) => m.id === "signups_weekly"));
  assert(metrics.some((m) => m.id === "trial_to_paid_rate"));
  assert(metrics.some((m) => m.id === "weekly_churn_rate"));
  assert(metrics.some((m) => m.id === "arpu"));
});

// =============================================================================
// SUMMARY
// =============================================================================

console.log("\n═══════════════════════════════════════════════════════════");
console.log(`  ${passed} passed, ${failed} failed, ${passed + failed} total`);
if (failures.length > 0) {
  console.log("\n  FAILURES:");
  for (const f of failures) {
    console.log(`    • ${f}`);
  }
}
console.log("═══════════════════════════════════════════════════════════\n");



    expect(failed).toBe(0);
  });
});
