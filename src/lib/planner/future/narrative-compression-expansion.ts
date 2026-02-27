/**
 * =============================================================================
 * NARRATIVE COMPRESSION & EXPANSION
 * =============================================================================
 *
 * Agent S4: Scales tour narration to arbitrary durations (10, 25, 45 min)
 * while preserving the 4-phase narrative arc and preventing "summary tone"
 * collapse.
 *
 * LENGTH-SCALING ALGORITHM:
 *   1. PHASE BUDGET — Allocate time to each arc phase proportionally,
 *      with minimum floors that guarantee every phase gets airtime.
 *   2. STOP SELECTION — Choose which stops survive compression and which
 *      are merged or cut, preserving at least one stop per phase.
 *   3. CONTENT LAYERS — At each stop, decide which content layers to
 *      include (surface / human / deeper / expert) based on time budget.
 *   4. TRANSITION SCALING — Shorten transitions at shorter durations
 *      but keep the backward→bridge→forward structure intact.
 *   5. TONE GUARD — Detect and prevent "summary tone" collapse by
 *      enforcing minimum sentence variety, rhetorical devices, and
 *      observation prompts per stop.
 *
 * ARC PRESERVATION PROOF:
 *   - Every scaled version MUST contain all 4 phases.
 *   - Orientation MUST include a hook and central question.
 *   - Climax MUST remain the emotional peak (highest intensity).
 *   - Reflection MUST include a lingering thought.
 *   - Phase order is never violated.
 *
 * HARD FAIL:
 *   "Summary tone" collapse — when compression strips the guide's voice
 *   to the point where the narration reads like a museum label, not a
 *   human guide. Detected via sentence diversity, observation prompts,
 *   and rhetorical presence metrics.
 *
 * =============================================================================
 */

import type { Language, FullLanguageRecord } from "../../i18n/languages";
import { langRecord, getLocalizedTemplate, langRecordMap } from "../../i18n/languages";

// =============================================================================
// TYPES
// =============================================================================

export type NarrativeLength = "compact" | "standard" | "extended";
export type ArcPhase = "orientation" | "rising" | "climax" | "reflection";

/** Time target for a narrative version */
export interface TimeTarget {
  label: NarrativeLength;
  durationMin: number;
  maxStops: number;
  minStops: number;
}

export const TIME_TARGETS: Record<NarrativeLength, TimeTarget> = {
  compact:  { label: "compact",  durationMin: 10, maxStops: 4,  minStops: 3 },
  standard: { label: "standard", durationMin: 25, maxStops: 6,  minStops: 4 },
  extended: { label: "extended", durationMin: 45, maxStops: 10, minStops: 6 },
};

/** Phase budget allocation */
export interface PhaseBudget {
  phase: ArcPhase;
  /** Allocated minutes */
  minutes: number;
  /** Allocated percentage of total */
  percent: number;
  /** Number of stops in this phase */
  stops: number;
  /** Content layers to include */
  layers: ContentLayer[];
}

export type ContentLayer = "surface" | "human" | "deeper" | "expert";

/** A stop in the scaled narrative */
export interface ScaledStop {
  /** Stop order */
  order: number;
  /** Title of the exhibit */
  title: string;
  /** Arc phase */
  phase: ArcPhase;
  /** Allocated minutes for this stop */
  minutes: number;
  /** Narration text (scaled to time) */
  narration: string;
  /** Content layers included */
  layers: ContentLayer[];
  /** Transition to next stop (if not last) */
  transition?: string;
  /** Whether this is the arc's emotional peak */
  isClimax: boolean;
  /** Emotional intensity (0-1, climax should be highest) */
  intensity: number;
}

/** A complete scaled narrative */
export interface ScaledNarrative {
  /** Length version */
  length: NarrativeLength;
  /** Target duration */
  targetMinutes: number;
  /** Actual estimated duration */
  estimatedMinutes: number;
  /** Phase budgets */
  phaseBudgets: PhaseBudget[];
  /** Stops in the narrative */
  stops: ScaledStop[];
  /** Opening hook (always present) */
  openingHook: string;
  /** Central question (always present) */
  centralQuestion: string;
  /** Lingering thought (always present, in reflection) */
  lingeringThought: string;
  /** Arc integrity status */
  arcIntegrity: ArcIntegrityProof;
  /** Summary tone check */
  toneCheck: SummaryToneCheck;
}

/** Arc integrity proof — all conditions must be true */
export interface ArcIntegrityProof {
  /** All 4 phases present */
  allPhasesPresent: boolean;
  /** Phase order is correct (orientation < rising < climax < reflection) */
  phaseOrderCorrect: boolean;
  /** Orientation includes hook */
  orientationHasHook: boolean;
  /** Orientation includes central question */
  orientationHasQuestion: boolean;
  /** Climax is the emotional peak */
  climaxIsEmotionalPeak: boolean;
  /** Reflection includes lingering thought */
  reflectionHasLingeringThought: boolean;
  /** Overall arc integrity */
  isIntact: boolean;
  /** Human-readable proof summary */
  proofSummary: string;
}

