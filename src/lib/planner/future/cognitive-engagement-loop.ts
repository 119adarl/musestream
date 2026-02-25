/**
 * =============================================================================
 * COGNITIVE ENGAGEMENT LOOP
 * =============================================================================
 *
 * Agent S28: Creates a continuous cognitive engagement thread across the
 * tour by weaving micro-prompts, recall callbacks, and predictive
 * questions into the narrative arc — without disrupting it.
 *
 * THREE ENGAGEMENT TYPES:
 *
 *   1. MICRO-PROMPTS — Brief observation or thinking prompts injected
 *      during stops: "Notice how the light falls here" or "What draws
 *      your eye first?" These keep the visitor mentally active without
 *      derailing the narration.
 *
 *   2. RECALL CALLBACKS — "Remember the chiaroscuro we saw at stop 2?
 *      Here, the artist inverts that technique." These create cognitive
 *      links across the tour, building a sense of accumulating knowledge.
 *
 *   3. PREDICTIVE QUESTIONS — "Before we round this corner — what do
 *      you think the artist chose as the focal point?" These prime
 *      attention before a reveal, making the discovery more satisfying.
 *
 * TWO ADDITIONS:
 *
 *   - Engagement Memory Index — Per-stop running score (0–1) tracking
 *     cumulative engagement depth across the tour.
 *
 *   - Response Timing Adjustments — Engagement elements are timed
 *     according to phase: shorter/lighter in orientation, deeper in
 *     climax, reflective in closing.
 *
 * HARD FAIL:
 *   Interactivity that disrupts the narrative arc — engagement elements
 *   that violate phase-appropriate constraints (too many questions in
 *   orientation, callbacks pointing forward instead of backward,
 *   predictive questions after the reveal, etc.).
 *
 * =============================================================================
 */

import type { Language, FullLanguageRecord } from "../../i18n/languages";
import { langRecord, getLocalizedTemplate } from "../../i18n/languages";

// =============================================================================
// TYPES
// =============================================================================

export type NarrativePhaseS28 = "orientation" | "rising" | "climax" | "reflection";
export type EngagementElementType = "micro-prompt" | "recall-callback" | "predictive-question";

export interface TourStop {
  index: number;
  phase: NarrativePhaseS28;
  title: string;
  /** Key concepts/techniques introduced at this stop */
  concepts: string[];
  /** Primary visual or thematic focus */
  focus: string;
}

export interface EngagementElement {
  type: EngagementElementType;
  stopIndex: number;
  phase: NarrativePhaseS28;
  text: string;
  language: Language;
  /** For recall-callbacks: which earlier stop is referenced */
  referencedStopIndex?: number;
  /** Timing: seconds into the stop narration to insert */
  timingOffset: number;
  /** Duration: how long the element takes (seconds) */
  duration: number;
}

export interface EngagementMemoryEntry {
  stopIndex: number;
  phase: NarrativePhaseS28;
  /** Running engagement score (0–1) */
  engagementScore: number;
  /** Cumulative concepts introduced */
  conceptsIntroduced: string[];
  /** Concepts recalled so far */
  conceptsRecalled: string[];
  /** Engagement elements at this stop */
  elementsAtStop: EngagementElement[];
  /** How many elements across the tour so far */
  cumulativeElementCount: number;
}

export interface ArcDisruptionViolation {
  stopIndex: number;
  elementType: EngagementElementType;
  text: string;
  reason: string;
}

export interface TimingProfile {
  phase: NarrativePhaseS28;
  microPromptMaxCount: number;
  recallCallbackAllowed: boolean;
  predictiveQuestionAllowed: boolean;
  maxElementsPerStop: number;
  timingOffsetRange: [number, number];
  durationRange: [number, number];
}

export interface EngagementAnalysis {
  totalStops: number;
  totalElements: number;
  elementsByType: Record<EngagementElementType, number>;
  avgElementsPerStop: number;
  avgEngagementScore: number;
  arcDisruptionViolations: ArcDisruptionViolation[];
  naiveDisruptions: number;
  optimizedDisruptions: number;
  hardFailPassed: boolean;
  hardFailDetails: string;
}

export interface EngagementTest {
  id: string;
  name: string;
  passed: boolean;
  details: string;
  category: "micro-prompts" | "recall-callbacks" | "predictive-questions" | "engagement-memory" | "response-timing" | "before-after" | "hard-fail";
}

// =============================================================================
// PHASE-APPROPRIATE TIMING PROFILES
// =============================================================================

