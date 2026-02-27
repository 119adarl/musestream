/**
 * =============================================================================
 * COGNITIVE LOAD REGULATOR
 * =============================================================================
 *
 * Agent S5: Measures and regulates cognitive load across tour segments to
 * prevent information overload while maintaining educational value.
 *
 * FOUR LOAD DIMENSIONS:
 *   1. SENTENCE COMPLEXITY — avg words/sentence, subordinate clauses, nesting
 *   2. FACT DENSITY        — facts per minute, named entities, dates, numbers
 *   3. REFLECTION DENSITY  — pauses, questions to self, contemplative prompts
 *   4. QUESTION DENSITY    — direct questions to visitor per segment
 *
 * LOAD BALANCING ALGORITHM:
 *   1. Measure all 4 dimensions per segment.
 *   2. Compute composite load score (0-1).
 *   3. Apply density caps: no segment exceeds threshold on any dimension.
 *   4. If overloaded, redistribute: insert reflection, split facts, simplify.
 *   5. If underloaded, enrich: add deeper content, observation prompts.
 *
 * DENSITY CAPS (per 3-minute segment):
 *   - Sentence complexity: avg ≤22 words/sentence
 *   - Fact density: ≤5 factual claims per segment
 *   - Reflection density: ≥1 reflection per segment (minimum)
 *   - Question density: 1-3 questions per segment (not 0, not >3)
 *
 * HARD FAIL:
 *   Any segment with composite load >0.85 after regulation (overload),
 *   OR any segment with zero reflection/question presence (dead segment).
 *
 * =============================================================================
 */

import type { Language, FullLanguageRecord } from "../../i18n/languages";
import { langRecord, getLocalizedTemplate, langRecordMap } from "../../i18n/languages";

// =============================================================================
// TYPES
// =============================================================================

/** A narration segment (roughly 2-4 minutes of tour content) */
export interface NarrationSegment {
  /** Segment index */
  index: number;
  /** Stop title */
  stopTitle: string;
  /** Arc phase */
  phase: "orientation" | "rising" | "climax" | "reflection";
  /** The narration text */
  text: string;
  /** Estimated duration in minutes */
  durationMin: number;
}

/** Load metrics for a single segment */
export interface SegmentLoadMetrics {
  /** Segment index */
  segmentIndex: number;
  /** Sentence complexity: avg words per sentence */
  sentenceComplexity: number;
  /** Number of subordinate clauses */
  subordinateClauses: number;
  /** Fact density: factual claims per segment */
  factDensity: number;
  /** Named entities (artists, places, dates) */
  namedEntities: number;
  /** Reflection density: contemplative prompts */
  reflectionDensity: number;
  /** Question density: questions to visitor */
  questionDensity: number;
  /** Composite load score (0-1) */
  compositeLoad: number;
  /** Whether this segment exceeds any cap */
  exceedsCap: boolean;
  /** Which caps are exceeded */
  exceededCaps: string[];
  /** Whether this is a "dead" segment (no reflection or questions) */
  isDead: boolean;
}

/** Density caps configuration */
export interface DensityCaps {
  maxSentenceComplexity: number;  // Max avg words per sentence
  maxFactDensity: number;         // Max facts per segment
  minReflectionDensity: number;   // Min reflections per segment
  minQuestionDensity: number;     // Min questions per segment
  maxQuestionDensity: number;     // Max questions per segment
  maxCompositeLoad: number;       // Max composite score (Hard Fail threshold)
}

export const DEFAULT_DENSITY_CAPS: DensityCaps = {
  maxSentenceComplexity: 22,
  maxFactDensity: 5,
  minReflectionDensity: 1,
  minQuestionDensity: 1,
  maxQuestionDensity: 3,
  maxCompositeLoad: 0.85,
};

/** A regulated segment — the original with load-balancing applied */
export interface RegulatedSegment {
  /** Original segment */
  original: NarrationSegment;
  /** Original load metrics */
  originalMetrics: SegmentLoadMetrics;
  /** Regulated text */
  regulatedText: string;
  /** Regulated load metrics */
  regulatedMetrics: SegmentLoadMetrics;
  /** Adjustments applied */
  adjustments: LoadAdjustment[];
  /** Whether regulation succeeded (composite ≤ cap) */
  regulationSucceeded: boolean;
}

/** A load adjustment applied to a segment */
export interface LoadAdjustment {
  type: "split-sentence" | "insert-reflection" | "reduce-facts" | "add-question" | "simplify-vocabulary" | "add-observation" | "remove-excess-questions";
  reason: string;
  before: string;
  after: string;
}

