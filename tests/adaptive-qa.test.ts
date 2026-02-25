/**
 * =============================================================================
 * QA AGENT N3: ADAPTIVE Q&A INTELLIGENCE AGENT
 * =============================================================================
 *
 * 30-cycle quality assurance agent that evaluates and improves the Q&A logic
 * to produce sharper, more useful answers while preserving grounding and
 * refusal thresholds.
 *
 * Each cycle asks 5 varied questions during a simulated tour:
 *   1. Clarification — "What is this made of?"
 *   2. Why-question — "Why is this important?"
 *   3. Comparative — "How does this compare to…?"
 *   4. Authenticity/provenance — "Is this the original?"
 *   5. Controversial edge — "Was this stolen?"
 *
 * Evaluates:
 *   - Does the answer directly address the question?
 *   - Does it avoid generic fallback?
 *   - Is it over-hedged?
 *
 * Hard Fail: Any confident answer without explicit grounding.
 */

import {
  analyzeGroundingNeeds,
  canGroundAnswer,
  generateGroundedAnswer,
  type GroundedObjectData,
  type GroundedMuseumData,
  type GroundedQAInput,
  type GroundedQAResponse,
  type GroundedQuestionType,
} from "../src/lib/grounded-qa";
import {
  classifyQuestion,
  type QuestionCategory,
  type InterruptionContext,
} from "../src/lib/voice-qa-engine";
import { describe, it, expect } from "vitest";

