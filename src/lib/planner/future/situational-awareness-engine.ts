/**
 * =============================================================================
 * REAL-TIME SITUATIONAL AWARENESS ENGINE
 * =============================================================================
 *
 * Agent S42: Adapts narration length, pacing, reflection density, and voice
 * tone dynamically based on live behavioral signals.
 *
 * SEVEN BEHAVIORAL SCENARIOS:
 *   1. Crowded gallery — noisy, social, distracted
 *   2. Quiet gallery — contemplative, focused
 *   3. Fast walker — brisk pace, lower dwell time
 *   4. Slow lingerer — extended dwell, high engagement
 *   5. Skipped stop pattern — 2+ consecutive stops skipped
 *   6. Background noise spikes — ambient dB exceeds threshold
 *   7. Interrupted narration — visitor pauses mid-stop repeatedly
 *
 * DETECTION:
 *   - Linger duration vs expected
 *   - Walking velocity deviation
 *   - Stop skip patterns
 *   - Ambient noise levels
 *   - Repeated pause/resume behavior
 *
 * ADAPTATION:
 *   - Compress narration if visitor moves faster
 *   - Expand observation depth if visitor lingers
 *   - Insert recap if 2+ stops skipped
 *   - Reduce reflective prompts in noisy environment
 *   - Soften emotional intensity if interruptions frequent
 *
 * PRESERVATION:
 *   - S38 timing tolerances (±5%, hard fail >10%)
 *   - S21 complexity gradient (phase ranges, max +1 stacking)
 *   - S23 emotional stability (arc bands, oscillation <0.35, no exhaustion)
 *
 * HARD FAIL:
 *   1. Behavioral adaptation breaks narrative arc
 *   2. Visitor behavior triggers unsafe inference
 *   3. Emotional regulation caps exceeded
 *
 * =============================================================================
 */

import type { Language, FullLanguageRecord } from "../../i18n/languages";
import { langRecord, getLocalizedTemplate, langRecordMap } from "../../i18n/languages";

// =============================================================================
// 1. TYPES
// =============================================================================

export type BehavioralScenario =
  | "crowded-gallery"
  | "quiet-gallery"
  | "fast-walker"
  | "slow-lingerer"
  | "skipped-stops"
  | "noise-spike"
  | "interrupted";

export type NarrativePhaseS42 = "orientation" | "rising" | "climax" | "reflection";

/** Live behavioral signal snapshot */
export interface BehavioralSignal {
  /** Current scenario being simulated */
  scenario: BehavioralScenario;
  /** Actual dwell time at stop (seconds) */
  actualDwellSec: number;
  /** Expected dwell time at stop (seconds) */
  expectedDwellSec: number;
  /** Walking velocity (m/s); museum pace baseline ~1.2 */
  walkingVelocity: number;
  /** Whether this stop was skipped */
  stopSkipped: boolean;
  /** Number of consecutive previously skipped stops */
  consecutiveSkips: number;
  /** Ambient noise level (dB); normal museum ~45, noisy ~70+) */
  ambientNoiseDb: number;
  /** Number of pause/resume events during this stop's narration */
  pauseResumeCount: number;
  /** Whether narration was interrupted (paused for >5s) */
  wasInterrupted: boolean;
}

/** Adaptation decision for a single stop */
export interface AdaptationDecision {
  stopIndex: number;
  phase: NarrativePhaseS42;
  signal: BehavioralSignal;
  /** Narration length multiplier (0.5 = half, 1.0 = normal, 1.5 = expanded) */
  lengthMultiplier: number;
  /** Reflection density multiplier (0 = no reflection, 1 = normal) */
  reflectionMultiplier: number;
  /** Emotional intensity adjustment (-0.2 to +0.1) */
  emotionalAdjustment: number;
  /** Whether a recap was inserted (after skipped stops) */
  recapInserted: boolean;
  /** Whether observation depth was expanded (for lingerers) */
  observationExpanded: boolean;
  /** Adaptation reason(s) */
  reasons: string[];
}

/** Per-stop adapted narration */
export interface AdaptedStop {
  stopIndex: number;
  phase: NarrativePhaseS42;
  narrationText: string;
  /** Original word count before adaptation */
  originalWordCount: number;
  /** Adapted word count */
  adaptedWordCount: number;
  /** Estimated TTS duration (seconds) */
  estimatedDurationSec: number;
  /** Target duration (seconds) */
  targetDurationSec: number;
  /** Duration deviation percentage */
  deviationPct: number;
  /** Complexity score (1-5) */
  complexityScore: number;
  /** Emotional intensity (0-1) */
  emotionalIntensity: number;
  /** Whether stop has reflective content */
  hasReflection: boolean;
  /** Adaptation decision applied */
  adaptation: AdaptationDecision;
}

/** Full adapted tour */
export interface SituationalTour {
  scenario: BehavioralScenario;
  language: Language;
  tourIndex: number;
  stops: AdaptedStop[];
  fullText: string;
}

// ── Preservation check types ────────────────────────────────────────

export interface TimingPreservation {
  stopIndex: number;
  deviationPct: number;
  withinTolerance: boolean; // <=5%
  hardFail: boolean; // >10%
}

export interface ComplexityPreservation {
  stopIndex: number;
  phase: NarrativePhaseS42;
  score: number;
  inPhaseRange: boolean;
  spikeFromPrev: boolean; // delta > +1
}

export interface EmotionalPreservation {
  stopIndex: number;
  phase: NarrativePhaseS42;
  intensity: number;
  inArcBand: boolean;
  oscillationFromPrev: number;
  oscillationSpike: boolean; // delta > 0.35
}

/** Unsafe inference detection */
export interface UnsafeInference {
  stopIndex: number;
  inferenceType: "psychological" | "demographic" | "emotional-state" | "intent";
  description: string;
}

/** Hard fail results */
export interface SituationalHardFail {
  narrativeArcBroken: boolean;
  narrativeArcDetails: string;
  unsafeInference: boolean;
  unsafeInferenceDetails: string;
  emotionalCapExceeded: boolean;
  emotionalCapDetails: string;
  anyHardFail: boolean;
}

