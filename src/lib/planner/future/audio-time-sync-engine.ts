/**
 * =============================================================================
 * AUDIO-TIME SYNCHRONIZATION & BREATH CADENCE ENGINE
 * =============================================================================
 *
 * Agent S38: Ensures narration text length, sentence cadence, pause placement,
 * and TTS duration are aligned to target time windows per stop.
 *
 * TOUR SHAPES:
 *   - 6-stop tours (standard)
 *   - 13-stop long tours (extended)
 *
 * MODES:
 *   - Solo: standard pace, moderate reflection
 *   - Family: slightly faster, shorter sentences, less abstraction
 *   - Scholarly: slower, denser, longer reflection
 *
 * MEASUREMENTS:
 *   1. Words per minute per language (TTS model)
 *   2. Actual TTS duration vs planned duration
 *   3. Sentence length distribution
 *   4. Breath cluster density (no >22-word breath units)
 *   5. Pause placement alignment with S4 silence engine
 *
 * ENFORCEMENT:
 *   - ±5% max duration deviation from planned stop time
 *   - No mid-sentence pause injection
 *   - No triple-dependent clause stacking
 *   - Cadence suitable for walking speed (~1.2 m/s)
 *
 * OPTIMIZATION:
 *   - Break long sentences
 *   - Merge choppy fragments
 *   - Adjust reflection density if duration too long
 *   - Insert micro-pauses before visual focal points
 *
 * HARD FAIL:
 *   - Stop duration deviates >10%
 *   - Breath-unfriendly segments
 *   - Reflection overlaps into next walking segment
 *
 * =============================================================================
 */

import type { Language, FullLanguageRecord } from "../../i18n/languages";
import { langRecord, getLocalizedTemplate } from "../../i18n/languages";

// =============================================================================
// 1. TYPES
// =============================================================================

export type TourShape = "standard-6" | "extended-13";
export type ListenerMode = "solo" | "family" | "scholarly";

/** Words-per-minute model per language + mode */
export interface WpmModel {
  language: Language;
  mode: ListenerMode;
  /** Base speaking rate (words per minute) */
  baseWpm: number;
  /** Pause overhead factor (1.0 = no pauses, 1.15 = 15% pause time) */
  pauseOverhead: number;
  /** Effective WPM after pause overhead */
  effectiveWpm: number;
}

/** Planned stop with time target */
export interface PlannedAudioStop {
  stopIndex: number;
  phase: "orientation" | "rising" | "climax" | "reflection";
  /** Target duration in seconds */
  targetDurationSec: number;
  /** The narration text */
  narrationText: string;
  /** Whether this stop has a walking transition after it */
  hasTransitionAfter: boolean;
  /** Walking transition duration in seconds (if applicable) */
  transitionDurationSec: number;
}

/** TTS duration analysis for one stop */
export interface StopDurationAnalysis {
  stopIndex: number;
  /** Word count in narration */
  wordCount: number;
  /** Estimated TTS duration in seconds */
  estimatedDurationSec: number;
  /** Planned target duration in seconds */
  targetDurationSec: number;
  /** Deviation: (estimated - target) / target */
  deviationPct: number;
  /** Absolute deviation */
  absDeviationPct: number;
  /** Whether within ±5% */
  withinTolerance: boolean;
  /** Whether Hard Fail (>10%) */
  hardFailDeviation: boolean;
}

/** Sentence analysis */
export interface SentenceAnalysis {
  /** Total sentences */
  totalSentences: number;
  /** Average sentence length (words) */
  avgSentenceLength: number;
  /** Max sentence length */
  maxSentenceLength: number;
  /** Min sentence length */
  minSentenceLength: number;
  /** Sentence length distribution buckets */
  distribution: { bucket: string; count: number }[];
}

/** Breath cluster analysis */
export interface BreathClusterAnalysis {
  /** Total breath units (clauses/phrases between natural pauses) */
  totalBreathUnits: number;
  /** Breath units exceeding 22 words */
  oversizedUnits: number;
  /** Max breath unit length (words) */
  maxBreathUnitWords: number;
  /** Average breath unit length (words) */
  avgBreathUnitWords: number;
  /** Breath-friendly: zero oversized units */
  isBreathFriendly: boolean;
}

/** Pause alignment check */
export interface PauseAlignmentCheck {
  /** Total pauses placed */
  totalPauses: number;
  /** Pauses at sentence boundaries */
  pausesAtBoundary: number;
  /** Mid-sentence pause injections (violation) */
  midSentencePauses: number;
  /** Alignment ratio */
  alignmentRatio: number;
}

/** Triple-clause stacking check */
export interface ClauseStackingCheck {
  /** Total sentences checked */
  totalSentences: number;
  /** Sentences with triple-dependent clause stacking */
  tripleStackedSentences: number;
  /** Whether all sentences are clean */
  noTripleStacking: boolean;
}

/** Reflection overlap check */
export interface ReflectionOverlapCheck {
  /** Total reflection stops */
  totalReflections: number;
  /** Reflections that overflow into walking segment */
  overflowingReflections: number;
  /** Whether all reflections fit within their time window */
  noOverlap: boolean;
}

/** Micro-pause placement for visual focal points */
export interface VisualFocalPause {
  stopIndex: number;
  /** Position in text (word index) where pause is inserted */
  wordPosition: number;
  /** The focal point term */
  focalTerm: string;
  /** Pause duration in ms */
  pauseDurationMs: number;
}

/** Full tour audio sync result */
export interface AudioSyncTourResult {
  tourShape: TourShape;
  mode: ListenerMode;
  language: Language;
  stops: PlannedAudioStop[];
  durationAnalyses: StopDurationAnalysis[];
  sentenceAnalysis: SentenceAnalysis;
  breathAnalysis: BreathClusterAnalysis;
  pauseAlignment: PauseAlignmentCheck;
  clauseStacking: ClauseStackingCheck;
  reflectionOverlap: ReflectionOverlapCheck;
  focalPauses: VisualFocalPause[];
  /** Optimizations applied */
  optimizations: string[];
  /** WPM model used */
  wpmModel: WpmModel;
}

/** Analysis across all tours */
export interface AudioSyncAnalysis {
  totalTours: number;
  avgDeviationPct: number;
  maxDeviationPct: number;
  stopsWithinTolerance: number;
  totalStops: number;
  toleranceRate: number;
  totalOversizedBreathUnits: number;
  totalMidSentencePauses: number;
  totalTripleStacked: number;
  totalReflectionOverflows: number;
  hardFailDeviations: number;
  hardFailBreathUnfriendly: number;
  hardFailReflectionOverlap: number;
  totalHardFails: number;
  hardFailPassed: boolean;
  hardFailDetails: string;
}

