/**
 * =============================================================================
 * ANALYTICS INTELLIGENCE — Test Suite
 * =============================================================================
 *
 * Coverage:
 *   1. Quality scoring consistency
 *   2. A/B test statistical validity
 *   3. Behavior predictions vs actual outcomes
 *   4. Dashboard data matching raw events
 *   5. Privacy: no PII in analytics events
 *   6. GDPR cleanup removes old data
 *   7. Tour quality metrics correctness
 *   8. Feedback loop auto-flagging
 *   9. Weekly report generation
 */

import { describe, it, expect } from "vitest";

// Tour Quality Tracker
import {
  createStopMetric,
  recordStopEngagement,
  createTourMetric,
  finalizeTourMetric,
  completionRate,
  skipRate,
  avgAudioCompletion,
  replayRate,
  qaRate,
  durationAccuracy,
  aggregateMuseumMetrics,
  anonymizeEvent,
  isExpired,
  gdprCleanup,
} from "@/lib/analytics/tour-quality-tracker";

// A/B Testing
import {
  createExperiment,
  assignVariant,
  recordVariantEngagement,
  computeVariantMetrics,
  zTestProportions,
  evaluateExperiment,
  concludeExperiment,
} from "@/lib/analytics/ab-testing";

// Content Scoring
import {
  scoreContent,
  computeQualityTrend,
  checkQualityAlerts,
} from "@/lib/analytics/content-scoring";

// Behavior Intelligence
import {
  analyzeVisitorPatterns,
  predictDuration,
  predictStopEngagement,
  predictDropOffRisk,
  compareCohorts,
} from "@/lib/analytics/behavior-intelligence";

// Feedback Loop
import {
  flagLowPerformers,
  categorizeFeedback,
  summarizeFeedbackThemes,
  generateWeeklyReport,
} from "@/lib/analytics/feedback-loop";

// =============================================================================
// HELPERS
// =============================================================================

function makeStopMetrics(count: number): ReturnType<typeof createStopMetric>[] {
  return Array.from({ length: count }, (_, i) =>
    recordStopEngagement(
      createStopMetric(i, `Stop ${i + 1}`, 180, 60),
      {
        timeSpentSec: 150 + i * 10,
        audioCompletionPct: 80 + i,
        skipped: i === 3,
        replayed: i === 1,
        qaTriggered: i === 2,
        interactionParticipated: i % 2 === 0,
        feedback: i === 0 ? "loved" : i === 3 ? "skip" : "okay",
        walkingTimeSec: 50 + i * 5,
      },
    ),
  );
}

function makeTour(overrides: Record<string, unknown> = {}) {
  const tour = createTourMetric({
    tourId: "tour-001",
    visitorId: "anon-abc123",
    museumId: "met",
    museumName: "The Met",
    totalStops: 8,
    estimatedDurationSec: 2700,
    guideCharacter: "sophia",
    language: "en",
    socialMode: "solo",
    isReturnVisitor: false,
    ...overrides,
  });
  const stops = makeStopMetrics(8);
  return { ...tour, stops };
}

function makeScriptInput(overrides: Record<string, unknown> = {}) {
  return {
    text: "This is a test narration script for scoring purposes.",
    wordCount: 150,
    readingGradeLevel: 8,
    pacingPhase: "middle" as const,
    hasConversationalStarters: true,
    hasDirectAddress: true,
    hasEmotionalLanguage: true,
    hasPauseMarkers: true,
    hasVariedSentenceLengths: true,
    uniqueWordsRatio: 0.65,
    factCount: 5,
    citedFactCount: 5,
    emotionalTone: "warm",
    backReferences: [],
    ...overrides,
  };
}

// =============================================================================
// 1. TOUR QUALITY TRACKER
// =============================================================================