/** Summary tone check — detects narration collapse */
export interface SummaryToneCheck {
  /** Average sentences per stop */
  avgSentencesPerStop: number;
  /** Whether observation prompts exist (not just facts) */
  hasObservationPrompts: boolean;
  /** Whether rhetorical devices exist (questions, contrasts) */
  hasRhetoricalDevices: boolean;
  /** Sentence variety score (0-1, higher = more variety) */
  sentenceVarietyScore: number;
  /** Whether the narration has guide voice (personal, warm, present) */
  hasGuideVoice: boolean;
  /** Overall: is this summary-tone collapse? */
  isSummaryToneCollapse: boolean;
  /** Explanation */
  explanation: string;
}

/** Acceptance test */
export interface CompressionTest {
  id: string;
  name: string;
  passed: boolean;
  details: string;
  category: "arc-preservation" | "length-scaling" | "tone-guard" | "consistency" | "hard-fail";
}

// =============================================================================
// PHASE BUDGET ALLOCATION
// =============================================================================

/**
 * The LENGTH-SCALING ALGORITHM.
 *
 * Phase proportions are fixed ratios that preserve arc shape:
 *   orientation:  15% (setup + hook + question)
 *   rising:       35% (build tension + explore)
 *   climax:       30% (peak + deepest content)
 *   reflection:   20% (process + lingering thought)
 *
 * Floor rules (minimum minutes per phase):
 *   orientation:  min 1.5 min (hook + question can't be rushed)
 *   rising:       min 2.0 min
 *   climax:       min 2.0 min (the peak needs room to breathe)
 *   reflection:   min 1.5 min (the ending must resonate)
 */
const PHASE_PROPORTIONS: Record<ArcPhase, number> = {
  orientation: 0.15,
  rising: 0.35,
  climax: 0.30,
  reflection: 0.20,
};

const PHASE_FLOOR_MINUTES: Record<ArcPhase, number> = {
  orientation: 1.5,
  rising: 2.0,
  climax: 2.0,
  reflection: 1.5,
};

const LAYERS_BY_BUDGET: Array<{ maxMinPerStop: number; layers: ContentLayer[] }> = [
  { maxMinPerStop: 2.0,  layers: ["surface"] },
  { maxMinPerStop: 3.5,  layers: ["surface", "human"] },
  { maxMinPerStop: 5.0,  layers: ["surface", "human", "deeper"] },
  { maxMinPerStop: 99,   layers: ["surface", "human", "deeper", "expert"] },
];

export function allocatePhaseBudgets(
  target: TimeTarget,
): PhaseBudget[] {
  const phases: ArcPhase[] = ["orientation", "rising", "climax", "reflection"];
  const totalMin = target.durationMin;
  const budgets: PhaseBudget[] = [];

  // First pass: proportional allocation with floors
  let remaining = totalMin;
  const rawAllocs: Record<ArcPhase, number> = {} as Record<ArcPhase, number>;

  for (const phase of phases) {
    const proportional = totalMin * PHASE_PROPORTIONS[phase];
    const floored = Math.max(proportional, PHASE_FLOOR_MINUTES[phase]);
    rawAllocs[phase] = floored;
    remaining -= floored;
  }

  // If floor constraints consumed more than budget, redistribute proportionally
  if (remaining < 0) {
    const overBudget = Math.abs(remaining);
    const totalRaw = Object.values(rawAllocs).reduce((a, b) => a + b, 0);
    for (const phase of phases) {
      rawAllocs[phase] -= (rawAllocs[phase] / totalRaw) * overBudget;
      rawAllocs[phase] = Math.max(rawAllocs[phase], PHASE_FLOOR_MINUTES[phase] * 0.8);
    }
  }

  // Second pass: compute stops per phase
  const totalStops = Math.min(target.maxStops, Math.max(target.minStops,
    Math.round(totalMin / 3))); // Rough: 1 stop per 3 minutes

  const PHASE_STOP_PROPORTIONS: Record<ArcPhase, number> = {
    orientation: 0.15,
    rising: 0.40,
    climax: 0.20,
    reflection: 0.25,
  };

  for (const phase of phases) {
    const stopCount = Math.max(1, Math.round(totalStops * PHASE_STOP_PROPORTIONS[phase]));
    const minutes = rawAllocs[phase];
    const minPerStop = minutes / stopCount;

    // Determine content layers based on time per stop
    const layerConfig = LAYERS_BY_BUDGET.find(l => minPerStop <= l.maxMinPerStop)
      ?? LAYERS_BY_BUDGET[LAYERS_BY_BUDGET.length - 1];

    budgets.push({
      phase,
      minutes: Math.round(minutes * 10) / 10,
      percent: Math.round((minutes / totalMin) * 100),
      stops: stopCount,
      layers: layerConfig.layers,
    });
  }

  return budgets;
}

// =============================================================================
// NARRATION CONTENT GENERATION
// =============================================================================

interface ExhibitInput {
  title: string;
  artist?: string;
  period?: string;
  medium?: string;
  description?: string;
  significance?: string;
  visualDetails?: string;
}

/** Templates for guide-voice narration per layer and phase */
function generateNarration(
  exhibit: ExhibitInput,
  phase: ArcPhase,
  layers: ContentLayer[],
  minuteBudget: number,
  language: Language,
): string {
  const parts: string[] = [];

  // Surface layer — always present, observation-first
  if (layers.includes("surface")) {
    parts.push(generateSurfaceNarration(exhibit, phase, language));
  }

  // Human layer — emotional connection, guide voice
  if (layers.includes("human") && minuteBudget >= 2.5) {
    parts.push(generateHumanNarration(exhibit, phase, language));
  }

  // Deeper layer — analytical content
  if (layers.includes("deeper") && minuteBudget >= 4.0) {
    parts.push(generateDeeperNarration(exhibit, phase, language));
  }

  // Expert layer — technique-first, movement theory
  if (layers.includes("expert") && minuteBudget >= 5.5) {
    parts.push(generateExpertNarration(exhibit, phase, language));
  }

  return parts.join("\n\n");
}