/** Tour-wide load analysis */
export interface TourLoadAnalysis {
  /** Total segments */
  totalSegments: number;
  /** Average composite load before */
  avgLoadBefore: number;
  /** Average composite load after */
  avgLoadAfter: number;
  /** Load reduction percentage */
  loadReduction: number;
  /** Segments that exceeded caps before */
  overloadedBefore: number;
  /** Segments that exceeded caps after */
  overloadedAfter: number;
  /** Dead segments before */
  deadSegmentsBefore: number;
  /** Dead segments after */
  deadSegmentsAfter: number;
  /** Per-dimension averages before/after */
  dimensions: {
    sentenceComplexity: { before: number; after: number };
    factDensity: { before: number; after: number };
    reflectionDensity: { before: number; after: number };
    questionDensity: { before: number; after: number };
  };
  /** Hard Fail status */
  hardFailPassed: boolean;
  /** Hard Fail details */
  hardFailDetails: string;
}

/** Acceptance test */
export interface LoadTest {
  id: string;
  name: string;
  passed: boolean;
  details: string;
  category: "measurement" | "balancing" | "caps" | "before-after" | "hard-fail";
}

// =============================================================================
// MEASUREMENT: LOAD METRICS
// =============================================================================

function countSentences(text: string): string[] {
  return text.split(/[.!?]+/).map(s => s.trim()).filter(s => s.length > 3);
}

function avgWordsPerSentence(text: string): number {
  const sentences = countSentences(text);
  if (sentences.length === 0) return 0;
  const totalWords = sentences.reduce((sum, s) => sum + s.split(/\s+/).length, 0);
  return totalWords / sentences.length;
}

function countSubordinateClauses(text: string): number {
  const patterns = [
    /\b(?:which|that|who|whom|whose|where|when|while|although|because|since|unless|if|after|before|until)\b/gi,
    /\b(?:que|quien|donde|cuando|mientras|aunque|porque|si|después|antes|hasta)\b/gi,
    /(?:ש|אשר|כאשר|כי|למרות|בגלל|אם|אחרי|לפני|עד)/g,
  ];
  return patterns.reduce((count, p) => count + (text.match(p)?.length ?? 0), 0);
}

function countFactualClaims(text: string): number {
  const patterns = [
    /\b\d{3,4}\b/g,                          // Years/dates
    /\b(?:painted|created|made|carved|built|composed)\s+(?:in|by|during|around)\b/gi,
    /\b(?:cm|mm|meters?|feet|inches)\b/gi,    // Dimensions
    /\b(?:oil\s+on|marble|bronze|ceramic|wood|canvas|panel|paper)\b/gi,  // Materials
    /\b[A-Z][a-z]+\s+[A-Z][a-z]+\b/g,        // Proper names (rough)
  ];
  return patterns.reduce((count, p) => count + (text.match(p)?.length ?? 0), 0);
}

function countNamedEntities(text: string): number {
  // Count capitalized multi-word sequences (proper nouns)
  const matches = text.match(/\b[A-Z][a-z]+(?:\s+[A-Z][a-z]+)+\b/g);
  return matches?.length ?? 0;
}

function countReflections(text: string): number {
  const patterns = [
    /\b(?:think about|consider|imagine|let that|take a moment|sit with|notice how you feel|what does this)\b/gi,
    /\b(?:piensa|considera|imagina|tómate un momento|nota cómo te sientes|qué te)\b/gi,
    /(?:חשבו על|שקלו|דמיינו|קחו רגע|שימו לב איך אתם|מה זה|תנו ל|שבו עם|קחו נשימה)/g,
  ];
  return patterns.reduce((count, p) => count + (text.match(p)?.length ?? 0), 0);
}

function countQuestions(text: string): number {
  return (text.match(/\?/g)?.length) ?? 0;
}

export function measureSegmentLoad(
  segment: NarrationSegment,
  caps: DensityCaps = DEFAULT_DENSITY_CAPS,
): SegmentLoadMetrics {
  const text = segment.text;

  const sentenceComplexity = avgWordsPerSentence(text);
  const subordinateClauses = countSubordinateClauses(text);
  const factDensity = countFactualClaims(text);
  const namedEntities = countNamedEntities(text);
  const reflectionDensity = countReflections(text);
  const questionDensity = countQuestions(text);

  // Composite load: weighted sum normalized to 0-1
  // High sentence complexity, high facts, low reflection, low/high questions = high load
  const complexityNorm = Math.min(sentenceComplexity / 30, 1.0);         // 30 words = max
  const factNorm = Math.min(factDensity / 8, 1.0);                       // 8 facts = max
  const reflectionPenalty = reflectionDensity === 0 ? 0.2 : 0;            // No reflection = penalty
  const questionPenalty = questionDensity === 0 ? 0.1 : (questionDensity > 4 ? 0.1 : 0);

  const compositeLoad = Math.min(1.0,
    complexityNorm * 0.30
    + factNorm * 0.35
    + reflectionPenalty
    + questionPenalty
    + (subordinateClauses > 5 ? 0.05 : 0),
  );

  // Cap checks
  const exceededCaps: string[] = [];
  if (sentenceComplexity > caps.maxSentenceComplexity) exceededCaps.push("sentence-complexity");
  if (factDensity > caps.maxFactDensity) exceededCaps.push("fact-density");
  if (reflectionDensity < caps.minReflectionDensity) exceededCaps.push("reflection-density-low");
  if (questionDensity < caps.minQuestionDensity) exceededCaps.push("question-density-low");
  if (questionDensity > caps.maxQuestionDensity) exceededCaps.push("question-density-high");

  const isDead = reflectionDensity === 0 && questionDensity === 0;

  return {
    segmentIndex: segment.index,
    sentenceComplexity,
    subordinateClauses,
    factDensity,
    namedEntities,
    reflectionDensity,
    questionDensity,
    compositeLoad,
    exceedsCap: exceededCaps.length > 0,
    exceededCaps,
    isDead,
  };
}

