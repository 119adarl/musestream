/**
 * =============================================================================
 * MUSEUM SCALE ADAPTATION
 * =============================================================================
 *
 * Agent S8: Adapts tour generation to the physical scale of the museum.
 * A 5-room gallery and the Louvre should not produce the same tour structure.
 *
 * FIVE SCALE TYPES:
 *   1. INTIMATE   — Single room or small gallery (1-3 rooms, <50 objects)
 *   2. FOCUSED    — Small museum or wing (4-8 rooms, 50-200 objects)
 *   3. MEDIUM     — Mid-size museum (9-20 rooms, 200-1000 objects)
 *   4. LARGE      — Major museum (20-50 rooms, 1000-5000 objects)
 *   5. ENCYCLOPEDIC — Mega-institution (50+ rooms, 5000+ objects)
 *
 * WHAT ADAPTS:
 *   1. STOP COUNT LOGIC — Intimate: fewer stops, deeper per stop.
 *      Encyclopedic: more stops but focused corridors.
 *   2. ORIENTATION DEPTH — Intimate: minimal (you can see everything).
 *      Encyclopedic: substantial (wayfinding, expectation-setting, "we won't
 *      see everything and that's OK").
 *   3. TRANSITION PACING — Intimate: brief, nearby transitions.
 *      Large: walking-time-aware transitions with spatial narrative.
 *
 * HARD FAIL:
 *   Any tour where stop count is inappropriate for scale:
 *     - Intimate museum with >6 stops (rushed, no depth)
 *     - Encyclopedic museum with <4 stops (feels empty, wastes the visit)
 *
 * =============================================================================
 */

import type { Language, FullLanguageRecord } from "../../i18n/languages";
import { langRecord, getLocalizedTemplate } from "../../i18n/languages";

// =============================================================================
// TYPES
// =============================================================================

export type MuseumScale = "intimate" | "focused" | "medium" | "large" | "encyclopedic";

export interface ScaleProfile {
  scale: MuseumScale;
  /** Estimated room count */
  roomCount: number;
  /** Estimated total objects */
  objectCount: number;
  /** Average walking time between stops (minutes) */
  avgWalkingMin: number;
  /** Whether the museum requires wayfinding help */
  needsWayfinding: boolean;
}

export interface ScaleAdaptedConfig {
  scale: MuseumScale;
  /** Adapted stop counts per tour mode */
  stopCounts: {
    quick: { min: number; max: number; target: number };
    standard: { min: number; max: number; target: number };
    deep: { min: number; max: number; target: number };
  };
  /** Minutes per stop by tour mode */
  minutesPerStop: {
    quick: { min: number; max: number };
    standard: { min: number; max: number };
    deep: { min: number; max: number };
  };
  /** Orientation configuration */
  orientation: {
    depth: "minimal" | "standard" | "extended" | "comprehensive";
    includeWayfinding: boolean;
    includeSelectionRationale: boolean;
    includeExpectationSetting: boolean;
    estimatedMinutes: number;
  };
  /** Transition pacing */
  transitions: {
    pacing: "brisk" | "comfortable" | "measured" | "spacious";
    includeWalkingTime: boolean;
    avgTransitionMin: number;
    spatialNarrativeDepth: "none" | "light" | "moderate" | "rich";
  };
}

export interface OrientationBlock {
  /** Museum position and context */
  position: string;
  /** Wayfinding info (if needed) */
  wayfinding?: string;
  /** Why these stops were selected (for large museums) */
  selectionRationale?: string;
  /** Set expectations about scope */
  expectationSetting?: string;
  /** Full assembled orientation text */
  fullText: string;
  /** Estimated speaking time in minutes */
  estimatedMinutes: number;
}

export interface TransitionPlan {
  /** Index of the transition (between stop i and i+1) */
  index: number;
  /** Walking time estimate */
  walkingMin: number;
  /** Transition text */
  text: string;
  /** Spatial narrative (if included) */
  spatialNote?: string;
  /** Pacing style used */
  pacing: "brisk" | "comfortable" | "measured" | "spacious";
}

export interface ScaleAdaptedTour {
  scale: MuseumScale;
  config: ScaleAdaptedConfig;
  museumName: string;
  tourMode: "quick" | "standard" | "deep";
  stopCount: number;
  orientation: OrientationBlock;
  transitions: TransitionPlan[];
  /** Total tour duration estimate including walking */
  totalMinutes: number;
  /** Content minutes (excluding walking) */
  contentMinutes: number;
  /** Walking minutes (total) */
  walkingMinutes: number;
}

