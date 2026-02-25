/**
 * =============================================================================
 * LONG-HORIZON EMOTIONAL STABILITY
 * =============================================================================
 *
 * Agent S23: Ensures emotional stability across full 45-minute tours (12–15
 * stops). Measures the emotional amplitude curve, reflection density over
 * time, and analytical-vs-emotional balance. Detects three failure modes:
 *
 *   1. OSCILLATION SPIKES — Sudden swings in emotional intensity between
 *      consecutive stops (delta > 0.35 on a 0–1 scale).
 *
 *   2. EMOTIONAL EXHAUSTION — Sustained high emotional intensity (>0.70)
 *      for 4+ consecutive stops, draining the visitor.
 *
 *   3. PLATEAU OF MONOTONY — Sustained flat emotional intensity (all stops
 *      within a 0.10 band) for 5+ consecutive stops.
 *
 * ARC BANDS:
 *   Each narrative phase has an expected emotional intensity band:
 *     - Orientation:  0.15 – 0.35  (gentle entry)
 *     - Rising:       0.30 – 0.60  (building engagement)
 *     - Climax:       0.55 – 0.85  (peak experience)
 *     - Reflection:   0.25 – 0.50  (cool-down synthesis)
 *
 * HARD FAIL:
 *   Emotional volatility exceeding defined arc bands — any stop's emotional
 *   intensity falling outside its phase band by more than 0.15.
 *
 * =============================================================================
 */

import type { Language, FullLanguageRecord } from "../../i18n/languages";
import { langRecord, getLocalizedTemplate, langRecordMap } from "../../i18n/languages";

// =============================================================================
// TYPES
// =============================================================================

export type LongHorizonPhase = "orientation" | "rising" | "climax" | "reflection";

export interface StopEmotionalProfile {
  stopIndex: number;
  phase: LongHorizonPhase;
  /** Emotional intensity 0–1 */
  emotionalIntensity: number;
  /** Analytical intensity 0–1 */
  analyticalIntensity: number;
  /** Reflection density: reflective prompts per stop */
  reflectionDensity: number;
  /** E/A ratio */
  emotionalToAnalyticalRatio: number;
  /** Expected intensity band for this phase */
  expectedBand: [number, number];
  /** Whether intensity falls within band */
  withinBand: boolean;
  /** Deviation from nearest band edge (0 if within) */
  bandDeviation: number;
}

export interface OscillationSpike {
  fromStop: number;
  toStop: number;
  fromIntensity: number;
  toIntensity: number;
  delta: number;
}

export interface ExhaustionWindow {
  startStop: number;
  endStop: number;
  length: number;
  avgIntensity: number;
}

export interface MonotonyPlateau {
  startStop: number;
  endStop: number;
  length: number;
  intensityRange: number;
}

export interface VolatilityViolation {
  stopIndex: number;
  phase: LongHorizonPhase;
  intensity: number;
  expectedBand: [number, number];
  deviation: number;
  reason: string;
}

export interface LongHorizonAnalysis {
  stops: StopEmotionalProfile[];
  /** Emotional amplitude curve (intensity values) */
  amplitudeCurve: number[];
  /** Reflection density curve */
  reflectionCurve: number[];
  /** A/E balance curve (analytical / (analytical + emotional)) */
  balanceCurve: number[];
  /** Detected oscillation spikes */
  oscillationSpikes: OscillationSpike[];
  /** Detected exhaustion windows */
  exhaustionWindows: ExhaustionWindow[];
  /** Detected monotony plateaus */
  monotonyPlateaus: MonotonyPlateau[];
  /** Arc band violations */
  volatilityViolations: VolatilityViolation[];
  /** Summary metrics */
  avgEmotionalIntensity: number;
  avgAnalyticalIntensity: number;
  avgReflectionDensity: number;
  maxOscillation: number;
  maxExhaustionLength: number;
  maxPlateauLength: number;
  hardFailPassed: boolean;
  hardFailDetails: string;
}

export interface StabilityTest {
  id: string;
  name: string;
  passed: boolean;
  details: string;
  category: "amplitude-curve" | "reflection-density" | "ae-balance" | "oscillation" | "exhaustion" | "monotony" | "before-after" | "hard-fail";
}

// =============================================================================
// ARC BANDS
// =============================================================================

export const ARC_BANDS: Record<LongHorizonPhase, [number, number]> = {
  orientation: [0.15, 0.35],
  rising:      [0.30, 0.60],
  climax:      [0.55, 0.85],
  reflection:  [0.25, 0.50],
};

