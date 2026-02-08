/**
 * =============================================================================
 * SSML BUILDER
 * =============================================================================
 * 
 * Wraps narration text in proper SSML markup for natural speech synthesis.
 * 
 * Features:
 * - Automatic SSML wrapping with <speak> tags
 * - Pause insertion for natural rhythm
 * - Emphasis on artwork titles and key terms
 * - Prosody control (rate, pitch, volume)
 * - Pronunciation dictionary integration
 * - Breathing room markers
 * 
 * Compatible with:
 * - Google Cloud TTS (WaveNet/Neural2)
 * - Amazon Polly (Neural)
 * - Azure Cognitive Services
 * - ElevenLabs (converted to their format)
 */

import { pronunciationDictionary, applyPronunciationRules } from "./pronunciation-dictionary";

// =============================================================================
// TYPES
// =============================================================================

export interface SSMLOptions {
  /** Speaking rate (0.5 = half speed, 2.0 = double speed) */
  rate?: number;
  /** Pitch adjustment (-20% to +20%) */
  pitch?: string;
  /** Volume (silent, x-soft, soft, medium, loud, x-loud) */
  volume?: "silent" | "x-soft" | "soft" | "medium" | "loud" | "x-loud";
  /** Language code (e.g., "en-US", "es-ES", "he-IL") */
  language?: string;
  /** Add natural pauses after sentences */
  addPauses?: boolean;
  /** Emphasize artwork titles (text in quotes) */
  emphasizeTitles?: boolean;
  /** Apply pronunciation dictionary */
  usePronunciationDictionary?: boolean;
  /** Add breathing room between sections */
  addBreathingRoom?: boolean;
  /** Mark silence moments with longer breaks */
  respectSilenceMarkers?: boolean;
}

export interface SSMLSegment {
  type: "text" | "break" | "emphasis" | "prosody" | "say-as" | "sub" | "silence";
  content?: string;
  attributes?: Record<string, string>;
}

// =============================================================================
// CONSTANTS
// =============================================================================

/** Standard pause durations — tuned for warm, unhurried delivery */
const PAUSE = {
  /** Comma pause: 250ms (was 150ms) — breathe between clauses */
  COMMA: "250ms",
  /** Sentence pause: 500ms (was 350ms) — let each thought land */
  SENTENCE: "500ms",
  /** Paragraph pause: 800ms (was 500ms) — room to absorb */
  PARAGRAPH: "800ms",
  /** Transition pause: 1s (was 700ms) — clear shift in topic */
  TRANSITION: "1000ms",
  /** Contemplation pause: 2.2s (was 1.5s) — space for feeling */
  CONTEMPLATION: "2200ms",
  /** Intentional silence: 5s */
  SILENCE: "5000ms",
};

/** Emphasis levels */
const EMPHASIS = {
  NONE: "none",
  REDUCED: "reduced",
  MODERATE: "moderate",
  STRONG: "strong",
};

/** Markers in text that indicate intentional pauses */
const PAUSE_MARKERS = [
  /\.\.\./g,           // Ellipsis
  /—/g,                // Em dash
  /\[pause\]/gi,       // Explicit pause marker
  /\[breathe\]/gi,     // Breathing room marker
];

/** Markers that indicate intentional silence moments */
const SILENCE_MARKERS = [
  /\[silence(?:\s*:\s*(\d+)s?)?\]/gi,  // [silence] or [silence: 5s]
  /\[quiet moment\]/gi,
  /let's just look/gi,
  /just take it in/gi,
  /I'll be quiet now/gi,
];

// =============================================================================
// SSML BUILDING FUNCTIONS
// =============================================================================

/**
 * Wrap text in SSML <speak> tags with optional prosody
 */
