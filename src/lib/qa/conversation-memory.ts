/**
 * =============================================================================
 * CONVERSATION MEMORY — Full Q&A History With Context
 * =============================================================================
 *
 * The guide remembers EVERYTHING discussed during this tour:
 *   - All Q&A pairs with timestamps and stop context
 *   - Back-references to earlier questions
 *   - Follow-up detection ("Tell me more", "Why?")
 *   - Topic threading (tracks recurring interests)
 *   - Learning profile (adjusts narration after 3+ questions on same topic)
 *
 * This is the "brain" behind the guide's conversational intelligence.
 * =============================================================================
 */

import type { ArtworkFactSheet } from "@/lib/grounding/artwork-facts";

// =============================================================================
// TYPES
// =============================================================================

export type AnswerSource = "fact-sheet" | "llm" | "structured-data" | "curated";

export interface ConversationEntry {
  id: string;
  question: string;
  answer: string;
  stopIndex: number;
  stopTitle: string;
  timestamp: number;
  topic: string;
  answerSource: AnswerSource;
  /** Fact-sheet fields used for the answer (for "Sources" section) */
  factFieldsUsed: string[];
  /** Whether the answer was hedged due to low confidence */
  wasHedged: boolean;
  /** Follow-up chain depth (0 = initial question) */
  followUpDepth: number;
  /** ID of the parent entry if this is a follow-up */
  parentEntryId?: string;
}

export interface TopicThread {
  topic: string;
  questionCount: number;
  firstAskedAt: number;
  lastAskedAt: number;
  stopIndices: number[];
}

export interface LearningProfile {
  /** Topics the visitor has asked about 3+ times */
  strongInterests: string[];
  /** Spoken cue for the next stop's narration (if any) */
  interestNudge: string | null;
}

export interface ConversationMemoryState {
  entries: ConversationEntry[];
  topicThreads: Map<string, TopicThread>;
  nextEntryId: number;
}

// =============================================================================
// FOLLOW-UP DETECTION PATTERNS
// =============================================================================

const FOLLOW_UP_PATTERNS = [
  /^tell me more/i,
  /^more about/i,
  /^go deeper/i,
  /^why\??$/i,
  /^how come\??$/i,
  /^what about/i,
  /^and\b/i,
  /^but why/i,
  /^can you explain/i,
  /^what does (?:that|this|it) mean/i,
  /^what do you mean/i,
  /^can you repeat/i,
  /^say that again/i,
  /^elaborate/i,
  /^expand on/i,
  // Spanish
  /^cuéntame más/i,
  /^más sobre/i,
  /^por qué\??$/i,
  /^repite/i,
  // Hebrew
  /^ספר עוד/i,
  /^למה\??$/i,
  /^תחזור/i,
  /^מה זה אומר/i,
];

export type FollowUpType =
  | "expand"    // Tell me more / go deeper
  | "why"       // Why? / How come?
  | "what-about"// What about...?
  | "define"    // What does [term] mean?
  | "repeat"    // Can you repeat that?
  | "none";     // Not a follow-up

// =============================================================================
// FACTORY
// =============================================================================

export function createConversationMemory(): ConversationMemoryState {
  return {
    entries: [],
    topicThreads: new Map(),
    nextEntryId: 1,
  };
}

// =============================================================================
// FOLLOW-UP DETECTION
// =============================================================================

export function detectFollowUp(
  question: string,
  state: ConversationMemoryState,
): { type: FollowUpType; parentEntry: ConversationEntry | null } {
  const q = question.trim();

  if (state.entries.length === 0) {
    return { type: "none", parentEntry: null };
  }

  const lastEntry = state.entries[state.entries.length - 1];
  const timeSinceLastMs = Date.now() - lastEntry.timestamp;

  // Only consider follow-ups within 3 minutes of the last exchange
  if (timeSinceLastMs > 180_000) {
    return { type: "none", parentEntry: null };
  }

  const lowerQ = q.toLowerCase();

  if (/^(can you repeat|say that again|repeat|come again|what did you say|repite|תחזור|תגיד שוב)/i.test(lowerQ)) {
    return { type: "repeat", parentEntry: lastEntry };
  }

  if (/^(tell me more|more about|go deeper|elaborate|expand on|keep going|cuéntame más|más sobre|ספר עוד|תעמיק)/i.test(lowerQ)) {
    return { type: "expand", parentEntry: lastEntry };
  }

  if (/^(why\??|how come|but why|por qué|למה)$/i.test(lowerQ)) {
    return { type: "why", parentEntry: lastEntry };
  }

  if (/^(what about|and |but |and what about|what else|ומה עם)/i.test(lowerQ)) {
    return { type: "what-about", parentEntry: lastEntry };
  }

  if (/^(what does .+ mean|what do you mean|what is .+ mean|מה זה אומר|מה.*אומר)/i.test(lowerQ)) {
    return { type: "define", parentEntry: lastEntry };
  }

  // Check if the question references terms from the previous answer
  for (const pattern of FOLLOW_UP_PATTERNS) {
    if (pattern.test(q)) {
      return { type: "expand", parentEntry: lastEntry };
    }
  }

  return { type: "none", parentEntry: null };
}