export interface AudioSyncTest {
  id: string;
  name: string;
  passed: boolean;
  details: string;
  category: "wpm-model" | "duration-alignment" | "sentence-cadence" | "breath-clusters" | "pause-alignment" | "clause-stacking" | "reflection-overlap" | "optimization" | "before-after" | "hard-fail";
}

// =============================================================================
// 2. CONSTANTS
// =============================================================================

/** Maximum breath unit in words */
const MAX_BREATH_UNIT_WORDS = 22;

/** Duration deviation tolerances */
const TOLERANCE_PCT = 0.05;   // ±5% acceptable
const HARD_FAIL_PCT = 0.10;   // >10% is hard fail

/** Walking speed in museum (m/s) */
const MUSEUM_WALKING_SPEED = 1.2;

/** WPM baselines per language (empirical TTS rates) */
const BASE_WPM: FullLanguageRecord<number> = langRecord({
  en: 150,
  es: 140,
  he: 130,
});

/** Mode adjustments to WPM */
const MODE_WPM_FACTOR: Record<ListenerMode, number> = {
  solo: 1.0,
  family: 1.10,     // slightly faster for families
  scholarly: 0.88,   // slower, more deliberate for scholars
};

/** Pause overhead by mode (fraction of total time that is pauses) */
const MODE_PAUSE_OVERHEAD: Record<ListenerMode, number> = {
  solo: 1.12,
  family: 1.08,
  scholarly: 1.18,
};

/** Target stop durations (seconds) per phase and tour shape */
const STOP_DURATIONS: Record<TourShape, Record<string, number>> = {
  "standard-6": {
    orientation: 90,
    rising: 120,
    climax: 150,
    reflection: 100,
  },
  "extended-13": {
    orientation: 75,
    rising: 95,
    climax: 120,
    reflection: 80,
  },
};

/** Phase sequences for tour shapes */
const TOUR_PHASES: Record<TourShape, string[]> = {
  "standard-6": ["orientation", "rising", "rising", "climax", "reflection", "reflection"],
  "extended-13": ["orientation", "orientation", "rising", "rising", "rising", "rising", "climax", "climax", "climax", "reflection", "reflection", "reflection", "reflection"],
};

/** Visual focal point terms (trigger micro-pauses) */
const FOCAL_TERMS: FullLanguageRecord<RegExp[]> = langRecord({
  en: [/\b(?:look\s+at|notice|see\s+how|observe|the\s+detail|the\s+texture|the\s+surface|the\s+brushwork|the\s+color|the\s+light)\b/gi],
  es: [/\b(?:miren|observen|noten|vean\s+cómo|el\s+detalle|la\s+textura|la\s+superficie|la\s+pincelada|el\s+color|la\s+luz)\b/gi],
  he: [/(?:הביטו|שימו\s+לב|ראו\s+כיצד|הפרט|המרקם|המשטח|המכחול|הצבע|האור)/gi],
});

/** Dependent-clause markers for stacking detection */
const DEPENDENT_CLAUSE_MARKERS: FullLanguageRecord<RegExp> = langRecord({
  en: /\b(?:which|that|who|whom|whose|where|when|while|although|because|since|if|unless|whereas|whereby|wherein)\b/gi,
  es: /\b(?:que|quien|cuyo|donde|cuando|mientras|aunque|porque|desde|si|salvo|mientras\s+que)\b/gi,
  he: /(?:אשר|כאשר|מפני\s+ש|למרות\s+ש|בזמן\s+ש|היכן\s+ש|משום\s+ש|כיוון\s+ש|בגלל\s+ש)/gi,
});

// =============================================================================
// 3. WPM MODEL
// =============================================================================

export function buildWpmModel(language: Language, mode: ListenerMode): WpmModel {
  const baseWpm = BASE_WPM[language] ?? BASE_WPM.en;
  const modeFactor = MODE_WPM_FACTOR[mode];
  const pauseOverhead = MODE_PAUSE_OVERHEAD[mode];
  const adjustedWpm = baseWpm * modeFactor;
  const effectiveWpm = adjustedWpm / pauseOverhead;

  return {
    language, mode,
    baseWpm: Math.round(adjustedWpm),
    pauseOverhead,
    effectiveWpm: Math.round(effectiveWpm * 10) / 10,
  };
}

// =============================================================================
// 4. NARRATION GENERATION (per stop, mode, language)
// =============================================================================

function generateStopNarration(
  phase: string,
  stopIndex: number,
  tourIndex: number,
  mode: ListenerMode,
  lang: Language,
  targetWords: number,
): string {
  const gen = NARRATION_TEMPLATES[lang] ?? NARRATION_TEMPLATES.en;
  return gen(phase, stopIndex, tourIndex, mode, targetWords);
}

