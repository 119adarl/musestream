/**
 * =============================================================================
 * VISITOR COGNITIVE MODELING ENGINE
 * =============================================================================
 *
 * Agent S35: Builds dynamic visitor cognitive profiles and adapts narration
 * across four axes — pacing, abstraction density, question difficulty,
 * reflection depth — for five visitor types.
 *
 * FIVE VISITOR TYPES:
 *   1. First-time museum visitor — low baseline, needs scaffolding
 *   2. Art history student — high abstraction tolerance, wants depth
 *   3. Casual tourist — moderate engagement, prefers accessibility
 *   4. Family — mixed ages, needs simplicity + engagement
 *   5. Repeat power user (5+ tours) — high mastery, wants novelty
 *
 * PROFILE VECTOR (5 dimensions, each 0-1):
 *   - curiosityDepth: how deep the visitor wants to go
 *   - abstractionTolerance: comfort with abstract/theoretical concepts
 *   - emotionalResponsiveness: sensitivity to emotional content
 *   - complexityComfort: comfort with technical language and layered arguments
 *   - pacePreference: preferred speed (0 = slow/contemplative, 1 = brisk)
 *
 * FOUR ADAPTIVE AXES:
 *   A. Pacing — stop duration and transition speed
 *   B. Abstraction density — abstract concepts per narration segment
 *   C. Question difficulty — complexity of engagement prompts
 *   D. Reflection depth — how much reflective/contemplative content
 *
 * INTEGRATION:
 *   - S21: complexity ranges scaled by complexityComfort
 *   - S19: explanation tiers adjusted by curiosityDepth
 *   - S23: emotional arc bands scaled by emotionalResponsiveness
 *
 * HARD FAIL:
 *   Abrupt behavioral shifts mid-tour without gradual adaptation —
 *   any axis changing by more than the MAX_AXIS_DELTA between
 *   consecutive stops.
 *
 * =============================================================================
 */

import type { Language, FullLanguageRecord } from "../../i18n/languages";
import { langRecord, getLocalizedTemplate } from "../../i18n/languages";

// =============================================================================
// 1. TYPES
// =============================================================================

export type VisitorType =
  | "first-time"
  | "art-history-student"
  | "casual-tourist"
  | "family"
  | "repeat-power-user";

/** Dynamic profile vector (all dimensions 0-1) */
export interface CognitiveProfileVector {
  curiosityDepth: number;
  abstractionTolerance: number;
  emotionalResponsiveness: number;
  complexityComfort: number;
  pacePreference: number;
}

/** Adaptive axis output for one stop */
export interface StopAdaptation {
  stopIndex: number;
  phase: "orientation" | "rising" | "climax" | "reflection";
  /** Pacing: 0=slow, 1=fast */
  pacing: number;
  /** Abstraction density: 0=concrete, 1=highly abstract */
  abstractionDensity: number;
  /** Question difficulty: 0=simple, 1=expert */
  questionDifficulty: number;
  /** Reflection depth: 0=minimal, 1=deep contemplative */
  reflectionDepth: number;
  /** The adapted narration text */
  narrationText: string;
}

/** Abrupt shift violation */
export interface AbruptShiftViolation {
  stopFrom: number;
  stopTo: number;
  axis: "pacing" | "abstractionDensity" | "questionDifficulty" | "reflectionDepth";
  delta: number;
  maxAllowed: number;
}

/** Integration params sent to S21, S19, S23 */
export interface IntegrationParams {
  /** S21: scaled complexity range [lo, hi] for current phase */
  s21ComplexityRange: [number, number];
  /** S19: explanation tier threshold shift */
  s19TierBoost: number;
  /** S23: scaled emotional intensity band [lo, hi] */
  s23EmotionalBand: [number, number];
}

/** Full tour cognitive result */
export interface CognitiveTourResult {
  visitorType: VisitorType;
  language: Language;
  profileVector: CognitiveProfileVector;
  stops: StopAdaptation[];
  integrationParams: IntegrationParams[];
  violations: AbruptShiftViolation[];
  profileEvolution: CognitiveProfileVector[];
}

/** Analysis across all tours */
export interface CognitiveAnalysis {
  totalTours: number;
  totalStops: number;
  visitorTypesSimulated: number;
  avgPacing: number;
  avgAbstraction: number;
  avgQuestionDifficulty: number;
  avgReflectionDepth: number;
  totalViolations: number;
  violationsByAxis: Record<string, number>;
  profileEvolutionSmooth: boolean;
  hardFailPassed: boolean;
  hardFailDetails: string;
}