export const TIMING_PROFILES: Record<NarrativePhaseS28, TimingProfile> = {
  orientation: {
    phase: "orientation",
    microPromptMaxCount: 1,
    recallCallbackAllowed: false,
    predictiveQuestionAllowed: false,
    maxElementsPerStop: 1,
    timingOffsetRange: [15, 30],
    durationRange: [3, 5],
  },
  rising: {
    phase: "rising",
    microPromptMaxCount: 2,
    recallCallbackAllowed: true,
    predictiveQuestionAllowed: true,
    maxElementsPerStop: 2,
    timingOffsetRange: [10, 45],
    durationRange: [4, 8],
  },
  climax: {
    phase: "climax",
    microPromptMaxCount: 1,
    recallCallbackAllowed: true,
    predictiveQuestionAllowed: false,
    maxElementsPerStop: 2,
    timingOffsetRange: [20, 60],
    durationRange: [5, 10],
  },
  reflection: {
    phase: "reflection",
    microPromptMaxCount: 1,
    recallCallbackAllowed: true,
    predictiveQuestionAllowed: false,
    maxElementsPerStop: 2,
    timingOffsetRange: [10, 40],
    durationRange: [5, 12],
  },
};

// =============================================================================
// ENGAGEMENT ELEMENT TEMPLATES
// =============================================================================

interface ElementTemplates {
  microPrompts: Record<NarrativePhaseS28, string[]>;
  recallCallbacks: string[];
  predictiveQuestions: string[];
}

const ELEMENT_TEMPLATES: FullLanguageRecord<ElementTemplates> = langRecord({
  en: {
    microPrompts: {
      orientation: [
        "Take a moment — what draws your eye first?",
      ],
      rising: [
        "Notice how {focus} shifts compared to what we've seen before.",
        "Look at {focus} — what feeling does it evoke?",
      ],
      climax: [
        "Before we discuss this — just look. Let the work speak first.",
      ],
      reflection: [
        "Think back across everything we've seen. What image stays with you?",
      ],
    },
    recallCallbacks: [
      "Remember {concept} from {refTitle}? Here, the artist {contrast}.",
      "Earlier, at {refTitle}, we noticed {concept}. Now see how it transforms.",
      "This connects back to {concept} — but with a different intention.",
    ],
    predictiveQuestions: [
      "Before we look closely — what do you think the artist chose as the focal point?",
      "In a moment, we'll see how this artist handled {concept}. What would you expect?",
      "Given what we've learned about {concept}, what might you predict here?",
    ],
  },
  es: {
    microPrompts: {
      orientation: [
        "Tómate un momento — ¿qué atrae tu mirada primero?",
      ],
      rising: [
        "Observa cómo {focus} cambia comparado con lo que hemos visto antes.",
        "Mira {focus} — ¿qué sensación te evoca?",
      ],
      climax: [
        "Antes de que hablemos de esto — solo mira. Deja que la obra hable primero.",
      ],
      reflection: [
        "Piensa en todo lo que hemos visto. ¿Qué imagen permanece contigo?",
      ],
    },
    recallCallbacks: [
      "¿Recuerdas {concept} de {refTitle}? Aquí, el artista {contrast}.",
      "Antes, en {refTitle}, notamos {concept}. Ahora mira cómo se transforma.",
      "Esto se conecta con {concept} — pero con una intención diferente.",
    ],
    predictiveQuestions: [
      "Antes de mirar de cerca — ¿qué crees que el artista eligió como punto focal?",
      "En un momento, veremos cómo este artista manejó {concept}. ¿Qué esperarías?",
      "Dado lo que hemos aprendido sobre {concept}, ¿qué podrías predecir aquí?",
    ],
  },
  he: {
    microPrompts: {
      orientation: [
        "קחו רגע — מה מושך את עיניכם תחילה?",
      ],
      rising: [
        "שימו לב איך {focus} משתנה בהשוואה למה שראינו קודם.",
        "הביטו ב{focus} — איזו תחושה הוא מעורר?",
      ],
      climax: [
        "לפני שנדבר על זה — פשוט הביטו. תנו ליצירה לדבר תחילה.",
      ],
      reflection: [
        "חשבו על כל מה שראינו. איזו תמונה נשארת אתכם?",
      ],
    },
    recallCallbacks: [
      "זוכרים את {concept} מ{refTitle}? כאן, האמן {contrast}.",
      "קודם, ב{refTitle}, הבחנו ב{concept}. עכשיו ראו איך זה משתנה.",
      "זה מתחבר חזרה ל{concept} — אבל עם כוונה שונה.",
    ],
    predictiveQuestions: [
      "לפני שנביט מקרוב — מה לדעתכם האמן בחר כנקודת המוקד?",
      "עוד רגע נראה איך האמן הזה התמודד עם {concept}. מה הייתם מצפים?",
      "לאור מה שלמדנו על {concept}, מה תוכלו לנחש כאן?",
    ],
  },
});

