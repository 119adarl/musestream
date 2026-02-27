/**
 * =============================================================================
 * ANTI-PATTERN DETECTOR — Script Quality Gate
 * =============================================================================
 *
 * Scans a complete set of tour scripts and flags repetitive, formulaic,
 * or museum-label-style narration. When patterns are detected, the detector
 * returns actionable regeneration instructions.
 *
 * Detects:
 *   - Duplicate opening phrases
 *   - Duplicate closing structures
 *   - Long stretches without visitor questions
 *   - Long stretches without silence/pauses
 *   - Formulaic transitions ("Let's move on")
 *   - Museum-label style (facts without meaning)
 *   - Word count violations (too long or too thin)
 *
 * =============================================================================
 */

// =============================================================================
// TYPES
// =============================================================================

export type PatternType =
  | "duplicate_opening"
  | "duplicate_closing"
  | "no_questions_streak"
  | "no_silence_streak"
  | "formulaic_transition"
  | "museum_label"
  | "too_long"
  | "too_short";

export interface DetectedPattern {
  type: PatternType;
  stopIndices: number[];
  description: string;
  severity: "error" | "warning";
  regenerationHint: string;
}

export interface PatternScanResult {
  clean: boolean;
  patterns: DetectedPattern[];
  /** Indices of stops that need regeneration */
  stopsToRegenerate: number[];
}

// =============================================================================
// CONFIGURATION
// =============================================================================

const MAX_WORDS_PER_STOP = 250;
const MIN_WORDS_PER_STOP = 80;
const MAX_STOPS_WITHOUT_QUESTION = 2;
const MAX_STOPS_WITHOUT_PAUSE = 3;
const OPENING_COMPARISON_LENGTH = 60;

// =============================================================================
// FORMULAIC PHRASE PATTERNS
// =============================================================================

const FORMULAIC_TRANSITIONS: RegExp[] = [
  /\blet'?s move on\b/i,
  /\bnow let'?s see\b/i,
  /\bmoving on\b/i,
  /\bnext up\b/i,
  /\bour next stop\b/i,
  /\blet'?s continue\b/i,
  /\bshall we move\b/i,
  /\blet'?s head over\b/i,
  /\btime to move\b/i,
];

const MUSEUM_LABEL_PATTERNS: RegExp[] = [
  /^(?:this|the)\s+(?:painting|sculpture|work|piece)\s+(?:is|was)\s+/i,
  /\b\d+\s*(?:cm|centimeters?|inches|×|x)\s*\d+/i,
  /\b(?:oil on canvas|tempera on panel|marble|bronze),?\s*\d/i,
  /^(?:created|painted|made|sculpted)\s+(?:in|around|circa)\s+\d{4}/i,
  /\bcollection of the\b/i,
  /\bgift of\b.*\d{4}/i,
  /\baccession (?:number|no\.?)\b/i,
];

// =============================================================================
// PUBLIC API
// =============================================================================

/**
 * Scan an array of stop scripts for anti-patterns.
 * Returns issues found and indices of stops needing regeneration.
 */
export function scanForPatterns(scripts: string[]): PatternScanResult {
  const patterns: DetectedPattern[] = [];
  const toRegenerate = new Set<number>();

  // 1. Duplicate openings
  const openingDups = findDuplicateOpenings(scripts);
  for (const dup of openingDups) {
    patterns.push(dup);
    dup.stopIndices.slice(1).forEach((i) => toRegenerate.add(i));
  }

  // 2. Duplicate closings
  const closingDups = findDuplicateClosings(scripts);
  for (const dup of closingDups) {
    patterns.push(dup);
    dup.stopIndices.slice(1).forEach((i) => toRegenerate.add(i));
  }

  // 3. No-question streaks
  const questionStreaks = findNoQuestionStreaks(scripts);
  for (const streak of questionStreaks) {
    patterns.push(streak);
  }

  // 4. No-silence streaks
  const silenceStreaks = findNoSilenceStreaks(scripts);
  for (const streak of silenceStreaks) {
    patterns.push(streak);
  }

  // 5. Formulaic transitions
  const formulaic = findFormulaicTransitions(scripts);
  for (const f of formulaic) {
    patterns.push(f);
    f.stopIndices.forEach((i) => toRegenerate.add(i));
  }

  // 6. Museum-label style
  const labels = findMuseumLabels(scripts);
  for (const l of labels) {
    patterns.push(l);
    l.stopIndices.forEach((i) => toRegenerate.add(i));
  }

  // 7. Word count violations
  const wordIssues = findWordCountViolations(scripts);
  for (const w of wordIssues) {
    patterns.push(w);
    w.stopIndices.forEach((i) => toRegenerate.add(i));
  }

  return {
    clean: patterns.length === 0,
    patterns,
    stopsToRegenerate: [...toRegenerate].sort((a, b) => a - b),
  };
}