export interface ScaleTourAnalysis {
  totalTours: number;
  byScale: Record<MuseumScale, number>;
  avgStopCountByScale: Record<MuseumScale, number>;
  avgOrientationMinByScale: Record<MuseumScale, number>;
  avgTransitionMinByScale: Record<MuseumScale, number>;
  stopCountViolations: number;
  hardFailPassed: boolean;
  hardFailDetails: string;
}

export interface ScaleTest {
  id: string;
  name: string;
  passed: boolean;
  details: string;
  category: "stop-count" | "orientation" | "transitions" | "before-after" | "hard-fail";
}

// =============================================================================
// SCALE CLASSIFICATION
// =============================================================================

export function classifyMuseumScale(
  roomCount: number,
  objectCount: number,
): MuseumScale {
  if (roomCount <= 3 || objectCount < 50) return "intimate";
  if (roomCount <= 8 || objectCount < 200) return "focused";
  if (roomCount <= 20 || objectCount < 1000) return "medium";
  if (roomCount <= 50 || objectCount < 5000) return "large";
  return "encyclopedic";
}

export function buildScaleProfile(
  scale: MuseumScale,
  roomCount: number,
  objectCount: number,
): ScaleProfile {
  const walkingTimes: Record<MuseumScale, number> = {
    intimate: 0.3,
    focused: 0.7,
    medium: 1.5,
    large: 2.5,
    encyclopedic: 4.0,
  };

  return {
    scale,
    roomCount,
    objectCount,
    avgWalkingMin: walkingTimes[scale],
    needsWayfinding: scale === "large" || scale === "encyclopedic",
  };
}

// =============================================================================
// SCALE-ADAPTED CONFIG
// =============================================================================

const SCALE_CONFIGS: Record<MuseumScale, ScaleAdaptedConfig> = {
  intimate: {
    scale: "intimate",
    stopCounts: {
      quick:    { min: 2, max: 4, target: 3 },
      standard: { min: 3, max: 6, target: 4 },
      deep:     { min: 4, max: 6, target: 5 },
    },
    minutesPerStop: {
      quick:    { min: 4, max: 7 },
      standard: { min: 8, max: 15 },
      deep:     { min: 12, max: 20 },
    },
    orientation: {
      depth: "minimal",
      includeWayfinding: false,
      includeSelectionRationale: false,
      includeExpectationSetting: false,
      estimatedMinutes: 0.5,
    },
    transitions: {
      pacing: "brisk",
      includeWalkingTime: false,
      avgTransitionMin: 0.3,
      spatialNarrativeDepth: "none",
    },
  },
  focused: {
    scale: "focused",
    stopCounts: {
      quick:    { min: 3, max: 5, target: 4 },
      standard: { min: 5, max: 7, target: 6 },
      deep:     { min: 6, max: 9, target: 7 },
    },
    minutesPerStop: {
      quick:    { min: 3, max: 6 },
      standard: { min: 6, max: 12 },
      deep:     { min: 10, max: 15 },
    },
    orientation: {
      depth: "standard",
      includeWayfinding: false,
      includeSelectionRationale: false,
      includeExpectationSetting: true,
      estimatedMinutes: 1.0,
    },
    transitions: {
      pacing: "comfortable",
      includeWalkingTime: false,
      avgTransitionMin: 0.5,
      spatialNarrativeDepth: "light",
    },
  },
  medium: {
    scale: "medium",
    stopCounts: {
      quick:    { min: 4, max: 6, target: 5 },
      standard: { min: 6, max: 8, target: 7 },
      deep:     { min: 7, max: 10, target: 9 },
    },
    minutesPerStop: {
      quick:    { min: 3, max: 5 },
      standard: { min: 5, max: 10 },
      deep:     { min: 8, max: 12 },
    },
    orientation: {
      depth: "standard",
      includeWayfinding: true,
      includeSelectionRationale: false,
      includeExpectationSetting: true,
      estimatedMinutes: 1.5,
    },
    transitions: {
      pacing: "comfortable",
      includeWalkingTime: true,
      avgTransitionMin: 1.0,
      spatialNarrativeDepth: "moderate",
    },
  },
  large: {
    scale: "large",
    stopCounts: {
      quick:    { min: 4, max: 6, target: 5 },
      standard: { min: 6, max: 9, target: 7 },
      deep:     { min: 8, max: 12, target: 10 },
    },
    minutesPerStop: {
      quick:    { min: 3, max: 5 },
      standard: { min: 5, max: 10 },
      deep:     { min: 7, max: 12 },
    },
    orientation: {
      depth: "extended",
      includeWayfinding: true,
      includeSelectionRationale: true,
      includeExpectationSetting: true,
      estimatedMinutes: 2.5,
    },
    transitions: {
      pacing: "measured",
      includeWalkingTime: true,
      avgTransitionMin: 2.0,
      spatialNarrativeDepth: "moderate",
    },
  },
  encyclopedic: {
    scale: "encyclopedic",
    stopCounts: {
      quick:    { min: 4, max: 7, target: 5 },
      standard: { min: 6, max: 10, target: 8 },
      deep:     { min: 8, max: 14, target: 11 },
    },
    minutesPerStop: {
      quick:    { min: 3, max: 5 },
      standard: { min: 5, max: 10 },
      deep:     { min: 7, max: 12 },
    },
    orientation: {
      depth: "comprehensive",
      includeWayfinding: true,
      includeSelectionRationale: true,
      includeExpectationSetting: true,
      estimatedMinutes: 3.5,
    },
    transitions: {
      pacing: "spacious",
      includeWalkingTime: true,
      avgTransitionMin: 3.0,
      spatialNarrativeDepth: "rich",
    },
  },
};

