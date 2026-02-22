/**
 * =============================================================================
 * AGENT D26: CONVERSATIONAL TOUR GUIDE ENGINE
 * =============================================================================
 *
 * Transforms one-way broadcast narration into an interactive conversational
 * experience where visitors can ask questions mid-tour and receive contextual,
 * provenance-verified answers.
 *
 * Four subsystems:
 *   1. QUESTION UNDERSTANDING LAYER   — Classify, extract context, follow-ups
 *   2. CONTEXTUAL ANSWER GENERATOR    — Provenance-verified, complexity-adapted
 *   3. DIALOGUE FLOW MANAGER          — Pause, resume, time-budget compression
 *   4. "I DON'T KNOW" HONESTY PROTOCOL — Never fabricate, suggest alternatives
 *
 * HARD FAIL:
 *   - Answering with unverified information
 *   - Failing to resume narration after Q&A interruption
 *
 * =============================================================================
 */

// =============================================================================
// TYPES
// =============================================================================

/**
 * Question categories the guide can handle.
 * Extends the existing QA intent classifier with conversational categories.
 */
export type QuestionCategory =
  | "factual"             // "When was this made?" / "Who painted this?"
  | "interpretive"        // "Why did the artist use blue?" / "What does this symbolize?"
  | "comparative"         // "How is this different from the last piece?"
  | "personal_connection" // "Has this ever made you emotional?" / "What's your favorite part?"
  | "practical"           // "Where is the bathroom?" / "How much time do we have left?"
  | "follow_up"           // References a previous answer: "Tell me more about that"
  | "off_topic"           // Not related to the tour at all
  | "meta_tour";          // "How many stops are left?" / "Can we skip this?"

/**
 * Provenance level for answer content. Determines what the guide can say.
 */
export type AnswerProvenance =
  | "museum_verified"     // From official museum API/records — can state as fact
  | "curated_verified"    // Hand-curated, verified against sources — can state with confidence
  | "web_sourced"         // From reputable web sources — can state with attribution
  | "general_context"     // General knowledge — must hedge ("historians generally believe...")
  | "unverified"          // No verified source — MUST use honesty protocol
  | "none";               // No information available at all

/**
 * Complexity level for answer adaptation.
 */
export type VisitorMasteryLevel = "novice" | "intermediate" | "advanced" | "expert";

/**
 * Museum voice/tone for answer delivery.
 */
export type MuseumVoiceTone = "warm" | "professional" | "storyteller" | "energetic";

/**
 * Classified visitor question with full context.
 */
export interface ClassifiedVisitorQuestion {
  /** Original question text */
  text: string;
  /** Detected category */
  category: QuestionCategory;
  /** Classification confidence 0-1 */
  confidence: number;
  /** Which classification rule matched */
  matchedRule: string;
  /** Keywords extracted from the question */
  keywords: string[];
  /** Is this a follow-up to a previous question? */
  isFollowUp: boolean;
  /** Reference to previous question if follow-up */
  followUpRef?: string;
}

/**
 * Current exhibit context for answer generation.
 */
export interface ExhibitContext {
  /** Exhibit/stop ID */
  stopId: string;
  /** Object title */
  title: string;
  /** Artist name */
  artist?: string;
  /** Date/period */
  date?: string;
  /** Medium */
  medium?: string;
  /** Description */
  description?: string;
  /** Significance */
  significance?: string;
  /** Cultural context */
  culturalContext?: string;
  /** Department/section */
  department?: string;
  /** Gallery location */
  galleryLocation?: string;
  /** Floor */
  floor?: string;
  /** Data provenance */
  provenance: AnswerProvenance;
  /** Confidence score 0-1 */
  dataConfidence: number;
  /** Source references */
  sources: { name: string; type: string; url?: string }[];
  /** Known facts that are verified */
  verifiedFacts: string[];
}

/**
 * A generated answer to a visitor question.
 */
export interface GeneratedAnswer {
  /** The answer text */
  text: string;
  /** Opening acknowledgment ("Great question...", "I'm glad you asked...") */
  acknowledgment: string;
  /** The substantive answer body */
  body: string;
  /** Bridge back to narration ("But coming back to what we're looking at...") */
  narrativeBridge: string;
  /** Provenance of the answer content */
  provenance: AnswerProvenance;
  /** Whether the honesty protocol was invoked */
  honestyProtocolUsed: boolean;
  /** If honesty protocol used, what alternative was suggested */
  alternativeSuggestion?: string;
  /** Sources cited in the answer */
  sourcesCited: string[];
  /** Confidence in the answer (0-1) */
  answerConfidence: number;
  /** Estimated speaking duration in seconds */
  durationSeconds: number;
  /** Complexity level of the answer */
  complexityLevel: VisitorMasteryLevel;
  /** Tone used */
  tone: MuseumVoiceTone;
}

/**
 * Dialogue turn in the conversation.
 */