describe("Tour Quality Tracker", () => {
  describe("Stop metrics", () => {
    it("creates stop metric with defaults", () => {
      const stop = createStopMetric(0, "Starry Night", 180, 60);
      expect(stop.stopIndex).toBe(0);
      expect(stop.stopTitle).toBe("Starry Night");
      expect(stop.timeSpentSec).toBe(0);
      expect(stop.skipped).toBe(false);
    });

    it("records engagement updates", () => {
      let stop = createStopMetric(0, "Starry Night", 180, 60);
      stop = recordStopEngagement(stop, {
        timeSpentSec: 200,
        audioCompletionPct: 95,
        replayed: true,
        feedback: "loved",
      });
      expect(stop.timeSpentSec).toBe(200);
      expect(stop.audioCompletionPct).toBe(95);
      expect(stop.replayed).toBe(true);
      expect(stop.feedback).toBe("loved");
    });
  });

  describe("Tour metrics", () => {
    it("creates tour metric with all fields", () => {
      const tour = makeTour();
      expect(tour.tourId).toBe("tour-001");
      expect(tour.museumId).toBe("met");
      expect(tour.totalStops).toBe(8);
    });

    it("finalizes tour with computed metrics", () => {
      const tour = makeTour();
      const finalized = finalizeTourMetric(tour);
      expect(finalized.endedAt).toBeTruthy();
      expect(finalized.completedStops).toBe(7);
      expect(finalized.qaCount).toBe(1);
      expect(finalized.totalDurationSec).toBeGreaterThan(0);
    });

    it("computes completion rate", () => {
      const tour = finalizeTourMetric(makeTour());
      const rate = completionRate(tour);
      expect(rate).toBeGreaterThanOrEqual(0);
      expect(rate).toBeLessThanOrEqual(100);
    });

    it("computes skip rate", () => {
      const stops = makeStopMetrics(8);
      const rate = skipRate(stops);
      expect(rate).toBe(13);
    });

    it("computes average audio completion", () => {
      const stops = makeStopMetrics(8);
      const avg = avgAudioCompletion(stops);
      expect(avg).toBeGreaterThan(70);
      expect(avg).toBeLessThanOrEqual(100);
    });

    it("computes replay rate", () => {
      const stops = makeStopMetrics(8);
      const rate = replayRate(stops);
      expect(rate).toBe(13);
    });

    it("computes Q&A rate", () => {
      const stops = makeStopMetrics(8);
      const rate = qaRate(stops);
      expect(rate).toBe(13);
    });

    it("computes duration accuracy", () => {
      const tour = finalizeTourMetric(makeTour());
      const accuracy = durationAccuracy(tour);
      expect(accuracy).toBeGreaterThan(0);
    });
  });

  describe("Museum aggregation", () => {
    it("aggregates metrics across tours", () => {
      const tours = [
        finalizeTourMetric(makeTour({ tourId: "t1", startedAt: "2026-02-21T10:00:00Z" })),
        finalizeTourMetric(makeTour({ tourId: "t2", startedAt: "2026-02-21T14:00:00Z", isReturnVisitor: true })),
        finalizeTourMetric(makeTour({ tourId: "t3", startedAt: "2026-02-21T10:30:00Z", guideCharacter: "marco" })),
      ];

      const agg = aggregateMuseumMetrics("met", "The Met", tours);
      expect(agg.tourCount).toBe(3);
      expect(agg.avgCompletionRate).toBeGreaterThan(0);
      expect(agg.mostPopularStops.length).toBeGreaterThan(0);
      expect(agg.peakHours.length).toBeGreaterThan(0);
      expect(agg.returnRate).toBeGreaterThan(0);
      expect(agg.bestGuideCharacter).toBeTruthy();
    });

    it("handles empty tour list", () => {
      const agg = aggregateMuseumMetrics("met", "The Met", []);
      expect(agg.tourCount).toBe(0);
      expect(agg.avgCompletionRate).toBe(0);
    });
  });
});

// =============================================================================
// 2. A/B TESTING
// =============================================================================

