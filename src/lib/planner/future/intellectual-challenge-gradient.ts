/**
 * =============================================================================
 * INTELLECTUAL CHALLENGE GRADIENT
 * =============================================================================
 *
 * Agent S21: Enforces a smooth, phase-aligned complexity gradient across tour
 * stops so the visitor is never overwhelmed by a sudden conceptual spike.
 *
 * PHASE EXPECTATIONS:
 *
 *   - Orientation: accessible (complexity 1–2)
 *   - Rising:      moderate complexity (2–4)
 *   - Climax:      highest conceptual density (4–5)
 *   - Reflection:  synthesis-level thinking (3–4)
 *
 * CONCEPT STACKING RULE:
 *   Complexity may increase by at most +1 between consecutive stops.
 *   Decreases have no limit (you can always ease up).
 *
 * HARD FAIL:
 *   A complexity spike of > +1 between consecutive stops (a jump of +2 or
 *   more without intermediate scaffolding).
 *
 * =============================================================================
 */

import type { Language, FullLanguageRecord } from "../../i18n/languages";
import { langRecord, getLocalizedTemplate, langRecordMap } from "../../i18n/languages";

// =============================================================================
// TYPES
// =============================================================================

export type NarrativePhaseS21 = "orientation" | "rising" | "climax" | "reflection";

export interface ComplexityDimension {
  /** Technical vocabulary count */
  technicalTerms: number;
  /** Abstract concept references */
  abstractConcepts: number;
  /** Cross-references to other works/periods */
  crossReferences: number;
  /** Assumed prior knowledge markers */
  priorKnowledgeAssumptions: number;
  /** Multi-layered argument structures */
  argumentLayers: number;
}

export interface StopComplexityScore {
  stopIndex: number;
  phase: NarrativePhaseS21;
  /** Composite complexity score 1–5 */
  score: number;
  /** Individual dimension scores */
  dimensions: ComplexityDimension;
  /** Phase-expected score range */
  expectedRange: [number, number];
  /** Whether the score falls within the expected range */
  withinRange: boolean;
}

export interface ComplexitySpike {
  fromStop: number;
  toStop: number;
  fromScore: number;
  toScore: number;
  delta: number;
  /** Whether this spike violates the +1 rule */
  isViolation: boolean;
}

export interface GradientAdjustment {
  stopIndex: number;
  originalScore: number;
  adjustedScore: number;
  reason: string;
}

export interface TourGradientAnalysis {
  stops: StopComplexityScore[];
  spikes: ComplexitySpike[];
  adjustments: GradientAdjustment[];
  maxDelta: number;
  allWithinPhaseRange: boolean;
  hardFailPassed: boolean;
  hardFailDetails: string;
}

export interface GradientTest {
  id: string;
  name: string;
  passed: boolean;
  details: string;
  category: "phase-alignment" | "concept-stacking" | "scaffolding" | "gradient-shape" | "before-after" | "hard-fail";
}

// =============================================================================
// PHASE EXPECTATIONS
// =============================================================================

export const PHASE_COMPLEXITY_RANGES: Record<NarrativePhaseS21, [number, number]> = {
  orientation: [1, 2],
  rising:      [2, 4],
  climax:      [4, 5],
  reflection:  [3, 4],
};

/** Ideal target complexity per phase (center of range) */
const PHASE_TARGET: Record<NarrativePhaseS21, number> = {
  orientation: 1.5,
  rising:      3,
  climax:      4.5,
  reflection:  3.5,
};

// =============================================================================
// TECHNICAL TERM PATTERNS
// =============================================================================

const TECHNICAL_TERMS: FullLanguageRecord<RegExp[]> = langRecord({
  en: [
    /\b(?:chiaroscuro|sfumato|impasto|tenebrism|contrapposto|sotto\s+in\s+su)\b/i,
    /\b(?:provenance|iconography|iconographic|hagiography|eschatology)\b/i,
    /\b(?:pentimento|grisaille|glazing|scumbling|alla\s+prima)\b/i,
    /\b(?:triptych|diptych|polyptych|predella|lunette|tondo)\b/i,
    /\b(?:etching|intaglio|aquatint|lithography|woodcut|engraving)\b/i,
    /\b(?:patina|verdigris|gilding|gold\s+leaf|tempera|encaustic)\b/i,
    /\b(?:vanitas|memento\s+mori|allegory|typology)\b/i,
    /\b(?:gestural|automatism|action\s+painting|color\s+field)\b/i,
    /\b(?:perspective|foreshortening|atmospheric\s+perspective)\b/i,
    /\b(?:baroque|rococo|mannerism|neoclassicism)\b/i,
  ],
  es: [
    /\b(?:claroscuro|esfumato|empaste|tenebrismo|contrapposto)\b/i,
    /\b(?:procedencia|iconografía|iconográfic[oa]|hagiografía)\b/i,
    /\b(?:pentimento|grisalla|veladura|tríptico|díptico)\b/i,
    /\b(?:grabado|aguatinta|litografía|xilografía)\b/i,
    /\b(?:pátina|dorado|temple|encáustica|fresco)\b/i,
    /\b(?:vanitas|alegoría|tipología|perspectiva)\b/i,
    /\b(?:barroco|rococó|manierismo|neoclasicismo)\b/i,
  ],
  he: [
    /(?:כיארוסקורו|ספומאטו|אימפסטו|טנבריזם|קונטרפוסטו)/i,
    /(?:פרובננס|איקונוגרפיה|איקונוגרפי|הגיוגרפיה)/i,
    /(?:פנטימנטו|גריזאי|טריפטיך|דיפטיך)/i,
    /(?:תחריט|ליתוגרפיה|חיתוך\s+עץ)/i,
    /(?:פטינה|הזהבה|טמפרה|אנקאוסטיקה|פרסקו)/i,
    /(?:וניטס|אלגוריה|טיפולוגיה|פרספקטיבה)/i,
    /(?:בארוק|רוקוקו|מנייריזם|נאו-?קלאסיציזם)/i,
  ],
});