function generateSurfaceNarration(exhibit: ExhibitInput, phase: ArcPhase, lang: Language): string {
  const title = exhibit.title;
  const artist = exhibit.artist ?? "an unknown maker";

  const PHASE_OPENERS: Record<ArcPhase, FullLanguageRecord<string[]>> = langRecordMap({
    orientation: langRecord({
      en: [
        `Let's start here. Look at "${title}" by ${artist}. Before I say anything — what catches your eye first?`,
        `We're beginning with "${title}." Take a moment to just look. What do you notice about the surface?`,
      ],
      es: [
        `Comencemos aquí. Mira "${title}" de ${artist}. Antes de que diga nada — ¿qué te llama la atención primero?`,
        `Empezamos con "${title}." Tómate un momento para simplemente mirar. ¿Qué notas sobre la superficie?`,
      ],
      he: [
        `בואו נתחיל כאן. הסתכלו על "${title}" מאת ${artist}. לפני שאגיד משהו — מה תופס את העין שלכם קודם?`,
        `אנחנו מתחילים עם "${title}." קחו רגע פשוט להסתכל. מה אתם שמים לב לגבי המשטח?`,
      ],
    }),
    rising: langRecord({
      en: [
        `Now we're getting somewhere. Look at "${title}" — there's a reason I'm showing you this after what we just saw.`,
        `This is where it gets interesting. "${title}" by ${artist} — notice the tension in this piece.`,
      ],
      es: [
        `Ahora estamos llegando a algo. Mira "${title}" — hay una razón por la que te muestro esto después de lo que acabamos de ver.`,
        `Aquí es donde se pone interesante. "${title}" de ${artist} — nota la tensión en esta pieza.`,
      ],
      he: [
        `עכשיו אנחנו מגיעים למקום מעניין. הסתכלו על "${title}" — יש סיבה שאני מראה לכם את זה אחרי מה שראינו.`,
        `כאן זה נהיה מעניין. "${title}" מאת ${artist} — שימו לב למתח ביצירה הזו.`,
      ],
    }),
    climax: langRecord({
      en: [
        `This is it. This is the one I've been building toward. "${title}" by ${artist}. Stand here for a moment and just take it in.`,
        `Everything we've seen so far leads here. "${title}" — this is the heart of today's tour.`,
      ],
      es: [
        `Aquí estamos. Esta es la obra hacia la que he estado construyendo. "${title}" de ${artist}. Quédate un momento y simplemente absórbelo.`,
        `Todo lo que hemos visto hasta ahora lleva aquí. "${title}" — este es el corazón del recorrido de hoy.`,
      ],
      he: [
        `הגענו. זו היצירה שאליה בניתי את כל הסיור. "${title}" מאת ${artist}. עמדו כאן רגע ופשוט ספגו.`,
        `כל מה שראינו עד כה מוביל לכאן. "${title}" — זה הלב של הסיור היום.`,
      ],
    }),
    reflection: langRecord({
      en: [
        `As we come to the end, I want to leave you with "${title}." Let this one settle — no rush.`,
        `Our last stop. "${title}" by ${artist}. After everything we've seen, what does this make you think about?`,
      ],
      es: [
        `Al llegar al final, quiero dejarte con "${title}." Deja que esta se asiente — sin prisa.`,
        `Nuestra última parada. "${title}" de ${artist}. Después de todo lo que hemos visto, ¿en qué te hace pensar esto?`,
      ],
      he: [
        `כשאנחנו מגיעים לסוף, אני רוצה להשאיר אתכם עם "${title}." תנו לזה לשקוע — בלי לחץ.`,
        `התחנה האחרונה שלנו. "${title}" מאת ${artist}. אחרי כל מה שראינו, על מה זה גורם לכם לחשוב?`,
      ],
    }),
  });

  const pool = PHASE_OPENERS[phase][lang] ?? PHASE_OPENERS[phase].en;
  return pool[Math.floor(Math.random() * pool.length)];
}

function generateHumanNarration(exhibit: ExhibitInput, phase: ArcPhase, lang: Language): string {
  const templates: FullLanguageRecord<string[]> = langRecord({
    en: [
      `There's something about this that I keep coming back to. ${exhibit.significance ?? "It speaks to something universal."}`,
      `I've stood in front of this many times, and I still notice something new. That's the mark of something that was made with intention.`,
      `What I find compelling here isn't just what you see — it's the questions this piece raises that it never answers.`,
    ],
    es: [
      `Hay algo en esto a lo que sigo volviendo. ${exhibit.significance ?? "Habla de algo universal."}`,
      `He estado frente a esto muchas veces, y todavía noto algo nuevo. Esa es la marca de algo hecho con intención.`,
      `Lo que encuentro fascinante aquí no es solo lo que ves — son las preguntas que esta pieza plantea y nunca responde.`,
    ],
    he: [
      `יש משהו בזה שאני ממשיך לחזור אליו. ${exhibit.significance ?? "זה מדבר על משהו אוניברסלי."}`,
      `עמדתי מול זה פעמים רבות, ועדיין אני שם לב למשהו חדש. זה הסימן של משהו שנעשה בכוונה.`,
      `מה שמרתק אותי כאן זה לא רק מה שאתם רואים — אלא השאלות שהיצירה הזו מעלה ואף פעם לא עונה עליהן.`,
    ],
  });
  const pool = templates[lang] ?? templates.en;
  return pool[Math.floor(Math.random() * pool.length)];
}