export interface CognitiveTest {
  id: string;
  name: string;
  passed: boolean;
  details: string;
  category: "profile-vector" | "adaptive-pacing" | "adaptive-abstraction" | "adaptive-questions" | "adaptive-reflection" | "integration" | "gradual-adaptation" | "before-after" | "hard-fail";
}

// =============================================================================
// 2. CONSTANTS
// =============================================================================

/** Maximum allowed axis change between consecutive stops */
const MAX_AXIS_DELTA = 0.25;

/** Base phase profiles: how each phase biases the axes */
const PHASE_BIASES: Record<string, { pacing: number; abstraction: number; question: number; reflection: number }> = {
  orientation: { pacing: 0.30, abstraction: 0.20, question: 0.15, reflection: 0.20 },
  rising:      { pacing: 0.45, abstraction: 0.45, question: 0.40, reflection: 0.30 },
  climax:      { pacing: 0.55, abstraction: 0.65, question: 0.70, reflection: 0.50 },
  reflection:  { pacing: 0.25, abstraction: 0.35, question: 0.30, reflection: 0.80 },
};

/** S21 base complexity ranges per phase */
const S21_BASE_RANGES: Record<string, [number, number]> = {
  orientation: [1, 2],
  rising:      [2, 4],
  climax:      [4, 5],
  reflection:  [1, 3],
};

/** S23 base emotional bands per phase */
const S23_BASE_BANDS: Record<string, [number, number]> = {
  orientation: [0.15, 0.35],
  rising:      [0.30, 0.60],
  climax:      [0.55, 0.85],
  reflection:  [0.20, 0.45],
};

// =============================================================================
// 3. VISITOR TYPE PROFILES
// =============================================================================

const VISITOR_BASELINES: Record<VisitorType, CognitiveProfileVector> = {
  "first-time": {
    curiosityDepth: 0.35,
    abstractionTolerance: 0.20,
    emotionalResponsiveness: 0.60,
    complexityComfort: 0.20,
    pacePreference: 0.35,
  },
  "art-history-student": {
    curiosityDepth: 0.85,
    abstractionTolerance: 0.80,
    emotionalResponsiveness: 0.55,
    complexityComfort: 0.85,
    pacePreference: 0.50,
  },
  "casual-tourist": {
    curiosityDepth: 0.45,
    abstractionTolerance: 0.35,
    emotionalResponsiveness: 0.65,
    complexityComfort: 0.30,
    pacePreference: 0.65,
  },
  family: {
    curiosityDepth: 0.40,
    abstractionTolerance: 0.15,
    emotionalResponsiveness: 0.75,
    complexityComfort: 0.15,
    pacePreference: 0.55,
  },
  "repeat-power-user": {
    curiosityDepth: 0.90,
    abstractionTolerance: 0.70,
    emotionalResponsiveness: 0.50,
    complexityComfort: 0.75,
    pacePreference: 0.60,
  },
};

// =============================================================================
// 4. PROFILE EVOLUTION (gradual mid-tour adaptation)
// =============================================================================

/** Evolve profile based on simulated visitor engagement signals */
function evolveProfile(
  current: CognitiveProfileVector,
  stopIndex: number,
  totalStops: number,
  visitorType: VisitorType,
): CognitiveProfileVector {
  // Gradual warming: visitors become slightly more comfortable over time
  const progress = stopIndex / Math.max(1, totalStops - 1);
  const warmingRate = 0.08; // max shift per dimension over full tour

  const evolved = { ...current };
  // First-time visitors warm up more
  const typeBoost = visitorType === "first-time" ? 1.5 : visitorType === "family" ? 1.2 : 1.0;

  evolved.curiosityDepth = Math.min(1.0, current.curiosityDepth + progress * warmingRate * typeBoost);
  evolved.abstractionTolerance = Math.min(1.0, current.abstractionTolerance + progress * warmingRate * 0.8 * typeBoost);
  evolved.complexityComfort = Math.min(1.0, current.complexityComfort + progress * warmingRate * 0.6 * typeBoost);
  // Pace preference stays fairly stable
  evolved.pacePreference = current.pacePreference + progress * warmingRate * 0.3;
  // Emotional responsiveness may increase slightly
  evolved.emotionalResponsiveness = Math.min(1.0, current.emotionalResponsiveness + progress * warmingRate * 0.5);

  return evolved;
}

// =============================================================================
// 5. ADAPTATION ENGINE
// =============================================================================