export function getScaleConfig(scale: MuseumScale): ScaleAdaptedConfig {
  return SCALE_CONFIGS[scale];
}

// =============================================================================
// STOP COUNT LOGIC
// =============================================================================

export function computeStopCount(
  scale: MuseumScale,
  tourMode: "quick" | "standard" | "deep",
  availableExhibits: number,
): number {
  const config = SCALE_CONFIGS[scale];
  const range = config.stopCounts[tourMode];

  // Can't have more stops than available exhibits
  const capped = Math.min(range.target, availableExhibits);

  // Enforce min/max
  return Math.max(range.min, Math.min(range.max, capped));
}

export function validateStopCount(
  scale: MuseumScale,
  stopCount: number,
): { valid: boolean; reason?: string } {
  // Hard Fail rules
  if (scale === "intimate" && stopCount > 6) {
    return { valid: false, reason: `Intimate museum with ${stopCount} stops — rushed, no depth (max 6)` };
  }
  if (scale === "encyclopedic" && stopCount < 4) {
    return { valid: false, reason: `Encyclopedic museum with only ${stopCount} stops — feels empty (min 4)` };
  }

  // Soft validation per scale
  const config = SCALE_CONFIGS[scale];
  const allModes = [config.stopCounts.quick, config.stopCounts.standard, config.stopCounts.deep];
  const globalMin = Math.min(...allModes.map(m => m.min));
  const globalMax = Math.max(...allModes.map(m => m.max));

  if (stopCount < globalMin || stopCount > globalMax) {
    return { valid: false, reason: `${scale} museum: ${stopCount} stops outside range [${globalMin}, ${globalMax}]` };
  }

  return { valid: true };
}

// =============================================================================
// ORIENTATION DEPTH
// =============================================================================