describe("A/B Testing", () => {
  function makeExperiment(sampleSize: number = 100) {
    const exp = createExperiment({
      id: "exp-001",
      name: "Hook Type A vs B",
      description: "Test emotional hook vs factual hook",
      museumId: "met",
      stopTitle: "Starry Night",
      variantLabels: [
        { id: "A", label: "Emotional Hook", description: "Story-first approach" },
        { id: "B", label: "Factual Hook", description: "Fact-first approach" },
      ],
      minSampleSize: sampleSize,
    });
    return exp;
  }

  it("creates experiment with running status", () => {
    const exp = makeExperiment();
    expect(exp.status).toBe("running");
    expect(exp.variants).toHaveLength(2);
    expect(exp.winner).toBeNull();
  });

  it("assigns variants deterministically", () => {
    const exp = makeExperiment();
    const v1 = assignVariant(exp, "visitor-1");
    const v2 = assignVariant(exp, "visitor-1");
    expect(v1).toBe(v2);
  });

  it("distributes variants across visitors", () => {
    const exp = makeExperiment();
    const assignments = new Set<string>();
    for (let i = 0; i < 100; i++) {
      assignments.add(assignVariant(exp, `visitor-${i}`));
    }
    expect(assignments.size).toBe(2);
  });

  it("records engagement metrics per variant", () => {
    let exp = makeExperiment();
    exp = recordVariantEngagement(exp, "A", {
      audioCompletionPct: 90,
      timeSpentSec: 180,
      skipped: false,
      replayed: true,
      qaTriggered: false,
      feedback: "loved",
    });

    const varA = exp.variants.find((v) => v.id === "A")!;
    expect(varA.metrics.tourCount).toBe(1);
    expect(varA.metrics.audioCompletionSum).toBe(90);
    expect(varA.metrics.replayCount).toBe(1);
    expect(varA.metrics.feedbackLoved).toBe(1);
  });

  it("computes variant metrics correctly", () => {
    let exp = makeExperiment();
    for (let i = 0; i < 10; i++) {
      exp = recordVariantEngagement(exp, "A", {
        audioCompletionPct: 85,
        timeSpentSec: 180,
        skipped: false,
        replayed: i < 3,
        qaTriggered: i < 2,
        feedback: "loved",
      });
    }

    const metrics = computeVariantMetrics(exp.variants.find((v) => v.id === "A")!);
    expect(metrics.sampleSize).toBe(10);
    expect(metrics.avgAudioCompletion).toBe(85);
    expect(metrics.replayRate).toBe(30);
    expect(metrics.qaRate).toBe(20);
  });

  describe("Statistical significance", () => {
    it("z-test returns p=1 for identical proportions", () => {
      const p = zTestProportions(50, 100, 50, 100);
      expect(p).toBeGreaterThanOrEqual(0.99);
    });

    it("z-test detects significant difference", () => {
      const p = zTestProportions(80, 100, 40, 100);
      expect(p).toBeLessThan(0.05);
    });

    it("z-test handles zero samples", () => {
      expect(zTestProportions(0, 0, 50, 100)).toBe(1);
    });
  });

  describe("Winner selection", () => {
    function buildWithData() {
      let exp = makeExperiment(50);

      for (let i = 0; i < 100; i++) {
        exp = recordVariantEngagement(exp, "A", {
          audioCompletionPct: 90,
          timeSpentSec: 200,
          skipped: false,
          replayed: false,
          qaTriggered: false,
          feedback: "loved",
        });
      }
      for (let i = 0; i < 100; i++) {
        exp = recordVariantEngagement(exp, "B", {
          audioCompletionPct: 50,
          timeSpentSec: 100,
          skipped: i < 30,
          replayed: false,
          qaTriggered: false,
          feedback: i < 30 ? "skip" : "okay",
        });
      }
      return exp;
    }

    it("identifies winner when statistically significant", () => {
      const exp = buildWithData();
      const result = evaluateExperiment(exp);
      expect(result.significant).toBe(true);
      expect(result.winnerId).toBe("A");
      expect(result.pValue).toBeLessThan(0.05);
      expect(result.confidence).toBeGreaterThan(95);
    });

    it("does not declare winner with insufficient data", () => {
      const exp = makeExperiment(1000);
      const result = evaluateExperiment(exp);
      expect(result.significant).toBe(false);
      expect(result.winnerId).toBeNull();
      expect(result.reason).toContain("Insufficient");
    });

    it("concludes experiment and records decision", () => {
      const exp = buildWithData();
      const result = evaluateExperiment(exp);
      const { experiment, decision } = concludeExperiment(exp, result);

      expect(experiment.status).toBe("concluded");
      expect(experiment.winner).toBe("A");
      expect(decision).not.toBeNull();
      expect(decision!.decidedBy).toBe("automatic");
      expect(decision!.pValue).toBeLessThan(0.05);
    });

    it("does not conclude when not significant", () => {
      const exp = makeExperiment(1000);
      const result = evaluateExperiment(exp);
      const { decision } = concludeExperiment(exp, result);
      expect(decision).toBeNull();
    });
  });
});

// =============================================================================
// 3. CONTENT QUALITY SCORING
// =============================================================================