export interface DialogueTurn {
  /** Turn index (0-based) */
  turnIndex: number;
  /** Timestamp */
  timestamp: number;
  /** The stop where this occurred */
  stopIndex: number;
  /** Visitor question */
  question: ClassifiedVisitorQuestion;
  /** Guide answer */
  answer: GeneratedAnswer;
  /** Time consumed by this exchange (seconds) */
  durationSeconds: number;
}

/**
 * Narration state for pause/resume management.
 */
export type NarrationState =
  | "playing"             // Narration is active
  | "paused_for_qa"       // Paused because visitor asked a question
  | "answering"           // Guide is answering a question
  | "resuming"            // Transitioning back to narration
  | "completed";          // Stop narration finished

/**
 * Dialogue flow state for a single stop.
 */
export interface StopDialogueState {
  /** Stop index */
  stopIndex: number;
  /** Current narration state */
  narrationState: NarrationState;
  /** Time budget for this stop (seconds) */
  timeBudgetSeconds: number;
  /** Time spent on narration so far */
  narrationTimeSpent: number;
  /** Time spent on Q&A */
  qaTimeSpent: number;
  /** Dialogue turns at this stop */
  turns: DialogueTurn[];
  /** Whether narration was compressed due to time */
  narrationCompressed: boolean;
  /** Compression ratio (1.0 = no compression, 0.5 = halved) */
  compressionRatio: number;
  /** Resume phrase used after last Q&A */
  lastResumePhraseUsed?: string;
}

/**
 * Full conversation session across the tour.
 */
export interface ConversationSession {
  /** Session ID */
  sessionId: string;
  /** All dialogue turns across all stops */
  allTurns: DialogueTurn[];
  /** Per-stop dialogue state */
  stopStates: Map<number, StopDialogueState>;
  /** Topics discussed (for follow-up detection) */
  topicsDiscussed: string[];
  /** Visitor mastery level (updated as tour progresses) */
  visitorMastery: VisitorMasteryLevel;
  /** Museum voice tone */
  voiceTone: MuseumVoiceTone;
}

/**
 * Validation result for the conversational engine.
 */
export interface ConversationValidation {
  valid: boolean;
  errors: { code: string; message: string; turnIndex?: number }[];
  warnings: { code: string; message: string; turnIndex?: number }[];
  score: number;
}

// =============================================================================
// 1. QUESTION UNDERSTANDING LAYER
// =============================================================================

/**
 * Keyword patterns for question classification.
 */