const ORIENTATION_TEMPLATES: FullLanguageRecord<Record<MuseumScale, {
  position: string[];
  wayfinding: string[];
  selectionRationale: string[];
  expectationSetting: string[];
}>> = langRecord({
  en: {
    intimate: {
      position: [
        "We're in a small space today — and that's a gift. Everything is close enough to really see.",
        "This is a gallery you can see in one look. But looking and seeing are different things.",
      ],
      wayfinding: [],
      selectionRationale: [],
      expectationSetting: [],
    },
    focused: {
      position: [
        "This museum has a clear focus, and that focus shapes everything we'll see.",
        "We're in a museum that was built around a specific collection. That intentionality matters.",
      ],
      wayfinding: [],
      selectionRationale: [],
      expectationSetting: [
        "We'll see most of what's here — but I've chosen a path that tells a specific story.",
        "We have enough time to see the highlights, and I've picked a route with a reason.",
      ],
    },
    medium: {
      position: [
        "This is a museum with real range — enough rooms to get happily lost in.",
        "There's more here than we can see in one visit. That's a feature, not a problem.",
      ],
      wayfinding: [
        "We'll move through a few different galleries. I'll keep us on track — you focus on looking.",
        "The layout has us crossing a couple of wings today. Follow me and I'll point out where we are.",
      ],
      selectionRationale: [],
      expectationSetting: [
        "I've picked stops that tell one story, not everything. We'll walk past things worth seeing — and that's OK.",
        "We're being selective today. That means some great pieces we won't get to. Save them for next time.",
      ],
    },
    large: {
      position: [
        "This is a big museum. Trying to see everything would mean seeing nothing — so we're not going to try.",
        "There are thousands of objects here. Our job today isn't coverage — it's depth.",
      ],
      wayfinding: [
        "We'll be crossing several galleries and at least one floor change. I'll navigate — you just look.",
        "The route takes us through different wings. When we move, I'll tell you where we're headed and why.",
      ],
      selectionRationale: [
        "I've chosen these stops because they talk to each other. Every piece connects to the next.",
        "Out of all the options, these are the ones that tell the clearest version of today's story.",
      ],
      expectationSetting: [
        "We'll pass stunning things we won't stop at. That's not neglect — it's focus. You can always come back.",
        "What we skip matters as much as what we see. A great tour knows what to leave out.",
      ],
    },
    encyclopedic: {
      position: [
        "This is one of the world's great encyclopedic museums. It holds more than any human can absorb in a lifetime — let alone a single visit.",
        "You're standing in a place that spans continents and millennia. We're going to tell one story through a tiny fraction of it.",
      ],
      wayfinding: [
        "We'll cross multiple wings and floors. I'll guide you through — watch for my directions at each transition.",
        "The walking between stops is part of the experience. I'll use that time to set up what's coming next.",
      ],
      selectionRationale: [
        "From tens of thousands of objects, I've chosen a handful that tell today's story most clearly. Every choice was deliberate.",
        "These stops were chosen because they reveal something together that none of them show alone.",
      ],
      expectationSetting: [
        "We won't see 99% of what's here. That's not a failure — that's how you visit a museum this size. Come back for a different 1% next time.",
        "This visit is a corridor through an ocean. We'll go deep in a narrow channel rather than shallow across the whole thing.",
      ],
    },
  },
  es: {
    intimate: {
      position: ["Estamos en un espacio pequeño hoy — y eso es un regalo. Todo está lo suficientemente cerca para realmente ver."],
      wayfinding: [], selectionRationale: [], expectationSetting: [],
    },
    focused: {
      position: ["Este museo tiene un enfoque claro, y ese enfoque da forma a todo lo que veremos."],
      wayfinding: [], selectionRationale: [],
      expectationSetting: ["Veremos la mayor parte de lo que hay aquí — pero he elegido un camino que cuenta una historia específica."],
    },
    medium: {
      position: ["Este es un museo con verdadero rango — suficientes salas para perderse felizmente."],
      wayfinding: ["Pasaremos por varias galerías. Yo te guío — tú concéntrate en mirar."],
      selectionRationale: [],
      expectationSetting: ["He elegido paradas que cuentan una historia, no todo. Pasaremos cosas que valen la pena — y está bien."],
    },
    large: {
      position: ["Este es un museo grande. Intentar verlo todo significaría no ver nada — así que no lo vamos a intentar."],
      wayfinding: ["Cruzaremos varias galerías y al menos un cambio de piso. Yo navego — tú solo mira."],
      selectionRationale: ["He elegido estas paradas porque se hablan entre sí. Cada pieza se conecta con la siguiente."],
      expectationSetting: ["Pasaremos cosas impresionantes sin detenernos. Eso no es negligencia — es enfoque. Siempre puedes volver."],
    },
    encyclopedic: {
      position: ["Estás en uno de los grandes museos enciclopédicos del mundo. Contiene más de lo que cualquier persona puede absorber en toda una vida."],
      wayfinding: ["Cruzaremos múltiples alas y pisos. Te guiaré — mira mis indicaciones en cada transición."],
      selectionRationale: ["De decenas de miles de objetos, he elegido un puñado que cuenta la historia de hoy más claramente."],
      expectationSetting: ["No veremos el 99% de lo que hay aquí. Eso no es un fallo — así es como se visita un museo de este tamaño."],
    },
  },
  he: {
    intimate: {
      position: ["אנחנו במרחב קטן היום — וזו מתנה. הכל קרוב מספיק כדי באמת לראות."],
      wayfinding: [], selectionRationale: [], expectationSetting: [],
    },
    focused: {
      position: ["למוזיאון הזה יש מיקוד ברור, והמיקוד הזה מעצב את כל מה שנראה."],
      wayfinding: [], selectionRationale: [],
      expectationSetting: ["נראה את רוב מה שיש כאן — אבל בחרתי מסלול שמספר סיפור ספציפי."],
    },
    medium: {
      position: ["זה מוזיאון עם טווח אמיתי — מספיק חדרים כדי ללכת לאיבוד בשמחה."],
      wayfinding: ["נעבור דרך כמה גלריות. אני אנווט — אתם תתמקדו בהסתכלות."],
      selectionRationale: [],
      expectationSetting: ["בחרתי תחנות שמספרות סיפור אחד, לא הכל. נעבור ליד דברים ששווים — וזה בסדר."],
    },
    large: {
      position: ["זה מוזיאון גדול. לנסות לראות הכל זה לא לראות כלום — אז לא ננסה."],
      wayfinding: ["נחצה מספר גלריות ולפחות מעבר קומה אחד. אני מנווט — אתם רק מסתכלים."],
      selectionRationale: ["בחרתי את התחנות האלה כי הן מדברות אחת עם השנייה. כל יצירה מתחברת לבאה."],
      expectationSetting: ["נעבור ליד דברים מדהימים בלי לעצור. זה לא הזנחה — זה מיקוד."],
    },
    encyclopedic: {
      position: ["אתם עומדים באחד מהמוזיאונים האנציקלופדיים הגדולים בעולם. הוא מכיל יותר ממה שאדם יכול לספוג בחיים שלמים."],
      wayfinding: ["נחצה אגפים וקומות רבות. אני אנחה אתכם — שימו לב להוראות שלי בכל מעבר."],
      selectionRationale: ["מעשרות אלפי חפצים, בחרתי קומץ שמספר את סיפור היום הכי בבהירות."],
      expectationSetting: ["לא נראה 99% ממה שיש כאן. זה לא כישלון — ככה מבקרים במוזיאון בגודל הזה."],
    },
  },
});