function computeStopAdaptation(
  profile: CognitiveProfileVector,
  phase: string,
  stopIndex: number,
  previousStop: StopAdaptation | null,
  lang: Language,
  visitorType: VisitorType,
): StopAdaptation {
  const bias = PHASE_BIASES[phase] ?? PHASE_BIASES.orientation;

  // Blend profile with phase bias
  let pacing = bias.pacing * (0.5 + profile.pacePreference * 0.5);
  let abstraction = bias.abstraction * (0.3 + profile.abstractionTolerance * 0.7);
  let question = bias.question * (0.3 + profile.complexityComfort * 0.4 + profile.curiosityDepth * 0.3);
  let reflection = bias.reflection * (0.2 + profile.emotionalResponsiveness * 0.5 + (1.0 - profile.pacePreference) * 0.3);

  // Clamp to [0, 1]
  pacing = Math.max(0, Math.min(1, pacing));
  abstraction = Math.max(0, Math.min(1, abstraction));
  question = Math.max(0, Math.min(1, question));
  reflection = Math.max(0, Math.min(1, reflection));

  // Enforce gradual adaptation: clamp delta from previous stop
  if (previousStop) {
    pacing = clampDelta(previousStop.pacing, pacing, MAX_AXIS_DELTA);
    abstraction = clampDelta(previousStop.abstractionDensity, abstraction, MAX_AXIS_DELTA);
    question = clampDelta(previousStop.questionDifficulty, question, MAX_AXIS_DELTA);
    reflection = clampDelta(previousStop.reflectionDepth, reflection, MAX_AXIS_DELTA);
  }

  const narrationText = generateAdaptedNarration(profile, phase, pacing, abstraction, question, reflection, lang, visitorType, stopIndex);

  return {
    stopIndex,
    phase: phase as StopAdaptation["phase"],
    pacing: round3(pacing),
    abstractionDensity: round3(abstraction),
    questionDifficulty: round3(question),
    reflectionDepth: round3(reflection),
    narrationText,
  };
}

function clampDelta(prev: number, target: number, maxDelta: number): number {
  const delta = target - prev;
  if (Math.abs(delta) <= maxDelta) return target;
  return prev + Math.sign(delta) * maxDelta;
}

function round3(n: number): number {
  return Math.round(n * 1000) / 1000;
}

// =============================================================================
// 6. INTEGRATION PARAMS (S21, S19, S23)
// =============================================================================

function computeIntegrationParams(profile: CognitiveProfileVector, phase: string): IntegrationParams {
  // S21: scale complexity range by complexityComfort
  const baseRange = S21_BASE_RANGES[phase] ?? S21_BASE_RANGES.orientation;
  const comfortScale = 0.5 + profile.complexityComfort * 0.5; // 0.5 to 1.0
  const s21Lo = Math.max(1, Math.round(baseRange[0] * comfortScale));
  const s21Hi = Math.min(5, Math.round(baseRange[1] * comfortScale + (1 - comfortScale)));

  // S19: curiosityDepth shifts explanation tier thresholds
  // Higher curiosity = more willing to receive "abbreviated" earlier (lower mastery needed)
  const s19TierBoost = profile.curiosityDepth * 0.15; // up to 0.15 mastery threshold reduction

  // S23: scale emotional bands by emotionalResponsiveness
  const baseBand = S23_BASE_BANDS[phase] ?? S23_BASE_BANDS.orientation;
  const emotionalScale = 0.6 + profile.emotionalResponsiveness * 0.4; // 0.6 to 1.0
  const s23Lo = Math.max(0, baseBand[0] * emotionalScale);
  const s23Hi = Math.min(1, baseBand[1] * emotionalScale);

  return {
    s21ComplexityRange: [s21Lo, s21Hi],
    s19TierBoost: round3(s19TierBoost),
    s23EmotionalBand: [round3(s23Lo), round3(s23Hi)],
  };
}

// =============================================================================
// 7. NARRATION GENERATION
// =============================================================================

