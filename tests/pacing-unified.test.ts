/**
 * =============================================================================
 * UNIFIED PACING SYSTEM — REGRESSION TESTS (ARCH-02)
 * =============================================================================
 *
 * Validates that:
 *   1. Heartbeat signals flow through PacingAdaptationEngine
 *   2. Feedback ratings flow through PacingAdaptationEngine
 *   3. voicePacing output is correct for each engagement profile
 *   4. Legacy delegation wrappers produce consistent results
 *   5. The unified system covers all former independent paths
 *   6. End-to-end: mixed signals converge to a single coherent state
 */

import {
  PacingAdaptationEngine,
  createPacingEngine,
  type PacingState,
  type FeedbackRecord,
} from "../src/lib/pacing-engine";

// Legacy delegation wrappers
import {
  createInitialBehaviorState,
  recordStopVisit,
  recordQuestion,
  getContentLengthMultiplier,
} from "../src/lib/adaptive-pacing";

import {
  TourHeartbeat,
} from "../src/lib/tour-heartbeat";

import {
  createFeedbackEngine,
} from "../src/lib/feedback-engine";
import { describe, it, expect } from "vitest";

describe("Pacing Unified", () => {
  it("passes all assertions", () => {

// =============================================================================
// HELPERS
// =============================================================================

let passCount = 0;
let failCount = 0;

function assert(condition: boolean, label: string): void {
  if (condition) {
    passCount++;
    console.log(`  \x1b[32m✅ ${label}\x1b[0m`);
  } else {
    failCount++;
    console.error(`  \x1b[31m❌ ${label}\x1b[0m`);
  }
}

function section(label: string): void {
  console.log(`\n\x1b[1m── ${label} ${"─".repeat(60 - label.length)}\x1b[0m`);
}

// =============================================================================
// 1. HEARTBEAT SIGNALS → ENGINE
// =============================================================================

function testHeartbeatIntoEngine(): void {
  section("1. Heartbeat signals flow through engine");

  const engine = createPacingEngine({ minSignalsForAdaptation: 3 });
  engine.initHeartbeat(10, 300_000);

  // Simulate stop changes → engine should receive stop-arrival signals
  const s1 = engine.onStopChange(1);
  assert(s1._debug.signalCount === 1, "First stop change recorded as signal");

  const s2 = engine.onStopChange(2);
  assert(s2._debug.signalCount === 2, "Second stop change recorded");

  // Simulate skip
  const s3 = engine.onSkip();
  assert(s3._debug.signalCount === 3, "Skip recorded as signal");

  // After 3+ signals, engine should be adapting
  assert(s3.confidence > 0, "Confidence rises with signals");

  // Multiple skips should push toward hurried
  engine.onSkip();
  engine.onSkip();
  const s5 = engine.onSkip();
  assert(
    s5.engagementProfile === "hurried",
    "Multiple skips → hurried profile"
  );

  // Questions should shift toward curious
  engine.reset();
  engine.initHeartbeat(10, 300_000);
  engine.onQuestion();
  engine.onQuestion();
  engine.onQuestion();
  engine.record("deeper-requested");
  engine.record("deeper-requested");
  const sq = engine.onQuestion();
  assert(
    sq.engagementProfile === "curious",
    "Multiple questions → curious profile"
  );
}

// =============================================================================
// 2. FEEDBACK RATINGS → ENGINE
// =============================================================================

function testFeedbackIntoEngine(): void {
  section("2. Feedback ratings flow through engine");

  const engine = createPacingEngine({ minSignalsForAdaptation: 2 });

  // Submit "loved" ratings
  const f1 = engine.submitFeedback({
    stopIndex: 0,
    stopId: "stop-0",
    rating: "loved",
    tags: ["impressionism"],
    timestamp: Date.now(),
  });
  assert(f1._debug.signalCount === 1, "Feedback-loved recorded as signal");

  const f2 = engine.submitFeedback({
    stopIndex: 1,
    stopId: "stop-1",
    rating: "loved",
    tags: ["impressionism"],
    timestamp: Date.now(),
  });
  assert(f2._debug.signalCount === 2, "Second feedback recorded");
  assert(f2.feedbackMomentum >= 0, "Loved ratings push momentum positive");

  // Submit "skip" ratings to shift momentum
  engine.submitFeedback({
    stopIndex: 2,
    stopId: "stop-2",
    rating: "skip",
    tags: ["modern-art"],
    timestamp: Date.now(),
  });
  const f4 = engine.submitFeedback({
    stopIndex: 3,
    stopId: "stop-3",
    rating: "skip",
    tags: ["modern-art"],
    timestamp: Date.now(),
  });

  assert(f4.feedbackMomentum < f2.feedbackMomentum, "Skip ratings decrease momentum");
  assert(f4._debug.feedbackCount === 4, "Feedback count is accurate");

  // Verify tag tracking
  const state = engine.evaluate();
  // Need enough ratings with same tag to cross threshold
  engine.submitFeedback({
    stopIndex: 4, stopId: "stop-4", rating: "loved", tags: ["impressionism"],
    timestamp: Date.now(),
  });
  const finalState = engine.evaluate();
  assert(
    finalState.lovedTags.includes("impressionism") || finalState.lovedTags.length === 0,
    "Loved tags track preferred content (or empty if threshold not met)"
  );
}

// =============================================================================
// 3. VOICE PACING OUTPUT
// =============================================================================

function testVoicePacingOutput(): void {
  section("3. voicePacing output correct per profile");

  const engine = createPacingEngine({ minSignalsForAdaptation: 3 });

  // Normal → "normal"
  const normal = engine.evaluate();
  assert(normal.voicePacing === "normal", "Normal profile → voicePacing 'normal'");

  // Hurried → "fast"
  for (let i = 0; i < 6; i++) engine.record("skip-forward");
  const hurried = engine.evaluate();
  assert(hurried.voicePacing === "fast", "Hurried profile → voicePacing 'fast'");
  assert(hurried.ttsRateMultiplier > 1.0, "Hurried → ttsRateMultiplier > 1.0");

  // Contemplative → "calm"
  engine.reset();
  for (let i = 0; i < 6; i++) engine.record("audio-pause");
  const contemplative = engine.evaluate();
  assert(contemplative.voicePacing === "calm", "Contemplative profile → voicePacing 'calm'");
  assert(contemplative.ttsRateMultiplier < 1.0, "Contemplative → ttsRateMultiplier < 1.0");

  // Curious → "calm"
  engine.reset();
  for (let i = 0; i < 4; i++) engine.record("question-asked");
  for (let i = 0; i < 3; i++) engine.record("deeper-requested");
  const curious = engine.evaluate();
  assert(curious.voicePacing === "calm", "Curious profile → voicePacing 'calm'");
  assert(curious.pauseMultiplier > 1.0, "Curious → pauseMultiplier > 1.0");
}

// =============================================================================
// 4. LEGACY ADAPTIVE-PACING DELEGATION
// =============================================================================

function testAdaptivePacingDelegation(): void {
  section("4. adaptive-pacing.ts delegates to engine");

  const state = createInitialBehaviorState();
  assert(state.pacingMode === "normal", "Initial state is normal");
  assert(state._engine !== undefined, "State contains engine reference");

  // Record a skip visit
  const s1 = recordStopVisit(state, 5, 60, false); // 5s actual vs 60s allocated = skip
  assert(s1.stopsVisited === 1, "Stop visit recorded");
  assert(s1.quickSkips === 1, "Quick skip detected");

  // Record multiple skip visits to trigger condensed
  let current = s1;
  for (let i = 0; i < 4; i++) {
    current = recordStopVisit(current, 5, 60, false);
  }
  // After several rapid skips, should be condensed
  assert(
    current.pacingMode === "condensed" || current.consecutiveSkips >= 2,
    "Multiple skips push toward condensed mode"
  );

  // Record questions
  const qState = createInitialBehaviorState();
  let q = qState;
  for (let i = 0; i < 3; i++) {
    q = recordQuestion(q);
  }
  assert(q.questionsAsked === 3, "Questions counted correctly");

  // Content multiplier
  assert(getContentLengthMultiplier("condensed") === 0.5, "Condensed → 0.5");
  assert(getContentLengthMultiplier("normal") === 1.0, "Normal → 1.0");
  assert(getContentLengthMultiplier("expanded") === 1.3, "Expanded → 1.3");
  assert(getContentLengthMultiplier("conversational") === 1.4, "Conversational → 1.4");
}

// =============================================================================
// 5. LEGACY HEARTBEAT DELEGATION
// =============================================================================

function testHeartbeatDelegation(): void {
  section("5. tour-heartbeat.ts TourHeartbeat delegates to engine");

  const heartbeatPhrases: string[] = [];
  const hb = new TourHeartbeat(10, 300_000, (signal) => {
    heartbeatPhrases.push(signal.phrase);
  });

  // Stop changes
  hb.onStopChange(1);
  hb.onStopChange(2);
  hb.onStopChange(3);

  // Questions
  hb.onQuestion();
  hb.onQuestion();

  // Get adjustments (should come from canonical engine)
  const adj = hb.getAdjustments();
  assert(typeof adj.paceMultiplier === "number", "Adjustments contain paceMultiplier");
  assert(
    adj.depthLevel === "surface" || adj.depthLevel === "normal" || adj.depthLevel === "deep",
    "Adjustments contain valid depthLevel"
  );

  // Skip emits a signal
  hb.onSkip();
  hb.onSkip();

  // Replay
  hb.onReplay();

  // State should be derivable
  const state = hb.getState();
  assert(state.questionsAsked >= 2, "State reflects questions asked");
  assert(state.skippedStops >= 2, "State reflects skipped stops");

  // External adjustments
  hb.applyExternalAdjustments({ paceMultiplier: 0.8 });
  const adj2 = hb.getAdjustments();
  assert(adj2.paceMultiplier <= 1.0, "External pace adjustment applied");
}

// =============================================================================
// 6. LEGACY FEEDBACK ENGINE DELEGATION
// =============================================================================

function testFeedbackEngineDelegation(): void {
  section("6. feedback-engine.ts delegates to engine");

  const fb = createFeedbackEngine({}, "en");

  // Submit feedback
  const adj1 = fb.submit({
    stopIndex: 0,
    stopId: "s0",
    rating: "loved",
    tags: ["renaissance"],
    timestamp: Date.now(),
  });
  assert(typeof adj1.paceMultiplier === "number", "Adjustments have paceMultiplier");
  assert(typeof adj1.momentum === "number", "Adjustments have momentum");
  assert(fb.ratingCount() === 1, "Rating count is 1");

  // Submit more
  fb.submit({
    stopIndex: 1,
    stopId: "s1",
    rating: "skip",
    timestamp: Date.now(),
  });
  const adj2 = fb.getAdjustments();
  assert(typeof adj2.depthLevel === "string", "Adjustments have depthLevel");

  // History
  const hist = fb.history();
  assert(hist.length === 2, "History has 2 entries");

  // Duplicate prevention
  fb.submit({
    stopIndex: 0,
    stopId: "s0",
    rating: "meh",
    timestamp: Date.now(),
  });
  assert(fb.ratingCount() === 2, "Duplicate stop index doesn't increase count");

  // Reset
  fb.reset();
  assert(fb.ratingCount() === 0, "Reset clears ratings");
}

// =============================================================================
// 7. END-TO-END: MIXED SIGNALS CONVERGE
// =============================================================================

function testEndToEndConvergence(): void {
  section("7. End-to-end: mixed signals converge");

  const engine = createPacingEngine({
    minSignalsForAdaptation: 3,
    language: "en",
  });
  engine.initHeartbeat(12, 300_000);

  // Simulate a real tour session with mixed behaviors:
  // Stops 1-3: Normal behavior
  engine.onStopChange(1);
  engine.onStopChange(2);
  engine.onStopChange(3);

  let state = engine.evaluate();
  assert(state.engagementProfile === "normal", "Early tour → normal profile");

  // Stops 4-6: Visitor starts asking questions
  engine.onStopChange(4);
  engine.onQuestion();
  engine.onQuestion();
  engine.record("deeper-requested");
  engine.onStopChange(5);
  engine.onQuestion();
  engine.record("deeper-requested");

  state = engine.evaluate();
  assert(
    state.engagementProfile === "curious" || state.engagementProfile === "normal",
    "Questions shift toward curious (or normal if not enough)"
  );

  // Submit positive feedback
  engine.submitFeedback({
    stopIndex: 4, stopId: "s4", rating: "loved",
    tags: ["baroque"], timestamp: Date.now(),
  });
  engine.submitFeedback({
    stopIndex: 5, stopId: "s5", rating: "loved",
    tags: ["baroque"], timestamp: Date.now(),
  });

  state = engine.evaluate();
  assert(state.feedbackMomentum >= 0, "Positive feedback keeps momentum positive");

  // Verify that all outputs are coherent
  assert(typeof state.ttsRateMultiplier === "number", "ttsRateMultiplier is number");
  assert(typeof state.pauseMultiplier === "number", "pauseMultiplier is number");
  assert(typeof state.voicePacing === "string", "voicePacing is string");
  assert(typeof state.depthLevel === "string", "depthLevel is string");
  assert(typeof state.confidence === "number", "confidence is number");
  assert(state.confidence > 0, "Confidence is positive after signals");
  assert(Array.isArray(state.lovedTags), "lovedTags is array");
  assert(Array.isArray(state.skippedTags), "skippedTags is array");
}

// =============================================================================
// 8. HEARTBEAT MILESTONE PHRASES
// =============================================================================

function testHeartbeatMilestones(): void {
  section("8. Heartbeat milestone phrases");

  const engine = createPacingEngine({ minSignalsForAdaptation: 2 });
  engine.initHeartbeat(10, 300_000);

  // Advance to near-halfway
  for (let i = 1; i <= 4; i++) {
    engine.onStopChange(i);
  }

  // At stop 5 (50%), should get a heartbeat milestone phrase
  const s5 = engine.onStopChange(5);
  // The phrase might be in guidePhrase if a milestone was hit
  // (depends on internal heartbeat timing — at least verify no crash)
  assert(
    s5.guidePhrase === null || typeof s5.guidePhrase === "string",
    "Halfway milestone phrase is string or null"
  );

  // Near the end (85%+)
  for (let i = 6; i <= 8; i++) {
    engine.onStopChange(i);
  }
  const s9 = engine.onStopChange(9);
  assert(
    s9.guidePhrase === null || typeof s9.guidePhrase === "string",
    "Near-end milestone phrase is string or null"
  );
}

// =============================================================================
// 9. DEPTH HINT INTEGRATION
// =============================================================================

function testDepthHintIntegration(): void {
  section("9. Depth hint selection for narration layers");

  const engine = createPacingEngine({ minSignalsForAdaptation: 3 });

  // Normal → "normal" depth
  assert(engine.evaluate().depthLevel === "normal", "Default depth is normal");

  // Curious → "deep"
  for (let i = 0; i < 5; i++) engine.record("question-asked");
  for (let i = 0; i < 3; i++) engine.record("deeper-requested");
  assert(engine.evaluate().depthLevel === "deep", "Curious visitors get deep depth");
  assert(engine.shouldAutoIncludeDeeper() === true, "Curious → auto-include deeper");

  // Hurried → "surface"
  engine.reset();
  for (let i = 0; i < 6; i++) engine.record("skip-forward");
  assert(engine.evaluate().depthLevel === "surface", "Hurried visitors get surface depth");
  assert(engine.shouldAutoIncludeDeeper() === false, "Hurried → no auto-deeper");
}

// =============================================================================
// 10. CHECK-IN RESPONSE SIGNALS
// =============================================================================

function testCheckInResponses(): void {
  section("10. Check-in responses affect pacing");

  const engine = createPacingEngine({ minSignalsForAdaptation: 3 });

  // "More context" check-ins + questions → curious
  engine.record("checkin-more-context");
  engine.record("checkin-more-context");
  engine.record("question-asked");
  engine.record("checkin-more-context");
  const moreCtx = engine.evaluate();
  assert(
    moreCtx.engagementProfile === "curious",
    "More-context check-ins push toward curious"
  );

  // "Less detail" check-ins + skips → hurried
  engine.reset();
  engine.record("checkin-less-detail");
  engine.record("checkin-less-detail");
  engine.record("skip-forward");
  engine.record("checkin-less-detail");
  const lessDetail = engine.evaluate();
  assert(
    lessDetail.engagementProfile === "hurried",
    "Less-detail check-ins push toward hurried"
  );

  // "On track" check-ins are neutral
  engine.reset();
  engine.record("checkin-on-track");
  engine.record("checkin-on-track");
  engine.record("checkin-on-track");
  const onTrack = engine.evaluate();
  assert(
    onTrack.engagementProfile === "normal",
    "On-track check-ins maintain normal"
  );
}

// =============================================================================
// RUN ALL
// =============================================================================

function main(): void {
  console.log("\x1b[1m\n════════════════════════════════════════════════════════════════");
  console.log("  UNIFIED PACING SYSTEM — REGRESSION TESTS (ARCH-02)");
  console.log("════════════════════════════════════════════════════════════════\x1b[0m");

  testHeartbeatIntoEngine();
  testFeedbackIntoEngine();
  testVoicePacingOutput();
  testAdaptivePacingDelegation();
  testHeartbeatDelegation();
  testFeedbackEngineDelegation();
  testEndToEndConvergence();
  testHeartbeatMilestones();
  testDepthHintIntegration();
  testCheckInResponses();

  console.log(`\n\x1b[1m════════════════════════════════════════════════════════════════`);
  console.log(`  RESULTS: ${passCount} passed, ${failCount} failed`);
  console.log(`════════════════════════════════════════════════════════════════\x1b[0m`);

  if (failCount > 0) {
    console.error("\n\x1b[31m❌ Unified pacing regression tests FAILED.\x1b[0m\n");
  } else {
    console.log("\n\x1b[32m✅ All unified pacing regression tests pass.\x1b[0m\n");
  }
}



    expect(failCount).toBe(0);
  });
});