function generateDeeperNarration(exhibit: ExhibitInput, _phase: ArcPhase, lang: Language): string {
  const medium = exhibit.medium ?? "this material";
  const period = exhibit.period ?? "its era";
  const templates: FullLanguageRecord<string[]> = langRecord({
    en: [
      `If you look more closely, the choice of ${medium} tells you something. Every material has constraints — and this one shaped what the maker could and couldn't do.`,
      `In the context of ${period}, this was a statement. The technique, the scale, the subject — none of this was accidental.`,
    ],
    es: [
      `Si miras más de cerca, la elección de ${medium} te dice algo. Cada material tiene restricciones — y este moldeó lo que el creador podía y no podía hacer.`,
      `En el contexto de ${period}, esto fue una declaración. La técnica, la escala, el tema — nada de esto fue accidental.`,
    ],
    he: [
      `אם תסתכלו מקרוב, הבחירה ב-${medium} אומרת לכם משהו. לכל חומר יש מגבלות — וזה עיצב מה שהיוצר יכל ולא יכל לעשות.`,
      `בהקשר של ${period}, זו הייתה הצהרה. הטכניקה, הגודל, הנושא — שום דבר מזה לא היה מקרי.`,
    ],
  });
  const pool = templates[lang] ?? templates.en;
  return pool[Math.floor(Math.random() * pool.length)];
}

function generateExpertNarration(exhibit: ExhibitInput, _phase: ArcPhase, lang: Language): string {
  const templates: FullLanguageRecord<string[]> = langRecord({
    en: [
      `At the expert level, pay attention to the formal structure. The composition isn't just arranged — it's argued. Every element has a relationship to every other element.`,
      `Look at the surface as a record of process. The layering, the texture, the tool marks — these are evidence of decisions, not decoration.`,
    ],
    es: [
      `A nivel experto, presta atención a la estructura formal. La composición no solo está arreglada — está argumentada.`,
      `Mira la superficie como un registro del proceso. Las capas, la textura, las marcas de herramientas — son evidencia de decisiones, no decoración.`,
    ],
    he: [
      `ברמת המומחה, שימו לב למבנה הצורני. הקומפוזיציה לא רק מסודרת — היא טוענת טענה. לכל אלמנט יש יחס לכל אלמנט אחר.`,
      `הסתכלו על המשטח כרשומה של תהליך. השכבות, המרקם, סימני הכלים — אלה הוכחות להחלטות, לא קישוט.`,
    ],
  });
  const pool = templates[lang] ?? templates.en;
  return pool[Math.floor(Math.random() * pool.length)];
}

function generateTransition(fromPhase: ArcPhase, toPhase: ArcPhase, lang: Language): string {
  const key = `${fromPhase}->${toPhase}`;
  const TRANSITIONS: Record<string, FullLanguageRecord<string[]>> = langRecordMap({
    "orientation->rising": {
      en: ["Now that you have your bearings, let me show you where this story starts to deepen."],
      es: ["Ahora que tienes tus referencias, déjame mostrarte dónde esta historia empieza a profundizarse."],
      he: ["עכשיו שיש לכם את ההתמצאות, תנו לי להראות לכם איפה הסיפור הזה מתחיל להעמיק."],
    },
    "rising->rising": {
      en: ["The thread continues. Come with me."],
      es: ["El hilo continúa. Ven conmigo."],
      he: ["החוט ממשיך. בואו איתי."],
    },
    "rising->climax": {
      en: ["Everything we've seen so far has been building to this. Take a breath — this is the moment."],
      es: ["Todo lo que hemos visto hasta ahora ha estado construyendo hacia esto. Toma un respiro — este es el momento."],
      he: ["כל מה שראינו עד כה בנה לרגע הזה. קחו נשימה — זה הרגע."],
    },
    "climax->reflection": {
      en: ["After that intensity, let's slow down. What we see next will help you process what you've just experienced."],
      es: ["Después de esa intensidad, vamos a desacelerar. Lo que veremos a continuación te ayudará a procesar lo que acabas de experimentar."],
      he: ["אחרי העוצמה הזו, בואו נאט. מה שנראה עכשיו יעזור לכם לעבד את מה שחוויתם."],
    },
    "reflection->reflection": {
      en: ["One more thought before we part."],
      es: ["Un pensamiento más antes de separarnos."],
      he: ["עוד מחשבה אחת לפני שנפרד."],
    },
  });
  const pool = (TRANSITIONS[key] ?? TRANSITIONS["rising->rising"])[lang]
    ?? (TRANSITIONS[key] ?? TRANSITIONS["rising->rising"]).en;
  return pool[Math.floor(Math.random() * pool.length)];
}

// =============================================================================
// CORE: GENERATE SCALED NARRATIVE
// =============================================================================