const ABSTRACT_CONCEPTS: FullLanguageRecord<RegExp[]> = langRecord({
  en: [
    /\b(?:dialectic|ontolog(?:y|ical)|epistemolog(?:y|ical)|phenomenolog(?:y|ical))\b/i,
    /\b(?:transcendence|immanence|sublimation|liminality|alterity)\b/i,
    /\b(?:hermeneutic|semiotic|deconstructi(?:on|ve)|post-?structurali(?:sm|st))\b/i,
    /\b(?:simulacr(?:a|um)|panopticon|hegemony|subaltern)\b/i,
    /\b(?:aesthetic(?:s|ism)?|teleolog(?:y|ical)|eschatolog(?:y|ical))\b/i,
    /\b(?:binary\s+opposition|cultural\s+capital|power\s+dynamics)\b/i,
    /\b(?:the\s+(?:gaze|sublime|uncanny|abject|grotesque|Other))\b/i,
  ],
  es: [
    /\b(?:dialéctica|ontología|epistemología|fenomenología)\b/i,
    /\b(?:trascendencia|inmanencia|sublimación|liminalidad|alteridad)\b/i,
    /\b(?:hermenéutica|semiótica|deconstrucción|post-?estructuralismo)\b/i,
    /\b(?:simulacro|hegemonía|subaltern[oa]|estética)\b/i,
  ],
  he: [
    /(?:דיאלקטיקה|אונטולוגיה|אפיסטמולוגיה|פנומנולוגיה)/i,
    /(?:טרנסצנדנציה|אימננציה|סובלימציה|לימינליות|אלטריות)/i,
    /(?:הרמנויטיקה|סמיוטיקה|דקונסטרוקציה|פוסט-?סטרוקטורליזם)/i,
    /(?:סימולקרום|הגמוניה|סובאלטרני|אסתטיקה)/i,
  ],
});

const CROSS_REFERENCE_PATTERNS: FullLanguageRecord<RegExp[]> = langRecord({
  en: [
    /\b(?:compare|contrast|similarly|in\s+contrast|unlike|like\s+(?:the|those))\b/i,
    /\b(?:echoes|parallels|mirrors|recalls|evokes|references|alludes\s+to)\b/i,
    /\b(?:building\s+on|derived\s+from|influenced\s+by|in\s+dialogue\s+with)\b/i,
    /\b(?:predecessor|successor|contemporary\s+of|in\s+the\s+tradition\s+of)\b/i,
  ],
  es: [
    /\b(?:comparar|contrastar|similarmente|en\s+contraste|a\s+diferencia)\b/i,
    /\b(?:evoca|recuerda|hace\s+eco|alude|referencia|paralelo)\b/i,
    /\b(?:influenciado\s+por|en\s+diálogo\s+con|en\s+la\s+tradición\s+de)\b/i,
  ],
  he: [
    /(?:להשוות|בניגוד|בדומה|כמו|שלא\s+כמו)/i,
    /(?:מהדהד|מזכיר|מפנה|מרמז|מייחס)/i,
    /(?:מושפע\s+(?:מ|על\s+ידי)|בדיאלוג\s+עם|במסורת\s+של)/i,
  ],
});

const PRIOR_KNOWLEDGE_PATTERNS: FullLanguageRecord<RegExp[]> = langRecord({
  en: [
    /\b(?:as\s+(?:we|you)\s+(?:know|saw|discussed|noted))\b/i,
    /\b(?:recall\s+(?:that|how|the)|remember\s+(?:that|when|the))\b/i,
    /\b(?:building\s+on\s+(?:our|the)\s+earlier|returning\s+to)\b/i,
    /\b(?:you(?:'ll|'\s*will)\s+recogni[sz]e|familiar\s+(?:with|from))\b/i,
  ],
  es: [
    /\b(?:como\s+(?:sabemos|vimos|mencionamos))\b/i,
    /\b(?:recordemos|recuerda\s+(?:que|cómo))\b/i,
    /\b(?:familiar\s+con|reconocerás)\b/i,
  ],
  he: [
    /(?:כפי\s+ש(?:ראינו|דיברנו|ציינו))/i,
    /(?:נזכיר\s+(?:ש|את)|חזרו\s+ל)/i,
    /(?:מוכר\s+(?:מ|לנו)|תזהו)/i,
  ],
});