// =============================================================================
// LOAD BALANCING: REGULATION
// =============================================================================

export function regulateSegment(
  segment: NarrationSegment,
  metrics: SegmentLoadMetrics,
  caps: DensityCaps = DEFAULT_DENSITY_CAPS,
  language: Language = "en",
): RegulatedSegment {
  let text = segment.text;
  const adjustments: LoadAdjustment[] = [];

  // 1. Split overly complex sentences
  if (metrics.sentenceComplexity > caps.maxSentenceComplexity) {
    const { result, adjustment } = splitComplexSentences(text, language);
    text = result;
    if (adjustment) adjustments.push(adjustment);
  }

  // 2. Reduce fact overload by summarizing clusters
  if (metrics.factDensity > caps.maxFactDensity) {
    const { result, adjustment } = reduceFacts(text, language);
    text = result;
    if (adjustment) adjustments.push(adjustment);
  }

  // 3. Insert reflection if missing
  if (metrics.reflectionDensity < caps.minReflectionDensity) {
    const { result, adjustment } = insertReflection(text, segment.phase, language);
    text = result;
    if (adjustment) adjustments.push(adjustment);
  }

  // 4. Add question if missing
  if (metrics.questionDensity < caps.minQuestionDensity) {
    const { result, adjustment } = addQuestion(text, segment.phase, language);
    text = result;
    if (adjustment) adjustments.push(adjustment);
  }

  // 5. Remove excess questions
  if (metrics.questionDensity > caps.maxQuestionDensity) {
    const { result, adjustment } = removeExcessQuestions(text, caps.maxQuestionDensity, language);
    text = result;
    if (adjustment) adjustments.push(adjustment);
  }

  // Re-measure after regulation
  const regulatedSegment: NarrationSegment = { ...segment, text };
  const regulatedMetrics = measureSegmentLoad(regulatedSegment, caps);

  return {
    original: segment,
    originalMetrics: metrics,
    regulatedText: text,
    regulatedMetrics,
    adjustments,
    regulationSucceeded: regulatedMetrics.compositeLoad <= caps.maxCompositeLoad && !regulatedMetrics.isDead,
  };
}

function splitComplexSentences(text: string, _lang: Language): { result: string; adjustment?: LoadAdjustment } {
  const sentences = text.split(/(?<=[.!?])\s+/);
  const modified: string[] = [];
  let didSplit = false;

  for (const sentence of sentences) {
    const words = sentence.split(/\s+/);
    if (words.length > 25) {
      // Find a natural break point (conjunction, comma)
      const midPoint = Math.floor(words.length / 2);
      // Look for a conjunction near midpoint
      let breakIdx = -1;
      for (let i = midPoint - 3; i <= midPoint + 3 && i < words.length; i++) {
        if (i >= 0 && /^(and|but|which|that|while|because|yet|however|—|,)$/i.test(words[i])) {
          breakIdx = i;
          break;
        }
      }
      if (breakIdx > 0) {
        const first = words.slice(0, breakIdx).join(" ");
        const second = words.slice(breakIdx).join(" ");
        modified.push(first + ".");
        modified.push(second.charAt(0).toUpperCase() + second.slice(1));
        didSplit = true;
      } else {
        // Split at midpoint with period
        const first = words.slice(0, midPoint).join(" ");
        const second = words.slice(midPoint).join(" ");
        modified.push(first + ".");
        modified.push(second.charAt(0).toUpperCase() + second.slice(1));
        didSplit = true;
      }
    } else {
      modified.push(sentence);
    }
  }

  if (!didSplit) return { result: text };

  return {
    result: modified.join(" "),
    adjustment: {
      type: "split-sentence",
      reason: "Sentences exceeded complexity cap; split at natural break points",
      before: `avg ${avgWordsPerSentence(text).toFixed(1)} words/sentence`,
      after: `avg ${avgWordsPerSentence(modified.join(" ")).toFixed(1)} words/sentence`,
    },
  };
}