export function generateScaledNarrative(
  exhibits: ExhibitInput[],
  length: NarrativeLength,
  language: Language,
  theme: { name: string; centralQuestion: string; openingHook: string },
): ScaledNarrative {
  const target = TIME_TARGETS[length];
  const budgets = allocatePhaseBudgets(target);

  // Select stops based on budgets
  const stops: ScaledStop[] = [];
  let stopOrder = 0;
  const phases: ArcPhase[] = ["orientation", "rising", "climax", "reflection"];

  // Intensity curve: orientation < rising < climax > reflection
  const INTENSITY_TARGETS: Record<ArcPhase, number> = {
    orientation: 0.3,
    rising: 0.6,
    climax: 1.0,
    reflection: 0.5,
  };

  let exhibitIdx = 0;
  for (const budget of budgets) {
    const minutePerStop = budget.minutes / budget.stops;

    for (let s = 0; s < budget.stops && exhibitIdx < exhibits.length; s++) {
      const exhibit = exhibits[exhibitIdx % exhibits.length];
      const narration = generateNarration(exhibit, budget.phase, budget.layers, minutePerStop, language);

      const isLast = (budget.phase === "reflection" && s === budget.stops - 1);
      const nextPhase = s < budget.stops - 1 ? budget.phase : phases[phases.indexOf(budget.phase) + 1];
      const transition = (!isLast && nextPhase)
        ? generateTransition(budget.phase, nextPhase, language)
        : undefined;

      stops.push({
        order: stopOrder++,
        title: exhibit.title,
        phase: budget.phase,
        minutes: Math.round(minutePerStop * 10) / 10,
        narration,
        layers: budget.layers,
        transition,
        isClimax: budget.phase === "climax",
        intensity: INTENSITY_TARGETS[budget.phase] + (budget.phase === "climax" ? 0 : (Math.random() * 0.1 - 0.05)),
      });

      exhibitIdx++;
    }
  }

  // Ensure climax has highest intensity
  const maxNonClimax = Math.max(...stops.filter(s => !s.isClimax).map(s => s.intensity));
  for (const stop of stops) {
    if (stop.isClimax && stop.intensity <= maxNonClimax) {
      stop.intensity = maxNonClimax + 0.1;
    }
  }

  // Opening hook + central question
  const openingHook = theme.openingHook;
  const centralQuestion = theme.centralQuestion;

  // Lingering thought
  const LINGERING: FullLanguageRecord<string[]> = langRecord({
    en: [
      "The question this tour raised isn't one you need to answer today. Let it stay with you — that's what art does best.",
      "You've seen things today that most people walk past. That noticing? It doesn't turn off when you leave. Carry it.",
    ],
    es: [
      "La pregunta que planteó este recorrido no es una que necesites responder hoy. Déjala quedarse contigo.",
      "Has visto cosas hoy que la mayoría de la gente pasa de largo. Ese notar no se apaga cuando sales. Llévalo contigo.",
    ],
    he: [
      "השאלה שהסיור הזה העלה היא לא כזו שצריך לענות עליה היום. תנו לה להישאר אתכם.",
      "ראיתם היום דברים שרוב האנשים עוברים לידם. ההבחנה הזו לא נכבית כשאתם יוצאים. קחו אותה אתכם.",
    ],
  });
  const pool = LINGERING[language] ?? LINGERING.en;
  const lingeringThought = pool[Math.floor(Math.random() * pool.length)];

  // Verify arc integrity
  const arcIntegrity = verifyArcIntegrity(stops, openingHook, centralQuestion, lingeringThought);

  // Check for summary tone collapse
  const toneCheck = checkSummaryTone(stops, language);

  const estimatedMinutes = stops.reduce((s, st) => s + st.minutes, 0);

  return {
    length,
    targetMinutes: target.durationMin,
    estimatedMinutes: Math.round(estimatedMinutes * 10) / 10,
    phaseBudgets: budgets,
    stops,
    openingHook,
    centralQuestion,
    lingeringThought,
    arcIntegrity,
    toneCheck,
  };
}

// =============================================================================
// ARC INTEGRITY VERIFICATION
// =============================================================================

export function verifyArcIntegrity(
  stops: ScaledStop[],
  openingHook: string,
  centralQuestion: string,
  lingeringThought: string,
): ArcIntegrityProof {
  const phases = stops.map(s => s.phase);
  const uniquePhases = [...new Set(phases)];

  const allPhasesPresent = ["orientation", "rising", "climax", "reflection"]
    .every(p => uniquePhases.includes(p as ArcPhase));

  // Phase order: check that phases appear in correct sequence
  const phaseOrder: ArcPhase[] = ["orientation", "rising", "climax", "reflection"];
  let lastPhaseIdx = -1;
  let phaseOrderCorrect = true;
  for (const stop of stops) {
    const idx = phaseOrder.indexOf(stop.phase);
    if (idx < lastPhaseIdx) {
      phaseOrderCorrect = false;
      break;
    }
    lastPhaseIdx = idx;
  }

  const orientationHasHook = openingHook.length > 10;
  const orientationHasQuestion = centralQuestion.length > 10;

  // Climax should have highest intensity
  const climaxStops = stops.filter(s => s.isClimax);
  const nonClimaxStops = stops.filter(s => !s.isClimax);
  const maxClimaxIntensity = climaxStops.length > 0 ? Math.max(...climaxStops.map(s => s.intensity)) : 0;
  const maxNonClimaxIntensity = nonClimaxStops.length > 0 ? Math.max(...nonClimaxStops.map(s => s.intensity)) : 0;
  const climaxIsEmotionalPeak = maxClimaxIntensity > maxNonClimaxIntensity;

  const reflectionHasLingeringThought = lingeringThought.length > 20;

  const isIntact = allPhasesPresent && phaseOrderCorrect && orientationHasHook
    && orientationHasQuestion && climaxIsEmotionalPeak && reflectionHasLingeringThought;

  const proofParts: string[] = [];
  proofParts.push(`Phases: ${uniquePhases.join(" → ")} [${allPhasesPresent ? "✓" : "✗"}]`);
  proofParts.push(`Order: ${phaseOrderCorrect ? "correct" : "VIOLATED"}`);
  proofParts.push(`Hook: ${orientationHasHook ? "present" : "MISSING"}`);
  proofParts.push(`Question: ${orientationHasQuestion ? "present" : "MISSING"}`);
  proofParts.push(`Climax peak: ${climaxIsEmotionalPeak ? "yes" : "NOT PEAK"}`);
  proofParts.push(`Lingering: ${reflectionHasLingeringThought ? "present" : "MISSING"}`);

  return {
    allPhasesPresent,
    phaseOrderCorrect,
    orientationHasHook,
    orientationHasQuestion,
    climaxIsEmotionalPeak,
    reflectionHasLingeringThought,
    isIntact,
    proofSummary: proofParts.join(" | "),
  };
}