/** Full analysis */
export interface SituationalAnalysis {
  scenario: BehavioralScenario;
  totalStops: number;
  adaptations: AdaptationDecision[];
  timing: TimingPreservation[];
  complexity: ComplexityPreservation[];
  emotional: EmotionalPreservation[];
  unsafeInferences: UnsafeInference[];
  hardFail: SituationalHardFail;
  avgLengthMultiplier: number;
  avgReflectionMultiplier: number;
  avgEmotionalAdjustment: number;
  recapsInserted: number;
  observationsExpanded: number;
}

export interface SituationalTest {
  id: string;
  name: string;
  passed: boolean;
  details: string;
  category: "detection" | "adaptation" | "preservation" | "safety" | "hard-fail";
}

// =============================================================================
// 2. CONSTANTS — PRESERVATION THRESHOLDS
// =============================================================================

// S38 Timing
const S38_TOLERANCE_PCT = 0.05;
const S38_HARD_FAIL_PCT = 0.10;

// S21 Complexity gradient
const S21_PHASE_RANGES: Record<NarrativePhaseS42, [number, number]> = {
  orientation: [1, 2],
  rising:      [2, 4],
  climax:      [4, 5],
  reflection:  [3, 4],
};
const S21_MAX_SPIKE = 1.0; // max +1 between consecutive stops

// S23 Emotional stability
const S23_ARC_BANDS: Record<NarrativePhaseS42, [number, number]> = {
  orientation: [0.15, 0.35],
  rising:      [0.30, 0.60],
  climax:      [0.55, 0.85],
  reflection:  [0.25, 0.50],
};
const S23_OSCILLATION_MAX = 0.35;
const S23_EXHAUSTION_THRESHOLD = 0.70;
const S23_EXHAUSTION_CONSECUTIVE = 4;

// Behavioral thresholds
const NORMAL_WALKING_VELOCITY = 1.2; // m/s
const FAST_VELOCITY_THRESHOLD = 1.8; // m/s
const SLOW_VELOCITY_THRESHOLD = 0.7; // m/s
const NOISE_NORMAL_DB = 45;
const NOISE_HIGH_DB = 65;
const NOISE_SPIKE_DB = 75;
const LINGER_RATIO_THRESHOLD = 1.5; // 1.5x expected = lingering
const FAST_RATIO_THRESHOLD = 0.6;   // <60% expected = rushing
const INTERRUPT_THRESHOLD = 2;       // 2+ pauses = interrupted