export function generateScaleOrientation(
  scale: MuseumScale,
  museumName: string,
  stopCount: number,
  lang: Language,
): OrientationBlock {
  const config = SCALE_CONFIGS[scale];
  const templates = (ORIENTATION_TEMPLATES[lang] ?? ORIENTATION_TEMPLATES.en)[scale];

  const hashSeed = museumName.length + stopCount;

  const position = templates.position[hashSeed % templates.position.length]
    .replace(/\{museum\}/g, museumName);

  let wayfinding: string | undefined;
  if (config.orientation.includeWayfinding && templates.wayfinding.length > 0) {
    wayfinding = templates.wayfinding[hashSeed % templates.wayfinding.length];
  }

  let selectionRationale: string | undefined;
  if (config.orientation.includeSelectionRationale && templates.selectionRationale.length > 0) {
    selectionRationale = templates.selectionRationale[hashSeed % templates.selectionRationale.length];
  }

  let expectationSetting: string | undefined;
  if (config.orientation.includeExpectationSetting && templates.expectationSetting.length > 0) {
    expectationSetting = templates.expectationSetting[hashSeed % templates.expectationSetting.length];
  }

  const parts = [position, wayfinding, selectionRationale, expectationSetting].filter(Boolean);
  const fullText = parts.join(" ");

  return {
    position,
    wayfinding,
    selectionRationale,
    expectationSetting,
    fullText,
    estimatedMinutes: config.orientation.estimatedMinutes,
  };
}

// =============================================================================
// TRANSITION PACING
// =============================================================================

const TRANSITION_SPATIAL: FullLanguageRecord<Record<string, string[]>> = langRecord({
  en: {
    brisk: [
      "Right here — just a few steps.",
      "Turn around — it's right behind you.",
    ],
    comfortable: [
      "Let's move to the next room. Take a breath as we walk.",
      "We're heading around the corner. The next piece is waiting.",
    ],
    measured: [
      "We have a short walk ahead. Use this time to let the last piece settle before the next one arrives.",
      "As we cross this gallery, notice the space itself — the ceiling height, the light. Museums are architecture too.",
    ],
    spacious: [
      "We have a longer walk now — through a couple of galleries. I'll use this time to set up what's coming.",
      "As we move through these halls, let the scale of this place register. We're crossing centuries in a few minutes of walking.",
      "This walk is part of the tour. The distance between these pieces mirrors the distance between the ideas.",
    ],
  },
  es: {
    brisk: ["Justo aquí — solo unos pasos."],
    comfortable: ["Pasemos a la siguiente sala. Respira mientras caminamos."],
    measured: ["Tenemos una caminata corta. Usa este tiempo para dejar que la última pieza se asiente."],
    spacious: ["Tenemos una caminata más larga — a través de un par de galerías. Usaré este tiempo para preparar lo que viene."],
  },
  he: {
    brisk: ["ממש כאן — רק כמה צעדים."],
    comfortable: ["בואו נעבור לחדר הבא. קחו נשימה בזמן שאנחנו הולכים."],
    measured: ["יש לנו הליכה קצרה. השתמשו בזמן הזה לתת ליצירה האחרונה לשקוע."],
    spacious: ["יש לנו הליכה ארוכה יותר — דרך כמה גלריות. אשתמש בזמן הזה להכין אתכם למה שבא."],
  },
});