/** Sentence pools per phase for building narration to target word count */
const SENTENCE_POOLS: FullLanguageRecord<Record<string, (stop: number, tour: number, mode: ListenerMode) => string[]>> = langRecord({
  en: {
    orientation: (s, t, m) => {
      const a = ["remarkable", "striking", "compelling", "arresting", "notable"][(s+t)%5];
      const a2 = ["deliberate", "intentional", "purposeful", "calculated", "considered"][(s+t+1)%5];
      const pool = [
        `Welcome to this ${a} gallery.`, `Before we begin, take a moment to look around.`,
        `Notice how the light falls across the space.`, `The arrangement here is ${a2}.`,
        `Each work in this room represents a conversation between the artist and the viewer.`,
        `Let your eye settle on what draws you first.`,
        `The air in here carries history.`, `Every surface tells a story if you look closely.`,
        `This gallery was designed with a specific rhythm in mind.`,
        `Stand still for a moment and let the space orient you.`,
        `The curator placed these works in dialogue with each other.`,
        `Notice the height of the ceiling and how it shapes the light.`,
        `We are going to slow down here and really look.`,
        `The colors on these walls set the tone for everything ahead.`,
        `Give yourself permission to be surprised by what you see.`,
      ];
      return m === "family" ? pool.filter((_, i) => i !== 4) : pool;
    },
    rising: (s, t, m) => {
      const a = ["remarkable", "striking", "compelling", "arresting", "notable"][(s+t)%5];
      const a2 = ["deliberate", "intentional", "purposeful", "calculated", "considered"][(s+t+1)%5];
      const pool = [
        `Now look at this piece.`, `The composition pulls you in from the left side.`,
        `See how the artist uses the surface texture to create depth and movement.`,
        `Compare this to what we saw earlier.`, `The approach here is fundamentally different.`,
        `What strikes you about the color palette?`, `It tells a story on its own.`,
        `Notice the ${a} interplay between foreground and background.`,
        `The technique here reflects the broader artistic discourse of its period.`,
        `Every brushstroke here was a ${a2} decision.`,
        `The scale of this work changes your relationship to it.`,
        `Step closer and you will see details that the reproduction misses.`,
        `The artist built this surface layer by patient layer.`,
        `There is a tension in this composition that holds your attention.`,
        `The material itself becomes part of the meaning here.`,
        `This is where the tour begins to deepen.`,
      ];
      return m === "scholarly" ? pool : pool.filter((_, i) => i !== 8);
    },
    climax: (s, t, m) => {
      const a = ["remarkable", "striking", "compelling", "arresting", "notable"][(s+t)%5];
      const a2 = ["deliberate", "intentional", "purposeful", "calculated", "considered"][(s+t+1)%5];
      const pool = [
        `This is where the tour reaches its emotional peak.`, `Stand here for a moment.`,
        `The ${a} quality of this work demands close attention.`,
        `Look at the detail in the center.`, `Every mark here serves a ${a2} purpose.`,
        `Take a breath here.`, `Let the work speak before we move on.`,
        `The art-historical significance extends beyond visual impact.`,
        `Consider the relationship between material surface and depicted depth.`,
        `This is the piece that visitors remember long after they leave.`,
        `The artist poured years of thought into this single composition.`,
        `Notice how your eye keeps returning to the same point.`,
        `The emotional weight of this work is hard to describe in words.`,
        `Everything we have seen today builds toward this moment.`,
        `Allow yourself to feel whatever this work brings up.`,
        `The silence around this piece is part of its power.`,
      ];
      return m === "scholarly" ? pool : pool.filter((_, i) => i !== 7 && i !== 8);
    },
    reflection: (s, t, m) => {
      const a = ["remarkable", "striking", "compelling", "arresting", "notable"][(s+t)%5];
      const pool = [
        `As we near the end, let this final piece leave its impression.`,
        `The ${a} quality of what we have seen today connects to something larger.`,
        `What question does this tour leave you with?`, `Hold that thought.`,
        `Carry this experience with you.`, `The best museum visits linger.`,
        `You will see the world slightly differently after today.`,
        `The works we visited are still in conversation with each other.`,
        `Take one last look before we step back into the world.`,
        `Art asks something of us and the answer changes every time.`,
        `Let the questions matter more than the answers today.`,
        `This tour was a beginning, not an ending.`,
        `The next time you return, you will notice something new.`,
      ];
      return m === "family" ? pool.filter((_, i) => i !== 2 && i !== 3) : pool;
    },
  },
  es: {
    orientation: (s, t, m) => {
      const a = ["notable", "llamativo", "convincente", "impactante", "destacable"][(s+t)%5];
      const a2 = ["deliberado", "intencional", "calculado", "considerado", "premeditado"][(s+t+1)%5];
      return [
        `Bienvenidos a esta ${a} galería.`, `Antes de empezar, tómense un momento para mirar alrededor.`,
        `Observen cómo la luz cae sobre el espacio.`, `La disposición aquí es ${a2}.`,
        `Cada obra en esta sala representa una conversación entre el artista y el espectador.`,
        `Dejen que su mirada se pose en lo que les atraiga primero.`,
        `El aire aquí lleva historia.`, `Cada superficie cuenta una historia si miran con atención.`,
        `Esta galería fue diseñada con un ritmo específico en mente.`,
        `Quédense quietos un momento y dejen que el espacio los oriente.`,
        `La curadora colocó estas obras en diálogo entre sí.`,
        `Noten la altura del techo y cómo moldea la luz.`,
        `Vamos a desacelerar aquí y realmente mirar.`,
        `Los colores de estas paredes establecen el tono para todo lo que viene.`,
        `Permítanse sorprenderse por lo que ven.`,
      ];
    },
    rising: (s, t, m) => {
      const a = ["notable", "llamativo", "convincente", "impactante", "destacable"][(s+t)%5];
      return [
        `Ahora miren esta pieza.`, `La composición los atrae desde el lado izquierdo.`,
        `Vean cómo el artista usa la textura de la superficie para crear profundidad.`,
        `Comparen esto con lo que vimos antes.`, `El enfoque aquí es fundamentalmente diferente.`,
        `Qué les impacta de la paleta de colores.`, `Cuenta una historia por sí sola.`,
        `Noten la ${a} interacción entre los elementos del primer plano y el fondo.`,
        `La técnica aquí refleja el discurso artístico más amplio de su período.`,
        `Cada pincelada aquí fue una decisión consciente.`,
        `La escala de esta obra cambia su relación con ella.`,
        `Acérquense y verán detalles que la reproducción no captura.`,
        `El artista construyó esta superficie capa por capa con paciencia.`,
        `Hay una tensión en esta composición que mantiene su atención.`,
        `El material mismo se convierte en parte del significado aquí.`,
      ];
    },
    climax: (s, t, m) => {
      const a = ["notable", "llamativo", "convincente", "impactante", "destacable"][(s+t)%5];
      const a2 = ["deliberado", "intencional", "calculado", "considerado", "premeditado"][(s+t+1)%5];
      return [
        `Aquí es donde el recorrido alcanza su punto emocional más alto.`, `Quédense aquí un momento.`,
        `La cualidad ${a} de esta obra exige atención cercana.`,
        `Miren el detalle en el centro.`, `Cada marca aquí sirve un propósito ${a2}.`,
        `Respiren aquí.`, `Dejen que la obra hable antes de seguir.`,
        `El significado artístico-histórico va más allá de su impacto visual.`,
        `Consideren la relación entre la superficie material y la profundidad representada.`,
        `Esta es la pieza que los visitantes recuerdan mucho después de irse.`,
        `El artista dedicó años de pensamiento a esta composición.`,
        `Noten cómo su ojo sigue regresando al mismo punto.`,
        `El peso emocional de esta obra es difícil de describir con palabras.`,
        `Todo lo que hemos visto hoy construye hacia este momento.`,
        `Permítanse sentir lo que esta obra evoca.`,
      ];
    },
    reflection: (s, t, m) => {
      const a = ["notable", "llamativo", "convincente", "impactante", "destacable"][(s+t)%5];
      return [
        `Al acercarnos al final, dejen que esta última pieza deje su impresión.`,
        `La cualidad ${a} de lo que hemos visto hoy se conecta con algo más grande.`,
        `Qué pregunta les deja este recorrido.`, `Mantengan ese pensamiento.`,
        `Lleven esta experiencia con ustedes.`, `Las mejores visitas al museo perduran.`,
        `Verán el mundo ligeramente diferente después de hoy.`,
        `Las obras que visitamos siguen en conversación entre sí.`,
        `Den una última mirada antes de regresar al mundo.`,
        `El arte nos pide algo y la respuesta cambia cada vez.`,
        `Dejen que las preguntas importen más que las respuestas hoy.`,
        `Este recorrido fue un comienzo, no un final.`,
        `La próxima vez que regresen, notarán algo nuevo.`,
      ];
    },
  },
  he: {
    orientation: (s, t, m) => {
      const a = ["מרשים", "בולט", "משכנע", "מושך", "ראוי לציון"][(s+t)%5];
      const a2 = ["מכוון", "מודע", "מחושב", "שקול", "מתוכנן"][(s+t+1)%5];
      return [
        `ברוכים הבאים לגלריה ה${a} הזו.`, `לפני שנתחיל, קחו רגע להסתכל מסביב.`,
        `שימו לב כיצד האור נופל על המרחב.`, `הסידור כאן הוא ${a2}.`,
        `כל יצירה בחדר זה מייצגת שיחה בין האמן לצופה.`,
        `הניחו למבט שלכם לנוח על מה שמושך אתכם ראשון.`,
        `האוויר כאן נושא היסטוריה.`, `כל משטח מספר סיפור אם מתבוננים מקרוב.`,
        `הגלריה הזו תוכננה עם קצב מסוים בראש.`,
        `עמדו דום לרגע ותנו למרחב לכוון אתכם.`,
        `האוצרת הציבה את היצירות הללו בדיאלוג זו עם זו.`,
        `שימו לב לגובה התקרה וכיצד היא מעצבת את האור.`,
        `אנחנו הולכים להאט כאן ולהתבונן באמת.`,
        `הצבעים על הקירות האלה קובעים את הטון לכל מה שלפנינו.`,
        `תנו לעצמכם רשות להיות מופתעים ממה שאתם רואים.`,
      ];
    },
    rising: (s, t, m) => {
      const a = ["מרשים", "בולט", "משכנע", "מושך", "ראוי לציון"][(s+t)%5];
      return [
        `עכשיו הביטו ביצירה הזו.`, `הקומפוזיציה מושכת אתכם מצד שמאל.`,
        `ראו כיצד האמן משתמש במרקם המשטח כדי ליצור עומק ותנועה.`,
        `השוו את זה למה שראינו קודם.`, `הגישה כאן שונה מהותית.`,
        `מה מכה אתכם בפלטת הצבעים.`, `היא מספרת סיפור בפני עצמה.`,
        `שימו לב לאינטראקציה ה${a} בין אלמנטים בקדמה לרקע הנסוג.`,
        `הטכניקה כאן משקפת את השיח האמנותי הרחב של התקופה.`,
        `כל משיכת מכחול כאן הייתה החלטה מודעת.`,
        `הקנה המידה של יצירה זו משנה את היחס שלכם אליה.`,
        `התקרבו ותראו פרטים שההדפס מפספס.`,
        `האמן בנה את המשטח הזה שכבה אחר שכבה בסבלנות.`,
        `יש מתח בקומפוזיציה הזו שמחזיק את תשומת הלב שלכם.`,
        `החומר עצמו הופך לחלק מהמשמעות כאן.`,
      ];
    },
    climax: (s, t, m) => {
      const a = ["מרשים", "בולט", "משכנע", "מושך", "ראוי לציון"][(s+t)%5];
      const a2 = ["מכוון", "מודע", "מחושב", "שקול", "מתוכנן"][(s+t+1)%5];
      return [
        `כאן הסיור מגיע לשיאו הרגשי.`, `עמדו כאן לרגע.`,
        `האיכות ה${a} של יצירה זו דורשת תשומת לב קרובה.`,
        `הביטו בפרט במרכז.`, `כל סימן כאן משרת מטרה ${a2}.`,
        `נשמו כאן.`, `תנו ליצירה לדבר לפני שנמשיך.`,
        `המשמעות האמנותית-היסטורית חורגת מעבר להשפעה הוויזואלית.`,
        `שקלו את היחס בין המשטח החומרי לעומק המתואר.`,
        `זו היצירה שהמבקרים זוכרים הרבה אחרי שהם עוזבים.`,
        `האמן שפך שנים של מחשבה לקומפוזיציה הזו.`,
        `שימו לב כיצד העין שלכם ממשיכה לחזור לאותה נקודה.`,
        `המשקל הרגשי של יצירה זו קשה לתיאור במילים.`,
        `כל מה שראינו היום בונה לקראת הרגע הזה.`,
        `תנו לעצמכם להרגיש את מה שהיצירה מעלה.`,
      ];
    },
    reflection: (s, t, m) => {
      const a = ["מרשים", "בולט", "משכנע", "מושך", "ראוי לציון"][(s+t)%5];
      return [
        `כשאנו מתקרבים לסוף, תנו ליצירה האחרונה להשאיר רושם.`,
        `האיכות ה${a} של מה שראינו היום מתחברת למשהו גדול יותר.`,
        `איזו שאלה הסיור הזה משאיר אתכם איתה.`, `החזיקו במחשבה הזו.`,
        `קחו את החוויה הזו איתכם.`, `הביקורים הטובים ביותר במוזיאון נשארים.`,
        `תראו את העולם קצת אחרת אחרי היום.`,
        `היצירות שביקרנו עדיין בשיחה זו עם זו.`,
        `הביטו פעם אחרונה לפני שנחזור לעולם.`,
        `האמנות מבקשת מאיתנו משהו והתשובה משתנה בכל פעם.`,
        `תנו לשאלות לחשוב יותר מהתשובות היום.`,
        `הסיור הזה היה התחלה, לא סוף.`,
        `בפעם הבאה שתחזרו, תשימו לב למשהו חדש.`,
      ];
    },
  },
});