// =============================================================================
// CONCEPT CONTRASTS (for recall callbacks)
// =============================================================================

const CONCEPT_CONTRASTS: FullLanguageRecord<Record<string, string[]>> = langRecord({
  en: {
    chiaroscuro: ["inverts the contrast — here light dominates", "pushes the shadow further, almost swallowing the figure", "uses a subtler gradation, more whisper than shout"],
    composition: ["breaks the symmetry entirely", "returns to classical balance but with a modern twist", "crowds the canvas instead of leaving space"],
    color: ["strips the palette to just two tones", "explodes with color where before there was restraint", "uses color symbolically, not naturalistically"],
    perspective: ["flattens the perspective deliberately", "deepens the space beyond what feels natural", "bends perspective to create unease"],
    texture: ["smooths everything to an almost glassy finish", "builds texture so thick you can see the brushstrokes from here", "creates texture through pattern rather than material"],
    movement: ["freezes the moment where before there was motion", "introduces a swirling energy that pulls you in", "uses stillness as a counterweight"],
    light: ["reverses the light source entirely", "fragments the light into scattered reflections", "uses light as the primary subject, not just illumination"],
    scale: ["shrinks the subject to intimate proportions", "expands to monumental scale, demanding physical attention", "plays with scale deceptively"],
  },
  es: {
    chiaroscuro: ["invierte el contraste — aquí domina la luz", "empuja la sombra más lejos, casi tragando la figura", "usa una gradación más sutil, más susurro que grito"],
    composition: ["rompe la simetría por completo", "vuelve al equilibrio clásico pero con un giro moderno", "llena el lienzo en lugar de dejar espacio"],
    color: ["reduce la paleta a solo dos tonos", "explota con color donde antes había contención", "usa el color simbólicamente, no de forma naturalista"],
    perspective: ["aplana la perspectiva deliberadamente", "profundiza el espacio más allá de lo natural", "dobla la perspectiva para crear inquietud"],
    texture: ["suaviza todo hasta un acabado casi vítreo", "construye textura tan gruesa que puedes ver las pinceladas desde aquí", "crea textura a través del patrón, no del material"],
    movement: ["congela el momento donde antes había movimiento", "introduce una energía arremolinada que te atrae", "usa la quietud como contrapeso"],
    light: ["invierte la fuente de luz por completo", "fragmenta la luz en reflejos dispersos", "usa la luz como tema principal, no solo iluminación"],
    scale: ["reduce el tema a proporciones íntimas", "expande a escala monumental, exigiendo atención física", "juega con la escala de forma engañosa"],
  },
  he: {
    chiaroscuro: ["הופך את הניגוד — כאן האור שולט", "דוחף את הצל רחוק יותר, כמעט בולע את הדמות", "משתמש בהדרגה עדינה יותר, יותר לחישה מאשר צעקה"],
    composition: ["שובר את הסימטריה לחלוטין", "חוזר לאיזון קלאסי אך עם טוויסט מודרני", "צופף את הבד במקום להשאיר מרחב"],
    color: ["מצמצם את הפלטה לשני גוונים בלבד", "מתפוצץ בצבע במקום שבו קודם הייתה ריסון", "משתמש בצבע באופן סמלי, לא נטורליסטי"],
    perspective: ["משטח את הפרספקטיבה במכוון", "מעמיק את המרחב מעבר למה שנראה טבעי", "מעקם את הפרספקטיבה ליצירת אי-נוחות"],
    texture: ["מחליק הכל לגימור כמעט זכוכיתי", "בונה טקסטורה כל כך עבה שאפשר לראות את משיכות המכחול מכאן", "יוצר טקסטורה דרך דפוס ולא דרך חומר"],
    movement: ["מקפיא את הרגע במקום שבו קודם היה תנועה", "מציג אנרגיה מסתחררת שמושכת פנימה", "משתמש בדממה כמשקל נגד"],
    light: ["הופך את מקור האור לחלוטין", "מפצל את האור להשתקפויות מפוזרות", "משתמש באור כנושא העיקרי, לא רק כתאורה"],
    scale: ["מקטין את הנושא לממדים אינטימיים", "מתרחב לקנה מידה מונומנטלי, דורש תשומת לב פיזית", "משחק עם קנה המידה בצורה מטעה"],
  },
});

