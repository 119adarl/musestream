/**
 * =============================================================================
 * GROUNDED Q&A ENGINE — Fact-Sheet-First Answers
 * =============================================================================
 *
 * Wires the grounding system into Q&A so answers are:
 *   1. Sourced from ArtworkFactSheet structured data when possible
 *   2. Verified via claim-verifier before delivery
 *   3. Hedged when claims are ungrounded
 *   4. Tagged with source badges (museum-verified vs guide's interpretation)
 *
 * Fast-path: common factual questions ("Who painted this?", "When was this
 * made?") are answered directly from the fact sheet without any LLM call.
 *
 * Slow-path: deeper questions go through LLM but include the fact sheet
 * as context, and the answer is verified before delivery.
 * =============================================================================
 */

import {
  lookupFact,
  lookupFactByTitle,
  type ArtworkFactSheet,
} from "@/lib/grounding/artwork-facts";
import {
  verifyScript,
  type VerificationResult,
} from "@/lib/grounding/claim-verifier";
import {
  type ConversationMemoryState,
  type AnswerSource,
  type FollowUpType,
  detectFollowUp,
  extractTopic,
  findBackReference,
  assembleConversationContext,
  buildLearningProfile,
} from "./conversation-memory";

// =============================================================================
// TYPES
// =============================================================================

export type SourceBadge = "museum-verified" | "guide-interpretation";

export interface GroundedAnswer {
  /** The spoken answer text */
  answer: string;
  /** Where the answer came from */
  source: AnswerSource;
  /** UI source badge */
  sourceBadge: SourceBadge;
  /** Which fact-sheet fields were used */
  factFieldsUsed: string[];
  /** Whether any claims were hedged */
  wasHedged: boolean;
  /** Verification result (if LLM answer was verified) */
  verification?: VerificationResult;
  /** Whether this is a follow-up expansion */
  isFollowUp: boolean;
  /** Follow-up type */
  followUpType: FollowUpType;
  /** Back-reference spoken text (if applicable) */
  backReference?: string;
  /** Learning profile nudge (if applicable) */
  interestNudge?: string;
  /** Response timing category */
  timing: "instant" | "fast" | "thinking";
}

export interface GroundedQAInput {
  question: string;
  museumId: string;
  /** Stop title for fact-sheet lookup */
  stopTitle: string;
  /** Artwork ID for direct fact-sheet lookup (preferred over title) */
  artworkId?: string;
  /** Current stop index */
  stopIndex: number;
  /** Conversation memory for context */
  memory: ConversationMemoryState;
  /** Tour narrative theme (for LLM context) */
  tourTheme?: string;
  /** Current stop narration (for LLM context) */
  currentNarration?: string;
}

// =============================================================================
// FAST-PATH: STRUCTURED DATA QUESTIONS
// =============================================================================

interface StructuredMatch {
  field: string;
  value: string;
  spokenAnswer: string;
}

/**
 * Common factual patterns that can be answered directly from the fact sheet.
 * Returns instantly — no LLM call needed.
 */