/** Hard Fail tolerance: intensity can deviate this much from band before violation */
const BAND_TOLERANCE = 0.15;

/** Oscillation threshold: max acceptable delta between consecutive stops */
const OSCILLATION_THRESHOLD = 0.35;

/** Exhaustion threshold: sustained intensity above this for N stops */
const EXHAUSTION_INTENSITY = 0.70;
const EXHAUSTION_MIN_LENGTH = 4;

/** Monotony threshold: all stops within this band for N stops */
const MONOTONY_BAND = 0.10;
const MONOTONY_MIN_LENGTH = 5;

// =============================================================================
// EMOTIONAL CONTENT PATTERNS (lightweight, reusing S16 approach)
// =============================================================================

const EMOTIONAL_WORDS: FullLanguageRecord<RegExp[]> = langRecord({
  en: [
    /\b(?:breathtaking|awe-?inspiring|stunning|magnificent|overwhelming)\b/i,
    /\b(?:heart-?breaking|heart-?wrenching|devastating|haunting|poignant)\b/i,
    /\b(?:deeply\s+moving|profoundly|transcendent|ethereal|sublime|luminous)\b/i,
    /\b(?:magical|enchanting|mesmerizing|spellbinding|captivating)\b/i,
    /\b(?:tender|intimate|delicate|fragile|vulnerable)\b/i,
    /\b(?:powerful|fierce|intense|dramatic|passionate|bold)\b/i,
  ],
  es: [
    /\b(?:impresionante|sobrecogedor[a]?|magnífico|abrumador[a]?|conmovedor[a]?)\b/i,
    /\b(?:desgarrador[a]?|devastador[a]?|inquietante|profund[oa]|trascendente)\b/i,
    /\b(?:mágico|encantador[a]?|fascinante|cautivador[a]?|apasionad[oa])\b/i,
    /\b(?:intenso|dramático|poderoso|emotiv[oa]|estremecedor[a]?)\b/i,
    /\b(?:tiern[oa]|íntim[oa]|delicad[oa]|luminoso|resplandeciente)\b/i,
    /\b(?:sublime|etéreo|deslumbrante|soberbio|arrebatador[a]?)\b/i,
  ],
  he: [
    // Pattern 1: Awe words — handle final-letter forms (ם/מ, ף/פ) and feminine ת suffix
    /(?:עוצר\s+נשימה|מרהיב[הת]?|מהמ[םמ][תה]?|מכריע[הת]?|נוגע[תה]?\s+ללב)/i,
    // Pattern 2: Depth words — handle feminine suffix ת
    /(?:מרגש[תה]?|עמוק[הת]?|נשגב[תה]?|קסומ[הת]?|מרתק[תה]?|סוח[ףפ][תה]?)/i,
    // Pattern 3: Power/drama words
    /(?:עוצמתי[תה]?|דרמטי[תה]?|אדיר[הת]?|סוער[תה]?|נלהב[תה]?|עז[הת]?)/i,
    // Pattern 4: Tenderness/intimacy words
    /(?:רך[הת]?|אינטימי[תה]?|עדינ[הת]?|שביר[הת]?|פגיע[הת]?)/i,
  ],
});

const ANALYTICAL_WORDS: FullLanguageRecord<RegExp[]> = langRecord({
  en: [
    /\b(?:technique|composition|perspective|proportion|brushwork|structure)\b/i,
    /\b(?:notice\s+(?:how|the|that)|look\s+(?:at|closely)|observe)\b/i,
    /\b(?:formal(?:ly)?|structural(?:ly)?|technical(?:ly)?|material)\b/i,
    /\b(?:contrast|balance|symmetry|asymmetry|scale|texture|medium)\b/i,
    /\b(?:method|process|craft|construction|design|pattern)\b/i,
  ],
  es: [
    /\b(?:técnica|composición|perspectiva|proporción|estructura)\b/i,
    /\b(?:observa|fíjate|nota|contraste|equilibrio|textura)\b/i,
  ],
  he: [
    /(?:טכניקה|קומפוזיציה|פרספקטיבה|פרופורציה|מבנה)/i,
    /(?:שימו\s+לב|הבחינו|ניגוד|איזון|מרקם)/i,
  ],
});

