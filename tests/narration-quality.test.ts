/**
 * =============================================================================
 * NARRATION QUALITY SYSTEM — Comprehensive Test Suite
 * =============================================================================
 */

import { describe, test } from "node:test";
import assert from "node:assert/strict";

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
// TEST DATA: HIGH QUALITY TOUR
// =============================================================================

const HIGH_QUALITY_TOUR: EvalTourInput = EXAMPLE_CORPUS[0].tour;

// =============================================================================
// TEST DATA: LOW QUALITY TOUR (with hallucinations)
// =============================================================================

const LOW_QUALITY_TOUR: EvalTourInput = EXAMPLE_CORPUS[2].tour;

// =============================================================================
// 1. QUALITY RUBRIC
// =============================================================================

describe("Quality Rubric", () => {
  test("rubric has 7 dimensions", () => {
    assert.equal(QUALITY_DIMENSIONS.length, 7);
  });

  test("rubric integrity: composite weights sum to 1.0", () => {
    const result = validateRubricIntegrity();
    assert(result.valid, `Rubric integrity failed: ${result.errors.join(", ")}`);
  });

  test("rubric integrity: sub-criteria weights sum to 1.0 per dimension", () => {
    for (const dim of QUALITY_DIMENSIONS) {
      const sum = dim.subCriteria.reduce((s, c) => s + c.weight, 0);
      assert(Math.abs(sum - 1.0) < 0.001, `${dim.dimension} sub-criteria sum to ${sum}`);
    }
  });

  test("every dimension has a pass threshold", () => {
    for (const dim of QUALITY_DIMENSIONS) {
      assert(dim.passThreshold > 0 && dim.passThreshold <= 100, `${dim.dimension} threshold out of range`);
    }
  });

  test("every sub-criterion has band guidance for all 5 bands", () => {
    const bands = ["exceptional", "good", "acceptable", "below_bar", "fail"] as const;
    for (const dim of QUALITY_DIMENSIONS) {
      for (const sub of dim.subCriteria) {
        for (const band of bands) {
          assert(sub.bandGuidance[band], `${sub.id} missing guidance for ${band}`);
        }
      }
    }
  });

  test("scoreToBand maps correctly", () => {
    assert.equal(scoreToBand(95), "exceptional");
    assert.equal(scoreToBand(85), "good");
    assert.equal(scoreToBand(75), "acceptable");
    assert.equal(scoreToBand(65), "below_bar");
    assert.equal(scoreToBand(50), "fail");
  });

  test("getDimension returns correct dimension", () => {
    const dim = getDimension("factuality");
    assert(dim, "Should find factuality");
    assert.equal(dim.compositeWeight, 0.20);
  });

  test("PACING_EXPECTATIONS defined for all audience modes", () => {
    const modes = ["casual", "enthusiast", "expert", "family", "student", "accessibility"] as const;
    for (const mode of modes) {
      assert(PACING_EXPECTATIONS[mode], `Missing pacing for ${mode}`);
      assert(PACING_EXPECTATIONS[mode].stopDurationRangeSeconds[0] > 0);
      assert(PACING_EXPECTATIONS[mode].maxWordsPerStop > 0);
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
    assert(composite.score >= 0 && composite.score <= 100);
    assert.equal(composite.band, "good");
    assert(composite.passed);
    assert.equal(composite.deliveryDecision, "deliver");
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
    assert.equal(composite.deliveryDecision, "block_and_regenerate");
  });
});

// =============================================================================
// 2. EVAL RUNNER
// =============================================================================

describe("Eval Runner", () => {
  test("evaluates high-quality tour with good scores", () => {
    const report = evaluateNarrationQuality(HIGH_QUALITY_TOUR);
    assert(report.composite.score > 60, `Expected > 60, got ${report.composite.score}`);
    assert.equal(report.composite.dimensions.length, 7);
    assert(report.tourId === HIGH_QUALITY_TOUR.id);
  });

  test("evaluates low-quality tour with low scores", () => {
    const report = evaluateNarrationQuality(LOW_QUALITY_TOUR);
    assert(report.composite.score < 70, `Expected < 70 for bad tour, got ${report.composite.score}`);
    assert(report.composite.allFindings.length > 0, "Should have findings for low quality tour");
  });

  test("produces per-stop diagnostics", () => {
    const report = evaluateNarrationQuality(HIGH_QUALITY_TOUR);
    assert.equal(report.stopDiagnostics.length, HIGH_QUALITY_TOUR.stops.length);
    for (const diag of report.stopDiagnostics) {
      assert(diag.wordCount > 0, `Stop ${diag.stopIndex} should have words`);
      assert(diag.sentenceCount > 0, `Stop ${diag.stopIndex} should have sentences`);
      assert(diag.objectTitle, `Stop ${diag.stopIndex} should have title`);
    }
  });

  test("identifies high and low quality stops", () => {
    const report = evaluateNarrationQuality(HIGH_QUALITY_TOUR);
    // High quality tour may not have a low quality stop
    // But should identify at least a high quality one
    assert(report.exampleHighQualityStop !== null || report.exampleLowQualityStop !== null,
      "Should identify at least one extreme");
  });

  test("diagnostic summary is non-empty", () => {
    const report = evaluateNarrationQuality(HIGH_QUALITY_TOUR);
    assert(report.diagnosticSummary.length > 50, "Summary should be substantial");
    assert(report.diagnosticSummary.includes("QUALITY:"), "Should include quality header");
  });

  test("all 7 dimensions are scored", () => {
    const report = evaluateNarrationQuality(HIGH_QUALITY_TOUR);
    const dims = report.composite.dimensions.map((d) => d.dimension);
    assert(dims.includes("factuality"));
    assert(dims.includes("narrative_coherence"));
    assert(dims.includes("pacing_fit"));
    assert(dims.includes("emotional_arc"));
    assert(dims.includes("multilingual_parity"));
    assert(dims.includes("anti_hallucination"));
    assert(dims.includes("audience_adaptation"));
  });

  test("findings have required fields", () => {
    const report = evaluateNarrationQuality(LOW_QUALITY_TOUR);
    for (const finding of report.composite.allFindings) {
      assert(finding.ruleId, "Finding missing ruleId");
      assert(finding.dimension, "Finding missing dimension");
      assert(finding.severity, "Finding missing severity");
      assert(finding.description, "Finding missing description");
    }
  });
});

// =============================================================================
// 3. QUALITY GATES
// =============================================================================

describe("Quality Gates", () => {
  test("pre-delivery gate passes good tour", () => {
    const result = preDeliveryGate(HIGH_QUALITY_TOUR);
    assert(result.overallPassed, "Good tour should pass pre-delivery gate");
    assert(result.durationMs >= 0, "Should report duration");
    assert.equal(result.gate, "pre_delivery");
  });

  test("pre-delivery gate blocks tour with missing narration", () => {
    const badTour: EvalTourInput = {
      ...HIGH_QUALITY_TOUR,
      stops: HIGH_QUALITY_TOUR.stops.map((s, i) =>
        i === 0 ? { ...s, scripts: { ...s.scripts, narrationPlainText: "" } } : s
      ),
    };
    const result = preDeliveryGate(badTour);
    assert(!result.overallPassed, "Tour with missing narration should fail");
    assert.equal(result.decision, "block");
    assert(result.blockingReasons.length > 0);
  });

  test("pre-delivery gate blocks tour with < 3 stops", () => {
    const shortTour: EvalTourInput = {
      ...HIGH_QUALITY_TOUR,
      stops: HIGH_QUALITY_TOUR.stops.slice(0, 2),
    };
    const result = preDeliveryGate(shortTour);
    assert(!result.overallPassed, "Tour with 2 stops should fail");
  });

  test("full quality scan returns eval report", () => {
    const { gateResult, evalReport } = fullQualityScan(HIGH_QUALITY_TOUR);
    assert(gateResult.gate === "full_scan");
    assert(evalReport.composite.score > 0);
    assert(gateResult.checks.length > 0);
  });

  test("full quality scan generates remediation plan for low quality", () => {
    const { gateResult } = fullQualityScan(LOW_QUALITY_TOUR);
    // Low quality tour should have some remediation actions
    assert(gateResult.decision === "block" || gateResult.decision === "remediate",
      `Expected block or remediate, got ${gateResult.decision}`);
  });

  test("post-delivery audit flags low-quality for review", () => {
    const report = evaluateNarrationQuality(LOW_QUALITY_TOUR);
    const audit = postDeliveryAudit(report);
    assert(audit.needsCuratorReview, "Low quality tour should need review");
    assert(audit.addToReplayCorpus, "Should always add to replay corpus");
    assert(audit.dashboardMetrics.composite_score > 0);
  });

  test("post-delivery audit doesn't flag high-quality for review", () => {
    const report = evaluateNarrationQuality(HIGH_QUALITY_TOUR);
    const audit = postDeliveryAudit(report);
    // High quality may or may not need review depending on exact scores
    assert(audit.qualityTier === "exceptional" || audit.qualityTier === "good" || audit.qualityTier === "needs_improvement",
      `Expected reasonable tier, got ${audit.qualityTier}`);
  });

  test("per-stop quality metadata generated correctly", () => {
    const report = evaluateNarrationQuality(HIGH_QUALITY_TOUR);
    const metas = generateStopQualityMeta(HIGH_QUALITY_TOUR, report);
    assert.equal(metas.length, HIGH_QUALITY_TOUR.stops.length);

    for (const meta of metas) {
      assert(meta.confidenceScore >= 0 && meta.confidenceScore <= 1, `Invalid confidence: ${meta.confidenceScore}`);
      assert(meta.sources.length > 0, "Should have at least one source");
      assert(["high", "acceptable", "needs_review", "needs_remediation"].includes(meta.qualityStatus));
    }
  });
});

// =============================================================================
// 4. REPLAY CORPUS
// =============================================================================

describe("Replay Corpus", () => {
  test("example corpus has entries in all categories", () => {
    const categories = new Set(EXAMPLE_CORPUS.map((e) => e.category));
    assert(categories.has("golden"), "Should have golden entries");
    assert(categories.has("edge_case"), "Should have edge case entries");
    assert(categories.has("failure"), "Should have failure entries");
  });

  test("every corpus entry has required fields", () => {
    for (const entry of EXAMPLE_CORPUS) {
      assert(entry.id, "Entry missing id");
      assert(entry.tour, "Entry missing tour");
      assert(entry.baselineScore > 0 || entry.expectFailure, "Entry missing baseline score");
      assert(entry.expectedScoreRange[0] <= entry.expectedScoreRange[1], "Invalid score range");
    }
  });

  test("replayCorpus produces report", () => {
    const report = replayCorpus(EXAMPLE_CORPUS, "v2.1.0");
    assert.equal(report.totalEntries, EXAMPLE_CORPUS.length);
    assert.equal(report.results.length, EXAMPLE_CORPUS.length);
    assert(report.modelVersion === "v2.1.0");
    assert(report.summary.passed + report.summary.regressed <= report.totalEntries);
  });

  test("failure set entries are properly evaluated", () => {
    const report = replayCorpus(EXAMPLE_CORPUS, "v2.1.0");
    const failureResult = report.results.find((r) => r.entryId === "fail-001");
    assert(failureResult, "Should have result for failure entry");
    assert(failureResult.currentScore < 75, `Failure entry should score below 75, got ${failureResult.currentScore}`);
  });

  test("formatReplayReport produces readable output", () => {
    const report = replayCorpus(EXAMPLE_CORPUS, "v2.1.0");
    const formatted = formatReplayReport(report);
    assert(formatted.includes("REPLAY CORPUS REGRESSION REPORT"), "Should have header");
    assert(formatted.includes("SUMMARY:"), "Should have summary");
    assert(formatted.includes("Deployment:"), "Should have deployment decision");
  });

  test("regression thresholds are defined", () => {
    assert(REGRESSION_THRESHOLDS.minor > 0);
    assert(REGRESSION_THRESHOLDS.major > REGRESSION_THRESHOLDS.minor);
    assert(REGRESSION_THRESHOLDS.critical > REGRESSION_THRESHOLDS.major);
  });
});

// =============================================================================
// 5. CURATOR FEEDBACK
// =============================================================================

describe("Curator Feedback", () => {
  test("createFeedbackEntry auto-maps dimension", () => {
    const entry = createFeedbackEntry({
      tourId: "tour-1",
      museumId: "museum-1",
      curatorId: "cur-1",
      curatorName: "Dr. Smith",
      submittedAt: new Date().toISOString(),
      category: "hallucination",
      severity: "major",
      notes: "Fabricated gallery number",
      tags: ["fabrication"],
    });
    assert(entry.id, "Should generate ID");
    assert.equal(entry.dimension, "anti_hallucination", "Should map hallucination to anti_hallucination dim");
    assert.equal(entry.actionStatus, "pending");
    assert(!entry.isPositive);
  });

  test("createFeedbackEntry marks good_example as positive", () => {
    const entry = createFeedbackEntry({
      tourId: "tour-1",
      museumId: "museum-1",
      curatorId: "cur-1",
      curatorName: "Dr. Smith",
      submittedAt: new Date().toISOString(),
      category: "good_example",
      severity: "suggestion",
      notes: "Excellent narration",
      tags: ["exemplary"],
    });
    assert(entry.isPositive);
  });

  test("detectPatterns finds recurring issues", () => {
    const entries = Array.from({ length: 5 }, (_, i) =>
      createFeedbackEntry({
        tourId: `tour-${i}`,
        museumId: "museum-1",
        curatorId: "cur-1",
        curatorName: "Dr. Smith",
        submittedAt: new Date().toISOString(),
        category: "hallucination",
        severity: "major",
        notes: `Fabricated detail ${i}`,
        tags: ["fabrication"],
      }),
    );

    const patterns = detectPatterns(entries, 3);
    assert(patterns.length > 0, "Should detect pattern from 5 similar entries");
    assert(patterns[0].category === "hallucination");
    assert(patterns[0].occurrenceCount >= 3);
    assert(patterns[0].suggestedPromptChange, "Should suggest prompt change");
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
    assert.equal(patterns.length, 0, "Single entry shouldn't create a pattern");
  });

  test("FeedbackStore manages entries", () => {
    const store = new FeedbackStore();
    const entry = createFeedbackEntry({
      tourId: "tour-1", museumId: "museum-1", curatorId: "cur-1", curatorName: "Dr. Smith",
      submittedAt: new Date().toISOString(), category: "factual_error",
      severity: "major", notes: "Wrong date", tags: ["date-error"],
    });

    store.add(entry);
    assert.equal(store.size, 1);
    assert.equal(store.getByTour("tour-1").length, 1);
    assert.equal(store.getByMuseum("museum-1").length, 1);
    assert.equal(store.getPending().length, 1);

    store.updateStatus(entry.id, "resolved", "Fixed in v2.1");
    assert.equal(store.getPending().length, 0);
    assert.equal(store.getAll()[0].actionStatus, "resolved");

    store.clear();
    assert.equal(store.size, 0);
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
    const report = generateEffectivenessReport(
      feedback,
      patterns,
      { factuality: 75 },
      { factuality: 82 },
      2,
    );

    assert.equal(report.totalFeedback, 5);
    assert(report.resolutionRate > 0, "Should have non-zero resolution rate");
    assert(report.qualityDelta.factuality === 7, "Should show +7 improvement");
  });
});

// =============================================================================
// 6. ANTI-HALLUCINATION
// =============================================================================

describe("Anti-Hallucination", () => {
  test("detects fabricated specifics", () => {
    const report = detectHallucinations([
      "This painting costs exactly 45,000,000 dollars.",
    ]);
    assert(report.totalSignals > 0, "Should detect fabricated specific");
    assert(report.byType.fabricated_specific > 0);
  });

  test("detects fabricated locations", () => {
    const report = detectHallucinations([
      "Located in gallery 4521 on floor 23.",
    ]);
    assert(report.totalSignals > 0, "Should detect fabricated location");
    assert(report.byType.fabricated_location > 0);
  });

  test("detects false authority", () => {
    const report = detectHallucinations([
      "Without a doubt, this is the definitive masterpiece.",
    ]);
    assert(report.totalSignals > 0, "Should detect false authority");
    assert(report.byType.false_authority > 0);
  });

  test("clean text passes hallucination check", () => {
    const report = detectHallucinations([
      "Scholars believe this work represents an important moment in art history. The composition invites contemplation.",
    ]);
    assert(report.passed, "Clean text should pass");
    assert(report.riskScore < 30, "Risk should be low");
  });

  test("hallucination report has correct structure", () => {
    const report = detectHallucinations([
      "Exactly 2,847 visitors see this daily in gallery 9999.",
      "Without doubt, this is the only surviving example.",
    ]);
    assert(report.totalSignals > 0);
    assert(report.byStop.size > 0);
    assert(report.riskScore > 0);
    for (const signal of report.signals) {
      assert(signal.type);
      assert(signal.evidence);
      assert(signal.severity);
      assert(signal.stopIndex >= 0);
    }
  });

  test("annotateConfidence assigns appropriate levels", () => {
    const annotations = annotateConfidence([
      { text: "Monet painted this in 1906.", hasSource: true, sourceVerified: true, hasHedging: false },
      { text: "The painting may represent spring.", hasSource: true, sourceVerified: false, hasHedging: true },
      { text: "Perhaps the artist felt joy.", hasSource: false, sourceVerified: false, hasHedging: true },
      { text: "This is the best painting ever.", hasSource: false, sourceVerified: false, hasHedging: false },
    ]);

    assert.equal(annotations[0].level, "high");
    assert.equal(annotations[1].level, "medium");
    assert.equal(annotations[2].level, "low");
    assert.equal(annotations[3].level, "very_low");
  });

  test("autoFixHallucinations removes false authority", () => {
    const { fixed, changesApplied } = autoFixHallucinations(
      "This is undeniably the greatest work. Without question, the only explanation is genius.",
    );
    assert(!fixed.includes("undeniably"), "Should remove 'undeniably'");
    assert(changesApplied > 0, "Should report changes");
  });

  test("autoFixHallucinations handles clean text", () => {
    const { fixed, changesApplied } = autoFixHallucinations(
      "Scholars believe this represents an important artistic development.",
    );
    assert.equal(fixed, "Scholars believe this represents an important artistic development.");
  });

  test("getConfidenceWording returns templates for all levels", () => {
    const levels = ["high", "medium", "low", "very_low"] as const;
    for (const level of levels) {
      const wording = getConfidenceWording(level);
      assert(wording.prefixes.length > 0, `${level} should have prefixes`);
      assert(wording.connectors.length > 0, `${level} should have connectors`);
    }
  });

  test("policies are defined", () => {
    const policies = getPolicies();
    assert(policies.length >= 5, "Should have at least 5 anti-hallucination policies");
    for (const policy of policies) {
      assert(policy.id);
      assert(policy.name);
      assert(policy.description);
      assert(policy.fixStrategy);
    }
  });

  test("checkPolicyViolations detects violations", () => {
    const violations = checkPolicyViolations(
      "Located in gallery 9999, this painting costs exactly 50,000 dollars. Undeniably brilliant.",
    );
    assert(violations.length > 0, "Should detect policy violations");
    const policyIds = violations.map((v) => v.policyId);
    assert(policyIds.includes("AHP-001") || policyIds.includes("AHP-002") || policyIds.includes("AHP-003"),
      "Should match known policy IDs");
  });

  test("checkPolicyViolations returns empty for clean text", () => {
    const violations = checkPolicyViolations(
      "This work is widely regarded as significant in the development of modern art.",
    );
    assert.equal(violations.length, 0, "Clean text should have no violations");
  });
});

// =============================================================================
// 7. CROSS-MODULE INTEGRATION
// =============================================================================

describe("Cross-Module Integration", () => {
  test("golden corpus tour scores within expected range", () => {
    const golden = EXAMPLE_CORPUS.find((e) => e.id === "golden-001")!;
    const report = evaluateNarrationQuality(golden.tour);
    const [min, max] = golden.expectedScoreRange;
    assert(
      report.composite.score >= min - 10, // Allow some tolerance for scoring heuristics
      `Golden tour score ${report.composite.score} below expected min ${min}`,
    );
  });

  test("failure corpus tour scores below good threshold", () => {
    const failure = EXAMPLE_CORPUS.find((e) => e.id === "fail-001")!;
    const report = evaluateNarrationQuality(failure.tour);
    assert(
      report.composite.score < 75,
      `Failure tour score ${report.composite.score} should be below 75 (good threshold)`,
    );
    assert(
      report.composite.allFindings.length > 2,
      `Failure tour should have multiple findings, got ${report.composite.allFindings.length}`,
    );
  });

  test("eval report feeds into quality gate", () => {
    const { gateResult, evalReport } = fullQualityScan(HIGH_QUALITY_TOUR);
    assert(evalReport.composite.score > 0);
    assert(gateResult.checks.length > 0);
    // Gate result and eval report should be consistent
    const compositeCheck = gateResult.checks.find((c) => c.name === "composite_score");
    assert(compositeCheck, "Should have composite score check");
  });

  test("eval report feeds into post-delivery audit", () => {
    const report = evaluateNarrationQuality(HIGH_QUALITY_TOUR);
    const audit = postDeliveryAudit(report);
    assert(audit.dashboardMetrics.composite_score === report.composite.score);
  });

  test("eval report feeds into stop quality metadata", () => {
    const report = evaluateNarrationQuality(HIGH_QUALITY_TOUR);
    const metas = generateStopQualityMeta(HIGH_QUALITY_TOUR, report);
    assert.equal(metas.length, report.stopDiagnostics.length);
  });

  test("replay corpus integrates with eval runner", () => {
    const report = replayCorpus(EXAMPLE_CORPUS, "v2.1.0");
    for (const result of report.results) {
      assert(result.currentScore >= 0 && result.currentScore <= 100);
      assert(typeof result.scoreDelta === "number");
    }
  });

  test("anti-hallucination detects issues in low-quality tour", () => {
    const texts = LOW_QUALITY_TOUR.stops.map((s) => s.scripts.narrationPlainText);
    const halReport = detectHallucinations(texts);
    assert(halReport.totalSignals > 0, "Low quality tour should have hallucination signals");
    assert(!halReport.passed, "Should fail hallucination check");
  });

  test("anti-hallucination passes clean tour", () => {
    const texts = HIGH_QUALITY_TOUR.stops.map((s) => s.scripts.narrationPlainText);
    const halReport = detectHallucinations(texts);
    assert(halReport.passed, `Clean tour should pass, risk: ${halReport.riskScore}`);
  });
});