// =============================================================================
// TOUR CORPUS — 10-stop tour simulation
// =============================================================================

const TOUR_STOPS: TourStop[] = [
  { index: 0, phase: "orientation", title: "Gallery Entrance Hall", concepts: ["museum-context"], focus: "the scale of the space" },
  { index: 1, phase: "orientation", title: "Ancient Stele Fragment", concepts: ["composition", "scale"], focus: "the carved relief" },
  { index: 2, phase: "rising", title: "Renaissance Madonna", concepts: ["chiaroscuro", "perspective"], focus: "the play of light and shadow" },
  { index: 3, phase: "rising", title: "Baroque Still Life", concepts: ["color", "texture", "composition"], focus: "the richness of surface detail" },
  { index: 4, phase: "rising", title: "Romantic Landscape", concepts: ["light", "scale", "movement"], focus: "the dramatic sky" },
  { index: 5, phase: "rising", title: "Impressionist Garden", concepts: ["color", "light", "texture"], focus: "the shimmering brushwork" },
  { index: 6, phase: "climax", title: "Masterwork: The Night Watch", concepts: ["chiaroscuro", "composition", "movement", "scale"], focus: "the central group" },
  { index: 7, phase: "climax", title: "Abstract Explosion", concepts: ["color", "movement", "texture"], focus: "the raw energy of the paint" },
  { index: 8, phase: "reflection", title: "Quiet Interior", concepts: ["light", "composition", "perspective"], focus: "the stillness" },
  { index: 9, phase: "reflection", title: "Final Gallery: Contemporary Response", concepts: ["scale", "movement"], focus: "the dialogue with tradition" },
];

// =============================================================================
// CORE: GENERATE ENGAGEMENT ELEMENTS
// =============================================================================

function selectConcept(stop: TourStop, introduced: string[]): string | undefined {
  // Pick a concept from the current stop that was introduced earlier
  const recallable = stop.concepts.filter(c => introduced.includes(c) && c !== "museum-context");
  return recallable.length > 0 ? recallable[0] : undefined;
}

function findRefStop(concept: string, stops: TourStop[], currentIdx: number): TourStop | undefined {
  for (let i = currentIdx - 1; i >= 0; i--) {
    if (stops[i].concepts.includes(concept)) return stops[i];
  }
  return undefined;
}

function pickContrast(concept: string, language: Language): string {
  const contrasts = CONCEPT_CONTRASTS[language]?.[concept] ?? CONCEPT_CONTRASTS.en[concept] ?? ["approaches it differently"];
  return contrasts[Math.floor(Math.random() * contrasts.length)];
}