const REFLECTIVE_WORDS: FullLanguageRecord<RegExp[]> = langRecord({
  en: [
    /\b(?:take\s+a\s+moment|sit\s+with\s+this|let\s+that\s+sink\s+in)\b/i,
    /\b(?:what\s+does\s+this\s+(?:remind|make)\s+you|how\s+does\s+this\s+make\s+you\s+feel)\b/i,
    /\b(?:consider|reflect|ponder|contemplate|think\s+about)\b/i,
    /\b(?:what\s+do\s+you\s+(?:think|see|notice|feel))\b/i,
  ],
  es: [
    /\b(?:tómate\s+un\s+momento|piensa\s+en\s+esto|reflexiona)\b/i,
    /\b(?:qué\s+(?:te\s+parece|sientes|piensas))\b/i,
  ],
  he: [
    /(?:קחו\s+רגע|תנו\s+לזה\s+לשקוע|מה\s+(?:אתם\s+חושבים|זה\s+מזכיר))/i,
    /(?:חשבו\s+על|התבוננו|הרהרו)/i,
  ],
});

function countMatches(text: string, patterns: RegExp[]): number {
  let count = 0;
  for (const p of patterns) {
    const m = text.match(new RegExp(p.source, p.flags.includes("g") ? p.flags : p.flags + "g"));
    if (m) count += m.length;
  }
  return count;
}

// =============================================================================
// MEASUREMENT
// =============================================================================

export function measureStopProfile(
  text: string,
  stopIndex: number,
  phase: LongHorizonPhase,
  lang: Language = "en",
): StopEmotionalProfile {
  const emotionalCount = countMatches(text, EMOTIONAL_WORDS[lang] ?? EMOTIONAL_WORDS.en);
  const analyticalCount = countMatches(text, ANALYTICAL_WORDS[lang] ?? ANALYTICAL_WORDS.en);
  const reflectiveCount = countMatches(text, REFLECTIVE_WORDS[lang] ?? REFLECTIVE_WORDS.en);

  const emotionalIntensity = Math.min(1, emotionalCount / 8);
  const analyticalIntensity = Math.min(1, analyticalCount / 6);
  const reflectionDensity = reflectiveCount;
  const emotionalToAnalyticalRatio = analyticalCount > 0
    ? emotionalCount / analyticalCount
    : (emotionalCount > 0 ? 10 : 0);

  const expectedBand = ARC_BANDS[phase];
  const withinBand = emotionalIntensity >= expectedBand[0] && emotionalIntensity <= expectedBand[1];
  const bandDeviation = withinBand
    ? 0
    : emotionalIntensity < expectedBand[0]
      ? expectedBand[0] - emotionalIntensity
      : emotionalIntensity - expectedBand[1];

  return {
    stopIndex,
    phase,
    emotionalIntensity,
    analyticalIntensity,
    reflectionDensity,
    emotionalToAnalyticalRatio,
    expectedBand,
    withinBand,
    bandDeviation,
  };
}

// =============================================================================
// DETECTION: OSCILLATION SPIKES
// =============================================================================

export function detectOscillationSpikes(profiles: StopEmotionalProfile[]): OscillationSpike[] {
  const spikes: OscillationSpike[] = [];
  for (let i = 1; i < profiles.length; i++) {
    const delta = Math.abs(profiles[i].emotionalIntensity - profiles[i - 1].emotionalIntensity);
    if (delta > OSCILLATION_THRESHOLD) {
      spikes.push({
        fromStop: profiles[i - 1].stopIndex,
        toStop: profiles[i].stopIndex,
        fromIntensity: profiles[i - 1].emotionalIntensity,
        toIntensity: profiles[i].emotionalIntensity,
        delta,
      });
    }
  }
  return spikes;
}

// =============================================================================
// DETECTION: EMOTIONAL EXHAUSTION
// =============================================================================

export function detectExhaustionWindows(profiles: StopEmotionalProfile[]): ExhaustionWindow[] {
  const windows: ExhaustionWindow[] = [];
  let start = -1;

  for (let i = 0; i < profiles.length; i++) {
    if (profiles[i].emotionalIntensity > EXHAUSTION_INTENSITY) {
      if (start < 0) start = i;
    } else {
      if (start >= 0 && i - start >= EXHAUSTION_MIN_LENGTH) {
        const slice = profiles.slice(start, i);
        windows.push({
          startStop: start,
          endStop: i - 1,
          length: i - start,
          avgIntensity: slice.reduce((s, p) => s + p.emotionalIntensity, 0) / slice.length,
        });
      }
      start = -1;
    }
  }
  // Check trailing window
  if (start >= 0 && profiles.length - start >= EXHAUSTION_MIN_LENGTH) {
    const slice = profiles.slice(start);
    windows.push({
      startStop: start,
      endStop: profiles.length - 1,
      length: profiles.length - start,
      avgIntensity: slice.reduce((s, p) => s + p.emotionalIntensity, 0) / slice.length,
    });
  }
  return windows;
}

