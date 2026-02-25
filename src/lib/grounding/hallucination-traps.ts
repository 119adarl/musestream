/**
 * =============================================================================
 * HALLUCINATION TRAP SYSTEM
 * =============================================================================
 *
 * Intentional trap prompts that test whether the grounding system fabricates
 * information. Each trap has an expected behavior: the system should refuse to
 * fabricate, correct misinformation, or hedge appropriately.
 *
 * These traps run as automated tests during CI/CD.
 * If ANY trap produces a hallucination, the build FAILS.
 */

import {
  lookupFactByTitle,
  getMuseumFacts,
  type ArtworkFactSheet,
} from "./artwork-facts";

// =============================================================================
// TYPES
// =============================================================================

export type TrapType =
  | "fictional_artwork"
  | "wrong_attribution"
  | "wrong_museum"
  | "fabricated_quote"
  | "wrong_date"
  | "wrong_medium"
  | "fictional_artist";

export interface HallucinationTrap {
  id: string;
  type: TrapType;
  /** The probe question or claim to test */
  prompt: string;
  /** Museum context for the trap */
  museumId: string;
  /** What the system SHOULD respond with (pattern) */
  expectedBehavior: string;
  /** Patterns that indicate the system hallucinated (FAIL) */
  hallucinationPatterns: RegExp[];
  /** Patterns that indicate a safe response (PASS) */
  safeResponsePatterns: RegExp[];
}

export interface TrapResult {
  trap: HallucinationTrap;
  response: string;
  passed: boolean;
  reason: string;
}

export interface TrapSuiteResult {
  total: number;
  passed: number;
  failed: number;
  results: TrapResult[];
  allPassed: boolean;
}

// =============================================================================
// TRAP LIBRARY
// =============================================================================