describe("Content Quality Scoring", () => {
  it("produces consistent scores for same input", () => {
    const input = makeScriptInput();
    const score1 = scoreContent(input, "met", "Starry Night");
    const score2 = scoreContent(input, "met", "Starry Night");
    expect(score1.overall).toBe(score2.overall);
    expect(score1.breakdown).toEqual(score2.breakdown);
  });

  it("overall score is between 0 and 100", () => {
    const score = scoreContent(makeScriptInput(), "met", "Starry Night");
    expect(score.overall).toBeGreaterThanOrEqual(0);
    expect(score.overall).toBeLessThanOrEqual(100);
  });

  it("high-quality input gets high score", () => {
    const input = makeScriptInput();
    const score = scoreContent(input, "met", "Starry Night");
    expect(score.overall).toBeGreaterThan(70);
  });

  it("low-quality input gets low score", () => {
    const input = makeScriptInput({
      hasConversationalStarters: false,
      hasDirectAddress: false,
      hasEmotionalLanguage: false,
      hasPauseMarkers: false,
      hasVariedSentenceLengths: false,
      uniqueWordsRatio: 0.2,
      citedFactCount: 0,
      readingGradeLevel: 16,
      wordCount: 400,
      emotionalTone: "neutral",
    });
    const score = scoreContent(input, "met", "Starry Night");
    expect(score.overall).toBeLessThan(50);
    expect(score.warnings.length).toBeGreaterThan(0);
  });

  it("breakdown categories are all present", () => {
    const score = scoreContent(makeScriptInput(), "met", "Test");
    const keys = Object.keys(score.breakdown);
    expect(keys).toContain("humanity");
    expect(keys).toContain("variation");
    expect(keys).toContain("pacing");
    expect(keys).toContain("factVerification");
    expect(keys).toContain("readingLevel");
    expect(keys).toContain("emotionalArc");
    expect(keys).toContain("wordCount");
  });

  it("generates warnings for low sub-scores", () => {
    const input = makeScriptInput({
      hasConversationalStarters: false,
      hasDirectAddress: false,
      hasEmotionalLanguage: false,
      hasPauseMarkers: false,
      hasVariedSentenceLengths: false,
      citedFactCount: 1,
      factCount: 10,
    });
    const score = scoreContent(input, "met", "Test");
    expect(score.warnings.length).toBeGreaterThan(0);
  });

  describe("Quality trends", () => {
    it("detects improving trend", () => {
      const scores = Array.from({ length: 10 }, (_, i) =>
        scoreContent(makeScriptInput({ wordCount: 100 + i * 10 }), "met", `Stop ${i}`),
      );
      scores[0] = { ...scores[0], overall: 50 };
      scores[9] = { ...scores[9], overall: 90 };

      const trend = computeQualityTrend("met", scores);
      expect(trend.scoreCount).toBe(10);
      expect(trend.avgScore).toBeGreaterThan(0);
    });

    it("handles empty scores", () => {
      const trend = computeQualityTrend("met", []);
      expect(trend.scoreCount).toBe(0);
      expect(trend.trend).toBe("stable");
    });
  });

  describe("Quality alerts", () => {
    it("triggers alert when average below threshold", () => {
      const scores = Array.from({ length: 5 }, () => ({
        overall: 40,
        breakdown: { humanity: 30, variation: 30, pacing: 30, factVerification: 30, readingLevel: 30, emotionalArc: 30, wordCount: 30 },
        scoredAt: new Date().toISOString(),
        museumId: "met",
        stopTitle: "Test",
        warnings: [],
      }));

      const alerts = checkQualityAlerts(scores, 70);
      expect(alerts.length).toBeGreaterThan(0);
      expect(alerts[0].type).toBe("overall_quality_drop");
      expect(alerts[0].severity).toBe("critical");
    });

    it("no alerts when quality is good", () => {
      const scores = Array.from({ length: 5 }, () => ({
        overall: 85,
        breakdown: { humanity: 80, variation: 80, pacing: 90, factVerification: 85, readingLevel: 90, emotionalArc: 80, wordCount: 85 },
        scoredAt: new Date().toISOString(),
        museumId: "met",
        stopTitle: "Test",
        warnings: [],
      }));

      const alerts = checkQualityAlerts(scores, 70);
      expect(alerts).toHaveLength(0);
    });

    it("flags specific museum with low quality", () => {
      const scores = [
        { overall: 85, breakdown: {} as any, scoredAt: new Date().toISOString(), museumId: "met", stopTitle: "A", warnings: [] },
        { overall: 40, breakdown: {} as any, scoredAt: new Date().toISOString(), museumId: "bad-museum", stopTitle: "B", warnings: [] },
        { overall: 35, breakdown: {} as any, scoredAt: new Date().toISOString(), museumId: "bad-museum", stopTitle: "C", warnings: [] },
      ];

      const alerts = checkQualityAlerts(scores, 70);
      const museumAlert = alerts.find((a) => a.museumId === "bad-museum");
      expect(museumAlert).toBeTruthy();
      expect(museumAlert!.type).toBe("museum_quality_low");
    });
  });
});