// =============================================================================
// TOPIC EXTRACTION
// =============================================================================

const TOPIC_KEYWORDS_ORDERED: Array<[string, string[]]> = [
  ["artist", ["artist", "painter", "sculptor", "creator", "who made", "who painted", "who was", "life", "biography", "born", "died"]],
  ["technique", ["technique", "method", "how.*made", "brush", "painted with", "painted on", "canvas", "oil\\b", "medium", "material", "sculpt", "carv", "bronze", "marble", "watercolor", "fresco", "how.*creat"]],
  ["composition", ["composition", "layout", "arrang", "balance", "symmetry", "perspective", "depth", "foreground", "background"]],
  ["light", ["light", "shadow", "chiaroscuro", "luminous", "glow", "bright", "dark", "contrast", "illuminat"]],
  ["color", ["color", "colour", "palette", "hue", "shade", "tone", "pigment", "chromatic", "vivid", "muted"]],
  ["symbolism", ["symbol", "mean", "represent", "allegory", "metaphor", "iconograph", "hidden meaning"]],
  ["history", ["history", "period", "century", "era", "movement", "renaissance", "baroque", "impressionism", "modern", "contemporary", "ancient", "medieval"]],
  ["provenance", ["provenance", "original", "authentic", "real", "how.*get here", "acquir", "donat", "stolen", "looted"]],
  ["emotion", ["feel", "emotion", "mood", "express", "convey", "experience", "impact", "reaction"]],
];

export function extractTopic(question: string): string {
  const lowerQ = question.toLowerCase();

  for (const [topic, keywords] of TOPIC_KEYWORDS_ORDERED) {
    for (const kw of keywords) {
      if (new RegExp(`\\b${kw}`, "i").test(lowerQ)) {
        return topic;
      }
    }
  }

  return "general";
}

// =============================================================================
// RECORD Q&A EXCHANGE
// =============================================================================

export function recordExchange(
  state: ConversationMemoryState,
  params: {
    question: string;
    answer: string;
    stopIndex: number;
    stopTitle: string;
    answerSource: AnswerSource;
    factFieldsUsed?: string[];
    wasHedged?: boolean;
    followUpDepth?: number;
    parentEntryId?: string;
  },
): ConversationMemoryState {
  const topic = extractTopic(params.question);
  const entryId = `qa_${state.nextEntryId}`;

  const entry: ConversationEntry = {
    id: entryId,
    question: params.question,
    answer: params.answer,
    stopIndex: params.stopIndex,
    stopTitle: params.stopTitle,
    timestamp: Date.now(),
    topic,
    answerSource: params.answerSource,
    factFieldsUsed: params.factFieldsUsed || [],
    wasHedged: params.wasHedged || false,
    followUpDepth: params.followUpDepth || 0,
    parentEntryId: params.parentEntryId,
  };

  const newEntries = [...state.entries, entry];
  const newThreads = new Map(state.topicThreads);

  const existing = newThreads.get(topic);
  if (existing) {
    existing.questionCount++;
    existing.lastAskedAt = entry.timestamp;
    if (!existing.stopIndices.includes(params.stopIndex)) {
      existing.stopIndices.push(params.stopIndex);
    }
  } else {
    newThreads.set(topic, {
      topic,
      questionCount: 1,
      firstAskedAt: entry.timestamp,
      lastAskedAt: entry.timestamp,
      stopIndices: [params.stopIndex],
    });
  }

  return {
    entries: newEntries,
    topicThreads: newThreads,
    nextEntryId: state.nextEntryId + 1,
  };
}