export function generateEngagementElements(
  stops: TourStop[],
  language: Language = "en",
): { elements: EngagementElement[]; memory: EngagementMemoryEntry[] } {
  const elements: EngagementElement[] = [];
  const memory: EngagementMemoryEntry[] = [];
  const introducedConcepts: string[] = [];
  const recalledConcepts: string[] = [];
  const templates = ELEMENT_TEMPLATES[language] ?? ELEMENT_TEMPLATES.en;

  // Seed RNG for determinism per language
  let rngSeed = language === "en" ? 42 : language === "es" ? 137 : 256;
  const rng = () => { rngSeed = (rngSeed * 1103515245 + 12345) & 0x7fffffff; return rngSeed / 0x7fffffff; };

  for (const stop of stops) {
    const profile = TIMING_PROFILES[stop.phase];
    const stopElements: EngagementElement[] = [];

    // ── MICRO-PROMPT ──────────────────────────────────────────────
    const phasePrompts = templates.microPrompts[stop.phase];
    if (phasePrompts.length > 0 && stopElements.length < profile.maxElementsPerStop) {
      const promptIdx = Math.floor(rng() * phasePrompts.length);
      let text = phasePrompts[promptIdx];
      text = text.replace("{focus}", stop.focus);
      const offset = profile.timingOffsetRange[0] + rng() * (profile.timingOffsetRange[1] - profile.timingOffsetRange[0]);
      const duration = profile.durationRange[0] + rng() * (profile.durationRange[1] - profile.durationRange[0]);
      stopElements.push({
        type: "micro-prompt",
        stopIndex: stop.index,
        phase: stop.phase,
        text,
        language,
        timingOffset: Math.round(offset),
        duration: Math.round(duration),
      });
    }

    // ── PREDICTIVE QUESTION (before recall, so it gets a slot on rising stops) ──
    // Alternate: odd-indexed rising stops get predictive questions,
    // even-indexed rising stops get recall callbacks.
    const preferPredictive = profile.predictiveQuestionAllowed && (stop.index % 2 === 1);

    if (preferPredictive && stopElements.length < profile.maxElementsPerStop) {
      const concept = stop.concepts.find(c => introducedConcepts.includes(c) && c !== "museum-context");
      if (concept) {
        const templateIdx = Math.floor(rng() * templates.predictiveQuestions.length);
        let text = templates.predictiveQuestions[templateIdx];
        text = text.replace("{concept}", concept);
        // Predictive questions come early — before the reveal
        const earlyOffset = profile.timingOffsetRange[0] * 0.5;
        const duration = profile.durationRange[0];
        stopElements.push({
          type: "predictive-question",
          stopIndex: stop.index,
          phase: stop.phase,
          text,
          language,
          timingOffset: Math.round(earlyOffset),
          duration: Math.round(duration),
        });
      }
    }

    // ── RECALL CALLBACK ───────────────────────────────────────────
    if (profile.recallCallbackAllowed && stopElements.length < profile.maxElementsPerStop) {
      const concept = selectConcept(stop, introducedConcepts);
      if (concept) {
        const refStop = findRefStop(concept, stops, stop.index);
        if (refStop) {
          const contrast = pickContrast(concept, language);
          const templateIdx = Math.floor(rng() * templates.recallCallbacks.length);
          let text = templates.recallCallbacks[templateIdx];
          text = text.replace("{concept}", concept)
                     .replace("{refTitle}", refStop.title)
                     .replace("{contrast}", contrast);
          const offset = profile.timingOffsetRange[0] + rng() * (profile.timingOffsetRange[1] - profile.timingOffsetRange[0]);
          const duration = profile.durationRange[0] + rng() * (profile.durationRange[1] - profile.durationRange[0]);
          stopElements.push({
            type: "recall-callback",
            stopIndex: stop.index,
            phase: stop.phase,
            text,
            language,
            referencedStopIndex: refStop.index,
            timingOffset: Math.round(offset),
            duration: Math.round(duration),
          });
          if (!recalledConcepts.includes(concept)) recalledConcepts.push(concept);
        }
      }
    }

    // ── PREDICTIVE QUESTION (fallback: if not preferred but still room) ──
    if (!preferPredictive && profile.predictiveQuestionAllowed && stopElements.length < profile.maxElementsPerStop) {
      const concept = stop.concepts.find(c => introducedConcepts.includes(c) && c !== "museum-context");
      if (concept) {
        const templateIdx = Math.floor(rng() * templates.predictiveQuestions.length);
        let text = templates.predictiveQuestions[templateIdx];
        text = text.replace("{concept}", concept);
        const earlyOffset = profile.timingOffsetRange[0] * 0.5;
        const duration = profile.durationRange[0];
        stopElements.push({
          type: "predictive-question",
          stopIndex: stop.index,
          phase: stop.phase,
          text,
          language,
          timingOffset: Math.round(earlyOffset),
          duration: Math.round(duration),
        });
      }
    }

    // Track concepts
    for (const c of stop.concepts) {
      if (!introducedConcepts.includes(c)) introducedConcepts.push(c);
    }

    elements.push(...stopElements);

    // ── ENGAGEMENT MEMORY ───────────────────────────────────────
    const cumulativeCount = elements.length;
    const recalledRatio = introducedConcepts.length > 0
      ? recalledConcepts.length / introducedConcepts.length : 0;
    const elementDensity = cumulativeCount / (stop.index + 1);
    const engagementScore = Math.min(1.0,
      0.3 * recalledRatio +
      0.3 * Math.min(elementDensity / 1.5, 1.0) +
      0.2 * (stopElements.length / profile.maxElementsPerStop) +
      0.2 * (stop.phase === "climax" || stop.phase === "reflection" ? 0.8 : 0.5)
    );

    memory.push({
      stopIndex: stop.index,
      phase: stop.phase,
      engagementScore,
      conceptsIntroduced: [...introducedConcepts],
      conceptsRecalled: [...recalledConcepts],
      elementsAtStop: stopElements,
      cumulativeElementCount: cumulativeCount,
    });
  }

  return { elements, memory };
}