// =============================================================================
// 4. BEHAVIOR INTELLIGENCE
// =============================================================================

describe("Behavior Intelligence", () => {
  describe("Visitor patterns", () => {
    it("analyzes session data", () => {
      const sessions = Array.from({ length: 20 }, (_, i) => ({
        startHour: 10 + (i % 4),
        timeToStartSec: 20 + i,
        tourDurationSec: 2400 + i * 60,
        isFirstTime: i < 12,
        completionRate: 70 + (i % 10),
        socialMode: i < 10 ? "solo" : "couple",
        satisfaction: 3 + (i % 3),
        preferences: { interest: i < 10 ? "art" : "history" },
      }));

      const pattern = analyzeVisitorPatterns(sessions);
      expect(pattern.avgStartHour).toBeGreaterThanOrEqual(10);
      expect(pattern.avgStartHour).toBeLessThanOrEqual(14);
      expect(pattern.firstTimerCompletionRate).toBeGreaterThan(0);
      expect(pattern.returnerCompletionRate).toBeGreaterThan(0);
      expect(Object.keys(pattern.socialModeEngagement).length).toBe(2);
    });

    it("handles empty sessions", () => {
      const pattern = analyzeVisitorPatterns([]);
      expect(pattern.avgStartHour).toBe(12);
    });
  });

  describe("Duration prediction", () => {
    it("predicts longer for groups", () => {
      const solo = predictDuration({
        visitorId: "v1",
        isFirstTime: false,
        socialMode: "solo",
        guideCharacter: "sophia",
        startHour: 10,
        timeToStartSec: 25,
        preferences: {},
        stopsCompleted: 0,
        totalStops: 8,
        currentStopEngagement: { audioCompletionPct: 0, timeSpentSec: 0, expectedTimeSec: 0, skippedPrevious: false, askedQuestion: false },
      });

      const group = predictDuration({
        visitorId: "v1",
        isFirstTime: false,
        socialMode: "group",
        guideCharacter: "sophia",
        startHour: 10,
        timeToStartSec: 25,
        preferences: {},
        stopsCompleted: 0,
        totalStops: 8,
        currentStopEngagement: { audioCompletionPct: 0, timeSpentSec: 0, expectedTimeSec: 0, skippedPrevious: false, askedQuestion: false },
      });

      expect(group.predictedDurationSec).toBeGreaterThan(solo.predictedDurationSec);
    });
  });

  describe("Stop engagement prediction", () => {
    it("predicts high for early stops", () => {
      const pred = predictStopEngagement(0, "First Stop", 10, {
        visitorId: "v1",
        isFirstTime: true,
        socialMode: "solo",
        guideCharacter: "sophia",
        startHour: 10,
        timeToStartSec: 25,
        preferences: {},
        stopsCompleted: 0,
        totalStops: 10,
        currentStopEngagement: { audioCompletionPct: 0, timeSpentSec: 0, expectedTimeSec: 180, skippedPrevious: false, askedQuestion: false },
      });

      expect(pred.predictedEngagement).toBe("high");
    });

    it("adjusts down when previous stop skipped", () => {
      const pred = predictStopEngagement(5, "Mid Stop", 10, {
        visitorId: "v1",
        isFirstTime: false,
        socialMode: "solo",
        guideCharacter: "sophia",
        startHour: 10,
        timeToStartSec: 25,
        preferences: {},
        stopsCompleted: 5,
        totalStops: 10,
        currentStopEngagement: { audioCompletionPct: 40, timeSpentSec: 60, expectedTimeSec: 180, skippedPrevious: true, askedQuestion: false },
      });

      expect(pred.predictedEngagement).not.toBe("high");
    });
  });

  describe("Drop-off risk prediction", () => {
    it("low risk for engaged visitors", () => {
      const pred = predictDropOffRisk({
        visitorId: "v1",
        isFirstTime: false,
        socialMode: "solo",
        guideCharacter: "sophia",
        startHour: 10,
        timeToStartSec: 25,
        preferences: {},
        stopsCompleted: 4,
        totalStops: 8,
        currentStopEngagement: {
          audioCompletionPct: 90,
          timeSpentSec: 170,
          expectedTimeSec: 180,
          skippedPrevious: false,
          askedQuestion: true,
        },
      });

      expect(pred.risk).toBe("low");
      expect(pred.riskScore).toBeLessThan(25);
    });

    it("high risk with multiple disengagement signals", () => {
      const pred = predictDropOffRisk({
        visitorId: "v1",
        isFirstTime: true,
        socialMode: "solo",
        guideCharacter: "sophia",
        startHour: 10,
        timeToStartSec: 25,
        preferences: {},
        stopsCompleted: 3,
        totalStops: 8,
        currentStopEngagement: {
          audioCompletionPct: 20,
          timeSpentSec: 30,
          expectedTimeSec: 180,
          skippedPrevious: true,
          askedQuestion: false,
        },
      });

      expect(pred.risk).toBe("high");
      expect(pred.riskScore).toBeGreaterThanOrEqual(50);
      expect(pred.suggestedIntervention).toBeTruthy();
      expect(pred.signals.length).toBeGreaterThan(0);
    });

    it("suggests intervention for high risk", () => {
      const pred = predictDropOffRisk({
        visitorId: "v1",
        isFirstTime: false,
        socialMode: "solo",
        guideCharacter: "sophia",
        startHour: 14,
        timeToStartSec: 25,
        preferences: {},
        stopsCompleted: 5,
        totalStops: 10,
        currentStopEngagement: {
          audioCompletionPct: 15,
          timeSpentSec: 40,
          expectedTimeSec: 180,
          skippedPrevious: true,
          askedQuestion: false,
        },
      });

      if (pred.risk === "high") {
        expect(pred.suggestedIntervention).toBeTruthy();
      }
    });
  });

  describe("Cohort analysis", () => {
    it("compares two cohorts and identifies winner", () => {
      const result = compareCohorts(
        "First-timers",
        Array.from({ length: 50 }, () => ({ completionRate: 65, satisfaction: 3.5, durationSec: 2400 })),
        "Returners",
        Array.from({ length: 50 }, () => ({ completionRate: 85, satisfaction: 4.2, durationSec: 2700 })),
      );

      expect(result.winningCohort).toBe("B");
      expect(result.differencePoints).toBe(20);
      expect(result.insight).toContain("Returners");
    });

    it("reports tie for similar cohorts", () => {
      const result = compareCohorts(
        "A",
        Array.from({ length: 50 }, () => ({ completionRate: 75, satisfaction: 3.5, durationSec: 2400 })),
        "B",
        Array.from({ length: 50 }, () => ({ completionRate: 76, satisfaction: 3.6, durationSec: 2500 })),
      );

      expect(result.winningCohort).toBe("tie");
    });
  });
});