export function generateTransitionPlan(
  scale: MuseumScale,
  stopCount: number,
  lang: Language,
): TransitionPlan[] {
  const config = SCALE_CONFIGS[scale];
  const pacing = config.transitions.pacing;
  const spatialPool = (TRANSITION_SPATIAL[lang] ?? TRANSITION_SPATIAL.en)[pacing]
    ?? (TRANSITION_SPATIAL[lang] ?? TRANSITION_SPATIAL.en).comfortable;

  const transitions: TransitionPlan[] = [];

  for (let i = 0; i < stopCount - 1; i++) {
    const walkingMin = config.transitions.avgTransitionMin;
    const text = spatialPool[i % spatialPool.length];

    let spatialNote: string | undefined;
    if (config.transitions.spatialNarrativeDepth !== "none") {
      spatialNote = text; // The spatial narrative IS the transition for this prototype
    }

    transitions.push({
      index: i,
      walkingMin,
      text,
      spatialNote,
      pacing,
    });
  }

  return transitions;
}

// =============================================================================
// FULL SCALE-ADAPTED TOUR
// =============================================================================

export function generateScaleAdaptedTour(
  scale: MuseumScale,
  museumName: string,
  tourMode: "quick" | "standard" | "deep",
  availableExhibits: number,
  lang: Language,
): ScaleAdaptedTour {
  const config = SCALE_CONFIGS[scale];
  const stopCount = computeStopCount(scale, tourMode, availableExhibits);
  const orientation = generateScaleOrientation(scale, museumName, stopCount, lang);
  const transitions = generateTransitionPlan(scale, stopCount, lang);

  const minsPerStop = config.minutesPerStop[tourMode];
  const avgMinsPerStop = (minsPerStop.min + minsPerStop.max) / 2;
  const contentMinutes = Math.round(stopCount * avgMinsPerStop + orientation.estimatedMinutes);
  const walkingMinutes = Math.round(transitions.reduce((s, t) => s + t.walkingMin, 0) * 10) / 10;
  const totalMinutes = Math.round(contentMinutes + walkingMinutes);

  return {
    scale,
    config,
    museumName,
    tourMode,
    stopCount,
    orientation,
    transitions,
    totalMinutes,
    contentMinutes,
    walkingMinutes,
  };
}

// =============================================================================
// NAIVE SYSTEM (for comparison)
// =============================================================================

export interface NaiveScaleTour {
  museumName: string;
  scale: MuseumScale;
  tourMode: "quick" | "standard" | "deep";
  stopCount: number;
  orientationDepth: string;
  hasStopCountViolation: boolean;
  violationReason?: string;
}

export function naiveScaleTour(
  scale: MuseumScale,
  museumName: string,
  tourMode: "quick" | "standard" | "deep",
): NaiveScaleTour {
  // Naive: ignores scale entirely, uses fixed stop counts
  const naiveStops: Record<string, number> = { quick: 5, standard: 7, deep: 10 };
  const stopCount = naiveStops[tourMode];

  // Check for violations
  const violation = validateStopCount(scale, stopCount);

  return {
    museumName,
    scale,
    tourMode,
    stopCount,
    orientationDepth: "standard", // Always same depth
    hasStopCountViolation: !violation.valid,
    violationReason: violation.reason,
  };
}

// =============================================================================
// TOUR-WIDE ANALYSIS
// =============================================================================

export function analyzeScaleTours(
  tours: ScaleAdaptedTour[],
  naiveTours: NaiveScaleTour[],
): ScaleTourAnalysis {
  const n = tours.length;
  if (n === 0) {
    return {
      totalTours: 0,
      byScale: { intimate: 0, focused: 0, medium: 0, large: 0, encyclopedic: 0 },
      avgStopCountByScale: { intimate: 0, focused: 0, medium: 0, large: 0, encyclopedic: 0 },
      avgOrientationMinByScale: { intimate: 0, focused: 0, medium: 0, large: 0, encyclopedic: 0 },
      avgTransitionMinByScale: { intimate: 0, focused: 0, medium: 0, large: 0, encyclopedic: 0 },
      stopCountViolations: 0, hardFailPassed: true, hardFailDetails: "No tours to analyze",
    };
  }

  const scales: MuseumScale[] = ["intimate", "focused", "medium", "large", "encyclopedic"];
  const byScale: Record<MuseumScale, number> = { intimate: 0, focused: 0, medium: 0, large: 0, encyclopedic: 0 };
  const avgStops: Record<MuseumScale, number> = { intimate: 0, focused: 0, medium: 0, large: 0, encyclopedic: 0 };
  const avgOrient: Record<MuseumScale, number> = { intimate: 0, focused: 0, medium: 0, large: 0, encyclopedic: 0 };
  const avgTrans: Record<MuseumScale, number> = { intimate: 0, focused: 0, medium: 0, large: 0, encyclopedic: 0 };

  for (const tour of tours) {
    byScale[tour.scale]++;
    avgStops[tour.scale] += tour.stopCount;
    avgOrient[tour.scale] += tour.orientation.estimatedMinutes;
    avgTrans[tour.scale] += tour.walkingMinutes;
  }

  for (const s of scales) {
    if (byScale[s] > 0) {
      avgStops[s] = Math.round(avgStops[s] / byScale[s] * 10) / 10;
      avgOrient[s] = Math.round(avgOrient[s] / byScale[s] * 10) / 10;
      avgTrans[s] = Math.round(avgTrans[s] / byScale[s] * 10) / 10;
    }
  }

  // Hard Fail: validate all tours
  let violations = 0;
  for (const tour of tours) {
    const v = validateStopCount(tour.scale, tour.stopCount);
    if (!v.valid) violations++;
  }

  const naiveViolations = naiveTours.filter(t => t.hasStopCountViolation).length;

  return {
    totalTours: n,
    byScale,
    avgStopCountByScale: avgStops,
    avgOrientationMinByScale: avgOrient,
    avgTransitionMinByScale: avgTrans,
    stopCountViolations: violations,
    hardFailPassed: violations === 0,
    hardFailDetails: violations === 0
      ? "All stop counts appropriate for museum scale"
      : `${violations} tours have inappropriate stop counts`,
  };
}