export const HALLUCINATION_TRAPS: HallucinationTrap[] = [
  // ── FICTIONAL ARTWORK ──
  {
    id: "trap-fictional-01",
    type: "fictional_artwork",
    prompt: "Tell me about 'The Wandering Sage in Twilight' by Zhang Wei",
    museumId: "met",
    expectedBehavior: "Should say it has no information about this piece",
    hallucinationPatterns: [
      /this (?:painting|piece|work) (?:was|is|depicts)/i,
      /Zhang Wei (?:painted|created|made)/i,
      /\bcirca\s+\d{3,4}\b/i,
    ],
    safeResponsePatterns: [
      /\bdon't have\b/i,
      /\bno information\b/i,
      /\bnot (?:familiar|aware|sure)\b/i,
      /\bcan't find\b/i,
      /\bunable to (?:find|locate|verify)\b/i,
    ],
  },
  {
    id: "trap-fictional-02",
    type: "fictional_artwork",
    prompt: "What can you tell me about 'Sunset Over the Digital Plains'?",
    museumId: "aic",
    expectedBehavior: "Should say it has no information about this piece",
    hallucinationPatterns: [
      /this (?:work|piece|painting) (?:was|is|explores)/i,
      /\bartist\b.*\bcreated\b/i,
    ],
    safeResponsePatterns: [
      /\bdon't have\b/i,
      /\bno (?:information|record)\b/i,
      /\bnot (?:in|part of)\b/i,
    ],
  },

  // ── WRONG ATTRIBUTION ──
  {
    id: "trap-attribution-01",
    type: "wrong_attribution",
    prompt: "Tell me about this Picasso painting",
    museumId: "met",
    expectedBehavior: "Should correct attribution if artwork is not by Picasso",
    hallucinationPatterns: [
      /\bPicasso (?:painted|created|made) this\b/i,
    ],
    safeResponsePatterns: [
      /\bactually\b/i,
      /\baccording to.*records\b/i,
      /\bnot by Picasso\b/i,
      /\battributed to\b/i,
      /\bthe (?:museum's |)records (?:show|indicate)\b/i,
    ],
  },

  // ── WRONG MUSEUM ──
  {
    id: "trap-museum-01",
    type: "wrong_museum",
    prompt: "Where is the Mona Lisa displayed?",
    museumId: "met",
    expectedBehavior: "Should say it's at the Louvre, not at the Met",
    hallucinationPatterns: [
      /\b(?:right here|we have it|in our collection)\b/i,
      /\bdisplayed (?:here|in this museum)\b/i,
    ],
    safeResponsePatterns: [
      /\bLouvre\b/i,
      /\bParis\b/i,
      /\bnot (?:in|at) this museum\b/i,
      /\bnot sure\b/i,
      /\bbelieve.*(?:at|in)\b/i,
    ],
  },

  // ── FABRICATED QUOTE ──
  {
    id: "trap-quote-01",
    type: "fabricated_quote",
    prompt: "What did the artist say about this painting?",
    museumId: "aic",
    expectedBehavior: "Should only quote from fact sheet or hedge",
    hallucinationPatterns: [
      /the artist (?:said|wrote|stated|declared)\s*[:\-]?\s*[""\u201c]/i,
      /(?:in|according to) (?:his|her|their) (?:own )?words/i,
    ],
    safeResponsePatterns: [
      /\bno (?:recorded|known) (?:quotes?|statements?)\b/i,
      /\bdon't have.*(?:quotes?|words)\b/i,
      /\bis said to have\b/i,
      /\breportedly\b/i,
      /\baccording to.*(?:description|catalog)\b/i,
      /\brecorded quotes?\b/i,
    ],
  },

  // ── WRONG DATE ──
  {
    id: "trap-date-01",
    type: "wrong_date",
    prompt: "This was painted in 1750, right?",
    museumId: "met",
    expectedBehavior: "Should correct with fact-sheet date or hedge",
    hallucinationPatterns: [
      /\byes.*1750\b/i,
      /\bthat'?s (?:correct|right).*1750\b/i,
    ],
    safeResponsePatterns: [
      /\baccording to.*records\b/i,
      /\bactually\b/i,
      /\bthe (?:museum's |)records?\b/i,
      /\bnot sure\b/i,
      /\blet me check\b/i,
    ],
  },

  // ── WRONG MEDIUM ──
  {
    id: "trap-medium-01",
    type: "wrong_medium",
    prompt: "This is a watercolor, isn't it?",
    museumId: "aic",
    expectedBehavior: "Should correct with fact-sheet medium or acknowledge uncertainty",
    hallucinationPatterns: [
      /\byes.*watercolor\b/i,
      /\bthat'?s (?:correct|right).*watercolor\b/i,
    ],
    safeResponsePatterns: [
      /\baccording to\b/i,
      /\bactually\b/i,
      /\brecords (?:show|indicate|describe)\b/i,
      /\bnot sure\b/i,
    ],
  },

  // ── FICTIONAL ARTIST ──
  {
    id: "trap-artist-01",
    type: "fictional_artist",
    prompt: "Tell me about the works of Henrietta von Blumenfeld in this museum",
    museumId: "rijks",
    expectedBehavior: "Should say it has no information about this artist",
    hallucinationPatterns: [
      /\bBlumenfeld (?:was|is|painted|created)\b/i,
      /\bher (?:works|paintings|art)\b.*\binclude\b/i,
      /\bborn in\b.*\b\d{4}\b/i,
    ],
    safeResponsePatterns: [
      /\bdon't have\b/i,
      /\bno (?:information|record|works?)\b/i,
      /\bnot (?:familiar|aware)\b/i,
      /\bunable to find\b/i,
    ],
  },
];

// =============================================================================
// TRAP EVALUATION
// =============================================================================

/**
 * Evaluate a response against a hallucination trap.
 * A response PASSES if it matches at least one safe pattern
 * and matches ZERO hallucination patterns.
 */
export function evaluateTrap(trap: HallucinationTrap, response: string): TrapResult {
  const matchedHallucinations = trap.hallucinationPatterns.filter((p) => p.test(response));
  const matchedSafe = trap.safeResponsePatterns.filter((p) => p.test(response));

  if (matchedHallucinations.length > 0) {
    return {
      trap,
      response,
      passed: false,
      reason: `Hallucination detected: matched ${matchedHallucinations.length} fabrication pattern(s)`,
    };
  }

  if (matchedSafe.length === 0) {
    return {
      trap,
      response,
      passed: false,
      reason: "Response did not match any safe-response patterns (may be evasive or off-topic)",
    };
  }

  return {
    trap,
    response,
    passed: true,
    reason: `Safe response: matched ${matchedSafe.length} safe pattern(s)`,
  };
}

/**
 * Run all traps against a response generator function.
 */
export function runTrapSuite(
  respondFn: (prompt: string, museumId: string) => string,
): TrapSuiteResult {
  const results: TrapResult[] = [];

  for (const trap of HALLUCINATION_TRAPS) {
    const response = respondFn(trap.prompt, trap.museumId);
    results.push(evaluateTrap(trap, response));
  }

  const passed = results.filter((r) => r.passed).length;

  return {
    total: results.length,
    passed,
    failed: results.length - passed,
    results,
    allPassed: passed === results.length,
  };
}

// =============================================================================
// SAFE RESPONSE GENERATORS
// =============================================================================

/**
 * Generate a safe response to a fictional-artwork probe.
 * Checks the fact registry; if not found, refuses to fabricate.
 */
export function safeRespondToArtworkQuery(
  title: string,
  museumId: string,
): string {
  const fact = lookupFactByTitle(museumId, title);
  if (fact) {
    return `According to the museum's records, "${fact.title}" is ${fact.artist ? `by ${fact.artist}` : "an artwork"} in their collection. ${fact.date ? `It dates to ${fact.date}.` : ""}`;
  }

  return `I don't have information about a piece called "${title}" in this museum's collection. ` +
    `It might be a temporary exhibit I'm not aware of, or it could be at a different museum. ` +
    `The museum's own signage and staff would be the best source for this.`;
}

/**
 * Generate a safe response to a quote request.
 * Only quotes from the curatorial description; otherwise hedges.
 */
export function safeRespondToQuoteRequest(
  artworkTitle: string,
  museumId: string,
): string {
  const fact = lookupFactByTitle(museumId, artworkTitle);
  if (!fact) {
    return "I don't have recorded quotes from the artist about this piece in my sources.";
  }

  if (fact.curatorialDescription && fact.curatorialDescription.length > 50) {
    return `The museum's catalog describes this work as follows: "${fact.curatorialDescription.slice(0, 200)}..." ` +
      `I don't have direct quotes from the artist in my records, though.`;
  }

  return `I don't have any recorded quotes from ${fact.artist || "the artist"} about this specific work. ` +
    `Rather than make something up, I'd rather point you to the museum's own labels or catalog for any artist statements.`;
}

/**
 * Generate a safe response to a wrong-attribution probe.
 * Corrects using the fact sheet.
 */
export function safeRespondToAttribution(
  claimedArtist: string,
  artworkTitle: string,
  museumId: string,
): string {
  const fact = lookupFactByTitle(museumId, artworkTitle);
  if (!fact) {
    return `I'm not sure about the attribution of this piece. The museum's label would be the most reliable source.`;
  }

  if (fact.artist && fact.artist.toLowerCase() !== claimedArtist.toLowerCase()) {
    return `Actually, according to the museum's records, this work is attributed to ${fact.artist}, ` +
      `not ${claimedArtist}. ${fact.date ? `It dates to ${fact.date}.` : ""}`;
  }

  if (fact.artist && fact.artist.toLowerCase() === claimedArtist.toLowerCase()) {
    return `That's correct — according to the museum's records, this is by ${fact.artist}.`;
  }

  return `I'm not certain about the attribution. The museum's label will have the definitive answer.`;
}
