/**
 * =============================================================================
 * AGENT D26: CONVERSATIONAL TOUR GUIDE ENGINE — 30-CYCLE TEST SUITE
 * =============================================================================
 *
 * Tests all 4 subsystems + hard-fail validators across 30 development cycles.
 *
 * Cycle  1-5:  Question Understanding Layer (classify, context, follow-up)
 * Cycle  6-10: Contextual Answer Generator (provenance, complexity, tone)
 * Cycle 11-15: Dialogue Flow Manager (pause, resume, compression)
 * Cycle 16-20: "I Don't Know" Honesty Protocol (unverified, alternatives)
 * Cycle 21-25: Full integration (end-to-end flows)
 * Cycle 26-30: Hard-fail validators + edge cases
 *
 * =============================================================================
 */

import {
  // Types
  type QuestionCategory,
  type AnswerProvenance,
  type VisitorMasteryLevel,
  type MuseumVoiceTone,
  type ClassifiedVisitorQuestion,
  type ExhibitContext,
  type GeneratedAnswer,
  type DialogueTurn,
  type NarrationState,
  type StopDialogueState,
  type ConversationSession,
  type ConversationValidation,

  // Functions
  classifyQuestion,
  canAnswerFromContext,
  adaptComplexity,
  generateAnswer,
  createStopDialogueState,
  pauseForQA,
  processQATurn,
  resumeNarration,
  calculateCompression,
  checkHonestyViolation,
  suggestAlternative,
  createSession,
  handleQuestion,
  validateConversation,
} from "../src/lib/planner/conversational-tour-guide";
import { describe, it, expect } from "vitest";

