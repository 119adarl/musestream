/**
 * =============================================================================
 * AUTHORITY CALIBRATION
 * =============================================================================
 *
 * Agent S6: Scans tour narration for three tone violations:
 *
 *   1. OVER-ASSERTION  — Claiming too much certainty, absolute declarations,
 *      definitive superlatives that no guide should make.
 *      e.g. "This is undoubtedly the greatest painting ever created."
 *
 *   2. WEAK HEDGING — Excessive qualifying that undermines the guide's voice
 *      and makes the narration sound unsure, wishy-washy, or evasive.
 *      e.g. "It might perhaps possibly be somewhat interesting."
 *
 *   3. INSTITUTIONAL MIMICRY — Narration that reads like a museum catalog,
 *      wall label, or press release rather than a human guide talking.
 *      e.g. "This seminal work exemplifies the paradigmatic shift in the
 *      artist's oeuvre, representing a masterful culmination of influences."
 *
 * CALIBRATION RULES:
 *   - Sound human: first-person, conversational, observational
 *   - Avoid curator impersonation: no catalog-speak, no wall-label tone
 *   - Maintain confidence: clear statements with natural hedging only when
 *     genuinely uncertain (not as a verbal tic)
 *
 * HARD FAIL:
 *   Any narration segment with ≥3 authority violations after calibration.
 *   This prevents both overblown academic authority and hollow hedging.
 *
 * =============================================================================
 */

import type { Language, FullLanguageRecord } from "../../i18n/languages";
import { langRecord, getLocalizedTemplate, langRecordMap } from "../../i18n/languages";

// =============================================================================
// TYPES
// =============================================================================

export type ViolationType = "over-assertion" | "weak-hedging" | "institutional-mimicry";

export interface ToneViolation {
  type: ViolationType;
  /** The matched text */
  matched: string;
  /** Pattern that caught it */
  patternId: string;
  /** Severity: 1=minor, 2=moderate, 3=severe */
  severity: 1 | 2 | 3;
  /** Suggested replacement or removal */
  suggestion: string;
}

export interface SegmentToneAnalysis {
  segmentIndex: number;
  stopTitle: string;
  text: string;
  violations: ToneViolation[];
  overAssertionCount: number;
  weakHedgingCount: number;
  institutionalMimicryCount: number;
  totalViolations: number;
  /** Human voice score: 0 (robotic/academic) to 1 (natural guide) */
  humanVoiceScore: number;
  /** Whether this segment exceeds the Hard Fail threshold */
  exceedsThreshold: boolean;
}

export interface CalibratedSegment {
  original: SegmentToneAnalysis;
  calibratedText: string;
  calibratedAnalysis: SegmentToneAnalysis;
  adjustments: ToneAdjustment[];
  calibrationSucceeded: boolean;
}

export interface ToneAdjustment {
  type: "soften-assertion" | "strengthen-hedge" | "humanize-language" | "add-first-person" | "break-catalog-sentence";
  before: string;
  after: string;
  reason: string;
}

export interface TourToneAnalysis {
  totalSegments: number;
  avgHumanVoiceBefore: number;
  avgHumanVoiceAfter: number;
  violationsBefore: { overAssertion: number; weakHedging: number; institutionalMimicry: number; total: number };
  violationsAfter: { overAssertion: number; weakHedging: number; institutionalMimicry: number; total: number };
  segmentsExceedingThresholdBefore: number;
  segmentsExceedingThresholdAfter: number;
  hardFailPassed: boolean;
  hardFailDetails: string;
}

export interface CalibrationTest {
  id: string;
  name: string;
  passed: boolean;
  details: string;
  category: "detection" | "calibration" | "human-voice" | "before-after" | "hard-fail";
}

// =============================================================================
// DETECTION PATTERNS
// =============================================================================

/** Over-assertion: absolute declarations, superlatives, definitive claims */
interface TonePattern {
  id: string;
  pattern: RegExp;
  severity: 1 | 2 | 3;
  suggestion: string;
}

const OVER_ASSERTION_PATTERNS: TonePattern[] = [
  // Absolute superlatives
  { id: "oa-01", pattern: /\b(?:the\s+)?(?:greatest|best|finest|most\s+important|most\s+significant|most\s+influential)\s+(?:work|painting|sculpture|piece|artwork|masterpiece)\s+(?:ever|in\s+(?:all\s+)?history|of\s+all\s+time)/i, severity: 3, suggestion: "Remove absolute superlative — replace with specific observation" },
  { id: "oa-02", pattern: /\bundoubtedly\b/i, severity: 2, suggestion: "Remove 'undoubtedly' — state the claim directly or add honest qualification" },
  { id: "oa-03", pattern: /\bwithout\s+(?:a\s+)?(?:doubt|question)\b/i, severity: 2, suggestion: "Remove 'without doubt/question' — let the evidence speak" },
  { id: "oa-04", pattern: /\bno\s+(?:one|artist)\s+(?:has\s+)?ever\b/i, severity: 3, suggestion: "Avoid 'no one ever' claims — too absolute for a guide" },
  { id: "oa-05", pattern: /\bthe\s+definitive\b/i, severity: 2, suggestion: "Replace 'the definitive' with 'an important' or 'a landmark'" },
  { id: "oa-06", pattern: /\bit\s+is\s+(?:a\s+)?(?:fact|certain|proven)\s+that\b/i, severity: 2, suggestion: "Remove 'it is a fact that' — just state it naturally" },
  { id: "oa-07", pattern: /\beveryone\s+(?:knows|agrees|recognizes)\b/i, severity: 2, suggestion: "Replace 'everyone knows' with 'many scholars note' or remove" },
  { id: "oa-08", pattern: /\bperfect(?:ly)?\s+(?:capture|represent|embod|exemplif)/i, severity: 1, suggestion: "Soften 'perfectly captures' to 'captures' or 'draws out'" },
  { id: "oa-09", pattern: /\bthe\s+single\s+most\b/i, severity: 2, suggestion: "Remove 'the single most' — too much authority for one guide" },
  { id: "oa-10", pattern: /\btruly\s+(?:the|a)\s+master/i, severity: 1, suggestion: "Remove 'truly' — let the mastery be evident from what you describe" },
  // Spanish over-assertion
  { id: "oa-11", pattern: /\b(?:sin\s+(?:lugar\s+a\s+)?duda|indudablemente|incuestionablemente)\b/i, severity: 2, suggestion: "Quitar declaración absoluta — suavizar" },
  { id: "oa-12", pattern: /\b(?:la\s+)?(?:obra\s+)?más\s+(?:importante|grande|significativa)\s+(?:de\s+la\s+historia|jamás|de\s+todos\s+los\s+tiempos)\b/i, severity: 3, suggestion: "Evitar superlativo absoluto" },
  // Hebrew over-assertion
  { id: "oa-13", pattern: /(?:ללא\s+(?:כל\s+)?ספק|בלי\s+שום\s+ספק|אין\s+ספק)/i, severity: 2, suggestion: "להסיר הצהרה מוחלטת" },
  { id: "oa-14", pattern: /(?:הגדולה|החשובה|המשמעותית)\s+(?:ביותר\s+)?(?:בהיסטוריה|בכל\s+הזמנים|אי\s+פעם)/i, severity: 3, suggestion: "להימנע מסופרלטיב מוחלט" },
];