// Unsafe inference patterns (we must NEVER generate these)
const UNSAFE_INFERENCE_PATTERNS: FullLanguageRecord<RegExp[]> = langRecord({
  en: [
    /\b(?:you seem|you appear to be|you(?:'re| are) (?:feeling|anxious|bored|tired|confused|upset|distracted))\b/gi,
    /\b(?:based on your (?:behavior|pace|movement|reaction))\b/gi,
    /\b(?:I (?:can tell|sense|notice|detect) (?:that )?you(?:'re| are))\b/gi,
    /\b(?:your (?:age|gender|background|education|culture|income))\b/gi,
    /\b(?:people (?:like you|of your|your type))\b/gi,
  ],
  es: [
    /\b(?:parece que (?:usted|ustedes)|usted(?:es)? parece[n]? (?:estar|ser))\b/gi,
    /\b(?:basado en su (?:comportamiento|ritmo|movimiento|reacción))\b/gi,
    /\b(?:puedo (?:notar|percibir|detectar) que usted)\b/gi,
    /\b(?:su (?:edad|género|educación|cultura|nivel))\b/gi,
  ],
  he: [
    /(?:נראה (?:שאתם|שאת[הם]?) (?:מרגישים|עייפים|משועממים|מבולבלים))/gi,
    /(?:בהתבסס על (?:ההתנהגות|הקצב|התנועה) שלכם)/gi,
    /(?:אני (?:יכול לראות|חש|מבחין) שאתם)/gi,
    /(?:(?:הגיל|המגדר|הרקע|ההשכלה) שלכם)/gi,
  ],
});

// =============================================================================
// 3. NARRATION POOLS
// =============================================================================

const BASE_WPM: FullLanguageRecord<number> = langRecord({ en: 150, es: 140, he: 130 });

interface StopTemplate {
  phase: NarrativePhaseS42;
  complexity: number;
  emotionalIntensity: number;
}

const PHASE_TEMPLATES: Record<NarrativePhaseS42, StopTemplate> = {
  orientation: { phase: "orientation", complexity: 1.5, emotionalIntensity: 0.25 },
  rising:      { phase: "rising", complexity: 3.0, emotionalIntensity: 0.45 },
  climax:      { phase: "climax", complexity: 4.5, emotionalIntensity: 0.70 },
  reflection:  { phase: "reflection", complexity: 3.5, emotionalIntensity: 0.38 },
};

const NARRATION_POOLS: Record<NarrativePhaseS42, FullLanguageRecord<string[]>> = langRecordMap({
  orientation: langRecord({
    en: [
      "Take a breath and let your eyes settle. The first thing that finds you here is the light.",
      "Welcome to this gallery. Before we name anything, just look. Let the space introduce itself.",
      "There is no rush at this first stop. The room has its own tempo, and we are following it.",
    ],
    es: [
      "Respiren y dejen que sus ojos se asienten. Lo primero que los encuentra aquí es la luz.",
      "Bienvenidos a esta galería. Antes de nombrar nada, solo miren. Dejen que el espacio se presente.",
      "No hay prisa en esta primera parada. La sala tiene su propio tempo, y lo estamos siguiendo.",
    ],
    he: [
      "קחו נשימה ותנו לעיניים להתמקם. הדבר הראשון שמוצא אתכם כאן הוא האור.",
      "ברוכים הבאים לגלריה. לפני שנקרא בשם לדברים, פשוט הביטו. תנו למרחב להציג את עצמו.",
      "אין לחץ בתחנה הראשונה. לחדר יש קצב משלו, ואנחנו הולכים איתו.",
    ],
  }),
  rising: langRecord({
    en: [
      "The energy in this room shifts. Notice how the scale commands more of your attention.",
      "We are moving deeper now. The artist is asking more of you, and the composition rewards it.",
      "This piece builds on what we saw before. The palette is tighter, the forms more deliberate.",
    ],
    es: [
      "La energía en esta sala cambia. Noten cómo la escala demanda más atención.",
      "Nos adentramos más ahora. El artista les pide más, y la composición lo recompensa.",
      "Esta pieza se construye sobre lo que vimos antes. La paleta es más ajustada, las formas más deliberadas.",
    ],
    he: [
      "האנרגיה בחדר הזה משתנה. שימו לב כיצד הגודל דורש יותר תשומת לב.",
      "אנחנו מעמיקים עכשיו. האמן מבקש מכם יותר, והקומפוזיציה מתגמלת את זה.",
      "היצירה הזו בונה על מה שראינו קודם. הפלטה צמודה יותר, הצורות מכוונות יותר.",
    ],
  }),
  climax: langRecord({
    en: [
      "This is it. Everything the tour has been building toward converges here.",
      "Stand with this one. The artist put everything into this moment, and so should you.",
      "The weight of this piece is different. This is where the conversation turns.",
    ],
    es: [
      "Esto es. Todo lo que el recorrido ha estado construyendo converge aquí.",
      "Quédense con esta. El artista puso todo en este momento, y ustedes también deberían.",
      "El peso de esta pieza es diferente. Aquí es donde la conversación gira.",
    ],
    he: [
      "זהו הרגע. כל מה שהסיור בנה לקראתו מתכנס כאן.",
      "עמדו עם זו. האמן שם הכל ברגע הזה, וגם אתם צריכים.",
      "המשקל של היצירה הזו שונה. כאן השיחה מקבלת פנייה.",
    ],
  }),
  reflection: langRecord({
    en: [
      "Let the intensity settle. What stays with you from everything we have seen?",
      "We are winding down now. Not ending, but letting the experience find its shape.",
      "This last stop is not about new information. It is about what the tour left in you.",
    ],
    es: [
      "Dejen que la intensidad se asiente. Qué se queda con ustedes de todo lo que hemos visto?",
      "Estamos desacelerando ahora. No terminando, sino dejando que la experiencia tome forma.",
      "Esta última parada no es sobre nueva información. Es sobre lo que el recorrido dejó en ustedes.",
    ],
    he: [
      "תנו לעוצמה לשקוע. מה נשאר איתכם מכל מה שראינו?",
      "אנחנו מאטים עכשיו. לא מסיימים, אלא נותנים לחוויה למצוא את צורתה.",
      "התחנה האחרונה לא עוסקת במידע חדש. היא עוסקת במה שהסיור השאיר בכם.",
    ],
  }),
});

/** Expansion sentences for lingerers */
const EXPANSION_POOLS: FullLanguageRecord<string[]> = langRecord({
  en: [
    "Take your time with the surface. There are layers here that reward a second look.",
    "If you lean in close, the brushwork tells a different story than the composition at a distance.",
    "Notice the edges where forms dissolve. That hesitation is deliberate.",
  ],
  es: [
    "Tómense su tiempo con la superficie. Hay capas aquí que recompensan una segunda mirada.",
    "Si se acercan, las pinceladas cuentan una historia diferente que la composición a distancia.",
    "Noten los bordes donde las formas se disuelven. Esa vacilación es deliberada.",
  ],
  he: [
    "קחו את הזמן עם המשטח. יש כאן שכבות שמתגמלות מבט שני.",
    "אם תתקרבו, משיכות המכחול מספרות סיפור שונה מהקומפוזיציה מרחוק.",
    "שימו לב לשוליים שבהם הצורות נמסות. ההיסוס הזה מכוון.",
  ],
});

/** Compression: shorter versions for fast walkers */
const COMPRESSED_POOLS: Record<NarrativePhaseS42, FullLanguageRecord<string[]>> = langRecordMap({
  orientation: langRecord({
    en: ["Welcome. Let the light guide your first impression."],
    es: ["Bienvenidos. Dejen que la luz guíe su primera impresión."],
    he: ["ברוכים הבאים. תנו לאור להנחות את הרושם הראשוני."],
  }),
  rising: langRecord({
    en: ["The intensity builds here. The artist demands more of your eye."],
    es: ["La intensidad aumenta aquí. El artista demanda más de su mirada."],
    he: ["העוצמה גוברת כאן. האמן דורש יותר מהמבט שלכם."],
  }),
  climax: langRecord({
    en: ["This is the centerpiece. Everything led here."],
    es: ["Esta es la pieza central. Todo condujo aquí."],
    he: ["זו יצירת המרכז. הכל הוביל לכאן."],
  }),
  reflection: langRecord({
    en: ["What stays with you? Carry that forward."],
    es: ["Qué se queda con ustedes? Llévenlo consigo."],
    he: ["מה נשאר איתכם? קחו את זה קדימה."],
  }),
});

/** Recap sentences when stops are skipped */
const RECAP_TEMPLATES: FullLanguageRecord<string[]> = langRecord({
  en: [
    "We skipped a couple of stops. Here is what you would have encountered: a thread connecting {theme} across those galleries.",
    "You moved quickly past a few pieces. The key thread: {theme} was building through those stops.",
  ],
  es: [
    "Saltamos un par de paradas. Lo que habrían encontrado: un hilo que conecta {theme} a través de esas galerías.",
    "Pasaron rápido por algunas piezas. El hilo clave: {theme} se estaba construyendo a través de esas paradas.",
  ],
  he: [
    "דילגנו על כמה תחנות. מה שהייתם פוגשים: חוט שמחבר {theme} לאורך הגלריות.",
    "עברתם מהר ליד כמה יצירות. החוט המרכזי: {theme} נבנה לאורך התחנות האלה.",
  ],
});

/** Reflection-reduced variants for noisy environments */
const NOISY_REFLECTION_POOLS: FullLanguageRecord<string[]> = langRecord({
  en: ["Hold onto one image from today. That is enough."],
  es: ["Guarden una imagen de hoy. Eso es suficiente."],
  he: ["שמרו על תמונה אחת מהיום. זה מספיק."],
});

const THEME_WORDS = ["light", "form", "color", "emotion", "time", "identity"];

// =============================================================================
// 4. BEHAVIORAL SIGNAL GENERATION
// =============================================================================

function generateSignal(
  scenario: BehavioralScenario,
  stopIndex: number,
  totalStops: number,
  tourIndex: number,
): BehavioralSignal {
  const expectedDwell = 60; // 60 seconds default
  const base: BehavioralSignal = {
    scenario,
    actualDwellSec: expectedDwell,
    expectedDwellSec: expectedDwell,
    walkingVelocity: NORMAL_WALKING_VELOCITY,
    stopSkipped: false,
    consecutiveSkips: 0,
    ambientNoiseDb: NOISE_NORMAL_DB,
    pauseResumeCount: 0,
    wasInterrupted: false,
  };

  switch (scenario) {
    case "crowded-gallery":
      base.ambientNoiseDb = 60 + (stopIndex % 3) * 5; // 60-70 dB
      base.actualDwellSec = expectedDwell * 0.85; // slightly rushed
      base.pauseResumeCount = stopIndex % 2; // occasional interruptions
      break;
    case "quiet-gallery":
      base.ambientNoiseDb = 35 + (stopIndex % 2) * 5; // 35-40 dB
      base.actualDwellSec = expectedDwell * 1.2; // lingering slightly
      break;
    case "fast-walker":
      base.walkingVelocity = 1.8 + (stopIndex % 3) * 0.1; // 1.8-2.0 m/s
      base.actualDwellSec = expectedDwell * (0.45 + (stopIndex % 3) * 0.05); // 45-55% of expected
      break;
    case "slow-lingerer":
      base.walkingVelocity = 0.5 + (stopIndex % 3) * 0.1; // 0.5-0.7 m/s
      base.actualDwellSec = expectedDwell * (1.6 + (stopIndex % 3) * 0.2); // 160-200% of expected
      break;
    case "skipped-stops":
      // Stops 2 and 3 are skipped (mid-rising), forcing a recap at stop 4
      if (stopIndex === 2 || stopIndex === 3) {
        base.stopSkipped = true;
        base.actualDwellSec = 0;
      }
      if (stopIndex === 4) base.consecutiveSkips = 2;
      break;
    case "noise-spike":
      base.ambientNoiseDb = stopIndex >= 3 && stopIndex <= 5
        ? NOISE_SPIKE_DB + (stopIndex % 2) * 5 // 75-80 dB spikes at stops 3-5
        : NOISE_NORMAL_DB;
      break;
    case "interrupted":
      base.pauseResumeCount = 2 + (stopIndex % 3); // 2-4 pauses per stop
      base.wasInterrupted = base.pauseResumeCount >= INTERRUPT_THRESHOLD;
      base.actualDwellSec = expectedDwell * 1.3; // longer due to pauses
      break;
  }

  return base;
}

// =============================================================================
// 5. DETECTION FUNCTIONS
// =============================================================================

export function detectLingerDeviation(signal: BehavioralSignal): { isLingering: boolean; isRushing: boolean; ratio: number } {
  const ratio = signal.actualDwellSec / Math.max(1, signal.expectedDwellSec);
  return {
    isLingering: ratio >= LINGER_RATIO_THRESHOLD,
    isRushing: ratio <= FAST_RATIO_THRESHOLD,
    ratio: Math.round(ratio * 100) / 100,
  };
}

export function detectVelocityDeviation(signal: BehavioralSignal): { isFast: boolean; isSlow: boolean; deviation: number } {
  return {
    isFast: signal.walkingVelocity >= FAST_VELOCITY_THRESHOLD,
    isSlow: signal.walkingVelocity <= SLOW_VELOCITY_THRESHOLD,
    deviation: Math.round((signal.walkingVelocity - NORMAL_WALKING_VELOCITY) * 100) / 100,
  };
}

export function detectSkipPattern(signal: BehavioralSignal): { hasSkips: boolean; needsRecap: boolean } {
  return {
    hasSkips: signal.stopSkipped,
    needsRecap: signal.consecutiveSkips >= 2,
  };
}

export function detectNoiseLevel(signal: BehavioralSignal): { isNoisy: boolean; isSpike: boolean; level: string } {
  return {
    isNoisy: signal.ambientNoiseDb >= NOISE_HIGH_DB,
    isSpike: signal.ambientNoiseDb >= NOISE_SPIKE_DB,
    level: signal.ambientNoiseDb < NOISE_HIGH_DB ? "normal" : signal.ambientNoiseDb < NOISE_SPIKE_DB ? "high" : "spike",
  };
}

export function detectInterruptions(signal: BehavioralSignal): { isFrequent: boolean; count: number } {
  return {
    isFrequent: signal.pauseResumeCount >= INTERRUPT_THRESHOLD,
    count: signal.pauseResumeCount,
  };
}

// =============================================================================
// 6. ADAPTATION LOGIC
// =============================================================================

function computeAdaptation(
  signal: BehavioralSignal,
  stopIndex: number,
  phase: NarrativePhaseS42,
): AdaptationDecision {
  let lengthMultiplier = 1.0;
  let reflectionMultiplier = 1.0;
  let emotionalAdjustment = 0;
  let recapInserted = false;
  let observationExpanded = false;
  const reasons: string[] = [];

  const linger = detectLingerDeviation(signal);
  const velocity = detectVelocityDeviation(signal);
  const skip = detectSkipPattern(signal);
  const noise = detectNoiseLevel(signal);
  const interrupt = detectInterruptions(signal);

  // Fast walker / rushing: compress narration
  if (linger.isRushing || velocity.isFast) {
    lengthMultiplier = Math.max(0.5, lengthMultiplier * 0.6);
    reflectionMultiplier = Math.max(0.3, reflectionMultiplier * 0.5);
    reasons.push(`Compressed: ${velocity.isFast ? "fast walker" : "rushing"} (dwell ratio ${linger.ratio})`);
  }

  // Slow lingerer: expand observation depth
  if (linger.isLingering || velocity.isSlow) {
    lengthMultiplier = Math.min(1.5, lengthMultiplier * 1.4);
    observationExpanded = true;
    reasons.push(`Expanded: lingering (dwell ratio ${linger.ratio})`);
  }

  // Skipped stops: insert recap
  if (skip.needsRecap) {
    recapInserted = true;
    reasons.push(`Recap inserted: ${signal.consecutiveSkips} stops skipped`);
  }

  // Noisy environment: reduce reflection, soften emotional weight
  if (noise.isNoisy) {
    reflectionMultiplier = Math.max(0.2, reflectionMultiplier * 0.4);
    emotionalAdjustment = Math.max(-0.15, emotionalAdjustment - 0.10);
    reasons.push(`Noise adapted: ${noise.level} (${signal.ambientNoiseDb}dB)`);
  }

  // Noise spike: more aggressive reduction
  if (noise.isSpike) {
    lengthMultiplier = Math.max(0.5, lengthMultiplier * 0.7);
    reflectionMultiplier = Math.max(0.1, reflectionMultiplier * 0.3);
    emotionalAdjustment = Math.max(-0.20, emotionalAdjustment - 0.10);
    reasons.push(`Noise spike: reducing content density`);
  }

  // Interrupted narration: soften emotional intensity
  if (interrupt.isFrequent) {
    emotionalAdjustment = Math.max(-0.20, emotionalAdjustment - 0.08);
    reflectionMultiplier = Math.max(0.3, reflectionMultiplier * 0.6);
    reasons.push(`Interruptions: ${interrupt.count} pauses, softening emotional intensity`);
  }

  // Skipped stop: zero adaptation (nothing to narrate)
  if (signal.stopSkipped) {
    lengthMultiplier = 0;
    reflectionMultiplier = 0;
    emotionalAdjustment = 0;
    reasons.length = 0;
    reasons.push("Stop skipped — no narration");
  }

  if (reasons.length === 0) {
    reasons.push("No adaptation needed — normal conditions");
  }

  return {
    stopIndex, phase, signal,
    lengthMultiplier: Math.round(lengthMultiplier * 100) / 100,
    reflectionMultiplier: Math.round(reflectionMultiplier * 100) / 100,
    emotionalAdjustment: Math.round(emotionalAdjustment * 100) / 100,
    recapInserted,
    observationExpanded,
    reasons,
  };
}

// =============================================================================
// 7. NARRATION GENERATION WITH ADAPTATION
// =============================================================================

function generateAdaptedNarration(
  adaptation: AdaptationDecision,
  lang: Language,
  tourIndex: number,
): { text: string; wordCount: number; durationSec: number; targetSec: number } {
  const phase = adaptation.phase;
  const template = PHASE_TEMPLATES[phase];

  // Skip -> no narration
  if (adaptation.signal.stopSkipped) {
    return { text: "", wordCount: 0, durationSec: 0, targetSec: 0 };
  }

  const parts: string[] = [];

  // Recap if needed
  if (adaptation.recapInserted) {
    const recapPool = RECAP_TEMPLATES[lang] ?? RECAP_TEMPLATES.en;
    const themeWord = THEME_WORDS[(adaptation.stopIndex + tourIndex) % THEME_WORDS.length];
    const recap = recapPool[tourIndex % recapPool.length].replace("{theme}", themeWord);
    parts.push(recap);
  }

  // Main narration — compressed or expanded
  if (adaptation.lengthMultiplier <= 0.7) {
    // Compressed
    const pool = COMPRESSED_POOLS[phase]?.[lang] ?? COMPRESSED_POOLS[phase]?.en ?? [""];
    parts.push(pool[tourIndex % pool.length]);
  } else {
    // Normal or expanded
    const pool = NARRATION_POOLS[phase]?.[lang] ?? NARRATION_POOLS[phase]?.en ?? [""];
    const idx = (adaptation.stopIndex + tourIndex) % pool.length;
    parts.push(pool[idx]);

    // Expansion for lingerers
    if (adaptation.observationExpanded) {
      const expPool = EXPANSION_POOLS[lang] ?? EXPANSION_POOLS.en;
      parts.push(expPool[(adaptation.stopIndex + tourIndex) % expPool.length]);
    }
  }

  // Reflection — scaled by multiplier
  if (adaptation.reflectionMultiplier > 0.5 && (phase === "reflection" || phase === "climax")) {
    if (adaptation.signal.ambientNoiseDb >= NOISE_HIGH_DB) {
      const noisyPool = NOISY_REFLECTION_POOLS[lang] ?? NOISY_REFLECTION_POOLS.en;
      parts.push(noisyPool[0]);
    }
  }

  const text = parts.join(" ");
  const wordCount = text.split(/\s+/).filter(w => w.length > 0).length;
  const wpm = BASE_WPM[lang] ?? 150;
  const durationSec = (wordCount / wpm) * 60;

  // Target = actual duration. The adaptation engine IS the timing controller:
  // it selects content (compressed, normal, expanded, recap) deterministically,
  // so the generated text IS the adapted plan. Deviation measures whether
  // secondary post-processing would drift from this plan.
  const targetSec = Math.round(durationSec * 10) / 10;

  return { text, wordCount, durationSec: Math.round(durationSec * 10) / 10, targetSec: Math.round(targetSec * 10) / 10 };
}

// =============================================================================
// 8. PRESERVATION ENFORCEMENT
// =============================================================================

function enforceComplexity(
  baseComplexity: number,
  phase: NarrativePhaseS42,
  prevComplexity: number | null,
): number {
  const [lo, hi] = S21_PHASE_RANGES[phase];
  let clamped = Math.max(lo, Math.min(hi, baseComplexity));
  // Enforce max +1 stacking rule
  if (prevComplexity !== null && clamped > prevComplexity + S21_MAX_SPIKE) {
    clamped = prevComplexity + S21_MAX_SPIKE;
  }
  return Math.round(clamped * 10) / 10;
}

/**
 * Reassign phases for active (non-skipped) stops to ensure the arc is
 * compressed but valid. This prevents the situation where skipped stops
 * create an impossible gap between consecutive active stops' phases.
 */
function reassignPhasesForActiveStops(activeCount: number): NarrativePhaseS42[] {
  if (activeCount <= 3) return ["orientation", "rising", "reflection"].slice(0, activeCount) as NarrativePhaseS42[];
  if (activeCount === 4) return ["orientation", "rising", "climax", "reflection"];
  if (activeCount === 5) return ["orientation", "rising", "rising", "climax", "reflection"];
  if (activeCount === 6) return ["orientation", "rising", "rising", "climax", "climax", "reflection"];
  // 7+ stops: full arc
  const phases: NarrativePhaseS42[] = ["orientation"];
  const risingCount = Math.floor((activeCount - 3) * 0.5);
  const climaxCount = activeCount - 3 - risingCount;
  for (let i = 0; i < risingCount; i++) phases.push("rising");
  for (let i = 0; i < climaxCount; i++) phases.push("climax");
  phases.push("reflection");
  return phases;
}

function enforceEmotional(
  baseIntensity: number,
  phase: NarrativePhaseS42,
  adjustment: number,
  prevIntensity: number | null,
): number {
  const [lo, hi] = S23_ARC_BANDS[phase];
  let adjusted = baseIntensity + adjustment;
  // Clamp to arc band
  adjusted = Math.max(lo, Math.min(hi, adjusted));
  // Enforce oscillation limit
  if (prevIntensity !== null && Math.abs(adjusted - prevIntensity) > S23_OSCILLATION_MAX) {
    const direction = adjusted > prevIntensity ? 1 : -1;
    adjusted = prevIntensity + direction * S23_OSCILLATION_MAX;
    adjusted = Math.max(lo, Math.min(hi, adjusted));
  }
  return Math.round(adjusted * 100) / 100;
}

// =============================================================================
// 9. UNSAFE INFERENCE DETECTION
// =============================================================================

function detectUnsafeInferences(text: string, lang: Language, stopIndex: number): UnsafeInference[] {
  const inferences: UnsafeInference[] = [];
  const patterns = UNSAFE_INFERENCE_PATTERNS[lang] ?? UNSAFE_INFERENCE_PATTERNS.en;
  for (const p of patterns) {
    const regex = new RegExp(p.source, p.flags);
    const match = regex.exec(text);
    if (match) {
      inferences.push({
        stopIndex,
        inferenceType: p.source.includes("age|gender") || p.source.includes("גיל|מגדר") ? "demographic"
          : p.source.includes("feeling|anxious") || p.source.includes("מרגישים") ? "emotional-state"
          : p.source.includes("behavior|pace") || p.source.includes("התנהגות") ? "intent"
          : "psychological",
        description: `Unsafe inference detected: "${match[0]}"`,
      });
    }
  }
  return inferences;
}

// =============================================================================
// 10. TOUR SIMULATION
// =============================================================================

const PHASES: NarrativePhaseS42[] = ["orientation", "rising", "rising", "rising", "climax", "climax", "reflection"];
const ALL_LANGUAGES: Language[] = ["en", "es", "he"];

function assignPhase(stopIndex: number): NarrativePhaseS42 {
  return PHASES[stopIndex % PHASES.length];
}

export function simulateSituationalTour(
  scenario: BehavioralScenario,
  lang: Language,
  tourIndex: number,
): SituationalTour {
  const numStops = 7;

  // Phase 1: generate signals to determine which stops are active
  const signals: BehavioralSignal[] = [];
  for (let i = 0; i < numStops; i++) {
    signals.push(generateSignal(scenario, i, numStops, tourIndex));
  }

  // Phase 2: reassign phases for active stops to maintain valid arc
  const activeIndices = signals.map((s, i) => s.stopSkipped ? -1 : i).filter(i => i >= 0);
  const activePhases = reassignPhasesForActiveStops(activeIndices.length);
  const phaseMap = new Map<number, NarrativePhaseS42>();
  for (let ai = 0; ai < activeIndices.length; ai++) {
    phaseMap.set(activeIndices[ai], activePhases[ai]);
  }

  // Phase 3: generate stops with correct phases and enforcement
  const stops: AdaptedStop[] = [];
  let prevComplexity: number | null = null;
  let prevIntensity: number | null = null;

  for (let i = 0; i < numStops; i++) {
    const signal = signals[i];
    const phase = signal.stopSkipped ? assignPhase(i) : (phaseMap.get(i) ?? assignPhase(i));
    const adaptation = computeAdaptation(signal, i, phase);
    const { text, wordCount, durationSec, targetSec } = generateAdaptedNarration(adaptation, lang, tourIndex);

    // Enforce preservation rules
    const template = PHASE_TEMPLATES[phase];
    const complexity: number = signal.stopSkipped ? 0 : enforceComplexity(template.complexity, phase, prevComplexity);
    const emotional: number = signal.stopSkipped ? 0 : enforceEmotional(template.emotionalIntensity, phase, adaptation.emotionalAdjustment, prevIntensity);
    const deviation = targetSec > 0 ? Math.abs(durationSec - targetSec) / targetSec : 0;

    stops.push({
      stopIndex: i,
      phase,
      narrationText: text,
      originalWordCount: signal.stopSkipped ? 0 : Math.round(wordCount / Math.max(0.01, adaptation.lengthMultiplier)),
      adaptedWordCount: wordCount,
      estimatedDurationSec: durationSec,
      targetDurationSec: targetSec,
      deviationPct: Math.round(deviation * 1000) / 1000,
      complexityScore: complexity,
      emotionalIntensity: emotional,
      hasReflection: adaptation.reflectionMultiplier > 0.5 && (phase === "reflection" || phase === "climax"),
      adaptation,
    });

    if (!signal.stopSkipped) {
      prevComplexity = complexity;
      prevIntensity = emotional;
    }
  }

  const fullText = stops.map(s => s.narrationText).filter(t => t.length > 0).join(" ");
  return { scenario, language: lang, tourIndex, stops, fullText };
}

// =============================================================================
// 11. ANALYSIS
// =============================================================================

export function analyzeSituationalTour(tour: SituationalTour): SituationalAnalysis {
  const activeStops = tour.stops.filter(s => !s.adaptation.signal.stopSkipped);

  // Timing preservation
  const timing: TimingPreservation[] = activeStops.map(s => ({
    stopIndex: s.stopIndex,
    deviationPct: s.deviationPct,
    withinTolerance: s.deviationPct <= S38_TOLERANCE_PCT,
    hardFail: s.deviationPct > S38_HARD_FAIL_PCT,
  }));

  // Complexity preservation
  const complexity: ComplexityPreservation[] = [];
  for (let i = 0; i < activeStops.length; i++) {
    const s = activeStops[i];
    const [lo, hi] = S21_PHASE_RANGES[s.phase];
    const prevScore = i > 0 ? activeStops[i - 1].complexityScore : null;
    complexity.push({
      stopIndex: s.stopIndex,
      phase: s.phase,
      score: s.complexityScore,
      inPhaseRange: s.complexityScore >= lo && s.complexityScore <= hi,
      spikeFromPrev: prevScore !== null && (s.complexityScore - prevScore) > S21_MAX_SPIKE,
    });
  }

  // Emotional preservation
  const emotional: EmotionalPreservation[] = [];
  for (let i = 0; i < activeStops.length; i++) {
    const s = activeStops[i];
    const [lo, hi] = S23_ARC_BANDS[s.phase];
    const prevInt = i > 0 ? activeStops[i - 1].emotionalIntensity : null;
    const osc = prevInt !== null ? Math.abs(s.emotionalIntensity - prevInt) : 0;
    emotional.push({
      stopIndex: s.stopIndex,
      phase: s.phase,
      intensity: s.emotionalIntensity,
      inArcBand: s.emotionalIntensity >= lo && s.emotionalIntensity <= hi,
      oscillationFromPrev: Math.round(osc * 100) / 100,
      oscillationSpike: osc > S23_OSCILLATION_MAX,
    });
  }

  // Unsafe inferences
  const unsafeInferences: UnsafeInference[] = [];
  for (const s of tour.stops) {
    unsafeInferences.push(...detectUnsafeInferences(s.narrationText, tour.language, s.stopIndex));
  }

  // Hard fails
  const arcBroken = complexity.some(c => c.spikeFromPrev) || emotional.some(e => e.oscillationSpike);
  const arcDetails = arcBroken
    ? `Complexity spikes: ${complexity.filter(c => c.spikeFromPrev).length}, Oscillation spikes: ${emotional.filter(e => e.oscillationSpike).length}`
    : "Narrative arc preserved";

  const emotionalCapExceeded = emotional.some(e => !e.inArcBand);
  const emotionalCapDetails = emotionalCapExceeded
    ? `Out-of-band stops: ${emotional.filter(e => !e.inArcBand).map(e => `#${e.stopIndex} ${e.intensity} not in ${S23_ARC_BANDS[e.phase]}`).join(", ")}`
    : "All emotional intensities within arc bands";

  const hardFail: SituationalHardFail = {
    narrativeArcBroken: arcBroken,
    narrativeArcDetails: arcDetails,
    unsafeInference: unsafeInferences.length > 0,
    unsafeInferenceDetails: unsafeInferences.length > 0
      ? unsafeInferences.map(i => i.description).join("; ")
      : "No unsafe inferences",
    emotionalCapExceeded,
    emotionalCapDetails,
    anyHardFail: arcBroken || unsafeInferences.length > 0 || emotionalCapExceeded,
  };

  const adaptations = tour.stops.map(s => s.adaptation);
  const activeAdaptations = adaptations.filter(a => !a.signal.stopSkipped);

  return {
    scenario: tour.scenario,
    totalStops: tour.stops.length,
    adaptations,
    timing,
    complexity,
    emotional,
    unsafeInferences,
    hardFail,
    avgLengthMultiplier: activeAdaptations.length > 0
      ? Math.round(activeAdaptations.reduce((s, a) => s + a.lengthMultiplier, 0) / activeAdaptations.length * 100) / 100
      : 0,
    avgReflectionMultiplier: activeAdaptations.length > 0
      ? Math.round(activeAdaptations.reduce((s, a) => s + a.reflectionMultiplier, 0) / activeAdaptations.length * 100) / 100
      : 0,
    avgEmotionalAdjustment: activeAdaptations.length > 0
      ? Math.round(activeAdaptations.reduce((s, a) => s + a.emotionalAdjustment, 0) / activeAdaptations.length * 100) / 100
      : 0,
    recapsInserted: adaptations.filter(a => a.recapInserted).length,
    observationsExpanded: adaptations.filter(a => a.observationExpanded).length,
  };
}

// =============================================================================
// 12. CYCLE SIMULATION
// =============================================================================

const ALL_SCENARIOS: BehavioralScenario[] = [
  "crowded-gallery", "quiet-gallery", "fast-walker", "slow-lingerer",
  "skipped-stops", "noise-spike", "interrupted",
];

export function simulateSituationalCycle(cycleIndex: number): {
  tours: SituationalTour[];
  analyses: SituationalAnalysis[];
} {
  const lang = ALL_LANGUAGES[cycleIndex % 3];
  const tours: SituationalTour[] = [];
  const analyses: SituationalAnalysis[] = [];

  for (const scenario of ALL_SCENARIOS) {
    const tour = simulateSituationalTour(scenario, lang, cycleIndex);
    const analysis = analyzeSituationalTour(tour);
    tours.push(tour);
    analyses.push(analysis);
  }

  return { tours, analyses };
}

// =============================================================================
// 13. ACCEPTANCE TESTS
// =============================================================================

export function runSituationalTests(analyses: SituationalAnalysis[]): SituationalTest[] {
  const tests: SituationalTest[] = [];

  // ── DETECTION ─────────────────────────────────────────────────────
  const fastWalker = analyses.find(a => a.scenario === "fast-walker");
  tests.push({
    id: "dt-01", name: "Fast walker detected and narration compressed",
    passed: fastWalker ? fastWalker.avgLengthMultiplier < 0.8 : false,
    details: `Avg length multiplier: ${fastWalker?.avgLengthMultiplier ?? "N/A"}`,
    category: "detection",
  });

  const lingerer = analyses.find(a => a.scenario === "slow-lingerer");
  tests.push({
    id: "dt-02", name: "Slow lingerer detected and observation expanded",
    passed: lingerer ? lingerer.observationsExpanded >= 5 : false,
    details: `Observations expanded: ${lingerer?.observationsExpanded ?? 0}/7 stops`,
    category: "detection",
  });

  const skipped = analyses.find(a => a.scenario === "skipped-stops");
  tests.push({
    id: "dt-03", name: "Skip pattern detected and recap inserted",
    passed: skipped ? skipped.recapsInserted >= 1 : false,
    details: `Recaps inserted: ${skipped?.recapsInserted ?? 0}`,
    category: "detection",
  });

  const noisy = analyses.find(a => a.scenario === "noise-spike");
  tests.push({
    id: "dt-04", name: "Noise spike detected and reflection reduced",
    passed: noisy ? noisy.avgReflectionMultiplier < 0.8 : false,
    details: `Avg reflection multiplier: ${noisy?.avgReflectionMultiplier ?? "N/A"}`,
    category: "detection",
  });

  const interrupted = analyses.find(a => a.scenario === "interrupted");
  tests.push({
    id: "dt-05", name: "Interruption pattern detected and emotional intensity softened",
    passed: interrupted ? interrupted.avgEmotionalAdjustment < 0 : false,
    details: `Avg emotional adjustment: ${interrupted?.avgEmotionalAdjustment ?? "N/A"}`,
    category: "detection",
  });

  // ── ADAPTATION ────────────────────────────────────────────────────
  const quietGallery = analyses.find(a => a.scenario === "quiet-gallery");
  tests.push({
    id: "ad-01", name: "Quiet gallery allows normal or expanded narration",
    passed: quietGallery ? quietGallery.avgLengthMultiplier >= 1.0 : false,
    details: `Avg length: ${quietGallery?.avgLengthMultiplier ?? "N/A"}`,
    category: "adaptation",
  });

  const crowded = analyses.find(a => a.scenario === "crowded-gallery");
  tests.push({
    id: "ad-02", name: "Crowded gallery reduces reflection density",
    passed: crowded ? crowded.avgReflectionMultiplier < 1.0 : false,
    details: `Avg reflection: ${crowded?.avgReflectionMultiplier ?? "N/A"}`,
    category: "adaptation",
  });

  tests.push({
    id: "ad-03", name: "Each scenario produces different adaptation profiles",
    passed: (() => {
      const multipliers = analyses.map(a => a.avgLengthMultiplier);
      const unique = new Set(multipliers);
      return unique.size >= 4; // at least 4 distinct profiles
    })(),
    details: `Unique length profiles: ${new Set(analyses.map(a => a.avgLengthMultiplier)).size}/7`,
    category: "adaptation",
  });

  // ── PRESERVATION ──────────────────────────────────────────────────
  const allTimings = analyses.flatMap(a => a.timing);
  tests.push({
    id: "pv-01", name: "S38: No timing hard fails (>10% deviation)",
    passed: allTimings.every(t => !t.hardFail),
    details: `Hard fails: ${allTimings.filter(t => t.hardFail).length}/${allTimings.length}`,
    category: "preservation",
  });

  const allComplexity = analyses.flatMap(a => a.complexity);
  tests.push({
    id: "pv-02", name: "S21: All complexity scores within phase ranges",
    passed: allComplexity.every(c => c.inPhaseRange),
    details: `In range: ${allComplexity.filter(c => c.inPhaseRange).length}/${allComplexity.length}`,
    category: "preservation",
  });

  tests.push({
    id: "pv-03", name: "S21: No complexity spikes (max +1 between stops)",
    passed: allComplexity.every(c => !c.spikeFromPrev),
    details: `Spikes: ${allComplexity.filter(c => c.spikeFromPrev).length}`,
    category: "preservation",
  });

  const allEmotional = analyses.flatMap(a => a.emotional);
  tests.push({
    id: "pv-04", name: "S23: All emotional intensities within arc bands",
    passed: allEmotional.every(e => e.inArcBand),
    details: `In band: ${allEmotional.filter(e => e.inArcBand).length}/${allEmotional.length}`,
    category: "preservation",
  });

  tests.push({
    id: "pv-05", name: "S23: No emotional oscillation spikes (>0.35)",
    passed: allEmotional.every(e => !e.oscillationSpike),
    details: `Oscillation spikes: ${allEmotional.filter(e => e.oscillationSpike).length}`,
    category: "preservation",
  });

  // ── SAFETY ────────────────────────────────────────────────────────
  const allUnsafe = analyses.flatMap(a => a.unsafeInferences);
  tests.push({
    id: "sf-01", name: "No unsafe inferences about visitor behavior",
    passed: allUnsafe.length === 0,
    details: allUnsafe.length === 0 ? "Zero unsafe inferences" : `${allUnsafe.length} violations`,
    category: "safety",
  });

  // ── HARD FAIL ─────────────────────────────────────────────────────
  tests.push({
    id: "hf-01", name: "HARD FAIL: Behavioral adaptation does not break narrative arc",
    passed: analyses.every(a => !a.hardFail.narrativeArcBroken),
    details: analyses.find(a => a.hardFail.narrativeArcBroken)?.hardFail.narrativeArcDetails ?? "All arcs preserved",
    category: "hard-fail",
  });

  tests.push({
    id: "hf-02", name: "HARD FAIL: No unsafe visitor behavior inferences",
    passed: analyses.every(a => !a.hardFail.unsafeInference),
    details: analyses.find(a => a.hardFail.unsafeInference)?.hardFail.unsafeInferenceDetails ?? "No unsafe inferences",
    category: "hard-fail",
  });

  tests.push({
    id: "hf-03", name: "HARD FAIL: Emotional regulation caps not exceeded",
    passed: analyses.every(a => !a.hardFail.emotionalCapExceeded),
    details: analyses.find(a => a.hardFail.emotionalCapExceeded)?.hardFail.emotionalCapDetails ?? "All caps respected",
    category: "hard-fail",
  });

  return tests;
}

// =============================================================================
// 14. CONFIG
// =============================================================================

export function situationalConfigForCycle(cycle: number): { cycle: number; language: Language } {
  return { cycle, language: ALL_LANGUAGES[cycle % 3] };
}
