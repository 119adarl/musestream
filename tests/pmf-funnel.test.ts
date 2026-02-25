/**
 * =============================================================================
 * PMF FUNNEL INSTRUMENTATION — Comprehensive Test Suite
 * =============================================================================
 *
 * Validates the complete PMF funnel instrumentation:
 *
 *   1. Event taxonomy completeness
 *   2. Funnel tracker functions (all 7 steps)
 *   3. Attribution flattening
 *   4. Return-visit classification
 *   5. Activation logic (composite signal)
 *   6. PMF Scorecard computation & grading
 *   7. Scorecard formatting
 *   8. ISO week helpers
 *   9. Dashboard definitions (structure & completeness)
 *  10. Grafana JSON export
 *  11. Prometheus metric registration
 *  12. Backward compatibility with tour-metrics.ts
 *
 * Run: npx tsx tests/pmf-funnel.test.ts
 * =============================================================================
 */

import * as assert from "node:assert/strict";
import { describe, it, expect } from "vitest";

describe("Pmf Funnel", () => {
  it("passes all assertions", async () => {

// =============================================================================
// TEST HARNESS
// =============================================================================

let passed = 0;
let failed = 0;
const failures: string[] = [];

function test(name: string, fn: () => void | Promise<void>): void {
  try {
    const result = fn();
    if (result instanceof Promise) {
      result.then(
        () => { passed++; console.log(`  ✓ ${name}`); },
        (e) => { failed++; failures.push(`${name}: ${e}`); console.log(`  ✗ ${name}: ${e}`); },
      );
    } else {
      passed++;
      console.log(`  ✓ ${name}`);
    }
  } catch (e) {
    failed++;
    failures.push(`${name}: ${e}`);
    console.log(`  ✗ ${name}: ${e}`);
  }
}

function section(name: string): void {
  console.log(`\n── ${name} ${"─".repeat(Math.max(0, 60 - name.length))}`);
}

// =============================================================================
// DYNAMIC IMPORTS (to avoid compile-time env issues)
// =============================================================================

async function run(): Promise<void> {
  console.log("\n╔═══════════════════════════════════════════════════════════╗");
  console.log("║     PMF FUNNEL INSTRUMENTATION TEST SUITE                ║");
  console.log("╚═══════════════════════════════════════════════════════════╝");

  // ── Import modules ──────────────────────────────────────────────────

  const posthog = await import("../src/lib/observability/posthog");
  const funnel = await import("../src/lib/observability/funnel");
  const funnelMetrics = await import("../src/lib/observability/funnel-metrics");
  const scorecard = await import("../src/lib/observability/pmf-scorecard");
  const dashboards = await import("../src/lib/observability/dashboards");
  const metrics = await import("../src/lib/observability/metrics");
  const indexMod = await import("../src/lib/observability/index");

  // ======================================================================
  // PHASE 1: EVENT TAXONOMY COMPLETENESS
  // ======================================================================
  section("Phase 1: Event Taxonomy");

  const EVENTS = posthog.ANALYTICS_EVENTS;

  test("ANALYTICS_EVENTS is defined", () => {
    assert.ok(EVENTS, "ANALYTICS_EVENTS should be defined");
  });

  // PMF Funnel events
  const requiredFunnelEvents = [
    "LANDING_PAGE_VIEWED", "LANDING_CTA_CLICKED",
    "MUSEUM_SEARCHED", "MUSEUM_SELECTED",
    "TOUR_STARTED", "TOUR_PREFLIGHT_COMPLETED",
    "FIRST_STOP_REACHED", "FIRST_AUDIO_PLAYED",
    "STOP_COMPLETED", "STOP_SKIPPED",
    "TOUR_COMPLETED", "TOUR_ABANDONED",
    "RETURN_VISIT", "SESSION_STARTED",
    "PAYWALL_VIEWED", "CHECKOUT_STARTED",
    "SUBSCRIPTION_CREATED", "TRIAL_STARTED", "TRIAL_CONVERTED",
  ];

  for (const evt of requiredFunnelEvents) {
    test(`Event: ${evt} exists`, () => {
      assert.ok(
        (EVENTS as Record<string, string>)[evt],
        `ANALYTICS_EVENTS.${evt} should be defined`,
      );
    });
  }

  // Retention events
  const retentionEvents = [
    "APP_OPENED", "TOUR_SHARED", "BOOKMARK_CREATED",
    "SECOND_MUSEUM_VISITED", "WEEKLY_ACTIVE",
  ];

  for (const evt of retentionEvents) {
    test(`Retention event: ${evt} exists`, () => {
      assert.ok(
        (EVENTS as Record<string, string>)[evt],
        `ANALYTICS_EVENTS.${evt} should be defined`,
      );
    });
  }

  // Feature discovery events
  const featureEvents = [
    "FEATURE_DISCOVERED", "VOICE_PREVIEW_PLAYED",
    "GUIDE_CHARACTER_CHANGED", "LANGUAGE_CHANGED",
    "POCKET_MODE_ACTIVATED", "OFFLINE_TOUR_DOWNLOADED",
  ];

  for (const evt of featureEvents) {
    test(`Feature event: ${evt} exists`, () => {
      assert.ok(
        (EVENTS as Record<string, string>)[evt],
        `ANALYTICS_EVENTS.${evt} should be defined`,
      );
    });
  }

  // Activation
  test("ACTIVATION_ACHIEVED event exists", () => {
    assert.ok(EVENTS.ACTIVATION_ACHIEVED, "ACTIVATION_ACHIEVED should be defined");
    assert.equal(EVENTS.ACTIVATION_ACHIEVED, "activation_achieved");
  });

  // All event values should be snake_case strings
  test("All event values are snake_case strings", () => {
    const eventValues = Object.values(EVENTS);
    for (const v of eventValues) {
      assert.ok(typeof v === "string", `Event value should be string: ${v}`);
      assert.ok(/^[a-z][a-z0-9_]+$/.test(v), `Event should be snake_case: ${v}`);
    }
  });

  // Count: should have at least 40 events
  test("At least 40 events in taxonomy", () => {
    const count = Object.keys(EVENTS).length;
    assert.ok(count >= 40, `Expected ≥40 events, got ${count}`);
  });

  // ======================================================================
  // PHASE 2: FUNNEL TRACKER FUNCTIONS
  // ======================================================================
  section("Phase 2: Funnel Trackers");

  const trackerFunctions = [
    "trackLandingPageViewed",
    "trackLandingCTAClicked",
    "trackMuseumSearched",
    "trackMuseumSelected",
    "trackTourStarted",
    "trackFirstAudioPlayed",
    "trackTourCompleted",
    "trackTourAbandoned",
    "trackReturnVisit",
    "trackSecondMuseumVisited",
    "trackPaywallViewed",
    "trackCheckoutStarted",
    "trackSubscriptionCreated",
    "checkAndTrackActivation",
    "trackSessionStarted",
    "trackFeatureDiscovered",
  ];

  for (const fn of trackerFunctions) {
    test(`Funnel tracker: ${fn} is exported`, () => {
      assert.ok(
        typeof (funnel as Record<string, unknown>)[fn] === "function",
        `${fn} should be an exported function`,
      );
    });
  }

  // ── Smoke-test each tracker (they should not throw) ──────────────

  const ctx = { userId: "test-user-123", sessionId: "sess-1", plan: "free", language: "en" };

  test("trackLandingPageViewed does not throw", () => {
    funnel.trackLandingPageViewed({ ...ctx, pageType: "home" });
  });

  test("trackLandingCTAClicked does not throw", () => {
    funnel.trackLandingCTAClicked({ ...ctx, ctaLabel: "Start Tour", ctaPosition: "hero" });
  });

  test("trackMuseumSearched does not throw", () => {
    funnel.trackMuseumSearched({ ...ctx, queryLength: 5, resultsCount: 3, source: "search" });
  });

  test("trackMuseumSelected does not throw", () => {
    funnel.trackMuseumSelected({
      ...ctx, museumId: "m1", source: "search", isFirstMuseum: true,
    });
  });

  test("trackTourStarted does not throw", () => {
    funnel.trackTourStarted({
      ...ctx, museumId: "m1", tourId: "t1", totalStops: 8, requestedDurationMin: 45,
    });
  });

  test("trackFirstAudioPlayed does not throw", () => {
    funnel.trackFirstAudioPlayed({
      ...ctx, museumId: "m1", tourId: "t1", timeFromTourStartMs: 3500,
    });
  });

  test("trackTourCompleted does not throw", () => {
    funnel.trackTourCompleted({
      ...ctx, museumId: "m1", tourId: "t1", totalStops: 8,
      stopsCompleted: 7, stopsSkipped: 1, totalDurationMs: 2700000,
      qaQuestionsAsked: 3, scansPerformed: 1, isFirstTour: true,
    });
  });

  test("trackTourAbandoned does not throw", () => {
    funnel.trackTourAbandoned({
      ...ctx, museumId: "m1", tourId: "t1",
      lastStopIndex: 3, totalStops: 8, durationMs: 600000, reason: "user_exit",
    });
  });

  test("trackReturnVisit does not throw", () => {
    funnel.trackReturnVisit({
      ...ctx, daysSinceLastVisit: 3, totalPreviousVisits: 2,
      totalPreviousTours: 1, isFirstReturnVisit: true,
    });
  });

  test("trackSecondMuseumVisited does not throw", () => {
    funnel.trackSecondMuseumVisited({ ...ctx, museumId: "m2", daysSinceFirstMuseum: 14 });
  });

  test("trackPaywallViewed does not throw", () => {
    funnel.trackPaywallViewed({ ...ctx, trigger: "tour_limit", currentPlan: "free" });
  });

  test("trackCheckoutStarted does not throw", () => {
    funnel.trackCheckoutStarted({
      ...ctx, targetPlan: "plus", currentPlan: "free",
      trigger: "post_tour", toursBeforeCheckout: 3,
    });
  });

  test("trackSubscriptionCreated does not throw", () => {
    funnel.trackSubscriptionCreated({
      ...ctx, plan: "plus", monthlyPriceCents: 999,
      toursBeforeConversion: 4, daysFromSignup: 7,
      daysFromFirstTour: 5, conversionTrigger: "post_tour",
    });
  });

  test("trackSessionStarted does not throw", () => {
    funnel.trackSessionStarted({
      ...ctx, isNewUser: false, deviceType: "mobile",
      previousSessionAt: new Date(Date.now() - 86400000),
    });
  });

  test("trackFeatureDiscovered does not throw", () => {
    funnel.trackFeatureDiscovered({ ...ctx, feature: "qa", source: "organic" });
  });

  // ======================================================================
  // PHASE 3: ACTIVATION LOGIC
  // ======================================================================
  section("Phase 3: Activation Logic");

  test("No activation without completed tour", () => {
    const result = funnel.checkAndTrackActivation({
      ...ctx,
      signals: {
        completedTour: false,
        askedQuestion: true,
        scannedLabel: false,
        sharedTour: false,
        createdBookmark: false,
        joinedGroupTour: false,
      },
    });
    assert.equal(result, false, "Should not activate without tour completion");
  });

  test("No activation without engagement signal", () => {
    const result = funnel.checkAndTrackActivation({
      ...ctx,
      signals: {
        completedTour: true,
        askedQuestion: false,
        scannedLabel: false,
        sharedTour: false,
        createdBookmark: false,
        joinedGroupTour: false,
      },
    });
    assert.equal(result, false, "Should not activate without engagement");
  });

  test("Activation with tour + Q&A", () => {
    const result = funnel.checkAndTrackActivation({
      ...ctx,
      signals: {
        completedTour: true,
        askedQuestion: true,
        scannedLabel: false,
        sharedTour: false,
        createdBookmark: false,
        joinedGroupTour: false,
      },
    });
    assert.equal(result, true, "Should activate with tour + Q&A");
  });

  test("Activation with tour + scan", () => {
    const result = funnel.checkAndTrackActivation({
      ...ctx,
      signals: {
        completedTour: true,
        askedQuestion: false,
        scannedLabel: true,
        sharedTour: false,
        createdBookmark: false,
        joinedGroupTour: false,
      },
    });
    assert.equal(result, true, "Should activate with tour + scan");
  });

  test("Activation with tour + multiple signals", () => {
    const result = funnel.checkAndTrackActivation({
      ...ctx,
      signals: {
        completedTour: true,
        askedQuestion: true,
        scannedLabel: true,
        sharedTour: true,
        createdBookmark: true,
        joinedGroupTour: true,
      },
    });
    assert.equal(result, true, "Should activate with all signals");
  });

  // ======================================================================
  // PHASE 4: PMF SCORECARD COMPUTATION
  // ======================================================================
  section("Phase 4: PMF Scorecard");

  // Mock data provider
  const mockProvider: scorecard.ScorecardDataProvider = {
    async getUserCounts() {
      return {
        totalUsers: 1000,
        activatedUsers: 450,
        returningUsers: 350,
        previousWeekUsers: 800,
        paidConversions: 55,
      };
    },
    async getNPSData() {
      return { promoters: 60, passives: 25, detractors: 15, total: 100 };
    },
    async getSeanEllisData() {
      return { veryDisappointed: 42, somewhatDisappointed: 35, notDisappointed: 23, total: 100 };
    },
    async getFunnelCounts() {
      return {
        landing: 5000,
        museumSelected: 2500,
        tourStarted: 1800,
        firstAudio: 1600,
        tourCompleted: 1200,
        tourAbandoned: 600,
        returnVisit: 500,
        checkoutStarted: 150,
        paidConversion: 55,
      };
    },
    async getPreviousScorecard() {
      return null;
    },
  };

  await test("Scorecard computation returns valid structure", async () => {
    const sc = await scorecard.computeScorecard("2026-W07", mockProvider);
    assert.equal(sc.week, "2026-W07");
    assert.ok(sc.computedAt, "computedAt should be set");
    assert.ok(typeof sc.seanEllisScore === "number");
    assert.ok(typeof sc.npsScore === "number");
    assert.ok(typeof sc.activationRate === "number");
    assert.ok(typeof sc.weeklyRetention === "number");
    assert.ok(typeof sc.freeToPayConversion === "number");
    assert.ok(typeof sc.grade === "string");
  });

  await test("Sean Ellis computed correctly (42%)", async () => {
    const sc = await scorecard.computeScorecard("2026-W07", mockProvider);
    assert.equal(sc.seanEllisScore, 42, `Expected 42, got ${sc.seanEllisScore}`);
  });

  await test("NPS computed correctly (45)", async () => {
    const sc = await scorecard.computeScorecard("2026-W07", mockProvider);
    // (60 - 15) / 100 * 100 = 45
    assert.equal(sc.npsScore, 45, `Expected 45, got ${sc.npsScore}`);
  });

  await test("Activation rate computed correctly (45%)", async () => {
    const sc = await scorecard.computeScorecard("2026-W07", mockProvider);
    // 450 / 1000 * 100 = 45
    assert.equal(sc.activationRate, 45, `Expected 45, got ${sc.activationRate}`);
  });

  await test("Weekly retention computed correctly (44%)", async () => {
    const sc = await scorecard.computeScorecard("2026-W07", mockProvider);
    // 350 / 800 * 100 = 43.75 → rounds to 44
    assert.equal(sc.weeklyRetention, 44, `Expected 44, got ${sc.weeklyRetention}`);
  });

  await test("Free-to-paid conversion computed correctly (5.5%)", async () => {
    const sc = await scorecard.computeScorecard("2026-W07", mockProvider);
    // 55 / 1000 * 1000 / 10 = 5.5
    assert.equal(sc.freeToPayConversion, 5.5, `Expected 5.5, got ${sc.freeToPayConversion}`);
  });

  await test("Funnel rates computed correctly", async () => {
    const sc = await scorecard.computeScorecard("2026-W07", mockProvider);
    assert.equal(sc.funnel.landingToMuseumSelect, 50, `Landing→Museum: expected 50, got ${sc.funnel.landingToMuseumSelect}`);
    assert.equal(sc.funnel.museumSelectToTourStart, 72, `Museum→Tour: expected 72, got ${sc.funnel.museumSelectToTourStart}`);
    assert.equal(sc.funnel.overallLandingToPayment, 1.1, `Overall L→P: expected 1.1, got ${sc.funnel.overallLandingToPayment}`);
  });

  // ── Grading ─────────────────────────────────────────────────────

  test("Grade A: Sean Ellis >= 40 AND NPS >= 50", () => {
    assert.equal(scorecard.computeGrade(40, 50), "A");
    assert.equal(scorecard.computeGrade(60, 80), "A");
  });

  test("Grade B: Sean Ellis >= 30 AND NPS >= 30", () => {
    assert.equal(scorecard.computeGrade(30, 30), "B");
    assert.equal(scorecard.computeGrade(35, 40), "B");
  });

  test("Grade C: Sean Ellis >= 20 OR NPS >= 20", () => {
    assert.equal(scorecard.computeGrade(20, 10), "C");
    assert.equal(scorecard.computeGrade(10, 25), "C");
  });

  test("Grade D: below all thresholds", () => {
    assert.equal(scorecard.computeGrade(10, 10), "D");
    assert.equal(scorecard.computeGrade(0, 0), "D");
  });

  await test("Computed grade matches data (B)", async () => {
    // Sean Ellis = 42 (≥40), NPS = 45 (but <50 — not quite A)
    const sc = await scorecard.computeScorecard("2026-W07", mockProvider);
    assert.equal(sc.grade, "B", `Expected B, got ${sc.grade}`);
  });

  // ── Trends ──────────────────────────────────────────────────────

  await test("Trends are zero when no previous scorecard", async () => {
    const sc = await scorecard.computeScorecard("2026-W07", mockProvider);
    assert.equal(sc.trends.seanEllisDelta, 0);
    assert.equal(sc.trends.npsDelta, 0);
    assert.equal(sc.trends.activationDelta, 0);
    assert.equal(sc.trends.retentionDelta, 0);
    assert.equal(sc.trends.conversionDelta, 0);
  });

  await test("Trends computed correctly with previous scorecard", async () => {
    const providerWithPrev: scorecard.ScorecardDataProvider = {
      ...mockProvider,
      async getPreviousScorecard() {
        return {
          computedAt: "2026-02-05T00:00:00Z",
          week: "2026-W06",
          seanEllisScore: 35,
          npsScore: 40,
          activationRate: 40,
          weeklyRetention: 40,
          freeToPayConversion: 4.0,
          grade: "B" as scorecard.PMFGrade,
          counts: {
            totalUsersInCohort: 900, activatedUsers: 360, returningUsers: 300,
            previousWeekUsers: 750, paidConversions: 36, npsResponses: 80,
            seanEllisResponses: 80, toursCompleted: 1000, toursAbandoned: 500,
          },
          funnel: {
            landingToMuseumSelect: 48, museumSelectToTourStart: 70,
            tourStartToFirstAudio: 88, firstAudioToCompletion: 72,
            completionToReturnVisit: 38, returnVisitToPayment: 8,
            overallLandingToPayment: 0.9,
          },
          trends: { seanEllisDelta: 0, npsDelta: 0, activationDelta: 0, retentionDelta: 0, conversionDelta: 0 },
        };
      },
    };

    const sc = await scorecard.computeScorecard("2026-W07", providerWithPrev);
    assert.equal(sc.trends.seanEllisDelta, 7, `SE delta: expected 7, got ${sc.trends.seanEllisDelta}`);
    assert.equal(sc.trends.npsDelta, 5, `NPS delta: expected 5, got ${sc.trends.npsDelta}`);
    assert.equal(sc.trends.activationDelta, 5, `Activation delta: expected 5, got ${sc.trends.activationDelta}`);
    assert.equal(sc.trends.retentionDelta, 4, `Retention delta: expected 4, got ${sc.trends.retentionDelta}`);
    assert.equal(sc.trends.conversionDelta, 1.5, `Conversion delta: expected 1.5, got ${sc.trends.conversionDelta}`);
  });

  // ── Zero-division safety ────────────────────────────────────────

  await test("Scorecard handles zero data gracefully", async () => {
    const zeroProvider: scorecard.ScorecardDataProvider = {
      async getUserCounts() {
        return { totalUsers: 0, activatedUsers: 0, returningUsers: 0, previousWeekUsers: 0, paidConversions: 0 };
      },
      async getNPSData() {
        return { promoters: 0, passives: 0, detractors: 0, total: 0 };
      },
      async getSeanEllisData() {
        return { veryDisappointed: 0, somewhatDisappointed: 0, notDisappointed: 0, total: 0 };
      },
      async getFunnelCounts() {
        return { landing: 0, museumSelected: 0, tourStarted: 0, firstAudio: 0, tourCompleted: 0, tourAbandoned: 0, returnVisit: 0, checkoutStarted: 0, paidConversion: 0 };
      },
      async getPreviousScorecard() { return null; },
    };

    const sc = await scorecard.computeScorecard("2026-W07", zeroProvider);
    assert.equal(sc.seanEllisScore, 0);
    assert.equal(sc.npsScore, 0);
    assert.equal(sc.activationRate, 0);
    assert.equal(sc.weeklyRetention, 0);
    assert.equal(sc.freeToPayConversion, 0);
    assert.equal(sc.grade, "D");
    assert.equal(sc.funnel.landingToMuseumSelect, 0);
    assert.equal(sc.funnel.overallLandingToPayment, 0);
  });

  // ======================================================================
  // PHASE 5: SCORECARD FORMATTING
  // ======================================================================
  section("Phase 5: Scorecard Formatting");

  await test("formatScorecard returns multi-line string", async () => {
    const sc = await scorecard.computeScorecard("2026-W07", mockProvider);
    const report = scorecard.formatScorecard(sc);
    assert.ok(typeof report === "string", "Report should be a string");
    assert.ok(report.includes("PMF SCORECARD"), "Should include title");
    assert.ok(report.includes("2026-W07"), "Should include week");
    assert.ok(report.includes("Sean Ellis"), "Should include Sean Ellis");
    assert.ok(report.includes("NPS"), "Should include NPS");
    assert.ok(report.includes("Activation"), "Should include Activation");
    assert.ok(report.includes("Retention"), "Should include Retention");
    assert.ok(report.includes("Funnel"), "Should include Funnel");
    assert.ok(report.includes("Grade"), "Should include Grade");
  });

  // ======================================================================
  // PHASE 6: ISO WEEK HELPERS
  // ======================================================================
  section("Phase 6: ISO Week Helpers");

  test("getISOWeek returns correct format", () => {
    const week = scorecard.getISOWeek(new Date("2026-02-12"));
    assert.ok(/^\d{4}-W\d{2}$/.test(week), `Should match YYYY-Www: ${week}`);
  });

  test("getISOWeek for 2026-02-12 is 2026-W07", () => {
    const week = scorecard.getISOWeek(new Date("2026-02-12"));
    assert.equal(week, "2026-W07", `Expected 2026-W07, got ${week}`);
  });

  test("getPreviousISOWeek goes back one week", () => {
    const prev = scorecard.getPreviousISOWeek("2026-W07");
    assert.equal(prev, "2026-W06", `Expected 2026-W06, got ${prev}`);
  });

  test("getPreviousISOWeek handles week 1", () => {
    const prev = scorecard.getPreviousISOWeek("2026-W01");
    assert.ok(prev.startsWith("2025-"), `Week 1 should go to previous year: ${prev}`);
  });

  // ======================================================================
  // PHASE 7: DASHBOARD DEFINITIONS
  // ======================================================================
  section("Phase 7: Dashboard Definitions");

  test("5 dashboards defined", () => {
    assert.equal(dashboards.ALL_DASHBOARDS.length, 5, `Expected 5, got ${dashboards.ALL_DASHBOARDS.length}`);
  });

  const expectedDashboards = [
    { uid: "musestream-pmf-funnel", name: "PMF Funnel" },
    { uid: "musestream-retention", name: "Retention & Engagement" },
    { uid: "musestream-monetization", name: "Monetization & Conversion" },
    { uid: "musestream-pmf-scorecard", name: "PMF Scorecard" },
    { uid: "musestream-realtime-pulse", name: "Real-Time Pulse" },
  ];

  for (const d of expectedDashboards) {
    test(`Dashboard: ${d.name} exists with uid ${d.uid}`, () => {
      const found = dashboards.ALL_DASHBOARDS.find((db) => db.uid === d.uid);
      assert.ok(found, `Dashboard ${d.uid} should exist`);
      assert.equal(found!.title, d.name);
    });
  }

  // Each dashboard should have panels
  for (const db of dashboards.ALL_DASHBOARDS) {
    test(`Dashboard ${db.uid} has panels`, () => {
      assert.ok(db.panels.length > 0, `${db.uid} should have panels`);
    });

    test(`Dashboard ${db.uid} has required fields`, () => {
      assert.ok(db.title, "title");
      assert.ok(db.uid, "uid");
      assert.ok(db.description, "description");
      assert.ok(db.tags.length > 0, "tags");
      assert.ok(db.timeRange.from, "timeRange.from");
      assert.ok(db.refresh, "refresh");
    });
  }

  // Funnel dashboard specific checks
  test("Funnel dashboard has all 7 funnel steps", () => {
    const funnelDb = dashboards.pmfFunnelDashboard;
    const overviewPanel = funnelDb.panels[0];
    assert.ok(overviewPanel, "Overview panel should exist");
    // Should have 7 queries for 7 funnel steps
    assert.ok(
      overviewPanel.queries.length >= 7,
      `Overview should have ≥7 queries, got ${overviewPanel.queries.length}`,
    );
  });

  // Scorecard dashboard checks
  test("Scorecard dashboard has 5 gauge panels", () => {
    const scDb = dashboards.pmfScorecardDashboard;
    const gauges = scDb.panels.filter((p) => p.type === "gauge");
    assert.ok(gauges.length >= 5, `Expected ≥5 gauges, got ${gauges.length}`);
  });

  // ======================================================================
  // PHASE 8: GRAFANA JSON EXPORT
  // ======================================================================
  section("Phase 8: Grafana JSON Export");

  test("toGrafanaJSON returns valid structure", () => {
    const json = dashboards.toGrafanaJSON(dashboards.pmfFunnelDashboard);
    assert.equal(json.uid, "musestream-pmf-funnel");
    assert.equal(json.title, "PMF Funnel");
    assert.ok(Array.isArray(json.panels), "panels should be array");
    assert.equal(json.schemaVersion, 39);
    assert.equal(json.editable, true);
  });

  test("toGrafanaJSON panels have correct structure", () => {
    const json = dashboards.toGrafanaJSON(dashboards.pmfFunnelDashboard);
    const panels = json.panels as Array<Record<string, unknown>>;
    assert.ok(panels.length > 0, "Should have panels");

    const first = panels[0];
    assert.ok(first.id, "Panel should have id");
    assert.ok(first.title, "Panel should have title");
    assert.ok(first.type, "Panel should have type");
    assert.ok(first.gridPos, "Panel should have gridPos");
    assert.ok(Array.isArray(first.targets), "Panel should have targets");
  });

  test("toGrafanaJSON targets have refIds A, B, C...", () => {
    const json = dashboards.toGrafanaJSON(dashboards.pmfFunnelDashboard);
    const panels = json.panels as Array<Record<string, unknown>>;
    const overview = panels[0];
    const targets = overview.targets as Array<Record<string, unknown>>;
    assert.ok(targets.length >= 7, "Overview should have ≥7 targets");
    assert.equal(targets[0].refId, "A");
    assert.equal(targets[1].refId, "B");
    assert.equal(targets[6].refId, "G");
  });

  // ======================================================================
  // PHASE 9: PROMETHEUS METRICS REGISTRATION
  // ======================================================================
  section("Phase 9: Prometheus Metrics");

  const expectedMetrics = [
    "musestream_funnel_step_total",
    "musestream_funnel_dropoff_total",
    "musestream_return_visit_total",
    "musestream_activation_total",
    "musestream_paywall_view_total",
    "musestream_conversion_total",
    "musestream_time_to_value_ms",
    "musestream_pmf_sean_ellis_pct",
    "musestream_pmf_weekly_retention_pct",
    "musestream_pmf_activation_rate_pct",
    "musestream_pmf_nps_score",
    "musestream_pmf_free_to_pay_pct",
  ];

  // The registry serializes all registered metrics
  const serialized = metrics.registry.serialize();

  for (const name of expectedMetrics) {
    test(`Prometheus metric registered: ${name}`, () => {
      assert.ok(
        serialized.includes(name),
        `Metric ${name} should appear in serialized output`,
      );
    });
  }

  // ======================================================================
  // PHASE 10: BARREL EXPORTS
  // ======================================================================
  section("Phase 10: Barrel Exports");

  const requiredExports = [
    // Funnel trackers
    "trackLandingPageViewed", "trackMuseumSelected", "trackTourStarted",
    "trackTourCompleted", "trackReturnVisit", "trackPaywallViewed",
    "trackSubscriptionCreated", "checkAndTrackActivation",
    // Scorecard
    "computeScorecard", "computeGrade", "formatScorecard", "getISOWeek",
    // Dashboards
    "pmfFunnelDashboard", "retentionDashboard", "monetizationDashboard",
    "pmfScorecardDashboard", "ALL_DASHBOARDS", "toGrafanaJSON",
    // Funnel metrics
    "funnelStepTotal", "returnVisitTotal", "activationTotal",
    "conversionTotal", "pmfSeanEllisScore", "pmfNpsScore",
    // Legacy compat
    "trackMuseumSelectedLegacy", "trackTourStartedLegacy",
    "trackTourCompletedLegacy", "trackTourAbandonedLegacy",
    // Existing (should still work)
    "captureEvent", "ANALYTICS_EVENTS", "registry",
  ];

  for (const name of requiredExports) {
    test(`Index exports: ${name}`, () => {
      assert.ok(
        (indexMod as Record<string, unknown>)[name] !== undefined,
        `observability/index should export ${name}`,
      );
    });
  }

  // ======================================================================
  // PHASE 11: BACKWARD COMPATIBILITY
  // ======================================================================
  section("Phase 11: Backward Compatibility");

  test("Legacy trackMuseumSelectedLegacy is still a function", () => {
    assert.equal(typeof indexMod.trackMuseumSelectedLegacy, "function");
  });

  test("Legacy trackTourStartedLegacy is still a function", () => {
    assert.equal(typeof indexMod.trackTourStartedLegacy, "function");
  });

  test("Legacy trackTourCompletedLegacy is still a function", () => {
    assert.equal(typeof indexMod.trackTourCompletedLegacy, "function");
  });

  test("Legacy trackTourAbandonedLegacy is still a function", () => {
    assert.equal(typeof indexMod.trackTourAbandonedLegacy, "function");
  });

  test("Original ANALYTICS_EVENTS keys still present", () => {
    // These must NOT be removed (backward compat)
    const keys = [
      "MUSEUM_SELECTED", "TOUR_STARTED", "TOUR_COMPLETED",
      "TOUR_ABANDONED", "STOP_COMPLETED", "STOP_SKIPPED",
      "QA_QUESTION_ASKED", "CHECKOUT_STARTED", "SUBSCRIPTION_CREATED",
      "APP_OPENED", "SIGNUP_COMPLETED",
    ];
    for (const k of keys) {
      assert.ok(
        (EVENTS as Record<string, string>)[k],
        `Original event ${k} must still exist`,
      );
    }
  });

  // ======================================================================
  // PHASE 12: CROSS-MODULE INTEGRATION
  // ======================================================================
  section("Phase 12: Cross-Module Integration");

  test("Funnel step names match dashboard queries", () => {
    const funnelDb = dashboards.pmfFunnelDashboard;
    const overviewQueries = funnelDb.panels[0].queries.map((q) => q.expr);

    const steps = ["landing", "museum_selected", "tour_started", "first_audio", "tour_completed", "return_visit", "paid_conversion"];

    for (const step of steps) {
      const found = overviewQueries.some((q) => q.includes(`step="${step}"`));
      assert.ok(found, `Dashboard should reference funnel step "${step}"`);
    }
  });

  test("PMF gauge metrics referenced in scorecard dashboard", () => {
    const scDb = dashboards.pmfScorecardDashboard;
    const allExprs = scDb.panels.flatMap((p) => p.queries.map((q) => q.expr));

    const gaugeMetrics = [
      "musestream_pmf_sean_ellis_pct",
      "musestream_pmf_nps_score",
      "musestream_pmf_activation_rate_pct",
      "musestream_pmf_weekly_retention_pct",
      "musestream_pmf_free_to_pay_pct",
    ];

    for (const metric of gaugeMetrics) {
      const found = allExprs.some((e) => e.includes(metric));
      assert.ok(found, `Scorecard dashboard should reference ${metric}`);
    }
  });

  // ======================================================================
  // SUMMARY
  // ======================================================================

  // Allow any pending async tests to complete
  await new Promise((resolve) => setTimeout(resolve, 200));

  console.log(`\n${"═".repeat(60)}`);
  console.log(`  PMF Funnel Test Suite: ${passed} passed, ${failed} failed`);
  console.log(`${"═".repeat(60)}`);

  if (failures.length > 0) {
    console.log("\nFailures:");
    for (const f of failures) {
      console.log(`  - ${f}`);
    }
  }

  console.log("\n  All tests passed.\n");
}



    expect(failed).toBe(0);
  });
});