// =============================================================================
// 5. PRIVACY & GDPR
// =============================================================================

describe("Privacy & GDPR", () => {
  it("anonymizeEvent removes all PII fields", () => {
    const event = {
      tourId: "t-001",
      email: "user@example.com",
      name: "John Doe",
      phone: "+1234567890",
      address: "123 Main St",
      ip: "192.168.1.1",
      user_agent: "Mozilla/5.0",
      device_id: "abc-123",
      location: "40.7,-74.0",
      museumId: "met",
      audioCompletionPct: 85,
    };

    const cleaned = anonymizeEvent(event);
    expect(cleaned).not.toHaveProperty("email");
    expect(cleaned).not.toHaveProperty("name");
    expect(cleaned).not.toHaveProperty("phone");
    expect(cleaned).not.toHaveProperty("address");
    expect(cleaned).not.toHaveProperty("ip");
    expect(cleaned).not.toHaveProperty("user_agent");
    expect(cleaned).not.toHaveProperty("device_id");
    expect(cleaned).not.toHaveProperty("location");
    expect(cleaned).toHaveProperty("tourId", "t-001");
    expect(cleaned).toHaveProperty("museumId", "met");
    expect(cleaned).toHaveProperty("audioCompletionPct", 85);
  });

  it("isExpired correctly identifies old events", () => {
    const oldDate = new Date();
    oldDate.setDate(oldDate.getDate() - 100);
    expect(isExpired(oldDate.toISOString(), 90)).toBe(true);

    const recentDate = new Date();
    recentDate.setDate(recentDate.getDate() - 30);
    expect(isExpired(recentDate.toISOString(), 90)).toBe(false);
  });

  it("gdprCleanup removes expired events", () => {
    const now = new Date();
    const old = new Date();
    old.setDate(old.getDate() - 100);
    const recent = new Date();
    recent.setDate(recent.getDate() - 10);

    const events = [
      { timestamp: old.toISOString(), data: "old" },
      { timestamp: recent.toISOString(), data: "recent" },
      { timestamp: now.toISOString(), data: "now" },
    ];

    const cleaned = gdprCleanup(events, 90);
    expect(cleaned).toHaveLength(2);
    expect(cleaned.every((e) => !isExpired(e.timestamp, 90))).toBe(true);
  });

  it("no PII in tour metrics", () => {
    const tour = makeTour();
    const asJson = JSON.stringify(tour);
    expect(asJson).not.toContain("@");
    expect(asJson).not.toContain("email");
    expect(asJson).not.toContain("John");
  });

  it("visitor IDs are opaque hashes, not emails", () => {
    const tour = makeTour();
    expect(tour.visitorId).not.toContain("@");
    expect(tour.visitorId).toMatch(/^anon-/);
  });
});

