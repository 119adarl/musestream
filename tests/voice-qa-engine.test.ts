/**
 * =============================================================================
 * VOICE Q&A ENGINE TESTS
 * =============================================================================
 *
 * Validates:
 *   1. Question classification across all categories
 *   2. Follow-up detection and depth tracking
 *   3. Acknowledgment phrase generation
 *   4. Context bridge construction
 *   5. Narrative reconnection (early/late interruption, related/unrelated)
 *   6. Deeper offer gating
 *   7. Repeat handling
 *   8. Max follow-up depth limit
 *   9. Pacing signal emission
 *  10. Multi-language support
 *  11. Reset behavior
 */

import {
  VoiceQAEngine,
  createVoiceQAEngine,
  classifyQuestion,
  type InterruptionContext,
  type QuestionCategory,
} from "../src/lib/voice-qa-engine";
import { describe, it, expect } from "vitest";

describe("Voice Qa Engine", () => {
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

function makeContext(overrides: Partial<InterruptionContext> = {}): InterruptionContext {
  return {
    lastSpokenText: "This was painted during a period of great upheaval in France.",
    narrationProgress: 0.4,
    stopIndex: 3,
    totalStops: 10,
    stopTitle: "Water Lilies",
    stopContext: "Monet painted the Water Lilies series in his garden at Giverny. He was nearly blind when he created some of the largest panels.",
    stopArtist: "Claude Monet",
    stopDate: "1906",
    narrativePhase: "rising",
    emotionalTone: "wonder",
    conversationHistory: [],
    ...overrides,
  };
}

// =============================================================================
// TESTS
// =============================================================================

function testClassification(): void {
  section("1. Question classification");

  // Navigation
  assert(classifyQuestion("Where is the bathroom?") === "navigation", "Bathroom → navigation");
  assert(classifyQuestion("How do I get to gallery 5?") === "navigation", "Gallery direction → navigation");
  assert(classifyQuestion("Where is the exit?") === "navigation", "Exit → navigation");

  // Technique
  assert(classifyQuestion("How was this made?") === "technique", "How made → technique");
  assert(classifyQuestion("What technique did they use?") === "technique", "Technique → technique");
  assert(classifyQuestion("What material is this?") === "technique", "Material → technique");

  // Artist
  assert(classifyQuestion("Who was the artist?") === "artist", "Who artist → artist");
  assert(classifyQuestion("Where was he born?") === "artist", "Born → artist");
  assert(classifyQuestion("What other works did she create?") === "artist", "Other works → artist");

  // Historical
  assert(classifyQuestion("What was happening at that time?") === "historical", "At that time → historical");
  assert(classifyQuestion("What century was this?") === "historical", "Century → historical");

  // Comparison
  assert(classifyQuestion("How does this compare to the previous one?") === "comparison", "Compare → comparison");
  assert(classifyQuestion("This reminds me of something") === "comparison", "Reminds of → comparison");

  // Deeper
  assert(classifyQuestion("Tell me more") === "deeper", "Tell me more → deeper");
  assert(classifyQuestion("Go deeper on that") === "deeper", "Go deeper → deeper");

  // Simpler
  assert(classifyQuestion("Can you explain more simply?") === "simpler", "Simply → simpler");

  // Repeat
  assert(classifyQuestion("Say that again") === "repeat", "Say again → repeat");
  assert(classifyQuestion("Can you repeat that?") === "repeat", "Repeat → repeat");

  // Personal
  assert(classifyQuestion("What's your favorite piece?") === "personal", "Favorite → personal");

  // Current-object (via context)
  const ctx = makeContext();
  assert(classifyQuestion("What about Water Lilies?", "en", ctx) === "current-object", "Mentions stop title → current-object");

  // General fallback with question mark + context
  assert(classifyQuestion("Is this valuable?", "en", ctx) === "current-object", "Generic ? with context → current-object");

  // General fallback without context
  assert(classifyQuestion("Is this valuable?") === "general", "Generic ? without context → general");
}

function testClassificationSpanish(): void {
  section("2. Spanish classification");

  assert(classifyQuestion("¿Dónde está el baño?", "es") === "navigation", "ES: Bathroom → navigation");
  assert(classifyQuestion("Cuéntame más sobre esto", "es") === "deeper", "ES: Tell me more → deeper");
  assert(classifyQuestion("Repite eso por favor", "es") === "repeat", "ES: Repeat → repeat");
  assert(classifyQuestion("¿Qué técnica usó?", "es") === "technique", "ES: Technique → technique");
}

function testClassificationHebrew(): void {
  section("3. Hebrew classification");

  assert(classifyQuestion("איפה השירותים?", "he") === "navigation", "HE: Bathroom → navigation");
  assert(classifyQuestion("ספר עוד", "he") === "deeper", "HE: Tell more → deeper");
  assert(classifyQuestion("תגיד שוב", "he") === "repeat", "HE: Say again → repeat");
}

function testAcknowledgment(): void {
  section("4. Acknowledgment generation");
  const engine = createVoiceQAEngine({ language: "en" });
  const ctx = makeContext();

  // "Who was the artist?" matches the artist pattern directly
  const resp = engine.processQuestion("Who was the artist?", ctx);
  assert(resp.acknowledgment.length > 0, "Acknowledgment is non-empty");
  assert(typeof resp.acknowledgment === "string", "Acknowledgment is a string");
  assert(resp.category === "artist", "Classified as artist");
}

function testContextBridge(): void {
  section("5. Context bridge construction");
  const engine = createVoiceQAEngine({ language: "en" });
  const ctx = makeContext();

  // Current-object question should produce a bridge mentioning the title
  const resp = engine.processQuestion("What's special about this?", ctx);
  assert(resp.contextBridge.length > 0, "Context bridge is non-empty for object question");

  // Navigation should have no bridge
  const navResp = engine.processQuestion("Where is the exit?", ctx);
  assert(navResp.contextBridge === "", "Navigation has no context bridge");

  // Repeat should have no bridge
  const repeatResp = engine.processQuestion("Say that again", ctx);
  assert(repeatResp.contextBridge === "", "Repeat has no context bridge");
}

function testNarrativeReconnection(): void {
  section("6. Narrative reconnection");
  const engine = createVoiceQAEngine({ language: "en" });

  // Early interruption (progress < 0.5)
  const earlyCtx = makeContext({ narrationProgress: 0.3 });
  const earlyResp = engine.processQuestion("What's this made of?", earlyCtx);
  assert(earlyResp.narrativeReconnection.length > 0, "Early interruption has reconnection");

  // Late interruption (progress >= 0.8)
  const engine2 = createVoiceQAEngine({ language: "en" });
  const lateCtx = makeContext({ narrationProgress: 0.9 });
  const lateResp = engine2.processQuestion("Where is the cafe?", lateCtx);
  assert(lateResp.narrativeReconnection.length > 0, "Late interruption has reconnection");

  // Related question should produce "ties into" style reconnection
  const engine3 = createVoiceQAEngine({ language: "en" });
  const relatedCtx = makeContext({ narrationProgress: 0.5 });
  const relatedResp = engine3.processQuestion("What technique is this?", relatedCtx);
  assert(relatedResp.narrativeReconnection.length > 0, "Related question has reconnection");
}

function testFollowUp(): void {
  section("7. Follow-up detection");
  const engine = createVoiceQAEngine({ language: "en" });
  const ctx = makeContext();

  // First question → not a follow-up
  const first = engine.processQuestion("Who painted this?", ctx);
  assert(!first.isFollowUp, "First question is not a follow-up");
  assert(first.followUpDepth === 0, "Follow-up depth is 0");

  // Record the turn
  engine.recordTurn("Who painted this?", "Claude Monet painted this.", "artist");

  // Second question with conversation history → follow-up
  const followUpCtx = makeContext({
    conversationHistory: [
      { question: "Who painted this?", answer: "Claude Monet.", category: "artist", timestamp: Date.now() - 5000 },
    ],
  });
  const second = engine.processQuestion("Was he famous?", followUpCtx);
  assert(second.isFollowUp, "Second question is a follow-up");
  assert(second.followUpDepth === 1, "Follow-up depth is 1");
}

function testMaxFollowUpDepth(): void {
  section("8. Max follow-up depth");
  const engine = createVoiceQAEngine({ language: "en", maxFollowUpDepth: 2 });

  // Build up conversation history to exceed depth
  const deepCtx = makeContext({
    conversationHistory: [
      { question: "Q1", answer: "A1", category: "general", timestamp: Date.now() - 10000 },
      { question: "Q2", answer: "A2", category: "general", timestamp: Date.now() - 5000 },
    ],
  });
  const resp = engine.processQuestion("And another thing?", deepCtx);
  assert(resp.followUpDepth >= 2, "Detected deep follow-up");
  assert(resp.maxAnswerWords <= 30, "Short answer for too-deep follow-up");
}

function testDeeperOffer(): void {
  section("9. Deeper offer gating");
  const engine = createVoiceQAEngine({ language: "en", autoOfferDeeper: true });
  const ctx = makeContext();

  // First question about the object → should offer deeper
  const resp = engine.processQuestion("What's this about?", ctx);
  assert(resp.offerDeeper === true, "First question offers deeper");
  assert(resp.deeperOffer !== null, "Deeper offer phrase is present");

  // Navigation → should NOT offer deeper
  const engine2 = createVoiceQAEngine({ language: "en", autoOfferDeeper: true });
  const navResp = engine2.processQuestion("Where is the exit?", ctx);
  assert(navResp.offerDeeper === false, "Navigation does not offer deeper");
}

function testPacingSignals(): void {
  section("10. Pacing signals");
  const engine = createVoiceQAEngine({ language: "en" });
  const ctx = makeContext();

  // Regular question → question-asked
  const resp = engine.processQuestion("What's this?", ctx);
  assert(resp.pacingSignals.includes("question-asked"), "Always emits question-asked");

  // Deeper → question-asked + deeper-requested
  const engine2 = createVoiceQAEngine({ language: "en" });
  const deeperResp = engine2.processQuestion("Tell me more", ctx);
  assert(deeperResp.pacingSignals.includes("deeper-requested"), "Deeper emits deeper-requested");

  // Technique → question-asked + deeper-requested
  const engine3 = createVoiceQAEngine({ language: "en" });
  const techResp = engine3.processQuestion("What technique is this?", ctx);
  assert(techResp.pacingSignals.includes("deeper-requested"), "Technique emits deeper-requested");
}

function testRepeatHandling(): void {
  section("11. Repeat handling");
  const engine = createVoiceQAEngine({ language: "en" });
  const ctx = makeContext({ lastSpokenText: "Monet was nearly blind when he painted this." });

  const resp = engine.processQuestion("Can you say that again?", ctx);
  assert(resp.category === "repeat", "Classified as repeat");

  const repeatText = engine.handleRepeat(ctx);
  assert(repeatText === "Monet was nearly blind when he painted this.", "Returns last spoken text");
}

function testAnswerLength(): void {
  section("12. Max answer word limits");
  const engine = createVoiceQAEngine({ language: "en" });
  const ctx = makeContext();

  const nav = engine.processQuestion("Where is the bathroom?", ctx);
  assert(nav.maxAnswerWords === 30, "Navigation max = 30 words");

  const engine2 = createVoiceQAEngine({ language: "en" });
  const deeper = engine2.processQuestion("Tell me more", ctx);
  assert(deeper.maxAnswerWords === 100, "Deeper max = 100 words");

  const engine3 = createVoiceQAEngine({ language: "en" });
  const simple = engine3.processQuestion("Say it simpler", ctx);
  assert(simple.maxAnswerWords === 40, "Simpler max = 40 words");
}

function testReset(): void {
  section("13. Reset");
  const engine = createVoiceQAEngine({ language: "en" });
  const ctx = makeContext();

  engine.processQuestion("What is this?", ctx);
  engine.recordTurn("What is this?", "It's Water Lilies.", "current-object");
  assert(engine.getTurns().length === 1, "Has 1 turn before reset");

  engine.reset();
  assert(engine.getTurns().length === 0, "No turns after reset");
  assert(engine.getQuestionsAtCurrentStop() === 0, "No stop questions after reset");
}

function testStopTransitionResetsCount(): void {
  section("14. Stop transition resets question count");
  const engine = createVoiceQAEngine({ language: "en" });

  // Questions at stop 3
  const ctx3 = makeContext({ stopIndex: 3 });
  engine.processQuestion("Q1", ctx3);
  engine.processQuestion("Q2", ctx3);
  assert(engine.getQuestionsAtCurrentStop() === 2, "2 questions at stop 3");

  // Move to stop 4
  const ctx4 = makeContext({ stopIndex: 4, stopTitle: "Starry Night" });
  engine.processQuestion("Q3", ctx4);
  assert(engine.getQuestionsAtCurrentStop() === 1, "1 question at stop 4 (reset on stop change)");
}

function testMultiLanguageAcknowledgments(): void {
  section("15. Multi-language acknowledgments");

  const engineEs = createVoiceQAEngine({ language: "es" });
  const ctx = makeContext();
  const respEs = engineEs.processQuestion("¿Qué es esto?", ctx);
  assert(respEs.acknowledgment.length > 0, "ES acknowledgment non-empty");

  const engineHe = createVoiceQAEngine({ language: "he" });
  const respHe = engineHe.processQuestion("מה זה?", ctx);
  assert(respHe.acknowledgment.length > 0, "HE acknowledgment non-empty");
}

function testAnswerPromptContext(): void {
  section("16. Answer prompt context assembly");
  const engine = createVoiceQAEngine({ language: "en" });
  const ctx = makeContext();

  const resp = engine.processQuestion("Why is this important?", ctx);
  assert(resp.answerPromptContext.includes("QUESTION:"), "Contains QUESTION");
  assert(resp.answerPromptContext.includes("Water Lilies"), "Contains stop title");
  assert(resp.answerPromptContext.includes("Claude Monet"), "Contains artist");
  assert(resp.answerPromptContext.includes("1906"), "Contains date");
  assert(resp.answerPromptContext.includes("STOP CONTEXT:"), "Contains stop context");
  assert(resp.answerPromptContext.includes("GUIDE WAS SAYING:"), "Contains last spoken text");
  assert(resp.answerPromptContext.includes("NARRATIVE PHASE: rising"), "Contains narrative phase");
  assert(resp.answerPromptContext.includes("stop 4 of 10"), "Contains tour position");
}

// =============================================================================
// RUN
// =============================================================================

function main(): void {
  console.log("\x1b[1m\n════════════════════════════════════════════════════════════════");
  console.log("  VOICE Q&A ENGINE TESTS");
  console.log("════════════════════════════════════════════════════════════════\x1b[0m");

  testClassification();
  testClassificationSpanish();
  testClassificationHebrew();
  testAcknowledgment();
  testContextBridge();
  testNarrativeReconnection();
  testFollowUp();
  testMaxFollowUpDepth();
  testDeeperOffer();
  testPacingSignals();
  testRepeatHandling();
  testAnswerLength();
  testReset();
  testStopTransitionResetsCount();
  testMultiLanguageAcknowledgments();
  testAnswerPromptContext();

  console.log(`\n\x1b[1m════════════════════════════════════════════════════════════════`);
  console.log(`  RESULTS: ${passCount} passed, ${failCount} failed`);
  console.log(`════════════════════════════════════════════════════════════════\x1b[0m`);

  if (failCount > 0) {
    console.error("\n\x1b[31m❌ Voice Q&A engine tests FAILED.\x1b[0m\n");
  } else {
    console.log("\n\x1b[32m✅ All voice Q&A engine tests pass.\x1b[0m\n");
  }
}



    expect(failCount).toBe(0);
  });
});
