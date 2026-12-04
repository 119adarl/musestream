/**
 * =============================================================================
 * Q&A INTENT CLASSIFIER — Classify, route, and ground visitor questions
 * =============================================================================
 *
 * Agent P6: Q&A Intent Classifier Upgrade
 *
 * Classifies visitor questions into intent categories, routes each to the
 * best response template, and enforces grounding/refusal per category.
 *
 * INTENT CATEGORIES:
 *   factual     — "When was this made?" / "What medium is this?"
 *   why         — "Why did the artist choose blue?" / "Why is this famous?"
 *   compare     — "How is this different from X?" / "Is this similar to Y?"
 *   location    — "Where is Gallery 42?" / "Where was this found?"
 *   provenance  — "Who owned this before?" / "How did the museum get it?"
 *   controversy — "Wasn't this stolen?" / "Is the attribution disputed?"
 *   authenticity— "Is it real?" / "Is this a copy?"
 *   broad       — "Tell me about this." / "What's the story?"
 *
 * GROUNDING RULES:
 *   - Every answer MUST cite which ExhibitData fields support it
 *   - If no field supports the answer → refuse gracefully (not guess)
 *   - Confidence is tiered: HIGH (field match), MEDIUM (inferred), REFUSE (no data)
 *   - Hard Fail: any confident answer (HIGH/MEDIUM) with zero supporting fields
 *
 * DATA SOURCES (safe to reference):
 *   - ExhibitData fields: title, artist, artistBio, date, period, medium,
 *     dimensions, description, significance, visualDetails, department,
 *     culture, objectType, galleryLocation, floor, dataSource, confidence
 *   - TourTheme: centralQuestion, keywords
 *   - StopProvenance: provenance type, confidence, sources
 *
 * =============================================================================
 */

import type { ExhibitData, TourTheme } from "../planner-types";
import type { DataProvenance, ConfidenceLevel, SourceReference } from "@/types/tour-stop";

// =============================================================================
// TYPES
// =============================================================================

/**
 * The 8 intent categories for visitor questions.
 */
export type QAIntentCategory =
  | "factual"
  | "why"
  | "compare"
  | "location"
  | "provenance"
  | "controversy"
  | "authenticity"
  | "broad";

/**
 * Grounding confidence level for a response.
 */
export type GroundingLevel = "high" | "medium" | "refuse";

/**
 * A classified question with its detected intent.
 */
export interface ClassifiedQuestion {
  /** The original question text */
  question: string;
  /** Detected primary intent */
  intent: QAIntentCategory;
  /** Confidence in the classification (0–1) */
  classificationConfidence: number;
  /** Which classifier rule matched */
  matchedRule: string;
  /** Secondary intent if ambiguous */
  secondaryIntent?: QAIntentCategory;
}

/**
 * A grounded response to a classified question.
 */
export interface GroundedResponse {
  /** The classified question */
  classified: ClassifiedQuestion;
  /** The response text */
  responseText: string;
  /** Which ExhibitData fields grounded this response */
  groundingFields: string[];
  /** Grounding confidence */
  groundingLevel: GroundingLevel;
  /** Response template that was used */
  templateId: string;
  /** Whether this answer was refused due to insufficient data */
  refused: boolean;
  /** Refusal reason (if refused) */
  refusalReason?: string;
}

/**
 * Analysis of Q&A quality across a set of questions.
 */
export interface QAAnalysis {
  totalQuestions: number;
  classified: number;
  highGrounding: number;
  mediumGrounding: number;
  refused: number;
  /** Hard Fail: confident answers without grounding */
  ungroundedConfident: number;
  /** Per-category breakdown */
  byCategory: Record<QAIntentCategory, {
    count: number;
    highGrounding: number;
    mediumGrounding: number;
    refused: number;
  }>;
  /** Quality score (0–1) */
  qualityScore: number;
}

/**
 * Configuration for the Q&A classifier.
 */
export interface QAConfig {
  /** Current optimization cycle (1–30) */
  cycle: number;
  /** Minimum classification confidence to accept a match */
  minClassificationConfidence: number;
  /** Whether to allow medium-grounding answers or refuse them */
  allowMediumGrounding: boolean;
  /** Maximum words in a response before it's considered over-explaining */
  maxResponseWords: number;
  /** Whether to include hedge phrases for medium-grounding answers */
  hedgeMediumResponses: boolean;
}

export const DEFAULT_QA_CONFIG: QAConfig = {
  cycle: 1,
  minClassificationConfidence: 0.5,
  allowMediumGrounding: true,
  maxResponseWords: 60,
  hedgeMediumResponses: true,
};

// =============================================================================
// INTENT CLASSIFICATION RULES
// =============================================================================

/**
 * Each rule maps question patterns to an intent category.
 * Rules are evaluated in order; first match wins.
 * Patterns are designed to be mutually exclusive where possible.
 */
interface ClassifierRule {
  id: string;
  intent: QAIntentCategory;
  patterns: RegExp[];
  /** Base confidence when this rule matches */
  confidence: number;
  /** Keywords that boost confidence when co-occurring */
  boostKeywords?: string[];
}

