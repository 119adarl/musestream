/**
 * Content SSML — Speech Synthesis Markup Language utilities and narration creation.
 * Extracted from tour-content-generator.ts (ARCH-04).
 */

import type { Language } from "../i18n/languages";
import type { GeneratedContent, ContentGenerationInput } from "./content-types";
import { generateTourClosing } from "./content-closing";

// ============================================================================
// SSML (Speech Synthesis Markup Language) UTILITIES
// ============================================================================
// All narration MUST be wrapped in SSML for proper TTS delivery.
// Plain text input to TTS is NOT acceptable.
//
// Required SSML elements:
//   - <break time="..."/> for natural pauses
//   - <emphasis level="..."/> for important words
//   - Varied sentence lengths for natural rhythm
// ============================================================================

/**
 * SSML break/pause durations
 */
export const SSML_PAUSE = {
  /** Brief breath pause (200ms) - between phrases */
  breath: '200ms',
  /** Short pause (400ms) - between related sentences */
  short: '400ms',
  /** Medium pause (600ms) - between ideas */
  medium: '600ms',
  /** Long pause (800ms) - for dramatic effect */
  long: '800ms',
  /** Very long pause (1200ms) - major transitions */
  veryLong: '1200ms',
  /** Contemplative pause (2000ms) - for reflection */
  contemplative: '2s',
  /** Silence marker (5-10 seconds) - intentional silence */
  silence: '5s',
} as const;

/**
 * SSML emphasis levels
 */
export type SSMLEmphasisLevel = 'strong' | 'moderate' | 'reduced' | 'none';

/**
 * SSML prosody settings for varying delivery
 */
export interface SSMLProsody {
  rate?: 'x-slow' | 'slow' | 'medium' | 'fast' | 'x-fast' | string;
  pitch?: 'x-low' | 'low' | 'medium' | 'high' | 'x-high' | string;
  volume?: 'silent' | 'x-soft' | 'soft' | 'medium' | 'loud' | 'x-loud' | string;
}

/**
 * Create an SSML break element
 */
export function ssmlBreak(time: string): string {
  return `<break time="${time}"/>`;
}

/**
 * Create an SSML emphasis element
 */
export function ssmlEmphasis(text: string, level: SSMLEmphasisLevel = 'moderate'): string {
  if (level === 'none') return text;
  return `<emphasis level="${level}">${text}</emphasis>`;
}

/**
 * Create an SSML prosody element for rate/pitch/volume changes
 */
export function ssmlProsody(text: string, settings: SSMLProsody): string {
  const attrs: string[] = [];
  if (settings.rate) attrs.push(`rate="${settings.rate}"`);
  if (settings.pitch) attrs.push(`pitch="${settings.pitch}"`);
  if (settings.volume) attrs.push(`volume="${settings.volume}"`);
  
  if (attrs.length === 0) return text;
  return `<prosody ${attrs.join(' ')}>${text}</prosody>`;
}

/**
 * Create an SSML say-as element for special pronunciation
 */
export function ssmlSayAs(text: string, interpretAs: 'date' | 'time' | 'telephone' | 'cardinal' | 'ordinal' | 'characters'): string {
  return `<say-as interpret-as="${interpretAs}">${text}</say-as>`;
}

/**
 * Wrap content in full SSML speak tags
 */
export function wrapInSSML(content: string, lang: string = 'en-US'): string {
  // Clean any existing SSML wrapper
  const cleaned = content
    .replace(/<speak[^>]*>/g, '')
    .replace(/<\/speak>/g, '')
    .trim();
  
  return `<speak version="1.0" xmlns="http://www.w3.org/2001/10/synthesis" xml:lang="${lang}">${cleaned}</speak>`;
}

/**
 * Words that copy-style.ts bans as hype — NEVER emphasize these.
 * If they still appear in text, they should NOT be called out by <emphasis>.
 * Keep in sync with WORD_REPLACEMENTS in copy-style.ts.
 */
const EMPHASIS_BLOCKLIST = new Set([
  "amazing", "incredible", "awesome", "magical", "revolutionary",
  "groundbreaking", "mind-blowing", "breathtaking", "stunning",
  "spectacular", "extraordinary", "unbelievable", "insane",
  "magnificent", "remarkable",
  // Marketing / hype
  "exclusive", "premium", "ultimate", "curated", "handpicked",
  // Filler enthusiasm
  "fascinating", "wonderful", "fantastic", "phenomenal",
]);

/**
 * Detect words that should be emphasized in narration.
 *
 * ALIGNED WITH COPY-STYLE:
 *   - NEVER emphasize hype/marketing words (see EMPHASIS_BLOCKLIST).
 *   - Prefer: contrast pivots, spatial/visual anchors, meaning turns,
 *     specific verbs of human experience, and temporal anchors.
 *   - Budget: at most ~3 emphasis words per sentence to avoid
 *     over-emphasis (which sounds worse than none).
 */
export function detectEmphasisWords(text: string): string[] {
  const emphasisPatterns = [
    // 1. Contrast pivots — where the meaning turns
    /\b(but|however|yet|instead|actually|in fact|though|still)\b/gi,
    // 2. Visual / spatial anchors — ground the listener
    /\b(notice|look|see|here|right here|this|there|close|closer)\b/gi,
    // 3. Meaning pivots — signal importance without hype
    /\b(because|so that|which means|in other words|the point is)\b/gi,
    // 4. Human experience verbs — grounded, not inflated
    /\b(felt|believed|hoped|feared|loved|lost|survived|created|refused|chose|risked)\b/gi,
    // 5. Temporal anchors — create rhythm
    /\b(finally|then|suddenly|eventually|first|last|before|after|once)\b/gi,
    // 6. Certainty / uncertainty markers — honest emphasis
    /\b(never|always|only|every|none|real|true|still)\b/gi,
  ];
  
  const matches: string[] = [];
  for (const pattern of emphasisPatterns) {
    const found = text.match(pattern);
    if (found) {
      for (const m of found) {
        const lower = m.toLowerCase();
        // Block hype words — even if they match a pattern
        if (!EMPHASIS_BLOCKLIST.has(lower)) {
          matches.push(lower);
        }
      }
    }
  }
  
  return [...new Set(matches)]; // Deduplicate
}

/**
 * Apply emphasis to detected important words in text.
 *
 * Rules:
 *   - At most MAX_EMPHASIS_PER_SENTENCE per sentence (over-emphasis = monotone).
 *   - Skip words already inside an <emphasis> tag (no double-wrapping).
 *   - Skip words inside other SSML elements.
 */