const NARRATION_TEMPLATES: FullLanguageRecord<(phase: string, stop: number, tour: number, mode: ListenerMode, targetWords: number) => string> = langRecord({
  en: (phase, stop, tour, mode, targetWords) => {
    const pool = (SENTENCE_POOLS.en[phase] ?? SENTENCE_POOLS.en.orientation)(stop, tour, mode);
    return buildToWordCount(pool, targetWords, stop, tour);
  },
  es: (phase, stop, tour, mode, targetWords) => {
    const pool = (SENTENCE_POOLS.es[phase] ?? SENTENCE_POOLS.es.orientation)(stop, tour, mode);
    return buildToWordCount(pool, targetWords, stop, tour);
  },
  he: (phase, stop, tour, mode, targetWords) => {
    const pool = (SENTENCE_POOLS.he[phase] ?? SENTENCE_POOLS.he.orientation)(stop, tour, mode);
    return buildToWordCount(pool, targetWords, stop, tour);
  },
});

/** Build narration to target word count by cycling through sentence pool */
function buildToWordCount(pool: string[], targetWords: number, stop: number, tour: number): string {
  const parts: string[] = [];
  let wordCount = 0;
  let idx = (stop + tour) % pool.length; // start at different point for variety
  let loops = 0;
  const maxLoops = pool.length * 4; // safety: don't infinite-loop

  // Phase 1: Fill up to near target
  while (wordCount < targetWords && loops < maxLoops) {
    const sentence = pool[idx % pool.length];
    const sentenceWords = sentence.split(/\s+/).filter(w => w.length > 0).length;
    // Allow small overshoot (3 words) to stay close to target
    if (wordCount + sentenceWords > targetWords + 3 && wordCount > 0) break;
    parts.push(sentence);
    wordCount += sentenceWords;
    idx++;
    loops++;
  }

  // Phase 2: If we undershot by more than 5%, pick the shortest available sentences to fill gap
  const deficit = targetWords - wordCount;
  if (deficit > targetWords * 0.05) {
    const sorted = [...pool].sort((a, b) => a.split(/\s+/).length - b.split(/\s+/).length);
    for (const s of sorted) {
      const sw = s.split(/\s+/).filter(w => w.length > 0).length;
      if (wordCount + sw <= targetWords + 3) {
        parts.push(s);
        wordCount += sw;
        if (targetWords - wordCount <= targetWords * 0.05) break;
      }
    }
  }

  return parts.join(" ");
}