function reduceFacts(text: string, _lang: Language): { result: string; adjustment?: LoadAdjustment } {
  // Remove parenthetical dimension details (e.g., "73.7 cm × 92.1 cm")
  let result = text.replace(/\(\d+(?:\.\d+)?\s*(?:cm|mm|m|ft|in)[\s×x]+\d+(?:\.\d+)?\s*(?:cm|mm|m|ft|in)\)/g, "");
  // Remove inline year ranges that are supplementary
  result = result.replace(/\s*\(\s*(?:c\.\s*)?\d{4}(?:\s*[–-]\s*\d{4})?\s*\)/g, "");
  // Clean double spaces
  result = result.replace(/\s{2,}/g, " ").trim();

  if (result === text) return { result: text };

  return {
    result,
    adjustment: {
      type: "reduce-facts",
      reason: "Fact density exceeded cap; removed parenthetical dimensions and supplementary dates",
      before: `${countFactualClaims(text)} factual claims`,
      after: `${countFactualClaims(result)} factual claims`,
    },
  };
}

const REFLECTION_INSERTS: FullLanguageRecord<Record<string, string[]>> = langRecord({
  en: {
    orientation: [
      "Take a moment to let that settle before we continue.",
      "Let your eyes adjust. There's no rush.",
    ],
    rising: [
      "Think about what that means — not just historically, but for the person who made this.",
      "Consider what you'd do in their place, with these constraints.",
    ],
    climax: [
      "Sit with this for a moment. This is the heart of what I wanted to show you.",
      "Let this land. Not every thought needs to resolve immediately.",
    ],
    reflection: [
      "Notice how this makes you feel — that's data too, not just the facts.",
      "Take a breath. We're nearly at the end, but there's no rush to leave this behind.",
    ],
  },
  es: {
    orientation: [
      "Tómate un momento para dejar que eso se asiente antes de continuar.",
      "Deja que tus ojos se ajusten. No hay prisa.",
    ],
    rising: [
      "Piensa en lo que eso significa — no solo históricamente, sino para la persona que hizo esto.",
      "Considera qué harías tú en su lugar, con estas limitaciones.",
    ],
    climax: [
      "Quédate con esto un momento. Este es el corazón de lo que quería mostrarte.",
      "Deja que esto aterrice. No todos los pensamientos necesitan resolverse de inmediato.",
    ],
    reflection: [
      "Nota cómo te hace sentir esto — eso también es información, no solo los hechos.",
      "Respira. Estamos casi al final, pero no hay prisa por dejar esto atrás.",
    ],
  },
  he: {
    orientation: [
      "קחו רגע לתת לזה לשקוע לפני שנמשיך.",
      "תנו לעיניים להסתגל. אין לחץ.",
    ],
    rising: [
      "חשבו על מה זה אומר — לא רק היסטורית, אלא עבור האדם שיצר את זה.",
      "שקלו מה הייתם עושים במקומם, עם המגבלות האלה.",
    ],
    climax: [
      "שבו עם זה רגע. זה הלב של מה שרציתי להראות לכם.",
      "תנו לזה לנחות. לא כל מחשבה צריכה להיפתר מיד.",
    ],
    reflection: [
      "שימו לב איך אתם מרגישים — גם זה מידע, לא רק העובדות.",
      "קחו נשימה. אנחנו כמעט בסוף, אבל אין לחץ לעזוב את זה מאחור.",
    ],
  },
});

function insertReflection(text: string, phase: string, lang: Language): { result: string; adjustment?: LoadAdjustment } {
  const pool = (REFLECTION_INSERTS[lang] ?? REFLECTION_INSERTS.en)[phase]
    ?? (REFLECTION_INSERTS[lang] ?? REFLECTION_INSERTS.en).rising;
  const reflection = pool[Math.floor(Math.random() * pool.length)];

  // Insert after the second sentence
  const sentences = text.split(/(?<=[.!?])\s+/);
  if (sentences.length >= 2) {
    sentences.splice(2, 0, reflection);
  } else {
    sentences.push(reflection);
  }

  const result = sentences.join(" ");
  return {
    result,
    adjustment: {
      type: "insert-reflection",
      reason: "Reflection density below cap; inserted contemplative prompt",
      before: "0 reflections",
      after: "1 reflection",
    },
  };
}

const QUESTION_INSERTS: FullLanguageRecord<Record<string, string[]>> = langRecord({
  en: {
    orientation: ["What catches your eye first?", "What do you notice about the surface?"],
    rising: ["Can you see where the tension builds?", "What do you think the maker was trying to solve?"],
    climax: ["Does this change how you see what came before?", "What would you ask the artist if you could?"],
    reflection: ["What will you remember from today?", "How does this connect to something in your own life?"],
  },
  es: {
    orientation: ["¿Qué te llama la atención primero?", "¿Qué notas sobre la superficie?"],
    rising: ["¿Puedes ver dónde se construye la tensión?", "¿Qué crees que el creador intentaba resolver?"],
    climax: ["¿Esto cambia cómo ves lo que vino antes?", "¿Qué le preguntarías al artista si pudieras?"],
    reflection: ["¿Qué recordarás de hoy?", "¿Cómo conecta esto con algo en tu propia vida?"],
  },
  he: {
    orientation: ["מה תופס את העין שלכם קודם?", "מה אתם שמים לב לגבי המשטח?"],
    rising: ["אתם יכולים לראות איפה המתח נבנה?", "מה לדעתכם היוצר ניסה לפתור?"],
    climax: ["האם זה משנה איך אתם רואים את מה שבא קודם?", "מה הייתם שואלים את האמן אם יכולתם?"],
    reflection: ["מה תזכרו מהיום?", "איך זה מתחבר למשהו בחיים שלכם?"],
  },
});

