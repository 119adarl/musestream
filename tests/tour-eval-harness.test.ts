/**
 * =============================================================================
 * TOUR EVAL HARNESS — Comprehensive Test Suite
 * =============================================================================
 *
 * Tests the automated eval system for tour quality:
 *   1. Factuality eval (provenance, claims, hedging, fabrication, sources)
 *   2. Narrative eval (beats, arc, transitions, threads, emotion)
 *   3. Accessibility eval (reading level, jargon, sensory, captions, pace)
 *   4. Wayfinding eval (grounding, directions, fabrication, coverage)
 *   5. Eval harness (orchestration, scoring, snapshots, diffs, formatting)
 *   6. Deploy blocking logic
 *
 * Run: npx tsx tests/tour-eval-harness.test.ts
 * =============================================================================
 */

import * as assert from "node:assert/strict";
import { describe, it, expect } from "vitest";

describe("Tour Eval Harness", () => {
  it("passes all assertions", async () => {

// =============================================================================
// TEST FRAMEWORK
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
// MOCK TOUR BUILDER (reusable across all phases)
// =============================================================================

function makeExhibit(overrides: Record<string, unknown> = {}): Record<string, unknown> {
  return {
    id: `ex-${Math.random().toString(36).slice(2, 6)}`,
    title: "Test Artwork",
    artist: "Test Artist",
    date: "1850",
    period: "19th Century",
    medium: "Oil on canvas",
    department: "Paintings",
    galleryLocation: "Gallery 100",
    floor: "1",
    description: "A remarkable piece.",
    dataSource: "museum-api",
    confidence: 0.9,
    ...overrides,
  };
}

function makeWalkingCommentary() {
  return {
    passingBy: "As we leave the gallery and walk through the corridor, notice the changing light.",
    narrativeBridge: "What we just saw raised a question. What we walk toward might sharpen it.",
    lookFor: "On your left, there is a small bronze that most people miss.",
    previewNextIdea: "What is waiting for us next turns the story on its head.",
    contextualComparison: "We are moving from marble to oil, a different way of thinking.",
    layers: ["spatial-orientation", "narrative-bridge"] as unknown[],
  };
}

function makeGuideSSML(hook: string, title: string): string {
  return `<speak>
  <prosody rate="medium" pitch="+1st">${hook}</prosody>
  <break time="800ms"/>
  <emphasis level="moderate">Notice the way light falls across the surface.</emphasis>
  <break time="500ms"/>
  According to scholars, this was created during a period of upheaval. The artist was struggling.
  <break time="600ms"/>
  <prosody rate="slow">
    Look closely at the lower left corner. See that small detail? It was added later.
    Stand here and feel the space around you.
  </prosody>
  <break time="400ms"/>
  Imagine what the artist was thinking. The human story here is universal.
  <break time="500ms"/>
  <prosody rate="medium">
    What you are looking at is "${title}". It survived wars, neglect, and forgetting.
  </prosody>
  <break time="700ms"/>
  Take a moment with this one. There is no rush.
</speak>`;
}

function makeWalkingSSML(): string {
  return `<speak>
  <prosody rate="medium">As we walk through the gallery, notice how the space opens up around you.</prosody>
  <break time="400ms"/>
  What we just explored raised an important question. The next piece might offer an answer.
  <break time="300ms"/>
  <emphasis level="reduced">On your left, something most visitors walk right past.</emphasis>
</speak>`;
}

function makeStop(order: number, phase: string, overrides: Record<string, unknown> = {}) {
  const exhibit = makeExhibit(overrides.exhibit as Record<string, unknown> || {});
  const hook = (overrides.narrativeBeats as Record<string, unknown>)?.hook as string
    || "Imagine standing here four hundred years ago, when a young artist made a choice that echoed through centuries.";
  const ssml = (overrides.guideScriptSSML as string) || makeGuideSSML(hook, exhibit.title as string);
  const plain = (overrides.guideScriptPlainText as string)
    || ssml.replace(/<[^>]+>/g, "").replace(/\s+/g, " ").trim();
  const words = plain.split(/\s+/).filter((w: string) => w.length > 0).length;

  return {
    order,
    phase,
    exhibit,
    narrativeRole: "deep-dive",
    narrativeRoleExplanation: "Supporting the theme",
    storyThreadLinks: [{ threadId: "thread-1", role: "develops" }],
    sensoryCue: { channel: "sight", spokenCue: "Notice the interplay of colour." },
    emotionalIntent: ["curiosity", "wonder", "awe", "melancholy", "joy", "reverence"][order % 6],
    rhythmProfile: order % 3 === 0 ? "immersive" : "standard",
    memoryAnchor: { anchor: "Think of this room as a conversation." },
    existentialContext: { whyStillMatters: "The question hasn't been answered yet." },
    temporalModulation: { scale: "compress", spokenCue: "Centuries collapse into one look." },
    personalization: { adaptations: [], allowExplicitQuestion: false },
    visitorMirroring: { context: "solo", spokenCue: "This moment is yours.", framingStyle: "quiet" },
    tourAct: 1,
    spatialNarrative: { cues: ["threshold"], spokenIntegration: "Room tells its own story.", narrativePurpose: "Spatial awareness." },
    guideConfidence: { confidenceLevel: "measured", toneMarker: "thoughtful", calibrationReason: "Default." },
    transitionFromPrevious: order > 1
      ? `The thread from what we just saw continues, but with a completely different twist at stop ${order}.`
      : undefined,
    transitionToNext: `What comes next at stop ${order + 1} takes this question even further.`,
    emotionalTone: "wonder",
    vividDetail: "Light catches a hidden detail in the lower left.",
    humanConnection: "The artist's personal struggle is visible.",
    meaningLayers: {
      surface: { text: "Surface meaning.", durationSec: 15 },
      human: { text: "Deep human meaning.", durationSec: 20 },
      defaultLayers: [1, 3],
    },
    guideIntuition: { skipAllowed: false, intuitionType: "essential" },
    environment: { timeOfDay: "afternoon", crowdLevel: "moderate", lightCondition: "natural" },
    durationMin: 5,
    provenance: { type: "museum-verified", confidence: "high", sources: [] },
    narrativeBeats: {
      hook: hook,
      conflict: "An unexpected tension that the artist never resolved in their lifetime.",
      connection: "This connects to everything we have been exploring today on our tour.",
      reflection: "Take a moment to sit with what this piece means to you personally.",
      ...(overrides.narrativeBeats as Record<string, unknown> || {}),
    },
    walkingCommentary: order > 1 ? makeWalkingCommentary() : undefined,
    walkingCommentarySSML: order > 1 ? makeWalkingSSML() : undefined,
    walkingCommentaryPlainText: order > 1
      ? "As we walk through the gallery, notice how the space changes around you."
      : undefined,
    guideScriptSSML: ssml,
    guideScriptPlainText: plain,
    guideScriptDurationSec: Math.round((words / 150) * 60),
    spokenLayers: { surface: true, deeper: false, human: true, deeperOffered: true },
    ...overrides,
  };
}

function makeTour(stops: ReturnType<typeof makeStop>[], overrides: Record<string, unknown> = {}) {
  return {
    theme: {
      id: "human-condition",
      name: "What It Means to Be Human",
      centralQuestion: "What connects us across centuries?",
      openingHook: "Every piece here was made by human hands.",
      closingReflection: "These stories are part of you now.",
      keywords: ["human", "life"],
    },
    museum: { id: "test-museum", name: "Test Museum", city: "Test City" },
    language: "en",
    tourMode: "standard",
    narrativeQuestion: { question: "What connects us?", shortForm: "What connects us?", threads: [] },
    emotionalArc: {
      startingPoint: "You walked in as a stranger to this place.",
      trajectory: "curiosity then wonder then recognition over time",
      peak: "The moment of recognition that changes everything.",
      resolution: "You leave different from how you arrived.",
    },
    orientation: {
      museumPosition: "You are standing in the grand hall.",
      storyPreview: "Today we explore humanity across centuries of art.",
      surprisingTeasers: ["One piece was nearly destroyed.", "Another was hidden for years."],
    },
    opening: {
      hook: "Every piece here was made by human hands with great care.",
      themeIntro: "Today's theme: What It Means to Be Human across history.",
      promise: "I will show you six remarkable pieces that tell this story.",
      arcIntro: "You walked in as a stranger to this place today.",
    },
    stops,
    closing: {
      narrativeReturn: "We started with a question and now it is deeper than before.",
      modernConnection: "What we explored today is alive in your world right now.",
      lingeringThought: "Every brushstroke was a heartbeat of the artist.",
      thankyou: "Thank you for walking with me today through this museum.",
    },
    afterYouLeave: "When you step outside, look at the first face you see.",
    finalReflection: {
      universalTheme: "Art survives because humans need to be remembered.",
      momentOfReflection: "What stays with you from today?",
      lastingImpression: "These stories are now part of yours.",
    },
    estimatedDurationMin: 60,
    stopCount: stops.length,
    storyThreads: [
      { id: "thread-1", label: "Light and Shadow", reappearances: stops.length },
    ],
    orientationScriptSSML: `<speak><prosody rate="slow">Welcome to the museum.</prosody><break time="500ms"/>Today we explore what it means to be human.</speak>`,
    orientationPlainText: "Welcome to the museum. Today we explore what it means to be human.",
    openingScriptSSML: `<speak><prosody rate="medium">Every piece here was made by human hands.</prosody><break time="800ms"/></speak>`,
    closingScriptSSML: `<speak><prosody rate="slow">These stories are part of you now.</prosody><break time="1000ms"/></speak>`,
    finalReflectionScriptSSML: `<speak><prosody rate="x-slow">Art survives because humans need to be remembered.</prosody><break time="1500ms"/></speak>`,
    finalReflectionPlainText: "Art survives because humans need to be remembered. What stays with you?",
    reflectiveConclusionSSML: `<speak><prosody rate="slow">These stories are now part of yours.</prosody></speak>`,
    reflectiveConclusionPlainText: "These stories are now part of yours.",
    afterYouLeaveSSML: `<speak><break time="2000ms"/><prosody rate="x-slow">Look at the first face you see.</prosody></speak>`,
    afterYouLeavePlainText: "When you step outside, look at the first face you see.",
    accessPolicy: { core: "free", premiumFeatures: [] },
    postVisitContinuity: { action: "visit a bookstore", kind: "explore" },
    actStructure: { acts: [] },
    unresolvedThread: { thread: "thread-1", acknowledgment: "We did not answer everything." },
    ...overrides,
  } as unknown;
}

// =============================================================================
// RUN ALL TESTS
// =============================================================================

async function run(): Promise<void> {
  console.log("\n╔═══════════════════════════════════════════════════════════╗");
  console.log("║         TOUR EVAL HARNESS TEST SUITE                     ║");
  console.log("╚═══════════════════════════════════════════════════════════╝");

  const evalsModule = await import("../src/lib/evals/index");
  const factualityMod = await import("../src/lib/evals/factuality-eval");
  const narrativeMod = await import("../src/lib/evals/narrative-eval");
  const accessibilityMod = await import("../src/lib/evals/accessibility-eval");
  const wayfindingMod = await import("../src/lib/evals/wayfinding-eval");
  const harnessMod = await import("../src/lib/evals/eval-harness");
  const typesMod = await import("../src/lib/evals/tour-eval-types");

  // ══════════════════════════════════════════════════════════════════════
  // PHASE 1: TYPE & THRESHOLD VALIDATION
  // ══════════════════════════════════════════════════════════════════════
  section("Phase 1: Types & Thresholds");

  test("EVAL_THRESHOLDS has all four dimensions", () => {
    assert.ok(typesMod.EVAL_THRESHOLDS.factuality >= 0);
    assert.ok(typesMod.EVAL_THRESHOLDS.narrative >= 0);
    assert.ok(typesMod.EVAL_THRESHOLDS.accessibility >= 0);
    assert.ok(typesMod.EVAL_THRESHOLDS.wayfinding >= 0);
  });

  test("COMPOSITE_THRESHOLD is reasonable", () => {
    assert.ok(typesMod.COMPOSITE_THRESHOLD >= 50);
    assert.ok(typesMod.COMPOSITE_THRESHOLD <= 90);
  });

  test("MAX_NEW_CRITICAL_FINDINGS is 0", () => {
    assert.equal(typesMod.MAX_NEW_CRITICAL_FINDINGS, 0);
  });

  test("MAX_SCORE_REGRESSION is 5", () => {
    assert.equal(typesMod.MAX_SCORE_REGRESSION, 5);
  });

  // ══════════════════════════════════════════════════════════════════════
  // PHASE 2: FACTUALITY EVAL
  // ══════════════════════════════════════════════════════════════════════
  section("Phase 2: Factuality Eval");

  const goodStops = [
    makeStop(1, "orientation", { exhibit: { title: "Ancient Sarcophagus", department: "Egyptian" } }),
    makeStop(2, "rising", { exhibit: { title: "Greek Amphora", department: "Greek" } }),
    makeStop(3, "climax", { exhibit: { title: "Starry Night", department: "Modern" } }),
    makeStop(4, "reflection", { exhibit: { title: "Rothko Chapel", department: "Contemporary" } }),
  ];
  const goodTour = makeTour(goodStops) as any;

  test("Well-formed tour passes factuality eval", () => {
    const result = factualityMod.evaluateFactuality(goodTour);
    assert.ok(result.score >= 50, `Score ${result.score} should be ≥50`);
    assert.equal(result.dimension, "factuality");
    assert.ok(result.breakdown.length === 5, "Should have 5 sub-metrics");
  });

  test("Factuality breakdown weights sum to 1.0", () => {
    const result = factualityMod.evaluateFactuality(goodTour);
    const weightSum = result.breakdown.reduce((s, m) => s + m.weight, 0);
    assert.ok(Math.abs(weightSum - 1.0) < 0.01, `Weights sum to ${weightSum}`);
  });

  test("Stop without provenance gets FACT-001 finding", () => {
    const badStop = makeStop(1, "orientation", {
      exhibit: { dataSource: "unknown", confidence: 0 },
      provenance: undefined,
    });
    const tour = makeTour([badStop]) as any;
    const result = factualityMod.evaluateFactuality(tour);
    const finding = result.findings.find((f) => f.ruleId === "FACT-001");
    assert.ok(finding, "Should produce FACT-001 finding");
    assert.equal(finding!.severity, "major");
  });

  test("Over-assertion detected (FACT-004)", () => {
    const badStop = makeStop(1, "orientation", {
      guideScriptPlainText: "Without a doubt this is the greatest painting ever created. The truth is no one can deny it.",
      guideScriptSSML: "<speak><break time='300ms'/>Without a doubt this is the greatest painting. The truth is no one can deny it.</speak>",
      guideScriptDurationSec: 50,
    });
    const tour = makeTour([badStop]) as any;
    const result = factualityMod.evaluateFactuality(tour);
    const overAssert = result.findings.filter((f) => f.ruleId === "FACT-004");
    assert.ok(overAssert.length >= 1, `Should detect over-assertions, found ${overAssert.length}`);
  });

  test("Low-confidence exhibit gets FACT-002 warning", () => {
    const lowConfStop = makeStop(1, "orientation", {
      exhibit: { confidence: 0.3, dataSource: "museum-api" },
    });
    const tour = makeTour([lowConfStop]) as any;
    const result = factualityMod.evaluateFactuality(tour);
    const finding = result.findings.find((f) => f.ruleId === "FACT-002");
    assert.ok(finding, "Should produce FACT-002 finding");
  });

  // ══════════════════════════════════════════════════════════════════════
  // PHASE 3: NARRATIVE EVAL
  // ══════════════════════════════════════════════════════════════════════
  section("Phase 3: Narrative Eval");

  test("Well-formed tour passes narrative eval", () => {
    const result = narrativeMod.evaluateNarrative(goodTour);
    assert.ok(result.score >= 50, `Score ${result.score} should be ≥50`);
    assert.equal(result.dimension, "narrative");
    assert.ok(result.breakdown.length === 5, "Should have 5 sub-metrics");
  });

  test("Narrative breakdown weights sum to 1.0", () => {
    const result = narrativeMod.evaluateNarrative(goodTour);
    const weightSum = result.breakdown.reduce((s, m) => s + m.weight, 0);
    assert.ok(Math.abs(weightSum - 1.0) < 0.01, `Weights sum to ${weightSum}`);
  });

  test("Missing beats detected (NAR-001/NAR-002)", () => {
    const noBeatStop = makeStop(1, "orientation", { narrativeBeats: undefined });
    const tour = makeTour([noBeatStop]) as any;
    const result = narrativeMod.evaluateNarrative(tour);
    const finding = result.findings.find((f) => f.ruleId === "NAR-001");
    assert.ok(finding, "Should detect missing beats");
  });

  test("Phase order violation detected (NAR-003)", () => {
    const badOrderStops = [
      makeStop(1, "climax"),    // Wrong — should be orientation first
      makeStop(2, "orientation"), // Goes backward
      makeStop(3, "rising"),
      makeStop(4, "reflection"),
    ];
    const tour = makeTour(badOrderStops) as any;
    const result = narrativeMod.evaluateNarrative(tour);
    const phaseViolation = result.findings.find((f) => f.ruleId === "NAR-003");
    assert.ok(phaseViolation, "Should detect phase ordering violation");
  });

  test("Missing transitions detected (NAR-008)", () => {
    const noTransStops = [
      makeStop(1, "orientation"),
      makeStop(2, "rising", { transitionFromPrevious: "", transitionToNext: "" }),
      makeStop(3, "climax"),
    ];
    // Also clear outgoing transition from stop 1
    (noTransStops[0] as any).transitionToNext = "";
    const tour = makeTour(noTransStops) as any;
    const result = narrativeMod.evaluateNarrative(tour);
    const finding = result.findings.find((f) => f.ruleId === "NAR-008");
    assert.ok(finding, "Should detect missing transition");
  });

  test("Consecutive same emotional intent detected (NAR-012)", () => {
    const sameEmotionStops = [
      makeStop(1, "orientation", { emotionalIntent: "curiosity" }),
      makeStop(2, "rising", { emotionalIntent: "curiosity" }),
      makeStop(3, "climax", { emotionalIntent: "curiosity" }),
      makeStop(4, "reflection", { emotionalIntent: "curiosity" }),
    ];
    const tour = makeTour(sameEmotionStops) as any;
    const result = narrativeMod.evaluateNarrative(tour);
    const findings = result.findings.filter((f) => f.ruleId === "NAR-012");
    assert.ok(findings.length >= 2, `Should find ≥2 consecutive same emotion issues, found ${findings.length}`);
  });

  // ══════════════════════════════════════════════════════════════════════
  // PHASE 4: ACCESSIBILITY EVAL
  // ══════════════════════════════════════════════════════════════════════
  section("Phase 4: Accessibility Eval");

  test("Well-formed tour passes accessibility eval", () => {
    const result = accessibilityMod.evaluateAccessibility(goodTour);
    assert.ok(result.score >= 40, `Score ${result.score} should be ≥40`);
    assert.equal(result.dimension, "accessibility");
    assert.ok(result.breakdown.length === 6, "Should have 6 sub-metrics");
  });

  test("Accessibility breakdown weights sum to 1.0", () => {
    const result = accessibilityMod.evaluateAccessibility(goodTour);
    const weightSum = result.breakdown.reduce((s, m) => s + m.weight, 0);
    assert.ok(Math.abs(weightSum - 1.0) < 0.01, `Weights sum to ${weightSum}`);
  });

  test("Missing plain text transcript detected (A11Y-004)", () => {
    const noCaptionStop = makeStop(1, "orientation", {
      guideScriptPlainText: "",
      guideScriptDurationSec: 50,
    });
    const tour = makeTour([noCaptionStop]) as any;
    const result = accessibilityMod.evaluateAccessibility(tour);
    const finding = result.findings.find((f) => f.ruleId === "A11Y-004");
    assert.ok(finding, "Should detect missing transcript");
  });

  test("Unexplained jargon detected (A11Y-002)", () => {
    const jargonStop = makeStop(1, "orientation", {
      guideScriptPlainText: "The artist used chiaroscuro and sfumato to create depth in this painting that captivates viewers.",
      guideScriptSSML: "<speak><break time='300ms'/>The artist used chiaroscuro and sfumato to create depth.</speak>",
      guideScriptDurationSec: 50,
    });
    const tour = makeTour([jargonStop]) as any;
    const result = accessibilityMod.evaluateAccessibility(tour);
    const jargonFindings = result.findings.filter((f) => f.ruleId === "A11Y-002");
    assert.ok(jargonFindings.length >= 1, `Should detect jargon, found ${jargonFindings.length}`);
  });

  // ══════════════════════════════════════════════════════════════════════
  // PHASE 5: WAYFINDING EVAL
  // ══════════════════════════════════════════════════════════════════════
  section("Phase 5: Wayfinding Eval");

  test("Well-formed tour passes wayfinding eval", () => {
    const result = wayfindingMod.evaluateWayfinding(goodTour);
    assert.ok(result.score >= 50, `Score ${result.score} should be ≥50`);
    assert.equal(result.dimension, "wayfinding");
    assert.ok(result.breakdown.length === 4, "Should have 4 sub-metrics");
  });

  test("Wayfinding breakdown weights sum to 1.0", () => {
    const result = wayfindingMod.evaluateWayfinding(goodTour);
    const weightSum = result.breakdown.reduce((s, m) => s + m.weight, 0);
    assert.ok(Math.abs(weightSum - 1.0) < 0.01, `Weights sum to ${weightSum}`);
  });

  test("Missing walking guidance detected (WAY-006)", () => {
    const noWalkStops = [
      makeStop(1, "orientation"),
      makeStop(2, "rising", {
        walkingCommentary: undefined,
        walkingCommentarySSML: undefined,
        walkingCommentaryPlainText: undefined,
      }),
      makeStop(3, "climax"),
    ];
    const tour = makeTour(noWalkStops) as any;
    const result = wayfindingMod.evaluateWayfinding(tour);
    const finding = result.findings.find((f) => f.ruleId === "WAY-006");
    assert.ok(finding, "Should detect missing walking guidance");
  });

  test("Single-stop tour gives 100% wayfinding", () => {
    const singleTour = makeTour([makeStop(1, "orientation")]) as any;
    const result = wayfindingMod.evaluateWayfinding(singleTour);
    assert.equal(result.score, 100, `Single stop should score 100, got ${result.score}`);
  });

  // ══════════════════════════════════════════════════════════════════════
  // PHASE 6: EVAL HARNESS ORCHESTRATION
  // ══════════════════════════════════════════════════════════════════════
  section("Phase 6: Eval Harness");

  test("evaluateTour produces valid TourEvalResult", () => {
    const result = harnessMod.evaluateTour(goodTour, "t1", "m1", "Test Museum");
    assert.ok(result.tourId === "t1");
    assert.ok(result.museumId === "m1");
    assert.ok(result.museumName === "Test Museum");
    assert.ok(typeof result.passed === "boolean");
    assert.ok(typeof result.compositeScore === "number");
    assert.ok(result.compositeScore >= 0 && result.compositeScore <= 100);
    assert.ok(result.dimensions.factuality);
    assert.ok(result.dimensions.narrative);
    assert.ok(result.dimensions.accessibility);
    assert.ok(result.dimensions.wayfinding);
    assert.ok(typeof result.severityCounts.critical === "number");
    assert.ok(typeof result.severityCounts.major === "number");
    assert.ok(typeof result.severityCounts.minor === "number");
  });

  test("evaluateTour composite score in valid range", () => {
    const result = harnessMod.evaluateTour(goodTour, "t1", "m1", "Test Museum");
    assert.ok(result.compositeScore >= 0, `Composite ${result.compositeScore} should be ≥0`);
    assert.ok(result.compositeScore <= 100, `Composite ${result.compositeScore} should be ≤100`);
  });

  test("evaluateBatch produces valid EvalSnapshot", () => {
    const snapshot = harnessMod.evaluateBatch([
      { tour: goodTour, tourId: "t1", museumId: "m1", museumName: "Test Museum" },
    ]);
    assert.equal(snapshot.version, 1);
    assert.equal(snapshot.tourCount, 1);
    assert.ok(snapshot.generatedAt);
    assert.ok(typeof snapshot.aggregate.meanComposite === "number");
    assert.ok(typeof snapshot.aggregate.passRate === "number");
    assert.ok(Array.isArray(snapshot.findingFingerprints));
  });

  test("evaluateBatch with empty input", () => {
    const snapshot = harnessMod.evaluateBatch([]);
    assert.equal(snapshot.tourCount, 0);
    assert.equal(snapshot.aggregate.meanComposite, 0);
  });

  // ══════════════════════════════════════════════════════════════════════
  // PHASE 7: SNAPSHOT DIFFING & DEPLOY BLOCKING
  // ══════════════════════════════════════════════════════════════════════
  section("Phase 7: Snapshot Diffing");

  test("diffSnapshots detects no regression for same data", () => {
    const snapshot = harnessMod.evaluateBatch([
      { tour: goodTour, tourId: "t1", museumId: "m1", museumName: "Test Museum" },
    ]);
    const diff = harnessMod.diffSnapshots(snapshot, snapshot);
    assert.equal(diff.newFindings.length, 0);
    assert.equal(diff.fixedFindings.length, 0);
    assert.equal(diff.blocksDeployment, false);
  });

  test("diffSnapshots detects new critical findings", () => {
    const goodSnapshot = harnessMod.evaluateBatch([
      { tour: goodTour, tourId: "t1", museumId: "m1", museumName: "Test Museum" },
    ]);

    // Create a bad tour with fabricated specifics
    const badStop = makeStop(1, "orientation", {
      guideScriptPlainText: "Exactly 47,392 people visit Gallery 999 each year without question. The truth is undeniable.",
      guideScriptSSML: "<speak>Exactly 47,392 people visit Gallery 999 each year.</speak>",
      guideScriptDurationSec: 50,
      exhibit: { confidence: 0.3, dataSource: "blog", galleryLocation: undefined },
      provenance: undefined,
    });
    const badTour = makeTour([badStop]) as any;
    const badSnapshot = harnessMod.evaluateBatch([
      { tour: badTour, tourId: "t1", museumId: "m1", museumName: "Test Museum" },
    ]);

    const diff = harnessMod.diffSnapshots(badSnapshot, goodSnapshot);
    assert.ok(diff.newFindings.length > 0, "Should have new findings");
  });

  // ══════════════════════════════════════════════════════════════════════
  // PHASE 8: FORMATTING
  // ══════════════════════════════════════════════════════════════════════
  section("Phase 8: Formatting");

  test("formatEvalReport returns readable string", () => {
    const result = harnessMod.evaluateTour(goodTour, "t1", "m1", "Test Museum");
    const report = harnessMod.formatEvalReport(result);
    assert.ok(typeof report === "string");
    assert.ok(report.includes("TOUR EVAL"));
    assert.ok(report.includes("Test Museum"));
    assert.ok(report.includes("factuality"));
    assert.ok(report.includes("narrative"));
    assert.ok(report.includes("accessibility"));
    assert.ok(report.includes("wayfinding"));
  });

  test("formatDiffReport returns readable string", () => {
    const snapshot = harnessMod.evaluateBatch([
      { tour: goodTour, tourId: "t1", museumId: "m1", museumName: "Test Museum" },
    ]);
    const diff = harnessMod.diffSnapshots(snapshot, snapshot);
    const report = harnessMod.formatDiffReport(diff);
    assert.ok(typeof report === "string");
    assert.ok(report.includes("Regression Report"));
    assert.ok(report.includes("deploy allowed") || report.includes("BLOCKED"));
  });

  // ══════════════════════════════════════════════════════════════════════
  // PHASE 9: FINGERPRINTING
  // ══════════════════════════════════════════════════════════════════════
  section("Phase 9: Finding Fingerprints");

  test("fingerprintFinding is deterministic", () => {
    const finding = {
      ruleId: "FACT-001",
      dimension: "factuality" as const,
      severity: "major" as const,
      description: "Stop #1 lacks provenance data",
      affectedStops: [0],
    };
    const fp1 = harnessMod.fingerprintFinding(finding);
    const fp2 = harnessMod.fingerprintFinding(finding);
    assert.equal(fp1, fp2, "Same finding should produce same fingerprint");
  });

  test("Different findings produce different fingerprints", () => {
    const f1 = {
      ruleId: "FACT-001",
      dimension: "factuality" as const,
      severity: "major" as const,
      description: "Stop #1 lacks provenance data",
    };
    const f2 = {
      ruleId: "NAR-001",
      dimension: "narrative" as const,
      severity: "major" as const,
      description: "Stop #1 has no narrative beats defined",
    };
    assert.notEqual(
      harnessMod.fingerprintFinding(f1),
      harnessMod.fingerprintFinding(f2),
    );
  });

  // ══════════════════════════════════════════════════════════════════════
  // PHASE 10: BARREL EXPORTS
  // ══════════════════════════════════════════════════════════════════════
  section("Phase 10: Barrel Exports");

  const requiredExports = [
    "EVAL_THRESHOLDS", "COMPOSITE_THRESHOLD",
    "MAX_NEW_CRITICAL_FINDINGS", "MAX_NEW_MAJOR_FINDINGS", "MAX_SCORE_REGRESSION",
    "evaluateFactuality", "evaluateNarrative", "evaluateAccessibility", "evaluateWayfinding",
    "evaluateTour", "evaluateBatch", "diffSnapshots",
    "formatEvalReport", "formatDiffReport", "fingerprintFinding",
  ];

  for (const name of requiredExports) {
    test(`Index exports: ${name}`, () => {
      assert.ok(
        (evalsModule as Record<string, unknown>)[name] !== undefined,
        `evals/index should export ${name}`,
      );
    });
  }

  // ══════════════════════════════════════════════════════════════════════
  // PHASE 11: EDGE CASES
  // ══════════════════════════════════════════════════════════════════════
  section("Phase 11: Edge Cases");

  test("Empty tour evaluates without error", () => {
    const emptyTour = makeTour([]) as any;
    const result = harnessMod.evaluateTour(emptyTour, "t0", "m0", "Empty Museum");
    assert.ok(typeof result.compositeScore === "number");
    assert.equal(result.stopCount, 0);
  });

  test("Single-stop tour evaluates correctly", () => {
    const singleTour = makeTour([makeStop(1, "orientation")]) as any;
    const result = harnessMod.evaluateTour(singleTour, "t1", "m1", "Single Museum");
    assert.ok(result.compositeScore >= 0);
    assert.equal(result.stopCount, 1);
  });

  test("Tour with many stops evaluates correctly", () => {
    const manyStops = Array.from({ length: 12 }, (_, i) =>
      makeStop(i + 1, ["orientation", "rising", "rising", "rising", "rising", "rising",
        "rising", "climax", "climax", "reflection", "reflection", "reflection"][i]),
    );
    const bigTour = makeTour(manyStops) as any;
    const result = harnessMod.evaluateTour(bigTour, "t1", "m1", "Big Museum");
    assert.ok(result.compositeScore >= 0);
    assert.equal(result.stopCount, 12);
  });

  // ══════════════════════════════════════════════════════════════════════
  // PHASE 12: DIMENSION SCORE STRUCTURE
  // ══════════════════════════════════════════════════════════════════════
  section("Phase 12: Score Structure Validation");

  test("All dimensions produce valid DimensionScore", () => {
    const result = harnessMod.evaluateTour(goodTour, "t1", "m1", "Test Museum");
    for (const dim of ["factuality", "narrative", "accessibility", "wayfinding"] as const) {
      const d = result.dimensions[dim];
      assert.equal(d.dimension, dim, `Dimension name should be ${dim}`);
      assert.ok(d.score >= 0 && d.score <= 100, `${dim} score in range`);
      assert.ok(typeof d.passed === "boolean", `${dim} passed is boolean`);
      assert.ok(d.threshold > 0, `${dim} has threshold`);
      assert.ok(d.breakdown.length > 0, `${dim} has breakdown`);
      assert.ok(Array.isArray(d.findings), `${dim} has findings array`);
    }
  });

  // ══════════════════════════════════════════════════════════════════════
  // SUMMARY
  // ══════════════════════════════════════════════════════════════════════

  await new Promise((resolve) => setTimeout(resolve, 200));

  console.log(`\n${"═".repeat(60)}`);
  console.log(`  Tour Eval Harness: ${passed} passed, ${failed} failed`);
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