// =============================================================================
// BACK-REFERENCES
// =============================================================================

/**
 * Find a previous Q&A exchange about the same topic for back-referencing.
 * "You asked about [topic] earlier at [stop]..."
 */
export function findBackReference(
  state: ConversationMemoryState,
  currentTopic: string,
  currentStopIndex: number,
): { entry: ConversationEntry; spokenReference: string } | null {
  for (let i = state.entries.length - 1; i >= 0; i--) {
    const entry = state.entries[i];
    if (entry.topic === currentTopic && entry.stopIndex !== currentStopIndex) {
      return {
        entry,
        spokenReference: `You asked about ${currentTopic} earlier, at "${entry.stopTitle}." Let me build on that.`,
      };
    }
  }
  return null;
}

// =============================================================================
// LEARNING PROFILE
// =============================================================================

/**
 * Build a learning profile from conversation history.
 * After 3+ questions on the same topic, it becomes a "strong interest."
 */
export function buildLearningProfile(
  state: ConversationMemoryState,
): LearningProfile {
  const strongInterests: string[] = [];

  for (const [topic, thread] of state.topicThreads) {
    if (thread.questionCount >= 3) {
      strongInterests.push(topic);
    }
  }

  let interestNudge: string | null = null;
  if (strongInterests.length > 0) {
    const primary = strongInterests[0];
    const nudges: Record<string, string> = {
      technique: "I can tell you're really interested in artistic techniques — you'll love the craftsmanship in what we're about to see next.",
      light: "I can tell you're really interested in how artists used light — you'll love what we're about to see next.",
      color: "Since you've been so curious about color — wait until you see how this next artist handles it.",
      composition: "You've been asking great questions about composition — this next piece is a masterclass.",
      symbolism: "You've picked up on so much symbolism — the next piece is packed with hidden meanings.",
      history: "I love your curiosity about the historical context — the story behind this next piece is fascinating.",
      artist: "You've been curious about the artists — the person behind this next work has quite a story.",
      provenance: "Since you've been asking about how these pieces ended up here — this next one has a remarkable journey.",
      emotion: "You've been tuned into the emotional side — this next piece is going to hit differently.",
    };
    interestNudge = nudges[primary] || `I can tell you're really interested in ${primary} — this next stop connects to that beautifully.`;
  }

  return { strongInterests, interestNudge };
}

// =============================================================================
// CONTEXT ASSEMBLY (for LLM prompts)
// =============================================================================

/**
 * Assemble recent conversation context for an LLM prompt.
 * Includes the last N exchanges so the LLM can maintain continuity.
 */
export function assembleConversationContext(
  state: ConversationMemoryState,
  maxEntries: number = 5,
): string {
  if (state.entries.length === 0) return "";

  const recent = state.entries.slice(-maxEntries);
  const lines: string[] = ["PREVIOUS CONVERSATION:"];

  for (const entry of recent) {
    lines.push(`[Stop: "${entry.stopTitle}"] Visitor: "${entry.question}"`);
    lines.push(`Guide: "${entry.answer.slice(0, 150)}${entry.answer.length > 150 ? "..." : ""}"`);
  }

  const profile = buildLearningProfile(state);
  if (profile.strongInterests.length > 0) {
    lines.push(`\nVISITOR INTERESTS: ${profile.strongInterests.join(", ")}`);
  }

  return lines.join("\n");
}

// =============================================================================
// QUERY HELPERS
// =============================================================================

export function getEntriesAtStop(
  state: ConversationMemoryState,
  stopIndex: number,
): ConversationEntry[] {
  return state.entries.filter((e) => e.stopIndex === stopIndex);
}

export function getLastEntry(
  state: ConversationMemoryState,
): ConversationEntry | null {
  return state.entries.length > 0
    ? state.entries[state.entries.length - 1]
    : null;
}

export function getTotalQuestionCount(state: ConversationMemoryState): number {
  return state.entries.length;
}

export function getTopicQuestionCount(
  state: ConversationMemoryState,
  topic: string,
): number {
  return state.topicThreads.get(topic)?.questionCount || 0;
}