export function wrapInSSML(text: string, options: SSMLOptions = {}): string {
  const {
    rate = 1.0,
    pitch = "0%",
    volume = "medium",
    language = "en-US",
    addPauses = true,
    emphasizeTitles = true,
    usePronunciationDictionary = true,
    addBreathingRoom = true,
    respectSilenceMarkers = true,
  } = options;

  let processed = text;

  // 1. Apply pronunciation dictionary
  if (usePronunciationDictionary) {
    processed = applyPronunciationRules(processed);
  }

  // 2. Process silence markers (before other transformations)
  if (respectSilenceMarkers) {
    processed = processSilenceMarkers(processed);
  }

  // 3. Add emphasis to artwork titles (text in quotes)
  if (emphasizeTitles) {
    processed = addTitleEmphasis(processed);
  }

  // 4. Add natural pauses
  if (addPauses) {
    processed = addNaturalPauses(processed);
  }

  // 5. Add breathing room between major sections
  if (addBreathingRoom) {
    processed = addBreathingRoomMarkers(processed);
  }

  // 6. Build prosody attributes
  const prosodyAttrs: string[] = [];
  if (rate !== 1.0) {
    prosodyAttrs.push(`rate="${rate * 100}%"`);
  }
  if (pitch !== "0%") {
    prosodyAttrs.push(`pitch="${pitch}"`);
  }
  if (volume !== "medium") {
    prosodyAttrs.push(`volume="${volume}"`);
  }

  // 7. Wrap in SSML tags
  let ssml = `<speak version="1.0" xmlns="http://www.w3.org/2001/10/synthesis" xml:lang="${language}">`;

  if (prosodyAttrs.length > 0) {
    ssml += `<prosody ${prosodyAttrs.join(" ")}>`;
    ssml += processed;
    ssml += `</prosody>`;
  } else {
    ssml += processed;
  }

  ssml += `</speak>`;

  return ssml;
}

/**
 * Add emphasis to artwork titles (text in quotes)
 */
function addTitleEmphasis(text: string): string {
  // Match text in quotes (both single and double)
  return text.replace(
    /"([^"]+)"/g,
    `<emphasis level="${EMPHASIS.MODERATE}">"$1"</emphasis>`
  ).replace(
    /'([^']+)'/g,
    `<emphasis level="${EMPHASIS.MODERATE}">'$1'</emphasis>`
  );
}

/**
 * Add natural pauses after sentences and at punctuation
 */
function addNaturalPauses(text: string): string {
  let processed = text;

  // Add pause after sentences (. ! ?)
  processed = processed.replace(
    /([.!?])\s+/g,
    `$1<break time="${PAUSE.SENTENCE}"/> `
  );

  // Add pause after colons
  processed = processed.replace(
    /:\s+/g,
    `:<break time="${PAUSE.COMMA}"/> `
  );

  // Add pause after semicolons
  processed = processed.replace(
    /;\s+/g,
    `;<break time="${PAUSE.COMMA}"/> `
  );

  // Convert ellipses to contemplation pauses
  processed = processed.replace(
    /\.\.\./g,
    `<break time="${PAUSE.CONTEMPLATION}"/>`
  );

  // Convert em dashes to transition pauses
  processed = processed.replace(
    /—/g,
    `<break time="${PAUSE.TRANSITION}"/>`
  );

  // Handle explicit pause markers
  processed = processed.replace(
    /\[pause\]/gi,
    `<break time="${PAUSE.TRANSITION}"/>`
  );
  processed = processed.replace(
    /\[breathe\]/gi,
    `<break time="${PAUSE.PARAGRAPH}"/>`
  );

  return processed;
}

/**
 * Add breathing room between major sections
 */
function addBreathingRoomMarkers(text: string): string {
  // Add extra pause after double newlines (paragraph breaks)
  return text.replace(
    /\n\n+/g,
    `<break time="${PAUSE.PARAGRAPH}"/> `
  );
}

/**
 * Process silence markers into long breaks
 */
function processSilenceMarkers(text: string): string {
  let processed = text;

  // [silence] or [silence: 5s]
  processed = processed.replace(
    /\[silence(?:\s*:\s*(\d+)s?)?\]/gi,
    (_, seconds) => {
      const duration = seconds ? `${parseInt(seconds) * 1000}ms` : PAUSE.SILENCE;
      return `<break time="${duration}"/>`;
    }
  );

  // Other silence markers
  processed = processed.replace(
    /\[quiet moment\]/gi,
    `<break time="${PAUSE.SILENCE}"/>`
  );

  return processed;
}

// =============================================================================
// SPECIALIZED SSML BUILDERS
// =============================================================================

/**
 * Build SSML for a stop narration (with proper pacing for museum context)
 */
export function buildStopNarrationSSML(
  narration: string,
  options: {
    stopIndex: number;
    totalStops: number;
    rate?: number;
    language?: string;
  } = { stopIndex: 0, totalStops: 1 }
): string {
  const { stopIndex, totalStops, rate = 1.0, language = "en-US" } = options;

  // Adjust rate based on position in tour
  // Early stops: warm and inviting (no speed-up)
  // Middle stops: natural pace
  // Late stops: slower, more contemplative
  let adjustedRate = rate;
  if (stopIndex > totalStops * 0.75) {
    adjustedRate = rate * 0.93; // Slower for late stops — wind down gently
  }

  return wrapInSSML(narration, {
    rate: adjustedRate,
    language,
    addPauses: true,
    emphasizeTitles: true,
    usePronunciationDictionary: true,
    addBreathingRoom: true,
    respectSilenceMarkers: true,
  });
}