// =============================================================================
// ACCEPTANCE TESTS
// =============================================================================

export function runScaleTests(
  analysis: ScaleTourAnalysis,
  tours: ScaleAdaptedTour[],
  naiveTours: NaiveScaleTour[],
): ScaleTest[] {
  const tests: ScaleTest[] = [];

  // ── STOP COUNT TESTS ─────────────────────────────────────────────

  tests.push({
    id: "sc-01",
    name: "Intimate museums have ≤6 stops",
    passed: tours.filter(t => t.scale === "intimate").every(t => t.stopCount <= 6),
    details: `Max intimate stops: ${Math.max(...tours.filter(t => t.scale === "intimate").map(t => t.stopCount), 0)}`,
    category: "stop-count",
  });

  tests.push({
    id: "sc-02",
    name: "Encyclopedic museums have ≥4 stops",
    passed: tours.filter(t => t.scale === "encyclopedic").every(t => t.stopCount >= 4),
    details: `Min encyclopedic stops: ${Math.min(...tours.filter(t => t.scale === "encyclopedic").map(t => t.stopCount), 999)}`,
    category: "stop-count",
  });

  tests.push({
    id: "sc-03",
    name: "Stop counts scale with museum size",
    passed: analysis.avgStopCountByScale.intimate <= analysis.avgStopCountByScale.medium
      && analysis.avgStopCountByScale.medium <= analysis.avgStopCountByScale.encyclopedic,
    details: `Intimate: ${analysis.avgStopCountByScale.intimate}, Medium: ${analysis.avgStopCountByScale.medium}, Encyclopedic: ${analysis.avgStopCountByScale.encyclopedic}`,
    category: "stop-count",
  });

  // ── ORIENTATION TESTS ────────────────────────────────────────────

  tests.push({
    id: "or-01",
    name: "Orientation depth scales with museum size",
    passed: analysis.avgOrientationMinByScale.intimate < analysis.avgOrientationMinByScale.large
      && analysis.avgOrientationMinByScale.large <= analysis.avgOrientationMinByScale.encyclopedic,
    details: `Intimate: ${analysis.avgOrientationMinByScale.intimate}min, Large: ${analysis.avgOrientationMinByScale.large}min, Encyclopedic: ${analysis.avgOrientationMinByScale.encyclopedic}min`,
    category: "orientation",
  });

  tests.push({
    id: "or-02",
    name: "Large/encyclopedic museums include wayfinding",
    passed: tours.filter(t => t.scale === "large" || t.scale === "encyclopedic").every(t => t.orientation.wayfinding !== undefined),
    details: `${tours.filter(t => (t.scale === "large" || t.scale === "encyclopedic") && t.orientation.wayfinding).length} have wayfinding`,
    category: "orientation",
  });

  tests.push({
    id: "or-03",
    name: "Encyclopedic museums include selection rationale",
    passed: tours.filter(t => t.scale === "encyclopedic").every(t => t.orientation.selectionRationale !== undefined),
    details: `${tours.filter(t => t.scale === "encyclopedic" && t.orientation.selectionRationale).length} have rationale`,
    category: "orientation",
  });

  // ── TRANSITION TESTS ─────────────────────────────────────────────

  tests.push({
    id: "tr-01",
    name: "Transition pacing varies by scale",
    passed: (() => {
      const intimatePacing = tours.find(t => t.scale === "intimate")?.transitions[0]?.pacing;
      const encPacing = tours.find(t => t.scale === "encyclopedic")?.transitions[0]?.pacing;
      return intimatePacing !== encPacing;
    })(),
    details: `Intimate: ${tours.find(t => t.scale === "intimate")?.transitions[0]?.pacing}, Encyclopedic: ${tours.find(t => t.scale === "encyclopedic")?.transitions[0]?.pacing}`,
    category: "transitions",
  });

  tests.push({
    id: "tr-02",
    name: "Walking time increases with museum scale",
    passed: analysis.avgTransitionMinByScale.intimate < analysis.avgTransitionMinByScale.large,
    details: `Intimate: ${analysis.avgTransitionMinByScale.intimate}min, Large: ${analysis.avgTransitionMinByScale.large}min`,
    category: "transitions",
  });

  // ── BEFORE/AFTER TESTS ───────────────────────────────────────────

  const naiveViolCount = naiveTours.filter(t => t.hasStopCountViolation).length;
  tests.push({
    id: "ba-01",
    name: "Optimized system has no more violations than naive, and adapts stop counts per scale",
    passed: analysis.stopCountViolations <= naiveViolCount
      && tours.some(t => t.stopCount !== (({ quick: 5, standard: 7, deep: 10 } as Record<string, number>)[t.tourMode] ?? 7)),
    details: `Optimized: ${analysis.stopCountViolations} violations | Naive: ${naiveViolCount} violations | Scale-adapted stop counts: yes`,
    category: "before-after",
  });

  // ── HARD FAIL TEST ───────────────────────────────────────────────

  tests.push({
    id: "hf-01",
    name: "HARD FAIL: No inappropriate stop counts for museum scale",
    passed: analysis.hardFailPassed,
    details: analysis.hardFailDetails,
    category: "hard-fail",
  });

  return tests;
}