// =============================================================================
// DETECTION FUNCTIONS
// =============================================================================

function extractOpening(script: string): string {
  const trimmed = script.trim();
  // Use the first sentence (up to first period/exclamation/question) for comparison.
  // Falls back to fixed-length window if no sentence boundary found.
  const firstSentenceMatch = trimmed.match(/^[^.!?]+/);
  const raw = firstSentenceMatch
    ? firstSentenceMatch[0]
    : trimmed.slice(0, OPENING_COMPARISON_LENGTH);
  return raw.toLowerCase().replace(/[^\w\s]/g, "").trim();
}

function extractClosing(script: string): string {
  const trimmed = script.trim();
  const lastSentences = trimmed.split(/[.!?]/).filter((s) => s.trim().length > 0);
  const last = lastSentences.slice(-1)[0] || "";
  return last.trim().toLowerCase().replace(/[^\w\s]/g, "");
}

function findDuplicateOpenings(scripts: string[]): DetectedPattern[] {
  const patterns: DetectedPattern[] = [];
  const openings = scripts.map(extractOpening);

  for (let i = 0; i < openings.length; i++) {
    for (let j = i + 1; j < openings.length; j++) {
      if (openings[i].length > 10 && openings[i] === openings[j]) {
        patterns.push({
          type: "duplicate_opening",
          stopIndices: [i, j],
          description: `Stops ${i} and ${j} start with the same phrase: "${openings[i].slice(0, 40)}..."`,
          severity: "error",
          regenerationHint: `Stop ${j} needs a completely different opening — try a different scaffold type (question, silence, direct observation, confession)`,
        });
      }
    }
  }

  return patterns;
}

function findDuplicateClosings(scripts: string[]): DetectedPattern[] {
  const patterns: DetectedPattern[] = [];
  const closings = scripts.map(extractClosing);

  for (let i = 0; i < closings.length; i++) {
    for (let j = i + 1; j < closings.length; j++) {
      if (closings[i].length > 10 && closings[i] === closings[j]) {
        patterns.push({
          type: "duplicate_closing",
          stopIndices: [i, j],
          description: `Stops ${i} and ${j} end with the same structure: "${closings[i].slice(0, 40)}..."`,
          severity: "error",
          regenerationHint: `Stop ${j} needs a different closing — try ending with a question, a visual redirect, silence, or a fragment`,
        });
      }
    }
  }

  return patterns;
}

function findNoQuestionStreaks(scripts: string[]): DetectedPattern[] {
  const patterns: DetectedPattern[] = [];
  let streak = 0;
  let streakStart = 0;

  for (let i = 0; i < scripts.length; i++) {
    const hasQuestion = /\?/.test(scripts[i]);
    if (hasQuestion) {
      streak = 0;
      streakStart = i + 1;
    } else {
      streak++;
      if (streak > MAX_STOPS_WITHOUT_QUESTION) {
        const indices = [];
        for (let j = streakStart; j <= i; j++) indices.push(j);
        patterns.push({
          type: "no_questions_streak",
          stopIndices: indices,
          description: `${streak} consecutive stops without a question to the visitor (stops ${streakStart}-${i})`,
          severity: "warning",
          regenerationHint: `Add a question to engage the visitor — "What do you notice first?", "Does this remind you of anything?"`,
        });
      }
    }
  }

  return patterns;
}

function findNoSilenceStreaks(scripts: string[]): DetectedPattern[] {
  const patterns: DetectedPattern[] = [];
  let streak = 0;
  let streakStart = 0;

  for (let i = 0; i < scripts.length; i++) {
    const hasPause = /\.{3}|—\s*$|(?:pause|silence|breath|moment|look\b.*\.?\s*$)/i.test(scripts[i]);
    if (hasPause) {
      streak = 0;
      streakStart = i + 1;
    } else {
      streak++;
      if (streak > MAX_STOPS_WITHOUT_PAUSE) {
        const indices = [];
        for (let j = streakStart; j <= i; j++) indices.push(j);
        patterns.push({
          type: "no_silence_streak",
          stopIndices: indices,
          description: `${streak} consecutive stops without pauses or silence (stops ${streakStart}-${i})`,
          severity: "warning",
          regenerationHint: `Add breathing room — an ellipsis, a dash, a "just look" moment, or an explicit silence beat`,
        });
      }
    }
  }

  return patterns;
}

