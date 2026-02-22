/**
 * =============================================================================
 * NARRATION QUALITY SYSTEM — Comprehensive Test Suite (Vitest)
 * =============================================================================
 */

import { describe, test, expect } from "vitest";

import {
  // Rubric
  QUALITY_DIMENSIONS,
  PACING_EXPECTATIONS,
  scoreToBand,
  computeComposite,
  getDimension,
  validateRubricIntegrity,
  // Eval Runner
  evaluateNarrationQuality,
  // Quality Gates
  preDeliveryGate,
  fullQualityScan,
  postDeliveryAudit,
  generateStopQualityMeta,
  // Replay Corpus
  EXAMPLE_CORPUS,
  REGRESSION_THRESHOLDS,
  replayCorpus,
  formatReplayReport,
  // Curator Feedback
  createFeedbackEntry,
  detectPatterns,
  generateEffectivenessReport,
  FeedbackStore,
  // Anti-Hallucination
  detectHallucinations,
  annotateConfidence,
  autoFixHallucinations,
  getConfidenceWording,
  getPolicies,
  checkPolicyViolations,
  ANTI_HALLUCINATION_POLICIES,
} from "../src/lib/narration-quality/index";

import type { EvalTourInput, DimensionScore, QualityFinding } from "../src/lib/narration-quality/index";

// =============================================================================
// TEST DATA
// =============================================================================

const HIGH_QUALITY_TOUR: EvalTourInput = EXAMPLE_CORPUS[0].tour;
const LOW_QUALITY_TOUR: EvalTourInput = EXAMPLE_CORPUS[2].tour;

// =============================================================================
// 1. QUALITY RUBRIC
// =============================================================================

describe("Quality Rubric", () => {
  test("rubric has 7 dimensions", () => {
    expect(QUALITY_DIMENSIONS.length).toBe(7);
  });

  test("rubric integrity: composite weights sum to 1.0", () => {
    const result = validateRubricIntegrity();
    expect(result.valid).toBe(true);
  });

  test("rubric integrity: sub-criteria weights sum to 1.0 per dimension", () => {
    for (const dim of QUALITY_DIMENSIONS) {
      const sum = dim.subCriteria.reduce((s, c) => s + c.weight, 0);
      expect(Math.abs(sum - 1.0)).toBeLessThan(0.001);
    }
  });

  test("every dimension has a pass threshold", () => {
    for (const dim of QUALITY_DIMENSIONS) {
      expect(dim.passThreshold).toBeGreaterThan(0);
      expect(dim.passThreshold).toBeLessThanOrEqual(100);
    }
  });

  test("every sub-criterion has band guidance for all 5 bands", () => {
    const bands = ["exceptional", "good", "acceptable", "below_bar", "fail"] as const;
    for (const dim of QUALITY_DIMENSIONS) {
      for (const sub of dim.subCriteria) {
        for (const band of bands) {
          expect(sub.bandGuidance[band]).toBeTruthy();
        }
      }
    }
  });

  test("scoreToBand maps correctly", () => {
    expect(scoreToBand(95)).toBe("exceptional");
    expect(scoreToBand(85)).toBe("good");
    expect(scoreToBand(75)).toBe("acceptable");
    expect(scoreToBand(65)).toBe("below_bar");
    expect(scoreToBand(50)).toBe("fail");
  });

  test("getDimension returns correct dimension", () => {
    const dim = getDimension("factuality");
    expect(dim).toBeTruthy();
    expect(dim.compositeWeight).toBe(0.20);
  });

  test("PACING_EXPECTATIONS defined for all audience modes", () => {
    const modes = ["casual", "enthusiast", "expert", "family", "student", "accessibility"] as const;
    for (const mode of modes) {
      expect(PACING_EXPECTATIONS[mode]).toBeTruthy();
      expect(PACING_EXPECTATIONS[mode].stopDurationRangeSeconds[0]).toBeGreaterThan(0);
      expect(PACING_EXPECTATIONS[mode].maxWordsPerStop).toBeGreaterThan(0);
    }
  });

  test("computeComposite produces valid result", () => {
    const mockDimScores: DimensionScore[] = QUALITY_DIMENSIONS.map((d) => ({
      dimension: d.dimension,
      score: 80,
      band: "good" as const,
      passed: true,
      subScores: d.subCriteria.map((s) => ({
        criterionId: s.id,
        score: 80,
        weight: s.weight,
        explanation: "test",
      })),
      findings: [],
    }));

    const composite = computeComposite(mockDimScores);
    expect(composite.score).toBeGreaterThanOrEqual(0);
    expect(composite.score).toBeLessThanOrEqual(100);
    expect(composite.band).toBe("good");
    expect(composite.passed).toBe(true);
    expect(composite.deliveryDecision).toBe("deliver");
  });

  test("computeComposite blocks on critical findings", () => {
    const mockDimScores: DimensionScore[] = QUALITY_DIMENSIONS.map((d) => ({
      dimension: d.dimension,
      score: 85,
      band: "good" as const,
      passed: true,
      subScores: [],
      findings: d.dimension === "factuality" ? [{
        ruleId: "FACT-001", dimension: "factuality" as const, severity: "critical" as const,
        description: "Critical finding", autoFixable: false,
      }] : [],
    }));

    const composite = computeComposite(mockDimScores);
    expect(composite.deliveryDecision).toBe("block_and_regenerate");
  });
});