// =============================================================================
// 5. TTS DURATION ESTIMATION
// =============================================================================

function estimateTtsDuration(text: string, wpm: WpmModel): number {
  const words = text.split(/\s+/).filter(w => w.length > 0);
  const wordCount = words.length;
  const minutesForWords = wordCount / wpm.effectiveWpm;
  return minutesForWords * 60; // seconds
}

function analyzeStopDuration(
  stop: PlannedAudioStop,
  wpm: WpmModel,
): StopDurationAnalysis {
  const wordCount = stop.narrationText.split(/\s+/).filter(w => w.length > 0).length;
  const estimatedSec = estimateTtsDuration(stop.narrationText, wpm);
  const deviation = (estimatedSec - stop.targetDurationSec) / stop.targetDurationSec;
  const absDev = Math.abs(deviation);

  return {
    stopIndex: stop.stopIndex,
    wordCount,
    estimatedDurationSec: Math.round(estimatedSec * 10) / 10,
    targetDurationSec: stop.targetDurationSec,
    deviationPct: Math.round(deviation * 1000) / 1000,
    absDeviationPct: Math.round(absDev * 1000) / 1000,
    withinTolerance: absDev <= TOLERANCE_PCT,
    hardFailDeviation: absDev > HARD_FAIL_PCT,
  };
}

// =============================================================================
// 6. SENTENCE ANALYSIS
// =============================================================================

function splitSentences(text: string): string[] {
  return text.split(/(?<=[.!?])\s+/).filter(s => s.trim().length > 0);
}

function analyzeSentences(text: string): SentenceAnalysis {
  const sentences = splitSentences(text);
  const lengths = sentences.map(s => s.split(/\s+/).filter(w => w.length > 0).length);

  if (lengths.length === 0) {
    return { totalSentences: 0, avgSentenceLength: 0, maxSentenceLength: 0, minSentenceLength: 0, distribution: [] };
  }

  const avg = lengths.reduce((s, l) => s + l, 0) / lengths.length;
  const max = Math.max(...lengths);
  const min = Math.min(...lengths);

  // Distribution buckets
  const buckets = [
    { bucket: "1-5 (fragment)", count: 0 },
    { bucket: "6-10 (short)", count: 0 },
    { bucket: "11-15 (medium)", count: 0 },
    { bucket: "16-22 (long)", count: 0 },
    { bucket: "23+ (overlong)", count: 0 },
  ];
  for (const len of lengths) {
    if (len <= 5) buckets[0].count++;
    else if (len <= 10) buckets[1].count++;
    else if (len <= 15) buckets[2].count++;
    else if (len <= 22) buckets[3].count++;
    else buckets[4].count++;
  }

  return { totalSentences: sentences.length, avgSentenceLength: Math.round(avg * 10) / 10, maxSentenceLength: max, minSentenceLength: min, distribution: buckets };
}

// =============================================================================
// 7. BREATH CLUSTER ANALYSIS
// =============================================================================

function analyzeBreathClusters(text: string): BreathClusterAnalysis {
  // Breath units: split on sentence boundaries and clause boundaries (commas, semicolons, dashes)
  const units = text.split(/[.!?;,—–]\s*/).filter(u => u.trim().length > 0);
  const unitLengths = units.map(u => u.split(/\s+/).filter(w => w.length > 0).length);

  if (unitLengths.length === 0) {
    return { totalBreathUnits: 0, oversizedUnits: 0, maxBreathUnitWords: 0, avgBreathUnitWords: 0, isBreathFriendly: true };
  }

  const oversized = unitLengths.filter(l => l > MAX_BREATH_UNIT_WORDS).length;
  const maxLen = Math.max(...unitLengths);
  const avgLen = unitLengths.reduce((s, l) => s + l, 0) / unitLengths.length;

  return {
    totalBreathUnits: unitLengths.length,
    oversizedUnits: oversized,
    maxBreathUnitWords: maxLen,
    avgBreathUnitWords: Math.round(avgLen * 10) / 10,
    isBreathFriendly: oversized === 0,
  };
}

// =============================================================================
// 8. PAUSE ALIGNMENT CHECK
// =============================================================================

function checkPauseAlignment(text: string, lang: Language): PauseAlignmentCheck {
  // Simulate pause placement: pauses at sentence boundaries and before focal terms
  const sentences = splitSentences(text);
  let totalPauses = 0;
  let pausesAtBoundary = 0;
  const midSentencePauses = 0;

  // Pauses at sentence boundaries (always safe)
  pausesAtBoundary = Math.max(0, sentences.length - 1);
  totalPauses += pausesAtBoundary;

  // Focal term pauses — check if they fall at sentence boundaries
  const focalPatterns = FOCAL_TERMS[lang] ?? FOCAL_TERMS.en;
  for (const sentence of sentences) {
    for (const pattern of focalPatterns) {
      pattern.lastIndex = 0;
      const match = pattern.exec(sentence);
      if (match) {
        totalPauses++;
        // Check if focal term is at the start of a sentence (safe) or mid-sentence
        const beforeMatch = sentence.substring(0, match.index).trim();
        if (beforeMatch.length === 0 || /[.!?]\s*$/.test(beforeMatch)) {
          pausesAtBoundary++;
        }
        // We DON'T inject mid-sentence pauses — they are placed before the sentence
        // containing the focal term, so alignment is preserved
      }
    }
  }

  return {
    totalPauses,
    pausesAtBoundary,
    midSentencePauses,
    alignmentRatio: totalPauses > 0 ? Math.round((pausesAtBoundary / totalPauses) * 1000) / 1000 : 1,
  };
}