/**
 * Build SSML for a Q&A answer
 */
export function buildQAAnswerSSML(
  answer: string,
  options: {
    rate?: number;
    language?: string;
  } = {}
): string {
  const { rate = 1.0, language = "en-US" } = options;

  // Q&A answers should be clear and well-paced
  return wrapInSSML(answer, {
    rate: rate * 0.95, // Slightly slower for clarity
    language,
    addPauses: true,
    emphasizeTitles: true,
    usePronunciationDictionary: true,
    addBreathingRoom: false, // Usually shorter
    respectSilenceMarkers: false,
  });
}

/**
 * Build SSML for navigation directions
 */
export function buildNavigationSSML(
  directions: string,
  options: {
    rate?: number;
    language?: string;
  } = {}
): string {
  const { rate = 1.0, language = "en-US" } = options;

  // Navigation should be clear and slightly slower
  return wrapInSSML(directions, {
    rate: rate * 0.9,
    volume: "loud", // Make directions slightly louder
    language,
    addPauses: true,
    emphasizeTitles: false,
    usePronunciationDictionary: true,
    addBreathingRoom: false,
    respectSilenceMarkers: false,
  });
}

/**
 * Build SSML for tour intro/outro
 */
export function buildIntroOutroSSML(
  text: string,
  type: "intro" | "outro",
  options: {
    rate?: number;
    language?: string;
  } = {}
): string {
  const { rate = 1.0, language = "en-US" } = options;

  // Intro: warm and inviting, normal pace
  // Outro: reflective and slower
  const adjustedRate = type === "outro" ? rate * 0.9 : rate;

  return wrapInSSML(text, {
    rate: adjustedRate,
    language,
    addPauses: true,
    emphasizeTitles: true,
    usePronunciationDictionary: true,
    addBreathingRoom: true,
    respectSilenceMarkers: true,
  });
}

// =============================================================================
// SSML VALIDATION
// =============================================================================

/**
 * Validate that SSML is well-formed
 */
export function validateSSML(ssml: string): {
  valid: boolean;
  errors: string[];
} {
  const errors: string[] = [];

  // Check for <speak> wrapper
  if (!ssml.includes("<speak")) {
    errors.push("Missing <speak> wrapper");
  }
  if (!ssml.includes("</speak>")) {
    errors.push("Missing closing </speak> tag");
  }

  // Check for balanced tags
  const openTags = ssml.match(/<(\w+)[\s>]/g) || [];
  const closeTags = ssml.match(/<\/(\w+)>/g) || [];
  
  // Simple balance check (not perfect but catches obvious issues)
  const tagCounts = new Map<string, number>();
  
  for (const tag of openTags) {
    const name = tag.replace(/<|[\s>]/g, "");
    if (!["break", "mark"].includes(name)) { // Self-closing tags
      tagCounts.set(name, (tagCounts.get(name) || 0) + 1);
    }
  }
  
  for (const tag of closeTags) {
    const name = tag.replace(/<\/|>/g, "");
    tagCounts.set(name, (tagCounts.get(name) || 0) - 1);
  }
  
  for (const [tag, count] of tagCounts) {
    if (count > 0) {
      errors.push(`Unclosed <${tag}> tag (${count} open)`);
    } else if (count < 0) {
      errors.push(`Extra </${tag}> closing tag (${-count} extra)`);
    }
  }

  return {
    valid: errors.length === 0,
    errors,
  };
}

// =============================================================================
// SSML TO PLAIN TEXT
// =============================================================================

/**
 * Strip SSML tags to get plain text (for display or fallback)
 */
export function ssmlToPlainText(ssml: string): string {
  return ssml
    .replace(/<speak[^>]*>/gi, "")
    .replace(/<\/speak>/gi, "")
    .replace(/<prosody[^>]*>/gi, "")
    .replace(/<\/prosody>/gi, "")
    .replace(/<emphasis[^>]*>/gi, "")
    .replace(/<\/emphasis>/gi, "")
    .replace(/<break[^>]*\/>/gi, " ")
    .replace(/<sub[^>]*alias="([^"]*)"[^>]*>[^<]*<\/sub>/gi, "$1")
    .replace(/<[^>]+>/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

// =============================================================================
// EXPORT
// =============================================================================

export default {
  wrapInSSML,
  buildStopNarrationSSML,
  buildQAAnswerSSML,
  buildNavigationSSML,
  buildIntroOutroSSML,
  validateSSML,
  ssmlToPlainText,
  PAUSE,
  EMPHASIS,
};