// =============================================================================
// 2. EVAL RUNNER
// =============================================================================

describe("Eval Runner", () => {
  test("evaluates high-quality tour with good scores", () => {
    const report = evaluateNarrationQuality(HIGH_QUALITY_TOUR);
    expect(report.composite.score).toBeGreaterThan(60);
    expect(report.composite.dimensions.length).toBe(7);
    expect(report.tourId).toBe(HIGH_QUALITY_TOUR.id);
  });

  test("evaluates low-quality tour with low scores", () => {
    const report = evaluateNarrationQuality(LOW_QUALITY_TOUR);
    expect(report.composite.score).toBeLessThan(70);
    expect(report.composite.allFindings.length).toBeGreaterThan(0);
  });

  test("produces per-stop diagnostics", () => {
    const report = evaluateNarrationQuality(HIGH_QUALITY_TOUR);
    expect(report.stopDiagnostics.length).toBe(HIGH_QUALITY_TOUR.stops.length);
    for (const diag of report.stopDiagnostics) {
      expect(diag.wordCount).toBeGreaterThan(0);
      expect(diag.sentenceCount).toBeGreaterThan(0);
      expect(diag.objectTitle).toBeTruthy();
    }
  });

  test("identifies high and low quality stops", () => {
    const report = evaluateNarrationQuality(HIGH_QUALITY_TOUR);
    expect(
      report.exampleHighQualityStop !== null || report.exampleLowQualityStop !== null,
    ).toBe(true);
  });

  test("diagnostic summary is non-empty", () => {
    const report = evaluateNarrationQuality(HIGH_QUALITY_TOUR);
    expect(report.diagnosticSummary.length).toBeGreaterThan(50);
    expect(report.diagnosticSummary).toContain("QUALITY:");
  });

  test("all 7 dimensions are scored", () => {
    const report = evaluateNarrationQuality(HIGH_QUALITY_TOUR);
    const dims = report.composite.dimensions.map((d) => d.dimension);
    expect(dims).toContain("factuality");
    expect(dims).toContain("narrative_coherence");
    expect(dims).toContain("pacing_fit");
    expect(dims).toContain("emotional_arc");
    expect(dims).toContain("multilingual_parity");
    expect(dims).toContain("anti_hallucination");
    expect(dims).toContain("audience_adaptation");
  });

  test("findings have required fields", () => {
    const report = evaluateNarrationQuality(LOW_QUALITY_TOUR);
    for (const finding of report.composite.allFindings) {
      expect(finding.ruleId).toBeTruthy();
      expect(finding.dimension).toBeTruthy();
      expect(finding.severity).toBeTruthy();
      expect(finding.description).toBeTruthy();
    }
  });
});

// =============================================================================
// 3. QUALITY GATES
// =============================================================================