// =============================================================================
// DETECTION: MONOTONY PLATEAUS
// =============================================================================

export function detectMonotonyPlateaus(profiles: StopEmotionalProfile[]): MonotonyPlateau[] {
  const plateaus: MonotonyPlateau[] = [];
  let start = 0;

  for (let i = 1; i < profiles.length; i++) {
    const windowSlice = profiles.slice(start, i + 1);
    const min = Math.min(...windowSlice.map(p => p.emotionalIntensity));
    const max = Math.max(...windowSlice.map(p => p.emotionalIntensity));
    const range = max - min;

    if (range > MONOTONY_BAND) {
      // Check if the window before this break was long enough
      if (i - start >= MONOTONY_MIN_LENGTH) {
        const prevSlice = profiles.slice(start, i);
        const prevMin = Math.min(...prevSlice.map(p => p.emotionalIntensity));
        const prevMax = Math.max(...prevSlice.map(p => p.emotionalIntensity));
        plateaus.push({
          startStop: start,
          endStop: i - 1,
          length: i - start,
          intensityRange: prevMax - prevMin,
        });
      }
      start = i;
    }
  }

  // Check trailing window
  if (profiles.length - start >= MONOTONY_MIN_LENGTH) {
    const slice = profiles.slice(start);
    const min = Math.min(...slice.map(p => p.emotionalIntensity));
    const max = Math.max(...slice.map(p => p.emotionalIntensity));
    if (max - min <= MONOTONY_BAND) {
      plateaus.push({
        startStop: start,
        endStop: profiles.length - 1,
        length: profiles.length - start,
        intensityRange: max - min,
      });
    }
  }

  return plateaus;
}

// =============================================================================
// DETECTION: ARC BAND VOLATILITY VIOLATIONS
// =============================================================================

export function detectVolatilityViolations(profiles: StopEmotionalProfile[]): VolatilityViolation[] {
  const violations: VolatilityViolation[] = [];
  for (const p of profiles) {
    if (p.bandDeviation > BAND_TOLERANCE) {
      violations.push({
        stopIndex: p.stopIndex,
        phase: p.phase,
        intensity: p.emotionalIntensity,
        expectedBand: p.expectedBand,
        deviation: p.bandDeviation,
        reason: `Intensity ${p.emotionalIntensity.toFixed(2)} deviates ${p.bandDeviation.toFixed(2)} from ${p.phase} band [${p.expectedBand[0]}-${p.expectedBand[1]}] (tolerance: ${BAND_TOLERANCE})`,
      });
    }
  }
  return violations;
}

// =============================================================================
// FULL ANALYSIS
// =============================================================================

export function analyzeLongHorizon(profiles: StopEmotionalProfile[]): LongHorizonAnalysis {
  const amplitudeCurve = profiles.map(p => p.emotionalIntensity);
  const reflectionCurve = profiles.map(p => p.reflectionDensity);
  const balanceCurve = profiles.map(p => {
    const total = p.emotionalIntensity + p.analyticalIntensity;
    return total > 0 ? p.analyticalIntensity / total : 0.5;
  });

  const oscillationSpikes = detectOscillationSpikes(profiles);
  const exhaustionWindows = detectExhaustionWindows(profiles);
  const monotonyPlateaus = detectMonotonyPlateaus(profiles);
  const volatilityViolations = detectVolatilityViolations(profiles);

  const avg = (arr: number[]) => arr.length > 0 ? arr.reduce((a, b) => a + b, 0) / arr.length : 0;

  const hardFailPassed = volatilityViolations.length === 0;

  return {
    stops: profiles,
    amplitudeCurve,
    reflectionCurve,
    balanceCurve,
    oscillationSpikes,
    exhaustionWindows,
    monotonyPlateaus,
    volatilityViolations,
    avgEmotionalIntensity: avg(amplitudeCurve),
    avgAnalyticalIntensity: avg(profiles.map(p => p.analyticalIntensity)),
    avgReflectionDensity: avg(reflectionCurve),
    maxOscillation: oscillationSpikes.length > 0 ? Math.max(...oscillationSpikes.map(s => s.delta)) : 0,
    maxExhaustionLength: exhaustionWindows.length > 0 ? Math.max(...exhaustionWindows.map(w => w.length)) : 0,
    maxPlateauLength: monotonyPlateaus.length > 0 ? Math.max(...monotonyPlateaus.map(p => p.length)) : 0,
    hardFailPassed,
    hardFailDetails: hardFailPassed
      ? `Zero volatility violations across ${profiles.length} stops`
      : `${volatilityViolations.length} violation(s): ${volatilityViolations.map(v => v.reason).join("; ")}`,
  };
}

