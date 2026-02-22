/**
 * Pacing Enforcement — AGENTS.md Rule #8: Tour Pacing Policy
 *
 * Phase word count ranges:
 *   - opening (first 25%): max 120 words
 *   - middle  (25%-75%):   150-250 words
 *   - closing (final 25%): 100-180 words
 *
 * Depth enforcement:
 *   - opening: Flesch-Kincaid grade ≤ 8 (simple vocabulary)
 *   - middle:  domain terms allowed (no grade cap)
 *   - closing: must reference at least one earlier stop by name
 */

import type { PacingScore, PacingPhase } from "@/types/tour";

/** Word count limits per pacing phase */
export const PACING_WORD_LIMITS: Record<PacingPhase, { min: number; max: number }> = {
  opening: { min: 50, max: 120 },
  middle:  { min: 150, max: 250 },
  closing: { min: 100, max: 180 },
};

/** Target Flesch-Kincaid grade for opening stops */
export const OPENING_MAX_FK_GRADE = 8;

/**
 * Determine the pacing phase of a stop based on its index and total count.
 * Uses the same 25%-50%-25% split as AGENTS.md rule #8.
 */
export function determinePacingPhase(stopIndex: number, totalStops: number): PacingPhase {
  if (totalStops <= 2) {
    return stopIndex === 0 ? "opening" : "closing";
  }
  if (totalStops <= 4) {
    if (stopIndex === 0) return "opening";
    if (stopIndex >= totalStops - 1) return "closing";
    return "middle";
  }
  const progress = stopIndex / (totalStops - 1);
  if (progress < 0.25) return "opening";
  if (progress >= 0.75) return "closing";
  return "middle";
}

/**
 * Estimate Flesch-Kincaid grade level for a text.
 *
 * FK Grade = 0.39 × (words/sentences) + 11.8 × (syllables/words) − 15.59
 *
 * Uses a simple heuristic syllable counter (vowel groups).
 */
export function estimateFleschKincaidGrade(text: string): number {
  if (!text || text.trim().length === 0) return 0;

  const sentences = text.split(/[.!?]+/).filter(s => s.trim().length > 0);
  const words = text.split(/\s+/).filter(w => w.length > 0);

  if (sentences.length === 0 || words.length === 0) return 0;

  let totalSyllables = 0;
  for (const word of words) {
    totalSyllables += countSyllables(word);
  }

  const wordsPerSentence = words.length / sentences.length;
  const syllablesPerWord = totalSyllables / words.length;

  const grade = 0.39 * wordsPerSentence + 11.8 * syllablesPerWord - 15.59;
  return Math.max(0, Math.round(grade * 10) / 10);
}

/**
 * Count syllables in a word using a vowel-group heuristic.
 * Not perfect, but sufficient for readability scoring.
 */
function countSyllables(word: string): number {
  const clean = word.toLowerCase().replace(/[^a-z]/g, "");
  if (clean.length <= 2) return 1;

  // Count vowel groups
  const vowelGroups = clean.match(/[aeiouy]+/g);
  let count = vowelGroups ? vowelGroups.length : 1;

  // Subtract silent -e at end (unless the word is very short)
  if (clean.endsWith("e") && clean.length > 3) count--;

  // Common suffixes that add syllables
  if (clean.endsWith("le") && clean.length > 3 && !/[aeiouy]/.test(clean[clean.length - 3])) count++;

  return Math.max(count, 1);
}

/**
 * Find references to earlier stop titles within a script.
 * Returns an array of matched stop titles.
 */
export function findBackReferences(
  script: string,
  earlierStopTitles: string[],
): string[] {
  if (!script || earlierStopTitles.length === 0) return [];
  const lower = script.toLowerCase();
  const found: string[] = [];

  for (const title of earlierStopTitles) {
    if (!title || title.length < 3) continue;
    const titleLower = title.toLowerCase();
    const titleWords = titleLower.split(/\s+/);
    const shortTitle = titleWords.slice(0, Math.min(3, titleWords.length)).join(" ");
    if (lower.includes(titleLower) || (shortTitle.length >= 5 && lower.includes(shortTitle))) {
      found.push(title);
    }
  }

  return found;
}

/**
 * Compute the full PacingScore for a stop.
 */
export function computePacingScore(
  plainText: string,
  stopIndex: number,
  totalStops: number,
  earlierStopTitles: string[],
): PacingScore {
  const phase = determinePacingPhase(stopIndex, totalStops);
  const wordCount = plainText.split(/\s+/).filter(w => w.length > 0).length;
  const limits = PACING_WORD_LIMITS[phase];
  const readingGradeLevel = estimateFleschKincaidGrade(plainText);
  const backReferences = phase === "closing"
    ? findBackReferences(plainText, earlierStopTitles)
    : [];

  const shortEnough = wordCount <= limits.max;

  let deepEnough: boolean;
  switch (phase) {
    case "opening":
      deepEnough = readingGradeLevel <= OPENING_MAX_FK_GRADE;
      break;
    case "middle":
      deepEnough = wordCount >= limits.min;
      break;
    case "closing":
      deepEnough = wordCount >= limits.min;
      break;
  }

  const reflectiveEnough = phase === "closing"
    ? backReferences.length > 0
    : true;

  return {
    phase,
    wordCount,
    shortEnough,
    deepEnough,
    reflectiveEnough,
    readingGradeLevel,
    backReferences,
  };
}

/**
 * Trim a plain text to fit within a word limit.
 * Removes acts from the end (preserving the hook and first content acts).
 * Returns trimmed text with preserved sentence boundaries.
 */
export function trimToWordLimit(text: string, maxWords: number): string {
  const words = text.split(/\s+/).filter(w => w.length > 0);
  if (words.length <= maxWords) return text;

  const truncated = words.slice(0, maxWords).join(" ");
  const lastSentenceEnd = Math.max(
    truncated.lastIndexOf("."),
    truncated.lastIndexOf("!"),
    truncated.lastIndexOf("?"),
  );
  if (lastSentenceEnd > truncated.length * 0.5) {
    return truncated.substring(0, lastSentenceEnd + 1);
  }
  return truncated + "...";
}