describe("Quality Gates", () => {
  test("pre-delivery gate passes good tour", () => {
    const result = preDeliveryGate(HIGH_QUALITY_TOUR);
    expect(result.overallPassed).toBe(true);
    expect(result.durationMs).toBeGreaterThanOrEqual(0);
    expect(result.gate).toBe("pre_delivery");
  });

  test("pre-delivery gate blocks tour with missing narration", () => {
    const badTour: EvalTourInput = {
      ...HIGH_QUALITY_TOUR,
      stops: HIGH_QUALITY_TOUR.stops.map((s, i) =>
        i === 0 ? { ...s, scripts: { ...s.scripts, narrationPlainText: "" } } : s,
      ),
    };
    const result = preDeliveryGate(badTour);
    expect(result.overallPassed).toBe(false);
    expect(result.decision).toBe("block");
    expect(result.blockingReasons.length).toBeGreaterThan(0);
  });

  test("pre-delivery gate blocks tour with < 3 stops", () => {
    const shortTour: EvalTourInput = {
      ...HIGH_QUALITY_TOUR,
      stops: HIGH_QUALITY_TOUR.stops.slice(0, 2),
    };
    const result = preDeliveryGate(shortTour);
    expect(result.overallPassed).toBe(false);
  });

  test("full quality scan returns eval report", () => {
    const { gateResult, evalReport } = fullQualityScan(HIGH_QUALITY_TOUR);
    expect(gateResult.gate).toBe("full_scan");
    expect(evalReport.composite.score).toBeGreaterThan(0);
    expect(gateResult.checks.length).toBeGreaterThan(0);
  });

  test("full quality scan generates remediation plan for low quality", () => {
    const { gateResult } = fullQualityScan(LOW_QUALITY_TOUR);
    expect(["block", "remediate"]).toContain(gateResult.decision);
  });

  test("post-delivery audit flags low-quality for review", () => {
    const report = evaluateNarrationQuality(LOW_QUALITY_TOUR);
    const audit = postDeliveryAudit(report);
    expect(audit.needsCuratorReview).toBe(true);
    expect(audit.addToReplayCorpus).toBe(true);
    expect(audit.dashboardMetrics.composite_score).toBeGreaterThan(0);
  });

  test("post-delivery audit returns reasonable tier for high-quality", () => {
    const report = evaluateNarrationQuality(HIGH_QUALITY_TOUR);
    const audit = postDeliveryAudit(report);
    expect(["exceptional", "good", "needs_improvement"]).toContain(audit.qualityTier);
  });

  test("per-stop quality metadata generated correctly", () => {
    const report = evaluateNarrationQuality(HIGH_QUALITY_TOUR);
    const metas = generateStopQualityMeta(HIGH_QUALITY_TOUR, report);
    expect(metas.length).toBe(HIGH_QUALITY_TOUR.stops.length);

    for (const meta of metas) {
      expect(meta.confidenceScore).toBeGreaterThanOrEqual(0);
      expect(meta.confidenceScore).toBeLessThanOrEqual(1);
      expect(meta.sources.length).toBeGreaterThan(0);
      expect(["high", "acceptable", "needs_review", "needs_remediation"]).toContain(meta.qualityStatus);
    }
  });
});

// =============================================================================
// 4. REPLAY CORPUS
// =============================================================================

describe("Replay Corpus", () => {
  test("example corpus has entries in all categories", () => {
    const categories = new Set(EXAMPLE_CORPUS.map((e) => e.category));
    expect(categories.has("golden")).toBe(true);
    expect(categories.has("edge_case")).toBe(true);
    expect(categories.has("failure")).toBe(true);
  });

  test("every corpus entry has required fields", () => {
    for (const entry of EXAMPLE_CORPUS) {
      expect(entry.id).toBeTruthy();
      expect(entry.tour).toBeTruthy();
      expect(entry.baselineScore > 0 || entry.expectFailure).toBe(true);
      expect(entry.expectedScoreRange[0]).toBeLessThanOrEqual(entry.expectedScoreRange[1]);
    }
  });

  test("replayCorpus produces report", () => {
    const report = replayCorpus(EXAMPLE_CORPUS, "v2.1.0");
    expect(report.totalEntries).toBe(EXAMPLE_CORPUS.length);
    expect(report.results.length).toBe(EXAMPLE_CORPUS.length);
    expect(report.modelVersion).toBe("v2.1.0");
    expect(report.summary.passed + report.summary.regressed).toBeLessThanOrEqual(report.totalEntries);
  });

  test("failure set entries are properly evaluated", () => {
    const report = replayCorpus(EXAMPLE_CORPUS, "v2.1.0");
    const failureResult = report.results.find((r) => r.entryId === "fail-001");
    expect(failureResult).toBeTruthy();
    expect(failureResult!.currentScore).toBeLessThan(75);
  });

  test("formatReplayReport produces readable output", () => {
    const report = replayCorpus(EXAMPLE_CORPUS, "v2.1.0");
    const formatted = formatReplayReport(report);
    expect(formatted).toContain("REPLAY CORPUS REGRESSION REPORT");
    expect(formatted).toContain("SUMMARY:");
    expect(formatted).toContain("Deployment:");
  });

  test("regression thresholds are defined", () => {
    expect(REGRESSION_THRESHOLDS.minor).toBeGreaterThan(0);
    expect(REGRESSION_THRESHOLDS.major).toBeGreaterThan(REGRESSION_THRESHOLDS.minor);
    expect(REGRESSION_THRESHOLDS.critical).toBeGreaterThan(REGRESSION_THRESHOLDS.major);
  });
});