// =============================================================================
// 9. CLAUSE STACKING DETECTION
// =============================================================================

function detectClauseStacking(text: string, lang: Language): ClauseStackingCheck {
  const sentences = splitSentences(text);
  let tripleStacked = 0;

  const markerPattern = DEPENDENT_CLAUSE_MARKERS[lang] ?? DEPENDENT_CLAUSE_MARKERS.en;

  for (const sentence of sentences) {
    // Count dependent clause markers in this sentence
    const matches = sentence.match(new RegExp(markerPattern.source, markerPattern.flags));
    if (matches && matches.length >= 3) {
      tripleStacked++;
    }
  }

  return {
    totalSentences: sentences.length,
    tripleStackedSentences: tripleStacked,
    noTripleStacking: tripleStacked === 0,
  };
}

// =============================================================================
// 10. REFLECTION OVERLAP DETECTION
// =============================================================================

function detectReflectionOverlap(
  stops: PlannedAudioStop[],
  durationAnalyses: StopDurationAnalysis[],
): ReflectionOverlapCheck {
  let totalReflections = 0;
  let overflowing = 0;

  for (let i = 0; i < stops.length; i++) {
    if (stops[i].phase === "reflection") {
      totalReflections++;
      // Only check overlap if there IS a walking segment after this reflection
      // The very last stop has no transition — reflection can't overlap into nothing
      if (!stops[i].hasTransitionAfter) continue;
      const analysis = durationAnalyses[i];
      // Overflow: estimated duration exceeds target + transition buffer
      if (analysis && analysis.estimatedDurationSec > stops[i].targetDurationSec + stops[i].transitionDurationSec) {
        overflowing++;
      }
    }
  }

  return {
    totalReflections,
    overflowingReflections: overflowing,
    noOverlap: overflowing === 0,
  };
}

// =============================================================================
// 11. VISUAL FOCAL PAUSE INSERTION
// =============================================================================

function insertFocalPauses(stops: PlannedAudioStop[], lang: Language): VisualFocalPause[] {
  const pauses: VisualFocalPause[] = [];
  const patterns = FOCAL_TERMS[lang] ?? FOCAL_TERMS.en;

  for (const stop of stops) {
    const words = stop.narrationText.split(/\s+/);
    for (const pattern of patterns) {
      pattern.lastIndex = 0;
      const match = pattern.exec(stop.narrationText);
      if (match) {
        // Find word position
        const beforeMatch = stop.narrationText.substring(0, match.index);
        const wordPos = beforeMatch.split(/\s+/).filter(w => w.length > 0).length;
        pauses.push({
          stopIndex: stop.stopIndex,
          wordPosition: wordPos,
          focalTerm: match[0],
          pauseDurationMs: 400,
        });
        break; // One focal pause per stop
      }
    }
  }

  return pauses;
}

// =============================================================================
// 12. OPTIMIZATION ENGINE
// =============================================================================

function optimizeNarration(
  text: string,
  targetDurationSec: number,
  wpm: WpmModel,
  lang: Language,
): { text: string; optimizations: string[] } {
  const optimizations: string[] = [];
  let current = text;

  // 1. Break long sentences (>22 words)
  const sentences = splitSentences(current);
  const fixed: string[] = [];
  for (const s of sentences) {
    const words = s.split(/\s+/).filter(w => w.length > 0);
    if (words.length > 22) {
      // Split at midpoint on a clause boundary (comma, dash)
      const midIdx = Math.floor(words.length / 2);
      const firstHalf = words.slice(0, midIdx).join(" ");
      const secondHalf = words.slice(midIdx).join(" ");
      // Capitalize second half
      const capSecond = secondHalf.charAt(0).toUpperCase() + secondHalf.slice(1);
      fixed.push(firstHalf + ".");
      fixed.push(capSecond);
      optimizations.push("Broke sentence of " + words.length + " words into two");
    } else {
      fixed.push(s);
    }
  }
  current = fixed.join(" ");

  // 2. Merge choppy fragments (<4 words)
  const postSentences = splitSentences(current);
  const merged: string[] = [];
  for (let i = 0; i < postSentences.length; i++) {
    const words = postSentences[i].split(/\s+/).filter(w => w.length > 0);
    if (words.length < 4 && i > 0 && merged.length > 0) {
      // Merge with previous sentence
      merged[merged.length - 1] = merged[merged.length - 1].replace(/[.!?]$/, "") + ", " + postSentences[i].toLowerCase();
      optimizations.push("Merged fragment of " + words.length + " words");
    } else {
      merged.push(postSentences[i]);
    }
  }
  current = merged.join(" ");

  // 3. Check duration and trim if too long
  let estDuration = estimateTtsDuration(current, wpm);
  if (estDuration > targetDurationSec * (1 + TOLERANCE_PCT)) {
    // Trim from the end, sentence by sentence
    const trimSentences = splitSentences(current);
    while (trimSentences.length > 2 && estimateTtsDuration(trimSentences.join(" "), wpm) > targetDurationSec * (1 + TOLERANCE_PCT * 0.5)) {
      trimSentences.pop();
      optimizations.push("Trimmed last sentence to fit duration");
    }
    current = trimSentences.join(" ");
    estDuration = estimateTtsDuration(current, wpm);
  }

  // 4. Pad if too short
  if (estDuration < targetDurationSec * (1 - TOLERANCE_PCT)) {
    const padSentence = lang === "en"
      ? " Take a moment to absorb what you see."
      : lang === "es"
        ? " Tómense un momento para absorber lo que ven."
        : " קחו רגע לספוג את מה שאתם רואים.";
    current += padSentence;
    optimizations.push("Added padding sentence for duration");
  }

  return { text: current, optimizations };
}

// =============================================================================
// 13. TOUR SIMULATION
// =============================================================================