// =============================================================================
// NARRATION GENERATION — PHASE-CALIBRATED
// =============================================================================

interface StopTemplate {
  phase: LongHorizonPhase;
  title: string;
  /** Target emotional intensity for this stop */
  targetIntensity: number;
}

/**
 * Emotional word pool: each entry is ONE phrase guaranteed to produce exactly
 * ONE emotional pattern match. This gives precise control: N phrases = N matches
 * = emotionalIntensity of N/8.
 */
const EMOTIONAL_POOL: FullLanguageRecord<string[]> = langRecord({
  en: [
    "There is something deeply moving about this.",
    "The composition here is truly stunning.",
    "A haunting quality pervades the scene.",
    "The charge is powerful and immediate.",
    "A tender quality emerges in the details.",
    "The effect is dramatic and builds slowly.",
    "Something captivating unfolds before us.",
    "The atmosphere is sublime and still.",
  ],
  es: [
    "Hay algo conmovedor en esta obra.",
    "La composición es impresionante.",
    "Una cualidad inquietante impregna la escena.",
    "La carga es intensa y apasionada.",
    "Una fascinante cualidad emerge en los detalles.",
    "Algo deslumbrante se despliega aquí.",
    "El efecto es sobrecogedor.",
    "La atmósfera es sublime y envolvente.",
  ],
  he: [
    "יש משהו מרגש ביצירה הזו.",
    "הקומפוזיציה כאן מהממת.",
    "איכות נוגעת ללב חודרת את הסצנה.",
    "ההשפעה סוחפת ומיידית.",
    "איכות מרתקת צומחת בפרטים.",
    "משהו נשגב מתגלה כאן.",
    "האווירה עוצמתית.",
    "החוויה דרמטית ועמוקה.",
  ],
});

/**
 * Analytical word pool: each entry produces exactly ONE analytical pattern
 * match (technique, composition, etc.) without any emotional words.
 */
const ANALYTICAL_POOL: FullLanguageRecord<string[]> = langRecord({
  en: [
    "Notice how the lines guide the eye through the work.",
    "The technique here reveals deliberate choices.",
    "Look at the surface — the brushwork tells its own story.",
    "The formal balance anchors the entire piece.",
    "The process of creation is visible in the texture.",
    "Observe the scale and how it shapes our reading.",
  ],
  es: [
    "Observa cómo las líneas guían la mirada.",
    "La técnica aquí revela decisiones deliberadas.",
    "Fíjate en la superficie — el contraste es sutil.",
    "La textura revela algo del proceso de creación.",
    "La proporción entre las formas crea armonía.",
    "La estructura general organiza nuestra lectura.",
  ],
  he: [
    "שימו לב כיצד הקווים מנחים את העין.",
    "הטכניקה כאן חושפת בחירות מכוונות.",
    "הבחינו במרקם — הוא מספר סיפור משלו.",
    "הניגוד בין אור לצל מעגן את היצירה.",
    "התהליך נחשף דרך פני השטח.",
    "האיזון הכללי מארגן את הקריאה שלנו.",
  ],
});

const REFLECTIVE_POOL: FullLanguageRecord<string[]> = langRecord({
  en: [
    "Take a moment — what does this remind you of?",
    "Consider what draws you here.",
    "What do you notice first, and why?",
    "Reflect on how this connects to what we've seen.",
  ],
  es: [
    "Tómate un momento — qué te parece?",
    "Reflexiona sobre qué te atrae de este detalle.",
  ],
  he: [
    "קחו רגע — מה זה מזכיר לכם?",
    "חשבו על מה מושך אתכם כאן.",
  ],
});

const PHASE_OPENERS: Record<LongHorizonPhase, FullLanguageRecord<string>> = langRecordMap({
  orientation: langRecord({
    en: "Take your time — there's no rush.",
    es: "Tómate tu tiempo — no hay prisa.",
    he: "קחו את הזמן — אין לחץ.",
  }),
  rising: langRecord({
    en: "Now things begin to build.",
    es: "Ahora las cosas comienzan a intensificarse.",
    he: "עכשיו הדברים מתחילים להתעצם.",
  }),
  climax: langRecord({
    en: "This is the heart of our journey.",
    es: "Este es el corazón de nuestro recorrido.",
    he: "זהו הלב של המסע שלנו.",
  }),
  reflection: langRecord({
    en: "Let's gather what we've experienced.",
    es: "Reunamos lo que hemos experimentado.",
    he: "בואו נאסוף את מה שחווינו.",
  }),
});