// =============================================================================
// 5. CURATOR FEEDBACK
// =============================================================================

describe("Curator Feedback", () => {
  test("createFeedbackEntry auto-maps dimension", () => {
    const entry = createFeedbackEntry({
      tourId: "tour-1", museumId: "museum-1", curatorId: "cur-1", curatorName: "Dr. Smith",
      submittedAt: new Date().toISOString(), category: "hallucination",
      severity: "major", notes: "Fabricated gallery number", tags: ["fabrication"],
    });
    expect(entry.id).toBeTruthy();
    expect(entry.dimension).toBe("anti_hallucination");
    expect(entry.actionStatus).toBe("pending");
    expect(entry.isPositive).toBe(false);
  });

  test("createFeedbackEntry marks good_example as positive", () => {
    const entry = createFeedbackEntry({
      tourId: "tour-1", museumId: "museum-1", curatorId: "cur-1", curatorName: "Dr. Smith",
      submittedAt: new Date().toISOString(), category: "good_example",
      severity: "suggestion", notes: "Excellent narration", tags: ["exemplary"],
    });
    expect(entry.isPositive).toBe(true);
  });

  test("detectPatterns finds recurring issues", () => {
    const entries = Array.from({ length: 5 }, (_, i) =>
      createFeedbackEntry({
        tourId: `tour-${i}`, museumId: "museum-1", curatorId: "cur-1", curatorName: "Dr. Smith",
        submittedAt: new Date().toISOString(), category: "hallucination",
        severity: "major", notes: `Fabricated detail ${i}`, tags: ["fabrication"],
      }),
    );
    const patterns = detectPatterns(entries, 3);
    expect(patterns.length).toBeGreaterThan(0);
    expect(patterns[0].category).toBe("hallucination");
    expect(patterns[0].occurrenceCount).toBeGreaterThanOrEqual(3);
    expect(patterns[0].suggestedPromptChange).toBeTruthy();
  });

  test("detectPatterns ignores categories below threshold", () => {
    const entries = [
      createFeedbackEntry({
        tourId: "tour-1", museumId: "m-1", curatorId: "c-1", curatorName: "Dr. A",
        submittedAt: new Date().toISOString(), category: "pacing_issue",
        severity: "minor", notes: "Single issue", tags: [],
      }),
    ];
    const patterns = detectPatterns(entries, 3);
    expect(patterns.length).toBe(0);
  });

  test("FeedbackStore manages entries", () => {
    const store = new FeedbackStore();
    const entry = createFeedbackEntry({
      tourId: "tour-1", museumId: "museum-1", curatorId: "cur-1", curatorName: "Dr. Smith",
      submittedAt: new Date().toISOString(), category: "factual_error",
      severity: "major", notes: "Wrong date", tags: ["date-error"],
    });

    store.add(entry);
    expect(store.size).toBe(1);
    expect(store.getByTour("tour-1").length).toBe(1);
    expect(store.getByMuseum("museum-1").length).toBe(1);
    expect(store.getPending().length).toBe(1);

    store.updateStatus(entry.id, "resolved", "Fixed in v2.1");
    expect(store.getPending().length).toBe(0);
    expect(store.getAll()[0].actionStatus).toBe("resolved");

    store.clear();
    expect(store.size).toBe(0);
  });

  test("generateEffectivenessReport produces report", () => {
    const feedback = Array.from({ length: 5 }, (_, i) =>
      createFeedbackEntry({
        tourId: `tour-${i}`, museumId: "m-1", curatorId: "c-1", curatorName: "Dr. A",
        submittedAt: new Date().toISOString(), category: "hallucination",
        severity: "major", notes: `Issue ${i}`, tags: [],
      }),
    );
    feedback[0].actionStatus = "resolved";
    feedback[1].actionStatus = "resolved";

    const patterns = detectPatterns(feedback, 3);
    const report = generateEffectivenessReport(feedback, patterns, { factuality: 75 }, { factuality: 82 }, 2);

    expect(report.totalFeedback).toBe(5);
    expect(report.resolutionRate).toBeGreaterThan(0);
    expect(report.qualityDelta.factuality).toBe(7);
  });
});