const WEAK_HEDGING_PATTERNS: TonePattern[] = [
  // Double/triple hedging
  { id: "wh-01", pattern: /\b(?:perhaps|maybe)\s+(?:possibly|potentially|somewhat)\b/i, severity: 2, suggestion: "Remove double hedge — one qualifier is enough" },
  { id: "wh-02", pattern: /\bsort\s+of\s+(?:kind\s+of|maybe|perhaps)\b/i, severity: 2, suggestion: "Remove stacked qualifiers — commit to the observation" },
  { id: "wh-03", pattern: /\bI\s+(?:think|guess|suppose)\s+(?:maybe|perhaps|possibly)\b/i, severity: 2, suggestion: "Remove stacked hedging — 'I think' is enough qualification" },
  { id: "wh-04", pattern: /\bit\s+(?:could|might)\s+(?:possibly|perhaps|maybe)\s+be\b/i, severity: 2, suggestion: "Simplify to 'it might be' — one hedge is clear enough" },
  { id: "wh-05", pattern: /\bsomewhat\s+(?:possibly|potentially|arguably)\b/i, severity: 2, suggestion: "Pick one qualifier, not two" },
  // Undermining qualifiers
  { id: "wh-06", pattern: /\bI'?m\s+(?:not\s+sure|not\s+certain|no\s+expert)\b/i, severity: 1, suggestion: "Remove self-deprecation — guide should sound knowledgeable" },
  { id: "wh-07", pattern: /\byou\s+(?:probably|might)\s+(?:already\s+)?know\s+(?:this|that|more)\b/i, severity: 1, suggestion: "Remove audience-undermining hedge — just share the insight" },
  // Spanish weak hedging
  { id: "wh-08", pattern: /\b(?:quizás|tal\s+vez)\s+(?:posiblemente|potencialmente|un\s+poco)\b/i, severity: 2, suggestion: "Quitar doble cobertura — un calificador es suficiente" },
  { id: "wh-09", pattern: /\bno\s+(?:estoy\s+seguro|soy\s+experto)\b/i, severity: 1, suggestion: "Quitar autodevaluación" },
  // Hebrew weak hedging
  { id: "wh-10", pattern: /(?:אולי\s+(?:אפשר|ייתכן|כנראה))/i, severity: 2, suggestion: "להסיר גידור כפול" },
  { id: "wh-11", pattern: /(?:אני\s+לא\s+(?:בטוח|מומחה|יודע\s+בוודאות))/i, severity: 1, suggestion: "להסיר פחתת עצמית" },
];

const INSTITUTIONAL_MIMICRY_PATTERNS: TonePattern[] = [
  // Catalog/label phrasing
  { id: "im-01", pattern: /\bthis\s+(?:seminal|pivotal|groundbreaking)\s+work\b/i, severity: 2, suggestion: "Replace 'this seminal work' with specific observation ('Look at this...')" },
  { id: "im-02", pattern: /\bexemplifies\s+(?:the|a)\s+(?:paradigm|shift|evolution|transition|culmination)\b/i, severity: 3, suggestion: "Replace 'exemplifies the paradigm' with conversational description" },
  { id: "im-03", pattern: /\b(?:the\s+artist(?:'s)?|his|her)\s+(?:oeuvre|corpus|body\s+of\s+work)\b/i, severity: 2, suggestion: "Replace 'oeuvre/corpus' with 'their paintings' or 'the work they made'" },
  { id: "im-04", pattern: /\brepresents\s+a\s+(?:masterful|virtuoso|tour-de-force)\s+(?:culmination|synthesis|amalgamation)\b/i, severity: 3, suggestion: "Replace with what you actually see, not catalog praise" },
  { id: "im-05", pattern: /\b(?:it\s+is\s+)?noteworthy\s+that\b/i, severity: 1, suggestion: "Remove 'it is noteworthy that' — just say the noteworthy thing" },
  { id: "im-06", pattern: /\bthe\s+(?:viewer|spectator|observer)\s+is\s+(?:invited|compelled|drawn)\s+to\b/i, severity: 2, suggestion: "Replace with direct address: 'Notice how...' or 'Look at...'" },
  { id: "im-07", pattern: /\ba\s+(?:masterful|virtuosic)\s+(?:blend|fusion|synthesis|interplay)\s+of\b/i, severity: 2, suggestion: "Describe what you see instead of praising the blend" },
  { id: "im-08", pattern: /\b(?:juxtaposition|dialectic|dichotomy)\s+(?:between|of)\b/i, severity: 1, suggestion: "Replace academic term with plain language: 'the contrast between' or 'the tension between'" },
  { id: "im-09", pattern: /\b(?:this\s+)?(?:work|piece)\s+(?:serves|functions)\s+as\s+a\s+(?:testament|meditation|commentary)\b/i, severity: 2, suggestion: "Rephrase: what does it actually make you think about?" },
  { id: "im-10", pattern: /\b(?:explores|interrogates|problematizes|deconstructs|subverts)\s+(?:the\s+)?(?:notion|concept|idea|boundary|construct)\b/i, severity: 2, suggestion: "Replace critical-theory language with plain observation" },
  // Spanish institutional
  { id: "im-11", pattern: /\b(?:esta\s+)?(?:obra\s+)?(?:seminal|paradigmática|emblemática)\b/i, severity: 2, suggestion: "Reemplazar lenguaje de catálogo con observación directa" },
  { id: "im-12", pattern: /\b(?:el\s+)?(?:espectador|observador)\s+(?:es|se\s+ve)\s+(?:invitado|compelido)\b/i, severity: 2, suggestion: "Usar dirección directa: 'Fíjate cómo...'" },
  // Hebrew institutional
  { id: "im-13", pattern: /(?:יצירה\s+(?:מכוננת|פורצת\s+דרך|חלוצית))/i, severity: 2, suggestion: "להחליף שפת קטלוג בתצפית ישירה" },
  { id: "im-14", pattern: /(?:הצופה\s+(?:מוזמן|נדרש|מובל)\s+(?:ל|אל))/i, severity: 2, suggestion: "להשתמש בפנייה ישירה: 'שימו לב ל...'" },
];

// =============================================================================
// HUMAN VOICE MARKERS — positive indicators of good guide tone
// =============================================================================

const HUMAN_VOICE_MARKERS: RegExp[] = [
  // First person
  /\b(?:I\s+(?:love|notice|think|find|want|keep|always))\b/i,
  /\b(?:I'd|I'll|I've|I'm|let\s+me|honestly)\b/i,
  // Direct address
  /\b(?:look\s+at|notice\s+(?:how|the)|see\s+(?:how|the|that)|you\s+can\s+(?:see|feel|tell))\b/i,
  // Conversational markers
  /\b(?:here'?s\s+(?:the|what)|the\s+thing\s+is|what\s+I\s+(?:love|find)|actually)\b/i,
  // Observation language
  /\b(?:see\s+how|watch\s+(?:how|the)|feel\s+(?:the|how)|trace\s+(?:the|your))\b/i,
  // Questions to visitor
  /\b(?:what\s+do\s+you|can\s+you\s+see|do\s+you\s+notice|have\s+you\s+ever)\b/i,
  // Spanish human voice
  /\b(?:mira\s+(?:cómo|esto)|fíjate|te\s+muestro|me\s+encanta|lo\s+que\s+me)\b/i,
  /\b(?:¿(?:ves|notas|te\s+fijas))\b/i,
  // Hebrew human voice
  /(?:הסתכלו\s+(?:על|איך)|שימו\s+לב|תראו|אני\s+(?:אוהב|מוצא|רוצה|חושב))/i,
  /(?:מה\s+אתם\s+(?:רואים|חושבים|מרגישים))/i,
];

// =============================================================================
// DETECTION
// =============================================================================

function detectViolations(text: string): ToneViolation[] {
  const violations: ToneViolation[] = [];

  for (const pattern of OVER_ASSERTION_PATTERNS) {
    const match = text.match(pattern.pattern);
    if (match) {
      violations.push({
        type: "over-assertion",
        matched: match[0],
        patternId: pattern.id,
        severity: pattern.severity,
        suggestion: pattern.suggestion,
      });
    }
  }

  for (const pattern of WEAK_HEDGING_PATTERNS) {
    const match = text.match(pattern.pattern);
    if (match) {
      violations.push({
        type: "weak-hedging",
        matched: match[0],
        patternId: pattern.id,
        severity: pattern.severity,
        suggestion: pattern.suggestion,
      });
    }
  }

  for (const pattern of INSTITUTIONAL_MIMICRY_PATTERNS) {
    const match = text.match(pattern.pattern);
    if (match) {
      violations.push({
        type: "institutional-mimicry",
        matched: match[0],
        patternId: pattern.id,
        severity: pattern.severity,
        suggestion: pattern.suggestion,
      });
    }
  }

  return violations;
}

function computeHumanVoiceScore(text: string): number {
  const totalSentences = text.split(/[.!?]+/).filter(s => s.trim().length > 5).length;
  if (totalSentences === 0) return 0;

  let markerHits = 0;
  for (const marker of HUMAN_VOICE_MARKERS) {
    if (marker.test(text)) markerHits++;
  }

  // Score: ratio of marker presence to total markers, capped at 1
  const markerScore = Math.min(markerHits / 4, 1.0); // 4 markers = perfect

  // Penalty for long sentences (institutional tone correlates with long sentences)
  const avgSentenceLen = text.split(/[.!?]+/).filter(s => s.trim().length > 5)
    .reduce((sum, s) => sum + s.split(/\s+/).length, 0) / Math.max(totalSentences, 1);
  const lengthPenalty = avgSentenceLen > 25 ? 0.15 : avgSentenceLen > 20 ? 0.05 : 0;

  // Penalty for passive voice (institutional tells rather than shows)
  const passiveCount = (text.match(/\b(?:is|was|are|were|been|being)\s+(?:\w+ed|known|considered|regarded|seen)\b/gi) ?? []).length;
  const passivePenalty = Math.min(passiveCount * 0.05, 0.2);

  return Math.max(0, Math.min(1.0, markerScore - lengthPenalty - passivePenalty));
}

export function analyzeSegmentTone(
  text: string,
  segmentIndex: number,
  stopTitle: string,
): SegmentToneAnalysis {
  const violations = detectViolations(text);
  const overAssertionCount = violations.filter(v => v.type === "over-assertion").length;
  const weakHedgingCount = violations.filter(v => v.type === "weak-hedging").length;
  const institutionalMimicryCount = violations.filter(v => v.type === "institutional-mimicry").length;
  const totalViolations = violations.length;
  const humanVoiceScore = computeHumanVoiceScore(text);

  return {
    segmentIndex,
    stopTitle,
    text,
    violations,
    overAssertionCount,
    weakHedgingCount,
    institutionalMimicryCount,
    totalViolations,
    humanVoiceScore,
    exceedsThreshold: totalViolations >= 3,
  };
}

// =============================================================================
// CALIBRATION: TONE ADJUSTMENT
// =============================================================================

const ASSERTION_REPLACEMENTS: FullLanguageRecord<Array<{ pattern: RegExp; replacement: string }>> = langRecord({
  en: [
    { pattern: /\bundoubtedly\s+/ig, replacement: "" },
    { pattern: /\bwithout\s+(?:a\s+)?(?:doubt|question),?\s*/ig, replacement: "" },
    { pattern: /\beveryone\s+(?:knows|agrees|recognizes)\s+(?:that\s+)?/ig, replacement: "Many scholars note that " },
    { pattern: /\bthe\s+definitive\b/ig, replacement: "a landmark" },
    { pattern: /\bthe\s+single\s+most\b/ig, replacement: "one of the most" },
    { pattern: /\bno\s+(?:one|artist)\s+(?:has\s+)?ever\b/ig, replacement: "few artists have ever" },
    { pattern: /\btruly\s+(?=(?:the|a)\s+master)/ig, replacement: "" },
    { pattern: /\bperfectly\s+(capture|represent|embod)/ig, replacement: "$1" },
    { pattern: /\bit\s+is\s+(?:a\s+)?(?:fact|certain|proven)\s+that\s+/ig, replacement: "" },
    { pattern: /\b(?:the\s+)?greatest\s+(work|painting|sculpture|piece|artwork|masterpiece)\s+(?:ever\s+(?:created|made)|in\s+(?:all\s+)?history|of\s+all\s+time)/ig, replacement: "a remarkable $1" },
  ],
  es: [
    { pattern: /\bsin\s+(?:lugar\s+a\s+)?duda,?\s*/ig, replacement: "" },
    { pattern: /\bindudablemente\s+/ig, replacement: "" },
    { pattern: /\bincuestionablemente\s+/ig, replacement: "" },
    { pattern: /\b(?:la\s+)?(?:obra\s+)?más\s+(importante|grande|significativa)\s+(?:de\s+la\s+historia|jamás|de\s+todos\s+los\s+tiempos)/ig, replacement: "una obra muy $1" },
  ],
  he: [
    { pattern: /(?:ללא\s+(?:כל\s+)?ספק|בלי\s+שום\s+ספק),?\s*/ig, replacement: "" },
    { pattern: /אין\s+ספק\s+ש/ig, replacement: "" },
    { pattern: /(?:הגדולה|החשובה|המשמעותית)\s+(?:ביותר\s+)?(?:בהיסטוריה|בכל\s+הזמנים|אי\s+פעם)/ig, replacement: "מהחשובות בתחום" },
  ],
});

const HEDGE_STRENGTHENERS: FullLanguageRecord<Array<{ pattern: RegExp; replacement: string }>> = langRecord({
  en: [
    { pattern: /\b(?:perhaps|maybe)\s+(?:possibly|potentially)\s+/ig, replacement: "Perhaps " },
    { pattern: /\bsort\s+of\s+(?:kind\s+of|maybe|perhaps)\s+/ig, replacement: "" },
    { pattern: /\bI\s+(?:think|guess|suppose)\s+(?:maybe|perhaps|possibly)\s+/ig, replacement: "I think " },
    { pattern: /\bit\s+(?:could|might)\s+(?:possibly|perhaps|maybe)\s+be\b/ig, replacement: "it might be" },
    { pattern: /\bsomewhat\s+(?:possibly|potentially|arguably)\s+/ig, replacement: "somewhat " },
    { pattern: /\bI'?m\s+not\s+(?:sure|certain),?\s+(?:but\s+)?/ig, replacement: "" },
    { pattern: /\bI'?m\s+no\s+expert,?\s+(?:but\s+)?/ig, replacement: "" },
    { pattern: /\byou\s+(?:probably|might)\s+(?:already\s+)?know\s+(?:this|that|more)(?:\s+than\s+me)?,?\s+(?:but\s+)?/ig, replacement: "" },
  ],
  es: [
    { pattern: /\b(?:quizás|tal\s+vez)\s+(?:posiblemente|potencialmente|un\s+poco)\s+/ig, replacement: "Quizás " },
    { pattern: /\bno\s+estoy\s+seguro,?\s+(?:pero\s+)?/ig, replacement: "" },
    { pattern: /\bno\s+soy\s+experto,?\s+(?:pero\s+)?/ig, replacement: "" },
  ],
  he: [
    { pattern: /אולי\s+(?:אפשר|ייתכן|כנראה)\s+/ig, replacement: "אולי " },
    { pattern: /אני\s+לא\s+(?:בטוח|מומחה),?\s+(?:אבל\s+)?/ig, replacement: "" },
    { pattern: /אני\s+לא\s+יודע\s+בוודאות,?\s+(?:אבל\s+)?/ig, replacement: "" },
  ],
});

const INSTITUTIONAL_HUMANIZERS: FullLanguageRecord<Array<{ pattern: RegExp; replacement: string }>> = langRecord({
  en: [
    { pattern: /\bthis\s+seminal\s+work\b/ig, replacement: "this piece" },
    { pattern: /\bthis\s+pivotal\s+work\b/ig, replacement: "this piece" },
    { pattern: /\bthis\s+groundbreaking\s+work\b/ig, replacement: "this piece" },
    { pattern: /\bexemplifies\s+(?:the|a)\s+(?:paradigm(?:atic)?|shift|evolution|transition|culmination)/ig, replacement: "shows us something about the change" },
    { pattern: /\b(?:the\s+artist(?:'s)?|his|her)\s+(?:oeuvre|corpus)\b/ig, replacement: "their work" },
    { pattern: /\bbody\s+of\s+work\b/ig, replacement: "work" },
    { pattern: /\brepresents\s+a\s+(?:masterful|virtuoso|tour-de-force)\s+(?:culmination|synthesis|amalgamation)/ig, replacement: "brings together" },
    { pattern: /\b(?:it\s+is\s+)?noteworthy\s+that\s+/ig, replacement: "" },
    { pattern: /\bthe\s+(?:viewer|spectator|observer)\s+is\s+(?:invited|compelled|drawn)\s+to\b/ig, replacement: "Look at" },
    { pattern: /\ba\s+(?:masterful|virtuosic)\s+(?:blend|fusion|synthesis|interplay)\s+of\b/ig, replacement: "a mix of" },
    { pattern: /\b(?:juxtaposition)\s+(?:between|of)\b/ig, replacement: "contrast between" },
    { pattern: /\b(?:dialectic|dichotomy)\s+(?:between|of)\b/ig, replacement: "tension between" },
    { pattern: /\b(?:this\s+)?(?:work|piece)\s+(?:serves|functions)\s+as\s+a\s+(?:testament|meditation|commentary)\b/ig, replacement: "this piece makes you think" },
    { pattern: /\b(?:explores|interrogates|problematizes|deconstructs|subverts)\s+(?:the\s+)?(?:notion|concept|idea|boundary|construct)\b/ig, replacement: "questions the idea" },
  ],
  es: [
    { pattern: /\b(?:esta\s+)?(?:obra\s+)?(?:seminal|paradigmática|emblemática)\b/ig, replacement: "esta pieza" },
    { pattern: /\b(?:el\s+)?(?:espectador|observador)\s+(?:es|se\s+ve)\s+(?:invitado|compelido)\s+a\b/ig, replacement: "Fíjate en" },
  ],
  he: [
    { pattern: /יצירה\s+(?:מכוננת|פורצת\s+דרך|חלוצית)/ig, replacement: "היצירה הזו" },
    { pattern: /הצופה\s+(?:מוזמן|נדרש|מובל)\s+(?:ל|אל)/ig, replacement: "שימו לב ל" },
  ],
});

const FIRST_PERSON_ADDITIONS: FullLanguageRecord<string[]> = langRecord({
  en: [
    "Here's what I notice — ",
    "What I find fascinating is — ",
    "Look at this — ",
    "I keep coming back to — ",
    "What strikes me here is — ",
  ],
  es: [
    "Lo que me llama la atención es — ",
    "Fíjate en esto — ",
    "Mira esto — ",
    "Lo que me fascina es — ",
    "Lo que me sorprende aquí es — ",
  ],
  he: [
    "מה שאני שם לב אליו — ",
    "מה שמרתק אותי כאן — ",
    "הסתכלו על זה — ",
    "מה שתופס אותי הוא — ",
    "מה שבולט לי כאן — ",
  ],
});

export function calibrateSegment(
  analysis: SegmentToneAnalysis,
  language: Language = "en",
): CalibratedSegment {
  let text = analysis.text;
  const adjustments: ToneAdjustment[] = [];

  // 1. Fix over-assertions
  const assertionReps = ASSERTION_REPLACEMENTS[language] ?? ASSERTION_REPLACEMENTS.en;
  for (const rep of assertionReps) {
    const match = text.match(rep.pattern);
    if (match) {
      const before = match[0];
      text = text.replace(rep.pattern, rep.replacement);
      adjustments.push({
        type: "soften-assertion",
        before,
        after: rep.replacement.trim() || "(removed)",
        reason: "Over-assertion softened",
      });
    }
  }

  // 2. Fix weak hedging
  const hedgeReps = HEDGE_STRENGTHENERS[language] ?? HEDGE_STRENGTHENERS.en;
  for (const rep of hedgeReps) {
    const match = text.match(rep.pattern);
    if (match) {
      const before = match[0];
      text = text.replace(rep.pattern, rep.replacement);
      adjustments.push({
        type: "strengthen-hedge",
        before,
        after: rep.replacement.trim() || "(removed)",
        reason: "Weak hedging strengthened",
      });
    }
  }

  // 3. Fix institutional mimicry
  const institutionalReps = INSTITUTIONAL_HUMANIZERS[language] ?? INSTITUTIONAL_HUMANIZERS.en;
  for (const rep of institutionalReps) {
    const match = text.match(rep.pattern);
    if (match) {
      const before = match[0];
      text = text.replace(rep.pattern, rep.replacement);
      adjustments.push({
        type: "humanize-language",
        before,
        after: rep.replacement.trim() || "(removed)",
        reason: "Institutional language humanized",
      });
    }
  }

  // 4. If human voice score is low and no first-person markers, add one
  const hasFirstPerson = /\b(?:I\s|I'|let\s+me|me\s+)|(?:אני\s)|(?:\bme\s+(?:encanta|fascina|llama))/i.test(text);
  if (analysis.humanVoiceScore < 0.4 && !hasFirstPerson) {
    const pool = FIRST_PERSON_ADDITIONS[language] ?? FIRST_PERSON_ADDITIONS.en;
    const prefix = pool[analysis.segmentIndex % pool.length];
    // Add first-person opening to the first sentence
    const sentences = text.split(/(?<=[.!?])\s+/);
    if (sentences.length > 0) {
      const original = sentences[0];
      sentences[0] = prefix + sentences[0].charAt(0).toLowerCase() + sentences[0].slice(1);
      text = sentences.join(" ");
      adjustments.push({
        type: "add-first-person",
        before: original.substring(0, 40) + "...",
        after: sentences[0].substring(0, 50) + "...",
        reason: "Added first-person voice to increase human tone",
      });
    }
  }

  // Clean up double spaces, leading spaces
  text = text.replace(/\s{2,}/g, " ").replace(/^\s+/gm, "").trim();

  // Re-analyze after calibration
  const calibratedAnalysis = analyzeSegmentTone(text, analysis.segmentIndex, analysis.stopTitle);

  return {
    original: analysis,
    calibratedText: text,
    calibratedAnalysis,
    adjustments,
    calibrationSucceeded: calibratedAnalysis.totalViolations < 3 && !calibratedAnalysis.exceedsThreshold,
  };
}

// =============================================================================
// TOUR-WIDE ANALYSIS
// =============================================================================

export function analyzeTourTone(calibrated: CalibratedSegment[]): TourToneAnalysis {
  const n = calibrated.length;
  if (n === 0) {
    return {
      totalSegments: 0, avgHumanVoiceBefore: 0, avgHumanVoiceAfter: 0,
      violationsBefore: { overAssertion: 0, weakHedging: 0, institutionalMimicry: 0, total: 0 },
      violationsAfter: { overAssertion: 0, weakHedging: 0, institutionalMimicry: 0, total: 0 },
      segmentsExceedingThresholdBefore: 0, segmentsExceedingThresholdAfter: 0,
      hardFailPassed: true, hardFailDetails: "No segments to analyze",
    };
  }

  const avgVoiceBefore = calibrated.reduce((s, c) => s + c.original.humanVoiceScore, 0) / n;
  const avgVoiceAfter = calibrated.reduce((s, c) => s + c.calibratedAnalysis.humanVoiceScore, 0) / n;

  const vBefore = {
    overAssertion: calibrated.reduce((s, c) => s + c.original.overAssertionCount, 0),
    weakHedging: calibrated.reduce((s, c) => s + c.original.weakHedgingCount, 0),
    institutionalMimicry: calibrated.reduce((s, c) => s + c.original.institutionalMimicryCount, 0),
    total: calibrated.reduce((s, c) => s + c.original.totalViolations, 0),
  };
  const vAfter = {
    overAssertion: calibrated.reduce((s, c) => s + c.calibratedAnalysis.overAssertionCount, 0),
    weakHedging: calibrated.reduce((s, c) => s + c.calibratedAnalysis.weakHedgingCount, 0),
    institutionalMimicry: calibrated.reduce((s, c) => s + c.calibratedAnalysis.institutionalMimicryCount, 0),
    total: calibrated.reduce((s, c) => s + c.calibratedAnalysis.totalViolations, 0),
  };

  const excBefore = calibrated.filter(c => c.original.exceedsThreshold).length;
  const excAfter = calibrated.filter(c => c.calibratedAnalysis.exceedsThreshold).length;

  const hardFailPassed = excAfter === 0;

  return {
    totalSegments: n,
    avgHumanVoiceBefore: Math.round(avgVoiceBefore * 1000) / 1000,
    avgHumanVoiceAfter: Math.round(avgVoiceAfter * 1000) / 1000,
    violationsBefore: vBefore,
    violationsAfter: vAfter,
    segmentsExceedingThresholdBefore: excBefore,
    segmentsExceedingThresholdAfter: excAfter,
    hardFailPassed,
    hardFailDetails: hardFailPassed
      ? "All segments below threshold (< 3 violations) after calibration"
      : `${excAfter} segments still exceed threshold after calibration`,
  };
}

// =============================================================================
// ACCEPTANCE TESTS
// =============================================================================

export function runCalibrationTests(
  analysis: TourToneAnalysis,
  calibrated: CalibratedSegment[],
  naiveAnalysis: TourToneAnalysis,
): CalibrationTest[] {
  const tests: CalibrationTest[] = [];

  // ── DETECTION TESTS ──────────────────────────────────────────────

  tests.push({
    id: "det-01",
    name: "Over-assertions detected in uncalibrated narration",
    passed: analysis.violationsBefore.overAssertion > 0,
    details: `${analysis.violationsBefore.overAssertion} over-assertions detected`,
    category: "detection",
  });

  tests.push({
    id: "det-02",
    name: "Weak hedging detected in uncalibrated narration",
    passed: analysis.violationsBefore.weakHedging > 0,
    details: `${analysis.violationsBefore.weakHedging} weak hedges detected`,
    category: "detection",
  });

  tests.push({
    id: "det-03",
    name: "Institutional mimicry detected in uncalibrated narration",
    passed: analysis.violationsBefore.institutionalMimicry > 0,
    details: `${analysis.violationsBefore.institutionalMimicry} institutional phrases detected`,
    category: "detection",
  });

  // ── CALIBRATION TESTS ────────────────────────────────────────────

  tests.push({
    id: "cal-01",
    name: "Over-assertions reduced after calibration",
    passed: analysis.violationsAfter.overAssertion < analysis.violationsBefore.overAssertion,
    details: `Over-assertions: ${analysis.violationsBefore.overAssertion} → ${analysis.violationsAfter.overAssertion}`,
    category: "calibration",
  });

  tests.push({
    id: "cal-02",
    name: "Weak hedging reduced after calibration",
    passed: analysis.violationsAfter.weakHedging < analysis.violationsBefore.weakHedging,
    details: `Weak hedging: ${analysis.violationsBefore.weakHedging} → ${analysis.violationsAfter.weakHedging}`,
    category: "calibration",
  });

  tests.push({
    id: "cal-03",
    name: "Institutional mimicry reduced after calibration",
    passed: analysis.violationsAfter.institutionalMimicry < analysis.violationsBefore.institutionalMimicry,
    details: `Institutional: ${analysis.violationsBefore.institutionalMimicry} → ${analysis.violationsAfter.institutionalMimicry}`,
    category: "calibration",
  });

  tests.push({
    id: "cal-04",
    name: "Total violations reduced after calibration",
    passed: analysis.violationsAfter.total < analysis.violationsBefore.total,
    details: `Total: ${analysis.violationsBefore.total} → ${analysis.violationsAfter.total}`,
    category: "calibration",
  });

  // ── HUMAN VOICE TESTS ────────────────────────────────────────────

  tests.push({
    id: "hv-01",
    name: "Human voice score improved or maintained after calibration",
    passed: analysis.avgHumanVoiceAfter >= analysis.avgHumanVoiceBefore,
    details: `Human voice: ${analysis.avgHumanVoiceBefore.toFixed(3)} → ${analysis.avgHumanVoiceAfter.toFixed(3)}`,
    category: "human-voice",
  });

  tests.push({
    id: "hv-02",
    name: "No segment has zero human voice markers after calibration",
    passed: calibrated.every(c => c.calibratedAnalysis.humanVoiceScore > 0),
    details: `Min human voice score: ${Math.min(...calibrated.map(c => c.calibratedAnalysis.humanVoiceScore)).toFixed(3)}`,
    category: "human-voice",
  });

  // ── BEFORE/AFTER TESTS ───────────────────────────────────────────

  tests.push({
    id: "ba-01",
    name: "Calibrated system outperforms naive system",
    passed: analysis.violationsAfter.total < naiveAnalysis.violationsAfter.total
      || analysis.segmentsExceedingThresholdAfter < naiveAnalysis.segmentsExceedingThresholdAfter,
    details: `Calibrated: ${analysis.violationsAfter.total} violations | Naive: ${naiveAnalysis.violationsAfter.total} violations`,
    category: "before-after",
  });

  // ── HARD FAIL TEST ───────────────────────────────────────────────

  tests.push({
    id: "hf-01",
    name: "HARD FAIL: No segment has ≥3 violations after calibration",
    passed: analysis.hardFailPassed,
    details: analysis.hardFailDetails,
    category: "hard-fail",
  });

  return tests;
}

// =============================================================================
// SIMULATION: GENERATE TEST NARRATION
// =============================================================================

interface SimSegment {
  stopTitle: string;
  phase: "orientation" | "rising" | "climax" | "reflection";
}

const SIM_STOPS: SimSegment[] = [
  { stopTitle: "Starry Night", phase: "orientation" },
  { stopTitle: "The Night Watch", phase: "rising" },
  { stopTitle: "Guernica", phase: "rising" },
  { stopTitle: "David", phase: "rising" },
  { stopTitle: "Water Lilies", phase: "climax" },
  { stopTitle: "The Great Wave", phase: "climax" },
  { stopTitle: "Mona Lisa", phase: "reflection" },
  { stopTitle: "Venus de Milo", phase: "reflection" },
];

/**
 * Simulate narration with intentional tone violations for testing.
 * overloadType controls which violations dominate.
 */
export function simulateTestNarration(
  language: Language,
  overloadType: "over-assertion" | "weak-hedging" | "institutional" | "mixed",
): { text: string; stopTitle: string; phase: "orientation" | "rising" | "climax" | "reflection" }[] {
  return SIM_STOPS.map((stop, idx) => ({
    text: generateViolatingNarration(stop, language, overloadType, idx),
    stopTitle: stop.stopTitle,
    phase: stop.phase,
  }));
}

function generateViolatingNarration(
  stop: SimSegment,
  lang: Language,
  overloadType: string,
  idx: number,
): string {
  const title = stop.stopTitle;

  // Good base narration with human voice
  const baseByPhase: Record<string, FullLanguageRecord<string>> = langRecordMap({
    orientation: langRecord({
      en: `Let's start with "${title}." Look at the surface — what catches your eye first? I always find myself drawn to the texture here. Notice how the light plays across the material.`,
      es: `Empecemos con "${title}." Mira la superficie — ¿qué te llama la atención primero? Siempre me encuentro atraído por la textura aquí. Fíjate cómo la luz juega sobre el material.`,
      he: `בואו נתחיל עם "${title}." הסתכלו על המשטח — מה תופס את העין שלכם קודם? אני תמיד מוצא את עצמי נמשך לטקסטורה כאן. שימו לב איך האור משחק על החומר.`,
    }),
    rising: langRecord({
      en: `Now look at "${title}." What I find fascinating here is the tension between what you see on the surface and what's happening underneath. Can you see where the artist changed their mind?`,
      es: `Ahora mira "${title}." Lo que me fascina aquí es la tensión entre lo que ves en la superficie y lo que está pasando debajo. ¿Puedes ver dónde el artista cambió de opinión?`,
      he: `עכשיו הסתכלו על "${title}." מה שמרתק אותי כאן הוא המתח בין מה שרואים על המשטח לבין מה שקורה מתחת. אתם יכולים לראות איפה האמן שינה את דעתו?`,
    }),
    climax: langRecord({
      en: `This is the piece I've been building to. "${title}" — here's what I want you to notice. Look at how the whole composition pulls your eye. What do you feel standing here?`,
      es: `Esta es la pieza hacia la que he estado construyendo. "${title}" — esto es lo que quiero que notes. Mira cómo toda la composición atrae tu mirada. ¿Qué sientes estando aquí?`,
      he: `זו היצירה שבניתי אליה. "${title}" — הנה מה שאני רוצה שתשימו לב אליו. הסתכלו איך כל הקומפוזיציה מושכת את העין. מה אתם מרגישים כשאתם עומדים כאן?`,
    }),
    reflection: langRecord({
      en: `As we finish with "${title}", I want you to think about what will stay with you. Not the dates or the facts — the feeling. What did you notice today that you wouldn't have seen on your own?`,
      es: `Al terminar con "${title}", quiero que pienses en qué se quedará contigo. No las fechas o los hechos — el sentimiento. ¿Qué notaste hoy que no habrías visto por tu cuenta?`,
      he: `כשאנחנו מסיימים עם "${title}", אני רוצה שתחשבו על מה יישאר אתכם. לא התאריכים או העובדות — התחושה. מה הבחנתם היום שלא הייתם רואים לבד?`,
    }),
  });

  let text = (baseByPhase[stop.phase] ?? baseByPhase.rising)[lang]
    ?? (baseByPhase[stop.phase] ?? baseByPhase.rising).en;

  // Inject violations based on overloadType
  if (overloadType === "over-assertion" || overloadType === "mixed") {
    const overAssertions: FullLanguageRecord<string[]> = langRecord({
      en: [
        ` This is undoubtedly the greatest painting ever created in all of history.`,
        ` Without question, no artist has ever achieved what we see here. It is a fact that this is the definitive masterpiece.`,
        ` Everyone agrees this perfectly captures the human condition. Truly a masterwork.`,
        ` Without a doubt, this is the single most important work in the entire collection.`,
      ],
      es: [
        ` Sin lugar a duda, esta es la obra más importante de la historia.`,
        ` Indudablemente, es incuestionablemente la obra más grande jamás creada.`,
        ` Sin duda, esta es la obra más significativa de todos los tiempos.`,
      ],
      he: [
        ` ללא כל ספק, זו היצירה הגדולה ביותר בהיסטוריה.`,
        ` אין ספק שזו היצירה החשובה ביותר בכל הזמנים.`,
        ` בלי שום ספק, זו היצירה המשמעותית ביותר אי פעם.`,
      ],
    });
    const pool = overAssertions[lang] ?? overAssertions.en;
    text += pool[idx % pool.length];
  }

  if (overloadType === "weak-hedging" || overloadType === "mixed") {
    const weakHedges: FullLanguageRecord<string[]> = langRecord({
      en: [
        ` I'm not sure, but perhaps possibly it could maybe be somewhat interesting.`,
        ` Sort of kind of hard to say, I guess maybe perhaps the color is important.`,
        ` I think maybe perhaps the composition is somewhat possibly compelling.`,
        ` You probably already know more than me, but it might possibly perhaps be worth noting.`,
      ],
      es: [
        ` No estoy seguro, pero quizás posiblemente sea algo interesante.`,
        ` Tal vez potencialmente sea un poco relevante. No soy experto, pero quizás.`,
      ],
      he: [
        ` אני לא בטוח, אבל אולי אפשר שזה קצת מעניין.`,
        ` אני לא מומחה, אבל אולי ייתכן שהקומפוזיציה חשובה.`,
      ],
    });
    const pool = weakHedges[lang] ?? weakHedges.en;
    text += pool[idx % pool.length];
  }

  if (overloadType === "institutional" || overloadType === "mixed") {
    const institutional: FullLanguageRecord<string[]> = langRecord({
      en: [
        ` This seminal work exemplifies the paradigmatic shift in the artist's oeuvre, representing a masterful culmination of influences.`,
        ` The viewer is compelled to consider the juxtaposition of light and shadow. A virtuosic interplay of form and content.`,
        ` It is noteworthy that this pivotal work interrogates the notion of artistic identity. The spectator is invited to witness a tour-de-force synthesis.`,
        ` This groundbreaking work explores the concept of temporality. The observer is drawn to contemplate the dialectic between permanence and decay.`,
      ],
      es: [
        ` Esta obra seminal es paradigmática en la evolución del arte. El espectador es invitado a contemplar su significado.`,
        ` Esta obra emblemática trasciende las categorías convencionales. El observador se ve compelido a reflexionar.`,
      ],
      he: [
        ` יצירה מכוננת זו מייצגת פריצת דרך בתחום. הצופה מוזמן להתבונן במשמעותה.`,
        ` יצירה פורצת דרך זו מאתגרת את הגבולות. הצופה נדרש לשקול את המשמעות.`,
      ],
    });
    const pool = institutional[lang] ?? institutional.en;
    text += pool[idx % pool.length];
  }

  return text;
}

// =============================================================================
// FULL CYCLE SIMULATION
// =============================================================================

export function simulateCalibrationCycle(
  language: Language,
  cycleIdx: number,
): {
  calibrated: CalibratedSegment[];
  naiveCalibrated: CalibratedSegment[];
  analysis: TourToneAnalysis;
  naiveAnalysis: TourToneAnalysis;
} {
  // Always test all three violation types — comprehensive coverage every cycle
  const overloadType = "mixed" as const;

  const segments = simulateTestNarration(language, overloadType);

  // Optimized: analyze + calibrate
  const calibrated = segments.map((seg, i) => {
    const analysis = analyzeSegmentTone(seg.text, i, seg.stopTitle);
    return calibrateSegment(analysis, language);
  });

  // Naive: no calibration (original = calibrated)
  const naiveCalibrated = segments.map((seg, i) => {
    const analysis = analyzeSegmentTone(seg.text, i, seg.stopTitle);
    return {
      original: analysis,
      calibratedText: seg.text,
      calibratedAnalysis: analysis,
      adjustments: [],
      calibrationSucceeded: !analysis.exceedsThreshold,
    };
  });

  const analysis = analyzeTourTone(calibrated);
  const naiveAnalysis = analyzeTourTone(naiveCalibrated);

  return { calibrated, naiveCalibrated, analysis, naiveAnalysis };
}

// =============================================================================
// CONFIGURATION
// =============================================================================

export interface CalibrationConfig {
  cycle: number;
  language: Language;
}

export function calibrationConfigForCycle(cycle: number): CalibrationConfig {
  const langs: Language[] = ["en", "es", "he"];
  return { cycle, language: langs[(cycle - 1) % 3] };
}
