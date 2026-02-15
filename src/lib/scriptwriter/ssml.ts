/**
 * SSML Helpers, Enrichment & Composition
 *
 * All SSML-related utilities for tour narration:
 *   - Basic wrappers (pause, emphasis, prosody)
 *   - Intra-sentence enrichment (sentence splitting, clause breaking)
 *   - Dynamic composition (emotion prosody, phase pauses, breath pauses)
 *
 * Split from tour-scriptwriter.ts lines 649-1733.
 */

import type { Language } from "../i18n/languages";
import type { EmotionalTone } from "@/types/tour";
import type { NarrativePhase } from "../narrative-first-builder";
import { naturalizeText } from "./text-naturalization";

// ═══════════════════════════════════════════════════════════════════════════════
// BASIC SSML HELPERS
// ═══════════════════════════════════════════════════════════════════════════════

export function wrapSSML(content: string): string {
  return `<speak>${content}</speak>`;
}

export function pause(ms: number): string {
  return `<break time="${ms}ms"/>`;
}

export function emphasis(text: string, level: "strong" | "moderate" | "reduced" = "moderate"): string {
  return `<emphasis level="${level}">${text}</emphasis>`;
}

/** 88% rate — noticeably slow but still human-paced. */
export function slow(text: string): string {
  return `<prosody rate="88%">${text}</prosody>`;
}

/** Gentle, warm delivery — 92% rate + soft volume. */
export function soft(text: string): string {
  return `<prosody volume="soft" rate="92%">${text}</prosody>`;
}

/** Thoughtful delivery — 90% rate, not funereal. */
export function contemplative(text: string): string {
  return `<prosody rate="90%">${text}</prosody>`;
}

/** Excited delivery — 110% rate for discovery moments. */
export function lively(text: string): string {
  return `<prosody rate="110%">${text}</prosody>`;
}

/** Conversational speed — 95%, indistinguishable from normal. */
export function measured(text: string): string {
  return `<prosody rate="95%">${text}</prosody>`;
}

// ═══════════════════════════════════════════════════════════════════════════════
// INTRA-SENTENCE SSML ENRICHMENT
// ═══════════════════════════════════════════════════════════════════════════════

const MAX_WORDS_WITHOUT_BREAK = 14;

const INTRA_PAUSE = {
  SENTENCE:       '350ms',
  SENTENCE_SHORT: '200ms',
  CLAUSE:         '200ms',
  LONG_CLAUSE:    '300ms',
};

function splitSentences(text: string): string {
  const ABBREV_SHIELD = "⟨DOT⟩";
  let result = text;
  result = result.replace(/\b(e\.g|i\.e|c|vs|St|Dr|Mr|Mrs|Ms|No|ca|etc)\.\s/gi, (match) =>
    match.replace(".", ABBREV_SHIELD),
  );
  result = result.replace(/\.{3}/g, `<break time="600ms"/>`);
  result = result.replace(/([^.!?]+[.!?])\s+(?=[A-Z"'\u201C\u00BF\u00A1])/g, (match, sentence) => {
    const wordCount = sentence.trim().split(/\s+/).length;
    const pauseMs = wordCount < 12 ? INTRA_PAUSE.SENTENCE_SHORT : INTRA_PAUSE.SENTENCE;
    return `${sentence}<break time="${pauseMs}"/> `;
  });
  result = result.replace(/—\s*/g, `<break time="150ms"/> `);
  result = result.replace(new RegExp(ABBREV_SHIELD, "g"), ".");
  return result;
}

function breakLongClauses(text: string): string {
  const parts = text.split(/(<break[^>]*\/>)/);
  return parts.map(part => {
    if (part.startsWith('<')) return part;
    const words = part.trim().split(/\s+/);
    if (words.length <= MAX_WORDS_WITHOUT_BREAK) return part;

    let result = part;
    result = result.replace(/;\s*/g, `;<break time="${INTRA_PAUSE.CLAUSE}"/> `);
    result = result.replace(/,\s*/g, (match, offset) => {
      const before = result.slice(0, offset);
      const lastBreak = Math.max(before.lastIndexOf("/>"), 0);
      const segmentSinceBreak = before.slice(lastBreak).trim();
      const wordsSinceBreak = segmentSinceBreak.split(/\s+/).filter(w => w.length > 0 && !w.startsWith("<")).length;
      if (wordsSinceBreak >= 4) {
        return `,<break time="${INTRA_PAUSE.CLAUSE}"/> `;
      }
      return match;
    });

    const finalParts = result.split(/(<break[^>]*\/>)/);
    return finalParts.map(fp => {
      if (fp.startsWith('<')) return fp;
      const fpWords = fp.trim().split(/\s+/);
      if (fpWords.length <= MAX_WORDS_WITHOUT_BREAK) return fp;
      const mid = Math.floor(fpWords.length / 2);
      return [
        fpWords.slice(0, mid).join(' '),
        `<break time="${INTRA_PAUSE.LONG_CLAUSE}"/>`,
        fpWords.slice(mid).join(' '),
      ].join(' ');
    }).join('');
  }).join('');
}

function autoEmphasis(text: string): string {
  let result = text;
  result = result.replace(/"([^"]+)"/g, `<emphasis level="moderate">"$1"</emphasis>`);
  result = result.replace(/'([^']+)'/g, `<emphasis level="reduced">'$1'</emphasis>`);
  result = result.replace(/\b([12]\d{3})\b/g, `<emphasis level="reduced">$1</emphasis>`);
  return result;
}