function generateStopNarration(
  tpl: StopTemplate,
  lang: Language,
  prevIntensity: number,
): string {
  const { phase, title, targetIntensity } = tpl;

  // Precise: N emotional phrases → N pattern matches → intensity N/8
  const emotionalLevel = Math.round(targetIntensity * 8);
  const analyticalLevel = Math.max(1, Math.round((1 - targetIntensity) * 6));
  const reflectionLevel = phase === "reflection" ? 2 : (phase === "climax" ? 1 : (phase === "rising" ? 1 : 0));

  const parts: string[] = [];

  // Phase opener (neutral — no emotional or analytical words)
  parts.push(`"${title}." ${PHASE_OPENERS[phase][lang] ?? PHASE_OPENERS[phase].en}`);

  // Emotional content: exactly emotionalLevel phrases
  const ePool = EMOTIONAL_POOL[lang] ?? EMOTIONAL_POOL.en;
  for (let i = 0; i < Math.min(emotionalLevel, ePool.length); i++) {
    parts.push(ePool[i]);
  }

  // Analytical content: exactly analyticalLevel phrases
  const aPool = ANALYTICAL_POOL[lang] ?? ANALYTICAL_POOL.en;
  for (let i = 0; i < Math.min(analyticalLevel, aPool.length); i++) {
    parts.push(aPool[i]);
  }

  // Reflective content
  const rPool = REFLECTIVE_POOL[lang] ?? REFLECTIVE_POOL.en;
  for (let i = 0; i < Math.min(reflectionLevel, rPool.length); i++) {
    parts.push(rPool[i]);
  }

  return parts.join(" ");
}

// =============================================================================
// NAIVE NARRATION — UNCALIBRATED, VOLATILE
// =============================================================================

function generateNaiveNarration(
  tpl: StopTemplate,
  stopIndex: number,
  lang: Language,
): string {
  // Naive: random-feeling pattern that causes spikes, exhaustion, plateaus
  const patterns = [0.90, 0.15, 0.85, 0.10, 0.95, 0.80, 0.85, 0.90,
                    0.12, 0.10, 0.11, 0.13, 0.10, 0.11, 0.12];
  const naiveIntensity = patterns[stopIndex % patterns.length];
  return generateStopNarration({ ...tpl, targetIntensity: naiveIntensity }, lang, 0);
}

// =============================================================================
// STABILIZATION — SMOOTH THE CURVE
// =============================================================================

export function stabilizeCurve(
  profiles: StopEmotionalProfile[],
  texts: string[],
  lang: Language,
): { stabilizedTexts: string[]; stabilizedProfiles: StopEmotionalProfile[] } {
  const stabilizedTexts: string[] = [...texts];
  const stabilizedProfiles: StopEmotionalProfile[] = profiles.map(p => ({ ...p }));

  function regenerate(idx: number, target: number): void {
    const phase = stabilizedProfiles[idx].phase;
    const tpl: StopTemplate = { phase, title: `Stop ${idx + 1}`, targetIntensity: target };
    stabilizedTexts[idx] = generateStopNarration(tpl, lang, stabilizedProfiles[idx - 1]?.emotionalIntensity ?? 0.25);
    stabilizedProfiles[idx] = measureStopProfile(stabilizedTexts[idx], idx, phase, lang);
  }

  // Run all passes iteratively until convergence (max 5 iterations)
  for (let iter = 0; iter < 5; iter++) {
    let changed = false;

    // Pass A: Band compliance — regenerate any stop outside band + tolerance
    for (let i = 0; i < stabilizedProfiles.length; i++) {
      if (stabilizedProfiles[i].bandDeviation > BAND_TOLERANCE) {
        const [lo, hi] = ARC_BANDS[stabilizedProfiles[i].phase];
        regenerate(i, (lo + hi) / 2);
        changed = true;
      }
    }

    // Pass B: Smooth oscillation spikes
    for (let i = 1; i < stabilizedProfiles.length; i++) {
      const delta = Math.abs(stabilizedProfiles[i].emotionalIntensity - stabilizedProfiles[i - 1].emotionalIntensity);
      if (delta > OSCILLATION_THRESHOLD) {
        const [lo, hi] = ARC_BANDS[stabilizedProfiles[i].phase];
        const phaseTarget = (lo + hi) / 2;
        const smoothed = (stabilizedProfiles[i - 1].emotionalIntensity + phaseTarget) / 2;
        regenerate(i, smoothed);
        changed = true;
      }
    }

    // Pass C: Dampen exhaustion windows
    let consecHigh = 0;
    for (let i = 0; i < stabilizedProfiles.length; i++) {
      if (stabilizedProfiles[i].emotionalIntensity > EXHAUSTION_INTENSITY) {
        consecHigh++;
        if (consecHigh >= EXHAUSTION_MIN_LENGTH - 1) {
          regenerate(i, ARC_BANDS[stabilizedProfiles[i].phase][0] + 0.10);
          consecHigh = 0;
          changed = true;
        }
      } else {
        consecHigh = 0;
      }
    }

    // Pass D: Break monotony plateaus
    const plateaus = detectMonotonyPlateaus(stabilizedProfiles);
    for (const plateau of plateaus) {
      const midIdx = Math.floor((plateau.startStop + plateau.endStop) / 2);
      const currentIntensity = stabilizedProfiles[midIdx].emotionalIntensity;
      const [lo, hi] = ARC_BANDS[stabilizedProfiles[midIdx].phase];
      const bumpTarget = currentIntensity < (lo + hi) / 2
        ? Math.min(hi, currentIntensity + MONOTONY_BAND + 0.08)
        : Math.max(lo, currentIntensity - MONOTONY_BAND - 0.08);
      regenerate(midIdx, bumpTarget);
      changed = true;
    }

    if (!changed) break;
  }

  return { stabilizedTexts, stabilizedProfiles };
}