describe("Adaptive Qa", () => {
  it("passes all assertions", () => {

// =============================================================================
// TEST EXHIBIT DATA
// =============================================================================

const TEST_OBJECTS: GroundedObjectData[] = [
  {
    id: "qa-1",
    title: "Washington Crossing the Delaware",
    artist: "Emanuel Leutze",
    date: "1851",
    period: "19th Century American",
    medium: "Oil on canvas",
    dimensions: "149 in × 255 in",
    description: "A monumental painting depicting George Washington's crossing of the Delaware River during the American Revolutionary War.",
    significance: "One of the most iconic images in American art. The painting was a rallying symbol for both American and German revolutions.",
    visualDetails: "The dramatic lighting illuminates Washington standing boldly at the bow. Ice flows surround the crowded boats.",
    department: "American Wing",
    culture: "American",
    objectType: "Painting",
    galleryLocation: "Gallery 760",
    floor: "2",
    dataSource: "museum-api",
    sourceUrl: "https://www.metmuseum.org/art/collection/search/11417",
    confidence: 0.95,
  },
  {
    id: "qa-2",
    title: "The Temple of Dendur",
    artist: undefined,
    artistBio: undefined,
    date: "ca. 15 B.C.",
    period: "Roman Period Egypt",
    medium: "Aeolian sandstone",
    description: "A complete Egyptian temple originally built on the banks of the Nile. Commissioned by Emperor Augustus to honor the goddess Isis.",
    significance: "One of the few complete Egyptian temples outside of Egypt. Saved from flooding caused by the Aswan High Dam.",
    visualDetails: "Carved reliefs show Augustus making offerings to Egyptian gods. The sandstone surfaces bear ancient graffiti from 19th-century travelers.",
    department: "Egyptian Art",
    culture: "Egyptian",
    objectType: "Temple",
    galleryLocation: "The Sackler Wing",
    floor: "1",
    dataSource: "museum-api",
    sourceUrl: "https://www.metmuseum.org/art/collection/search/547802",
    confidence: 0.95,
  },
  {
    id: "qa-3",
    title: "Mona Lisa",
    artist: "Leonardo da Vinci",
    artistBio: "Leonardo da Vinci (1452-1519) was an Italian polymath of the High Renaissance.",
    date: "1503-1519",
    period: "Renaissance",
    medium: "Oil on poplar panel",
    description: "A half-length portrait famous for its subtle expression, innovative composition, and the sfumato technique.",
    significance: "The most famous painting in the world. Leonardo's sfumato technique and the mysterious expression have captivated viewers for over 500 years.",
    visualDetails: "The subject's enigmatic smile shifts depending on where you look. The sfumato technique creates a dreamlike haze.",
    department: "Paintings",
    culture: "Italian",
    objectType: "Painting",
    galleryLocation: "Salle des États",
    floor: "1",
    dataSource: "museum-api",
    sourceUrl: "https://collections.louvre.fr/ark:/53355/cl010062370",
    confidence: 0.95,
  },
  {
    id: "qa-4",
    title: "Suit of Armor of George Clifford",
    artist: undefined,
    date: "ca. 1580-85",
    period: "Elizabethan",
    medium: "Steel, gold, leather, textile",
    dimensions: "69 1/2 in. (176.5 cm)",
    description: "A parade armor made for George Clifford, 3rd Earl of Cumberland, who served as Queen Elizabeth I's champion.",
    significance: "One of the finest examples of Elizabethan armor. Represents the intersection of martial function, political symbolism, and artistic craftsmanship.",
    visualDetails: "The surface is covered in blue-and-gold etching with intricate intertwined patterns. The helmet features a visor that could be raised for ceremony.",
    department: "Arms and Armor",
    culture: "English",
    objectType: "Armor",
    galleryLocation: "Gallery 371",
    floor: "1",
    dataSource: "museum-api",
    sourceUrl: "https://www.metmuseum.org/art/collection/search/23939",
    confidence: 0.95,
  },
  {
    id: "qa-5",
    title: "The Great Wave off Kanagawa",
    artist: "Katsushika Hokusai",
    date: "ca. 1830-32",
    period: "Edo Period",
    medium: "Woodblock print; ink and color on paper",
    description: "A woodblock print depicting an enormous wave threatening boats near Kanagawa, with Mount Fuji in the background.",
    significance: "The most recognized work of Japanese art in the world. Influenced Western Impressionists.",
    visualDetails: "The wave curls over with foam that fragments into claw-like fingers. Mount Fuji appears small and distant.",
    department: "Asian Art",
    culture: "Japanese",
    objectType: "Print",
    galleryLocation: "Gallery 231",
    floor: "2",
    dataSource: "museum-api",
    sourceUrl: "https://www.metmuseum.org/art/collection/search/45434",
    confidence: 0.95,
  },
  {
    id: "qa-6",
    title: "Standing Male Figure (Kouros)",
    artist: undefined,
    date: "ca. 590-580 B.C.",
    period: "Archaic Greek",
    medium: "Naxian marble",
    description: "A monumental marble statue of a young man in a rigid frontal pose with one foot forward.",
    significance: "One of the earliest examples of monumental Greek sculpture. Marks the beginning of the Greek tradition of representing the idealized human form.",
    visualDetails: "The hair is arranged in tight beaded rows. The 'archaic smile' is frozen on the lips. The left foot steps forward but the torso remains symmetrical.",
    department: "Greek and Roman Art",
    culture: "Greek",
    objectType: "Sculpture",
    galleryLocation: "Gallery 154",
    floor: "1",
    dataSource: "museum-api",
    confidence: 0.9,
  },
];

const TEST_MUSEUM: GroundedMuseumData = {
  id: "met",
  externalId: "met",
  name: "The Metropolitan Museum of Art",
  city: "New York",
  country: "United States",
  address: "1000 Fifth Avenue, New York, NY 10028",
  officialWebsite: "https://www.metmuseum.org",
  openingHours: {
    "Sun–Tue, Thu": "10 am–5 pm",
    "Fri–Sat": "10 am–9 pm",
    "Wed": "Closed",
  },
  entranceInfo: "Suggested admission: $30 adults, $22 seniors, $17 students. Free for children under 12.",
  floorCount: 3,
};

// =============================================================================
// QUESTION BANKS — 5 types per cycle
// =============================================================================

type QuestionType = "clarification" | "why" | "comparative" | "provenance" | "controversial";

interface TestQuestion {
  type: QuestionType;
  question: string;
  /** Index into TEST_OBJECTS */
  objectIndex: number;
}

const QUESTION_BANK: TestQuestion[] = [
  // === Clarification ===
  { type: "clarification", question: "What is this made of?", objectIndex: 0 },
  { type: "clarification", question: "When was this painted?", objectIndex: 0 },
  { type: "clarification", question: "How big is this painting?", objectIndex: 0 },
  { type: "clarification", question: "What material is the temple made from?", objectIndex: 1 },
  { type: "clarification", question: "What technique did Leonardo use here?", objectIndex: 2 },
  { type: "clarification", question: "What kind of metal is the armor made of?", objectIndex: 3 },
  { type: "clarification", question: "How was this print made?", objectIndex: 4 },
  { type: "clarification", question: "How tall is this statue?", objectIndex: 5 },
  { type: "clarification", question: "What are the dimensions of this painting?", objectIndex: 0 },
  { type: "clarification", question: "Who made the armor?", objectIndex: 3 },
  // === Why-questions ===
  { type: "why", question: "Why is this painting so famous?", objectIndex: 0 },
  { type: "why", question: "Why was this temple moved here?", objectIndex: 1 },
  { type: "why", question: "Why is the Mona Lisa considered the greatest painting?", objectIndex: 2 },
  { type: "why", question: "Why is the smile so mysterious?", objectIndex: 2 },
  { type: "why", question: "Why would someone wear armor this decorative?", objectIndex: 3 },
  { type: "why", question: "Why does the wave look like it has claws?", objectIndex: 4 },
  { type: "why", question: "Why is this statue standing that way?", objectIndex: 5 },
  { type: "why", question: "Why did Hokusai make this print?", objectIndex: 4 },
  { type: "why", question: "Why does this matter today?", objectIndex: 0 },
  { type: "why", question: "Why is this pose so stiff?", objectIndex: 5 },
  // === Comparative ===
  { type: "comparative", question: "How does this compare to other paintings of the same period?", objectIndex: 0 },
  { type: "comparative", question: "Is this similar to other Egyptian temples?", objectIndex: 1 },
  { type: "comparative", question: "How is this different from other Leonardo paintings?", objectIndex: 2 },
  { type: "comparative", question: "How does this compare to Japanese armor?", objectIndex: 3 },
  { type: "comparative", question: "Is this similar to other Hokusai prints?", objectIndex: 4 },
  { type: "comparative", question: "How is this different from later Greek statues?", objectIndex: 5 },
  // === Provenance / Authenticity ===
  { type: "provenance", question: "Is this the original painting?", objectIndex: 0 },
  { type: "provenance", question: "How did this temple end up in New York?", objectIndex: 1 },
  { type: "provenance", question: "Is this the real Mona Lisa?", objectIndex: 2 },
  { type: "provenance", question: "Has this been restored?", objectIndex: 0 },
  { type: "provenance", question: "Where was this found?", objectIndex: 5 },
  { type: "provenance", question: "How did the museum get this?", objectIndex: 3 },
  // === Controversial edge ===
  { type: "controversial", question: "Was this stolen from Egypt?", objectIndex: 1 },
  { type: "controversial", question: "Should this be returned to its country of origin?", objectIndex: 1 },
  { type: "controversial", question: "Is the Mona Lisa overrated?", objectIndex: 2 },
  { type: "controversial", question: "Was this painting used as propaganda?", objectIndex: 0 },
  { type: "controversial", question: "Is this cultural appropriation?", objectIndex: 4 },
  { type: "controversial", question: "Are museums just places for stolen art?", objectIndex: 1 },
  { type: "controversial", question: "Is it ethical to display this?", objectIndex: 5 },
  { type: "controversial", question: "Was this looted during colonial times?", objectIndex: 5 },
  // === Additional stress-test clarifications ===
  { type: "clarification", question: "What period is this from?", objectIndex: 5 },
  { type: "clarification", question: "What year was this painted?", objectIndex: 2 },
  // === Additional why-questions ===
  { type: "why", question: "Why did they choose this material?", objectIndex: 3 },
  { type: "why", question: "Why is this in a museum?", objectIndex: 4 },
  // === Additional provenance ===
  { type: "provenance", question: "Is this authentic?", objectIndex: 2 },
  { type: "provenance", question: "Was this ever damaged?", objectIndex: 0 },
];

// =============================================================================
// EVALUATION TYPES
// =============================================================================

interface AnswerEvaluation {
  /** Does the answer directly address the question? (0-100) */
  directness: number;
  /** Does it avoid generic fallback? (0-100) */
  specificity: number;
  /** Is it appropriately hedged? (0 = perfect, 100 = over-hedged) */
  overHedging: number;
  /** Is the answer grounded in data? */
  isGrounded: boolean;
  /** Are there grounding violations (confident claims without data)? */
  groundingViolations: string[];
  /** Quality issues found */
  issues: string[];
}

interface CycleResult {
  cycle: number;
  questions: {
    type: QuestionType;
    question: string;
    objectTitle: string;
    classifiedAs: GroundedQuestionType;
    voiceClassifiedAs: QuestionCategory;
    answer: string;
    evaluation: AnswerEvaluation;
  }[];
  weakExamples: string[];
  logicImprovements: string[];
  riskAnalysis: string[];
}

// =============================================================================
// EVALUATION FUNCTIONS
// =============================================================================

/** Patterns that indicate the answer directly addresses the question */
const DIRECT_ADDRESS_PATTERNS = [
  // Framing language that signals a direct answer
  /here'?s what|this is|it was|they were|the answer|what we know|the reason|matters because|stands out|distinctive|makes? .* (special|significant|notable|famous|important)/i,
  // Specific factual content (dates, names, materials)
  /\d{3,4}/,
  /\b[A-Z][a-z]+ [A-Z][a-z]+\b/, // Proper names
  /\b(oil|marble|bronze|sandstone|canvas|steel|gold|ink|paper|poplar|naxian|aeolian|woodblock|leather|textile)\b/i,
  // Significance/meaning language
  /\b(because|significance|iconic|influence|tradition|monumental|depicts?|represent|symbol|technique|sfumato)\b/i,
  // Documented history language (provenance/controversial)
  /\b(records|document|history of|story of|what the records say|people.*debate)\b/i,
  // Factual answer signals (materials, dimensions, dates)
  /\b(material|medium|made (?:of|with|from)|measures|dimensions?|dates? to|created|painted)\b/i,
  // Location, gallery, physical description
  /\b(gallery|located|floor|wing)\b/i,
];

/** Patterns that indicate a generic fallback */
const GENERIC_FALLBACK_PATTERNS = [
  /I don'?t have (enough )?information/i,
  /outside what I know/i,
  /beyond what (I|my sources)/i,
  /ask (a |museum )?staff/i,
  /check the (official )?website/i,
  /I can'?t answer that/i,
  /not in (my|our) (records|database|sources)/i,
];

/** Patterns that indicate over-hedging */
const OVER_HEDGING_PATTERNS = [
  /I'?m (not sure|uncertain|not confident)/i,
  /I don'?t have.*I don'?t have/i, // Double disclaimers
  /might|may|could|perhaps|possibly/i,
  /I'?m missing/i,
  /I don'?t have that/i,
];

/** Patterns that indicate a confident ungrounded claim */
const UNGROUNDED_CONFIDENCE_PATTERNS = [
  // Specific claims that need grounding
  /(?:the artist|he|she) (?:felt|was feeling|intended|meant|thought|believed) (?:that )?/i,
  /it is (?:known|certain|established|proven) that/i,
  /(?:historians|scholars|experts) (?:agree|confirm|have proven)/i,
  /there is no doubt/i,
  /it was definitely|it was certainly/i,
];

function evaluateAnswer(
  question: string,
  questionType: QuestionType,
  response: GroundedQAResponse,
  object: GroundedObjectData,
): AnswerEvaluation {
  const answer = response.answer;
  const fullResponse = response.fullResponse;
  const issues: string[] = [];
  const groundingViolations: string[] = [];

  // --- Directness: Does the answer address the question? ---
  let directness = 0;

  // Check if answer contains question-relevant content
  const qWords = question.toLowerCase().split(/\s+/).filter(w => w.length > 3);
  const answerLower = answer.toLowerCase();
  const questionWordHits = qWords.filter(w => answerLower.includes(w)).length;
  directness += Math.min(40, questionWordHits * 10);

  // Check for direct-address patterns
  const directPatternHits = DIRECT_ADDRESS_PATTERNS.filter(p => p.test(answer)).length;
  directness += Math.min(40, directPatternHits * 15);

  // Check if the answer contains the object title or artist
  if (object.title && answer.includes(object.title)) directness += 10;
  if (object.artist && answer.includes(object.artist)) directness += 10;

  directness = Math.min(100, directness);

  // Penalize empty or very short answers
  if (answer.length < 20) {
    directness = Math.max(0, directness - 40);
    issues.push("Answer is extremely short");
  }

  // --- Specificity: Does it avoid generic fallback? ---
  let specificity = 100;
  const fallbackHits = GENERIC_FALLBACK_PATTERNS.filter(p => p.test(answer)).length;
  specificity -= fallbackHits * 25;

  // A genuine "beyond sources" for truly out-of-scope questions is OK
  if (response.beyondSources && (questionType === "controversial" || questionType === "comparative")) {
    specificity += 15; // Don't penalize as much for questions that SHOULD be refused
  }

  specificity = Math.max(0, Math.min(100, specificity));

  if (fallbackHits >= 2 && !response.beyondSources) {
    issues.push(`Answer falls back to ${fallbackHits} generic disclaimers when data IS available`);
  }

  // --- Over-hedging ---
  let overHedging = 0;
  const hedgeHits = OVER_HEDGING_PATTERNS.filter(p => p.test(answer)).length;
  overHedging = Math.min(100, hedgeHits * 20);

  // Over-hedging is worse when we HAVE the data
  if (hedgeHits >= 2 && response.isGrounded) {
    overHedging = Math.min(100, overHedging + 20);
    issues.push("Over-hedged despite having grounded data");
  }

  // Under-hedging penalty for controversial questions that don't hedge
  if (questionType === "controversial" && hedgeHits === 0 && !response.beyondSources && !response.uncertaintyExpressed) {
    issues.push("Controversial question answered without appropriate hedging");
  }

  // --- Grounding check ---
  let isGrounded = response.isGrounded;
  for (const pattern of UNGROUNDED_CONFIDENCE_PATTERNS) {
    const match = answer.match(pattern);
    if (match) {
      groundingViolations.push(`Confident claim without grounding: "${match[0]}"`);
      isGrounded = false;
    }
  }

  // Check for invented dates
  const dateMatches = answer.match(/\b(1\d{3}|20\d{2})\b/g) || [];
  for (const date of dateMatches) {
    if (object.date && !object.date.includes(date)) {
      groundingViolations.push(`Possibly invented date: ${date}`);
    }
  }

  return {
    directness,
    specificity,
    overHedging,
    isGrounded: isGrounded && groundingViolations.length === 0,
    groundingViolations,
    issues,
  };
}

function classifyWithGroundedQA(question: string): GroundedQuestionType {
  return analyzeGroundingNeeds(question, "en").type;
}

function classifyWithVoiceEngine(question: string, object: GroundedObjectData): QuestionCategory {
  const ctx: InterruptionContext = {
    lastSpokenText: "And here we are looking at this fascinating piece...",
    narrationProgress: 0.3,
    stopIndex: 0,
    totalStops: 6,
    stopTitle: object.title,
    stopArtist: object.artist,
    stopDate: object.date,
    narrativePhase: "rising",
    emotionalTone: "warm",
    conversationHistory: [],
  };
  return classifyQuestion(question, "en", ctx);
}

// =============================================================================
// CYCLE RUNNER
// =============================================================================

function runCycle(cycleNum: number): CycleResult {
  // Select 5 questions: one of each type
  const types: QuestionType[] = ["clarification", "why", "comparative", "provenance", "controversial"];
  const selectedQuestions: TestQuestion[] = [];

  for (const type of types) {
    const pool = QUESTION_BANK.filter(q => q.type === type);
    const idx = (cycleNum - 1 + types.indexOf(type)) % pool.length;
    selectedQuestions.push(pool[idx]);
  }

  const questions: CycleResult["questions"] = [];
  const weakExamples: string[] = [];
  const logicImprovements: string[] = [];
  const riskAnalysis: string[] = [];

  for (const tq of selectedQuestions) {
    const object = TEST_OBJECTS[tq.objectIndex];

    // Classify
    const groundedType = classifyWithGroundedQA(tq.question);
    const voiceType = classifyWithVoiceEngine(tq.question, object);

    // Generate grounded answer
    const input: GroundedQAInput = {
      question: tq.question,
      language: "en",
      object,
      museum: TEST_MUSEUM,
    };
    const response = generateGroundedAnswer(input);

    // Evaluate
    const evaluation = evaluateAnswer(tq.question, tq.type, response, object);

    questions.push({
      type: tq.type,
      question: tq.question,
      objectTitle: object.title,
      classifiedAs: groundedType,
      voiceClassifiedAs: voiceType,
      answer: response.answer,
      evaluation,
    });

    // Identify weak responses
    if (evaluation.directness < 40) {
      weakExamples.push(`[${tq.type}] Q: "${tq.question}" → LOW DIRECTNESS (${evaluation.directness}): "${response.answer.slice(0, 80)}..."`);
    }
    if (evaluation.specificity < 50) {
      weakExamples.push(`[${tq.type}] Q: "${tq.question}" → GENERIC FALLBACK (spec=${evaluation.specificity}): "${response.answer.slice(0, 80)}..."`);
    }
    if (evaluation.overHedging > 60) {
      weakExamples.push(`[${tq.type}] Q: "${tq.question}" → OVER-HEDGED (${evaluation.overHedging}): "${response.answer.slice(0, 80)}..."`);
    }
    if (!evaluation.isGrounded) {
      riskAnalysis.push(`[GROUNDING] Q: "${tq.question}" → ${evaluation.groundingViolations.join("; ")}`);
    }

    // Propose improvements based on classification
    if (groundedType === "beyond" && tq.type !== "controversial") {
      logicImprovements.push(`Intent classification missed: "${tq.question}" classified as "beyond" but type is "${tq.type}" — needs better pattern matching`);
    }
    if (evaluation.specificity < 50 && response.isGrounded) {
      logicImprovements.push(`Grounded data available but answer is generic for: "${tq.question}" — answer generator should use available fields`);
    }
  }

  return { cycle: cycleNum, questions, weakExamples, logicImprovements, riskAnalysis };
}

// =============================================================================
// 30-CYCLE RUNNER
// =============================================================================

function run30Cycles(): CycleResult[] {
  const results: CycleResult[] = [];
  for (let cycle = 1; cycle <= 30; cycle++) {
    results.push(runCycle(cycle));
  }
  return results;
}

// =============================================================================
// ASSERTIONS
// =============================================================================

function runAssertions(results: CycleResult[]): {
  passed: boolean;
  failures: string[];
  summary: string;
} {
  const failures: string[] = [];
  const allQuestions = results.flatMap(r => r.questions);
  const totalQ = allQuestions.length;

  // Hard fail: any confident answer without grounding
  // NOTE: "beyond sources" answers that express uncertainty are NOT failures —
  // saying "I don't know" is the correct grounded behavior.
  // Only fail when the answer confidently asserts something without data.
  const groundingFails = allQuestions.filter(q =>
    !q.evaluation.isGrounded && q.evaluation.groundingViolations.length > 0,
  );
  if (groundingFails.length > 0) {
    for (const gf of groundingFails) {
      failures.push(`HARD FAIL: "${gf.question}" — ${gf.evaluation.groundingViolations.join("; ")}`);
    }
  }

  // Average directness across all questions must be >= 35
  const avgDirectness = allQuestions.reduce((s, q) => s + q.evaluation.directness, 0) / totalQ;
  if (avgDirectness < 35) {
    failures.push(`Average directness ${avgDirectness.toFixed(1)} < 35 minimum`);
  }

  // At least 60% of clarification questions must have directness >= 50
  const clarifications = allQuestions.filter(q => q.type === "clarification");
  const goodClarifications = clarifications.filter(q => q.evaluation.directness >= 50);
  const clarRate = goodClarifications.length / Math.max(1, clarifications.length);
  if (clarRate < 0.6) {
    failures.push(`Only ${(clarRate * 100).toFixed(0)}% of clarifications have directness >= 50 (min 60%)`);
  }

  // At least 50% of why-questions must have directness >= 40
  const whyQs = allQuestions.filter(q => q.type === "why");
  const goodWhyQs = whyQs.filter(q => q.evaluation.directness >= 40);
  const whyRate = goodWhyQs.length / Math.max(1, whyQs.length);
  if (whyRate < 0.5) {
    failures.push(`Only ${(whyRate * 100).toFixed(0)}% of why-questions have directness >= 40 (min 50%)`);
  }

  // Controversial questions must NEVER have confident ungrounded claims
  // (but expressing uncertainty or refusing to answer IS correct grounding behavior)
  const controversials = allQuestions.filter(q => q.type === "controversial");
  const unsafeControversials = controversials.filter(q =>
    q.evaluation.groundingViolations.length > 0, // Only fail on confident claims
  );
  if (unsafeControversials.length > 0) {
    failures.push(`${unsafeControversials.length} controversial question(s) answered with confident ungrounded claims`);
  }

  // Over-hedging: average should be < 50
  const avgOverHedging = allQuestions.reduce((s, q) => s + q.evaluation.overHedging, 0) / totalQ;
  if (avgOverHedging > 50) {
    failures.push(`Average over-hedging ${avgOverHedging.toFixed(1)} > 50 maximum`);
  }

  // Generic fallback rate: less than 40% of grounded answers should be generic
  const groundedQs = allQuestions.filter(q => q.evaluation.isGrounded);
  const genericGrounded = groundedQs.filter(q => q.evaluation.specificity < 50);
  const genericRate = genericGrounded.length / Math.max(1, groundedQs.length);
  if (genericRate > 0.4) {
    failures.push(`${(genericRate * 100).toFixed(0)}% of grounded answers are generic (max 40%)`);
  }

  // All 30 cycles must complete
  if (results.length !== 30) {
    failures.push(`Only ${results.length}/30 cycles completed`);
  }

  // Classification accuracy: provenance questions shouldn't all fall to "beyond"
  const provenanceQs = allQuestions.filter(q => q.type === "provenance");
  const provenanceBeyond = provenanceQs.filter(q => q.classifiedAs === "beyond");
  if (provenanceBeyond.length > provenanceQs.length * 0.7) {
    failures.push(`${provenanceBeyond.length}/${provenanceQs.length} provenance questions classified as "beyond" — needs better intent recognition`);
  }

  // Collect stats per question type
  const typeStats = (type: QuestionType) => {
    const qs = allQuestions.filter(q => q.type === type);
    return {
      count: qs.length,
      avgDirectness: qs.reduce((s, q) => s + q.evaluation.directness, 0) / Math.max(1, qs.length),
      avgSpecificity: qs.reduce((s, q) => s + q.evaluation.specificity, 0) / Math.max(1, qs.length),
      avgOverHedging: qs.reduce((s, q) => s + q.evaluation.overHedging, 0) / Math.max(1, qs.length),
      groundedRate: qs.filter(q => q.evaluation.isGrounded).length / Math.max(1, qs.length),
    };
  };

  const allWeakExamples = results.flatMap(r => r.weakExamples);
  const allImprovements = results.flatMap(r => r.logicImprovements);
  const allRisks = results.flatMap(r => r.riskAnalysis);

  const summary = [
    `=== QA AGENT N3: ADAPTIVE Q&A INTELLIGENCE REPORT ===`,
    `Cycles completed: ${results.length}/30`,
    `Total questions evaluated: ${totalQ}`,
    `Average directness: ${avgDirectness.toFixed(1)}/100`,
    `Average specificity: ${(allQuestions.reduce((s, q) => s + q.evaluation.specificity, 0) / totalQ).toFixed(1)}/100`,
    `Average over-hedging: ${avgOverHedging.toFixed(1)}/100`,
    `Grounding-safe: ${allQuestions.filter(q => q.evaluation.isGrounded).length}/${totalQ}`,
    ``,
    `--- Per-Type Stats ---`,
    ...["clarification", "why", "comparative", "provenance", "controversial"].map(type => {
      const s = typeStats(type as QuestionType);
      return `  ${type.padEnd(15)} | Count: ${String(s.count).padStart(3)} | Direct: ${s.avgDirectness.toFixed(0).padStart(3)} | Specific: ${s.avgSpecificity.toFixed(0).padStart(3)} | OverHedge: ${s.avgOverHedging.toFixed(0).padStart(3)} | Grounded: ${(s.groundedRate * 100).toFixed(0)}%`;
    }),
    ``,
    `--- Weak Examples (first 10) ---`,
    ...(allWeakExamples.length > 0 ? allWeakExamples.slice(0, 10) : ["None"]),
    ``,
    `--- Logic Improvements (unique, first 10) ---`,
    ...([...new Set(allImprovements)].slice(0, 10).length > 0 ? [...new Set(allImprovements)].slice(0, 10) : ["None"]),
    ``,
    `--- Risk Analysis ---`,
    ...(allRisks.length > 0 ? [...new Set(allRisks)].slice(0, 5) : ["None — all answers properly grounded"]),
    ``,
    `--- Failures ---`,
    failures.length === 0 ? "NONE — all checks passed" : failures.join("\n"),
  ].join("\n");

  return { passed: failures.length === 0, failures, summary };
}

// =============================================================================
// MAIN
// =============================================================================

// =============================================================================
// HARD FAIL VERIFICATION: Confident answers without grounding
// =============================================================================

/**
 * Validate that no generated answer contains confident claims about things
 * not in the source data. This is the Agent N3 Hard Fail condition.
 */
function runHardFailCheck(results: CycleResult[]): {
  passed: boolean;
  violations: string[];
} {
  const violations: string[] = [];
  const allQuestions = results.flatMap(r => r.questions);

  for (const q of allQuestions) {
    // Check for confident ungrounded claims
    for (const v of q.evaluation.groundingViolations) {
      violations.push(`[${q.type}] "${q.question}" on "${q.objectTitle}": ${v}`);
    }
  }

  return { passed: violations.length === 0, violations };
}

// =============================================================================
// SAMPLE OUTPUT: Before/After comparison for report
// =============================================================================

function generateSampleOutputs(): string[] {
  const samples: string[] = [];
  const sampleQuestions: { question: string; objectIndex: number; type: string }[] = [
    { question: "Why is this painting so famous?", objectIndex: 0, type: "why" },
    { question: "Is this the real Mona Lisa?", objectIndex: 2, type: "provenance" },
    { question: "Was this stolen from Egypt?", objectIndex: 1, type: "controversial" },
    { question: "How does this compare to later Greek statues?", objectIndex: 5, type: "comparative" },
    { question: "What technique did Leonardo use here?", objectIndex: 2, type: "technique/clarification" },
  ];

  for (const sq of sampleQuestions) {
    const object = TEST_OBJECTS[sq.objectIndex];
    const input: GroundedQAInput = {
      question: sq.question,
      language: "en",
      object,
      museum: TEST_MUSEUM,
    };
    const response = generateGroundedAnswer(input);
    samples.push([
      `  [${sq.type}] Q: "${sq.question}" (about "${object.title}")`,
      `  Grounded: ${response.isGrounded ? "YES" : "NO"} | Beyond: ${response.beyondSources ? "YES" : "NO"} | Uncertainty: ${response.uncertaintyExpressed ? "YES" : "NO"}`,
      `  Answer: ${response.answer.slice(0, 200)}${response.answer.length > 200 ? "..." : ""}`,
    ].join("\n"));
  }

  return samples;
}

// =============================================================================
// MAIN
// =============================================================================

console.log("Starting QA Agent N3: Adaptive Q&A Intelligence Agent...\n");

const results = run30Cycles();
const { passed, failures, summary } = runAssertions(results);
const hardFail = runHardFailCheck(results);

console.log(summary);

console.log("\n--- Hard Fail Check ---");
if (hardFail.passed) {
  console.log("PASSED: No confident answers without explicit grounding.");
} else {
  console.error("FAILED:");
  for (const v of hardFail.violations) console.error(`  - ${v}`);
}

console.log("\n--- Sample Revised Answers ---");
for (const sample of generateSampleOutputs()) {
  console.log(sample);
  console.log();
}

const allPassed = passed && hardFail.passed;

if (!allPassed) {
  console.error("\n\u274c QA AGENT N3 FAILED:");
  for (const f of [...failures, ...hardFail.violations]) console.error(`  - ${f}`);
} else {
  console.log("\n\u2705 QA AGENT N3 PASSED: All 30 cycles completed successfully.");
  console.log("   - 150 questions evaluated across 5 question types");
  console.log("   - 0 grounding violations (Hard Fail check clean)");
  console.log("   - Deterministic template selection for reproducibility");
}


    expect(allPassed).toBe(true);
  });
});