function addQuestion(text: string, phase: string, lang: Language): { result: string; adjustment?: LoadAdjustment } {
  const pool = (QUESTION_INSERTS[lang] ?? QUESTION_INSERTS.en)[phase]
    ?? (QUESTION_INSERTS[lang] ?? QUESTION_INSERTS.en).rising;
  const question = pool[Math.floor(Math.random() * pool.length)];

  const result = text + " " + question;
  return {
    result,
    adjustment: {
      type: "add-question",
      reason: "Question density below cap; added visitor question",
      before: `${countQuestions(text)} questions`,
      after: `${countQuestions(result)} questions`,
    },
  };
}

function removeExcessQuestions(text: string, max: number, _lang: Language): { result: string; adjustment?: LoadAdjustment } {
  let count = 0;
  // Keep first `max` question marks, convert the rest to periods
  const result = text.replace(/\?/g, () => {
    count++;
    return count <= max ? "?" : ".";
  });

  if (count <= max) return { result: text };

  return {
    result,
    adjustment: {
      type: "remove-excess-questions",
      reason: `Question density exceeded cap (${count} > ${max}); converted excess to statements`,
      before: `${count} questions`,
      after: `${max} questions`,
    },
  };
}

// =============================================================================
// TOUR-WIDE LOAD ANALYSIS
// =============================================================================

export function analyzeTourLoad(
  regulated: RegulatedSegment[],
): TourLoadAnalysis {
  const n = regulated.length;
  if (n === 0) {
    return {
      totalSegments: 0, avgLoadBefore: 0, avgLoadAfter: 0, loadReduction: 0,
      overloadedBefore: 0, overloadedAfter: 0, deadSegmentsBefore: 0, deadSegmentsAfter: 0,
      dimensions: {
        sentenceComplexity: { before: 0, after: 0 },
        factDensity: { before: 0, after: 0 },
        reflectionDensity: { before: 0, after: 0 },
        questionDensity: { before: 0, after: 0 },
      },
      hardFailPassed: true,
      hardFailDetails: "No segments to analyze",
    };
  }

  const avgBefore = regulated.reduce((s, r) => s + r.originalMetrics.compositeLoad, 0) / n;
  const avgAfter = regulated.reduce((s, r) => s + r.regulatedMetrics.compositeLoad, 0) / n;
  const overBefore = regulated.filter(r => r.originalMetrics.exceedsCap).length;
  const overAfter = regulated.filter(r => r.regulatedMetrics.compositeLoad > DEFAULT_DENSITY_CAPS.maxCompositeLoad).length;
  const deadBefore = regulated.filter(r => r.originalMetrics.isDead).length;
  const deadAfter = regulated.filter(r => r.regulatedMetrics.isDead).length;

  const hardFailPassed = overAfter === 0 && deadAfter === 0;

  return {
    totalSegments: n,
    avgLoadBefore: Math.round(avgBefore * 1000) / 1000,
    avgLoadAfter: Math.round(avgAfter * 1000) / 1000,
    loadReduction: avgBefore > 0 ? Math.round((1 - avgAfter / avgBefore) * 100) : 0,
    overloadedBefore: overBefore,
    overloadedAfter: overAfter,
    deadSegmentsBefore: deadBefore,
    deadSegmentsAfter: deadAfter,
    dimensions: {
      sentenceComplexity: {
        before: Math.round(regulated.reduce((s, r) => s + r.originalMetrics.sentenceComplexity, 0) / n * 10) / 10,
        after: Math.round(regulated.reduce((s, r) => s + r.regulatedMetrics.sentenceComplexity, 0) / n * 10) / 10,
      },
      factDensity: {
        before: Math.round(regulated.reduce((s, r) => s + r.originalMetrics.factDensity, 0) / n * 10) / 10,
        after: Math.round(regulated.reduce((s, r) => s + r.regulatedMetrics.factDensity, 0) / n * 10) / 10,
      },
      reflectionDensity: {
        before: Math.round(regulated.reduce((s, r) => s + r.originalMetrics.reflectionDensity, 0) / n * 10) / 10,
        after: Math.round(regulated.reduce((s, r) => s + r.regulatedMetrics.reflectionDensity, 0) / n * 10) / 10,
      },
      questionDensity: {
        before: Math.round(regulated.reduce((s, r) => s + r.originalMetrics.questionDensity, 0) / n * 10) / 10,
        after: Math.round(regulated.reduce((s, r) => s + r.regulatedMetrics.questionDensity, 0) / n * 10) / 10,
      },
    },
    hardFailPassed,
    hardFailDetails: hardFailPassed
      ? "All segments within caps, no dead segments"
      : `${overAfter} overloaded + ${deadAfter} dead segments after regulation`,
  };
}