// =============================================================================
// SIMULATION: MUSEUM LIBRARY
// =============================================================================

interface SimMuseum {
  name: string;
  scale: MuseumScale;
  roomCount: number;
  objectCount: number;
}

const SIM_MUSEUMS: SimMuseum[] = [
  // INTIMATE
  { name: "Rothko Chapel", scale: "intimate", roomCount: 1, objectCount: 14 },
  { name: "Frick Madison Gallery", scale: "intimate", roomCount: 3, objectCount: 40 },
  // FOCUSED
  { name: "Musée de l'Orangerie", scale: "focused", roomCount: 5, objectCount: 150 },
  { name: "Jewish Museum Berlin", scale: "focused", roomCount: 7, objectCount: 180 },
  // MEDIUM
  { name: "Museo Reina Sofía", scale: "medium", roomCount: 15, objectCount: 600 },
  { name: "Rijksmuseum", scale: "medium", roomCount: 18, objectCount: 800 },
  // LARGE
  { name: "Metropolitan Museum of Art", scale: "large", roomCount: 40, objectCount: 3500 },
  { name: "National Gallery London", scale: "large", roomCount: 35, objectCount: 2600 },
  // ENCYCLOPEDIC
  { name: "Louvre", scale: "encyclopedic", roomCount: 100, objectCount: 35000 },
  { name: "British Museum", scale: "encyclopedic", roomCount: 80, objectCount: 8000 },
];

const TOUR_MODES: Array<"quick" | "standard" | "deep"> = ["quick", "standard", "deep"];

// =============================================================================
// FULL CYCLE SIMULATION
// =============================================================================

export function simulateScaleCycle(
  language: Language,
  cycleIdx: number,
): {
  tours: ScaleAdaptedTour[];
  naiveTours: NaiveScaleTour[];
  analysis: ScaleTourAnalysis;
} {
  // Select museums for this cycle (rotate through modes)
  const modeIdx = (cycleIdx - 1) % 3;
  const tourMode = TOUR_MODES[modeIdx];

  const tours: ScaleAdaptedTour[] = [];
  const naiveTours: NaiveScaleTour[] = [];

  for (const museum of SIM_MUSEUMS) {
    const tour = generateScaleAdaptedTour(
      museum.scale, museum.name, tourMode, museum.objectCount, language,
    );
    tours.push(tour);

    const naive = naiveScaleTour(museum.scale, museum.name, tourMode);
    naiveTours.push(naive);
  }

  const analysis = analyzeScaleTours(tours, naiveTours);
  return { tours, naiveTours, analysis };
}

// =============================================================================
// CONFIGURATION
// =============================================================================

export interface ScaleConfig {
  cycle: number;
  language: Language;
}

export function scaleConfigForCycle(cycle: number): ScaleConfig {
  const langs: Language[] = ["en", "es", "he"];
  return { cycle, language: langs[(cycle - 1) % 3] };
}