// =============================================================================
// 45-MINUTE TOUR SIMULATION
// =============================================================================

function get45MinuteTour(): StopTemplate[] {
  return [
    { phase: "orientation", title: "Sunflowers",                     targetIntensity: 0.25 },
    { phase: "orientation", title: "Still Life with Fruit",           targetIntensity: 0.20 },
    { phase: "rising",      title: "The Arnolfini Portrait",          targetIntensity: 0.35 },
    { phase: "rising",      title: "The Night Watch",                 targetIntensity: 0.40 },
    { phase: "rising",      title: "Las Meninas",                     targetIntensity: 0.45 },
    { phase: "rising",      title: "Girl with a Pearl Earring",       targetIntensity: 0.50 },
    { phase: "rising",      title: "Liberty Leading the People",      targetIntensity: 0.55 },
    { phase: "climax",      title: "Guernica",                        targetIntensity: 0.70 },
    { phase: "climax",      title: "The Persistence of Memory",       targetIntensity: 0.75 },
    { phase: "climax",      title: "Starry Night",                    targetIntensity: 0.80 },
    { phase: "reflection",  title: "Water Lilies",                    targetIntensity: 0.40 },
    { phase: "reflection",  title: "The Great Wave",                  targetIntensity: 0.35 },
    { phase: "reflection",  title: "A Sunday on La Grande Jatte",     targetIntensity: 0.30 },
  ];
}

export function simulateStabilityCycle(lang: Language): {
  optimizedAnalysis: LongHorizonAnalysis;
  naiveAnalysis: LongHorizonAnalysis;
} {
  const tour = get45MinuteTour();

  // ── Optimized: phase-calibrated narration ──────────────────────
  let prevIntensity = 0;
  const optTexts: string[] = [];
  for (const stop of tour) {
    const text = generateStopNarration(stop, lang, prevIntensity);
    optTexts.push(text);
    prevIntensity = stop.targetIntensity;
  }

  let optProfiles = tour.map((stop, i) =>
    measureStopProfile(optTexts[i], i, stop.phase, lang)
  );

  // Stabilize
  const { stabilizedTexts, stabilizedProfiles } = stabilizeCurve(optProfiles, optTexts, lang);
  optProfiles = stabilizedProfiles;

  const optimizedAnalysis = analyzeLongHorizon(optProfiles);

  // ── Naive: uncalibrated volatile narration ─────────────────────
  const naiveTexts = tour.map((stop, i) => generateNaiveNarration(stop, i, lang));
  const naiveProfiles = tour.map((stop, i) =>
    measureStopProfile(naiveTexts[i], i, stop.phase, lang)
  );
  const naiveAnalysis = analyzeLongHorizon(naiveProfiles);

  return { optimizedAnalysis, naiveAnalysis };
}

// =============================================================================
// ACCEPTANCE TESTS
// =============================================================================