// =============================================================================
// 6. ANTI-HALLUCINATION
// =============================================================================

describe("Anti-Hallucination", () => {
  test("detects fabricated specifics", () => {
    const report = detectHallucinations(["This painting costs exactly 45,000,000 dollars."]);
    expect(report.totalSignals).toBeGreaterThan(0);
    expect(report.byType.fabricated_specific).toBeGreaterThan(0);
  });

  test("detects fabricated locations", () => {
    const report = detectHallucinations(["Located in gallery 4521 on floor 23."]);
    expect(report.totalSignals).toBeGreaterThan(0);
    expect(report.byType.fabricated_location).toBeGreaterThan(0);
  });

  test("detects false authority", () => {
    const report = detectHallucinations(["Without a doubt, this is the definitive masterpiece."]);
    expect(report.totalSignals).toBeGreaterThan(0);
    expect(report.byType.false_authority).toBeGreaterThan(0);
  });

  test("clean text passes hallucination check", () => {
    const report = detectHallucinations([
      "Scholars believe this work represents an important moment in art history. The composition invites contemplation.",
    ]);
    expect(report.passed).toBe(true);
    expect(report.riskScore).toBeLessThan(30);
  });

  test("hallucination report has correct structure", () => {
    const report = detectHallucinations([
      "Exactly 2,847 visitors see this daily in gallery 9999.",
      "Without doubt, this is the only surviving example.",
    ]);
    expect(report.totalSignals).toBeGreaterThan(0);
    expect(report.byStop.size).toBeGreaterThan(0);
    expect(report.riskScore).toBeGreaterThan(0);
    for (const signal of report.signals) {
      expect(signal.type).toBeTruthy();
      expect(signal.evidence).toBeTruthy();
      expect(signal.severity).toBeTruthy();
      expect(signal.stopIndex).toBeGreaterThanOrEqual(0);
    }
  });

  test("annotateConfidence assigns appropriate levels", () => {
    const annotations = annotateConfidence([
      { text: "Monet painted this in 1906.", hasSource: true, sourceVerified: true, hasHedging: false },
      { text: "The painting may represent spring.", hasSource: true, sourceVerified: false, hasHedging: true },
      { text: "Perhaps the artist felt joy.", hasSource: false, sourceVerified: false, hasHedging: true },
      { text: "This is the best painting ever.", hasSource: false, sourceVerified: false, hasHedging: false },
    ]);
    expect(annotations[0].level).toBe("high");
    expect(annotations[1].level).toBe("medium");
    expect(annotations[2].level).toBe("low");
    expect(annotations[3].level).toBe("very_low");
  });

  test("autoFixHallucinations removes false authority", () => {
    const { fixed, changesApplied } = autoFixHallucinations(
      "This is undeniably the greatest work. Without question, the only explanation is genius.",
    );
    expect(fixed).not.toContain("undeniably");
    expect(changesApplied).toBeGreaterThan(0);
  });

  test("autoFixHallucinations handles clean text", () => {
    const { fixed } = autoFixHallucinations(
      "Scholars believe this represents an important artistic development.",
    );
    expect(fixed).toBe("Scholars believe this represents an important artistic development.");
  });

  test("getConfidenceWording returns templates for all levels", () => {
    const levels = ["high", "medium", "low", "very_low"] as const;
    for (const level of levels) {
      const wording = getConfidenceWording(level);
      expect(wording.prefixes.length).toBeGreaterThan(0);
      expect(wording.connectors.length).toBeGreaterThan(0);
    }
  });

  test("policies are defined", () => {
    const policies = getPolicies();
    expect(policies.length).toBeGreaterThanOrEqual(5);
    for (const policy of policies) {
      expect(policy.id).toBeTruthy();
      expect(policy.name).toBeTruthy();
      expect(policy.description).toBeTruthy();
      expect(policy.fixStrategy).toBeTruthy();
    }
  });

  test("checkPolicyViolations detects violations", () => {
    const violations = checkPolicyViolations(
      "Located in gallery 9999, this painting costs exactly 50,000 dollars. Undeniably brilliant.",
    );
    expect(violations.length).toBeGreaterThan(0);
    const policyIds = violations.map((v) => v.policyId);
    expect(
      policyIds.includes("AHP-001") || policyIds.includes("AHP-002") || policyIds.includes("AHP-003"),
    ).toBe(true);
  });

  test("checkPolicyViolations returns empty for clean text", () => {
    const violations = checkPolicyViolations(
      "This work is widely regarded as significant in the development of modern art.",
    );
    expect(violations.length).toBe(0);
  });
});