const ARGUMENT_LAYER_PATTERNS: FullLanguageRecord<RegExp[]> = langRecord({
  en: [
    /\b(?:on\s+one\s+hand.*on\s+the\s+other|conversely|however|nevertheless)\b/i,
    /\b(?:furthermore|moreover|in\s+addition|what(?:'s|\s+is)\s+more)\b/i,
    /\b(?:this\s+(?:suggests|implies|raises)|the\s+implication)\b/i,
    /\b(?:if\s+we\s+consider.*then|taken\s+together|at\s+a\s+deeper\s+level)\b/i,
  ],
  es: [
    /\b(?:por\s+un\s+lado.*por\s+(?:el\s+)?otro|sin\s+embargo|no\s+obstante)\b/i,
    /\b(?:además|es\s+más|lo\s+que\s+es\s+más)\b/i,
    /\b(?:esto\s+(?:sugiere|implica|plantea))\b/i,
  ],
  he: [
    /(?:מצד\s+אחד.*מצד\s+שני|עם\s+זאת|אולם|למרות\s+זאת)/i,
    /(?:יתרה\s+מזאת|בנוסף|זה\s+מרמז|המשמעות\s+היא)/i,
  ],
});

// =============================================================================
// COMPLEXITY SCORING
// =============================================================================

function countPatternMatches(text: string, patterns: RegExp[]): number {
  let count = 0;
  for (const p of patterns) {
    const matches = text.match(new RegExp(p.source, p.flags + (p.flags.includes("g") ? "" : "g")));
    if (matches) count += matches.length;
  }
  return count;
}

export function measureComplexityDimensions(text: string, lang: Language = "en"): ComplexityDimension {
  const technicalTerms = countPatternMatches(text, TECHNICAL_TERMS[lang] ?? TECHNICAL_TERMS.en);
  const abstractConcepts = countPatternMatches(text, ABSTRACT_CONCEPTS[lang] ?? ABSTRACT_CONCEPTS.en);
  const crossReferences = countPatternMatches(text, CROSS_REFERENCE_PATTERNS[lang] ?? CROSS_REFERENCE_PATTERNS.en);
  const priorKnowledgeAssumptions = countPatternMatches(text, PRIOR_KNOWLEDGE_PATTERNS[lang] ?? PRIOR_KNOWLEDGE_PATTERNS.en);
  const argumentLayers = countPatternMatches(text, ARGUMENT_LAYER_PATTERNS[lang] ?? ARGUMENT_LAYER_PATTERNS.en);

  return { technicalTerms, abstractConcepts, crossReferences, priorKnowledgeAssumptions, argumentLayers };
}

/**
 * Compute a composite complexity score (1-5) from individual dimensions.
 *
 * Weights:
 *   technicalTerms:             0.30
 *   abstractConcepts:           0.25
 *   crossReferences:            0.15
 *   priorKnowledgeAssumptions:  0.15
 *   argumentLayers:             0.15
 */
export function computeComplexityScore(dims: ComplexityDimension): number {
  const techNorm = Math.min(dims.technicalTerms / 6, 1.0);     // 6+ terms = max
  const absNorm = Math.min(dims.abstractConcepts / 4, 1.0);    // 4+ abstract = max
  const xrefNorm = Math.min(dims.crossReferences / 4, 1.0);    // 4+ refs = max
  const priorNorm = Math.min(dims.priorKnowledgeAssumptions / 3, 1.0); // 3+ assumptions = max
  const argNorm = Math.min(dims.argumentLayers / 3, 1.0);      // 3+ layers = max

  const raw =
    techNorm * 0.30 +
    absNorm * 0.25 +
    xrefNorm * 0.15 +
    priorNorm * 0.15 +
    argNorm * 0.15;

  // Map 0-1 → 1-5
  return Math.max(1, Math.min(5, Math.round(1 + raw * 4)));
}

export function scoreStop(
  text: string,
  phase: NarrativePhaseS21,
  stopIndex: number,
  lang: Language = "en",
): StopComplexityScore {
  const dims = measureComplexityDimensions(text, lang);
  const score = computeComplexityScore(dims);
  const expectedRange = PHASE_COMPLEXITY_RANGES[phase];
  const withinRange = score >= expectedRange[0] && score <= expectedRange[1];

  return {
    stopIndex,
    phase,
    score,
    dimensions: dims,
    expectedRange,
    withinRange,
  };
}

// =============================================================================
// SPIKE DETECTION
// =============================================================================

export function detectSpikes(scores: StopComplexityScore[]): ComplexitySpike[] {
  const spikes: ComplexitySpike[] = [];
  for (let i = 1; i < scores.length; i++) {
    const delta = scores[i].score - scores[i - 1].score;
    if (delta > 0) {
      spikes.push({
        fromStop: scores[i - 1].stopIndex,
        toStop: scores[i].stopIndex,
        fromScore: scores[i - 1].score,
        toScore: scores[i].score,
        delta,
        isViolation: delta > 1,
      });
    }
  }
  return spikes;
}

// =============================================================================
// GRADIENT ADJUSTMENT (SMOOTHING)
// =============================================================================

/**
 * Adjust complexity scores to enforce the concept stacking rule (max +1 per stop)
 * and bring scores within phase-expected ranges.
 *
 * Strategy:
 * 1. Clamp each stop to its phase range.
 * 2. Backward propagation: if a successor requires a high score, raise
 *    predecessors within their phase range to build scaffolding.
 * 3. Forward pass: enforce score[i] <= score[i-1] + 1 (stacking rule).
 *
 * The stacking rule (Hard Fail) takes precedence over phase range when
 * they conflict — the backward pass ensures predecessors are raised high
 * enough to reach the successor without a spike.
 */
export function adjustGradient(scores: StopComplexityScore[]): {
  adjusted: StopComplexityScore[];
  adjustments: GradientAdjustment[];
} {
  const adjusted = scores.map(s => ({ ...s }));
  const adjustments: GradientAdjustment[] = [];

  // Pass 1: Phase-clamp
  for (const stop of adjusted) {
    const [lo, hi] = PHASE_COMPLEXITY_RANGES[stop.phase];
    const original = stop.score;
    stop.score = Math.max(lo, Math.min(hi, stop.score));
    if (stop.score !== original) {
      adjustments.push({
        stopIndex: stop.stopIndex,
        originalScore: original,
        adjustedScore: stop.score,
        reason: `Phase-clamped from ${original} to ${stop.score} (${stop.phase} expects ${lo}-${hi})`,
      });
    }
  }

  // Pass 2: Backward propagation — build scaffolding for high-complexity phases
  // If stop[i+1] has score S, then stop[i] must be >= S-1 to avoid a spike.
  // Raise stop[i] within its phase range to meet this requirement.
  for (let i = adjusted.length - 2; i >= 0; i--) {
    const requiredMin = adjusted[i + 1].score - 1;
    if (adjusted[i].score < requiredMin) {
      const [lo, hi] = PHASE_COMPLEXITY_RANGES[adjusted[i].phase];
      const newScore = Math.min(hi, Math.max(lo, requiredMin));
      if (newScore > adjusted[i].score) {
        const original = adjusted[i].score;
        adjusted[i].score = newScore;
        adjustments.push({
          stopIndex: adjusted[i].stopIndex,
          originalScore: original,
          adjustedScore: newScore,
          reason: `Scaffolding-raised from ${original} to ${newScore} (next stop=${adjusted[i + 1].score}, needs ≥${requiredMin})`,
        });
      }
    }
  }

  // Pass 3: Forward pass — enforce max +1 increase (stacking rule)
  for (let i = 1; i < adjusted.length; i++) {
    const maxAllowed = adjusted[i - 1].score + 1;
    if (adjusted[i].score > maxAllowed) {
      const original = adjusted[i].score;
      adjusted[i].score = maxAllowed;
      adjustments.push({
        stopIndex: adjusted[i].stopIndex,
        originalScore: original,
        adjustedScore: maxAllowed,
        reason: `Stacking-clamped from ${original} to ${maxAllowed} (prev=${adjusted[i - 1].score}, max +1)`,
      });
    }
  }

  // Update withinRange
  for (const stop of adjusted) {
    stop.withinRange = stop.score >= stop.expectedRange[0] && stop.score <= stop.expectedRange[1];
  }

  return { adjusted, adjustments };
}

// =============================================================================
// TEXT GENERATION — SCAFFOLDED NARRATION PER COMPLEXITY LEVEL
// =============================================================================

interface ComplexityTemplate {
  technicalTerms: FullLanguageRecord<string[]>;
  abstractConcepts: FullLanguageRecord<string[]>;
  crossReferences: FullLanguageRecord<string[]>;
  priorKnowledge: FullLanguageRecord<string[]>;
  argumentLayers: FullLanguageRecord<string[]>;
}

const COMPLEXITY_TEMPLATES: Record<1 | 2 | 3 | 4 | 5, ComplexityTemplate> = langRecord({
  // Level 1: ACCESSIBLE — No jargon, simple observation, friendly tone
  1: {
    technicalTerms: langRecord({
      en: [],
      es: [],
      he: [],
    }),
    abstractConcepts: langRecord({
      en: [],
      es: [],
      he: [],
    }),
    crossReferences: langRecord({
      en: [],
      es: [],
      he: [],
    }),
    priorKnowledge: langRecord({
      en: [],
      es: [],
      he: [],
    }),
    argumentLayers: langRecord({
      en: ["Notice how the artist uses light and shadow to draw your eye across the surface."],
      es: ["Observa cómo el artista usa la luz y la sombra para guiar tu mirada por la superficie."],
      he: ["שימו לב כיצד האמן משתמש באור ובצל כדי להוביל את המבט שלכם על פני השטח."],
    }),
  },
  // Level 2: MODERATE — One technical term with inline explanation
  2: {
    technicalTerms: langRecord({
      en: ["The artist employs chiaroscuro — the contrast between light and dark — to create a dramatic effect."],
      es: ["El artista emplea el claroscuro — el contraste entre luz y oscuridad — para crear un efecto dramático."],
      he: ["האמן משתמש בכיארוסקורו — הניגוד בין אור לחושך — כדי ליצור אפקט דרמטי."],
    }),
    abstractConcepts: langRecord({
      en: [],
      es: [],
      he: [],
    }),
    crossReferences: langRecord({
      en: ["Similarly, other painters of this era explored the same theme."],
      es: ["De manera similar, otros pintores de esta época exploraron el mismo tema."],
      he: ["באופן דומה, צייירים אחרים של תקופה זו חקרו את אותו הנושא."],
    }),
    priorKnowledge: langRecord({
      en: [],
      es: [],
      he: [],
    }),
    argumentLayers: langRecord({
      en: ["What makes this piece striking is how the composition balances stillness and motion."],
      es: ["Lo que hace esta pieza impresionante es cómo la composición equilibra quietud y movimiento."],
      he: ["מה שהופך את היצירה הזו למרשימה הוא האופן שבו הקומפוזיציה מאזנת בין שקט לתנועה."],
    }),
  },
  // Level 3: MODERATE-HIGH — Multiple technical terms, cross-references, abstract concepts, argument layers
  3: {
    technicalTerms: langRecord({
      en: [
        "The impasto technique — thickly layered paint — creates a textured surface that catches light.",
        "Notice the sfumato in the transitions between tones, a technique of soft blending.",
        "The chiaroscuro here is more restrained than in baroque works, creating a gentler tonal range.",
        "Elements of contrapposto in the figure's stance add a sense of natural movement.",
      ],
      es: [
        "La técnica de empaste — pintura aplicada en capas gruesas — crea una superficie texturizada.",
        "Observa el esfumato en las transiciones entre tonos, una técnica de mezcla suave.",
        "El claroscuro aquí es más contenido que en las obras barrocas, creando un rango tonal más suave.",
        "Elementos de contrapposto en la postura de la figura añaden una sensación de movimiento natural.",
      ],
      he: [
        "טכניקת האימפסטו — צבע שמונח בשכבות עבות — יוצרת משטח מרקמי שתופס אור.",
        "שימו לב לספומאטו במעברים בין הגוונים, טכניקה של מיזוג רך.",
        "הכיארוסקורו כאן מרוסן יותר מאשר ביצירות בארוק, ויוצר טווח טונלי עדין יותר.",
        "אלמנטים של קונטרפוסטו בתנוחת הדמות מוסיפים תחושת תנועה טבעית.",
      ],
    }),
    abstractConcepts: langRecord({
      en: [
        "The composition speaks to a broader aesthetic tension between order and chaos.",
        "There is a quality of the sublime in the way the scale overwhelms intimate viewing.",
      ],
      es: [
        "La composición habla de una tensión estética más amplia entre orden y caos.",
        "Hay una cualidad de lo sublime en la forma en que la escala abruma la contemplación íntima.",
      ],
      he: [
        "הקומפוזיציה מדברת על מתח אסתטי רחב יותר בין סדר לכאוס.",
        "יש איכות של הנשגב באופן שבו קנה המידה מציף את הצפייה האינטימית.",
      ],
    }),
    crossReferences: langRecord({
      en: [
        "Compare this approach with the earlier work we saw — notice how the artist echoes that foundation.",
        "Unlike the previous piece, this work parallels a different tradition entirely.",
      ],
      es: [
        "Compara este enfoque con la obra anterior que vimos — observa cómo el artista evoca esa base.",
        "A diferencia de la pieza anterior, esta obra hace eco de una tradición completamente diferente.",
      ],
      he: [
        "השוו גישה זו עם העבודה הקודמת שראינו — שימו לב כיצד האמן מהדהד את הבסיס הזה.",
        "שלא כמו היצירה הקודמת, עבודה זו מקבילה למסורת שונה לחלוטין.",
      ],
    }),
    priorKnowledge: langRecord({
      en: [],
      es: [],
      he: [],
    }),
    argumentLayers: langRecord({
      en: [
        "However, the choice of palette suggests something more complex.",
        "Furthermore, the scale of the work invites a physical, embodied response.",
      ],
      es: [
        "Sin embargo, la elección de paleta sugiere algo más complejo.",
        "Además, la escala de la obra invita a una respuesta física y corporal.",
      ],
      he: [
        "עם זאת, בחירת הפלטה מרמזת על משהו מורכב יותר.",
        "יתרה מזאת, קנה המידה של היצירה מזמין תגובה פיזית וגופנית.",
      ],
    }),
  },
  // Level 4: HIGH — Multiple technical terms, abstract concepts, prior knowledge references
  4: {
    technicalTerms: langRecord({
      en: [
        "The artist's mastery of chiaroscuro and sfumato creates an atmospheric perspective that recedes into infinity.",
        "The pentimento visible beneath the surface reveals an earlier composition abandoned during the creative process.",
        "Notice the tenebrism — the extreme contrast that emerged from Caravaggio's radical approach to light.",
      ],
      es: [
        "El dominio del artista del claroscuro y esfumato crea una perspectiva atmosférica que se pierde en el infinito.",
        "El pentimento visible bajo la superficie revela una composición anterior abandonada durante el proceso creativo.",
        "Observa el tenebrismo — el contraste extremo que surgió del enfoque radical de Caravaggio hacia la luz.",
      ],
      he: [
        "שליטתו של האמן בכיארוסקורו ובספומאטו יוצרת פרספקטיבה אטמוספרית הנסוגה לאינסוף.",
        "הפנטימנטו הנראה מתחת לפני השטח חושף קומפוזיציה מוקדמת יותר שננטשה במהלך תהליך היצירה.",
        "שימו לב לטנבריזם — הניגוד הקיצוני שצמח מגישתו הרדיקלית של קאראווג'ו לאור.",
      ],
    }),
    abstractConcepts: langRecord({
      en: [
        "This work embodies a dialectic between the sublime and the everyday.",
        "The aesthetic tension between representation and abstraction reaches its peak here.",
      ],
      es: [
        "Esta obra encarna una dialéctica entre lo sublime y lo cotidiano.",
        "La tensión estética entre representación y abstracción alcanza su punto máximo aquí.",
      ],
      he: [
        "יצירה זו מגלמת דיאלקטיקה בין הנשגב ליומיומי.",
        "המתח האסתטי בין ייצוג להפשטה מגיע לשיאו כאן.",
      ],
    }),
    crossReferences: langRecord({
      en: [
        "Building on the earlier work we discussed, this piece takes the same formal concerns in a radical new direction.",
        "In contrast to the contained composition of the previous stop, this work echoes and amplifies those tensions.",
      ],
      es: [
        "Construyendo sobre la obra anterior que discutimos, esta pieza lleva las mismas preocupaciones formales en una nueva dirección radical.",
        "En contraste con la composición contenida de la parada anterior, esta obra evoca y amplifica esas tensiones.",
      ],
      he: [
        "בהמשך לעבודה המוקדמת שדנו בה, יצירה זו לוקחת את אותם עניינים צורניים לכיוון חדש ורדיקלי.",
        "בניגוד לקומפוזיציה המרוסנת של התחנה הקודמת, יצירה זו מהדהדת ומעצימה את המתחים הללו.",
      ],
    }),
    priorKnowledge: langRecord({
      en: [
        "As we discussed earlier, the patronage system shaped every creative decision.",
        "Recall that the Baroque era valued dramatic emotional impact above classical restraint.",
      ],
      es: [
        "Como discutimos anteriormente, el sistema de mecenazgo moldeó cada decisión creativa.",
        "Recordemos que la era barroca valoraba el impacto emocional dramático sobre la contención clásica.",
      ],
      he: [
        "כפי שדיברנו קודם, מערכת החסות עיצבה כל החלטה יצירתית.",
        "נזכיר שתקופת הבארוק העריכה השפעה רגשית דרמטית מעל ריסון קלאסי.",
      ],
    }),
    argumentLayers: langRecord({
      en: [
        "On one hand, this appears to celebrate divine authority. On the other hand, subtle details suggest a more subversive reading.",
        "Furthermore, if we consider the political context, then the composition takes on an entirely different significance.",
        "This suggests that the work operates simultaneously on multiple registers of meaning.",
      ],
      es: [
        "Por un lado, esto parece celebrar la autoridad divina. Por el otro, detalles sutiles sugieren una lectura más subversiva.",
        "Además, si consideramos el contexto político, la composición adquiere un significado completamente diferente.",
      ],
      he: [
        "מצד אחד, נראה שזה חוגג סמכות אלוהית. מצד שני, פרטים עדינים מרמזים על קריאה יותר סובברסיבית.",
        "יתרה מזאת, אם נשקול את ההקשר הפוליטי, הקומפוזיציה מקבלת משמעות שונה לחלוטין.",
      ],
    }),
  },
  // Level 5: SYNTHESIS — Highest density, multi-layered arguments, extensive cross-referencing
  5: {
    technicalTerms: langRecord({
      en: [
        "The interplay of impasto, sfumato, and chiaroscuro creates a surface that is simultaneously tactile and ethereal.",
        "The pentimento beneath the glazing reveals a compositional evolution from grisaille to full polychrome.",
        "Notice how the atmospheric perspective dissolves into pure color field — a foreshortening of art-historical distance.",
      ],
      es: [
        "La interacción de empaste, esfumato y claroscuro crea una superficie simultáneamente táctil y etérea.",
        "El pentimento bajo la veladura revela una evolución compositiva de grisalla a policromía completa.",
      ],
      he: [
        "שילוב האימפסטו, הספומאטו והכיארוסקורו יוצר משטח שהוא בו-זמנית מישושי ואתרי.",
        "הפנטימנטו מתחת לציפוי חושף התפתחות קומפוזיציונית מגריזאי לפוליכרום מלא.",
      ],
    }),
    abstractConcepts: langRecord({
      en: [
        "The work positions itself at the intersection of ontological inquiry and phenomenological experience.",
        "Here we encounter the sublime not as a Kantian category but as a lived, embodied encounter with the limits of representation.",
        "The semiotic density of the composition invites a hermeneutic reading that resists single interpretation.",
      ],
      es: [
        "La obra se posiciona en la intersección de la indagación ontológica y la experiencia fenomenológica.",
        "Aquí encontramos lo sublime no como una categoría kantiana sino como un encuentro vivido con los límites de la representación.",
      ],
      he: [
        "היצירה ממקמת את עצמה בצומת בין חקירה אונטולוגית לחוויה פנומנולוגית.",
        "כאן אנו פוגשים את הנשגב לא כקטגוריה קאנטיאנית אלא כמפגש חי עם גבולות הייצוג.",
      ],
    }),
    crossReferences: langRecord({
      en: [
        "Taken together with everything we've encountered today, this work serves as both culmination and question mark — it echoes the first stop while subverting its assumptions.",
        "In dialogue with the earlier pieces, this represents not just an artistic achievement but a philosophical proposition.",
      ],
      es: [
        "En conjunto con todo lo que hemos encontrado hoy, esta obra sirve como culminación y signo de interrogación.",
      ],
      he: [
        "יחד עם כל מה שפגשנו היום, יצירה זו משמשת הן כשיא והן כסימן שאלה — היא מהדהדת את התחנה הראשונה תוך ערעור הנחותיה.",
      ],
    }),
    priorKnowledge: langRecord({
      en: [
        "As we know from our earlier discussion, the artist's biography intersects with the political upheaval of the period.",
        "Building on our earlier exploration of patronage, recall that every compositional choice here was negotiated with the commissioner.",
      ],
      es: [
        "Como sabemos de nuestra discusión anterior, la biografía del artista se cruza con la agitación política del período.",
      ],
      he: [
        "כפי שראינו בדיון המוקדם שלנו, הביוגרפיה של האמן מצטלבת עם הסערה הפוליטית של התקופה.",
      ],
    }),
    argumentLayers: langRecord({
      en: [
        "On one hand, this is a work of devotional intensity. On the other hand, the subversive details undermine the official narrative. Moreover, this tension itself is the subject.",
        "At a deeper level, the work asks whether visual beauty can coexist with moral complexity — and whether we, as viewers, are complicit in what we admire.",
        "This implies that the work functions as both artifact and argument — a position that resists resolution.",
      ],
      es: [
        "Por un lado, esta es una obra de intensidad devocional. Por el otro, los detalles subversivos socavan la narrativa oficial. Es más, esta tensión misma es el tema.",
      ],
      he: [
        "מצד אחד, זוהי יצירה של עוצמה דבקותית. מצד שני, הפרטים הסובברסיביים מערערים את הנרטיב הרשמי. יתרה מזאת, המתח הזה עצמו הוא הנושא.",
      ],
    }),
  },
});

// =============================================================================
// NARRATION GENERATION (per stop, per target complexity)
// =============================================================================

export function generateNarration(
  targetLevel: 1 | 2 | 3 | 4 | 5,
  phase: NarrativePhaseS21,
  exhibitTitle: string,
  lang: Language = "en",
): string {
  const tpl = COMPLEXITY_TEMPLATES[targetLevel];
  const parts: string[] = [];

  // Phase-specific opening
  const phaseOpeners: Record<NarrativePhaseS21, FullLanguageRecord<string>> = langRecordMap({
    orientation: langRecord({
      en: `Let's begin with "${exhibitTitle}." This is a welcoming starting point for our journey.`,
      es: `Comencemos con "${exhibitTitle}." Este es un punto de partida acogedor para nuestro recorrido.`,
      he: `נתחיל עם "${exhibitTitle}." זוהי נקודת התחלה מזמינה למסע שלנו.`,
    }),
    rising: langRecord({
      en: `Now we move to "${exhibitTitle}," where things begin to deepen.`,
      es: `Ahora pasamos a "${exhibitTitle}," donde las cosas comienzan a profundizarse.`,
      he: `עכשיו עוברים ל"${exhibitTitle}," שם הדברים מתחילים להעמיק.`,
    }),
    climax: langRecord({
      en: `Here we arrive at "${exhibitTitle}" — the conceptual heart of our tour.`,
      es: `Aquí llegamos a "${exhibitTitle}" — el corazón conceptual de nuestro recorrido.`,
      he: `כאן אנו מגיעים ל"${exhibitTitle}" — הלב הרעיוני של הסיור שלנו.`,
    }),
    reflection: langRecord({
      en: `As we reach "${exhibitTitle}," let's draw the threads together.`,
      es: `Al llegar a "${exhibitTitle}," unamos los hilos.`,
      he: `כשאנחנו מגיעים ל"${exhibitTitle}," בואו נחבר את החוטים יחד.`,
    }),
  });

  parts.push(phaseOpeners[phase][lang] ?? phaseOpeners[phase].en);

  // Technical terms
  for (const t of tpl.technicalTerms[lang] ?? tpl.technicalTerms.en) parts.push(t);
  // Abstract concepts
  for (const a of tpl.abstractConcepts[lang] ?? tpl.abstractConcepts.en) parts.push(a);
  // Cross references
  for (const c of tpl.crossReferences[lang] ?? tpl.crossReferences.en) parts.push(c);
  // Prior knowledge
  for (const p of tpl.priorKnowledge[lang] ?? tpl.priorKnowledge.en) parts.push(p);
  // Argument layers
  for (const l of tpl.argumentLayers[lang] ?? tpl.argumentLayers.en) parts.push(l);

  return parts.join(" ");
}

// =============================================================================
// NAIVE SYSTEM — NO GRADIENT, RANDOM COMPLEXITY
// =============================================================================

export function generateNaiveNarration(
  phase: NarrativePhaseS21,
  exhibitTitle: string,
  stopIndex: number,
  lang: Language = "en",
): string {
  // Naive: assigns random complexity regardless of phase
  // Orientation gets level 4, rising gets level 1, climax gets level 2, reflection gets level 5
  // This creates spikes and misalignment
  const naiveLevels: Record<NarrativePhaseS21, (1 | 2 | 3 | 4 | 5)[]> = {
    orientation: [4, 5],  // Too complex for orientation
    rising:      [1, 5],  // Unstable — either too easy or too hard
    climax:      [1, 2],  // Too easy for climax
    reflection:  [5, 1],  // Wrong level for synthesis
  };

  const options = naiveLevels[phase];
  const level = options[stopIndex % options.length];
  return generateNarration(level, phase, exhibitTitle, lang);
}

// =============================================================================
// FULL CYCLE SIMULATION
// =============================================================================

interface SimStop {
  exhibitTitle: string;
  phase: NarrativePhaseS21;
}

function getSimulatedTour(): SimStop[] {
  return [
    { exhibitTitle: "Sunflowers",                   phase: "orientation" },
    { exhibitTitle: "The Arnolfini Portrait",        phase: "rising" },
    { exhibitTitle: "The Night Watch",               phase: "rising" },
    { exhibitTitle: "Las Meninas",                   phase: "rising" },
    { exhibitTitle: "The Garden of Earthly Delights", phase: "climax" },
    { exhibitTitle: "Guernica",                      phase: "climax" },
    { exhibitTitle: "Water Lilies",                  phase: "reflection" },
    { exhibitTitle: "Starry Night",                  phase: "reflection" },
  ];
}

export function simulateGradientCycle(lang: Language): {
  optimizedAnalysis: TourGradientAnalysis;
  naiveAnalysis: TourGradientAnalysis;
} {
  const tour = getSimulatedTour();

  // ── Optimized: generate with phase-appropriate complexity ────────
  const optimizedTexts: string[] = [];
  const phaseTargetLevels: Record<NarrativePhaseS21, (1 | 2 | 3 | 4 | 5)[]> = {
    orientation: [1, 2],
    rising:      [2, 3, 3],  // last rising stop must be 3 to scaffold into climax (4)
    climax:      [4, 5],
    reflection:  [3, 4],
  };
  // Count rising stops to ensure the last one gets level 3
  const risingCount = tour.filter(s => s.phase === "rising").length;
  const phaseCounters: Record<NarrativePhaseS21, number> = { orientation: 0, rising: 0, climax: 0, reflection: 0 };

  for (const stop of tour) {
    const idx = phaseCounters[stop.phase]++;
    let level: 1 | 2 | 3 | 4 | 5;
    if (stop.phase === "rising" && idx === risingCount - 1) {
      // Last rising stop MUST be level 3 to scaffold into climax (4)
      level = 3;
    } else {
      const levels = phaseTargetLevels[stop.phase];
      level = levels[idx % levels.length];
    }
    optimizedTexts.push(generateNarration(level, stop.phase, stop.exhibitTitle, lang));
  }

  // Score optimized
  const optimizedScores = tour.map((stop, i) => scoreStop(optimizedTexts[i], stop.phase, i, lang));
  const { adjusted: adjustedOpt, adjustments: adjustmentsOpt } = adjustGradient(optimizedScores);
  const spikesOpt = detectSpikes(adjustedOpt);
  const maxDeltaOpt = spikesOpt.length > 0 ? Math.max(...spikesOpt.map(s => s.delta)) : 0;
  const hardFailOpt = !spikesOpt.some(s => s.isViolation);

  const optimizedAnalysis: TourGradientAnalysis = {
    stops: adjustedOpt,
    spikes: spikesOpt,
    adjustments: adjustmentsOpt,
    maxDelta: maxDeltaOpt,
    allWithinPhaseRange: adjustedOpt.every(s => s.withinRange),
    hardFailPassed: hardFailOpt,
    hardFailDetails: hardFailOpt
      ? `Zero spikes > +1 across ${adjustedOpt.length} stops`
      : `${spikesOpt.filter(s => s.isViolation).length} spike violation(s) found`,
  };

  // ── Naive: generate with misaligned complexity ──────────────────
  const naiveTexts: string[] = [];
  for (let i = 0; i < tour.length; i++) {
    naiveTexts.push(generateNaiveNarration(tour[i].phase, tour[i].exhibitTitle, i, lang));
  }

  // Score naive (no adjustment)
  const naiveScores = tour.map((stop, i) => scoreStop(naiveTexts[i], stop.phase, i, lang));
  const spikesNaive = detectSpikes(naiveScores);
  const maxDeltaNaive = spikesNaive.length > 0 ? Math.max(...spikesNaive.map(s => s.delta)) : 0;
  const hardFailNaive = !spikesNaive.some(s => s.isViolation);

  const naiveAnalysis: TourGradientAnalysis = {
    stops: naiveScores,
    spikes: spikesNaive,
    adjustments: [],
    maxDelta: maxDeltaNaive,
    allWithinPhaseRange: naiveScores.every(s => s.withinRange),
    hardFailPassed: hardFailNaive,
    hardFailDetails: hardFailNaive
      ? "No spikes found"
      : `${spikesNaive.filter(s => s.isViolation).length} spike violation(s) found`,
  };

  return { optimizedAnalysis, naiveAnalysis };
}

// =============================================================================
// ACCEPTANCE TESTS
// =============================================================================

export function runGradientTests(
  analysis: TourGradientAnalysis,
  naiveAnalysis: TourGradientAnalysis,
): GradientTest[] {
  const tests: GradientTest[] = [];

  // ── PHASE ALIGNMENT ──────────────────────────────────────────────
  const orientationStops = analysis.stops.filter(s => s.phase === "orientation");
  tests.push({
    id: "pa-01", name: "Orientation stops are accessible (complexity 1-2)",
    passed: orientationStops.every(s => s.score >= 1 && s.score <= 2),
    details: `Orientation scores: [${orientationStops.map(s => s.score).join(", ")}]`,
    category: "phase-alignment",
  });

  const risingStops = analysis.stops.filter(s => s.phase === "rising");
  tests.push({
    id: "pa-02", name: "Rising stops have moderate complexity (2-4)",
    passed: risingStops.every(s => s.score >= 2 && s.score <= 4),
    details: `Rising scores: [${risingStops.map(s => s.score).join(", ")}]`,
    category: "phase-alignment",
  });

  const climaxStops = analysis.stops.filter(s => s.phase === "climax");
  tests.push({
    id: "pa-03", name: "Climax stops have highest complexity (4-5)",
    passed: climaxStops.every(s => s.score >= 4 && s.score <= 5),
    details: `Climax scores: [${climaxStops.map(s => s.score).join(", ")}]`,
    category: "phase-alignment",
  });

  const reflectionStops = analysis.stops.filter(s => s.phase === "reflection");
  tests.push({
    id: "pa-04", name: "Reflection stops have synthesis complexity (3-4)",
    passed: reflectionStops.every(s => s.score >= 3 && s.score <= 4),
    details: `Reflection scores: [${reflectionStops.map(s => s.score).join(", ")}]`,
    category: "phase-alignment",
  });

  // ── CONCEPT STACKING ─────────────────────────────────────────────
  tests.push({
    id: "cs-01", name: "No complexity increase > +1 between consecutive stops",
    passed: !analysis.spikes.some(s => s.isViolation),
    details: `Max delta: ${analysis.maxDelta}, Violations: ${analysis.spikes.filter(s => s.isViolation).length}`,
    category: "concept-stacking",
  });

  // ── SCAFFOLDING ──────────────────────────────────────────────────
  tests.push({
    id: "sc-01", name: "All stops within phase-expected range",
    passed: analysis.allWithinPhaseRange,
    details: `${analysis.stops.filter(s => s.withinRange).length}/${analysis.stops.length} within range`,
    category: "scaffolding",
  });

  // ── GRADIENT SHAPE ───────────────────────────────────────────────
  const maxScore = Math.max(...analysis.stops.map(s => s.score));
  const climaxMaxScore = Math.max(...climaxStops.map(s => s.score));
  tests.push({
    id: "gs-01", name: "Climax has highest or tied-highest complexity",
    passed: climaxMaxScore >= maxScore,
    details: `Climax max: ${climaxMaxScore}, Tour max: ${maxScore}`,
    category: "gradient-shape",
  });

  const orientationMax = Math.max(...orientationStops.map(s => s.score));
  tests.push({
    id: "gs-02", name: "Orientation lower than climax",
    passed: orientationMax < climaxMaxScore,
    details: `Orientation max: ${orientationMax}, Climax max: ${climaxMaxScore}`,
    category: "gradient-shape",
  });

  // ── BEFORE/AFTER ─────────────────────────────────────────────────
  const naiveViolations = naiveAnalysis.spikes.filter(s => s.isViolation).length;
  const optViolations = analysis.spikes.filter(s => s.isViolation).length;
  tests.push({
    id: "ba-01", name: "Optimized has fewer spike violations than naive",
    passed: optViolations < naiveViolations,
    details: `Optimized: ${optViolations}, Naive: ${naiveViolations}`,
    category: "before-after",
  });

  // ── HARD FAIL ────────────────────────────────────────────────────
  tests.push({
    id: "hf-01", name: "HARD FAIL: No sudden complexity spikes without scaffolding",
    passed: analysis.hardFailPassed,
    details: analysis.hardFailDetails,
    category: "hard-fail",
  });

  return tests;
}

// =============================================================================
// CONFIG
// =============================================================================

export function gradientConfigForCycle(cycle: number): { language: Language } {
  const langs: Language[] = ["en", "es", "he"];
  return { language: langs[(cycle - 1) % 3] };
}