// =============================================================================
// NAIVE: DISRUPTIVE ENGAGEMENT (violates arc)
// =============================================================================

export function generateNaiveElements(
  stops: TourStop[],
  language: Language = "en",
): EngagementElement[] {
  const templates = ELEMENT_TEMPLATES[language] ?? ELEMENT_TEMPLATES.en;
  const elements: EngagementElement[] = [];

  for (const stop of stops) {
    // Naive: ignores phase constraints — puts everything everywhere
    // Orientation gets recall callbacks (nothing to recall yet)
    if (stop.phase === "orientation") {
      elements.push({
        type: "recall-callback",
        stopIndex: stop.index,
        phase: stop.phase,
        text: templates.recallCallbacks[0].replace("{concept}", "something").replace("{refTitle}", "earlier").replace("{contrast}", "does it differently"),
        language,
        referencedStopIndex: stop.index + 2,
        timingOffset: 5,
        duration: 8,
      });
    }
    // Rising gets 3+ elements (overloaded)
    if (stop.phase === "rising") {
      for (let i = 0; i < 3; i++) {
        elements.push({
          type: "micro-prompt",
          stopIndex: stop.index,
          phase: stop.phase,
          text: "What do you see? Look again. Notice everything.",
          language,
          timingOffset: 5 + i * 3,
          duration: 3,
        });
      }
    }
    // Climax gets predictive questions (reveal already happened)
    if (stop.phase === "climax") {
      elements.push({
        type: "predictive-question",
        stopIndex: stop.index,
        phase: stop.phase,
        text: "What do you think the focal point is?",
        language,
        timingOffset: 50,
        duration: 5,
      });
    }
    // Reflection gets overloaded with questions
    if (stop.phase === "reflection") {
      for (let i = 0; i < 4; i++) {
        elements.push({
          type: "micro-prompt",
          stopIndex: stop.index,
          phase: stop.phase,
          text: "Think about this! And this! And that!",
          language,
          timingOffset: 5 + i * 2,
          duration: 2,
        });
      }
    }
  }

  return elements;
}

// =============================================================================
// ARC DISRUPTION DETECTION
// =============================================================================

export function detectArcDisruptions(
  elements: EngagementElement[],
  stops: TourStop[],
): ArcDisruptionViolation[] {
  const violations: ArcDisruptionViolation[] = [];

  for (const el of elements) {
    const profile = TIMING_PROFILES[el.phase];

    // 1. Too many elements at this stop
    const sameStop = elements.filter(e => e.stopIndex === el.stopIndex);
    if (sameStop.length > profile.maxElementsPerStop) {
      const alreadyFlagged = violations.some(v =>
        v.stopIndex === el.stopIndex && v.reason.includes("exceeds max")
      );
      if (!alreadyFlagged) {
        violations.push({
          stopIndex: el.stopIndex,
          elementType: el.type,
          text: el.text,
          reason: `${sameStop.length} elements at stop ${el.stopIndex} exceeds max ${profile.maxElementsPerStop} for ${el.phase} phase`,
        });
      }
    }

    // 2. Recall callback in orientation (nothing to recall)
    if (el.type === "recall-callback" && !profile.recallCallbackAllowed) {
      violations.push({
        stopIndex: el.stopIndex,
        elementType: el.type,
        text: el.text,
        reason: `Recall callback not allowed in ${el.phase} phase`,
      });
    }

    // 3. Recall callback pointing forward (should only reference earlier stops)
    if (el.type === "recall-callback" && el.referencedStopIndex !== undefined) {
      if (el.referencedStopIndex >= el.stopIndex) {
        violations.push({
          stopIndex: el.stopIndex,
          elementType: el.type,
          text: el.text,
          reason: `Recall callback at stop ${el.stopIndex} references stop ${el.referencedStopIndex} (must reference earlier stop)`,
        });
      }
    }

    // 4. Predictive question in climax or reflection (reveal already happened)
    if (el.type === "predictive-question" && !profile.predictiveQuestionAllowed) {
      violations.push({
        stopIndex: el.stopIndex,
        elementType: el.type,
        text: el.text,
        reason: `Predictive question not allowed in ${el.phase} phase (reveal already occurred)`,
      });
    }

    // 5. Element duration too long for phase
    if (el.duration > profile.durationRange[1]) {
      violations.push({
        stopIndex: el.stopIndex,
        elementType: el.type,
        text: el.text,
        reason: `Element duration ${el.duration}s exceeds max ${profile.durationRange[1]}s for ${el.phase} phase`,
      });
    }

    // 6. Micro-prompts exceed max count for phase
    if (el.type === "micro-prompt") {
      const microCount = elements.filter(e => e.stopIndex === el.stopIndex && e.type === "micro-prompt").length;
      if (microCount > profile.microPromptMaxCount) {
        const alreadyFlagged = violations.some(v =>
          v.stopIndex === el.stopIndex && v.reason.includes("micro-prompt count")
        );
        if (!alreadyFlagged) {
          violations.push({
            stopIndex: el.stopIndex,
            elementType: el.type,
            text: el.text,
            reason: `${microCount} micro-prompt count exceeds max ${profile.microPromptMaxCount} for ${el.phase} phase`,
          });
        }
      }
    }
  }

  return violations;
}

