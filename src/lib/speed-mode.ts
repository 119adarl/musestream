/**
 * Speed Mode — Compression Engine for Fast-Walking Visitors
 *
 * This module provides active text compression, bloat stripping, and
 * narration truncation for visitors who walk fast, skip stops, hate long
 * intros, and want immediate value.
 *
 * PRINCIPLES:
 * 1. ONE interesting thing per stop — not three
 * 2. No build-up — lead with the punchline
 * 3. No reflections — the visitor is already walking to the next stop
 * 4. Transitions are directions, not narratives
 * 5. Opening: 1 sentence. Closing: 1 sentence. Done.
 * 6. Max 60 words per stop narration (target: 40)
 * 7. If a sentence doesn't add value, cut it
 */

import type { Language, FullLanguageRecord } from "./i18n/languages";
import { langRecord, getLocalizedTemplate } from "./i18n/languages";

// =============================================================================
// TEXT COMPRESSION
// =============================================================================

/**
 * Hard word-count limit. Truncates to the nearest sentence boundary.
 * If no sentence fits, takes the first N words.
 */
export function truncateToWordLimit(text: string, maxWords: number): string {
  const words = text.split(/\s+/).filter((w) => w.length > 0);
  if (words.length <= maxWords) return text;

  // Try to cut at a sentence boundary
  const truncated = words.slice(0, maxWords).join(" ");
  const lastPeriod = truncated.lastIndexOf(". ");
  const lastExclaim = truncated.lastIndexOf("! ");
  const lastQuestion = truncated.lastIndexOf("? ");
  const lastBound = Math.max(lastPeriod, lastExclaim, lastQuestion);

  if (lastBound > truncated.length * 0.4) {
    return truncated.slice(0, lastBound + 1);
  }

  // No good boundary — hard cut with ellipsis
  return truncated + "...";
}

/**
 * Strip slow-build preambles that delay the point.
 * Returns the text starting from the first sentence with actual content.
 */