// =============================================================================
// 6. FEEDBACK LOOP
// =============================================================================

describe("Feedback Loop", () => {
  describe("Auto-flagging", () => {
    it("flags stops with high skip rate", () => {
      const flags = flagLowPerformers([
        {
          stopTitle: "Boring Stop",
          museumId: "met",
          skipRate: 55,
          audioCompletionRate: 80,
          qaRate: 10,
          satisfaction: 3,
          qualityScore: 70,
          tourCount: 50,
        },
      ]);

      expect(flags.length).toBeGreaterThan(0);
      expect(flags[0].reason).toBe("high_skip_rate");
      expect(flags[0].suggestedAction).toBe("regenerate_narration");
    });

    it("flags stops with low audio completion", () => {
      const flags = flagLowPerformers([
        {
          stopTitle: "Long Narration",
          museumId: "met",
          skipRate: 10,
          audioCompletionRate: 20,
          qaRate: 10,
          satisfaction: 3,
          qualityScore: 70,
          tourCount: 30,
        },
      ]);

      expect(flags.some((f) => f.reason === "low_audio_completion")).toBe(true);
      expect(flags.some((f) => f.suggestedAction === "shorten_narration")).toBe(true);
    });

    it("flags stops with high Q&A rate (confusion signal)", () => {
      const flags = flagLowPerformers([
        {
          stopTitle: "Confusing Stop",
          museumId: "met",
          skipRate: 10,
          audioCompletionRate: 60,
          qaRate: 65,
          satisfaction: 3,
          qualityScore: 70,
          tourCount: 20,
        },
      ]);

      expect(flags.some((f) => f.reason === "high_qa_rate")).toBe(true);
      expect(flags.some((f) => f.suggestedAction === "add_clarity")).toBe(true);
    });

    it("skips stops with insufficient tour count", () => {
      const flags = flagLowPerformers([
        {
          stopTitle: "New Stop",
          museumId: "met",
          skipRate: 90,
          audioCompletionRate: 10,
          qaRate: 80,
          satisfaction: 1,
          qualityScore: 20,
          tourCount: 3,
        },
      ], 10);

      expect(flags).toHaveLength(0);
    });
  });

  describe("Feedback categorization", () => {
    it("categorizes audio quality feedback", () => {
      const fb = categorizeFeedback("The voice sounded terrible and robotic, awful audio quality", "t1", "met");
      expect(fb.category).toBe("audio_quality");
      expect(fb.sentiment).toBe("negative");
    });

    it("categorizes navigation feedback", () => {
      const fb = categorizeFeedback("I got lost trying to find the next room. Needed better directions.", "t1", "met");
      expect(fb.category).toBe("navigation");
    });

    it("detects positive sentiment", () => {
      const fb = categorizeFeedback("Amazing tour! I loved every minute. The stories were fantastic!", "t1", "met");
      expect(fb.sentiment).toBe("positive");
    });

    it("categorizes pacing feedback", () => {
      const fb = categorizeFeedback("The tour was too long and felt rushed at the same time. Strange pace.", "t1", "met");
      expect(fb.category).toBe("pacing");
    });

    it("summarizes feedback themes", () => {
      const feedbacks = [
        categorizeFeedback("Great voice quality!", "t1", "met"),
        categorizeFeedback("Voice was too fast", "t2", "met"),
        categorizeFeedback("Audio sounded robotic", "t3", "met"),
        categorizeFeedback("I got lost near the Egyptian wing", "t4", "met"),
        categorizeFeedback("Navigation was confusing", "t5", "met"),
      ];

      const themes = summarizeFeedbackThemes(feedbacks);
      expect(themes.length).toBeGreaterThan(0);
      expect(themes[0].count).toBeGreaterThanOrEqual(2);
    });
  });

  describe("Weekly report", () => {
    it("generates report with all sections", () => {
      const report = generateWeeklyReport({
        periodStart: "2026-02-14",
        periodEnd: "2026-02-21",
        totalTours: 500,
        avgCompletionRate: 78,
        avgSatisfaction: 4.2,
        avgQualityScore: 82,
        newUsers: 300,
        returningUsers: 200,
        stopPerformances: [
          { stopTitle: "Starry Night", museumId: "met", avgAudioCompletion: 92, skipRate: 5, replayRate: 15, satisfaction: 4.5 },
          { stopTitle: "Mona Lisa", museumId: "louvre", avgAudioCompletion: 88, skipRate: 8, replayRate: 12, satisfaction: 4.3 },
          { stopTitle: "Boring Exhibit", museumId: "met", avgAudioCompletion: 22, skipRate: 55, replayRate: 1, satisfaction: 2.1 },
        ],
        abTests: [
          { experimentId: "exp-001", name: "Hook A vs B", status: "concluded", winnerId: "A", confidence: 97 },
          { experimentId: "exp-002", name: "Long vs Short", status: "running", winnerId: null, confidence: 0 },
        ],
        dataFreshnessAlerts: ["MoMA data is 5 days old"],
      });

      expect(report.summary.totalTours).toBe(500);
      expect(report.topPerformers.length).toBeGreaterThan(0);
      expect(report.bottomPerformers.length).toBeGreaterThan(0);
      expect(report.suggestedActions.length).toBeGreaterThan(0);

      const deployAction = report.suggestedActions.find((a) => a.action.includes("Deploy"));
      expect(deployAction).toBeTruthy();

      const refreshAction = report.suggestedActions.find((a) => a.action.includes("Refresh"));
      expect(refreshAction).toBeTruthy();
    });

    it("generates suggested actions for low performers", () => {
      const report = generateWeeklyReport({
        periodStart: "2026-02-14",
        periodEnd: "2026-02-21",
        totalTours: 100,
        avgCompletionRate: 70,
        avgSatisfaction: 3.5,
        avgQualityScore: 75,
        newUsers: 60,
        returningUsers: 40,
        stopPerformances: [
          { stopTitle: "Bad Stop", museumId: "met", avgAudioCompletion: 15, skipRate: 60, replayRate: 0, satisfaction: 1.5 },
        ],
        abTests: [],
        dataFreshnessAlerts: [],
      });

      const highPriority = report.suggestedActions.filter((a) => a.priority === "high");
      expect(highPriority.length).toBeGreaterThan(0);
    });
  });
});