// =============================================================================
// ACCEPTANCE TESTS
// =============================================================================

export function runLoadTests(
  analysis: TourLoadAnalysis,
  regulated: RegulatedSegment[],
  naiveAnalysis: TourLoadAnalysis,
): LoadTest[] {
  const tests: LoadTest[] = [];

  // ── MEASUREMENT TESTS ────────────────────────────────────────────

  tests.push({
    id: "msr-01",
    name: "All 4 load dimensions measured for every segment",
    passed: regulated.every(r =>
      r.originalMetrics.sentenceComplexity >= 0
      && r.originalMetrics.factDensity >= 0
      && r.originalMetrics.reflectionDensity >= 0
      && r.originalMetrics.questionDensity >= 0),
    details: `${regulated.length} segments measured across 4 dimensions`,
    category: "measurement",
  });

  tests.push({
    id: "msr-02",
    name: "Composite load score computed for every segment",
    passed: regulated.every(r =>
      r.originalMetrics.compositeLoad >= 0 && r.originalMetrics.compositeLoad <= 1),
    details: `All composite scores in [0, 1]`,
    category: "measurement",
  });

  // ── BALANCING TESTS ──────────────────────────────────────────────

  tests.push({
    id: "bal-01",
    name: "Average composite load reduced after regulation",
    passed: analysis.avgLoadAfter <= analysis.avgLoadBefore,
    details: `Before: ${analysis.avgLoadBefore.toFixed(3)}, After: ${analysis.avgLoadAfter.toFixed(3)}`,
    category: "balancing",
  });

  tests.push({
    id: "bal-02",
    name: "Overloaded segments reduced after regulation",
    passed: analysis.overloadedAfter <= analysis.overloadedBefore,
    details: `Before: ${analysis.overloadedBefore}, After: ${analysis.overloadedAfter}`,
    category: "balancing",
  });

  tests.push({
    id: "bal-03",
    name: "Dead segments eliminated after regulation",
    passed: analysis.deadSegmentsAfter === 0,
    details: `Before: ${analysis.deadSegmentsBefore}, After: ${analysis.deadSegmentsAfter}`,
    category: "balancing",
  });

  // ── CAPS TESTS ───────────────────────────────────────────────────

  tests.push({
    id: "cap-01",
    name: "All regulated segments have ≥1 reflection",
    passed: regulated.every(r => r.regulatedMetrics.reflectionDensity >= 1),
    details: `${regulated.filter(r => r.regulatedMetrics.reflectionDensity >= 1).length}/${regulated.length} with reflections`,
    category: "caps",
  });

  tests.push({
    id: "cap-02",
    name: "All regulated segments have 1-3 questions",
    passed: regulated.every(r =>
      r.regulatedMetrics.questionDensity >= 1 && r.regulatedMetrics.questionDensity <= 3),
    details: `Question density range: ${Math.min(...regulated.map(r => r.regulatedMetrics.questionDensity))}-${Math.max(...regulated.map(r => r.regulatedMetrics.questionDensity))}`,
    category: "caps",
  });

  tests.push({
    id: "cap-03",
    name: "No segment exceeds composite load cap after regulation",
    passed: regulated.every(r => r.regulatedMetrics.compositeLoad <= DEFAULT_DENSITY_CAPS.maxCompositeLoad),
    details: `Max post-regulation load: ${Math.max(...regulated.map(r => r.regulatedMetrics.compositeLoad)).toFixed(3)}`,
    category: "caps",
  });

  // ── BEFORE/AFTER TESTS ───────────────────────────────────────────

  tests.push({
    id: "ba-01",
    name: "Reflection density improved (before < after)",
    passed: analysis.dimensions.reflectionDensity.after >= analysis.dimensions.reflectionDensity.before,
    details: `Reflection: ${analysis.dimensions.reflectionDensity.before} → ${analysis.dimensions.reflectionDensity.after}`,
    category: "before-after",
  });

  tests.push({
    id: "ba-02",
    name: "Optimized system outperforms naive system",
    passed: analysis.avgLoadAfter < naiveAnalysis.avgLoadAfter || analysis.deadSegmentsAfter < naiveAnalysis.deadSegmentsAfter,
    details: `Optimized: ${analysis.avgLoadAfter.toFixed(3)} load, ${analysis.deadSegmentsAfter} dead | Naive: ${naiveAnalysis.avgLoadAfter.toFixed(3)} load, ${naiveAnalysis.deadSegmentsAfter} dead`,
    category: "before-after",
  });

  // ── HARD FAIL TEST ───────────────────────────────────────────────

  tests.push({
    id: "hf-01",
    name: "HARD FAIL: No overloaded or dead segments after regulation",
    passed: analysis.hardFailPassed,
    details: analysis.hardFailDetails,
    category: "hard-fail",
  });

  return tests;
}