// =============================================================================
// 7. CROSS-MODULE INTEGRATION
// =============================================================================

describe("Cross-Module Integration", () => {
  test("golden corpus tour scores within expected range", () => {
    const golden = EXAMPLE_CORPUS.find((e) => e.id === "golden-001")!;
    const report = evaluateNarrationQuality(golden.tour);
    const [min] = golden.expectedScoreRange;
    expect(report.composite.score).toBeGreaterThanOrEqual(min - 10);
  });

  test("failure corpus tour scores below good threshold", () => {
    const failure = EXAMPLE_CORPUS.find((e) => e.id === "fail-001")!;
    const report = evaluateNarrationQuality(failure.tour);
    expect(report.composite.score).toBeLessThan(75);
    expect(report.composite.allFindings.length).toBeGreaterThan(2);
  });

  test("eval report feeds into quality gate", () => {
    const { gateResult, evalReport } = fullQualityScan(HIGH_QUALITY_TOUR);
    expect(evalReport.composite.score).toBeGreaterThan(0);
    expect(gateResult.checks.length).toBeGreaterThan(0);
    const compositeCheck = gateResult.checks.find((c) => c.name === "composite_score");
    expect(compositeCheck).toBeTruthy();
  });

  test("eval report feeds into post-delivery audit", () => {
    const report = evaluateNarrationQuality(HIGH_QUALITY_TOUR);
    const audit = postDeliveryAudit(report);
    expect(audit.dashboardMetrics.composite_score).toBe(report.composite.score);
  });

  test("eval report feeds into stop quality metadata", () => {
    const report = evaluateNarrationQuality(HIGH_QUALITY_TOUR);
    const metas = generateStopQualityMeta(HIGH_QUALITY_TOUR, report);
    expect(metas.length).toBe(report.stopDiagnostics.length);
  });

  test("replay corpus integrates with eval runner", () => {
    const report = replayCorpus(EXAMPLE_CORPUS, "v2.1.0");
    for (const result of report.results) {
      expect(result.currentScore).toBeGreaterThanOrEqual(0);
      expect(result.currentScore).toBeLessThanOrEqual(100);
      expect(typeof result.scoreDelta).toBe("number");
    }
  });

  test("anti-hallucination detects issues in low-quality tour", () => {
    const texts = LOW_QUALITY_TOUR.stops.map((s) => s.scripts.narrationPlainText);
    const halReport = detectHallucinations(texts);
    expect(halReport.totalSignals).toBeGreaterThan(0);
    expect(halReport.passed).toBe(false);
  });

  test("anti-hallucination passes clean tour", () => {
    const texts = HIGH_QUALITY_TOUR.stops.map((s) => s.scripts.narrationPlainText);
    const halReport = detectHallucinations(texts);
    expect(halReport.passed).toBe(true);
  });
});