/**
 * Module-level active language for the current script generation run.
 * Set by setActiveLanguage() at the beginning of each tour generation.
 */
let _activeLanguage: Language = "en";

/** Set the active language for SSML enrichment. Called by writeScripts(). */
export function setActiveLanguage(lang: Language): void {
  _activeLanguage = lang;
}

/**
 * Full text-to-SSML enrichment pipeline for raw narration text.
 */
export function enrichSSML(text: string): string {
  if (!text || text.length === 0) return text;
  let result = naturalizeText(text, _activeLanguage);
  result = splitSentences(result);
  result = breakLongClauses(result);
  result = autoEmphasis(result);
  return result;
}

// ═══════════════════════════════════════════════════════════════════════════════
// DYNAMIC SSML COMPOSITION
// ═══════════════════════════════════════════════════════════════════════════════

/**
 * Wrap text in SSML prosody appropriate for the stop's emotional tone.
 */
export function emotionProsody(text: string, tone: EmotionalTone): string {
  const wordCount = text.split(/\s+/).length;
  const isShort = wordCount < 12;

  switch (tone) {
    case "curiosity":
      return isShort
        ? `<prosody rate="105%" pitch="+1st">${text}</prosody>`
        : `<prosody rate="102%">${text}</prosody>`;
    case "wonder":
      return isShort
        ? `<prosody rate="90%" pitch="+2st" volume="soft">${text}</prosody>`
        : `<prosody rate="92%" pitch="+1st">${text}</prosody>`;
    case "reverence":
      return isShort
        ? `<prosody rate="88%" volume="soft">${text}</prosody>`
        : `<prosody rate="92%" volume="soft">${text}</prosody>`;
    case "melancholy":
      return isShort
        ? `<prosody rate="88%" volume="soft" pitch="-2st">${text}</prosody>`
        : `<prosody rate="92%" volume="soft" pitch="-1st">${text}</prosody>`;
    case "playfulness":
      return isShort
        ? `<prosody rate="110%" pitch="+2st">${text}</prosody>`
        : `<prosody rate="105%" pitch="+1st">${text}</prosody>`;
    case "admiration":
      return isShort
        ? `<prosody rate="90%" pitch="+1st">${text}</prosody>`
        : `<prosody rate="95%" pitch="+1st">${text}</prosody>`;
    case "discomfort":
      return isShort
        ? `<prosody rate="88%" pitch="-2st">${text}</prosody>`
        : `<prosody rate="92%" pitch="-1st">${text}</prosody>`;
    case "critique":
      return measured(text);
    default:
      return text;
  }
}

/** Phase-appropriate pause weight. */
export function phasePause(phase: NarrativePhase): string {
  switch (phase) {
    case "orientation": return pause(400);
    case "rising":      return pause(450);
    case "climax":      return pause(600);
    case "reflection":  return pause(500);
  }
}

/** Breathing pause — 350ms, close to natural conversational breathing. */
export function breathPause(): string {
  return `<break time="350ms"/>`;
}

/** Dramatic beat — 800ms before reveals or emotional turns. */
export function dramaticBeat(): string {
  return `<break time="800ms"/>`;
}