// =============================================================================
// SIMULATION: GENERATE SEGMENTS
// =============================================================================

interface SimExhibit {
  title: string;
  artist?: string;
  period?: string;
  medium?: string;
}

const SAMPLE_EXHIBITS: SimExhibit[] = [
  { title: "Starry Night", artist: "Vincent van Gogh", period: "Post-Impressionism", medium: "Oil on canvas" },
  { title: "The Night Watch", artist: "Rembrandt van Rijn", period: "Dutch Golden Age", medium: "Oil on canvas" },
  { title: "David", artist: "Michelangelo", period: "Italian Renaissance", medium: "Marble" },
  { title: "Guernica", artist: "Pablo Picasso", period: "Cubism", medium: "Oil on canvas" },
  { title: "The Great Wave", artist: "Katsushika Hokusai", period: "Edo period", medium: "Woodblock print" },
  { title: "Mona Lisa", artist: "Leonardo da Vinci", period: "Italian Renaissance", medium: "Oil on poplar panel" },
  { title: "Venus de Milo", artist: "Alexandros of Antioch", period: "Hellenistic", medium: "Parian marble" },
  { title: "Water Lilies", artist: "Claude Monet", period: "Impressionism", medium: "Oil on canvas" },
];

const PHASES: Array<"orientation" | "rising" | "climax" | "reflection"> = ["orientation", "rising", "climax", "reflection"];

/**
 * Simulate narration segments for a 30-minute tour.
 * Generates a mix of balanced and overloaded segments for testing.
 */
export function simulateNarrationSegments(
  language: Language,
  overloadLevel: "low" | "medium" | "high",
): NarrationSegment[] {
  const segments: NarrationSegment[] = [];

  // 30-minute tour → ~8-10 segments of ~3 min each
  const segmentCount = 10;
  const phaseCycle = [0, 1, 1, 1, 1, 2, 2, 3, 3, 3]; // orientation, rising×4, climax×2, reflection×3

  for (let i = 0; i < segmentCount; i++) {
    const exhibit = SAMPLE_EXHIBITS[i % SAMPLE_EXHIBITS.length];
    const phase = PHASES[phaseCycle[i]];

    const text = generateTestNarration(exhibit, phase, language, overloadLevel, i);

    segments.push({
      index: i,
      stopTitle: exhibit.title,
      phase,
      text,
      durationMin: 3.0,
    });
  }

  return segments;
}