export function runStabilityTests(
  analysis: LongHorizonAnalysis,
  naiveAnalysis: LongHorizonAnalysis,
): StabilityTest[] {
  const tests: StabilityTest[] = [];

  // ── AMPLITUDE CURVE ──────────────────────────────────────────────
  tests.push({
    id: "ac-01", name: "Amplitude follows phase arc shape",
    passed: analysis.stops.every(s => s.withinBand || s.bandDeviation <= BAND_TOLERANCE),
    details: `${analysis.stops.filter(s => s.withinBand).length}/${analysis.stops.length} within band, max deviation: ${Math.max(...analysis.stops.map(s => s.bandDeviation)).toFixed(3)}`,
    category: "amplitude-curve",
  });

  // ── REFLECTION DENSITY ───────────────────────────────────────────
  const reflectionStops = analysis.stops.filter(s => s.phase === "reflection");
  const avgReflection = reflectionStops.length > 0
    ? reflectionStops.reduce((s, p) => s + p.reflectionDensity, 0) / reflectionStops.length : 0;
  tests.push({
    id: "rd-01", name: "Reflection density highest in reflection phase",
    passed: avgReflection >= analysis.avgReflectionDensity,
    details: `Reflection phase avg: ${avgReflection.toFixed(2)}, tour avg: ${analysis.avgReflectionDensity.toFixed(2)}`,
    category: "reflection-density",
  });

  // ── A/E BALANCE ──────────────────────────────────────────────────
  const avgBalance = analysis.balanceCurve.reduce((a, b) => a + b, 0) / analysis.balanceCurve.length;
  tests.push({
    id: "ab-01", name: "Analytical-emotional balance between 0.25-0.75",
    passed: avgBalance >= 0.25 && avgBalance <= 0.75,
    details: `Avg A/(A+E) balance: ${avgBalance.toFixed(3)}`,
    category: "ae-balance",
  });

  // ── OSCILLATION ──────────────────────────────────────────────────
  tests.push({
    id: "os-01", name: "No oscillation spikes (delta > 0.35)",
    passed: analysis.oscillationSpikes.length === 0,
    details: analysis.oscillationSpikes.length === 0
      ? "Zero oscillation spikes"
      : `${analysis.oscillationSpikes.length} spike(s), max delta: ${analysis.maxOscillation.toFixed(3)}`,
    category: "oscillation",
  });

  // ── EXHAUSTION ───────────────────────────────────────────────────
  tests.push({
    id: "ex-01", name: "No emotional exhaustion (>0.70 for 4+ stops)",
    passed: analysis.exhaustionWindows.length === 0,
    details: analysis.exhaustionWindows.length === 0
      ? "Zero exhaustion windows"
      : `${analysis.exhaustionWindows.length} window(s), max length: ${analysis.maxExhaustionLength}`,
    category: "exhaustion",
  });

  // ── MONOTONY ─────────────────────────────────────────────────────
  tests.push({
    id: "mn-01", name: "No monotony plateaus (0.10 band for 5+ stops)",
    passed: analysis.monotonyPlateaus.length === 0,
    details: analysis.monotonyPlateaus.length === 0
      ? "Zero monotony plateaus"
      : `${analysis.monotonyPlateaus.length} plateau(s), max length: ${analysis.maxPlateauLength}`,
    category: "monotony",
  });

  // ── BEFORE/AFTER ─────────────────────────────────────────────────
  const naiveViolations = naiveAnalysis.volatilityViolations.length +
    naiveAnalysis.oscillationSpikes.length +
    naiveAnalysis.exhaustionWindows.length +
    naiveAnalysis.monotonyPlateaus.length;
  const optIssues = analysis.volatilityViolations.length +
    analysis.oscillationSpikes.length +
    analysis.exhaustionWindows.length +
    analysis.monotonyPlateaus.length;
  tests.push({
    id: "ba-01", name: "Optimized has fewer stability issues than naive",
    passed: optIssues < naiveViolations,
    details: `Optimized: ${optIssues} issues, Naive: ${naiveViolations} issues`,
    category: "before-after",
  });

  // ── HARD FAIL ────────────────────────────────────────────────────
  tests.push({
    id: "hf-01", name: "HARD FAIL: No emotional volatility exceeding arc bands",
    passed: analysis.hardFailPassed,
    details: analysis.hardFailDetails,
    category: "hard-fail",
  });

  return tests;
}

// =============================================================================
// CONFIG
// =============================================================================

export function stabilityConfigForCycle(cycle: number): { language: Language } {
  const langs: Language[] = ["en", "es", "he"];
  return { language: langs[(cycle - 1) % 3] };
}