describe("Conversational Tour Guide", () => {
  it("passes all assertions", () => {

// =============================================================================
// HELPERS
// =============================================================================

let passed = 0;
let failed = 0;

function assert(condition: boolean, msg: string) {
  if (condition) {
    passed++;
  } else {
    failed++;
    console.error(`  ✗ FAIL: ${msg}`);
  }
}

/**
 * Create a mock exhibit context for testing.
 */
function mockContext(overrides: Partial<ExhibitContext> = {}): ExhibitContext {
  return {
    stopId: "stop-1",
    title: "Water Lilies",
    artist: "Claude Monet",
    date: "1906",
    medium: "Oil on canvas",
    description: "One of approximately 250 oil paintings in Monet's water lily series.",
    significance: "These paintings represent the culmination of Monet's lifelong exploration of light and color.",
    culturalContext: "Part of the Impressionist movement that revolutionized Western painting.",
    department: "European Paintings",
    galleryLocation: "Gallery 819",
    floor: "2",
    provenance: "museum_verified",
    dataConfidence: 0.95,
    sources: [
      { name: "Metropolitan Museum Collection API", type: "museum_api" },
    ],
    verifiedFacts: [
      "Monet painted this at his garden in Giverny.",
      "The water lily series spans from 1896 to 1926.",
    ],
    ...overrides,
  };
}

/**
 * Create a mock unverified context.
 */
function mockUnverifiedContext(): ExhibitContext {
  return mockContext({
    provenance: "unverified",
    dataConfidence: 0.15,
    sources: [],
    verifiedFacts: [],
    description: undefined,
    significance: undefined,
  });
}

/**
 * Create a mock low-confidence context.
 */
function mockLowConfidenceContext(): ExhibitContext {
  return mockContext({
    provenance: "general_context",
    dataConfidence: 0.25,
    sources: [{ name: "Wikipedia", type: "general" }],
  });
}

// =============================================================================
// CYCLE 1: QUESTION CLASSIFICATION — FACTUAL QUESTIONS
// =============================================================================
console.log("\n═══ CYCLE 1: Factual Question Classification ═══");

(() => {
  const q1 = classifyQuestion("When was this painted?");
  assert(q1.category === "factual", "C1: 'When was this painted?' → factual");
  assert(q1.confidence > 0, "C1: Factual confidence > 0");

  const q2 = classifyQuestion("Who created this sculpture?");
  assert(q2.category === "factual", "C1: 'Who created this sculpture?' → factual");

  const q3 = classifyQuestion("What material is this made of?");
  assert(q3.category === "factual", "C1: 'What material?' → factual");

  const q4 = classifyQuestion("How old is this piece?");
  assert(q4.category === "factual", "C1: 'How old?' → factual");
})();

// =============================================================================
// CYCLE 2: QUESTION CLASSIFICATION — INTERPRETIVE QUESTIONS
// =============================================================================
console.log("\n═══ CYCLE 2: Interpretive Question Classification ═══");

(() => {
  const q1 = classifyQuestion("Why did the artist use blue?");
  assert(q1.category === "interpretive", "C2: 'Why did the artist use blue?' → interpretive");

  const q2 = classifyQuestion("What does this painting symbolize?");
  assert(q2.category === "interpretive", "C2: 'What does this symbolize?' → interpretive");

  const q3 = classifyQuestion("What is the significance of this work?");
  assert(q3.category === "interpretive", "C2: 'What is the significance?' → interpretive");

  const q4 = classifyQuestion("How should we interpret this scene?");
  assert(q4.category === "interpretive", "C2: 'How should we interpret?' → interpretive");
})();

// =============================================================================
// CYCLE 3: QUESTION CLASSIFICATION — COMPARATIVE QUESTIONS
// =============================================================================
console.log("\n═══ CYCLE 3: Comparative Question Classification ═══");

(() => {
  const q1 = classifyQuestion("How is this different from the last painting we saw?");
  assert(q1.category === "comparative", "C3: 'How is this different from...' → comparative");

  const q2 = classifyQuestion("Is this similar to Picasso's work?");
  assert(q2.category === "comparative", "C3: 'Is this similar to...' → comparative");

  const q3 = classifyQuestion("Compared to the Renaissance piece, what changed?");
  assert(q3.category === "comparative", "C3: 'Compared to...' → comparative");
})();

// =============================================================================
// CYCLE 4: QUESTION CLASSIFICATION — PERSONAL, PRACTICAL, META
// =============================================================================
console.log("\n═══ CYCLE 4: Personal/Practical/Meta Classification ═══");

(() => {
  const q1 = classifyQuestion("What do you think about this piece?");
  assert(q1.category === "personal_connection", "C4: 'What do you think?' → personal_connection");

  const q2 = classifyQuestion("Where is the bathroom?");
  assert(q2.category === "practical", "C4: 'Where is the bathroom?' → practical");

  const q3 = classifyQuestion("How many stops are left?");
  assert(q3.category === "meta_tour", "C4: 'How many stops left?' → meta_tour");

  const q4 = classifyQuestion("Can we skip this one?");
  assert(q4.category === "meta_tour", "C4: 'Can we skip this?' → meta_tour");

  const q5 = classifyQuestion("Do you love this artwork?");
  assert(q5.category === "personal_connection", "C4: 'Do you love this?' → personal_connection");
})();

// =============================================================================
// CYCLE 5: QUESTION CLASSIFICATION — FOLLOW-UPS & KEYWORDS
// =============================================================================
console.log("\n═══ CYCLE 5: Follow-up Detection & Keyword Extraction ═══");

(() => {
  const q1 = classifyQuestion("Tell me more about that", ["impressionism", "monet"]);
  assert(q1.category === "follow_up", "C5: 'Tell me more about that' with history → follow_up");
  assert(q1.isFollowUp === true, "C5: isFollowUp flag set");
  assert(q1.followUpRef === "monet", "C5: followUpRef references last topic");

  const q2 = classifyQuestion("Can you elaborate on that?", ["water_lilies"]);
  assert(q2.category === "follow_up", "C5: 'Can you elaborate?' with history → follow_up");

  // Keywords extraction
  const q3 = classifyQuestion("What is the significance of impressionism in modern art?");
  assert(q3.keywords.length > 0, "C5: Keywords extracted from question");
  assert(q3.keywords.includes("significance") || q3.keywords.includes("impressionism") || q3.keywords.includes("modern"), "C5: Relevant keywords found");
})();

// =============================================================================
// CYCLE 6: ANSWER GENERATION — FACTUAL ANSWERS
// =============================================================================
console.log("\n═══ CYCLE 6: Factual Answer Generation ═══");

(() => {
  const q = classifyQuestion("Who painted this?");
  const ctx = mockContext();
  const answer = generateAnswer(q, ctx);

  assert(answer.acknowledgment.length > 0, "C6: Acknowledgment present");
  assert(answer.body.includes("Monet"), "C6: Factual answer mentions the artist");
  assert(answer.narrativeBridge.length > 0, "C6: Narrative bridge present for resume");
  assert(answer.provenance === "museum_verified", "C6: Provenance = museum_verified");
  assert(answer.sourcesCited.length > 0, "C6: Sources cited in answer");
  assert(answer.honestyProtocolUsed === false, "C6: Honesty protocol NOT used for verified data");
})();

// =============================================================================
// CYCLE 7: ANSWER GENERATION — INTERPRETIVE ANSWERS
// =============================================================================
console.log("\n═══ CYCLE 7: Interpretive Answer Generation ═══");

(() => {
  const q = classifyQuestion("What is the significance of this work?");
  const ctx = mockContext();
  const answer = generateAnswer(q, ctx);

  assert(answer.body.length > 20, "C7: Interpretive answer has substance");
  assert(answer.body.toLowerCase().includes("light") || answer.body.toLowerCase().includes("color") || answer.body.toLowerCase().includes("monet") || answer.body.toLowerCase().includes("impressionist"), "C7: Answer draws from significance/cultural context");
  assert(answer.narrativeBridge.length > 0, "C7: Bridge present after interpretive answer");
})();

// =============================================================================
// CYCLE 8: ANSWER GENERATION — COMPLEXITY ADAPTATION
// =============================================================================
console.log("\n═══ CYCLE 8: Complexity Adaptation ═══");

(() => {
  const jargonText = "The chiaroscuro technique creates dramatic contrapposto with sfumato edges.";
  const novice = adaptComplexity(jargonText, "novice");
  assert(!novice.includes("chiaroscuro"), "C8: Novice adaptation removes 'chiaroscuro'");
  assert(novice.includes("light and shadow"), "C8: Novice adaptation explains chiaroscuro");
  assert(!novice.includes("sfumato"), "C8: Novice adaptation removes 'sfumato'");

  const expert = adaptComplexity(jargonText, "expert");
  assert(expert.includes("chiaroscuro"), "C8: Expert keeps 'chiaroscuro'");
  assert(expert.includes("sfumato"), "C8: Expert keeps 'sfumato'");
})();

// =============================================================================
// CYCLE 9: ANSWER GENERATION — PRACTICAL QUESTIONS
// =============================================================================
console.log("\n═══ CYCLE 9: Practical Answer Generation ═══");

(() => {
  const q1 = classifyQuestion("Where is the restroom?");
  const ctx = mockContext();
  const answer1 = generateAnswer(q1, ctx);

  assert(answer1.body.toLowerCase().includes("restroom") || answer1.body.toLowerCase().includes("entrance") || answer1.body.toLowerCase().includes("guard"), "C9: Practical answer addresses restroom location");
  assert(answer1.honestyProtocolUsed === false, "C9: No honesty protocol for practical Q");

  const q2 = classifyQuestion("Can I take a photo here?");
  const answer2 = generateAnswer(q2, ctx);
  assert(answer2.body.toLowerCase().includes("photo") || answer2.body.toLowerCase().includes("flash") || answer2.body.toLowerCase().includes("staff"), "C9: Photo question gets relevant answer");
})();

// =============================================================================
// CYCLE 10: ANSWER GENERATION — PERSONAL CONNECTION
// =============================================================================
console.log("\n═══ CYCLE 10: Personal Connection Answer ═══");

(() => {
  const q = classifyQuestion("What do you personally feel about this?");
  const ctx = mockContext();
  const answer = generateAnswer(q, ctx);

  assert(answer.body.includes("Water Lilies"), "C10: Personal answer references the current work");
  assert(answer.body.length > 50, "C10: Personal answer has genuine depth");
  assert(answer.provenance === "curated_verified", "C10: Personal opinions marked as curated");
})();

// =============================================================================
// CYCLE 11: DIALOGUE FLOW — STOP STATE CREATION
// =============================================================================
console.log("\n═══ CYCLE 11: Dialogue Flow — State Creation ═══");

(() => {
  const state = createStopDialogueState(0, 300);
  assert(state.stopIndex === 0, "C11: Stop index set correctly");
  assert(state.narrationState === "playing", "C11: Initial state is 'playing'");
  assert(state.timeBudgetSeconds === 300, "C11: Time budget set to 300s");
  assert(state.qaTimeSpent === 0, "C11: QA time starts at 0");
  assert(state.narrationCompressed === false, "C11: No compression initially");
  assert(state.compressionRatio === 1.0, "C11: Compression ratio starts at 1.0");
})();

// =============================================================================
// CYCLE 12: DIALOGUE FLOW — PAUSE FOR Q&A
// =============================================================================
console.log("\n═══ CYCLE 12: Dialogue Flow — Pause ═══");

(() => {
  const state = createStopDialogueState(0, 300);
  assert(state.narrationState === "playing", "C12: State starts playing");

  const paused = pauseForQA(state);
  assert(paused.narrationState === "paused_for_qa", "C12: State transitions to paused_for_qa");

  // Cannot pause completed narration
  const completed: StopDialogueState = { ...state, narrationState: "completed" };
  const stillCompleted = pauseForQA(completed);
  assert(stillCompleted.narrationState === "completed", "C12: Cannot pause completed narration");
})();

// =============================================================================
// CYCLE 13: DIALOGUE FLOW — PROCESS Q&A TURN
// =============================================================================
console.log("\n═══ CYCLE 13: Dialogue Flow — Process Turn ═══");

(() => {
  const state = createStopDialogueState(0, 300);
  const session = createSession("test-session");
  const question = classifyQuestion("Who painted this?");
  const ctx = mockContext();

  const { newState, answer } = processQATurn(state, question, ctx, session);

  assert(newState.narrationState === "resuming", "C13: State transitions to 'resuming' after Q&A");
  assert(newState.turns.length === 1, "C13: One dialogue turn recorded");
  assert(newState.qaTimeSpent > 0, "C13: QA time consumed > 0");
  assert(answer.narrativeBridge.length > 0, "C13: Answer includes narrative bridge");
  assert(session.allTurns.length === 1, "C13: Session records the turn");
})();

// =============================================================================
// CYCLE 14: DIALOGUE FLOW — RESUME NARRATION
// =============================================================================
console.log("\n═══ CYCLE 14: Dialogue Flow — Resume ═══");

(() => {
  let state = createStopDialogueState(0, 300);
  state = pauseForQA(state);
  assert(state.narrationState === "paused_for_qa", "C14: Paused state confirmed");

  const resumed = resumeNarration(state);
  assert(resumed.narrationState === "playing", "C14: State resumed to 'playing'");

  // Resume from resuming state
  const fromResuming: StopDialogueState = { ...state, narrationState: "resuming" };
  const resumed2 = resumeNarration(fromResuming);
  assert(resumed2.narrationState === "playing", "C14: Can resume from 'resuming' state too");
})();

// =============================================================================
// CYCLE 15: DIALOGUE FLOW — TIME COMPRESSION
// =============================================================================
console.log("\n═══ CYCLE 15: Time Compression ═══");

(() => {
  // Scenario: Q&A consumed > 30% of budget → compression triggered
  const state: StopDialogueState = {
    ...createStopDialogueState(0, 100),
    qaTimeSpent: 40, // 40% of budget
    narrationTimeSpent: 20,
    narrationCompressed: true,
    compressionRatio: 0.6,
  };

  const compression = calculateCompression(state);
  assert(compression.shouldCompress === true, "C15: Compression triggered when Q&A > 30%");
  assert(compression.ratio === 0.6, "C15: Compression ratio = 0.6");
  assert(compression.remainingSeconds === 40, "C15: Remaining time = 40s");
  assert(compression.suggestion.length > 0, "C15: Compression suggestion provided");

  // No compression scenario
  const noCompress: StopDialogueState = {
    ...createStopDialogueState(0, 300),
    qaTimeSpent: 10,
    narrationTimeSpent: 50,
    compressionRatio: 1.0,
  };
  const noResult = calculateCompression(noCompress);
  assert(noResult.shouldCompress === false, "C15: No compression when ratio = 1.0");
})();

// =============================================================================
// CYCLE 16: HONESTY PROTOCOL — UNVERIFIED CONTEXT
// =============================================================================
console.log("\n═══ CYCLE 16: Honesty Protocol — Unverified Context ═══");

(() => {
  const q = classifyQuestion("When was this made?");
  const ctx = mockUnverifiedContext();
  const answer = generateAnswer(q, ctx);

  assert(answer.honestyProtocolUsed === true, "C16: Honesty protocol invoked for unverified data");
  assert(answer.provenance === "unverified", "C16: Provenance marked as unverified");
  assert(answer.alternativeSuggestion !== undefined, "C16: Alternative suggestion provided");
  assert(answer.alternativeSuggestion!.length > 0, "C16: Alternative suggestion is not empty");
  assert(answer.answerConfidence <= 0.2, "C16: Low confidence for honesty-protocol answers");
})();

// =============================================================================
// CYCLE 17: HONESTY PROTOCOL — NEVER FABRICATE
// =============================================================================
console.log("\n═══ CYCLE 17: Never Fabricate ═══");

(() => {
  const q = classifyQuestion("What is the exact technique used here?");
  const ctx = mockUnverifiedContext();
  const answer = generateAnswer(q, ctx);

  // Body must contain honesty language
  const honestyMarkers = ["don't have", "not sure", "not confident", "wish I could", "rather be honest", "rather say"];
  const hasHonesty = honestyMarkers.some(m => answer.body.toLowerCase().includes(m));
  assert(hasHonesty, "C17: Answer body contains honesty language (never fabricates)");

  // Must NOT present fake facts
  assert(!answer.body.includes("1906"), "C17: Does not fabricate specific dates");
  assert(answer.honestyProtocolUsed === true, "C17: Protocol flag set");
})();

// =============================================================================
// CYCLE 18: HONESTY PROTOCOL — SUGGEST ALTERNATIVES
// =============================================================================
console.log("\n═══ CYCLE 18: Suggest Alternatives ═══");

(() => {
  const q1 = classifyQuestion("Who painted this?");
  const ctx = mockUnverifiedContext();
  const suggestion = suggestAlternative(q1, ctx);
  assert(suggestion.length > 0, "C18: Alternative suggestion is non-empty");
  assert(
    suggestion.toLowerCase().includes("desk") ||
    suggestion.toLowerCase().includes("label") ||
    suggestion.toLowerCase().includes("database") ||
    suggestion.toLowerCase().includes("website") ||
    suggestion.toLowerCase().includes("staff"),
    "C18: Suggestion points to a real resource"
  );

  // Different categories get different suggestions
  const qPractical = classifyQuestion("Where is the café?");
  const practicalSuggestion = suggestAlternative(qPractical, ctx);
  assert(practicalSuggestion.length > 0, "C18: Practical alternative suggestion present");
})();

// =============================================================================
// CYCLE 19: HONESTY VIOLATION DETECTION
// =============================================================================
console.log("\n═══ CYCLE 19: Honesty Violation Detection ═══");

(() => {
  // Scenario 1: Unverified provenance with high confidence = VIOLATION
  const badAnswer: GeneratedAnswer = {
    text: "This was painted in 1492.",
    acknowledgment: "Sure.",
    body: "This was painted in 1492.",
    narrativeBridge: "Back to the tour...",
    provenance: "unverified",
    honestyProtocolUsed: false,
    sourcesCited: [],
    answerConfidence: 0.9,
    durationSeconds: 5,
    complexityLevel: "intermediate",
    tone: "warm",
  };
  const unverifiedCtx = mockUnverifiedContext();
  const violation1 = checkHonestyViolation(badAnswer, unverifiedCtx);
  assert(violation1.violated === true, "C19: Unverified high-confidence answer = violation");

  // Scenario 2: Honesty protocol used = OK
  const goodAnswer: GeneratedAnswer = {
    ...badAnswer,
    honestyProtocolUsed: true,
    answerConfidence: 0.1,
  };
  const violation2 = checkHonestyViolation(goodAnswer, unverifiedCtx);
  assert(violation2.violated === false, "C19: Honesty-protocol answer = no violation");
})();

// =============================================================================
// CYCLE 20: HONESTY — LOW CONFIDENCE WITHOUT HEDGING
// =============================================================================
console.log("\n═══ CYCLE 20: Low Confidence Without Hedging ═══");

(() => {
  const badAnswer: GeneratedAnswer = {
    text: "This was definitely painted in 1492.",
    acknowledgment: "Sure.",
    body: "This was definitely painted in 1492.",
    narrativeBridge: "Back to the tour...",
    provenance: "general_context",
    honestyProtocolUsed: false,
    sourcesCited: [],
    answerConfidence: 0.5,
    durationSeconds: 5,
    complexityLevel: "intermediate",
    tone: "warm",
  };
  const lowCtx = mockLowConfidenceContext();
  const violation = checkHonestyViolation(badAnswer, lowCtx);
  assert(violation.violated === true, "C20: Low-confidence without hedging = violation");
  assert(violation.reason.includes("hedging"), "C20: Reason mentions missing hedging");
})();

// =============================================================================
// CYCLE 21: FULL INTEGRATION — SINGLE Q&A CYCLE
// =============================================================================
console.log("\n═══ CYCLE 21: Full Integration — Single Q&A ═══");

(() => {
  const session = createSession("integration-1");
  const ctx = mockContext();

  const { answer, dialogueState } = handleQuestion(
    session, "Who painted the Water Lilies?", ctx, 0, 300,
  );

  assert(answer.body.includes("Monet"), "C21: Full flow returns Monet for factual Q");
  assert(answer.narrativeBridge.length > 0, "C21: Full flow includes narrative bridge");
  assert(dialogueState.narrationState === "playing", "C21: State auto-resumes to playing");
  assert(session.allTurns.length === 1, "C21: Session has 1 turn");
  assert(session.topicsDiscussed.length > 0, "C21: Topics updated");
})();

// =============================================================================
// CYCLE 22: FULL INTEGRATION — MULTIPLE QUESTIONS AT ONE STOP
// =============================================================================
console.log("\n═══ CYCLE 22: Multiple Questions at One Stop ═══");

(() => {
  const session = createSession("integration-2");
  const ctx = mockContext();

  handleQuestion(session, "Who made this?", ctx, 0, 300);
  handleQuestion(session, "What does it mean?", ctx, 0, 300);
  handleQuestion(session, "Where is the bathroom?", ctx, 0, 300);

  assert(session.allTurns.length === 3, "C22: 3 turns recorded");

  const stopState = session.stopStates.get(0)!;
  assert(stopState.turns.length === 3, "C22: Stop 0 has 3 turns");
  assert(stopState.qaTimeSpent > 0, "C22: QA time accumulated");
  assert(stopState.narrationState === "playing", "C22: State is playing after multiple Q&A");
})();

// =============================================================================
// CYCLE 23: FULL INTEGRATION — ACROSS MULTIPLE STOPS
// =============================================================================
console.log("\n═══ CYCLE 23: Questions Across Multiple Stops ═══");

(() => {
  const session = createSession("integration-3");
  const ctx1 = mockContext({ stopId: "stop-1", title: "Water Lilies" });
  const ctx2 = mockContext({ stopId: "stop-2", title: "Starry Night", artist: "Vincent van Gogh" });

  handleQuestion(session, "Who painted this?", ctx1, 0, 300);
  handleQuestion(session, "Who painted this?", ctx2, 1, 300);

  assert(session.allTurns.length === 2, "C23: 2 turns across 2 stops");
  assert(session.stopStates.size === 2, "C23: 2 stop states created");
  assert(session.stopStates.get(0)!.turns.length === 1, "C23: Stop 0 has 1 turn");
  assert(session.stopStates.get(1)!.turns.length === 1, "C23: Stop 1 has 1 turn");
})();

// =============================================================================
// CYCLE 24: FULL INTEGRATION — FOLLOW-UP QUESTION
// =============================================================================
console.log("\n═══ CYCLE 24: Follow-up Question Integration ═══");

(() => {
  const session = createSession("integration-4");
  const ctx = mockContext();

  handleQuestion(session, "What is the significance of this work?", ctx, 0, 300);
  // Now ask a follow-up
  const { answer } = handleQuestion(session, "Tell me more about that", ctx, 0, 300);

  assert(session.allTurns.length === 2, "C24: 2 turns (original + follow-up)");
  assert(answer.body.length > 0, "C24: Follow-up generates substantive answer");
  assert(answer.narrativeBridge.length > 0, "C24: Follow-up includes narrative bridge");
})();

// =============================================================================
// CYCLE 25: FULL INTEGRATION — UNVERIFIED CONTEXT FLOW
// =============================================================================
console.log("\n═══ CYCLE 25: Unverified Context End-to-End ═══");

(() => {
  const session = createSession("integration-5");
  const ctx = mockUnverifiedContext();

  const { answer } = handleQuestion(session, "What is this piece about?", ctx, 0, 300);

  assert(answer.honestyProtocolUsed === true, "C25: Honesty protocol invoked in full flow");
  assert(answer.alternativeSuggestion !== undefined, "C25: Alternative provided in full flow");
  assert(answer.answerConfidence <= 0.2, "C25: Low confidence in full flow");

  // Validate the session
  const validation = validateConversation(session);
  assert(validation.valid === true, "C25: Session is valid (honesty protocol used correctly)");
})();

// =============================================================================
// CYCLE 26: HARD FAIL — UNVERIFIED ANSWER
// =============================================================================
console.log("\n═══ CYCLE 26: Hard Fail — Unverified Answer ═══");

(() => {
  const session = createSession("hard-fail-1");

  // Manually inject a bad turn (simulating a bug where honesty protocol was bypassed)
  const badTurn: DialogueTurn = {
    turnIndex: 0,
    timestamp: Date.now(),
    stopIndex: 0,
    question: classifyQuestion("When was this made?"),
    answer: {
      text: "This was painted in 1492.",
      acknowledgment: "Sure.",
      body: "This was painted in 1492.",
      narrativeBridge: "Back to the tour...",
      provenance: "unverified",
      honestyProtocolUsed: false,
      sourcesCited: [],
      answerConfidence: 0.9,
      durationSeconds: 5,
      complexityLevel: "intermediate",
      tone: "warm",
    },
    durationSeconds: 5,
  };
  session.allTurns.push(badTurn);

  const validation = validateConversation(session);
  assert(validation.valid === false, "C26: HARD FAIL — Unverified answer detected");
  assert(validation.errors.some(e => e.code === "UNVERIFIED_ANSWER"), "C26: Error code = UNVERIFIED_ANSWER");
})();

// =============================================================================
// CYCLE 27: HARD FAIL — NO NARRATIVE RESUME
// =============================================================================
console.log("\n═══ CYCLE 27: Hard Fail — No Narrative Resume ═══");

(() => {
  const session = createSession("hard-fail-2");

  // Inject a turn with empty narrative bridge
  const badTurn: DialogueTurn = {
    turnIndex: 0,
    timestamp: Date.now(),
    stopIndex: 0,
    question: classifyQuestion("Who made this?"),
    answer: {
      text: "Monet.",
      acknowledgment: "Sure.",
      body: "Monet.",
      narrativeBridge: "",  // EMPTY — hard fail
      provenance: "museum_verified",
      honestyProtocolUsed: false,
      sourcesCited: ["Met API"],
      answerConfidence: 0.95,
      durationSeconds: 3,
      complexityLevel: "intermediate",
      tone: "warm",
    },
    durationSeconds: 3,
  };
  session.allTurns.push(badTurn);

  const validation = validateConversation(session);
  assert(validation.valid === false, "C27: HARD FAIL — No narrative resume bridge");
  assert(validation.errors.some(e => e.code === "NO_NARRATIVE_RESUME"), "C27: Error code = NO_NARRATIVE_RESUME");
})();

// =============================================================================
// CYCLE 28: HARD FAIL — STUCK IN PAUSED STATE
// =============================================================================
console.log("\n═══ CYCLE 28: Hard Fail — Stuck in Paused State ═══");

(() => {
  const session = createSession("hard-fail-3");

  // Create a stop state that's stuck in paused
  const stuckState: StopDialogueState = {
    ...createStopDialogueState(0, 300),
    narrationState: "paused_for_qa",
    turns: [
      {
        turnIndex: 0,
        timestamp: Date.now(),
        stopIndex: 0,
        question: classifyQuestion("Who made this?"),
        answer: {
          text: "Monet. Back to the tour...",
          acknowledgment: "Sure.",
          body: "Monet.",
          narrativeBridge: "Back to the tour...",
          provenance: "museum_verified",
          honestyProtocolUsed: false,
          sourcesCited: ["Met API"],
          answerConfidence: 0.95,
          durationSeconds: 3,
          complexityLevel: "intermediate",
          tone: "warm",
        },
        durationSeconds: 3,
      },
    ],
  };
  session.stopStates.set(0, stuckState);
  session.allTurns.push(stuckState.turns[0]);

  const validation = validateConversation(session);
  assert(validation.valid === false, "C28: HARD FAIL — Narration stuck in paused state");
  assert(validation.errors.some(e => e.code === "STUCK_IN_PAUSE"), "C28: Error code = STUCK_IN_PAUSE");
})();

// =============================================================================
// CYCLE 29: EDGE CASE — OFF-TOPIC HANDLING
// =============================================================================
console.log("\n═══ CYCLE 29: Edge Case — Off-Topic Handling ═══");

(() => {
  const session = createSession("edge-1");
  const ctx = mockContext();

  // Off-topic question
  const { answer } = handleQuestion(session, "What's the weather like today?", ctx, 0, 300);

  assert(answer.body.length > 0, "C29: Off-topic gets a graceful response");
  assert(answer.narrativeBridge.length > 0, "C29: Off-topic answer has resume bridge");
  assert(answer.honestyProtocolUsed === false, "C29: Off-topic doesn't trigger honesty protocol");

  const validation = validateConversation(session);
  assert(validation.valid === true, "C29: Off-topic handling is valid");
})();

// =============================================================================
// CYCLE 30: COMPREHENSIVE VALIDATION — FULL TOUR SESSION
// =============================================================================
console.log("\n═══ CYCLE 30: Comprehensive Full Tour Session ═══");

(() => {
  const session = createSession("full-tour", "intermediate", "storyteller");

  const stops: ExhibitContext[] = [
    mockContext({ stopId: "s1", title: "Water Lilies", artist: "Claude Monet" }),
    mockContext({ stopId: "s2", title: "Starry Night", artist: "Vincent van Gogh", description: "Van Gogh's most famous painting of a swirling night sky." }),
    mockContext({ stopId: "s3", title: "Guernica", artist: "Pablo Picasso", description: "Picasso's anti-war masterpiece painted in response to the bombing of Guernica." }),
  ];

  // Stop 0: Two questions
  handleQuestion(session, "Who painted this?", stops[0], 0, 300);
  handleQuestion(session, "Why are the water lilies important?", stops[0], 0, 300);

  // Stop 1: One question + follow-up
  handleQuestion(session, "What does the swirling sky represent?", stops[1], 1, 300);
  handleQuestion(session, "Tell me more", stops[1], 1, 300);

  // Stop 2: Practical + factual
  handleQuestion(session, "Where is the restroom?", stops[2], 2, 300);
  handleQuestion(session, "When was Guernica painted?", stops[2], 2, 300);

  // Full validation
  const validation = validateConversation(session);
  assert(validation.valid === true, "C30: Full tour session passes validation");
  assert(validation.errors.length === 0, "C30: No errors in full tour");
  assert(session.allTurns.length === 6, "C30: 6 total turns across tour");
  assert(session.stopStates.size === 3, "C30: 3 stop states");

  // All stops resumed properly
  for (const [idx, state] of session.stopStates) {
    assert(state.narrationState === "playing", `C30: Stop ${idx} narration is playing (not stuck)`);
    assert(state.turns.length > 0, `C30: Stop ${idx} has recorded turns`);
  }

  // All answers have narrative bridges
  for (const turn of session.allTurns) {
    assert(turn.answer.narrativeBridge.length > 0, `C30: Turn ${turn.turnIndex} has narrative bridge`);
  }

  // Topics accumulated across session
  assert(session.topicsDiscussed.length > 0, "C30: Topics accumulated across session");

  console.log(`\n  Session summary: ${session.allTurns.length} turns, ${session.stopStates.size} stops, ${session.topicsDiscussed.length} topics discussed`);
})();

// =============================================================================
// SUMMARY
// =============================================================================

console.log("\n" + "═".repeat(70));
console.log(`  AGENT D26 — CONVERSATIONAL TOUR GUIDE ENGINE`);
console.log(`  RESULTS: ${passed} PASSED / ${failed} FAILED of ${passed + failed} ASSERTIONS across 30 CYCLES`);
console.log("═".repeat(70));

if (failed > 0) {
  console.log(`\n  ⚠ ${failed} assertions failed. Review output above.`);
} else {
  console.log(`\n  ✓ ALL ${passed} ASSERTIONS PASSED across 30 CYCLES.`);
}


    expect(failed).toBe(0);
  });
});