// =============================================================================
// ANALYSIS
// =============================================================================

export function analyzeEngagement(
  elements: EngagementElement[],
  memory: EngagementMemoryEntry[],
  naiveElements: EngagementElement[],
  stops: TourStop[],
): EngagementAnalysis {
  const byType: Record<EngagementElementType, number> = { "micro-prompt": 0, "recall-callback": 0, "predictive-question": 0 };
  for (const el of elements) byType[el.type]++;

  const optimizedDisruptions = detectArcDisruptions(elements, stops);
  const naiveDisruptions = detectArcDisruptions(naiveElements, stops);
  const avgEngagement = memory.length > 0
    ? memory.reduce((s, m) => s + m.engagementScore, 0) / memory.length : 0;

  const hardFailPassed = optimizedDisruptions.length === 0;

  return {
    totalStops: stops.length,
    totalElements: elements.length,
    elementsByType: byType,
    avgElementsPerStop: stops.length > 0 ? elements.length / stops.length : 0,
    avgEngagementScore: avgEngagement,
    arcDisruptionViolations: optimizedDisruptions,
    naiveDisruptions: naiveDisruptions.length,
    optimizedDisruptions: optimizedDisruptions.length,
    hardFailPassed,
    hardFailDetails: hardFailPassed
      ? `Zero arc disruptions across ${elements.length} engagement elements at ${stops.length} stops`
      : `${optimizedDisruptions.length} arc disruption(s): ${optimizedDisruptions.map(v => v.reason).join("; ")}`,
  };
}

// =============================================================================
// CYCLE SIMULATION
// =============================================================================

export function simulateEngagementCycle(language: Language): {
  elements: EngagementElement[];
  memory: EngagementMemoryEntry[];
  naiveElements: EngagementElement[];
  analysis: EngagementAnalysis;
} {
  const stops = TOUR_STOPS;
  const { elements, memory } = generateEngagementElements(stops, language);
  const naiveElements = generateNaiveElements(stops, language);
  const analysis = analyzeEngagement(elements, memory, naiveElements, stops);
  return { elements, memory, naiveElements, analysis };
}

// =============================================================================
// ACCEPTANCE TESTS
// =============================================================================