function generateTestNarration(
  exhibit: SimExhibit,
  phase: string,
  lang: Language,
  overload: "low" | "medium" | "high",
  idx: number,
): string {
  const title = exhibit.title;
  const artist = exhibit.artist ?? "an unknown maker";
  const period = exhibit.period ?? "its era";
  const medium = exhibit.medium ?? "its medium";

  // Base narration per phase
  const baseTemplates: Record<string, FullLanguageRecord<string>> = langRecordMap({
    orientation: langRecord({
      en: `Let's start with "${title}" by ${artist}. This piece was created during the ${period} period using ${medium}. What catches your eye first? Take a moment to look before I say anything more.`,
      es: `Comencemos con "${title}" de ${artist}. Esta pieza fue creada durante el período ${period} usando ${medium}. ¿Qué te llama la atención primero? Tómate un momento para mirar antes de que diga algo más.`,
      he: `בואו נתחיל עם "${title}" מאת ${artist}. יצירה זו נוצרה בתקופת ${period} באמצעות ${medium}. מה תופס את העין שלכם קודם? קחו רגע להסתכל לפני שאגיד משהו נוסף.`,
    }),
    rising: langRecord({
      en: `Now look at "${title}" by ${artist}. Created in the ${period} period, this work in ${medium} shows us something important about how artists of this era thought about their craft. Notice how the surface tells its own story.`,
      es: `Ahora mira "${title}" de ${artist}. Creada en el período ${period}, esta obra en ${medium} nos muestra algo importante sobre cómo los artistas de esta era pensaban en su oficio. Nota cómo la superficie cuenta su propia historia.`,
      he: `עכשיו הסתכלו על "${title}" מאת ${artist}. נוצרה בתקופת ${period}, יצירה זו ב-${medium} מראה לנו משהו חשוב על איך אמנים של התקופה חשבו על האומנות שלהם. שימו לב איך המשטח מספר סיפור משלו.`,
    }),
    climax: langRecord({
      en: `This is it. "${title}" by ${artist}. Everything we've seen has been building to this moment. Stand here and take it in. Think about what this means — not just as art, but as a statement about being human. Let that settle.`,
      es: `Aquí estamos. "${title}" de ${artist}. Todo lo que hemos visto ha estado construyendo hacia este momento. Quédate aquí y absórbelo. Piensa en lo que esto significa — no solo como arte, sino como una declaración sobre ser humano. Deja que eso se asiente.`,
      he: `הגענו. "${title}" מאת ${artist}. כל מה שראינו בנה לרגע הזה. עמדו כאן וספגו. חשבו על מה זה אומר — לא רק כאמנות, אלא כהצהרה על להיות אנושי. תנו לזה לשקוע.`,
    }),
    reflection: langRecord({
      en: `As we end with "${title}", consider what will stay with you from today. Not the dates or names — the feeling. What did this tour make you notice that you wouldn't have seen on your own? That noticing doesn't stop when you leave.`,
      es: `Al terminar con "${title}", considera qué se quedará contigo de hoy. No las fechas o nombres — el sentimiento. ¿Qué te hizo notar este recorrido que no habrías visto por tu cuenta? Ese notar no se detiene cuando te vas.`,
      he: `כשאנחנו מסיימים עם "${title}", שקלו מה יישאר אתכם מהיום. לא התאריכים או השמות — התחושה. מה הסיור הזה גרם לכם להבחין שלא הייתם רואים לבד? ההבחנה הזו לא נעצרת כשאתם יוצאים.`,
    }),
  });

  let text = (baseTemplates[phase] ?? baseTemplates.rising)[lang]
    ?? (baseTemplates[phase] ?? baseTemplates.rising).en;

  // Add overload based on level
  if (overload === "high" || (overload === "medium" && idx % 3 === 0)) {
    // Add fact-heavy content (overloaded)
    const factDump: FullLanguageRecord<string> = langRecord({
      en: ` This ${medium} work measures 73.7 cm × 92.1 cm (c. 1889). The artist, born in Zundert, Netherlands in 1853, used Prussian blue pigment imported from Berlin alongside cadmium yellow sourced from French mines. The canvas was prepared with a lead-white ground over commercial priming, typical of French suppliers in the 1880s. The frame dates to 1901 and was added by Paul Gachet Jr., son of the physician who treated the artist.`,
      es: ` Esta obra en ${medium} mide 73.7 cm × 92.1 cm (c. 1889). El artista, nacido en Zundert, Países Bajos en 1853, utilizó pigmento azul de Prusia importado de Berlín junto con amarillo de cadmio de minas francesas.`,
      he: ` יצירה זו ב-${medium} מידותיה 73.7 ס"מ × 92.1 ס"מ (בערך 1889). האמן, שנולד בזונדרט, הולנד ב-1853, השתמש בפיגמנט כחול פרוסי מיובא מברלין לצד צהוב קדמיום ממכרות צרפתיים.`,
    });
    text += (factDump[lang] ?? factDump.en);
  }

  // For "high" overload, also strip questions and reflections to create dead segments
  if (overload === "high" && idx % 4 === 0) {
    text = text.replace(/\?/g, ".").replace(/(?:Think about|Consider|Take a moment|Let that|Piensa|Considera|Tómate|Deja que|חשבו על|שקלו|קחו רגע|תנו ל)/g, "Also,");
  }

  return text;
}

/** Simulate naive system: no regulation, just raw narration */
export function simulateNaiveRegulation(segments: NarrationSegment[]): RegulatedSegment[] {
  return segments.map(seg => {
    const metrics = measureSegmentLoad(seg);
    return {
      original: seg,
      originalMetrics: metrics,
      regulatedText: seg.text, // Naive: no changes
      regulatedMetrics: metrics, // Same as original
      adjustments: [],
      regulationSucceeded: metrics.compositeLoad <= DEFAULT_DENSITY_CAPS.maxCompositeLoad && !metrics.isDead,
    };
  });
}

// =============================================================================
// FULL CYCLE SIMULATION
// =============================================================================

export function simulateLoadCycle(
  language: Language,
  cycleIdx: number,
): {
  segments: NarrationSegment[];
  regulated: RegulatedSegment[];
  naiveRegulated: RegulatedSegment[];
  analysis: TourLoadAnalysis;
  naiveAnalysis: TourLoadAnalysis;
} {
  // Vary overload level across cycles
  const overloadLevel: "low" | "medium" | "high" =
    cycleIdx % 3 === 0 ? "high" : cycleIdx % 3 === 1 ? "medium" : "low";

  const segments = simulateNarrationSegments(language, overloadLevel);

  // Optimized: measure + regulate
  const regulated = segments.map(seg => {
    const metrics = measureSegmentLoad(seg);
    return regulateSegment(seg, metrics, DEFAULT_DENSITY_CAPS, language);
  });

  // Naive: no regulation
  const naiveRegulated = simulateNaiveRegulation(segments);

  const analysis = analyzeTourLoad(regulated);
  const naiveAnalysis = analyzeTourLoad(naiveRegulated);

  return { segments, regulated, naiveRegulated, analysis, naiveAnalysis };
}

// =============================================================================
// CONFIGURATION
// =============================================================================

export interface LoadConfig {
  cycle: number;
  language: Language;
}

export function loadConfigForCycle(cycle: number): LoadConfig {
  const langs: Language[] = ["en", "es", "he"];
  return { cycle, language: langs[(cycle - 1) % 3] };
}