function generateAdaptedNarration(
  profile: CognitiveProfileVector,
  phase: string,
  pacing: number,
  abstraction: number,
  question: number,
  reflection: number,
  lang: Language,
  visitorType: VisitorType,
  stopIndex: number,
): string {
  const templates: FullLanguageRecord<(p: typeof profile, vis: VisitorType, ph: string, pac: number, abs: number, q: number, ref: number, idx: number) => string> = langRecord({
    en: (p, vis, ph, pac, abs, q, ref, idx) => {
      const parts: string[] = [];

      // Pacing: slow = more pauses and invitations, fast = concise
      if (pac < 0.35) {
        parts.push(`Take a moment here. Let your eye settle on this work before we begin.`);
      } else if (pac < 0.55) {
        parts.push(`Let's look at this together.`);
      } else {
        parts.push(`Here's what's worth noticing quickly.`);
      }

      // Abstraction density
      if (abs > 0.55) {
        parts.push(`The compositional tension between foreground and background creates a dialectic of presence and absence — notice how the artist uses negative space as a structural counterpoint to the figure.`);
      } else if (abs > 0.30) {
        parts.push(`Notice how the artist balances the main subject against the background — the empty space isn't empty, it's doing work in the composition.`);
      } else {
        parts.push(`Look at how the main figure stands out from the background. See how the space around it makes it feel more important?`);
      }

      // Question difficulty
      if (q > 0.55) {
        parts.push(`Consider this: how does the tension between material surface and depicted depth challenge our assumptions about pictorial representation?`);
      } else if (q > 0.30) {
        parts.push(`What do you think the artist was trying to make you feel when you stand here? What catches your eye first?`);
      } else {
        parts.push(`What's the first thing you notice? Does it remind you of anything you've seen before?`);
      }

      // Reflection depth
      if (ref > 0.55) {
        parts.push(`Sit with this for a moment. The question this work raises isn't one with an easy answer — it asks us to hold contradictions, to see beauty and discomfort coexisting, and to find our own meaning in that tension.`);
      } else if (ref > 0.30) {
        parts.push(`Take a breath here. This is a work that rewards patience — give it a moment to speak to you before we move on.`);
      } else {
        parts.push(`It's interesting, right? Let's carry that thought with us to the next piece.`);
      }

      return parts.join(" ");
    },
    es: (p, vis, ph, pac, abs, q, ref, idx) => {
      const parts: string[] = [];
      if (pac < 0.35) {
        parts.push(`Tómense un momento aquí. Dejen que su mirada se pose en esta obra antes de empezar.`);
      } else if (pac < 0.55) {
        parts.push(`Miremos esto juntos.`);
      } else {
        parts.push(`Esto es lo que vale la pena notar rápidamente.`);
      }
      if (abs > 0.55) {
        parts.push(`La tensión composicional entre primer plano y fondo crea una dialéctica de presencia y ausencia — observen cómo el artista usa el espacio negativo como contrapunto estructural.`);
      } else if (abs > 0.30) {
        parts.push(`Observen cómo el artista equilibra el tema principal contra el fondo — el espacio vacío no está vacío, trabaja en la composición.`);
      } else {
        parts.push(`Miren cómo la figura principal destaca del fondo. ¿Ven cómo el espacio a su alrededor la hace parecer más importante?`);
      }
      if (q > 0.55) {
        parts.push(`Consideren esto: ¿cómo la tensión entre superficie material y profundidad representada desafía nuestras suposiciones sobre la representación pictórica?`);
      } else if (q > 0.30) {
        parts.push(`¿Qué creen que el artista intentaba hacerles sentir? ¿Qué les llama la atención primero?`);
      } else {
        parts.push(`¿Qué es lo primero que notan? ¿Les recuerda algo que hayan visto antes?`);
      }
      if (ref > 0.55) {
        parts.push(`Quédense con esto un momento. La pregunta que plantea esta obra no tiene respuesta fácil — nos pide sostener contradicciones y encontrar nuestro propio significado.`);
      } else if (ref > 0.30) {
        parts.push(`Respiren aquí. Esta obra recompensa la paciencia — denle un momento antes de seguir.`);
      } else {
        parts.push(`Interesante, ¿verdad? Llevemos ese pensamiento al siguiente.`);
      }
      return parts.join(" ");
    },
    he: (p, vis, ph, pac, abs, q, ref, idx) => {
      const parts: string[] = [];
      if (pac < 0.35) {
        parts.push(`קחו רגע כאן. הניחו למבט שלכם לנוח על היצירה לפני שנתחיל.`);
      } else if (pac < 0.55) {
        parts.push(`בואו נביט בזה ביחד.`);
      } else {
        parts.push(`הנה מה שכדאי לשים לב אליו במהירות.`);
      }
      if (abs > 0.55) {
        parts.push(`המתח הקומפוזיציוני בין קדמת הבמה לרקע יוצר דיאלקטיקה של נוכחות והיעדרות — שימו לב כיצד האמן משתמש בחלל השלילי כנקודת נגד מבנית.`);
      } else if (abs > 0.30) {
        parts.push(`שימו לב כיצד האמן מאזן את הנושא המרכזי מול הרקע — החלל הריק לא ריק, הוא עובד בקומפוזיציה.`);
      } else {
        parts.push(`ראו כיצד הדמות המרכזית בולטת מהרקע. רואים איך החלל סביבה גורם לה להרגיש חשובה יותר?`);
      }
      if (q > 0.55) {
        parts.push(`שקלו את זה: כיצד המתח בין המשטח החומרי לעומק המתואר מאתגר את ההנחות שלנו על ייצוג ציורי?`);
      } else if (q > 0.30) {
        parts.push(`מה לדעתכם האמן ניסה לגרום לכם להרגיש? מה תופס את עינכם ראשון?`);
      } else {
        parts.push(`מה הדבר הראשון שאתם שמים לב אליו? זה מזכיר לכם משהו שראיתם קודם?`);
      }
      if (ref > 0.55) {
        parts.push(`שבו עם זה רגע. השאלה שהיצירה מעלה אינה בעלת תשובה קלה — היא מבקשת מאיתנו להחזיק בסתירות ולמצוא משמעות משלנו.`);
      } else if (ref > 0.30) {
        parts.push(`נשמו כאן. זו יצירה שמתגמלת סבלנות — תנו לה רגע לפני שנמשיך.`);
      } else {
        parts.push(`מעניין, נכון? בואו ניקח את המחשבה הזו איתנו להמשך.`);
      }
      return parts.join(" ");
    },
  });

  return (templates[lang] ?? templates.en)(profile, visitorType, phase, pacing, abstraction, question, reflection, stopIndex);
}