const STRUCTURED_PATTERNS: Array<{
  patterns: RegExp[];
  field: keyof ArtworkFactSheet;
  template: (value: string, title: string) => string;
}> = [
  {
    patterns: [
      /who (?:painted|made|created|sculpted|designed) this/i,
      /who (?:is|was) the artist/i,
      /who (?:'?s|is) (?:this|the artist|the painter|the sculptor)/i,
      /^who made this/i,
      /^who is this by/i,
    ],
    field: "artist",
    template: (v, t) => `"${t}" was created by ${v}.`,
  },
  {
    patterns: [
      /when was (?:this|it) (?:made|created|painted|sculpted)/i,
      /what year/i,
      /how old is (?:this|it)/i,
      /when did .+ (?:make|paint|create|sculpt) (?:this|it)/i,
      /^when was this made/i,
    ],
    field: "date",
    template: (v, t) => `"${t}" was created ${v}.`,
  },
  {
    patterns: [
      /what (?:is|are) (?:this|it) made (?:of|from|with)/i,
      /what (?:material|medium)/i,
      /what did .+ use/i,
      /^what is (?:this|the) medium/i,
    ],
    field: "medium",
    template: (v, t) => `"${t}" is ${v}.`,
  },
  {
    patterns: [
      /how (?:big|large|tall|wide) is/i,
      /what are the dimensions/i,
      /what size/i,
    ],
    field: "dimensions",
    template: (v, t) => `"${t}" measures ${v}.`,
  },
  {
    patterns: [
      /where (?:is|was) this from/i,
      /what culture/i,
      /where did this originate/i,
      /what country/i,
    ],
    field: "culture",
    template: (v, t) => `"${t}" originates from ${v}.`,
  },
  {
    patterns: [
      /what period/i,
      /what era/i,
      /what movement/i,
      /what style/i,
    ],
    field: "period",
    template: (v, t) => `"${t}" belongs to the ${v} period.`,
  },
  {
    patterns: [
      /where (?:is|can I find) (?:this|it) (?:located|displayed|hung|shown)/i,
      /what gallery/i,
      /which room/i,
    ],
    field: "galleryLocation",
    template: (v, _t) => `It's displayed in ${v}.`,
  },
];

/**
 * Try to answer a question directly from the fact sheet.
 * Returns null if the question doesn't match a structured pattern.
 */
export function tryStructuredAnswer(
  question: string,
  factSheet: ArtworkFactSheet | undefined,
): StructuredMatch | null {
  if (!factSheet) return null;

  for (const { patterns, field, template } of STRUCTURED_PATTERNS) {
    for (const pattern of patterns) {
      if (pattern.test(question)) {
        const value = factSheet[field] as string | undefined;
        if (value) {
          return {
            field,
            value,
            spokenAnswer: template(value, factSheet.title),
          };
        }
        return null;
      }
    }
  }

  return null;
}

// =============================================================================
// HEDGING ENGINE
// =============================================================================

/**
 * Hedge ungrounded claims in an LLM-generated answer.
 * Replaces confident assertions with qualified language.
 */
export function hedgeUngroundedClaims(
  answer: string,
  verification: VerificationResult,
): { hedgedAnswer: string; hedgedCount: number } {
  let hedgedAnswer = answer;
  let hedgedCount = 0;

  for (const claim of verification.claims) {
    if (claim.category !== "factual" || claim.status !== "ungrounded") continue;

    const hedged = applyHedging(claim.text);
    if (hedged !== claim.text) {
      hedgedAnswer = hedgedAnswer.replace(claim.text, hedged);
      hedgedCount++;
    }
  }

  if (hedgedCount > 0 && !hedgedAnswer.includes("staff member") && !hedgedAnswer.includes("museum label")) {
    hedgedAnswer += " I'd encourage you to check the museum label for the definitive details.";
  }

  return { hedgedAnswer, hedgedCount };
}

function applyHedging(claim: string): string {
  // Replace confident openings with hedged versions
  const hedgePrefixes = [
    { pattern: /^(This|It|The) (was|is|has been) /i, replacement: "I believe this $2 " },
    { pattern: /^(Painted|Created|Made|Sculpted) (by|in|during) /i, replacement: "Art historians generally believe it was $1.toLowerCase() $2 " },
    { pattern: /^In (\d{3,4})/i, replacement: "Around $1" },
  ];

  let hedged = claim;
  for (const { pattern, replacement } of hedgePrefixes) {
    if (pattern.test(hedged)) {
      hedged = hedged.replace(pattern, replacement);
      return hedged;
    }
  }

  // If no specific pattern matched, prepend a general hedge
  return `I believe ${hedged.charAt(0).toLowerCase()}${hedged.slice(1)}`;
}

// =============================================================================
// CURATORIAL DESCRIPTION FRAMING
// =============================================================================

/**
 * Frame curatorial description conversationally.
 * The LLM shouldn't replace curatorial info — it should frame it warmly.
 */
export function frameCuratorialDescription(
  curatorialText: string,
  stopTitle: string,
): string {
  const openers = [
    "Here's what the museum's curators say about this piece:",
    "The curators describe it this way:",
    "According to the museum's curatorial research:",
    "Let me share what the curators themselves wrote:",
  ];
  const opener = openers[Math.floor(Math.random() * openers.length)];

  // Trim very long descriptions to a conversational length
  const trimmed = curatorialText.length > 300
    ? curatorialText.slice(0, 297) + "..."
    : curatorialText;

  return `${opener} "${trimmed}"`;
}

// =============================================================================
// COMPARISON HANDLER
// =============================================================================

export interface ComparisonResult {
  hasComparisonTarget: boolean;
  /** Whether the compared artwork is in the tour */
  targetInTour: boolean;
  targetFactSheet?: ArtworkFactSheet;
  targetTitle?: string;
  spokenComparison: string;
  source: AnswerSource;
}

/**
 * Extract the artwork name being compared from a comparison question.
 */
export function extractComparisonTarget(question: string): string | null {
  const patterns = [
    /compare (?:this|it) (?:to|with) (?:the )?(.+?)(?:\?|$)/i,
    /how (?:is|does) (?:this|it) (?:differ|compare|different) from (?:the )?(.+?)(?:\?|$)/i,
    /(?:this|it) (?:vs\.?|versus) (?:the )?(.+?)(?:\?|$)/i,
    /difference between (?:this|it) and (?:the )?(.+?)(?:\?|$)/i,
    /similar to (?:the )?(.+?)(?:\?|$)/i,
  ];

  for (const pattern of patterns) {
    const match = question.match(pattern);
    if (match?.[1]) {
      return match[1].trim().replace(/^(that|the) /i, "");
    }
  }

  return null;
}

/**
 * Handle a comparison question between two artworks.
 */
export function handleComparisonQuestion(
  question: string,
  currentFactSheet: ArtworkFactSheet | undefined,
  museumId: string,
  tourStopTitles: string[],
): ComparisonResult {
  const targetTitle = extractComparisonTarget(question);

  if (!targetTitle) {
    return {
      hasComparisonTarget: false,
      targetInTour: false,
      spokenComparison: "That's an interesting comparison to make. Could you tell me which specific piece you'd like me to compare this to?",
      source: "llm",
    };
  }

  // Search current museum first, then try all museums
  let targetFactSheet = lookupFactByTitle(museumId, targetTitle);
  if (!targetFactSheet) {
    for (const mid of ["aic", "met", "rijks"]) {
      if (mid === museumId) continue;
      targetFactSheet = lookupFactByTitle(mid, targetTitle);
      if (targetFactSheet) break;
    }
  }
  const targetInTour = tourStopTitles.some(
    (t) => t.toLowerCase().includes(targetTitle.toLowerCase()) ||
      targetTitle.toLowerCase().includes(t.toLowerCase()),
  );

  if (currentFactSheet && targetFactSheet && targetInTour) {
    const comparison = generateFactBasedComparison(
      currentFactSheet,
      targetFactSheet,
    );
    return {
      hasComparisonTarget: true,
      targetInTour: true,
      targetFactSheet,
      targetTitle,
      spokenComparison: comparison,
      source: "fact-sheet",
    };
  }

  if (currentFactSheet && targetFactSheet) {
    const comparison = generateFactBasedComparison(
      currentFactSheet,
      targetFactSheet,
    );
    return {
      hasComparisonTarget: true,
      targetInTour: false,
      targetFactSheet,
      targetTitle,
      spokenComparison: `I'm not sure we've seen "${targetTitle}" on our tour today, but from what I know — ${comparison}`,
      source: "fact-sheet",
    };
  }

  return {
    hasComparisonTarget: true,
    targetInTour: targetInTour,
    targetTitle,
    spokenComparison: targetInTour
      ? `Remember "${targetTitle}" from earlier? Let me think about how to compare them...`
      : `I'm not sure we've seen "${targetTitle}" today, but from what I know, they represent quite different approaches.`,
    source: "llm",
  };
}

function generateFactBasedComparison(
  a: ArtworkFactSheet,
  b: ArtworkFactSheet,
): string {
  const parts: string[] = [];

  if (a.artist && b.artist) {
    if (a.artist === b.artist) {
      parts.push(`Both are by ${a.artist}, but they show very different sides of the same hand.`);
    } else {
      parts.push(`"${a.title}" is by ${a.artist}, while "${b.title}" is by ${b.artist}.`);
    }
  }

  if (a.date && b.date) {
    parts.push(`They come from different moments — "${a.title}" was created ${a.date}, and "${b.title}" ${b.date}.`);
  }

  if (a.medium && b.medium && a.medium !== b.medium) {
    parts.push(`The materials tell their own story: "${a.title}" uses ${a.medium}, while "${b.title}" uses ${b.medium}.`);
  }

  if (a.period && b.period && a.period !== b.period) {
    parts.push(`They belong to different artistic movements: ${a.period} versus ${b.period}.`);
  }

  if (parts.length === 0) {
    parts.push(`"${a.title}" and "${b.title}" each have their own voice. The execution, the context — they're each distinctive in their own way.`);
  }

  return parts.join(" ");
}

// =============================================================================
// MAIN GROUNDED Q&A FUNCTION
// =============================================================================

/**
 * Process a question through the grounded Q&A pipeline.
 *
 * Priority:
 *   1. Follow-up detection (expand/why/repeat)
 *   2. Structured-data fast path (artist, date, medium — <1s)
 *   3. Curatorial description path (if available)
 *   4. Comparison handler
 *   5. LLM path with fact-sheet context + verification
 */
export function processGroundedQuestion(
  input: GroundedQAInput,
  tourStopTitles?: string[],
): GroundedAnswer {
  const { question, museumId, stopTitle, artworkId, stopIndex, memory } = input;

  // Look up fact sheet
  const factSheet = artworkId
    ? lookupFact(museumId, artworkId)
    : lookupFactByTitle(museumId, stopTitle);

  // Detect follow-ups
  const followUp = detectFollowUp(question, memory);

  // Check for back-references to earlier conversations
  const topic = extractTopic(question);
  const backRef = findBackReference(memory, topic, stopIndex);

  // Check learning profile
  const profile = buildLearningProfile(memory);

  // ── 1. Follow-up: Repeat ─────────────────────────────────────────────
  if (followUp.type === "repeat" && followUp.parentEntry) {
    return {
      answer: followUp.parentEntry.answer,
      source: followUp.parentEntry.answerSource,
      sourceBadge: followUp.parentEntry.answerSource === "fact-sheet" || followUp.parentEntry.answerSource === "structured-data"
        ? "museum-verified" : "guide-interpretation",
      factFieldsUsed: followUp.parentEntry.factFieldsUsed,
      wasHedged: false,
      isFollowUp: true,
      followUpType: "repeat",
      timing: "instant",
    };
  }

  // ── 2. Follow-up: Expand / Why ────────────────────────────────────────
  if ((followUp.type === "expand" || followUp.type === "why") && followUp.parentEntry) {
    const expandedAnswer = generateFollowUpAnswer(
      followUp.type,
      followUp.parentEntry,
      factSheet,
    );
    return {
      answer: expandedAnswer.answer,
      source: expandedAnswer.source,
      sourceBadge: expandedAnswer.source === "fact-sheet" || expandedAnswer.source === "curated"
        ? "museum-verified" : "guide-interpretation",
      factFieldsUsed: expandedAnswer.fieldsUsed,
      wasHedged: false,
      isFollowUp: true,
      followUpType: followUp.type,
      backReference: backRef?.spokenReference,
      timing: expandedAnswer.source === "fact-sheet" ? "fast" : "thinking",
    };
  }

  // ── 3. Structured-data fast path ──────────────────────────────────────
  const structured = tryStructuredAnswer(question, factSheet);
  if (structured) {
    return {
      answer: structured.spokenAnswer,
      source: "structured-data",
      sourceBadge: factSheet?.provenance === "museum-verified"
        ? "museum-verified" : "guide-interpretation",
      factFieldsUsed: [structured.field],
      wasHedged: false,
      isFollowUp: false,
      followUpType: "none",
      backReference: backRef?.spokenReference,
      interestNudge: profile.interestNudge || undefined,
      timing: "instant",
    };
  }

  // ── 4. Comparison questions ───────────────────────────────────────────
  if (/compar|differ|similar|versus|vs\b|remind.*of/i.test(question)) {
    const comparison = handleComparisonQuestion(
      question,
      factSheet,
      museumId,
      tourStopTitles || [],
    );
    return {
      answer: comparison.spokenComparison,
      source: comparison.source,
      sourceBadge: comparison.source === "fact-sheet" ? "museum-verified" : "guide-interpretation",
      factFieldsUsed: comparison.targetFactSheet
        ? ["artist", "date", "medium", "period"].filter(f => comparison.targetFactSheet![f as keyof ArtworkFactSheet])
        : [],
      wasHedged: false,
      isFollowUp: false,
      followUpType: "none",
      backReference: backRef?.spokenReference,
      timing: comparison.source === "fact-sheet" ? "fast" : "thinking",
    };
  }

  // ── 5. Curatorial description path ────────────────────────────────────
  if (factSheet?.curatorialDescription && isAskingAboutMeaning(question)) {
    const framed = frameCuratorialDescription(
      factSheet.curatorialDescription,
      factSheet.title,
    );
    return {
      answer: framed,
      source: "curated",
      sourceBadge: "museum-verified",
      factFieldsUsed: ["curatorialDescription"],
      wasHedged: false,
      isFollowUp: false,
      followUpType: "none",
      backReference: backRef?.spokenReference,
      interestNudge: profile.interestNudge || undefined,
      timing: "fast",
    };
  }

  // ── 6. LLM path (needs external call — we return context for the caller)
  const llmContext = buildLLMContext(input, factSheet);

  return {
    answer: llmContext,
    source: "llm",
    sourceBadge: "guide-interpretation",
    factFieldsUsed: factSheet
      ? Object.entries(factSheet)
          .filter(([_, v]) => v && typeof v === "string" && v.length > 0)
          .map(([k]) => k)
      : [],
    wasHedged: false,
    isFollowUp: followUp.type !== "none",
    followUpType: followUp.type,
    backReference: backRef?.spokenReference,
    interestNudge: profile.interestNudge || undefined,
    timing: "thinking",
  };
}

// =============================================================================
// FOLLOW-UP ANSWER GENERATION
// =============================================================================

function generateFollowUpAnswer(
  type: FollowUpType,
  parentEntry: { answer: string; topic: string; stopTitle: string; factFieldsUsed: string[] },
  factSheet: ArtworkFactSheet | undefined,
): { answer: string; source: AnswerSource; fieldsUsed: string[] } {
  if (type === "expand" && factSheet) {
    // Find fact-sheet fields NOT yet used in the parent answer
    const unusedFields: Array<{ field: string; value: string }> = [];
    const checkFields: Array<[string, string | undefined]> = [
      ["curatorialDescription", factSheet.curatorialDescription],
      ["culture", factSheet.culture],
      ["period", factSheet.period],
      ["creditLine", factSheet.creditLine],
      ["dimensions", factSheet.dimensions],
      ["medium", factSheet.medium],
    ];

    for (const [field, value] of checkFields) {
      if (value && !parentEntry.factFieldsUsed.includes(field)) {
        unusedFields.push({ field, value });
      }
    }

    if (unusedFields.length > 0) {
      const deeperParts = unusedFields.slice(0, 2).map((f) => {
        if (f.field === "curatorialDescription") {
          return `The museum's curators put it this way: "${f.value.slice(0, 200)}"`;
        }
        if (f.field === "culture") return `It originates from ${f.value}.`;
        if (f.field === "period") return `It belongs to the ${f.value} period.`;
        if (f.field === "creditLine") return `As for its journey here: ${f.value}.`;
        if (f.field === "dimensions") return `In terms of scale, it measures ${f.value}.`;
        return `Additionally, ${f.value}.`;
      });

      return {
        answer: `Let me share more. ${deeperParts.join(" ")}`,
        source: "fact-sheet" as AnswerSource,
        fieldsUsed: unusedFields.slice(0, 2).map((f) => f.field),
      };
    }
  }

  if (type === "why") {
    return {
      answer: `The reasoning behind what I just shared: it comes down to the broader context — what was happening in the art world, in the artist's life, and in the culture of the time. Everything we see here is a response to those forces.`,
      source: "llm" as AnswerSource,
      fieldsUsed: [],
    };
  }

  return {
    answer: `There's always more to discover. Each detail you notice reveals another layer of the story.`,
    source: "llm" as AnswerSource,
    fieldsUsed: [],
  };
}

// =============================================================================
// LLM CONTEXT BUILDER
// =============================================================================

function buildLLMContext(
  input: GroundedQAInput,
  factSheet: ArtworkFactSheet | undefined,
): string {
  const parts: string[] = [];

  parts.push(`VISITOR QUESTION: "${input.question}"`);
  parts.push(`CURRENT STOP: "${input.stopTitle}" (stop ${input.stopIndex + 1})`);

  if (factSheet) {
    parts.push("ARTWORK FACT SHEET:");
    if (factSheet.artist) parts.push(`  Artist: ${factSheet.artist}`);
    if (factSheet.date) parts.push(`  Date: ${factSheet.date}`);
    if (factSheet.medium) parts.push(`  Medium: ${factSheet.medium}`);
    if (factSheet.culture) parts.push(`  Culture: ${factSheet.culture}`);
    if (factSheet.period) parts.push(`  Period: ${factSheet.period}`);
    if (factSheet.curatorialDescription) {
      parts.push(`  Curatorial Description: ${factSheet.curatorialDescription.slice(0, 300)}`);
    }
    parts.push(`  Data Provenance: ${factSheet.provenance}`);
  }

  if (input.currentNarration) {
    parts.push(`GUIDE WAS SAYING: "${input.currentNarration.slice(0, 200)}"`);
  }

  if (input.tourTheme) {
    parts.push(`TOUR THEME: ${input.tourTheme}`);
  }

  const conversationCtx = assembleConversationContext(input.memory);
  if (conversationCtx) {
    parts.push(conversationCtx);
  }

  return parts.join("\n");
}

// =============================================================================
// ANSWER VERIFICATION (post-LLM)
// =============================================================================

/**
 * Verify an LLM-generated answer and hedge any ungrounded claims.
 * Called AFTER receiving the LLM response, BEFORE delivering to the visitor.
 */
export function verifyAndHedgeAnswer(
  answer: string,
  museumId: string,
  artworkTitle: string,
): { finalAnswer: string; verification: VerificationResult; wasHedged: boolean } {
  const verification = verifyScript(answer, museumId, artworkTitle);

  if (verification.ungrounded === 0) {
    return { finalAnswer: answer, verification, wasHedged: false };
  }

  const { hedgedAnswer, hedgedCount } = hedgeUngroundedClaims(answer, verification);

  return {
    finalAnswer: hedgedAnswer,
    verification,
    wasHedged: hedgedCount > 0,
  };
}

// =============================================================================
// HELPERS
// =============================================================================

function isAskingAboutMeaning(question: string): boolean {
  return /\b(what|meaning|about|significance|story|explain|tell me about|describe|why.*important)\b/i.test(question) &&
    !/\b(who|when|how|where|material|medium|size|dimension|gallery)\b/i.test(question);
}