const MAX_EMPHASIS_PER_SENTENCE = 3;

function applyEmphasisToText(text: string): string {
  // Split into sentences for budget enforcement.
  // We split on sentence-ending punctuation followed by space or end.
  const sentenceChunks = text.split(/(?<=[.!?])\s+/);
  
  const processed = sentenceChunks.map(sentence => {
    const emphasisWords = detectEmphasisWords(sentence);
    if (emphasisWords.length === 0) return sentence;
    
    let result = sentence;
    let applied = 0;
    
    for (const word of emphasisWords) {
      if (applied >= MAX_EMPHASIS_PER_SENTENCE) break;
      
      // Skip if word is already inside an SSML tag
      const safePattern = new RegExp(
        `(?<!<[^>]*)\\b(${escapeRegexStr(word)})\\b(?![^<]*>)`, 'gi'
      );
      
      const before = result;
      result = result.replace(safePattern, (match) => {
        applied++;
        return ssmlEmphasis(match, 'moderate');
      });
      
      // If nothing changed, the word was inside a tag — don't count it
      if (result === before) continue;
    }
    
    return result;
  });
  
  return processed.join(' ');
}

/** Escape special regex characters in a string. */
function escapeRegexStr(str: string): string {
  return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/**
 * Add pauses at sentence boundaries.
 *
 * Only adds a pause if there isn't already a <break> nearby (within 5 chars).
 * This prevents double-pausing when normalizePauseMarkers already handled
 * em-dashes, ellipses, etc.
 */
function addSentencePauses(text: string): string {
  let result = text;

  // Helper: only insert a break if no <break> follows within a few chars
  const guardedReplace = (
    pattern: RegExp,
    breakTime: string,
  ) => {
    result = result.replace(pattern, (match, punct) => {
      // Check if there's already a <break nearby
      const idx = result.indexOf(match);
      const ahead = result.slice(idx + match.length, idx + match.length + 40);
      if (ahead.trimStart().startsWith('<break')) return match;
      return `${punct} ${ssmlBreak(breakTime)} `;
    });
  };

  // Sentence endings: . ! ? → medium pause
  guardedReplace(/([.!?])\s+(?!<break)/g, SSML_PAUSE.medium);
  
  // Comma, semicolon → short pause
  guardedReplace(/([,;])\s+(?!<break)/g, SSML_PAUSE.short);
  
  // Colon → short pause
  guardedReplace(/(:)\s+(?!<break)/g, SSML_PAUSE.short);
  
  return result;
}

/**
 * Add dramatic pauses for specific narrative patterns.
 * Only inserts if no <break> already precedes the pattern.
 */
function addDramaticPauses(text: string): string {
  let result = text;
  
  // Pause before dramatic reveal phrases (only if no break already precedes)
  const revealPatterns = [
    /(?<!<break[^>]*\/>)\s*\b(But then)\b/gi,
    /(?<!<break[^>]*\/>)\s*\b(And then)\b/gi,
    /(?<!<break[^>]*\/>)\s*\b(What happened next)\b/gi,
    /(?<!<break[^>]*\/>)\s*\b(Here's the thing)\b/gi,
    /(?<!<break[^>]*\/>)\s*\b(The truth is)\b/gi,
    /(?<!<break[^>]*\/>)\s*\b(What we don't know)\b/gi,
  ];
  
  for (const pattern of revealPatterns) {
    result = result.replace(pattern, ` ${ssmlBreak(SSML_PAUSE.long)} $1`);
  }
  
  // Pause after questions (let them sink in) — only if no break follows
  result = result.replace(/(\?)\s+(?!<break)/g, `$1 ${ssmlBreak(SSML_PAUSE.long)} `);
  
  return result;
}

/**
 * Vary prosody for different sentence types.
 */
function applyProsodyVariation(text: string): string {
  let result = text;
  
  // Questions get slightly higher pitch
  result = result.replace(
    /([^.!?]+\?)/g,
    (match) => ssmlProsody(match, { pitch: '+5%' })
  );
  
  // Exclamations get slightly more energy
  result = result.replace(
    /([^.!?]+!)/g,
    (match) => ssmlProsody(match, { rate: '105%', pitch: '+3%' })
  );
  
  return result;
}

/**
 * ═══════════════════════════════════════════════════════════════════════
 * SINGLE PAUSE CONTRACT
 * ═══════════════════════════════════════════════════════════════════════
 * ALL pause markers are normalized here, before any other SSML processing.
 * After this function, the ONLY pause representation in the text is <break>.
 *
 * Supported input formats:
 *   [SILENCE: N seconds]  → <break time="Ns"/>
 *   [PAUSE]               → <break time="600ms"/>     (medium)
 *   [PAUSE: Nms]          → <break time="Nms"/>
 *   [BREATH]              → <break time="200ms"/>     (breath)
 *   ...  (ellipsis)       → <break time="800ms"/>     (long)
 *   …   (unicode ellipsis)→ <break time="800ms"/>
 *   — or -- (em-dash)     → <break time="600ms"/>     (medium)
 *
 * Existing <break> tags are left untouched (idempotent).
 */
function normalizePauseMarkers(text: string): string {
  let result = text;
  
  // 1. [SILENCE: N seconds] → <break time="Ns"/>
  result = result.replace(
    /\[SILENCE:\s*(\d+)\s*seconds?\]/gi,
    (_, seconds) => ssmlBreak(`${seconds}s`)
  );
  
  // 2. [PAUSE: Nms] → <break time="Nms"/>
  result = result.replace(
    /\[PAUSE:\s*(\d+)\s*ms\]/gi,
    (_, ms) => ssmlBreak(`${ms}ms`)
  );
  
  // 3. [PAUSE] → medium break
  result = result.replace(
    /\[PAUSE\]/gi,
    ssmlBreak(SSML_PAUSE.medium)
  );
  
  // 4. [BREATH] → breath break
  result = result.replace(
    /\[BREATH\]/gi,
    ssmlBreak(SSML_PAUSE.breath)
  );
  
  // 5. Ellipsis (... or …) → long pause (contemplative)
  //    But NOT if already adjacent to a <break>
  result = result.replace(
    /(?<!<break[^>]*\/>)\s*(\.\.\.|…)\s*(?!<break)/g,
    ` ${ssmlBreak(SSML_PAUSE.long)} `
  );
  
  // 6. Em-dash (— or --) → medium pause
  //    But NOT if already adjacent to a <break>
  result = result.replace(
    /(?<!<break[^>]*\/>)\s*(—|--)\s*(?!<break)/g,
    ` ${ssmlBreak(SSML_PAUSE.medium)} `
  );
  
  return result;
}

/**
 * Convert year strings to proper spoken format
 */
function formatYearsForSpeech(text: string): string {
  // Years like 1485, 1800, etc.
  return text.replace(
    /\b(1[0-9]{3}|20[0-2][0-9])\b/g,
    (year) => ssmlSayAs(year, 'cardinal')
  );
}

/**
 * Convert plain text narration to fully marked SSML.
 * 
 * ═══════════════════════════════════════════════════════════════════════
 * SINGLE SSML PIPELINE — all narration MUST go through this function
 * before TTS.  No other module should add <break>, <emphasis>, or
 * <prosody> independently.
 * ═══════════════════════════════════════════════════════════════════════
 *
 * Pipeline order (each step assumes the previous completed):
 *   1. Strip any existing SSML wrapper (idempotent entry)
 *   2. Normalize ALL pause markers → <break>  (single contract)
 *   3. Format years → <say-as>
 *   4. Add sentence-boundary pauses (guarded — no doubles)
 *   5. Add dramatic pauses (guarded)
 *   6. Apply emphasis (budget-capped, hype-blocked)
 *   7. Apply prosody variation
 *   8. Sanitize: collapse consecutive breaks, fix nesting, normalize ws
 *   9. Wrap in <speak>
 *
 * @param text - Plain text (or previously wrapped SSML — will be cleaned)
 * @param language - Language code for SSML wrapper
 * @returns Valid, non-nested SSML string
 */
export function convertToSSML(text: string, language: Language = 'en'): string {
  const langCode = language === 'he' ? 'he-IL' : language === 'es' ? 'es-ES' : 'en-US';

  if (!text || text.trim().length === 0) {
    return wrapInSSML('', langCode);
  }
  
  // 0. Strip any existing SSML wrapper (makes this function idempotent)
  let result = text
    .replace(/<speak[^>]*>/g, '')
    .replace(/<\/speak>/g, '')
    .trim();
  
  // 1. Normalize ALL pause markers into <break> (single contract)
  result = normalizePauseMarkers(result);
  
  // 2. Format years for natural speech
  result = formatYearsForSpeech(result);
  
  // 3. Add sentence-level pauses (guarded — won't double-break)
  result = addSentencePauses(result);
  
  // 4. Add dramatic pauses for narrative patterns (guarded)
  result = addDramaticPauses(result);
  
  // 5. Apply emphasis (budget-capped, hype-blocked)
  result = applyEmphasisToText(result);
  
  // 6. Apply prosody variation for sentence types
  result = applyProsodyVariation(result);
  
  // 7. Sanitize
  result = sanitizeSSML(result);
  
  // 8. Wrap in <speak>
  return wrapInSSML(result, langCode);
}

/**
 * Sanitize SSML content: collapse consecutive breaks, fix nesting issues,
 * remove nested <emphasis> tags, and normalize whitespace.
 */
export function sanitizeSSML(ssml: string): string {
  let result = ssml;

  // Collapse consecutive <break> tags into the longer one
  result = result.replace(
    /(<break\s+time="([^"]+)"\s*\/>)\s*(<break\s+time="([^"]+)"\s*\/>)/g,
    (_match, _b1, t1, _b2, t2) => {
      const ms1 = parseTimeToMs(t1);
      const ms2 = parseTimeToMs(t2);
      const longer = ms1 >= ms2 ? t1 : t2;
      return `<break time="${longer}"/>`;
    }
  );

  // Remove nested <emphasis> (flatten: keep inner text)
  // e.g. <emphasis level="moderate"><emphasis level="moderate">word</emphasis></emphasis>
  // → <emphasis level="moderate">word</emphasis>
  result = result.replace(
    /<emphasis[^>]*>(\s*<emphasis[^>]*>)(.*?)(<\/emphasis>\s*)<\/emphasis>/g,
    '<emphasis level="moderate">$2</emphasis>'
  );

  // Remove empty <emphasis></emphasis> tags
  result = result.replace(/<emphasis[^>]*>\s*<\/emphasis>/g, '');

  // Normalize whitespace
  result = result.replace(/\s+/g, ' ').trim();

  return result;
}

/** Parse "600ms" or "2s" to milliseconds. */
function parseTimeToMs(time: string): number {
  if (time.endsWith('ms')) return parseInt(time, 10);
  if (time.endsWith('s')) return parseFloat(time) * 1000;
  return parseInt(time, 10);
}

/**
 * Convert all narration fields in GeneratedContent to SSML.
 * 
 * @param content - Generated content with plain text
 * @param language - Language for SSML
 * @returns Content with all narration fields converted to SSML
 */
export function convertContentToSSML(content: GeneratedContent, language: Language = 'en'): GeneratedContent {
  return {
    ...content,
    // Main narration fields
    fullScript: convertToSSML(content.fullScript, language),
    spokenNarration: convertToSSML(content.spokenNarration, language),
    hook: convertToSSML(content.hook, language),
    context: convertToSSML(content.context, language),
    details: convertToSSML(content.details, language),
    story: convertToSSML(content.story, language),
    observation: convertToSSML(content.observation, language),
    questionPrompt: convertToSSML(content.questionPrompt, language),
    // Narrative fields
    transitionFromPrevious: convertToSSML(content.transitionFromPrevious, language),
    narrativeForeshadowing: convertToSSML(content.narrativeForeshadowing, language),
    whyThisStopMatters: convertToSSML(content.whyThisStopMatters, language),
    whatToNotice: convertToSSML(content.whatToNotice, language),
    humanStory: convertToSSML(content.humanStory, language),
    emotionalHook: convertToSSML(content.emotionalHook, language),
    humanStoryNarration: convertToSSML(content.humanStoryNarration, language),
    // Object-anchored narrations (keep raw for display, SSML for speech)
    visualDescription: content.visualDescription, // Keep raw
    whyItExists: content.whyItExists, // Keep raw
    whyItSurvived: content.whyItSurvived, // Keep raw
    whyItIsHere: content.whyItIsHere, // Keep raw
    // Optional fields
    optionalDetails: content.optionalDetails ? convertToSSML(content.optionalDetails, language) : undefined,
    analogy: content.analogy ? convertToSSML(content.analogy, language) : undefined,
    culturalContext: content.culturalContext ? convertToSSML(content.culturalContext, language) : undefined,
    // Meaning-first narration
    meaningFirstNarration: {
      ...content.meaningFirstNarration,
      fullNarration: convertToSSML(content.meaningFirstNarration.fullNarration, language),
    },
    // Conflict narration
    conflict: content.conflict ? {
      ...content.conflict,
      narration: convertToSSML(content.conflict.narration, language),
      uncertaintyAcknowledgment: convertToSSML(content.conflict.uncertaintyAcknowledgment, language),
    } : undefined,
    // Silence moment
    silence: content.silence ? {
      ...content.silence,
      prompt: convertToSSML(content.silence.prompt, language),
      closingPhrase: content.silence.closingPhrase ? convertToSSML(content.silence.closingPhrase, language) : undefined,
    } : undefined,
    // Human-centered story
    humanCenteredStory: content.humanCenteredStory ? {
      ...content.humanCenteredStory,
      narration: convertToSSML(content.humanCenteredStory.narration, language),
    } : null,
  };
}

/**
 * Strip SSML tags to get plain text (for display or word counting)
 */
export function stripSSML(ssmlText: string): string {
  return ssmlText
    .replace(/<[^>]+>/g, '') // Remove all tags
    .replace(/\s+/g, ' ') // Normalize whitespace
    .trim();
}

/**
 * Validate that text contains proper SSML structure.
 *
 * Checks:
 *   1. <speak> wrapper present and not nested
 *   2. At least one <break> for natural rhythm
 *   3. Balanced <emphasis> / <prosody> tags
 *   4. No nested <emphasis> tags
 *   5. No nested <speak> tags
 *   6. Valid <break> time values
 *   7. No hype words inside <emphasis> tags
 */
export function validateSSML(text: string): { isValid: boolean; errors: string[]; warnings: string[] } {
  const errors: string[] = [];
  const warnings: string[] = [];
  
  // 1. <speak> wrapper
  const speakOpenCount = (text.match(/<speak[^>]*>/g) || []).length;
  const speakCloseCount = (text.match(/<\/speak>/g) || []).length;
  
  if (speakOpenCount === 0) {
    errors.push('Missing <speak> wrapper tag');
  } else if (speakOpenCount > 1) {
    errors.push(`Nested <speak> tags: found ${speakOpenCount} opening tags`);
  }
  if (speakCloseCount === 0) {
    errors.push('Missing closing </speak> tag');
  } else if (speakCloseCount > 1) {
    errors.push(`Multiple </speak> closing tags: found ${speakCloseCount}`);
  }
  
  // 2. At least one break (except for very short texts)
  const plainText = text.replace(/<[^>]+>/g, '').trim();
  const wordCount = plainText.split(/\s+/).length;
  if (!text.includes('<break') && wordCount > 15) {
    warnings.push('No pauses (<break/>) found — narration may sound unnatural');
  }
  
  // 3. Balanced tags
  for (const tag of ['emphasis', 'prosody']) {
    const opens = (text.match(new RegExp(`<${tag}[^/]*>`, 'g')) || []).length;
    const closes = (text.match(new RegExp(`</${tag}>`, 'g')) || []).length;
    if (opens !== closes) {
      errors.push(`Unbalanced <${tag}> tags: ${opens} open, ${closes} close`);
    }
  }
  
  // 4. Nested <emphasis>
  if (/<emphasis[^>]*>[^<]*<emphasis/i.test(text)) {
    errors.push('Nested <emphasis> tags detected — will cause TTS rendering issues');
  }
  
  // 5. Valid <break> time values
  const breakTimes = text.matchAll(/<break\s+time="([^"]+)"\s*\/>/g);
  for (const match of breakTimes) {
    const timeVal = match[1];
    if (!/^\d+(\.\d+)?(ms|s)$/.test(timeVal)) {
      errors.push(`Invalid <break> time value: "${timeVal}"`);
    }
    const ms = parseTimeToMs(timeVal);
    if (ms > 10000) {
      warnings.push(`Very long pause: ${timeVal} (>${Math.round(ms / 1000)}s)`);
    }
  }
  
  // 6. Hype words inside <emphasis>
  const emphasisContent = text.matchAll(/<emphasis[^>]*>([^<]+)<\/emphasis>/g);
  for (const match of emphasisContent) {
    const word = match[1].trim().toLowerCase();
    if (EMPHASIS_BLOCKLIST.has(word)) {
      warnings.push(`Hype word "${word}" is emphasized — should not be`);
    }
  }
  
  // 7. Legacy pause markers still present (should have been normalized)
  if (/\[PAUSE\]|\[SILENCE:/i.test(text)) {
    warnings.push('Legacy pause markers still present — normalizePauseMarkers may not have been called');
  }
  
  return {
    isValid: errors.length === 0,
    errors,
    warnings,
  };
}

/**
 * Create a complete SSML narration with proper pacing structure.
 * Use this for generating new narration from scratch with optimal SSML.
 */
export function createSSMLNarration(
  sections: Array<{ text: string; pause?: string; emphasis?: SSMLEmphasisLevel; prosody?: SSMLProsody }>,
  language: Language = 'en'
): string {
  const parts: string[] = [];
  
  for (const section of sections) {
    let part = section.text;
    
    // Apply emphasis if specified
    if (section.emphasis && section.emphasis !== 'none') {
      part = ssmlEmphasis(part, section.emphasis);
    }
    
    // Apply prosody if specified
    if (section.prosody) {
      part = ssmlProsody(part, section.prosody);
    }
    
    parts.push(part);
    
    // Add pause if specified
    if (section.pause) {
      parts.push(ssmlBreak(section.pause));
    }
  }
  
  const langCode = language === 'he' ? 'he-IL' : language === 'es' ? 'es-ES' : 'en-US';
  return wrapInSSML(parts.join(' '), langCode);
}

// Word counts per minute of speaking (average ~150 words/min for clear speech)
export const WORDS_PER_MINUTE = 130;

/**
 * Generate opening hooks that capture attention
 * MUST use first-person guide voice - speaking as if physically present
 */
export function generateHook(input: ContentGenerationInput): string {
  const { title, artist, year, language } = input;
  
  // First-person guide voice: speaking as if physically walking with the visitor
  const hooksEn = [
    `Stand with me here for a moment. I want to show you something special.`,
    `Come closer with me. Most people miss this, but I think you'll appreciate it.`,
    `Let me tell you why this matters. It took me years to understand this piece.`,
    `Here's what I love about this one. Give me a minute and I'll show you.`,
    `I want you to see this the way I see it. Stay with me here.`,
    `This is one I always stop at. Let me show you why.`,
    `Okay, this is the good stuff. Let me tell you what's really going on here.`,
    `Most people walk right past this. But not us. Come stand here with me for a second.`,
    `I've been waiting to show you this. There's something here you won't expect.`,
    `Right here. This is one of my favorites. Let me share it with you.`,
  ];
  
  const hooksEs = [
    `Quédate aquí conmigo un momento. Quiero mostrarte algo especial.`,
    `Acércate conmigo. La mayoría se pierde esto, pero creo que tú lo apreciarás.`,
    `Déjame contarte por qué esto importa. Me tomó años entender esta pieza.`,
    `Esto es lo que me encanta de esta obra. Dame un minuto y te lo muestro.`,
    `Quiero que veas esto como yo lo veo. Quédate conmigo aquí.`,
    `En esta siempre me detengo. Déjame mostrarte por qué.`,
    `Bien, esto es lo bueno. Déjame contarte qué está pasando realmente aquí.`,
    `La mayoría pasa de largo. Pero nosotros no. Ven a mirar esto conmigo.`,
    `Estaba esperando mostrarte esto. Hay algo aquí que no esperarás.`,
    `Justo aquí. Esta es una de mis favoritas. Déjame compartirla contigo.`,
  ];
  
  const hooksHe = [
    `עמדו איתי כאן רגע. אני רוצה להראות לכם משהו מיוחד.`,
    `התקרבו איתי. רוב האנשים מפספסים את זה, אבל אני חושב שתעריכו.`,
    `תנו לי לספר לכם למה זה חשוב. לקח לי שנים להבין את היצירה הזו.`,
    `הנה מה שאני אוהב בזה. תנו לי דקה ואני אראה לכם.`,
    `אני רוצה שתראו את זה כמו שאני רואה. הישארו איתי כאן.`,
    `בזו אני תמיד עוצר. תנו לי להראות לכם למה.`,
    `אוקיי, זה הדבר הטוב. תנו לי לספר לכם מה באמת קורה כאן.`,
    `רוב האנשים פשוט עוברים ליד. אבל לא אנחנו. בואו תסתכלו על זה איתי.`,
    `חיכיתי להראות לכם את זה. יש כאן משהו שלא תצפו לו.`,
    `ממש כאן. זו אחת האהובות עליי. תנו לי לחלוק אותה איתכם.`,
  ];
  
  const hooks = language === "he" ? hooksHe : language === "es" ? hooksEs : hooksEn;
  return hooks[Math.floor(Math.random() * hooks.length)];
}

/**
 * Generate contextual information about the artwork/piece
 * MUST use first-person guide voice - speaking as if physically present
 */
export function generateContext(input: ContentGenerationInput): string {
  const { title, artist, year, description, language } = input;
  
  // Extract key themes from description
  const themes = extractThemes(description);
  
  if (language === "he") {
    let context = "";
    if (artist && year) {
      context = `אני רוצה לספר לכם על ${artist}. הוא יצר את זה ב-${year}, בתקופה שבאמת שינתה הכל.`;
    } else if (artist) {
      context = `זו עבודה של ${artist}. תנו לי לספר לכם למה הוא כל כך מיוחד.`;
    } else if (year) {
      context = `זה מ-${year}. תחשבו על מה שקרה אז - היה זה עולם אחר לגמרי.`;
    } else {
      context = `תנו לי לספר לכם מה הופך את זה למיוחד כל כך.`;
    }
    
    if (themes.length > 0) {
      context += ` מה שאני רואה כאן זה ${themes.slice(0, 2).join(" ו")}.`;
    }
    
    return context;
  }
  
  if (language === "es") {
    let context = "";
    if (artist && year) {
      context = `Quiero contarte sobre ${artist}. Creó esto en ${year}, durante una época que realmente cambió todo.`;
    } else if (artist) {
      context = `Esto es obra de ${artist}. Déjame contarte por qué es tan especial.`;
    } else if (year) {
      context = `Esto es de ${year}. Piensa en lo que estaba pasando entonces - era un mundo completamente diferente.`;
    } else {
      context = `Déjame contarte qué hace esto tan especial.`;
    }
    
    if (themes.length > 0) {
      context += ` Lo que yo veo aquí es ${themes.slice(0, 2).join(" y ")}.`;
    }
    
    return context;
  }
  
  let context = "";
  if (artist && year) {
    context = `Let me tell you about ${artist}. They made this in ${year}, during a time that really changed everything.`;
  } else if (artist) {
    context = `This is ${artist}'s work. Let me tell you why they're so remarkable.`;
  } else if (year) {
    context = `This is from ${year}. Think about what was happening then - it was a completely different world.`;
  } else {
    context = `Let me tell you what makes this one so special.`;
  }
  
  if (themes.length > 0) {
    context += ` What I see here is ${themes.slice(0, 2).join(" and ")}.`;
  }
  
  return context;
}

/**
 * Generate interesting details about the piece
 * MUST use first-person guide voice - pointing things out as if physically present
 */
export function generateDetails(input: ContentGenerationInput): string {
  const { title, artist, description, language, durationMin } = input;
  
  // More details for longer stops
  const detailLevel = durationMin >= 5 ? "extensive" : durationMin >= 3 ? "moderate" : "brief";
  
  const detailsEn = {
    brief: [
      `Notice this part right here. See how the light catches it? That's not an accident.`,
      `Come closer and see this detail with me. Most people miss it completely.`,
      `See that texture? Come closer if you can. It tells you everything about how this was made.`,
    ],
    moderate: [
      `Okay, come closer with me. See that detail right there? Most people miss it. But once you see it, you can't unsee it. That's the whole point of this piece.`,
      `Here's what I want you to notice. Look at how this was made - not just what it shows, but how they actually did it. That takes years to learn.`,
      `Let me show you something. See how your eye moves across this? That's completely intentional. The artist is guiding you. Follow it with me.`,
    ],
    extensive: [
      `Okay, let me walk you through this. First, look here - see how the light works? That's not luck, that's skill. Now look at the surface. If you could touch it, you'd feel every layer of work that went into this. And the colors - these weren't random. Every choice was made for a reason. I want you to feel that when you look at it.`,
      `There's so much going on here. Stay with me. See where the brushwork is bold and confident? Now look over here where it's incredibly delicate. That contrast tells you something about the person who made this. They knew exactly what they were doing. And this piece changed how everyone who came after thought about art.`,
    ],
  };
  
  const detailsEs = {
    brief: [
      `Mira esta parte justo aquí. ¿Ves cómo la luz la atrapa? Eso no es casualidad.`,
      `Mira este detalle conmigo. La mayoría lo pasa por alto completamente.`,
      `¿Ves esa textura? Acércate si puedes. Te dice todo sobre cómo se hizo.`,
    ],
    moderate: [
      `Ven, acércate conmigo. ¿Ves ese detalle justo ahí? La mayoría no lo nota. Pero una vez que lo ves, no puedes dejar de verlo. Ese es el punto de esta pieza.`,
      `Esto es lo que quiero que notes. Mira cómo se hizo esto - no solo lo que muestra, sino cómo realmente lo hicieron. Eso toma años aprender.`,
      `Déjame mostrarte algo. ¿Ves cómo tu ojo se mueve por esto? Es completamente intencional. El artista te está guiando. Síguelo conmigo.`,
    ],
    extensive: [
      `Bien, déjame explicarte esto. Primero, mira aquí - ¿ves cómo funciona la luz? Eso no es suerte, es habilidad. Ahora mira la superficie. Si pudieras tocarla, sentirías cada capa de trabajo que se invirtió. Y los colores - no fueron al azar. Cada elección se hizo por una razón.`,
      `Hay mucho pasando aquí. Quédate conmigo. ¿Ves donde el pincel es audaz y confiado? Ahora mira aquí donde es increíblemente delicado. Ese contraste te dice algo sobre la persona que hizo esto. Sabía exactamente lo que estaba haciendo.`,
    ],
  };
  
  const detailsHe = {
    brief: [
      `שימו לב לחלק הזה ממש כאן. רואים איך האור תופס את זה? זה לא במקרה.`,
      `הסתכלו על הפרט הזה איתי. רוב האנשים מפספסים אותו לגמרי.`,
      `רואים את המרקם הזה? התקרבו אם אתם יכולים. הוא מספר לכם הכל על איך זה נוצר.`,
    ],
    moderate: [
      `בסדר, התקרבו איתי. רואים את הפרט הזה ממש שם? רוב האנשים לא מבחינים. אבל ברגע שרואים, אי אפשר להפסיק. זו כל הנקודה של היצירה הזו.`,
      `הנה מה שאני רוצה שתשימו לב אליו. הסתכלו איך זה נעשה - לא רק מה זה מראה, אלא איך הם באמת עשו את זה. לוקח שנים ללמוד את זה.`,
      `תנו לי להראות לכם משהו. רואים איך העין שלכם נעה על פני זה? זה לגמרי מכוון. האמן מנחה אתכם. עקבו אחרי זה איתי.`,
    ],
    extensive: [
      `אוקיי, תנו לי להוביל אתכם דרך זה. קודם, הסתכלו כאן - רואים איך האור עובד? זו לא מזל, זו מיומנות. עכשיו הסתכלו על המשטח. אם יכולתם לגעת, הייתם מרגישים כל שכבה של עבודה שנכנסה לזה. והצבעים - אלה לא היו אקראיים. כל בחירה נעשתה מסיבה.`,
      `יש כאן כל כך הרבה. הישארו איתי. רואים איפה עבודת המכחול נועזת ובטוחה? עכשיו הסתכלו כאן איפה היא עדינה להפליא. הניגוד הזה מספר לכם משהו על האדם שיצר את זה. הם ידעו בדיוק מה הם עושים.`,
    ],
  };
  
  const details = language === "he" ? detailsHe : language === "es" ? detailsEs : detailsEn;
  const options = details[detailLevel];
  return options[Math.floor(Math.random() * options.length)];
}

/**
 * Generate a story or anecdote about the piece
 * MUST use first-person guide voice - sharing stories as if telling a friend
 */
export function generateStory(input: ContentGenerationInput): string {
  const { title, artist, year, description, language, durationMin } = input;
  
  // Only include story for stops 3+ minutes
  if (durationMin < 3) return "";
  
  // GROUNDING RULE: These stories fire for ANY artwork. They MUST NOT assert
  // specific biographical, provenance, or reception claims about the piece.
  // Instead, they should invite reflection and observation.
  const storiesEn = [
    `Here's what I find fascinating about standing in front of something like this. It was made by a real person — someone who had good days and bad days, doubts and breakthroughs. That human layer is always there underneath, even in the most polished work.`,
    `Something I always think about: every piece in a museum survived a chain of decisions. Someone made it, someone kept it, someone brought it here. We don't always know that story, but the fact that it's in front of us means something went right.`,
    `I love moments like this — when you can just stand with a piece and let it work on you. You don't need the whole backstory to appreciate what's in front of you. Sometimes the work speaks for itself.`,
    `Here's what I'd encourage: see this not as a museum object, but as something someone poured time and attention into. The skill, the choices, the effort — that's all real, regardless of what we know or don't know about the story behind it.`,
    `One thing I've learned from spending time in museums: the pieces that stick with you aren't always the famous ones. Sometimes it's something unexpected. Let's see if this one surprises you.`,
  ];
  
  // GROUNDING RULE: Same as English — no fabricated claims about the specific artwork.
  const storiesEs = [
    `Esto es lo que me fascina de estar frente a algo así. Lo hizo una persona real — alguien que tenía días buenos y días malos, dudas y avances. Esa capa humana siempre está ahí debajo, incluso en el trabajo más pulido.`,
    `Algo en lo que siempre pienso: cada pieza en un museo sobrevivió una cadena de decisiones. Alguien la hizo, alguien la conservó, alguien la trajo aquí. No siempre conocemos esa historia, pero el hecho de que esté frente a nosotros significa que algo salió bien.`,
    `Me encantan momentos como este — cuando puedes simplemente estar frente a una pieza y dejar que te hable. No necesitas toda la historia para apreciar lo que tienes enfrente. A veces la obra habla por sí misma.`,
    `Esto es lo que te diría: mira esto no como un objeto de museo, sino como algo en lo que alguien invirtió tiempo y atención. La habilidad, las decisiones, el esfuerzo — todo eso es real.`,
  ];
  
  // GROUNDING RULE: Same as English — no fabricated claims about the specific artwork.
  const storiesHe = [
    `הנה מה שמרתק אותי כשאני עומד מול משהו כזה. זה נוצר על ידי אדם אמיתי — מישהו שהיו לו ימים טובים וימים רעים, ספקות ופריצות דרך. השכבה האנושית הזו תמיד שם מתחת, גם ביצירה הכי מלוטשת.`,
    `משהו שאני תמיד חושב עליו: כל יצירה במוזיאון שרדה שרשרת של החלטות. מישהו יצר אותה, מישהו שמר אותה, מישהו הביא אותה לכאן. אנחנו לא תמיד מכירים את הסיפור הזה, אבל העובדה שהיא מולנו אומרת שמשהו הלך נכון.`,
    `אני אוהב רגעים כאלה — כשאפשר פשוט לעמוד מול יצירה ולתת לה לדבר. לא צריך את כל הסיפור כדי להעריך מה שמולכם. לפעמים היצירה מדברת בעד עצמה.`,
    `הנה מה שהייתי אומר: תסתכלו על זה לא כאובייקט מוזיאוני, אלא כמשהו שמישהו השקיע בו זמן ותשומת לב. המיומנות, הבחירות, המאמץ — כל זה אמיתי.`,
  ];
  
  const stories = language === "he" ? storiesHe : language === "es" ? storiesEs : storiesEn;
  return stories[Math.floor(Math.random() * stories.length)];
}

/**
 * Generate observation prompts - what to look for
 */
export function generateObservation(input: ContentGenerationInput): string {
  const { title, description, language, durationMin } = input;
  
  if (durationMin < 2) return "";
  
  const observationsEn = [
    `Let your eyes wander across the surface. What pulls your gaze first? And then — where does it drift? The artist orchestrated that journey for you.`,
    `I encourage you to step a bit closer if you can. The textures and brushwork at close range tell a completely different story.`,
    `Try shifting your position slightly — even a step to one side changes how the light falls across the surface. That's not accidental.`,
    `The edges and corners often hold surprises — artists tend to hide their boldest experiments where most people never look.`,
    `Pay attention to how this makes you feel. Art isn't just about what you see, but what it stirs in you — curiosity, unease, recognition.`,
  ];
  
  const observationsEs = [
    `Tómate un momento para mirar realmente. ¿Qué atrae tu mirada primero? Y luego, ¿hacia dónde vaga tu vista? El artista diseñó este viaje para ti.`,
    `Te animo a acercarte un poco más si puedes. Los detalles de cerca cuentan una historia diferente.`,
    `Nota cómo esta pieza cambia dependiendo de dónde estés. Intenta moverte ligeramente hacia cualquier lado y observa cómo cambia la perspectiva.`,
    `Mira los bordes y las esquinas - los artistas a menudo esconden detalles interesantes ahí que la mayoría de la gente no ve.`,
    `Presta atención a cómo te hace sentir esto. El arte no se trata solo de lo que ves, sino de lo que experimentas emocionalmente.`,
  ];
  
  const observationsHe = [
    `קחו רגע להסתכל באמת. מה מושך את העין שלכם קודם? ואז, לאן נודד המבט שלכם? האמן עיצב את המסע הזה עבורכם.`,
    `אני ממליץ להתקרב קצת אם אתם יכולים. הפרטים מקרוב מספרים סיפור שונה ממה שאתם רואים מכאן.`,
    `שימו לב איך היצירה הזו משתנה בהתאם למקום שבו אתם עומדים. נסו לזוז מעט לכל צד וצפו איך הפרספקטיבה משתנה.`,
    `הסתכלו על הקצוות ועל הפינות - אמנים לעתים קרובות מסתירים שם פרטים מעניינים שרוב האנשים מפספסים.`,
    `שימו לב לאיך זה גורם לכם להרגיש. אמנות היא לא רק מה שאתם רואים, אלא מה שאתם חווים רגשית.`,
  ];
  
  const observations = language === "he" ? observationsHe : language === "es" ? observationsEs : observationsEn;
  return observations[Math.floor(Math.random() * observations.length)];
}

/**
 * Generate question prompt before moving on
 * MUST use first-person guide voice - conversational, not instructional
 * 
 * For LAST STOP: Uses full tour closing with reflection, present-day connection, and thank-you
 * NO tour may end abruptly or with logistics
 */
export function generateQuestionPrompt(input: ContentGenerationInput): string {
  const { language, isLastStop } = input;
  
  if (isLastStop) {
    // Use proper tour closing with all required elements
    const closing = generateTourClosing(language);
    return closing.fullClosing;
  }
  
  const promptsEn = [
    `Pause here if you need to. I'm right here. When you're ready, we'll keep going.`,
    `Anything jumping out at you? Questions? I love talking about this stuff.`,
    `No rush. Soak it in. Let me know when you want to see what's next.`,
    `What do you think? I'm curious what's catching your attention.`,
    `Ready to keep going? Or do you want to stay here a bit longer? Either way is fine with me.`,
    `I could talk about this one for hours. But there's more good stuff ahead. Ready?`,
  ];
  
  const promptsEs = [
    `Tómate un momento si lo necesitas. Estoy aquí. Cuando estés listo, seguimos.`,
    `¿Algo te llama la atención? ¿Preguntas? Me encanta hablar de estas cosas.`,
    `Sin prisa. Disfrútalo. Avísame cuando quieras ver lo que sigue.`,
    `¿Qué piensas? Me da curiosidad qué te está llamando la atención.`,
    `¿Listo para continuar? ¿O quieres quedarte aquí un poco más? Como prefieras.`,
  ];
  
  const promptsHe = [
    `קחו רגע אם צריך. אני ממש כאן. כשתהיו מוכנים, נמשיך.`,
    `משהו בולט לכם? שאלות? אני אוהב לדבר על הדברים האלה.`,
    `בלי לחץ. תספגו את זה. תגידו לי מתי תרצו לראות מה הלאה.`,
    `מה אתם חושבים? אני סקרן מה תופס את תשומת הלב שלכם.`,
    `מוכנים להמשיך? או שתרצו להישאר כאן עוד קצת? בכל מקרה זה בסדר.`,
  ];
  
  const prompts = language === "he" ? promptsHe : language === "es" ? promptsEs : promptsEn;
  return prompts[Math.floor(Math.random() * prompts.length)];
}

/**
 * GALLERY NUMBER POLICY ENFORCEMENT
 * Validates that content does not violate the gallery-number narration rule.
 * Gallery numbers are ONLY allowed for navigation, never as substance.
 */

// Patterns that indicate gallery-focused narration (FORBIDDEN)
const GALLERY_NARRATION_VIOLATIONS = [
  /^welcome to gallery\s*\d/i,
  /^in gallery\s*\d/i,
  /^gallery\s*\d+\s*(is|contains|features|houses|displays)/i,
  /^this is gallery\s*\d/i,
  /^here in gallery\s*\d/i,
  /gallery\s*\d+\s*$/, // Ends with just "Gallery X"
];

// Patterns that are ALLOWED (navigation only)
const GALLERY_NAVIGATION_ALLOWED = [
  /heading to gallery/i,
  /move to gallery/i,
  /walk to gallery/i,
  /continue to gallery/i,
  /on (your |the )?(left|right).*gallery/i,
  /gallery.*on (your |the )?(left|right)/i,
  /next gallery/i,
  /follow.*to gallery/i,
];

/**
 * Check if text violates the gallery narration policy.
 * Returns true if the text is a violation (gallery as substance, not navigation).
 */
export function isGalleryNarrationViolation(text: string): boolean {
  if (!text) return false;
  
  const lowerText = text.toLowerCase().trim();
  
  // First check if it's an allowed navigation use
  for (const pattern of GALLERY_NAVIGATION_ALLOWED) {
    if (pattern.test(lowerText)) {
      return false; // Navigation use is allowed
    }
  }
  
  // Then check for forbidden narration patterns
  for (const pattern of GALLERY_NARRATION_VIOLATIONS) {
    if (pattern.test(lowerText)) {
      return true; // This is a violation
    }
  }
  
  return false;
}

/**
 * Transform a gallery-focused title to be object/story-first.
 * Replaces "Gallery X" titles with more engaging alternatives.
 */
export function transformGalleryTitle(
  title: string,
  description?: string,
  artist?: string,
  year?: string
): string {
  // Check if title is just "Gallery X" pattern
  if (/^gallery\s*\d+$/i.test(title.trim())) {
    // Generate object-first title from available context
    if (description) {
      // Extract key subject from description
      const subject = extractSubjectFromDescription(description);
      if (subject) return subject;
    }
    
    if (artist) {
      return `Works by ${artist}`;
    }
    
    if (year) {
      return `Art from ${year}`;
    }
    
    // Fallback to generic but engaging alternatives
    const fallbacks = [
      "Featured Artwork",
      "Curated Selection",
      "Exhibition Highlight",
      "Museum Treasure",
      "Notable Work",
    ];
    return fallbacks[Math.floor(Math.random() * fallbacks.length)];
  }
  
  return title;
}

/**
 * Extract a subject/theme from description for title generation.
 */
function extractSubjectFromDescription(description: string): string | null {
  const lowerDesc = description.toLowerCase();
  
  // Look for specific artwork types or subjects
  const patterns: [RegExp, string][] = [
    [/\bportrait\b/i, "Portrait Study"],
    [/\blandscape\b/i, "Landscape View"],
    [/\bsculpture\b/i, "Sculptural Work"],
    [/\bpainting\b/i, "Painted Masterwork"],
    [/\bphotograph/i, "Photographic Work"],
    [/\btextile/i, "Textile Art"],
    [/\bceramics?\b/i, "Ceramic Piece"],
    [/\bimpressionist/i, "Impressionist Work"],
    [/\bmodern art/i, "Modern Expression"],
    [/\babstract/i, "Abstract Composition"],
    [/\bancient/i, "Ancient Artifact"],
    [/\bmedieval/i, "Medieval Treasure"],
    [/\brenaissance/i, "Renaissance Masterpiece"],
    [/\bcontemporary/i, "Contemporary Piece"],
  ];
  
  for (const [pattern, title] of patterns) {
    if (pattern.test(lowerDesc)) {
      return title;
    }
  }
  
  return null;
}

/**
 * Validate and fix content to comply with gallery narration policy.
 * Throws an error if content cannot be fixed.
 */
export function enforceGalleryNarrationPolicy(
  content: string,
  context: { title?: string; description?: string; isNavigation?: boolean }
): string {
  // Navigation content is allowed to use gallery numbers
  if (context.isNavigation) {
    return content;
  }
  
  // Check for violations
  if (isGalleryNarrationViolation(content)) {
    // Attempt to fix by replacing gallery-focused opening
    const fixed = content
      .replace(/^welcome to gallery\s*\d+\.?\s*/i, "")
      .replace(/^in gallery\s*\d+,?\s*/i, "")
      .replace(/^gallery\s*\d+\s*(is|contains|features)/i, "This space $1")
      .replace(/^this is gallery\s*\d+\.?\s*/i, "")
      .replace(/^here in gallery\s*\d+,?\s*/i, "Here, ");
    
    if (fixed.trim() && !isGalleryNarrationViolation(fixed)) {
      return fixed;
    }
    
    // If still violated, this is a generation failure
    console.error(`Gallery narration policy violation: "${content.substring(0, 100)}..."`);
    throw new Error(
      `Generation failure: Gallery numbers must never be the focus of narration. ` +
      `Violated content: "${content.substring(0, 50)}..."`
    );
  }
  
  return content;
}

/**
 * Extract themes from description
 */
function extractThemes(description: string): string[] {
  const themeKeywords: Record<string, string[]> = {
    "nature": ["landscape", "garden", "tree", "flower", "water", "sky", "nature", "naturaleza", "jardín"],
    "portrait": ["portrait", "face", "figure", "person", "retrato", "figura", "persona"],
    "religious": ["religious", "sacred", "divine", "biblical", "religioso", "sagrado", "divino"],
    "mythology": ["myth", "god", "goddess", "legend", "mito", "dios", "diosa", "leyenda"],
    "history": ["historical", "battle", "war", "king", "queen", "histórico", "batalla", "guerra", "rey", "reina"],
    "daily life": ["domestic", "everyday", "common", "ordinary", "cotidiano", "diario", "común"],
    "emotion": ["emotion", "feeling", "passion", "love", "sorrow", "emoción", "sentimiento", "pasión", "amor"],
    "abstraction": ["abstract", "geometric", "form", "color", "abstracto", "geométrico", "forma"],
  };
  
  const lowerDesc = description.toLowerCase();
  const foundThemes: string[] = [];
  
  for (const [theme, keywords] of Object.entries(themeKeywords)) {
    if (keywords.some(k => lowerDesc.includes(k))) {
      foundThemes.push(theme);
    }
  }
  
  return foundThemes;
}