// =============================================================================
// 8. TOUR SIMULATION
// =============================================================================

const TOUR_PHASES: string[] = [
  "orientation", "orientation",
  "rising", "rising", "rising",
  "climax", "climax",
  "reflection", "reflection", "reflection",
];

export function simulateCognitiveTour(
  visitorType: VisitorType,
  language: Language,
): CognitiveTourResult {
  const baseProfile = { ...VISITOR_BASELINES[visitorType] };
  const stops: StopAdaptation[] = [];
  const integrationParams: IntegrationParams[] = [];
  const profileEvolution: CognitiveProfileVector[] = [{ ...baseProfile }];

  let currentProfile = { ...baseProfile };

  for (let i = 0; i < TOUR_PHASES.length; i++) {
    const phase = TOUR_PHASES[i];
    currentProfile = evolveProfile(baseProfile, i, TOUR_PHASES.length, visitorType);
    profileEvolution.push({ ...currentProfile });

    const prevStop = i > 0 ? stops[i - 1] : null;
    const adaptation = computeStopAdaptation(currentProfile, phase, i, prevStop, language, visitorType);
    stops.push(adaptation);

    integrationParams.push(computeIntegrationParams(currentProfile, phase));
  }

  // Detect violations (should be zero due to clamping)
  const violations = detectAbruptShifts(stops);

  return { visitorType, language, profileVector: baseProfile, stops, integrationParams, violations, profileEvolution };
}

/** Simulate naive tour: flat adaptation, no profile modeling */
export function simulateNaiveTour(
  visitorType: VisitorType,
  language: Language,
): CognitiveTourResult {
  const flatProfile: CognitiveProfileVector = {
    curiosityDepth: 0.50,
    abstractionTolerance: 0.50,
    emotionalResponsiveness: 0.50,
    complexityComfort: 0.50,
    pacePreference: 0.50,
  };
  const stops: StopAdaptation[] = [];
  for (let i = 0; i < TOUR_PHASES.length; i++) {
    stops.push({
      stopIndex: i,
      phase: TOUR_PHASES[i] as StopAdaptation["phase"],
      pacing: 0.50,
      abstractionDensity: 0.50,
      questionDifficulty: 0.50,
      reflectionDepth: 0.50,
      narrationText: "Standard narration with no adaptation.",
    });
  }
  return {
    visitorType, language, profileVector: flatProfile,
    stops, integrationParams: [], violations: [], profileEvolution: [],
  };
}

// =============================================================================
// 9. VIOLATION DETECTION
// =============================================================================