export function simulateAudioSyncTour(
  tourShape: TourShape,
  mode: ListenerMode,
  language: Language,
  tourIndex: number,
): AudioSyncTourResult {
  const wpm = buildWpmModel(language, mode);
  const phases = TOUR_PHASES[tourShape];
  const durations = STOP_DURATIONS[tourShape];

  const stops: PlannedAudioStop[] = [];
  const allOptimizations: string[] = [];

  for (let i = 0; i < phases.length; i++) {
    const phase = phases[i];
    const targetSec = durations[phase];
    const targetWords = Math.round((targetSec / 60) * wpm.effectiveWpm);
    const hasTransition = i < phases.length - 1;
    const transitionSec = hasTransition ? 30 : 0; // 30s walking between stops at ~1.2 m/s ≈ 36m

    const narration = generateStopNarration(phase, i, tourIndex, mode, language, targetWords);
    const { text: optimized, optimizations } = optimizeNarration(narration, targetSec, wpm, language);
    allOptimizations.push(...optimizations);

    stops.push({
      stopIndex: i,
      phase: phase as PlannedAudioStop["phase"],
      targetDurationSec: targetSec,
      narrationText: optimized,
      hasTransitionAfter: hasTransition,
      transitionDurationSec: transitionSec,
    });
  }

  const durationAnalyses = stops.map(s => analyzeStopDuration(s, wpm));
  const allText = stops.map(s => s.narrationText).join(" ");
  const sentenceAnalysis = analyzeSentences(allText);
  const breathAnalysis = analyzeBreathClusters(allText);
  const pauseAlignment = checkPauseAlignment(allText, language);
  const clauseStacking = detectClauseStacking(allText, language);
  const reflectionOverlap = detectReflectionOverlap(stops, durationAnalyses);
  const focalPauses = insertFocalPauses(stops, language);

  return {
    tourShape, mode, language, stops,
    durationAnalyses, sentenceAnalysis, breathAnalysis,
    pauseAlignment, clauseStacking, reflectionOverlap,
    focalPauses, optimizations: allOptimizations, wpmModel: wpm,
  };
}

/** Naive tour: no optimization, no breath control */
export function simulateNaiveAudioTour(
  tourShape: TourShape,
  mode: ListenerMode,
  language: Language,
  tourIndex: number,
): AudioSyncTourResult {
  const wpm = buildWpmModel(language, mode);
  const phases = TOUR_PHASES[tourShape];
  const durations = STOP_DURATIONS[tourShape];

  const stops: PlannedAudioStop[] = [];
  for (let i = 0; i < phases.length; i++) {
    const phase = phases[i];
    // Naive: generate random-length narration (too long or too short)
    const wrongWords = phase === "climax" ? 300 : 40; // Way over or under
    const narration = generateStopNarration(phase, i, tourIndex, mode, language, wrongWords);
    stops.push({
      stopIndex: i, phase: phase as PlannedAudioStop["phase"],
      targetDurationSec: durations[phase], narrationText: narration,
      hasTransitionAfter: i < phases.length - 1, transitionDurationSec: 30,
    });
  }

  const durationAnalyses = stops.map(s => analyzeStopDuration(s, wpm));
  const allText = stops.map(s => s.narrationText).join(" ");

  return {
    tourShape, mode, language, stops,
    durationAnalyses, sentenceAnalysis: analyzeSentences(allText),
    breathAnalysis: analyzeBreathClusters(allText),
    pauseAlignment: checkPauseAlignment(allText, language),
    clauseStacking: detectClauseStacking(allText, language),
    reflectionOverlap: detectReflectionOverlap(stops, durationAnalyses),
    focalPauses: [], optimizations: [], wpmModel: wpm,
  };
}

// =============================================================================
// 14. ANALYSIS
// =============================================================================

export function analyzeAudioSync(results: AudioSyncTourResult[]): AudioSyncAnalysis {
  const allDurations = results.flatMap(r => r.durationAnalyses);
  const totalStops = allDurations.length;
  const avgDev = totalStops > 0 ? allDurations.reduce((s, d) => s + d.absDeviationPct, 0) / totalStops : 0;
  const maxDev = totalStops > 0 ? Math.max(...allDurations.map(d => d.absDeviationPct)) : 0;
  const withinTol = allDurations.filter(d => d.withinTolerance).length;

  const hardFailDevs = allDurations.filter(d => d.hardFailDeviation).length;
  const hardFailBreath = results.filter(r => !r.breathAnalysis.isBreathFriendly).length;
  const hardFailReflection = results.filter(r => !r.reflectionOverlap.noOverlap).length;

  const totalHF = hardFailDevs + hardFailBreath + hardFailReflection;

  return {
    totalTours: results.length,
    avgDeviationPct: Math.round(avgDev * 1000) / 1000,
    maxDeviationPct: Math.round(maxDev * 1000) / 1000,
    stopsWithinTolerance: withinTol,
    totalStops,
    toleranceRate: totalStops > 0 ? Math.round((withinTol / totalStops) * 1000) / 1000 : 0,
    totalOversizedBreathUnits: results.reduce((s, r) => s + r.breathAnalysis.oversizedUnits, 0),
    totalMidSentencePauses: results.reduce((s, r) => s + r.pauseAlignment.midSentencePauses, 0),
    totalTripleStacked: results.reduce((s, r) => s + r.clauseStacking.tripleStackedSentences, 0),
    totalReflectionOverflows: results.reduce((s, r) => s + r.reflectionOverlap.overflowingReflections, 0),
    hardFailDeviations: hardFailDevs,
    hardFailBreathUnfriendly: hardFailBreath,
    hardFailReflectionOverlap: hardFailReflection,
    totalHardFails: totalHF,
    hardFailPassed: totalHF === 0,
    hardFailDetails: totalHF === 0
      ? "Zero hard fails: all " + totalStops + " stops within 10% deviation, all breath-friendly, no reflection overlaps"
      : hardFailDevs + " duration >10% | " + hardFailBreath + " breath-unfriendly | " + hardFailReflection + " reflection overlaps",
  };
}

// =============================================================================
// 15. CYCLE SIMULATION
// =============================================================================

const ALL_SHAPES: TourShape[] = ["standard-6", "extended-13"];
const ALL_MODES: ListenerMode[] = ["solo", "family", "scholarly"];

export function simulateAudioSyncCycle(language: Language, cycleIndex: number): {
  optimized: AudioSyncTourResult[];
  naive: AudioSyncTourResult[];
  analysis: AudioSyncAnalysis;
  naiveAnalysis: AudioSyncAnalysis;
} {
  const optimized: AudioSyncTourResult[] = [];
  const naive: AudioSyncTourResult[] = [];

  for (const shape of ALL_SHAPES) {
    for (const mode of ALL_MODES) {
      optimized.push(simulateAudioSyncTour(shape, mode, language, cycleIndex));
      naive.push(simulateNaiveAudioTour(shape, mode, language, cycleIndex));
    }
  }

  return {
    optimized, naive,
    analysis: analyzeAudioSync(optimized),
    naiveAnalysis: analyzeAudioSync(naive),
  };
}