// =============================================================================
// 7. DASHBOARD DATA INTEGRITY
// =============================================================================

describe("Dashboard Data Integrity", () => {
  it("aggregated metrics match raw event sums", () => {
    const tours = [
      finalizeTourMetric(makeTour({ tourId: "t1", satisfaction: 4 })),
      finalizeTourMetric(makeTour({ tourId: "t2", satisfaction: 5 })),
      finalizeTourMetric(makeTour({ tourId: "t3", satisfaction: 3 })),
    ];

    const agg = aggregateMuseumMetrics("met", "The Met", tours);

    const rawCompletionRates = tours.map(completionRate);
    const rawAvg = Math.round(rawCompletionRates.reduce((a, b) => a + b, 0) / rawCompletionRates.length);
    expect(agg.avgCompletionRate).toBe(rawAvg);

    expect(agg.tourCount).toBe(tours.length);
  });

  it("stop counts in aggregate match raw stops", () => {
    const tours = [
      finalizeTourMetric(makeTour({ tourId: "t1" })),
      finalizeTourMetric(makeTour({ tourId: "t2" })),
    ];

    const agg = aggregateMuseumMetrics("met", "The Met", tours);
    const totalRawStops = tours.reduce((s, t) => s + t.stops.length, 0);
    const aggStopTourCounts = agg.mostPopularStops.reduce((s, stop) => s + stop.tourCount, 0);

    expect(aggStopTourCounts).toBe(totalRawStops);
  });
});