function findFormulaicTransitions(scripts: string[]): DetectedPattern[] {
  const patterns: DetectedPattern[] = [];

  for (let i = 0; i < scripts.length; i++) {
    for (const regex of FORMULAIC_TRANSITIONS) {
      if (regex.test(scripts[i])) {
        patterns.push({
          type: "formulaic_transition",
          stopIndices: [i],
          description: `Stop ${i} contains a formulaic transition phrase`,
          severity: "error",
          regenerationHint: `Replace with a narrative bridge — connect the stops thematically, chronologically, or emotionally instead of just announcing movement`,
        });
        break;
      }
    }
  }

  return patterns;
}

function findMuseumLabels(scripts: string[]): DetectedPattern[] {
  const patterns: DetectedPattern[] = [];

  for (let i = 0; i < scripts.length; i++) {
    let labelScore = 0;
    for (const regex of MUSEUM_LABEL_PATTERNS) {
      if (regex.test(scripts[i])) labelScore++;
    }
    if (labelScore >= 2) {
      patterns.push({
        type: "museum_label",
        stopIndices: [i],
        description: `Stop ${i} reads like a museum label (${labelScore} label-style patterns detected)`,
        severity: "error",
        regenerationHint: `Rewrite with meaning-first narration — why does this matter? What's the human story? Facts only if they pass the "So What?" test`,
      });
    }
  }

  return patterns;
}

function findWordCountViolations(scripts: string[]): DetectedPattern[] {
  const patterns: DetectedPattern[] = [];

  for (let i = 0; i < scripts.length; i++) {
    const words = scripts[i].split(/\s+/).filter((w) => w.length > 0).length;

    if (words > MAX_WORDS_PER_STOP) {
      patterns.push({
        type: "too_long",
        stopIndices: [i],
        description: `Stop ${i} is ${words} words (max ${MAX_WORDS_PER_STOP})`,
        severity: "error",
        regenerationHint: `Cut to essentials — spoken narration over ${MAX_WORDS_PER_STOP} words causes listener fatigue. Move details to the "deeper layer"`,
      });
    } else if (words < MIN_WORDS_PER_STOP) {
      patterns.push({
        type: "too_short",
        stopIndices: [i],
        description: `Stop ${i} is only ${words} words (min ${MIN_WORDS_PER_STOP})`,
        severity: "error",
        regenerationHint: `Add substance — a story, a visual observation, or a connection to the visitor's experience. ${MIN_WORDS_PER_STOP} words minimum for spoken depth`,
      });
    }
  }

  return patterns;
}

// =============================================================================
// CLOSING QUALITY CHECK
// =============================================================================

export interface ClosingQualityResult {
  referencesEarlierStops: boolean;
  referencedStopNames: string[];
  endsWithSummary: boolean;
  endsWithQuestion: boolean;
  endsWithImage: boolean;
  endsWithFeeling: boolean;
  quality: "moving" | "adequate" | "weak";
}

/**
 * Evaluate the quality of a tour's closing narration.
 * The closing should reference 2-3 specific earlier stops and end with
 * something memorable (question, image, or feeling — not a summary).
 */
export function evaluateClosing(
  closingScript: string,
  stopNames: string[],
): ClosingQualityResult {
  const lower = closingScript.toLowerCase();

  const referencedStopNames = stopNames.filter(
    (name) => name.length > 3 && lower.includes(name.toLowerCase()),
  );

  const endsWithSummary = /(?:we'?ve seen|we covered|that'?s all|that concludes|to summarize)/i.test(
    closingScript.slice(-200),
  );
  const endsWithQuestion = /\?\s*$/.test(closingScript.trim());
  const endsWithFeeling = /(?:feel|remember|carry|heart|soul|stay with you|changed|different)/i.test(
    closingScript.slice(-150),
  );
  const endsWithImage = /(?:imagine|picture|see|look|light|dark|color|shadow)/i.test(
    closingScript.slice(-150),
  );

  let quality: ClosingQualityResult["quality"] = "weak";
  if (referencedStopNames.length >= 2 && !endsWithSummary && (endsWithQuestion || endsWithFeeling || endsWithImage)) {
    quality = "moving";
  } else if (referencedStopNames.length >= 1 && !endsWithSummary) {
    quality = "adequate";
  }

  return {
    referencesEarlierStops: referencedStopNames.length > 0,
    referencedStopNames,
    endsWithSummary,
    endsWithQuestion,
    endsWithImage,
    endsWithFeeling,
    quality,
  };
}