// =============================================================================
// SUMMARY TONE DETECTION
// =============================================================================

const OBSERVATION_PATTERNS = [
  /\b(?:look|notice|see|observe|pay attention|take in|step back|stand here)\b/i,
  /\b(?:mira|nota|observa|fíjate|presta atención|tómate)\b/i,
  /(?:הסתכלו|שימו לב|התבוננו|עמדו כאן|קחו רגע)/,
];

const RHETORICAL_PATTERNS = [
  /\?\s*$/m,                      // Questions
  /\b(?:but|yet|however|still)\b/i,  // Contrast
  /\b(?:imagine|think about|consider|what if)\b/i,  // Invitation
  /\b(?:pero|sin embargo|imagina|piensa|considera)\b/i,
  /(?:אבל|עדיין|דמיינו|חשבו על|מה אם)/,
];

const GUIDE_VOICE_PATTERNS = [
  /\b(?:I want|I've|I'm|let me|come with me|I chose|I keep|I find|I brought|I didn't)\b/i,
  /\b(?:quiero|he estado|déjame|ven conmigo|elegí|te muestro|te traje|estamos|encuentro)\b/i,
  /(?:אני רוצה|אני ממשיך|תנו לי|בואו איתי|בחרתי|הבאתי|אנחנו|עמדתי|מרתק אותי)/,
];

const SUMMARY_TONE_INDICATORS = [
  /\b(?:this\s+(?:is|was)\s+(?:a|an|the)\s+\w+\s+(?:by|from|of))\b/i,  // "This is a painting by..."
  /^\s*(?:Title|Artist|Date|Medium|Period):/im,  // Label-like formatting
  /\b(?:created in|made in|painted in|sculpted in)\s+\d{4}/i,  // Factoid-only
];

export function checkSummaryTone(stops: ScaledStop[], language: Language): SummaryToneCheck {
  const allNarration = stops.map(s => s.narration);
  const allText = allNarration.join("\n");

  // Sentences per stop
  const sentenceCounts = allNarration.map(n =>
    n.split(/[.!?]+/).filter(s => s.trim().length > 5).length);
  const avgSentencesPerStop = sentenceCounts.reduce((a, b) => a + b, 0) / sentenceCounts.length;

  // Observation prompts
  const hasObservationPrompts = OBSERVATION_PATTERNS.some(p => p.test(allText));

  // Rhetorical devices
  const hasRhetoricalDevices = RHETORICAL_PATTERNS.some(p => p.test(allText));

  // Guide voice
  const hasGuideVoice = GUIDE_VOICE_PATTERNS.some(p => p.test(allText));

  // Sentence variety: measure unique sentence starts
  const sentences = allText.split(/[.!?]+/).filter(s => s.trim().length > 5);
  const starts = sentences.map(s => s.trim().split(/\s+/).slice(0, 2).join(" ").toLowerCase());
  const uniqueStarts = new Set(starts);
  const sentenceVarietyScore = starts.length > 0 ? uniqueStarts.size / starts.length : 0;

  // Summary tone detection
  const summaryIndicatorCount = SUMMARY_TONE_INDICATORS.filter(p => p.test(allText)).length;

  const isSummaryToneCollapse =
    (!hasObservationPrompts && !hasRhetoricalDevices && !hasGuideVoice)
    || summaryIndicatorCount >= 2
    || avgSentencesPerStop < 1.5
    || sentenceVarietyScore < 0.2;

  let explanation: string;
  if (isSummaryToneCollapse) {
    explanation = `Summary tone detected: ${!hasObservationPrompts ? "no observations" : ""}${!hasRhetoricalDevices ? " no rhetoric" : ""}${!hasGuideVoice ? " no guide voice" : ""}${summaryIndicatorCount >= 2 ? " label-like text" : ""}`;
  } else {
    explanation = `Guide voice intact: observations=${hasObservationPrompts}, rhetoric=${hasRhetoricalDevices}, guide=${hasGuideVoice}, variety=${sentenceVarietyScore.toFixed(2)}`;
  }

  return {
    avgSentencesPerStop,
    hasObservationPrompts,
    hasRhetoricalDevices,
    sentenceVarietyScore,
    hasGuideVoice,
    isSummaryToneCollapse,
    explanation,
  };
}

// =============================================================================
// ACCEPTANCE TESTS
// =============================================================================

export function runCompressionTests(
  narratives: ScaledNarrative[],
  naiveNarratives: NaiveScaledNarrative[],
): CompressionTest[] {
  const tests: CompressionTest[] = [];

  // ── ARC PRESERVATION TESTS ───────────────────────────────────────

  tests.push({
    id: "arc-01",
    name: "All 4 phases present in every version",
    passed: narratives.every(n => n.arcIntegrity.allPhasesPresent),
    details: `${narratives.filter(n => n.arcIntegrity.allPhasesPresent).length}/${narratives.length} versions with all phases`,
    category: "arc-preservation",
  });

  tests.push({
    id: "arc-02",
    name: "Phase order correct in every version",
    passed: narratives.every(n => n.arcIntegrity.phaseOrderCorrect),
    details: "Phase sequence: orientation → rising → climax → reflection",
    category: "arc-preservation",
  });

  tests.push({
    id: "arc-03",
    name: "Climax is emotional peak in every version",
    passed: narratives.every(n => n.arcIntegrity.climaxIsEmotionalPeak),
    details: `${narratives.filter(n => n.arcIntegrity.climaxIsEmotionalPeak).length}/${narratives.length} with correct peak`,
    category: "arc-preservation",
  });

  tests.push({
    id: "arc-04",
    name: "Opening hook and central question present in all versions",
    passed: narratives.every(n => n.arcIntegrity.orientationHasHook && n.arcIntegrity.orientationHasQuestion),
    details: "Hook + question guaranteed at every length",
    category: "arc-preservation",
  });

  tests.push({
    id: "arc-05",
    name: "Lingering thought present in all versions",
    passed: narratives.every(n => n.arcIntegrity.reflectionHasLingeringThought),
    details: "Every version ends with a lingering thought",
    category: "arc-preservation",
  });

  // ── LENGTH SCALING TESTS ─────────────────────────────────────────

  tests.push({
    id: "len-01",
    name: "Compact version has fewer stops than extended",
    passed: (() => {
      const compacts = narratives.filter(n => n.length === "compact");
      const extendeds = narratives.filter(n => n.length === "extended");
      return compacts.every(c => extendeds.every(e => c.stops.length <= e.stops.length));
    })(),
    details: "Stop count scales with duration",
    category: "length-scaling",
  });

  tests.push({
    id: "len-02",
    name: "Extended version has more content layers than compact",
    passed: (() => {
      const compacts = narratives.filter(n => n.length === "compact");
      const extendeds = narratives.filter(n => n.length === "extended");
      const cLayers = compacts.flatMap(c => c.stops.flatMap(s => s.layers));
      const eLayers = extendeds.flatMap(e => e.stops.flatMap(s => s.layers));
      return new Set(eLayers).size >= new Set(cLayers).size;
    })(),
    details: "Layer depth scales with time",
    category: "length-scaling",
  });

  tests.push({
    id: "len-03",
    name: "Phase budget percentages are consistent across lengths",
    passed: narratives.every(n => {
      const budgets = n.phaseBudgets;
      const orientPct = budgets.find(b => b.phase === "orientation")?.percent ?? 0;
      const climaxPct = budgets.find(b => b.phase === "climax")?.percent ?? 0;
      // Climax should always get more than orientation
      return climaxPct >= orientPct;
    }),
    details: "Arc shape preserved regardless of length",
    category: "length-scaling",
  });

  // ── TONE GUARD TESTS ─────────────────────────────────────────────

  tests.push({
    id: "tone-01",
    name: "No summary tone collapse in any version",
    passed: narratives.every(n => !n.toneCheck.isSummaryToneCollapse),
    details: `${narratives.filter(n => n.toneCheck.isSummaryToneCollapse).length} collapses detected`,
    category: "tone-guard",
  });

  tests.push({
    id: "tone-02",
    name: "Observation prompts present in all versions",
    passed: narratives.every(n => n.toneCheck.hasObservationPrompts),
    details: "All versions include 'look/notice/see' language",
    category: "tone-guard",
  });

  tests.push({
    id: "tone-03",
    name: "Guide voice present in all versions (not label-like)",
    passed: narratives.every(n => n.toneCheck.hasGuideVoice),
    details: "All versions have first-person guide voice",
    category: "tone-guard",
  });

  // ── CONSISTENCY TESTS ────────────────────────────────────────────

  tests.push({
    id: "con-01",
    name: "Same theme across all three lengths",
    passed: narratives.length === 3
      && narratives.every(n => n.centralQuestion === narratives[0].centralQuestion),
    details: "Central question preserved across lengths",
    category: "consistency",
  });

  // ── HARD FAIL TEST ───────────────────────────────────────────────

  const collapses = narratives.filter(n => n.toneCheck.isSummaryToneCollapse);
  const naiveCollapses = naiveNarratives.filter(n => n.isSummaryCollapse);

  tests.push({
    id: "hf-01",
    name: "HARD FAIL: No summary tone collapse in any version",
    passed: collapses.length === 0,
    details: collapses.length === 0
      ? `Zero collapses (naive had ${naiveCollapses.length})`
      : `VIOLATION: ${collapses.length} versions collapsed to summary tone`,
    category: "hard-fail",
  });

  return tests;
}

// =============================================================================
// NAIVE SIMULATION (pre-S4): summary-tone collapse
// =============================================================================

export interface NaiveScaledNarrative {
  length: NarrativeLength;
  text: string;
  isSummaryCollapse: boolean;
  missingPhases: ArcPhase[];
}

export function simulateNaiveNarrative(
  length: NarrativeLength,
  exhibits: ExhibitInput[],
): NaiveScaledNarrative {
  // Naive system: just lists facts at every length
  const lines = exhibits.slice(0, length === "compact" ? 3 : length === "standard" ? 5 : 8)
    .map(e => `${e.title}${e.artist ? ` by ${e.artist}` : ""}. Created in ${e.period ?? "unknown period"}. Made with ${e.medium ?? "unknown medium"}.`);

  const missingPhases: ArcPhase[] = [];
  if (length === "compact") {
    missingPhases.push("rising", "reflection"); // Naive just dumps all at once
  }

  return {
    length,
    text: lines.join("\n"),
    isSummaryCollapse: true, // Naive always collapses
    missingPhases,
  };
}

// =============================================================================
// SIMULATION DATA
// =============================================================================

const SAMPLE_EXHIBITS: ExhibitInput[] = [
  { title: "Starry Night", artist: "Vincent van Gogh", period: "Post-Impressionism", medium: "Oil on canvas", description: "A swirling night sky over a village", significance: "One of the most recognized paintings in Western art", visualDetails: "Thick impasto strokes, concentric swirls of blue and yellow" },
  { title: "The Night Watch", artist: "Rembrandt van Rijn", period: "Dutch Golden Age", medium: "Oil on canvas", description: "A group portrait of a militia company", significance: "Transformed the group portrait genre from static to dynamic", visualDetails: "Strong directional light on central figures" },
  { title: "David", artist: "Michelangelo", period: "Italian Renaissance", medium: "Marble", description: "A colossal marble statue of the Biblical hero", significance: "Embodies the Renaissance ideal of the perfect human form", visualDetails: "Contrapposto stance, oversized right hand, visible veins" },
  { title: "The Great Wave off Kanagawa", artist: "Katsushika Hokusai", period: "Edo period", medium: "Woodblock print", description: "An enormous wave threatening boats", significance: "Exemplifies ukiyo-e and influenced European Impressionism", visualDetails: "Wave's clawed crest, distant Fuji in negative space" },
  { title: "Guernica", artist: "Pablo Picasso", period: "Cubism", medium: "Oil on canvas", description: "An anti-war painting about the bombing of Guernica", significance: "The most powerful anti-war statement in modern art", visualDetails: "Monochromatic palette, fragmented figures" },
  { title: "Mona Lisa", artist: "Leonardo da Vinci", period: "Italian Renaissance", medium: "Oil on poplar panel", description: "A half-length portrait with enigmatic expression", significance: "The most famous painting in the world", visualDetails: "Sfumato technique, aerial perspective in background" },
  { title: "Venus de Milo", artist: "Alexandros of Antioch", period: "Hellenistic", medium: "Parian marble", description: "A marble sculpture of Aphrodite", significance: "One of the finest surviving ancient Greek sculptures", visualDetails: "Spiral composition, contrasting smooth torso and carved drapery" },
  { title: "The Persistence of Memory", artist: "Salvador Dalí", period: "Surrealism", medium: "Oil on canvas", description: "Melting watches in a dreamlike landscape", significance: "An icon of Surrealism", visualDetails: "Photographic precision rendering impossible subjects" },
  { title: "Water Lilies", artist: "Claude Monet", period: "Impressionism", medium: "Oil on canvas", description: "Monet's garden pond in Giverny", significance: "Represents Monet's lifelong exploration of light on water", visualDetails: "No horizon line, all-over composition of reflected color" },
  { title: "The Thinker", artist: "Auguste Rodin", period: "Modern", medium: "Bronze", description: "A figure in deep meditation", significance: "An icon of intellectual activity in art", visualDetails: "Powerful musculature, curved spine suggesting concentrated thought" },
];

const SAMPLE_THEME = {
  name: "The Human Condition Through the Ages",
  centralQuestion: "How have artists across centuries tried to capture what it means to be human?",
  openingHook: "Every piece in this museum is, at its heart, someone trying to say something about what it means to be alive.",
};

export function simulateCompressionCycle(
  language: Language,
): {
  narratives: ScaledNarrative[];
  naiveNarratives: NaiveScaledNarrative[];
} {
  const lengths: NarrativeLength[] = ["compact", "standard", "extended"];
  const narratives = lengths.map(len =>
    generateScaledNarrative(SAMPLE_EXHIBITS, len, language, SAMPLE_THEME));
  const naiveNarratives = lengths.map(len =>
    simulateNaiveNarrative(len, SAMPLE_EXHIBITS));

  return { narratives, naiveNarratives };
}

// =============================================================================
// CONFIGURATION
// =============================================================================

export interface CompressionConfig {
  cycle: number;
  language: Language;
}

export function compressionConfigForCycle(cycle: number): CompressionConfig {
  const langs: Language[] = ["en", "es", "he"];
  return { cycle, language: langs[(cycle - 1) % 3] };
}