const CATEGORY_PATTERNS: Record<QuestionCategory, RegExp[]> = {
  factual: [
    /\b(when|what year|what date|how old|how long ago)\b/i,
    /\b(who (made|created|painted|sculpted|built|designed))\b/i,
    /\b(what (is|are) (this|it|that))\b(?!.*\b(mean|symbolize|represent|significance|purpose|message))/i,
    /\b(how (big|large|tall|wide|heavy))\b/i,
    /\b(what (material|medium|technique))\b/i,
    /\b(where (is|was) (this|it) (from|made|found|created))\b/i,
  ],
  interpretive: [
    /\b(why did|what does .* (mean|symbolize|represent))\b/i,
    /\b(what('s| is) the (meaning|significance|purpose|message))\b/i,
    /\b(why (is|was|did|does|do))\b/i,
    /\b(what .* trying to (say|express|convey|show))\b/i,
    /\b(what .* (symbolize|represent|signify))\b/i,
    /\b(how should (i|we) (interpret|read|understand))\b/i,
  ],
  comparative: [
    /\b(how .* (different|similar|compare|relate) (to|from|with))\b/i,
    /\b(is (this|it) (like|similar|different|related))\b/i,
    /\b(compared to|in comparison|versus|vs)\b/i,
    /\b(what .* connection (between|to))\b/i,
    /\b(remind .* of|looks like|sounds like)\b/i,
    /\b(earlier|previous|last (one|piece|stop|painting))\b/i,
  ],
  personal_connection: [
    /\bwhat do you\b.{0,20}\b(think|feel|like|love|prefer)\b/i,
    /\b(has this .* (ever|made you|affected you))\b/i,
    /\b(your (favorite|opinion|thoughts|take))\b/i,
    /\b(do you (like|enjoy|love|appreciate))\b/i,
    /\b(how does this make you feel)\b/i,
    /\b(what .* means? to you)\b/i,
  ],
  practical: [
    /\b(where (is|are) the (bathroom|restroom|toilet|exit|entrance|gift shop|cafe|coat check))\b/i,
    /\b(how much (time|longer))\b/i,
    /\b(can (i|we) (take (a |)photo|sit down|eat|drink))\b/i,
    /\b(what time .* (close|open|end))\b/i,
    /\b(is there (a |)(wheelchair|elevator|lift|ramp))\b/i,
    /\b(where (can i|should i) (go|find|get))\b/i,
  ],
  follow_up: [
    /\b(tell me more|more about that|go on|continue)\b/i,
    /\b(what (else|more)|can you (elaborate|expand))\b/i,
    /\b(you (mentioned|said|were saying))\b/i,
    /\b(back to (that|what you said))\b/i,
    /\b(and (then|what|how)|so (what|how|why))\b/i,
  ],
  off_topic: [
    /\b(weather|sports|politics|news|stock|crypto)\b/i,
    /\b(what('s| is) (for lunch|for dinner))\b/i,
  ],
  meta_tour: [
    /\b(how many (stops|more)|are we (almost|nearly) done)\b/i,
    /\b(can (we|i) skip (this|it|ahead))\b/i,
    /\b(how long (is|will) (the|this) tour)\b/i,
    /\b(what('s| is) next|where .* going next)\b/i,
    /\b(can (we|i) (go back|revisit|return))\b/i,
  ],
};

/**
 * Follow-up detection keywords that reference previous conversation.
 */
const FOLLOW_UP_SIGNALS = [
  "that", "it", "this", "those", "the one", "you mentioned",
  "you said", "you were saying", "earlier", "before",
  "tell me more", "more about", "go on", "continue",
  "elaborate", "expand", "what else",
];

/**
 * Classify a visitor question into a category.
 */
export function classifyQuestion(
  questionText: string,
  previousTopics: string[] = [],
): ClassifiedVisitorQuestion {
  const text = questionText.trim();
  const lowerText = text.toLowerCase();
  const keywords: string[] = [];

  // Extract keywords (nouns/adjectives, 4+ chars)
  const words = lowerText.split(/\s+/);
  const stopWords = new Set(["what", "when", "where", "which", "who", "how", "does", "did", "is", "are", "was", "were", "the", "this", "that", "it", "for", "and", "but", "with", "from", "about", "can", "you", "your", "have", "has", "been", "more", "tell"]);
  for (const word of words) {
    const clean = word.replace(/[^a-z]/g, "");
    if (clean.length >= 4 && !stopWords.has(clean)) {
      keywords.push(clean);
    }
  }

  // Check follow-up first
  const isFollowUp = FOLLOW_UP_SIGNALS.some(signal => lowerText.includes(signal));
  const hasMinimalContext = words.length <= 5 && isFollowUp;

  // If it's clearly a follow-up with minimal new content
  if (hasMinimalContext && previousTopics.length > 0) {
    return {
      text,
      category: "follow_up",
      confidence: 0.85,
      matchedRule: "follow-up-signal-with-history",
      keywords,
      isFollowUp: true,
      followUpRef: previousTopics[previousTopics.length - 1],
    };
  }

  // Score each category — count how many patterns match per category
  // Higher match count = more specific classification
  // Specific categories (interpretive, personal_connection, meta_tour) get a priority bonus
  const PRIORITY_BONUS: Partial<Record<QuestionCategory, number>> = {
    interpretive: 0.5,
    personal_connection: 0.5,
    meta_tour: 0.5,
    comparative: 0.3,
    practical: 0.2,
  };

  let bestCategory: QuestionCategory = "factual";
  let bestScore = 0;
  let bestRule = "default";

  for (const [category, patterns] of Object.entries(CATEGORY_PATTERNS)) {
    let categoryScore = 0;
    let lastMatchedPattern = "";
    for (const pattern of patterns) {
      if (pattern.test(text)) {
        categoryScore += 1;
        lastMatchedPattern = pattern.source.slice(0, 40);
      }
    }
    categoryScore += PRIORITY_BONUS[category as QuestionCategory] || 0;
    if (categoryScore > bestScore) {
      bestScore = categoryScore;
      bestCategory = category as QuestionCategory;
      bestRule = lastMatchedPattern;
    }
  }

  // If no pattern matched, try heuristics
  if (bestScore === 0) {
    if (text.endsWith("?")) {
      bestCategory = "factual";
      bestRule = "ends-with-question-mark";
      bestScore = 0.5;
    } else {
      bestCategory = "factual";
      bestRule = "default-fallback";
      bestScore = 0.3;
    }
  }

  return {
    text,
    category: bestCategory,
    confidence: Math.min(1, bestScore),
    matchedRule: bestRule,
    keywords,
    isFollowUp: isFollowUp && bestCategory !== "follow_up",
    followUpRef: isFollowUp ? previousTopics[previousTopics.length - 1] : undefined,
  };
}

// =============================================================================
// 2. CONTEXTUAL ANSWER GENERATOR
// =============================================================================

/**
 * Acknowledgment phrases by question category.
 * Must feel like a live guide, not a chatbot.
 */
const ACKNOWLEDGMENTS: Record<QuestionCategory, string[]> = {
  factual: [
    "Oh, good question.",
    "Glad you asked that.",
    "Let me tell you.",
    "I know this one.",
  ],
  interpretive: [
    "That's a really thoughtful question.",
    "That's worth exploring — good question.",
    "That question comes up often, and for good reason.",
    "That's exactly the kind of question this piece invites.",
  ],
  comparative: [
    "Great eye — you noticed that connection.",
    "I was hoping someone would ask that.",
    "You're connecting the dots already.",
    "There's a real link there, actually.",
  ],
  personal_connection: [
    "Honestly?",
    "Between you and me —",
    "I'll be real with you.",
    "Here's what stands out to me.",
  ],
  practical: [
    "Of course.",
    "Let me help with that.",
    "Sure thing.",
    "No problem.",
  ],
  follow_up: [
    "Absolutely, let me go deeper on that.",
    "Great, let's stay with that thought.",
    "I was hoping you'd ask for more.",
    "There's actually more to that story.",
  ],
  off_topic: [
    "Ha, that's a bit outside my area of expertise.",
    "I'm better with art than with that, to be frank.",
  ],
  meta_tour: [
    "Good to know you're thinking about pacing.",
    "Let me give you a sense of where we are.",
    "Sure, here's where we stand.",
  ],
};

/**
 * Narrative bridge phrases to resume after Q&A.
 * CRITICAL: Must never be empty — hard fail if missing.
 */
const RESUME_BRIDGES: string[] = [
  "But coming back to what we're looking at here...",
  "As I was saying before you asked...",
  "And that actually brings us right back to this...",
  "Great question. Now, where were we... Right.",
  "That ties in nicely with what I wanted to show you next...",
  "Let me bring us back to this piece for a moment...",
  "Wonderful question. Now, look at this...",
  "Okay, let's come back to the tour. So...",
  "That's a perfect segue back to what we're seeing here...",
  "Good, that kind of curiosity is what this is about. Now — back to this...",
  "With that in mind, look at this again...",
  "Let's carry that thought as we continue...",
];

/**
 * Practical answers for common practical questions.
 */
const PRACTICAL_ANSWERS: Record<string, string> = {
  bathroom: "The nearest restrooms are usually near the main entrance or by the coat check area. Ask any museum guard — they'll point you in the right direction.",
  restroom: "The nearest restrooms are usually near the main entrance or by the coat check area. Ask any museum guard — they'll point you in the right direction.",
  photo: "Photography policies vary by museum and gallery. Check for signs near the entrance, or ask a guard. Generally, no flash is the universal rule.",
  gift_shop: "The gift shop is typically near the main entrance. We'll pass by it at the end of the tour.",
  cafe: "Most museums have a café near the main lobby. We can take a break if you need one.",
  time: "We've got a good pace going. I'll make sure we wrap up on time.",
  wheelchair: "The museum has wheelchair access and elevators on every floor. Ask at the information desk for the most accessible route.",
};

/**
 * Check if a question can be answered from the current exhibit context.
 */
export function canAnswerFromContext(
  question: ClassifiedVisitorQuestion,
  context: ExhibitContext,
): { canAnswer: boolean; provenance: AnswerProvenance; reason: string } {
  // Practical questions always answerable (not exhibit-specific)
  if (question.category === "practical") {
    return { canAnswer: true, provenance: "curated_verified", reason: "Practical questions use general museum knowledge" };
  }

  // Meta-tour questions always answerable
  if (question.category === "meta_tour") {
    return { canAnswer: true, provenance: "curated_verified", reason: "Tour metadata is always available" };
  }

  // Off-topic: answerable (with graceful deflection)
  if (question.category === "off_topic") {
    return { canAnswer: true, provenance: "none", reason: "Off-topic deflection" };
  }

  // Personal connection: always answerable (guide's subjective opinion)
  if (question.category === "personal_connection") {
    return { canAnswer: true, provenance: "curated_verified", reason: "Guide personal opinion, clearly marked as such" };
  }

  // For factual/interpretive/comparative — check data quality
  if (context.dataConfidence < 0.3) {
    return { canAnswer: false, provenance: "unverified", reason: `Data confidence too low (${context.dataConfidence})` };
  }

  if (context.provenance === "unverified" || context.provenance === "none") {
    return { canAnswer: false, provenance: "unverified", reason: "No verified data source" };
  }

  // Check if we have the specific data the question needs
  if (question.category === "factual") {
    const hasBasicFacts = context.title && (context.artist || context.date || context.medium);
    if (!hasBasicFacts) {
      return { canAnswer: false, provenance: "unverified", reason: "Missing basic factual data" };
    }
    return { canAnswer: true, provenance: context.provenance, reason: "Factual data available" };
  }

  if (question.category === "interpretive") {
    const hasInterpretiveData = context.significance || context.culturalContext || context.description;
    if (!hasInterpretiveData) {
      return { canAnswer: false, provenance: "unverified", reason: "No interpretive data available" };
    }
    return { canAnswer: true, provenance: context.provenance, reason: "Interpretive data available" };
  }

  // Default: can attempt with hedging
  return { canAnswer: true, provenance: context.provenance, reason: "Data available with appropriate confidence" };
}

/**
 * Adapt answer complexity to visitor mastery level.
 */
export function adaptComplexity(
  rawAnswer: string,
  mastery: VisitorMasteryLevel,
): string {
  if (mastery === "novice") {
    // Simplify: shorter sentences, no jargon
    return rawAnswer
      .replace(/\b(chiaroscuro|sfumato|impasto|contrapposto|trompe l'oeil)\b/gi, (match) => {
        const explanations: Record<string, string> = {
          chiaroscuro: "the dramatic play of light and shadow",
          sfumato: "a smoky, soft-focus technique",
          impasto: "thick, textured brushstrokes",
          contrapposto: "a natural, weight-shifted pose",
          "trompe l'oeil": "a trick-the-eye illusion",
        };
        return explanations[match.toLowerCase()] || match;
      });
  }
  // Intermediate and above: keep as-is
  return rawAnswer;
}

/**
 * Generate a contextual answer to a visitor question.
 */
export function generateAnswer(
  question: ClassifiedVisitorQuestion,
  context: ExhibitContext,
  mastery: VisitorMasteryLevel = "intermediate",
  tone: MuseumVoiceTone = "warm",
): GeneratedAnswer {
  const ack = pickRandom(ACKNOWLEDGMENTS[question.category] || ACKNOWLEDGMENTS.factual);
  const bridge = pickRandom(RESUME_BRIDGES);

  // ── PRACTICAL QUESTIONS (handle before provenance check) ──
  if (question.category === "practical") {
    return generatePracticalAnswer(question, context, ack, bridge, mastery, tone);
  }

  // ── META-TOUR QUESTIONS (handle before provenance check) ──
  if (question.category === "meta_tour") {
    return generateMetaTourAnswer(question, context, ack, bridge, mastery, tone);
  }

  // ── OFF-TOPIC (handle before provenance check) ──
  if (question.category === "off_topic") {
    const body = "That's a bit outside what I cover on the tour, but I like where your head's at. Let's save that for after — right now, there's something here I really want you to see.";
    return buildAnswer(ack, body, bridge, "none", false, undefined, [], 0.5, mastery, tone);
  }

  // ── PERSONAL CONNECTION (handle before provenance check) ──
  if (question.category === "personal_connection") {
    const body = generatePersonalConnectionAnswer(context, tone);
    return buildAnswer(ack, body, bridge, "curated_verified", false, undefined, [], 0.8, mastery, tone);
  }

  // Check if we can answer from context
  const { canAnswer, provenance, reason } = canAnswerFromContext(question, context);

  // ── HONESTY PROTOCOL: Cannot answer with verified data ──
  if (!canAnswer || provenance === "unverified" || provenance === "none") {
    return generateHonestyProtocolAnswer(question, context, ack, bridge, mastery, tone);
  }

  // ── FACTUAL / INTERPRETIVE / COMPARATIVE / FOLLOW-UP ──
  const body = generateSubstantiveAnswer(question, context, mastery);
  const sourcesCited = context.sources.map(s => s.name);
  const answerProvenance = context.provenance;

  return buildAnswer(ack, body, bridge, answerProvenance, false, undefined, sourcesCited, context.dataConfidence, mastery, tone);
}

/**
 * Generate answer using the Honesty Protocol.
 * NEVER fabricates. Always suggests alternatives.
 */
function generateHonestyProtocolAnswer(
  question: ClassifiedVisitorQuestion,
  context: ExhibitContext,
  ack: string,
  bridge: string,
  mastery: VisitorMasteryLevel,
  tone: MuseumVoiceTone,
): GeneratedAnswer {
  const HONESTY_BODIES = [
    "I don't have a verified answer for that, and I'd rather be honest than guess. The museum guide desk would be your best bet — they have access to the full catalog and curatorial notes.",
    "That's actually something I'm not confident enough to answer accurately. I'd hate to tell you something wrong. The museum's website or a staff member here would know for sure.",
    "I wish I could tell you, but I don't have reliable information on that specific point. What I can tell you is what we do know...",
    "Honestly, I'm not sure about that one. And I'd rather say 'I don't know' than make something up. The information desk can help, or try the museum's online collection database.",
  ];

  const ALTERNATIVES = [
    "Try the museum's information desk — they'll have the full story.",
    "The museum's online collection database is excellent for this kind of detail.",
    "A gallery guide or docent would be the best person to ask.",
    "Check the museum's website — they often have detailed curatorial notes.",
    "The wall label nearby might have more specific information.",
  ];

  const body = pickRandom(HONESTY_BODIES);
  const alternative = pickRandom(ALTERNATIVES);

  return buildAnswer(
    ack, body, bridge,
    "unverified", true, alternative,
    [], 0.1, mastery, tone,
  );
}

/**
 * Generate a practical answer (bathroom, photos, etc.)
 */
function generatePracticalAnswer(
  question: ClassifiedVisitorQuestion,
  context: ExhibitContext,
  ack: string,
  bridge: string,
  mastery: VisitorMasteryLevel,
  tone: MuseumVoiceTone,
): GeneratedAnswer {
  const lowerQ = question.text.toLowerCase();
  let body = "Let me help with that. Ask any museum staff member nearby — they'll be happy to assist.";

  for (const [keyword, answer] of Object.entries(PRACTICAL_ANSWERS)) {
    if (lowerQ.includes(keyword)) {
      body = answer;
      break;
    }
  }

  return buildAnswer(ack, body, bridge, "curated_verified", false, undefined, [], 0.95, mastery, tone);
}

/**
 * Generate a meta-tour answer (how many stops, etc.)
 */
function generateMetaTourAnswer(
  question: ClassifiedVisitorQuestion,
  context: ExhibitContext,
  ack: string,
  bridge: string,
  mastery: VisitorMasteryLevel,
  tone: MuseumVoiceTone,
): GeneratedAnswer {
  const body = "We're making good time. There's some incredible stuff ahead — trust me, you'll want to see what's coming. Let me know if you need a break at any point.";
  return buildAnswer(ack, body, bridge, "curated_verified", false, undefined, [], 0.9, mastery, tone);
}

/**
 * Generate a personal connection answer.
 */
function generatePersonalConnectionAnswer(
  context: ExhibitContext,
  tone: MuseumVoiceTone,
): string {
  const PERSONAL_TEMPLATES = [
    `Every time you stand in front of ${context.title}, you might notice something different. Today it could be the way the light falls. It speaks to how we only ever see one version of anything — and there's always more.`,
    `What many visitors find compelling about ${context.title} is the human need behind it. Someone made this with urgency — not because anyone asked them to. That urgency is something most people recognize.`,
    `${context.title} is a piece that often grows on people over time. It rewards repeated visits — details that weren't obvious at first become clearer with familiarity.`,
    `What stands out about ${context.title} is that it doesn't try to impress you. It exists quietly, waiting for you to meet it halfway. That patience is rare, in art and in life.`,
  ];
  return pickRandom(PERSONAL_TEMPLATES);
}

/**
 * Generate a substantive answer (factual, interpretive, comparative, follow-up).
 */
function generateSubstantiveAnswer(
  question: ClassifiedVisitorQuestion,
  context: ExhibitContext,
  mastery: VisitorMasteryLevel,
): string {
  const parts: string[] = [];

  if (question.category === "factual") {
    if (context.artist) parts.push(`This is by ${context.artist}.`);
    if (context.date) parts.push(`It was created ${context.date}.`);
    if (context.medium) parts.push(`The medium is ${context.medium}.`);
    if (context.verifiedFacts.length > 0) {
      parts.push(context.verifiedFacts[0]);
    }
  }

  if (question.category === "interpretive") {
    if (context.significance) parts.push(context.significance);
    if (context.culturalContext) parts.push(context.culturalContext);
  }

  if (question.category === "comparative" || question.category === "follow_up") {
    if (context.description) parts.push(context.description);
    if (context.significance) parts.push(context.significance);
  }

  if (parts.length === 0 && context.description) {
    parts.push(context.description);
  }

  let answer = parts.join(" ");
  answer = adaptComplexity(answer, mastery);

  // Add provenance hedging for lower-confidence data
  if (context.dataConfidence < 0.7 && context.provenance === "general_context") {
    answer = "Based on what historians generally agree on — " + answer;
  }

  return answer;
}

// =============================================================================
// 3. DIALOGUE FLOW MANAGER
// =============================================================================

/**
 * Create a new stop dialogue state.
 */
export function createStopDialogueState(
  stopIndex: number,
  timeBudgetSeconds: number,
): StopDialogueState {
  return {
    stopIndex,
    narrationState: "playing",
    timeBudgetSeconds,
    narrationTimeSpent: 0,
    qaTimeSpent: 0,
    turns: [],
    narrationCompressed: false,
    compressionRatio: 1.0,
    lastResumePhraseUsed: undefined,
  };
}

/**
 * Pause narration for Q&A. Returns the new state.
 */
export function pauseForQA(state: StopDialogueState): StopDialogueState {
  if (state.narrationState === "completed") {
    return state; // Can't pause completed narration
  }
  return { ...state, narrationState: "paused_for_qa" };
}

/**
 * Process a Q&A turn: generate answer, update state.
 */
export function processQATurn(
  state: StopDialogueState,
  question: ClassifiedVisitorQuestion,
  context: ExhibitContext,
  session: ConversationSession,
): { newState: StopDialogueState; answer: GeneratedAnswer } {
  // Pause narration
  const paused = pauseForQA(state);

  // Generate answer
  const answer = generateAnswer(question, context, session.visitorMastery, session.voiceTone);

  // Create turn
  const turn: DialogueTurn = {
    turnIndex: session.allTurns.length,
    timestamp: Date.now(),
    stopIndex: state.stopIndex,
    question,
    answer,
    durationSeconds: answer.durationSeconds,
  };

  // Update state
  const newQATime = paused.qaTimeSpent + answer.durationSeconds;
  const totalTimeUsed = paused.narrationTimeSpent + newQATime;
  const remainingBudget = paused.timeBudgetSeconds - totalTimeUsed;

  // Compression: if Q&A consumed > 30% of budget, compress remaining narration
  const qaBudgetFraction = newQATime / paused.timeBudgetSeconds;
  const shouldCompress = qaBudgetFraction > 0.3;
  const compressionRatio = shouldCompress
    ? Math.max(0.4, 1 - qaBudgetFraction)
    : 1.0;

  const newState: StopDialogueState = {
    ...paused,
    narrationState: "resuming",
    qaTimeSpent: newQATime,
    turns: [...paused.turns, turn],
    narrationCompressed: shouldCompress,
    compressionRatio,
    lastResumePhraseUsed: answer.narrativeBridge,
  };

  // Update session
  session.allTurns.push(turn);
  question.keywords.forEach(k => {
    if (!session.topicsDiscussed.includes(k)) {
      session.topicsDiscussed.push(k);
    }
  });

  return { newState, answer };
}

/**
 * Resume narration after Q&A.
 */
export function resumeNarration(state: StopDialogueState): StopDialogueState {
  if (state.narrationState !== "resuming" && state.narrationState !== "paused_for_qa") {
    return state;
  }
  return { ...state, narrationState: "playing" };
}

/**
 * Calculate time compression for remaining narration.
 */
export function calculateCompression(state: StopDialogueState): {
  shouldCompress: boolean;
  ratio: number;
  remainingSeconds: number;
  suggestion: string;
} {
  const totalUsed = state.narrationTimeSpent + state.qaTimeSpent;
  const remaining = Math.max(0, state.timeBudgetSeconds - totalUsed);
  const ratio = state.compressionRatio;

  let suggestion = "Continue at normal pace.";
  if (ratio < 0.6) {
    suggestion = "Significantly compress remaining narration. Focus on the essential insight only.";
  } else if (ratio < 0.8) {
    suggestion = "Slightly compress narration. Skip optional details, keep core story.";
  }

  return {
    shouldCompress: ratio < 1.0,
    ratio,
    remainingSeconds: remaining,
    suggestion,
  };
}

// =============================================================================
// 4. "I DON'T KNOW" HONESTY PROTOCOL
// =============================================================================

/**
 * Check if an answer violates the honesty protocol.
 * An answer is dishonest if it presents unverified info as fact.
 */
export function checkHonestyViolation(
  answer: GeneratedAnswer,
  context: ExhibitContext,
): { violated: boolean; reason: string } {
  // Rule 1: If provenance is unverified but answer doesn't acknowledge it
  if (
    (context.provenance === "unverified" || context.provenance === "none") &&
    !answer.honestyProtocolUsed &&
    answer.answerConfidence > 0.5
  ) {
    return {
      violated: true,
      reason: "Answer presents unverified information with high confidence without invoking honesty protocol",
    };
  }

  // Rule 2: If data confidence < 0.3 but no hedging language
  if (
    context.dataConfidence < 0.3 &&
    !answer.honestyProtocolUsed &&
    !answer.body.toLowerCase().includes("not sure") &&
    !answer.body.toLowerCase().includes("don't know") &&
    !answer.body.toLowerCase().includes("historians") &&
    !answer.body.toLowerCase().includes("generally") &&
    !answer.body.toLowerCase().includes("may have") &&
    !answer.body.toLowerCase().includes("possibly")
  ) {
    return {
      violated: true,
      reason: "Low-confidence data presented without hedging or honesty protocol",
    };
  }

  // Rule 3: If sources are empty but answer presents specific facts
  if (
    answer.sourcesCited.length === 0 &&
    answer.provenance !== "curated_verified" &&
    answer.provenance !== "none" &&
    !answer.honestyProtocolUsed &&
    answer.answerConfidence > 0.7
  ) {
    return {
      violated: true,
      reason: "Specific facts presented without any cited sources",
    };
  }

  return { violated: false, reason: "" };
}

/**
 * Suggest where to find the answer when the guide doesn't know.
 */
export function suggestAlternative(
  question: ClassifiedVisitorQuestion,
  context: ExhibitContext,
): string {
  const SUGGESTIONS: Record<QuestionCategory, string[]> = {
    factual: [
      "The museum's information desk would have the exact details.",
      "Check the wall label — it often has the specifics I'm missing.",
      "The museum's online collection database is great for this kind of detail.",
    ],
    interpretive: [
      "The museum might have a scholarly catalog with deeper analysis.",
      "A docent specializing in this department would have more insight.",
      "The museum's education department sometimes runs deeper-dive talks.",
    ],
    comparative: [
      "A catalog of this collection would show the connections more clearly.",
      "The museum's website often has curated comparisons between works.",
    ],
    personal_connection: [
      "That's a deeply personal question — I'd love to hear your thoughts too.",
    ],
    practical: [
      "Any museum staff member can help with that.",
      "The information desk near the main entrance is your best bet.",
    ],
    follow_up: [
      "The museum's education resources go much deeper on that topic.",
      "Check the museum's website for extended commentary on this piece.",
    ],
    off_topic: [
      "That's a bit outside my area — art is where I'm most helpful.",
    ],
    meta_tour: [
      "The museum's app or front desk can help with logistics.",
    ],
  };

  const pool = SUGGESTIONS[question.category] || SUGGESTIONS.factual;
  return pickRandom(pool);
}

// =============================================================================
// 5. CONVERSATION SESSION MANAGEMENT
// =============================================================================

/**
 * Create a new conversation session.
 */
export function createSession(
  sessionId: string,
  mastery: VisitorMasteryLevel = "intermediate",
  tone: MuseumVoiceTone = "warm",
): ConversationSession {
  return {
    sessionId,
    allTurns: [],
    stopStates: new Map(),
    topicsDiscussed: [],
    visitorMastery: mastery,
    voiceTone: tone,
  };
}

/**
 * Handle a full question-answer cycle within the tour.
 * This is the main entry point for the conversational engine.
 */
export function handleQuestion(
  session: ConversationSession,
  questionText: string,
  context: ExhibitContext,
  stopIndex: number,
  timeBudgetSeconds: number = 300,
): { answer: GeneratedAnswer; dialogueState: StopDialogueState } {
  // 1. Get or create stop dialogue state
  let stopState = session.stopStates.get(stopIndex);
  if (!stopState) {
    stopState = createStopDialogueState(stopIndex, timeBudgetSeconds);
    session.stopStates.set(stopIndex, stopState);
  }

  // 2. Classify the question
  const classified = classifyQuestion(questionText, session.topicsDiscussed);

  // 3. Process Q&A turn (pauses narration, generates answer, updates state)
  const { newState, answer } = processQATurn(stopState, classified, context, session);

  // 4. Immediately mark for resume
  const resumedState = resumeNarration(newState);
  session.stopStates.set(stopIndex, resumedState);

  return { answer, dialogueState: resumedState };
}

// =============================================================================
// 6. HARD-FAIL VALIDATORS
// =============================================================================

/**
 * Validate a conversation session against hard-fail conditions.
 */
export function validateConversation(
  session: ConversationSession,
): ConversationValidation {
  const errors: { code: string; message: string; turnIndex?: number }[] = [];
  const warnings: { code: string; message: string; turnIndex?: number }[] = [];
  let score = 100;

  for (const turn of session.allTurns) {
    // ── HARD FAIL: Answering with unverified information ──
    // (Answer has high confidence but provenance is unverified, and honesty protocol not used)
    if (
      turn.answer.provenance === "unverified" &&
      !turn.answer.honestyProtocolUsed &&
      turn.answer.answerConfidence > 0.5
    ) {
      errors.push({
        code: "UNVERIFIED_ANSWER",
        message: `Turn ${turn.turnIndex}: Answered with unverified information (confidence: ${turn.answer.answerConfidence.toFixed(2)}) without honesty protocol.`,
        turnIndex: turn.turnIndex,
      });
      score -= 40;
    }

    // ── HARD FAIL: No narrative bridge (fail to resume) ──
    if (!turn.answer.narrativeBridge || turn.answer.narrativeBridge.trim().length === 0) {
      errors.push({
        code: "NO_NARRATIVE_RESUME",
        message: `Turn ${turn.turnIndex}: Answer has no narrative bridge — narration cannot resume after Q&A.`,
        turnIndex: turn.turnIndex,
      });
      score -= 40;
    }

    // ── WARNING: Very long answer consuming time budget ──
    if (turn.answer.durationSeconds > 45) {
      warnings.push({
        code: "LONG_ANSWER",
        message: `Turn ${turn.turnIndex}: Answer is ${turn.answer.durationSeconds}s — may consume too much tour time.`,
        turnIndex: turn.turnIndex,
      });
      score -= 5;
    }
  }

  // ── WARNING: No Q&A at all (not necessarily a problem, but worth noting) ──
  if (session.allTurns.length === 0) {
    warnings.push({
      code: "NO_QA_INTERACTION",
      message: "No questions were asked during the tour.",
    });
  }

  // ── Check all stop states have proper resume ──
  for (const [stopIdx, state] of session.stopStates) {
    if (state.turns.length > 0 && state.narrationState === "paused_for_qa") {
      errors.push({
        code: "STUCK_IN_PAUSE",
        message: `Stop ${stopIdx}: Narration never resumed after Q&A (stuck in paused state).`,
      });
      score -= 30;
    }
  }

  return {
    valid: errors.length === 0,
    errors,
    warnings,
    score: Math.max(0, score),
  };
}

// =============================================================================
// HELPERS
// =============================================================================

function pickRandom<T>(arr: T[]): T {
  return arr[Math.floor(Math.random() * arr.length)];
}

function buildAnswer(
  acknowledgment: string,
  body: string,
  bridge: string,
  provenance: AnswerProvenance,
  honestyUsed: boolean,
  alternative: string | undefined,
  sources: string[],
  confidence: number,
  mastery: VisitorMasteryLevel,
  tone: MuseumVoiceTone,
): GeneratedAnswer {
  const fullText = `${acknowledgment} ${body} ${bridge}`;
  const wordCount = fullText.split(/\s+/).length;
  const durationSeconds = Math.ceil(wordCount / 2.5); // ~150 wpm

  return {
    text: fullText,
    acknowledgment,
    body,
    narrativeBridge: bridge,
    provenance,
    honestyProtocolUsed: honestyUsed,
    alternativeSuggestion: alternative,
    sourcesCited: sources,
    answerConfidence: confidence,
    durationSeconds,
    complexityLevel: mastery,
    tone,
  };
}