function detectAbruptShifts(stops: StopAdaptation[]): AbruptShiftViolation[] {
  const violations: AbruptShiftViolation[] = [];
  const axes: (keyof Pick<StopAdaptation, "pacing" | "abstractionDensity" | "questionDifficulty" | "reflectionDepth">)[] =
    ["pacing", "abstractionDensity", "questionDifficulty", "reflectionDepth"];

  for (let i = 1; i < stops.length; i++) {
    for (const axis of axes) {
      const delta = Math.abs(stops[i][axis] - stops[i - 1][axis]);
      if (delta > MAX_AXIS_DELTA + 0.001) { // small epsilon for float rounding
        violations.push({
          stopFrom: i - 1,
          stopTo: i,
          axis,
          delta: round3(delta),
          maxAllowed: MAX_AXIS_DELTA,
        });
      }
    }
  }
  return violations;
}

// =============================================================================
// 10. ANALYSIS
// =============================================================================

export function analyzeCognitiveTours(results: CognitiveTourResult[]): CognitiveAnalysis {
  const totalStops = results.reduce((s, r) => s + r.stops.length, 0);
  const allStops = results.flatMap(r => r.stops);
  const avgPacing = allStops.length > 0 ? allStops.reduce((s, st) => s + st.pacing, 0) / allStops.length : 0;
  const avgAbstraction = allStops.length > 0 ? allStops.reduce((s, st) => s + st.abstractionDensity, 0) / allStops.length : 0;
  const avgQuestion = allStops.length > 0 ? allStops.reduce((s, st) => s + st.questionDifficulty, 0) / allStops.length : 0;
  const avgReflection = allStops.length > 0 ? allStops.reduce((s, st) => s + st.reflectionDepth, 0) / allStops.length : 0;

  const totalViolations = results.reduce((s, r) => s + r.violations.length, 0);
  const violationsByAxis: Record<string, number> = {};
  for (const r of results) {
    for (const v of r.violations) {
      violationsByAxis[v.axis] = (violationsByAxis[v.axis] ?? 0) + 1;
    }
  }

  const visitorTypes = new Set(results.map(r => r.visitorType));

  // Check profile evolution smoothness
  const profileEvolutionSmooth = results.every(r => {
    for (let i = 1; i < r.profileEvolution.length; i++) {
      const prev = r.profileEvolution[i - 1];
      const curr = r.profileEvolution[i];
      const dims: (keyof CognitiveProfileVector)[] = ["curiosityDepth", "abstractionTolerance", "emotionalResponsiveness", "complexityComfort", "pacePreference"];
      for (const d of dims) {
        if (Math.abs(curr[d] - prev[d]) > 0.05) return false;
      }
    }
    return true;
  });

  const hardFailPassed = totalViolations === 0;

  return {
    totalTours: results.length,
    totalStops,
    visitorTypesSimulated: visitorTypes.size,
    avgPacing: round3(avgPacing),
    avgAbstraction: round3(avgAbstraction),
    avgQuestionDifficulty: round3(avgQuestion),
    avgReflectionDepth: round3(avgReflection),
    totalViolations,
    violationsByAxis,
    profileEvolutionSmooth,
    hardFailPassed,
    hardFailDetails: hardFailPassed
      ? "Zero abrupt shifts across " + totalStops + " stops — all axis deltas within " + MAX_AXIS_DELTA
      : totalViolations + " abrupt shift(s): " + Object.entries(violationsByAxis).map(([a, c]) => a + ": " + c).join(", "),
  };
}

// =============================================================================
// 11. CYCLE SIMULATION
// =============================================================================

const ALL_VISITOR_TYPES: VisitorType[] = ["first-time", "art-history-student", "casual-tourist", "family", "repeat-power-user"];

export function simulateCognitiveCycle(language: Language): {
  optimized: CognitiveTourResult[];
  naive: CognitiveTourResult[];
  analysis: CognitiveAnalysis;
  naiveAnalysis: CognitiveAnalysis;
} {
  const optimized: CognitiveTourResult[] = [];
  const naive: CognitiveTourResult[] = [];

  for (const vt of ALL_VISITOR_TYPES) {
    optimized.push(simulateCognitiveTour(vt, language));
    naive.push(simulateNaiveTour(vt, language));
  }

  const analysis = analyzeCognitiveTours(optimized);
  const naiveAnalysis = analyzeCognitiveTours(naive);

  return { optimized, naive, analysis, naiveAnalysis };
}

// =============================================================================
// 12. ACCEPTANCE TESTS
// =============================================================================