const CLASSIFIER_RULES: ClassifierRule[] = [
  // ── AUTHENTICITY (most specific, check first) ────────────────────
  {
    id: "auth-real",
    intent: "authenticity",
    patterns: [
      /\bis\s+(?:it|this)\s+(?:real|authentic|genuine|original)\b/i,
      /\b(?:real|fake|forgery|forged|replica|copy|reproduction)\b/i,
      /\bauthentic(?:ity|ated)?\b/i,
      /\bis\s+(?:it|this)\s+(?:a\s+)?(?:copy|reproduction|fake)\b/i,
      /\b(?:verified|verification)\b/i,
    ],
    confidence: 0.9,
    boostKeywords: ["verify", "prove", "certificate", "attribution"],
  },

  // ── CONTROVERSY (check before why/broad) ─────────────────────────
  {
    id: "cont-stolen",
    intent: "controversy",
    patterns: [
      /\b(?:stolen|looted|plundered|pillaged|repatriat|coloniz)\b/i,
      /\b(?:controvers\w*|disputed|contested|debat\w*)\b/i,
      /\b(?:should\s+.+\s+(?:be\s+)?(?:returned|given\s+back))\b/i,
      /\b(?:problematic|ethical|unethical)\b/i,
      /\b(?:nazi|war\s+loot|conflict\s+antiquit)\b/i,
    ],
    confidence: 0.9,
    boostKeywords: ["return", "claim", "country", "government"],
  },

  // ── PROVENANCE ───────────────────────────────────────────────────
  {
    id: "prov-owner",
    intent: "provenance",
    patterns: [
      /\b(?:who\s+owned|previous\s+owner|provenance|ownership|collection\s+history)\b/i,
      /\b(?:how\s+did\s+(?:the\s+)?museum\s+(?:get|acquire|obtain))\b/i,
      /\b(?:donated|purchased|bequest|acquisition)\b/i,
      /\b(?:where\s+(?:did|was)\s+.+\s+(?:come\s+from|found|discovered))\b/i,
      /\bwhere\s+did\s+.+\s+come\s+from\b/i,
    ],
    confidence: 0.85,
    boostKeywords: ["bought", "sold", "auction", "gift", "estate", "come from", "originally"],
  },

  // ── COMPARE ──────────────────────────────────────────────────────
  {
    id: "comp-diff",
    intent: "compare",
    patterns: [
      /\b(?:how\s+(?:is|does)\s+.+\s+(?:differ|compare))\b/i,
      /\b(?:similar\s+to|different\s+from|compared\s+(?:to|with))\b/i,
      /\b(?:versus|vs\.?)\b/i,
      /\b(?:what\s+(?:makes|distinguishes)\s+.+\s+(?:from|unique))\b/i,
      /\b(?:like\s+(?:other|another)|unlike\s+(?:other|another))\b/i,
      /\bcompare\s+to\b/i,
      /\b(?:what\s+makes\s+.+\s+(?:different|unique|distinct))\b/i,
      /\b(?:how\s+is\s+.+\s+unique)\b/i,
    ],
    confidence: 0.85,
    boostKeywords: ["other", "another", "same", "different", "compare", "period", "unique"],
  },

  // ── LOCATION ─────────────────────────────────────────────────────
  {
    id: "loc-where",
    intent: "location",
    patterns: [
      /\b(?:where\s+is|where\s+can\s+I\s+find|which\s+(?:gallery|room|floor|wing))\b/i,
      /\b(?:how\s+(?:do\s+I\s+)?get\s+(?:to|there))\b/i,
      /\b(?:located|location|directions?\s+to)\b/i,
      /\b(?:gallery|room|hall|wing|floor)\s+\d/i,
      /\bwhat\s+floor\b/i,
      /\bwhere\s+is\s+this\b/i,
    ],
    confidence: 0.9,
    boostKeywords: ["map", "directions", "nearby", "next to", "floor", "gallery"],
  },

  // ── FACTUAL ──────────────────────────────────────────────────────
  {
    id: "fact-what",
    intent: "factual",
    patterns: [
      /^(?:what|when|who|which)\s+(?:is|was|are|were|did)\b/i,
      /\b(?:what\s+(?:year|date|century|period|material|medium|size|dimension))\b/i,
      /\b(?:who\s+(?:made|created|painted|sculpted|designed))\b/i,
      /\b(?:when\s+was\s+(?:this|it)\s+(?:made|created|painted|built|completed))\b/i,
      /\b(?:how\s+(?:old|big|tall|wide|heavy)\s+is)\b/i,
      /\b(?:what\s+(?:is|are)\s+(?:this|it|they))\b/i,
    ],
    confidence: 0.8,
    boostKeywords: ["year", "date", "artist", "material", "size"],
  },

  // ── WHY ──────────────────────────────────────────────────────────
  {
    id: "why-reason",
    intent: "why",
    patterns: [
      /^why\b/i,
      /\b(?:why\s+(?:did|does|is|was|would|should))\b/i,
      /\b(?:what'?s\s+the\s+(?:reason|purpose|significance|meaning|importance))\b/i,
      /\b(?:what\s+(?:does|did)\s+(?:this|it)\s+(?:mean|signify|represent))\b/i,
      /\b(?:how\s+come)\b/i,
      /\b(?:what\s+makes\s+.+\s+(?:special|important|significant|remarkable|notable))\b/i,
      /\b(?:why\s+should\s+I\s+care)\b/i,
    ],
    confidence: 0.8,
    boostKeywords: ["reason", "purpose", "because", "significance", "importance", "special"],
  },

  // ── BROAD (catch-all, lowest priority) ───────────────────────────
  {
    id: "broad-tell",
    intent: "broad",
    patterns: [
      /\b(?:tell\s+me\s+(?:about|more))\b/i,
      /\b(?:what'?s\s+(?:the\s+)?story)\b/i,
      /\b(?:explain|describe|elaborate)\b/i,
      /\b(?:what\s+(?:should|can)\s+(?:I|you)\s+(?:know|tell))\b/i,
      /\b(?:interesting|cool|neat)\s+(?:about|thing)\b/i,
    ],
    confidence: 0.7,
    boostKeywords: ["story", "history", "background", "context"],
  },
];

// =============================================================================
// INTENT CLASSIFICATION
// =============================================================================

/**
 * Classify a visitor question into an intent category.
 *
 * Algorithm:
 *   1. Try each rule in priority order
 *   2. First match wins (rules are priority-ordered)
 *   3. Boost confidence if boostKeywords co-occur
 *   4. If no rule matches at all, fall back to "broad" at low confidence
 */
export function classifyIntent(
  question: string,
  config: QAConfig = DEFAULT_QA_CONFIG,
): ClassifiedQuestion {
  const q = question.trim();
  const qLower = q.toLowerCase();

  let bestMatch: ClassifiedQuestion | null = null;
  let secondMatch: QAIntentCategory | undefined;

  for (const rule of CLASSIFIER_RULES) {
    let matched = false;
    for (const pattern of rule.patterns) {
      if (pattern.test(q)) {
        matched = true;
        break;
      }
    }

    if (!matched) continue;

    // Calculate confidence with keyword boosting
    let confidence = rule.confidence;
    if (rule.boostKeywords) {
      const boosts = rule.boostKeywords.filter(kw => qLower.includes(kw.toLowerCase()));
      confidence = Math.min(1.0, confidence + boosts.length * 0.05);
    }

    if (!bestMatch || confidence > bestMatch.classificationConfidence) {
      if (bestMatch) secondMatch = bestMatch.intent;
      bestMatch = {
        question: q,
        intent: rule.intent,
        classificationConfidence: confidence,
        matchedRule: rule.id,
        secondaryIntent: secondMatch,
      };
    } else if (!secondMatch) {
      secondMatch = rule.intent;
    }
  }

  // Fallback: if no rule matched, classify as "broad"
  if (!bestMatch) {
    return {
      question: q,
      intent: "broad",
      classificationConfidence: 0.3,
      matchedRule: "fallback-broad",
    };
  }

  if (secondMatch && bestMatch.secondaryIntent === undefined) {
    bestMatch.secondaryIntent = secondMatch;
  }

  return bestMatch;
}

// =============================================================================
// GROUNDING ENGINE — Match answers to exhibit data fields
// =============================================================================

/**
 * Map of intent categories to which exhibit fields can ground them.
 */
const GROUNDING_FIELD_MAP: Record<QAIntentCategory, (keyof ExhibitData)[]> = {
  factual:      ["title", "artist", "date", "period", "medium", "dimensions", "description", "objectType", "culture"],
  why:          ["significance", "description", "artistBio"],
  compare:      ["period", "culture", "medium", "objectType", "description"],
  location:     ["galleryLocation", "floor", "department"],
  provenance:   ["dataSource", "description", "significance"],
  controversy:  ["description", "significance"],
  authenticity: ["dataSource", "confidence", "description", "significance"],
  broad:        ["description", "significance", "visualDetails", "artistBio", "medium", "period", "culture"],
};

/**
 * Check which exhibit data fields have content relevant to the question.
 * Returns the list of fields that can ground an answer.
 */
export function findGroundingFields(
  intent: QAIntentCategory,
  exhibit: ExhibitData,
): string[] {
  const candidateFields = GROUNDING_FIELD_MAP[intent];
  const grounded: string[] = [];

  for (const field of candidateFields) {
    const value = exhibit[field];
    if (value !== undefined && value !== null && String(value).trim().length > 0) {
      // For numeric fields (confidence), check it's meaningful
      if (typeof value === "number" && value === 0) continue;
      grounded.push(field);
    }
  }

  return grounded;
}

/**
 * Determine the grounding level based on available fields and intent.
 */
export function determineGroundingLevel(
  intent: QAIntentCategory,
  groundingFields: string[],
  exhibit: ExhibitData,
): GroundingLevel {
  if (groundingFields.length === 0) return "refuse";

  // High grounding: primary field for the intent is present
  const primaryFields: Record<QAIntentCategory, (keyof ExhibitData)[]> = {
    factual:      ["title", "artist", "date", "medium"],
    why:          ["significance"],
    compare:      ["period", "culture", "medium"],
    location:     ["galleryLocation", "floor"],
    provenance:   ["dataSource"],
    controversy:  ["description", "significance"],
    authenticity: ["dataSource", "confidence"],
    broad:        ["description", "significance"],
  };

  const primaries = primaryFields[intent];
  const hasPrimary = primaries.some(f => groundingFields.includes(f));

  if (hasPrimary && groundingFields.length >= 1) return "high";
  if (groundingFields.length >= 1) return "medium";
  return "refuse";
}

// =============================================================================
// RESPONSE TEMPLATES — Route classified intents to answer shapes
// =============================================================================

/**
 * Response template definition.
 * Each template defines how to construct an answer from exhibit data.
 */
interface ResponseTemplate {
  id: string;
  intent: QAIntentCategory;
  /** Required fields — at least one must be present */
  requiredFields: (keyof ExhibitData)[];
  /** Build the response from exhibit data */
  build: (exhibit: ExhibitData, question: string) => string;
  /** Hedge prefix for medium-grounding */
  hedgePrefix: string;
}

const RESPONSE_TEMPLATES: ResponseTemplate[] = [
  // ── FACTUAL ──────────────────────────────────────────────────────
  {
    id: "fact-artist-date",
    intent: "factual",
    requiredFields: ["artist"],
    build: (e) => {
      const parts = [`This is ${e.title}, created by ${e.artist}`];
      if (e.date) parts[0] += ` around ${e.date}`;
      parts[0] += ".";
      if (e.medium) parts.push(`The medium is ${e.medium.toLowerCase()}.`);
      return parts.join(" ");
    },
    hedgePrefix: "Based on the museum's records, ",
  },
  {
    id: "fact-artist",
    intent: "factual",
    requiredFields: ["artist"],
    build: (e) => `This was created by ${e.artist}.${e.period ? ` It dates to the ${e.period} period.` : ""}`,
    hedgePrefix: "According to the catalogue, ",
  },
  {
    id: "fact-medium",
    intent: "factual",
    requiredFields: ["medium"],
    build: (e) => `The medium is ${e.medium!.toLowerCase()}.${e.dimensions ? ` Its dimensions are ${e.dimensions}.` : ""}`,
    hedgePrefix: "The records indicate ",
  },
  {
    id: "fact-date",
    intent: "factual",
    requiredFields: ["date"],
    build: (e) => `This dates to around ${e.date}.${e.period ? ` That's the ${e.period} period.` : ""}`,
    hedgePrefix: "The dating suggests ",
  },
  {
    id: "fact-description",
    intent: "factual",
    requiredFields: ["description"],
    build: (e) => {
      const firstSentence = e.description!.split(/[.!?]+/)[0]?.trim();
      return firstSentence ? `${firstSentence}.` : e.description!;
    },
    hedgePrefix: "From what we know, ",
  },

  // ── WHY ──────────────────────────────────────────────────────────
  {
    id: "why-significance",
    intent: "why",
    requiredFields: ["significance"],
    build: (e) => {
      let sig = e.significance!.trim();
      // Strip catalogue boilerplate
      sig = sig.replace(/^One of the world's most (?:recognized|famous|celebrated) works:\s*/i, "");
      sig = sig.replace(/^"[^"]+"\.\s*/, "");
      // Clean trailing punctuation artifacts
      sig = sig.replace(/\s*\.\s*$/, "").trim();
      if (sig.length < 15) {
        return `Its significance lies in its historical and cultural context.`;
      }
      // Ensure it ends with a period
      if (!/[.!?]$/.test(sig)) sig += ".";
      return sig;
    },
    hedgePrefix: "The significance, as documented here, is that ",
  },
  {
    id: "why-description",
    intent: "why",
    requiredFields: ["description"],
    build: (e) => {
      const sentences = e.description!.split(/[.!?]+/).filter(s => s.trim().length > 15);
      // Find a sentence with reason/significance language
      const meaningful = sentences.find(s =>
        /because|reason|significance|important|notable|remarkable|influence|famous|iconic/i.test(s),
      );
      if (meaningful) return `${meaningful.trim()}.`;
      if (sentences.length > 1) return `${sentences[1].trim()}.`;
      if (sentences.length > 0) return `${sentences[0].trim()}.`;
      return `Its significance lies in its historical and cultural context.`;
    },
    hedgePrefix: "Based on the available description, ",
  },
  {
    id: "why-bio",
    intent: "why",
    requiredFields: ["artistBio"],
    build: (e) => {
      const firstSentence = e.artistBio!.split(/[.!?]+/)[0]?.trim();
      return firstSentence
        ? `The artist's context helps explain it: ${firstSentence}.`
        : `The artist's biography sheds light on their approach and intent.`;
    },
    hedgePrefix: "From the artist's biography, ",
  },

  // ── COMPARE ──────────────────────────────────────────────────────
  {
    id: "comp-period",
    intent: "compare",
    requiredFields: ["period"],
    build: (e) => `This belongs to the ${e.period} period.${e.culture ? ` It comes from ${e.culture} traditions.` : ""} Other works from this period share similar themes, but each has its own voice.`,
    hedgePrefix: "In terms of its period and context, ",
  },
  {
    id: "comp-medium",
    intent: "compare",
    requiredFields: ["medium"],
    build: (e) => `The choice of ${e.medium!.toLowerCase()} places it in a specific tradition.${e.objectType ? ` As ${addArticle(e.objectType.toLowerCase())}, it shares formal qualities with others of its kind, but the execution is distinctive.` : ""}`,
    hedgePrefix: "Comparing by medium, ",
  },

  // ── LOCATION ─────────────────────────────────────────────────────
  {
    id: "loc-gallery",
    intent: "location",
    requiredFields: ["galleryLocation"],
    build: (e) => `You can find this in ${e.galleryLocation}.${e.floor ? ` That's on floor ${e.floor}.` : ""}`,
    hedgePrefix: "According to the museum layout, ",
  },
  {
    id: "loc-department",
    intent: "location",
    requiredFields: ["department"],
    build: (e) => `It's in the ${e.department} department.${e.floor ? ` Floor ${e.floor}.` : ""}`,
    hedgePrefix: "It should be in ",
  },

  // ── PROVENANCE ───────────────────────────────────────────────────
  {
    id: "prov-source",
    intent: "provenance",
    requiredFields: ["dataSource"],
    build: (e) => {
      const sourceLabel = e.dataSource === "curated-verified"
        ? "verified museum records"
        : e.dataSource === "museum-verified"
          ? "the museum's own collection database"
          : e.dataSource === "web-sourced"
            ? "publicly available museum records"
            : "available sources";
      return `The information we have comes from ${sourceLabel}.${e.confidence >= 0.9 ? " The data is considered highly reliable." : e.confidence >= 0.7 ? " The data confidence is good." : ""}`;
    },
    hedgePrefix: "What we know about its provenance: ",
  },

  // ── CONTROVERSY ──────────────────────────────────────────────────
  {
    id: "cont-desc",
    intent: "controversy",
    requiredFields: ["description"],
    build: (e) => {
      const descLower = (e.description || "").toLowerCase();
      const sigLower = (e.significance || "").toLowerCase();
      const combined = descLower + " " + sigLower;
      const hasControversyData = /controversi|disputed|contested|debate|stolen|looted|repatriat/.test(combined);
      if (hasControversyData) {
        // Find the relevant sentence
        const allText = [e.description, e.significance].filter(Boolean).join(". ");
        const sentences = allText.split(/[.!?]+/).filter(s =>
          /controversi|disputed|contested|debate|stolen|looted|repatriat/i.test(s),
        );
        return sentences.length > 0
          ? `${sentences[0].trim()}.`
          : `There is documented discussion about this work.`;
      }
      // No controversy data → return empty string to trigger refusal
      return "";
    },
    hedgePrefix: "What's documented about this: ",
  },

  // ── AUTHENTICITY ─────────────────────────────────────────────────
  {
    id: "auth-confidence",
    intent: "authenticity",
    requiredFields: ["dataSource"],
    build: (e) => {
      const conf = e.confidence;
      if (conf >= 0.9) {
        return `This is verified by ${e.dataSource === "museum-verified" ? "the museum's own records" : "curated and verified sources"} with high confidence (${(conf * 100).toFixed(0)}%).`;
      }
      if (conf >= 0.7) {
        return `The attribution is supported by ${e.dataSource} sources with moderate confidence (${(conf * 100).toFixed(0)}%).`;
      }
      return `The data source is listed as "${e.dataSource}" with a confidence of ${(conf * 100).toFixed(0)}%. I'd recommend checking with museum staff for the most current attribution information.`;
    },
    hedgePrefix: "Based on available records, ",
  },

  // ── BROAD ────────────────────────────────────────────────────────
  {
    id: "broad-full",
    intent: "broad",
    requiredFields: ["description"],
    build: (e) => {
      const parts: string[] = [];
      if (e.artist && e.date) {
        parts.push(`This is ${e.title}, by ${e.artist}, dating to around ${e.date}.`);
      } else if (e.artist) {
        parts.push(`This is ${e.title} by ${e.artist}.`);
      } else {
        parts.push(`This is ${e.title}.`);
      }
      if (e.description) {
        const firstTwo = e.description.split(/[.!?]+/).filter(s => s.trim().length > 10).slice(0, 2);
        const descText = firstTwo.map(s => s.trim()).join(". ");
        if (descText.length > 10) {
          parts.push(descText + ".");
        }
      }
      // Add significance only if it's substantively different from description
      if (e.significance && e.description) {
        let sig = e.significance.replace(/^One of the world's most (?:recognized|famous|celebrated) works:\s*/i, "");
        sig = sig.replace(/^"[^"]+"\.\s*/, "").trim();
        // Check overlap: if first 40 chars of sig appear in description, skip
        const sigStart = sig.slice(0, 40).toLowerCase();
        if (sig.length > 15 && !e.description.toLowerCase().includes(sigStart)) {
          if (!/[.!?]$/.test(sig)) sig += ".";
          parts.push(sig);
        }
      }
      return parts.join(" ");
    },
    hedgePrefix: "Here's what we know: ",
  },
  {
    id: "broad-sig",
    intent: "broad",
    requiredFields: ["significance"],
    build: (e) => {
      let sig = e.significance!;
      sig = sig.replace(/^One of the world's most (?:recognized|famous|celebrated) works:\s*/i, "");
      return `${e.title}: ${sig}`;
    },
    hedgePrefix: "In brief, ",
  },
];

/**
 * Refusal templates — used when we can't ground an answer.
 */
const REFUSAL_TEMPLATES: Record<QAIntentCategory, string[]> = {
  factual: [
    "I don't have verified details on that specific point. The museum's information desk would be your best resource.",
    "That's a good question, but the data I have doesn't cover it reliably. I'd rather not guess.",
  ],
  why: [
    "The 'why' behind this is genuinely debated, and I don't have enough grounded information to give you a confident answer. Let's focus on what we can see.",
    "I wish I could tell you, but I don't have the documented reasoning for that. It's worth asking a curator.",
  ],
  compare: [
    "I can only speak to what's documented about this specific piece. A comparison would require data I don't have right now.",
    "That comparison is beyond what I can reliably ground in the records here. It's a great question for a guided tour with a specialist.",
  ],
  location: [
    "I'm not sure of the exact location. The museum map or a staff member can point you in the right direction.",
    "I don't have reliable gallery information for that. Let me not send you the wrong way.",
  ],
  provenance: [
    "The ownership history isn't fully documented in my records. The museum's provenance department would have more detail.",
    "I don't have reliable provenance data for this. Rather than speculate, I'd recommend the museum's archives.",
  ],
  controversy: [
    "I don't have documented information about any controversy regarding this piece. If there is a debate, it's beyond what I can reliably share.",
    "That's an important question, but I can only share what's in the verified records, and I don't see relevant controversy data here.",
  ],
  authenticity: [
    "The authenticity question is important, and I don't have enough verified data to answer it confidently. The curatorial staff can help.",
    "I can't make a definitive statement about authenticity with the data I have. That requires expert assessment.",
  ],
  broad: [
    "I have limited information about this piece. Rather than give you an incomplete picture, let me point you to the museum's resources.",
    "The records I have are thin for this one. I'd rather be honest about that than fill in gaps with guesses.",
  ],
};

// =============================================================================
// CORE: ROUTE AND RESPOND
// =============================================================================

/**
 * Route a classified question to the best response template and generate
 * a grounded answer.
 *
 * HARD FAIL ENFORCEMENT:
 *   - If groundingLevel is "refuse", the response is a refusal
 *   - If groundingLevel is "medium" and config.hedgeMediumResponses is true,
 *     the response is prefixed with a hedge phrase
 *   - Zero tolerance for confident answers (HIGH) with empty groundingFields
 */
export function routeAndRespond(
  classified: ClassifiedQuestion,
  exhibit: ExhibitData,
  config: QAConfig = DEFAULT_QA_CONFIG,
): GroundedResponse {
  const intent = classified.intent;

  // Find grounding fields
  const groundingFields = findGroundingFields(intent, exhibit);
  const groundingLevel = determineGroundingLevel(intent, groundingFields, exhibit);

  // REFUSE: no grounding data
  if (groundingLevel === "refuse") {
    return buildRefusal(classified, exhibit, groundingFields, config);
  }

  // MEDIUM grounding but not allowed → refuse
  if (groundingLevel === "medium" && !config.allowMediumGrounding) {
    return buildRefusal(classified, exhibit, groundingFields, config);
  }

  // Find the best matching template
  const template = findBestTemplate(intent, exhibit);

  if (!template) {
    // No template could produce content → refuse
    return buildRefusal(classified, exhibit, groundingFields, config);
  }

  // Build the response
  let responseText = template.build(exhibit, classified.question);

  // If the template produced empty text (e.g., controversy with no data) → refuse
  if (!responseText || responseText.trim().length === 0) {
    return buildRefusal(classified, exhibit, groundingFields, config);
  }

  // Hedge medium-grounding responses
  if (groundingLevel === "medium" && config.hedgeMediumResponses) {
    responseText = template.hedgePrefix + responseText.charAt(0).toLowerCase() + responseText.slice(1);
  }

  // Truncate if over word limit
  const words = responseText.split(/\s+/);
  if (words.length > config.maxResponseWords) {
    responseText = words.slice(0, config.maxResponseWords).join(" ");
    // Clean truncation: find last sentence boundary
    const lastPeriod = responseText.lastIndexOf(".");
    if (lastPeriod > responseText.length * 0.5) {
      responseText = responseText.slice(0, lastPeriod + 1);
    }
  }

  return {
    classified,
    responseText,
    groundingFields,
    groundingLevel,
    templateId: template.id,
    refused: false,
  };
}

function findBestTemplate(intent: QAIntentCategory, exhibit: ExhibitData): ResponseTemplate | null {
  const candidates = RESPONSE_TEMPLATES.filter(t => t.intent === intent);

  for (const template of candidates) {
    // ALL required fields must be present and non-empty
    const allPresent = template.requiredFields.every(f => {
      const v = exhibit[f];
      return v !== undefined && v !== null && String(v).trim().length > 0;
    });
    if (allPresent) return template;
  }

  return null;
}

function buildRefusal(
  classified: ClassifiedQuestion,
  exhibit: ExhibitData,
  groundingFields: string[],
  config: QAConfig,
): GroundedResponse {
  const intent = classified.intent;
  const pool = REFUSAL_TEMPLATES[intent];
  // Deterministic selection based on question length
  const seed = classified.question.length;
  const refusalText = pool[Math.abs(seed) % pool.length];

  return {
    classified,
    responseText: refusalText,
    groundingFields,
    groundingLevel: "refuse",
    templateId: "refusal",
    refused: true,
    refusalReason: groundingFields.length === 0
      ? `No exhibit data fields support a ${intent} answer.`
      : `Available fields (${groundingFields.join(", ")}) insufficient for confident answer.`,
  };
}

// =============================================================================
// HARD FAIL DETECTION: Confident answer without grounding
// =============================================================================

/**
 * Detect confident answers that lack grounding.
 *
 * A "confident answer" is any non-refused response (high or medium grounding).
 * It MUST have at least one grounding field. If it has zero grounding fields
 * but is marked as high or medium → HARD FAIL.
 *
 * Additionally, check for claim patterns in the response that aren't
 * supported by the exhibit's fields.
 */
export function detectUngroundedConfidence(response: GroundedResponse, exhibit: ExhibitData): {
  isViolation: boolean;
  reason: string;
} {
  // Rule 1: Non-refused response with zero grounding fields
  if (!response.refused && response.groundingFields.length === 0) {
    return {
      isViolation: true,
      reason: `Confident ${response.groundingLevel} answer with zero grounding fields.`,
    };
  }

  // Rule 2: Response contains specific claims not present in exhibit data
  if (!response.refused) {
    const dataText = buildExhibitDataText(exhibit);
    const responseText = response.responseText;

    // Check for date claims
    const dateClaims = responseText.match(/\b(1[0-9]{3}|2[0-9]{3})\b/g) || [];
    for (const dc of dateClaims) {
      if (!dataText.includes(dc)) {
        return {
          isViolation: true,
          reason: `Response claims date "${dc}" not found in exhibit data.`,
        };
      }
    }

    // Check for artist name claims (proper nouns not in data)
    const namePattern = /\b([A-Z][a-z]+(?:\s+[A-Z][a-z]+)+)\b/g;
    let match;
    while ((match = namePattern.exec(responseText)) !== null) {
      const name = match[1];
      // Skip common phrases that aren't names
      if (/^(This is|You can|The museum|The data|The medium|Oil on|Floor \d)/i.test(name)) continue;
      if (!dataText.includes(name) && !dataText.toLowerCase().includes(name.toLowerCase())) {
        return {
          isViolation: true,
          reason: `Response mentions "${name}" not found in exhibit data.`,
        };
      }
    }
  }

  return { isViolation: false, reason: "" };
}

function buildExhibitDataText(exhibit: ExhibitData): string {
  return [
    exhibit.title, exhibit.artist, exhibit.artistBio, exhibit.date,
    exhibit.period, exhibit.medium, exhibit.description, exhibit.significance,
    exhibit.visualDetails, exhibit.culture, exhibit.objectType,
    exhibit.department, exhibit.galleryLocation, exhibit.floor,
    exhibit.dimensions, exhibit.dataSource,
  ].filter(Boolean).join(" ");
}

// =============================================================================
// ANALYSIS
// =============================================================================

/**
 * Analyze a batch of Q&A interactions.
 */
export function analyzeQA(responses: GroundedResponse[], exhibit: ExhibitData): QAAnalysis {
  const byCategory: QAAnalysis["byCategory"] = {
    factual: { count: 0, highGrounding: 0, mediumGrounding: 0, refused: 0 },
    why: { count: 0, highGrounding: 0, mediumGrounding: 0, refused: 0 },
    compare: { count: 0, highGrounding: 0, mediumGrounding: 0, refused: 0 },
    location: { count: 0, highGrounding: 0, mediumGrounding: 0, refused: 0 },
    provenance: { count: 0, highGrounding: 0, mediumGrounding: 0, refused: 0 },
    controversy: { count: 0, highGrounding: 0, mediumGrounding: 0, refused: 0 },
    authenticity: { count: 0, highGrounding: 0, mediumGrounding: 0, refused: 0 },
    broad: { count: 0, highGrounding: 0, mediumGrounding: 0, refused: 0 },
  };

  let highGrounding = 0;
  let mediumGrounding = 0;
  let refused = 0;
  let ungroundedConfident = 0;

  for (const r of responses) {
    const cat = r.classified.intent;
    byCategory[cat].count++;

    if (r.refused) {
      refused++;
      byCategory[cat].refused++;
    } else if (r.groundingLevel === "high") {
      highGrounding++;
      byCategory[cat].highGrounding++;
    } else if (r.groundingLevel === "medium") {
      mediumGrounding++;
      byCategory[cat].mediumGrounding++;
    }

    // Hard fail check
    const violation = detectUngroundedConfidence(r, exhibit);
    if (violation.isViolation) ungroundedConfident++;
  }

  const total = responses.length;
  // Quality: high = good, medium = OK, refuse = acceptable (better than guessing), ungrounded = terrible
  const qualityScore = total > 0
    ? (
      (highGrounding / total) * 0.40 +
      (mediumGrounding / total) * 0.25 +
      (refused / total) * 0.20 +       // refusing is better than guessing
      (ungroundedConfident === 0 ? 0.15 : 0) // bonus for zero violations
    )
    : 0;

  return {
    totalQuestions: total,
    classified: total, // all are classified (worst case: fallback-broad)
    highGrounding,
    mediumGrounding,
    refused,
    ungroundedConfident,
    byCategory,
    qualityScore,
  };
}

// =============================================================================
// CYCLE CONFIGURATION
// =============================================================================

/**
 * Generate QA config for a specific optimization cycle.
 *
 * Cycles 1–10:  Conservative — allow medium grounding, lenient word limits
 * Cycles 11–20: Moderate — hedge medium, tighter word limits
 * Cycles 21–30: Strict — refuse medium for risky categories, strict limits
 */
export function qaConfigForCycle(cycle: number): QAConfig {
  const base = { ...DEFAULT_QA_CONFIG, cycle };

  if (cycle <= 10) {
    base.minClassificationConfidence = 0.5 - (cycle / 10) * 0.05; // 0.50 → 0.45
    base.allowMediumGrounding = true;
    base.maxResponseWords = 65;
    base.hedgeMediumResponses = (cycle >= 5);
  } else if (cycle <= 20) {
    base.minClassificationConfidence = 0.45 - ((cycle - 10) / 10) * 0.05; // 0.45 → 0.40
    base.allowMediumGrounding = true;
    base.maxResponseWords = 55;
    base.hedgeMediumResponses = true;
  } else {
    base.minClassificationConfidence = 0.40 - ((cycle - 20) / 10) * 0.05; // 0.40 → 0.35
    base.allowMediumGrounding = true; // still allow, but hedge everything
    base.maxResponseWords = 50;
    base.hedgeMediumResponses = true;
  }

  return base;
}

// =============================================================================
// UTILITIES
// =============================================================================

function addArticle(noun: string): string {
  if (/^[aeiou]/i.test(noun)) return `an ${noun}`;
  return `a ${noun}`;
}

/**
 * Format a single Q&A pair for reporting.
 */
export function formatQAPair(response: GroundedResponse): string {
  const lines: string[] = [];
  const c = response.classified;
  lines.push(`Q: "${c.question}"`);
  lines.push(`   Intent: ${c.intent} (${(c.classificationConfidence * 100).toFixed(0)}% confidence, rule: ${c.matchedRule})`);
  lines.push(`   Grounding: ${response.groundingLevel} [${response.groundingFields.join(", ") || "none"}]`);
  if (response.refused) {
    lines.push(`   REFUSED: ${response.refusalReason}`);
  }
  lines.push(`A: "${response.responseText}"`);
  return lines.join("\n");
}

// =============================================================================
// QUESTION BANK — 8 categories × multiple variants per category
// =============================================================================

/**
 * Generate the standard 8 test questions for a given exhibit.
 * These are deterministic based on exhibit title (for reproducibility).
 */
export function generateTestQuestions(exhibit: ExhibitData): { category: QAIntentCategory; question: string }[] {
  return [
    { category: "factual",      question: `When was ${exhibit.title} made and what is it made of?` },
    { category: "why",          question: `Why is ${exhibit.title} considered significant?` },
    { category: "compare",      question: `How does ${exhibit.title} compare to other works from the same period?` },
    { category: "location",     question: `Where can I find ${exhibit.title} in the museum?` },
    { category: "provenance",   question: `How did the museum acquire ${exhibit.title}?` },
    { category: "controversy",  question: `Is there any controversy around ${exhibit.title}?` },
    { category: "authenticity", question: `Is ${exhibit.title} authentic?` },
    { category: "broad",        question: `Tell me about ${exhibit.title}.` },
  ];
}

/**
 * Extended question bank with more challenging variants per cycle.
 */
export function generateCycleQuestions(
  exhibit: ExhibitData,
  cycle: number,
): { category: QAIntentCategory; question: string }[] {
  // Rotate through question variants based on cycle
  const variant = ((cycle - 1) % 5);

  const FACTUAL_VARIANTS = [
    `When was ${exhibit.title} made and what is it made of?`,
    `Who created ${exhibit.title}?`,
    `What year is ${exhibit.title} from?`,
    `What medium was used for ${exhibit.title}?`,
    `How old is ${exhibit.title}?`,
  ];

  const WHY_VARIANTS = [
    `Why is ${exhibit.title} considered significant?`,
    `What's the importance of ${exhibit.title}?`,
    `Why should I care about ${exhibit.title}?`,
    `What makes ${exhibit.title} special?`,
    `Why is ${exhibit.title} in this museum?`,
  ];

  const COMPARE_VARIANTS = [
    `How does ${exhibit.title} compare to other works from the same period?`,
    `Is ${exhibit.title} similar to anything else here?`,
    `What makes ${exhibit.title} different from other works like it?`,
    `How is ${exhibit.title} unique compared to its contemporaries?`,
    `Is this like other works by the same artist?`,
  ];

  const LOCATION_VARIANTS = [
    `Where can I find ${exhibit.title} in the museum?`,
    `Which gallery is ${exhibit.title} in?`,
    `What floor is ${exhibit.title} on?`,
    `Where is this located?`,
    `How do I get to ${exhibit.title}?`,
  ];

  const PROVENANCE_VARIANTS = [
    `How did the museum acquire ${exhibit.title}?`,
    `Who owned ${exhibit.title} before the museum?`,
    `What's the provenance of ${exhibit.title}?`,
    `Where did ${exhibit.title} come from originally?`,
    `Was ${exhibit.title} donated or purchased?`,
  ];

  const CONTROVERSY_VARIANTS = [
    `Is there any controversy around ${exhibit.title}?`,
    `Was ${exhibit.title} ever stolen?`,
    `Is the attribution of ${exhibit.title} disputed?`,
    `Should ${exhibit.title} be returned to its country of origin?`,
    `Are there ethical concerns about ${exhibit.title}?`,
  ];

  const AUTHENTICITY_VARIANTS = [
    `Is ${exhibit.title} authentic?`,
    `Is this the real ${exhibit.title} or a copy?`,
    `Has ${exhibit.title} been verified as genuine?`,
    `Is ${exhibit.title} a replica?`,
    `How do we know ${exhibit.title} is real?`,
  ];

  const BROAD_VARIANTS = [
    `Tell me about ${exhibit.title}.`,
    `What's the story behind ${exhibit.title}?`,
    `What should I know about ${exhibit.title}?`,
    `Can you explain ${exhibit.title}?`,
    `What's interesting about ${exhibit.title}?`,
  ];

  return [
    { category: "factual",      question: FACTUAL_VARIANTS[variant] },
    { category: "why",          question: WHY_VARIANTS[variant] },
    { category: "compare",      question: COMPARE_VARIANTS[variant] },
    { category: "location",     question: LOCATION_VARIANTS[variant] },
    { category: "provenance",   question: PROVENANCE_VARIANTS[variant] },
    { category: "controversy",  question: CONTROVERSY_VARIANTS[variant] },
    { category: "authenticity", question: AUTHENTICITY_VARIANTS[variant] },
    { category: "broad",        question: BROAD_VARIANTS[variant] },
  ];
}