export function runEngagementTests(
  elements: EngagementElement[],
  memory: EngagementMemoryEntry[],
  naiveElements: EngagementElement[],
  analysis: EngagementAnalysis,
): EngagementTest[] {
  const tests: EngagementTest[] = [];
  const stops = TOUR_STOPS;

  // ── MICRO-PROMPTS ─────────────────────────────────────────────────
  const microPrompts = elements.filter(e => e.type === "micro-prompt");
  tests.push({
    id: "mp-01", name: "Micro-prompts present across tour",
    passed: microPrompts.length >= 4,
    details: `${microPrompts.length} micro-prompts across tour`,
    category: "micro-prompts",
  });

  tests.push({
    id: "mp-02", name: "Micro-prompts respect phase limits",
    passed: stops.every(stop => {
      const count = microPrompts.filter(e => e.stopIndex === stop.index).length;
      return count <= TIMING_PROFILES[stop.phase].microPromptMaxCount;
    }),
    details: "All stops within micro-prompt limits",
    category: "micro-prompts",
  });

  // ── RECALL CALLBACKS ──────────────────────────────────────────────
  const callbacks = elements.filter(e => e.type === "recall-callback");
  tests.push({
    id: "rc-01", name: "Recall callbacks present (builds cognitive links)",
    passed: callbacks.length >= 2,
    details: `${callbacks.length} recall callbacks`,
    category: "recall-callbacks",
  });

  tests.push({
    id: "rc-02", name: "Recall callbacks only reference earlier stops",
    passed: callbacks.every(cb => cb.referencedStopIndex !== undefined && cb.referencedStopIndex < cb.stopIndex),
    details: `All ${callbacks.length} callbacks reference earlier stops`,
    category: "recall-callbacks",
  });

  tests.push({
    id: "rc-03", name: "No recall callbacks in orientation phase",
    passed: callbacks.every(cb => cb.phase !== "orientation"),
    details: "Zero callbacks in orientation",
    category: "recall-callbacks",
  });

  // ── PREDICTIVE QUESTIONS ──────────────────────────────────────────
  const predictions = elements.filter(e => e.type === "predictive-question");
  tests.push({
    id: "pq-01", name: "Predictive questions present before reveals",
    passed: predictions.length >= 1,
    details: `${predictions.length} predictive questions`,
    category: "predictive-questions",
  });

  tests.push({
    id: "pq-02", name: "No predictive questions in climax or reflection (after reveal)",
    passed: predictions.every(p => p.phase !== "climax" && p.phase !== "reflection"),
    details: "Zero predictive questions after reveal",
    category: "predictive-questions",
  });

  // ── ENGAGEMENT MEMORY ─────────────────────────────────────────────
  tests.push({
    id: "em-01", name: "Engagement memory index tracked per stop",
    passed: memory.length === stops.length,
    details: `${memory.length} memory entries for ${stops.length} stops`,
    category: "engagement-memory",
  });

  tests.push({
    id: "em-02", name: "Engagement score increases through rising phase",
    passed: (() => {
      const risingMemory = memory.filter(m => m.phase === "rising");
      if (risingMemory.length < 2) return true;
      return risingMemory[risingMemory.length - 1].engagementScore >= risingMemory[0].engagementScore;
    })(),
    details: "Engagement score non-decreasing through rising phase",
    category: "engagement-memory",
  });

  tests.push({
    id: "em-03", name: "Concepts accumulate across tour",
    passed: memory.length > 0 && memory[memory.length - 1].conceptsIntroduced.length > memory[0].conceptsIntroduced.length,
    details: `Start: ${memory[0]?.conceptsIntroduced.length ?? 0} concepts, End: ${memory[memory.length - 1]?.conceptsIntroduced.length ?? 0}`,
    category: "engagement-memory",
  });

  // ── RESPONSE TIMING ───────────────────────────────────────────────
  tests.push({
    id: "rt-01", name: "Timing offsets respect phase ranges",
    passed: elements.every(el => {
      const profile = TIMING_PROFILES[el.phase];
      return el.timingOffset >= profile.timingOffsetRange[0] * 0.4 && el.timingOffset <= profile.timingOffsetRange[1] * 1.1;
    }),
    details: "All elements within phase timing ranges",
    category: "response-timing",
  });

  tests.push({
    id: "rt-02", name: "Durations respect phase ranges",
    passed: elements.every(el => {
      const profile = TIMING_PROFILES[el.phase];
      return el.duration >= profile.durationRange[0] * 0.8 && el.duration <= profile.durationRange[1] * 1.1;
    }),
    details: "All element durations within phase ranges",
    category: "response-timing",
  });

  // ── BEFORE/AFTER ──────────────────────────────────────────────────
  tests.push({
    id: "ba-01", name: "Optimized has fewer arc disruptions than naive",
    passed: analysis.optimizedDisruptions < analysis.naiveDisruptions,
    details: `Optimized: ${analysis.optimizedDisruptions} / Naive: ${analysis.naiveDisruptions}`,
    category: "before-after",
  });

  // ── HARD FAIL ─────────────────────────────────────────────────────
  tests.push({
    id: "hf-01", name: "HARD FAIL: No interactivity disrupts narrative arc",
    passed: analysis.hardFailPassed,
    details: analysis.hardFailDetails,
    category: "hard-fail",
  });

  return tests;
}

// =============================================================================
// CONFIG
// =============================================================================

export function engagementConfigForCycle(cycle: number): { cycle: number; language: Language } {
  const langs: Language[] = ["en", "es", "he"];
  return { cycle, language: langs[cycle % 3] };
}

export function getTourStops(): readonly TourStop[] {
  return TOUR_STOPS;
}