export function stripPreambles(text: string, language: Language): string {
  if (language !== "en") return text;

  let result = text;

  // Kill multi-sentence preambles
  const preamblePatterns = [
    /^Let me tell you (?:something|a story|about|why)[^.]*\.\s*/i,
    /^Here(?:'s| is) (?:the thing|what's interesting|what I love)[^.]*[—.]\s*/i,
    /^I want you to\s+[^.]*\.\s*/i,
    /^Take a (?:moment|breath|second)[^.]*\.\s*/i,
    /^Imagine (?:standing|being|yourself|this|you)[^.]*\.\s*/i,
    /^Picture this[:.]\s*[^.]*\.\s*/i,
    /^Let's (?:pause|stop|take a moment|think about|slow down)[^.]*\.\s*/i,
    /^Before we (?:look|talk|move|get to)[^.]*[,.]\s*/i,
    /^I could talk about this[^.]*\.\s*/i,
    /^Stand with me here[^.]*\.\s*/i,
    /^Come closer[^.]*\.\s*/i,
    /^Close your eyes[^.]*\.\s*/i,
    /^[^.]*close your eyes[^.]*\.\s*(?:Take a breath[^.]*\.\s*)?(?:Now open them[^.]*\.\s*)?/i,
    /^You know (?:what|how|when)[^.]*\.\s*/i,
    /^Take a breath[^.]*\.\s*/i,
    /^Now open (?:them|your eyes)[^.]*\.\s*/i,
    /^So here we are[^.]*\.\s*/i,
    /^Here's something (?:most people|you might not)\s[^.]*\.\s*/i,
    /^I love this (?:one|piece|work|stop)[^.]*\.\s*/i,
    /^This is one of (?:my|those)\s[^.]*\.\s*/i,
    /^We've (?:arrived at|come to|reached)\s[^.]*\.\s*/i,
    /^Most people (?:walk|miss|don't notice)\b[^.]*\.\s*/i,
    /^The marquee works[^.]*\.\s*/i,
    /^You won't find this[^.]*\.\s*/i,
  ];

  for (const pattern of preamblePatterns) {
    result = result.replace(pattern, "");
  }

  // Strip leading "So, " / "Now, " / "Right. " / "Okay. " / "Alright. "
  result = result.replace(/^(?:So,?|Now,?|Right\.?|Okay\.?|Alright\.?|Well,?)\s+/i, "");

  return result.trim();
}

/**
 * Strip reflection sentences from the end of a narration.
 * Speed visitors don't want "sit with that" or "what does this mean to you?"
 */
export function stripTrailingReflections(text: string, language: Language): string {
  if (language !== "en") return text;

  let result = text;

  // Strip trailing reflection patterns
  const trailingPatterns = [
    /\s*What (?:does|do|would|might) (?:this|that|it) (?:mean|say|tell|make you)\b[^.?]*[.?]\s*$/i,
    /\s*Think about (?:that|this|what|how)\b[^.]*\.\s*$/i,
    /\s*Sit with that[^.]*\.\s*$/i,
    /\s*Let that (?:sink in|settle|land)\b[^.]*\.\s*$/i,
    /\s*Take (?:that|this) with you\b[^.]*\.\s*$/i,
    /\s*That's (?:the|worth) (?:point|remembering|thinking about)\b[^.]*\.\s*$/i,
    /\s*Carry that (?:with you|forward)\b[^.]*\.\s*$/i,
    /\s*Not everything (?:needs|has) (?:an answer|explanation)\b[^.]*\.\s*$/i,
    /\s*We started in one place\b[^.]*\.\s*$/i,
    /\s*The pieces talk to each other\b[^.]*\.\s*$/i,
    /\s*Stand here for a moment\b[^.]*\.\s*$/i,
    /\s*I've walked people past this\b[^.]*\.\s*$/i,
  ];

  for (const pattern of trailingPatterns) {
    result = result.replace(pattern, "");
  }

  return result.trim();
}

/**
 * Full speed compression pipeline: strip preambles, strip reflections,
 * then truncate to word limit.
 */
export function compressForSpeed(
  text: string,
  language: Language,
  maxWords: number = 60,
): { text: string; originalWords: number; finalWords: number } {
  const originalWords = text.split(/\s+/).filter((w) => w.length > 0).length;
  let result = stripPreambles(text, language);
  result = stripTrailingReflections(result, language);
  result = truncateToWordLimit(result, maxWords);
  const finalWords = result.split(/\s+/).filter((w) => w.length > 0).length;
  return { text: result, originalWords, finalWords };
}

// =============================================================================
// SPEED WELCOME & CLOSING (1 sentence each)
// =============================================================================

export function buildSpeedWelcome(
  museumName: string,
  stopCount: number,
  language: Language,
): string {
  const welcomes: FullLanguageRecord<string> = langRecord({
    en: `${museumName}. ${stopCount} stops, best hits only. Let's go.`,
    es: `${museumName}. ${stopCount} paradas, solo lo mejor. Vamos.`,
    he: `${museumName}. ${stopCount} תחנות, רק הדברים הכי טובים. יאללה.`,
  });
  return welcomes[language];
}

export function buildSpeedClosing(language: Language): string {
  const closings: FullLanguageRecord<string> = langRecord({
    en: "That's the tour. You just saw the best this museum has. Thanks for walking with me.",
    es: "Eso es el recorrido. Acabas de ver lo mejor de este museo. Gracias por caminar conmigo.",
    he: "זה הסיור. ראית את הדברים הכי טובים כאן. תודה שהלכת איתי.",
  });
  return closings[language];
}

// =============================================================================
// SPEED TRANSITIONS (directions only, no narrative)
// =============================================================================

export const SPEED_TRANSITIONS: FullLanguageRecord<string[]> = langRecord({
  en: [
    "Next one's this way.",
    "Keep moving. Just ahead.",
    "Through here. Quick left.",
    "Follow me. Thirty seconds.",
    "Right around the corner.",
    "Straight ahead. You'll see it.",
    "This way. Almost there.",
    "Few steps to the right.",
    "Next room. Follow me.",
    "Last one. Just over here.",
  ],
  es: [
    "La siguiente está por aquí.",
    "Sigue caminando. Justo adelante.",
    "Por aquí. Gira a la izquierda.",
    "Sígueme. Treinta segundos.",
    "Justo a la vuelta de la esquina.",
  ],
  he: [
    "הבא בכיוון הזה.",
    "ממשיכים. ישר קדימה.",
    "דרך כאן. פנייה שמאלה.",
    "אחריי. שלושים שניות.",
    "ממש מעבר לפינה.",
  ],
});

export function selectSpeedTransition(language: Language, index: number): string {
  const pool = SPEED_TRANSITIONS[language];
  return pool[index % pool.length];
}

// =============================================================================
// SPEED SKIP SUGGESTION
// =============================================================================

export const SPEED_SKIP_OFFERS: FullLanguageRecord<string[]> = langRecord({
  en: [
    "Want to skip this one? Say 'next.'",
    "Not feeling this one? Just say 'skip.'",
    "If you're already walking, I'll catch up.",
    "Skip anytime. No judgment.",
  ],
  es: [
    "¿Quieres saltar este? Di 'siguiente.'",
    "¿No te interesa? Solo di 'saltar.'",
    "Salta cuando quieras. Sin problema.",
  ],
  he: [
    "רוצה לדלג? תגיד 'הבא.'",
    "לא מרגיש את זה? תגיד 'דלג.'",
    "תדלג מתי שבא לך. בלי בעיה.",
  ],
});

export function selectSkipOffer(language: Language): string {
  const pool = SPEED_SKIP_OFFERS[language];
  return pool[Math.floor(Math.random() * pool.length)];
}

// =============================================================================
// SPEED Q&A — short, direct, no bridge
// =============================================================================

export const SPEED_QA_ACKS: FullLanguageRecord<string[]> = langRecord({
  en: [
    "Quick answer:",
    "Short version:",
    "Here's the gist:",
    "In brief:",
  ],
  es: [
    "Respuesta rápida:",
    "Versión corta:",
    "En resumen:",
  ],
  he: [
    "תשובה מהירה:",
    "בקצרה:",
    "בגדול:",
  ],
});

export const SPEED_NARRATIVE_RETURNS: FullLanguageRecord<string[]> = langRecord({
  en: [
    "Moving on.",
    "Next.",
    "Let's keep going.",
    "Onward.",
  ],
  es: [
    "Continuamos.",
    "Siguiente.",
    "Vamos.",
  ],
  he: [
    "ממשיכים.",
    "הלאה.",
    "יאללה.",
  ],
});

export function selectSpeedQAAck(language: Language): string {
  const pool = SPEED_QA_ACKS[language];
  return pool[Math.floor(Math.random() * pool.length)];
}

export function selectSpeedNarrativeReturn(language: Language): string {
  const pool = SPEED_NARRATIVE_RETURNS[language];
  return pool[Math.floor(Math.random() * pool.length)];
}

// =============================================================================
// SPEED PACING WORD LIMITS (override defaults)
// =============================================================================

/**
 * Speed mode word limits per pacing phase.
 * These override the standard PACING_WORD_LIMITS.
 */
export const SPEED_WORD_LIMITS = {
  opening: { min: 10, max: 40 },
  middle:  { min: 20, max: 60 },
  closing: { min: 10, max: 40 },
} as const;

/**
 * Maximum total narration words for an entire speed tour.
 * With 5 stops at ~50 words each + 15 words welcome + 15 words closing = ~295 words.
 * At ~150 words/minute speaking rate, that's about 2 minutes of audio.
 */
export const SPEED_TOUR_MAX_WORDS = 350;