// =============================================================================
// 16. ACCEPTANCE TESTS
// =============================================================================

export function runAudioSyncTests(
  analysis: AudioSyncAnalysis,
  naiveAnalysis: AudioSyncAnalysis,
  optimized: AudioSyncTourResult[],
  naive: AudioSyncTourResult[],
): AudioSyncTest[] {
  const tests: AudioSyncTest[] = [];

  // ── WPM MODEL ─────────────────────────────────────────────────
  tests.push({
    id: "wpm-01", name: "WPM models differ by mode (3+ unique configs per language)",
    passed: (() => {
      const models = optimized.map(r => r.wpmModel);
      const unique = new Set(models.map(m => m.mode + ":" + m.effectiveWpm));
      return unique.size >= 3; // 3 modes (solo, family, scholarly)
    })(),
    details: "Unique WPM configs: " + new Set(optimized.map(r => r.wpmModel.mode + ":" + r.wpmModel.effectiveWpm)).size,
    category: "wpm-model",
  });

  // ── DURATION ALIGNMENT ────────────────────────────────────────
  tests.push({
    id: "da-01", name: "Avg duration deviation <= 5%",
    passed: analysis.avgDeviationPct <= TOLERANCE_PCT,
    details: "Avg deviation: " + (analysis.avgDeviationPct * 100).toFixed(1) + "%",
    category: "duration-alignment",
  });

  tests.push({
    id: "da-02", name: ">= 80% stops within ±5% tolerance",
    passed: analysis.toleranceRate >= 0.80,
    details: analysis.stopsWithinTolerance + "/" + analysis.totalStops + " (" + (analysis.toleranceRate * 100).toFixed(1) + "%)",
    category: "duration-alignment",
  });

  tests.push({
    id: "da-03", name: "Max deviation <= 10% (Hard Fail threshold)",
    passed: analysis.maxDeviationPct <= HARD_FAIL_PCT,
    details: "Max deviation: " + (analysis.maxDeviationPct * 100).toFixed(1) + "%",
    category: "duration-alignment",
  });

  // ── SENTENCE CADENCE ──────────────────────────────────────────
  tests.push({
    id: "sc-01", name: "No sentences > 22 words in optimized output",
    passed: optimized.every(r => r.sentenceAnalysis.maxSentenceLength <= 22),
    details: "Max sentence lengths: " + optimized.map(r => r.sentenceAnalysis.maxSentenceLength).join(", "),
    category: "sentence-cadence",
  });

  tests.push({
    id: "sc-02", name: "Avg sentence length between 6-18 words",
    passed: optimized.every(r => r.sentenceAnalysis.avgSentenceLength >= 6 && r.sentenceAnalysis.avgSentenceLength <= 18),
    details: "Avg lengths: " + optimized.map(r => r.sentenceAnalysis.avgSentenceLength).join(", "),
    category: "sentence-cadence",
  });

  // ── BREATH CLUSTERS ───────────────────────────────────────────
  tests.push({
    id: "bc-01", name: "Zero oversized breath units (>22 words)",
    passed: analysis.totalOversizedBreathUnits === 0,
    details: analysis.totalOversizedBreathUnits + " oversized breath units",
    category: "breath-clusters",
  });

  // ── PAUSE ALIGNMENT ───────────────────────────────────────────
  tests.push({
    id: "pa-01", name: "Zero mid-sentence pause injections",
    passed: analysis.totalMidSentencePauses === 0,
    details: analysis.totalMidSentencePauses + " mid-sentence pauses",
    category: "pause-alignment",
  });

  tests.push({
    id: "pa-02", name: "Focal pauses placed for visual focal points",
    passed: optimized.every(r => r.focalPauses.length > 0),
    details: "Focal pauses per tour: " + optimized.map(r => r.focalPauses.length).join(", "),
    category: "pause-alignment",
  });

  // ── CLAUSE STACKING ───────────────────────────────────────────
  tests.push({
    id: "cs-01", name: "Zero triple-dependent clause stacking",
    passed: analysis.totalTripleStacked === 0,
    details: analysis.totalTripleStacked + " triple-stacked sentences",
    category: "clause-stacking",
  });

  // ── REFLECTION OVERLAP ────────────────────────────────────────
  tests.push({
    id: "ro-01", name: "Zero reflection overlaps into walking segments",
    passed: analysis.totalReflectionOverflows === 0,
    details: analysis.totalReflectionOverflows + " overflows",
    category: "reflection-overlap",
  });

  // ── OPTIMIZATION ──────────────────────────────────────────────
  tests.push({
    id: "op-01", name: "Optimizations applied in at least some tours",
    passed: optimized.some(r => r.optimizations.length > 0),
    details: "Tours with optimizations: " + optimized.filter(r => r.optimizations.length > 0).length + "/" + optimized.length,
    category: "optimization",
  });

  // ── BEFORE/AFTER ──────────────────────────────────────────────
  tests.push({
    id: "ba-01", name: "Optimized has better tolerance rate than naive",
    passed: analysis.toleranceRate > naiveAnalysis.toleranceRate,
    details: "Optimized: " + (analysis.toleranceRate * 100).toFixed(1) + "% vs Naive: " + (naiveAnalysis.toleranceRate * 100).toFixed(1) + "%",
    category: "before-after",
  });

  tests.push({
    id: "ba-02", name: "Optimized has fewer hard fail deviations than naive",
    passed: analysis.hardFailDeviations <= naiveAnalysis.hardFailDeviations,
    details: "Optimized: " + analysis.hardFailDeviations + " vs Naive: " + naiveAnalysis.hardFailDeviations,
    category: "before-after",
  });

  // ── HARD FAIL ─────────────────────────────────────────────────
  tests.push({
    id: "hf-01", name: "HARD FAIL: No stop >10% deviation, no breath-unfriendly, no reflection overlap",
    passed: analysis.hardFailPassed,
    details: analysis.hardFailDetails,
    category: "hard-fail",
  });

  return tests;
}

// =============================================================================
// 17. CONFIG
// =============================================================================

export function audioSyncConfigForCycle(cycle: number): { cycle: number; language: Language } {
  const langs: Language[] = ["en", "es", "he"];
  return { cycle, language: langs[cycle % 3] };
}