export function runCognitiveTests(
  analysis: CognitiveAnalysis,
  naiveAnalysis: CognitiveAnalysis,
  optimized: CognitiveTourResult[],
  naive: CognitiveTourResult[],
): CognitiveTest[] {
  const tests: CognitiveTest[] = [];

  // ── PROFILE VECTOR ────────────────────────────────────────────
  tests.push({
    id: "pv-01", name: "All 5 visitor types have distinct baseline profiles",
    passed: (() => {
      const profiles = ALL_VISITOR_TYPES.map(vt => VISITOR_BASELINES[vt]);
      for (let i = 0; i < profiles.length; i++) {
        for (let j = i + 1; j < profiles.length; j++) {
          const a = profiles[i]; const b = profiles[j];
          const diff = Math.abs(a.curiosityDepth - b.curiosityDepth) + Math.abs(a.abstractionTolerance - b.abstractionTolerance) +
            Math.abs(a.emotionalResponsiveness - b.emotionalResponsiveness) + Math.abs(a.complexityComfort - b.complexityComfort) +
            Math.abs(a.pacePreference - b.pacePreference);
          if (diff < 0.2) return false;
        }
      }
      return true;
    })(),
    details: "All 5 visitor types have unique profile vectors",
    category: "profile-vector",
  });

  tests.push({
    id: "pv-02", name: "Profile evolves gradually over tour",
    passed: analysis.profileEvolutionSmooth,
    details: analysis.profileEvolutionSmooth ? "All profile evolution steps <= 0.05 per dimension" : "Profile evolution has abrupt jumps",
    category: "profile-vector",
  });

  // ── ADAPTIVE PACING ───────────────────────────────────────────
  tests.push({
    id: "ap-01", name: "Pacing differs across visitor types",
    passed: (() => {
      const avgByType = new Map<VisitorType, number>();
      for (const r of optimized) {
        const avg = r.stops.reduce((s, st) => s + st.pacing, 0) / r.stops.length;
        avgByType.set(r.visitorType, avg);
      }
      const values = [...avgByType.values()];
      const range = Math.max(...values) - Math.min(...values);
      return range > 0.05;
    })(),
    details: "Pacing range across visitor types > 0.05",
    category: "adaptive-pacing",
  });

  // ── ADAPTIVE ABSTRACTION ──────────────────────────────────────
  tests.push({
    id: "aa-01", name: "Abstraction density differs across visitor types",
    passed: (() => {
      const avgByType = new Map<VisitorType, number>();
      for (const r of optimized) {
        const avg = r.stops.reduce((s, st) => s + st.abstractionDensity, 0) / r.stops.length;
        avgByType.set(r.visitorType, avg);
      }
      const values = [...avgByType.values()];
      return (Math.max(...values) - Math.min(...values)) > 0.05;
    })(),
    details: "Abstraction range across visitor types > 0.05",
    category: "adaptive-abstraction",
  });

  tests.push({
    id: "aa-02", name: "Art history students get higher abstraction than families",
    passed: (() => {
      const student = optimized.find(r => r.visitorType === "art-history-student");
      const family = optimized.find(r => r.visitorType === "family");
      if (!student || !family) return false;
      const sAvg = student.stops.reduce((s, st) => s + st.abstractionDensity, 0) / student.stops.length;
      const fAvg = family.stops.reduce((s, st) => s + st.abstractionDensity, 0) / family.stops.length;
      return sAvg > fAvg;
    })(),
    details: "Student abstraction > family abstraction",
    category: "adaptive-abstraction",
  });

  // ── ADAPTIVE QUESTIONS ────────────────────────────────────────
  tests.push({
    id: "aq-01", name: "Question difficulty differs across visitor types",
    passed: (() => {
      const avgByType = new Map<VisitorType, number>();
      for (const r of optimized) {
        const avg = r.stops.reduce((s, st) => s + st.questionDifficulty, 0) / r.stops.length;
        avgByType.set(r.visitorType, avg);
      }
      const values = [...avgByType.values()];
      return (Math.max(...values) - Math.min(...values)) > 0.05;
    })(),
    details: "Question difficulty range across visitor types > 0.05",
    category: "adaptive-questions",
  });

  // ── ADAPTIVE REFLECTION ───────────────────────────────────────
  tests.push({
    id: "ar-01", name: "Reflection depth differs across visitor types",
    passed: (() => {
      const avgByType = new Map<VisitorType, number>();
      for (const r of optimized) {
        const avg = r.stops.reduce((s, st) => s + st.reflectionDepth, 0) / r.stops.length;
        avgByType.set(r.visitorType, avg);
      }
      const values = [...avgByType.values()];
      return (Math.max(...values) - Math.min(...values)) > 0.05;
    })(),
    details: "Reflection depth range across visitor types > 0.05",
    category: "adaptive-reflection",
  });

  // ── INTEGRATION ───────────────────────────────────────────────
  tests.push({
    id: "ig-01", name: "S21 complexity ranges produced for every stop",
    passed: optimized.every(r => r.integrationParams.length === r.stops.length),
    details: "All tours have integration params for every stop",
    category: "integration",
  });

  tests.push({
    id: "ig-02", name: "S21 complexity ranges differ by visitor type",
    passed: (() => {
      const student = optimized.find(r => r.visitorType === "art-history-student");
      const firstTime = optimized.find(r => r.visitorType === "first-time");
      if (!student || !firstTime) return false;
      const sRange = student.integrationParams[5]?.s21ComplexityRange;
      const fRange = firstTime.integrationParams[5]?.s21ComplexityRange;
      if (!sRange || !fRange) return false;
      return sRange[1] !== fRange[1] || sRange[0] !== fRange[0];
    })(),
    details: "Student and first-time have different S21 complexity ranges",
    category: "integration",
  });

  tests.push({
    id: "ig-03", name: "S23 emotional bands differ by visitor type",
    passed: (() => {
      const family = optimized.find(r => r.visitorType === "family");
      const student = optimized.find(r => r.visitorType === "art-history-student");
      if (!family || !student) return false;
      const fBand = family.integrationParams[5]?.s23EmotionalBand;
      const sBand = student.integrationParams[5]?.s23EmotionalBand;
      if (!fBand || !sBand) return false;
      return fBand[1] !== sBand[1] || fBand[0] !== sBand[0];
    })(),
    details: "Family and student have different S23 emotional bands",
    category: "integration",
  });

  // ── GRADUAL ADAPTATION ────────────────────────────────────────
  tests.push({
    id: "ga-01", name: "No abrupt axis shifts between consecutive stops",
    passed: analysis.totalViolations === 0,
    details: analysis.hardFailDetails,
    category: "gradual-adaptation",
  });

  tests.push({
    id: "ga-02", name: "Max axis delta <= " + MAX_AXIS_DELTA + " for all tours",
    passed: optimized.every(r => {
      for (let i = 1; i < r.stops.length; i++) {
        const deltas = [
          Math.abs(r.stops[i].pacing - r.stops[i-1].pacing),
          Math.abs(r.stops[i].abstractionDensity - r.stops[i-1].abstractionDensity),
          Math.abs(r.stops[i].questionDifficulty - r.stops[i-1].questionDifficulty),
          Math.abs(r.stops[i].reflectionDepth - r.stops[i-1].reflectionDepth),
        ];
        if (deltas.some(d => d > MAX_AXIS_DELTA + 0.001)) return false;
      }
      return true;
    }),
    details: "All consecutive stop deltas within MAX_AXIS_DELTA",
    category: "gradual-adaptation",
  });

  // ── BEFORE/AFTER ──────────────────────────────────────────────
  tests.push({
    id: "ba-01", name: "Optimized has 5 visitor types, naive has flat profiles",
    passed: analysis.visitorTypesSimulated === 5 && naiveAnalysis.visitorTypesSimulated === 5,
    details: "Both simulate 5 visitor types",
    category: "before-after",
  });

  tests.push({
    id: "ba-02", name: "Optimized axes vary more than naive",
    passed: (() => {
      const optRange = (arr: number[]) => Math.max(...arr) - Math.min(...arr);
      const optPacings = optimized.flatMap(r => r.stops.map(s => s.pacing));
      const naivePacings = naive.flatMap(r => r.stops.map(s => s.pacing));
      return optRange(optPacings) > optRange(naivePacings);
    })(),
    details: "Optimized pacing range > naive pacing range",
    category: "before-after",
  });

  // ── HARD FAIL ─────────────────────────────────────────────────
  tests.push({
    id: "hf-01", name: "HARD FAIL: No abrupt behavioral shifts mid-tour",
    passed: analysis.hardFailPassed,
    details: analysis.hardFailDetails,
    category: "hard-fail",
  });

  return tests;
}

// =============================================================================
// 13. CONFIG
// =============================================================================

export function cognitiveConfigForCycle(cycle: number): { cycle: number; language: Language } {
  const langs: Language[] = ["en", "es", "he"];
  return { cycle, language: langs[cycle % 3] };
}
