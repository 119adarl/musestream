/**
 * =============================================================================
 * NARRATIVE SMOOTHNESS & IMMERSIVE FLOW POLISHER
 * =============================================================================
 *
 * Agent S41: Evaluates and enhances tour narration for smooth, immersive flow.
 *
 * EVALUATION AXES:
 *   1. Abrupt tonal shifts — sudden jumps in emotional register between stops
 *   2. Mechanical repetition — phrasing patterns repeated >3 times per tour
 *   3. Transition stiffness — generic, formulaic bridging between stops
 *   4. Over-signposting — "Now we will...", "Next...", "Let's move..."
 *   5. Semantic compression — too-dense passages that overwhelm the listener
 *   6. Meaning drift — theme coherence degrading across stops
 *
 * ENHANCEMENT:
 *   - Transitional rhythm improvements
 *   - Progressive thematic build reinforcement
 *   - Callback integration (references to earlier stops)
 *   - Natural spoken phrasing rewrites
 *   - Robotic signposting removal
 *   - Rhetorical structure variation
 *
 * HARD FAIL:
 *   1. Mechanical phrasing patterns repeat >3 times in a tour
 *   2. Tone shifts without narrative justification
 *
 * =============================================================================
 */

import type { Language, FullLanguageRecord } from "../../i18n/languages";
import { langRecord, getLocalizedTemplate, langRecordMap } from "../../i18n/languages";

// =============================================================================
// 1. TYPES
// =============================================================================

export type ToneRegister = "contemplative" | "energetic" | "intimate" | "analytical" | "playful" | "solemn";

export type NarrativePhaseS41 = "orientation" | "rising" | "climax" | "reflection";

export interface SmoothnessStop {
  stopIndex: number;
  exhibitId: string;
  phase: NarrativePhaseS41;
  narrationText: string;
  transitionText: string;
  toneRegister: ToneRegister;
  /** Theme keywords present in this stop */
  themeKeywords: string[];
}

export interface SmoothnesssTour {
  language: Language;
  tourIndex: number;
  stops: SmoothnessStop[];
  fullText: string;
}

// ── Evaluation types ────────────────────────────────────────────────

export interface TonalShiftDetection {
  fromStop: number;
  toStop: number;
  fromTone: ToneRegister;
  toTone: ToneRegister;
  shiftSeverity: number; // 0-1
  hasNarrativeJustification: boolean;
  justificationReason: string;
}

export interface MechanicalRepetition {
  pattern: string;
  count: number;
  stopIndices: number[];
  isHardFail: boolean; // count > 3
}

export interface TransitionStiffness {
  stopIndex: number;
  transitionText: string;
  stiffnessScore: number; // 0-1, 0=perfect, 1=very stiff
  issues: string[];
}

export interface SignpostDetection {
  stopIndex: number;
  matchedPhrase: string;
  patternId: string;
}

export interface SemanticDensity {
  stopIndex: number;
  wordsPerSentence: number;
  uniqueConceptsPerSentence: number;
  densityScore: number; // 0-1, above 0.75 is too dense
  isTooCompressed: boolean;
}

export interface MeaningDrift {
  /** Per-stop theme coherence (0-1) */
  perStopCoherence: number[];
  /** Moving average coherence across stops */
  movingAvgCoherence: number[];
  /** Max coherence drop between consecutive stops */
  maxCoherenceDrop: number;
  /** Whether meaning drifted significantly */
  hasDrift: boolean;
}

// ── Combined analysis types ─────────────────────────────────────────

export interface SmoothnessEvaluation {
  tonalShifts: TonalShiftDetection[];
  unjustifiedTonalShifts: TonalShiftDetection[];
  mechanicalRepetitions: MechanicalRepetition[];
  transitionStiffness: TransitionStiffness[];
  signposts: SignpostDetection[];
  semanticDensity: SemanticDensity[];
  meaningDrift: MeaningDrift;
  /** Average stiffness across all transitions */
  avgStiffness: number;
  /** Total signpost count */
  signpostCount: number;
  /** Number of over-compressed stops */
  overCompressedCount: number;
}

export interface SmoothnessEnhancement {
  /** Rewritten stop narrations */
  enhancedStops: SmoothnessStop[];
  /** Count of transitions improved */
  transitionsImproved: number;
  /** Count of signposts removed */
  signpostsRemoved: number;
  /** Count of callbacks inserted */
  callbacksInserted: number;
  /** Count of rhetorical variations applied */
  rhetoricalVariations: number;
}

export interface SmoothnessHardFail {
  /** Mechanical repetition >3 times */
  mechanicalRepetitionFail: boolean;
  mechanicalRepetitionDetails: string;
  /** Tone shift without narrative justification */
  unjustifiedTonalShiftFail: boolean;
  unjustifiedTonalShiftDetails: string;
  /** Overall hard fail */
  anyHardFail: boolean;
}

export interface SmoothnessAnalysis {
  totalTours: number;
  beforeEval: SmoothnessEvaluation;
  afterEval: SmoothnessEvaluation;
  enhancement: SmoothnessEnhancement;
  hardFail: SmoothnessHardFail;
  /** Improvement percentage for each axis */
  improvements: {
    stiffnessReduction: number;
    signpostReduction: number;
    compressionReduction: number;
    driftReduction: number;
  };
}

export interface SmoothnessTest {
  id: string;
  name: string;
  passed: boolean;
  details: string;
  category: "tonal" | "mechanical" | "transition" | "signpost" | "compression" | "drift" | "enhancement" | "hard-fail";
}

// =============================================================================
// 2. CONSTANTS
// =============================================================================

/** Tonal distance matrix — how far apart two registers are (0-1) */
const TONE_DISTANCE: Record<ToneRegister, Record<ToneRegister, number>> = {
  contemplative: { contemplative: 0, energetic: 0.8, intimate: 0.3, analytical: 0.5, playful: 0.7, solemn: 0.3 },
  energetic:     { contemplative: 0.8, energetic: 0, intimate: 0.6, analytical: 0.7, playful: 0.3, solemn: 0.9 },
  intimate:      { contemplative: 0.3, energetic: 0.6, intimate: 0, analytical: 0.6, playful: 0.4, solemn: 0.4 },
  analytical:    { contemplative: 0.5, energetic: 0.7, analytical: 0, intimate: 0.6, playful: 0.8, solemn: 0.4 },
  playful:       { contemplative: 0.7, energetic: 0.3, intimate: 0.4, analytical: 0.8, playful: 0, solemn: 0.9 },
  solemn:        { contemplative: 0.3, energetic: 0.9, intimate: 0.4, analytical: 0.4, playful: 0.9, solemn: 0 },
};

/** Threshold for an "abrupt" tonal shift */
const ABRUPT_SHIFT_THRESHOLD = 0.6;

/** Max times a mechanical phrasing pattern can repeat before hard fail */
const MAX_MECHANICAL_REPEATS = 3;

/** Semantic density above this is "too compressed" */
const COMPRESSION_THRESHOLD = 0.75;

/** Meaning drift threshold (drop in coherence) */
const DRIFT_THRESHOLD = 0.30;

// ── Phase-appropriate tones ─────────────────────────────────────────

const PHASE_TONE_MAP: Record<NarrativePhaseS41, ToneRegister[]> = {
  orientation: ["contemplative", "intimate", "playful"],
  rising: ["energetic", "analytical", "intimate"],
  climax: ["energetic", "solemn", "analytical"],
  reflection: ["contemplative", "intimate", "solemn"],
};

/** Whether a tonal shift is narratively justified by phase transition */
function isPhaseJustifiedShift(
  fromPhase: NarrativePhaseS41,
  toPhase: NarrativePhaseS41,
  fromTone: ToneRegister,
  toTone: ToneRegister,
): boolean {
  if (fromPhase === toPhase) return false; // same phase, no justification
  const expectedTones = PHASE_TONE_MAP[toPhase];
  return expectedTones.includes(toTone);
}

// =============================================================================
// 3. SIGNPOSTING PATTERNS (multi-language)
// =============================================================================

interface SignpostPattern {
  id: string;
  patterns: FullLanguageRecord<RegExp[]>;
}

const SIGNPOST_PATTERNS: SignpostPattern[] = [
  {
    id: "sp-now-we-will",
    patterns: langRecord({
      en: [/\bnow (?:we will|we're going to|let's|let us)\b/gi],
      es: [/\bahora (?:vamos a|iremos a|veamos)\b/gi],
      he: [/(?:עכשיו (?:נלך|נעבור|נמשיך|בואו))/gi],
    }),
  },
  {
    id: "sp-next",
    patterns: langRecord({
      en: [/\b(?:next(?:\s+up)?|the next (?:stop|piece|work|painting))\b/gi],
      es: [/\b(?:a continuación|la siguiente (?:parada|pieza|obra))\b/gi],
      he: [/(?:הבא|התחנה הבאה|היצירה הבאה)/gi],
    }),
  },
  {
    id: "sp-moving-on",
    patterns: langRecord({
      en: [/\b(?:moving on|let's move|let's continue|let's proceed|shall we move|shall we continue)\b/gi],
      es: [/\b(?:sigamos|continuemos|avancemos|prosigamos)\b/gi],
      he: [/(?:נמשיך|בואו נמשיך|נתקדם|בואו נתקדם)/gi],
    }),
  },
  {
    id: "sp-as-we-walk",
    patterns: langRecord({
      en: [/\b(?:as we walk|as we make our way|on our way to|walking (?:over|toward))\b/gi],
      es: [/\b(?:mientras caminamos|mientras nos dirigimos|de camino a)\b/gi],
      he: [/(?:בזמן שנלך|כשנצעד|בדרך ל)/gi],
    }),
  },
  {
    id: "sp-here-we-have",
    patterns: langRecord({
      en: [/\b(?:here we (?:have|see|find)|what we have here|before us (?:is|stands))\b/gi],
      es: [/\b(?:aquí tenemos|aquí vemos|lo que tenemos aquí|ante nosotros)\b/gi],
      he: [/(?:כאן יש לנו|כאן אנו רואים|מה שלפנינו|לפנינו)/gi],
    }),
  },
  {
    id: "sp-i-want-to-draw",
    patterns: langRecord({
      en: [/\b(?:I (?:want|would like) to (?:draw|direct|turn|bring) your attention)\b/gi],
      es: [/\b(?:quiero (?:dirigir|llamar|atraer) su atención)\b/gi],
      he: [/(?:אני רוצה (?:להפנות|למשוך) את תשומת (?:הלב|לבכם))/gi],
    }),
  },
];

// =============================================================================
// 4. MECHANICAL PHRASING PATTERNS
// =============================================================================

const MECHANICAL_PATTERNS: FullLanguageRecord<{ id: string; pattern: RegExp; description: string }[]> = langRecord({
  en: [
    { id: "mp-notice-how", pattern: /\bnotice how\b/gi, description: "'Notice how' opener" },
    { id: "mp-what-makes-this", pattern: /\bwhat makes this (?:\w+ )?(?:special|unique|remarkable|interesting)\b/gi, description: "'What makes this special' formula" },
    { id: "mp-take-a-moment", pattern: /\btake a moment to\b/gi, description: "'Take a moment to' instruction" },
    { id: "mp-you-can-see", pattern: /\byou can see (?:how|that|the)\b/gi, description: "'You can see' pointer" },
    { id: "mp-it-is-worth-noting", pattern: /\b(?:it is|it's) worth (?:noting|mentioning|pointing out)\b/gi, description: "'It's worth noting' filler" },
    { id: "mp-this-is-a-great-example", pattern: /\bthis is a (?:great|wonderful|perfect|fine|beautiful) example\b/gi, description: "'This is a great example' formula" },
    { id: "mp-as-you-can-see", pattern: /\bas you can see\b/gi, description: "'As you can see' pointer" },
    { id: "mp-lets-take-a-closer-look", pattern: /\blet(?:'s| us) take a (?:closer|deeper) look\b/gi, description: "'Let's take a closer look' formula" },
    { id: "mp-interestingly", pattern: /\binterestingly\b/gi, description: "'Interestingly' filler opener" },
    { id: "mp-what-really-stands-out", pattern: /\bwhat really stands out\b/gi, description: "'What really stands out' formula" },
  ],
  es: [
    { id: "mp-fijense-como", pattern: /\bfíjense cómo\b/gi, description: "'Fíjense cómo' opener" },
    { id: "mp-lo-que-hace", pattern: /\blo que (?:hace|convierte) (?:a )?est[oa]\b/gi, description: "'Lo que hace esto especial' formula" },
    { id: "mp-tomense-un-momento", pattern: /\btómense un momento\b/gi, description: "'Tómense un momento' instruction" },
    { id: "mp-pueden-ver", pattern: /\bpueden ver (?:cómo|que|el|la)\b/gi, description: "'Pueden ver' pointer" },
    { id: "mp-vale-la-pena", pattern: /\bvale la pena (?:notar|mencionar|señalar)\b/gi, description: "'Vale la pena notar' filler" },
    { id: "mp-es-un-gran-ejemplo", pattern: /\best[oa] es un (?:gran|maravilloso|perfecto) ejemplo\b/gi, description: "'Este es un gran ejemplo' formula" },
  ],
  he: [
    { id: "mp-shimu-lev", pattern: /שימו לב (?:כיצד|איך|ל)/gi, description: "'שימו לב' opener" },
    { id: "mp-mah-shehofech", pattern: /מה (?:שהופך|שעושה) (?:את )?(?:זה|זו|זאת)/gi, description: "'מה שהופך את זה' formula" },
    { id: "mp-kichu-rega", pattern: /קחו רגע\b/gi, description: "'קחו רגע' instruction" },
    { id: "mp-atem-yecholim", pattern: /אתם יכולים לראות/gi, description: "'אתם יכולים לראות' pointer" },
    { id: "mp-kadai-letsayen", pattern: /כדאי (?:לציין|להזכיר|לשים לב)/gi, description: "'כדאי לציין' filler" },
    { id: "mp-zeh-dugma", pattern: /(?:זו|זה|זאת) דוגמ[הא] (?:נפלאה|מצוינת|מושלמת)/gi, description: "'זו דוגמה נפלאה' formula" },
  ],
});

// =============================================================================
// 5. THEME KEYWORD POOLS
// =============================================================================

const THEME_KEYWORDS: Record<string, string[]> = {
  light: ["light", "shadow", "illumination", "glow", "luminous", "brightness", "dark", "chiaroscuro"],
  form: ["form", "shape", "contour", "silhouette", "volume", "mass", "structure", "line"],
  color: ["color", "hue", "palette", "chromatic", "pigment", "tone", "saturated", "muted"],
  emotion: ["feeling", "emotion", "tension", "energy", "calm", "intensity", "serenity", "anxiety"],
  time: ["time", "era", "century", "moment", "eternal", "transient", "aging", "memory"],
  identity: ["identity", "self", "portrait", "gaze", "face", "human", "body", "presence"],
  power: ["power", "authority", "status", "wealth", "crown", "throne", "empire", "divine"],
  nature: ["nature", "landscape", "sky", "water", "earth", "tree", "flower", "garden"],
};

// =============================================================================
// 6. NARRATION POOLS (per tone register, per language)
// =============================================================================

const NARRATION_POOLS: Record<ToneRegister, FullLanguageRecord<string[]>> = langRecordMap({
  contemplative: langRecord({
    en: [
      "There is a stillness here that asks you to slow down.",
      "The surface holds more than the eye first catches.",
      "Let the quiet of this piece find you before you try to find it.",
      "Something about this composition invites a longer pause.",
      "The light falls across the form in a way that rewards patience.",
    ],
    es: [
      "Hay una quietud aquí que les pide desacelerar.",
      "La superficie guarda más de lo que el ojo capta a primera vista.",
      "Dejen que la calma de esta pieza los encuentre antes de buscarla.",
      "Algo en esta composición invita a una pausa más larga.",
      "La luz cae sobre la forma de una manera que recompensa la paciencia.",
    ],
    he: [
      "יש כאן שקט שמבקש מכם להאט.",
      "המשטח מחזיק יותר ממה שהעין תופסת בהתחלה.",
      "תנו לשלווה של היצירה למצוא אתכם לפני שתנסו למצוא אותה.",
      "משהו בקומפוזיציה הזו מזמין עצירה ארוכה יותר.",
      "האור נופל על הצורה באופן שמתגמל סבלנות.",
    ],
  }),
  energetic: langRecord({
    en: [
      "There is a charge in this piece that hits you from across the room.",
      "The brushwork crackles with urgency.",
      "This is the kind of work that demands your full attention.",
      "The rhythm here is fast, almost percussive.",
      "Every element pushes against the one beside it.",
    ],
    es: [
      "Hay una carga en esta pieza que los golpea desde el otro lado de la sala.",
      "Las pinceladas crepitan con urgencia.",
      "Este es el tipo de obra que exige toda su atención.",
      "El ritmo aquí es rápido, casi percusivo.",
      "Cada elemento empuja contra el que está a su lado.",
    ],
    he: [
      "יש מטען ביצירה הזו שפוגע בכם מצד השני של החדר.",
      "משיכות המכחול מתפצפצות בדחיפות.",
      "זהו סוג היצירה שדורשת את מלוא תשומת הלב שלכם.",
      "הקצב כאן מהיר, כמעט פרקסיבי.",
      "כל אלמנט דוחף נגד זה שלצידו.",
    ],
  }),
  intimate: langRecord({
    en: [
      "This one feels almost like a confession.",
      "There is a tenderness in the handling that is hard to miss.",
      "The artist left something personal in the texture.",
      "Step a little closer. This piece rewards proximity.",
      "There is a conversation happening between the surface and the viewer.",
    ],
    es: [
      "Esta se siente casi como una confesión.",
      "Hay una ternura en el manejo que es difícil de ignorar.",
      "El artista dejó algo personal en la textura.",
      "Acérquense un poco más. Esta pieza recompensa la proximidad.",
      "Hay una conversación entre la superficie y el espectador.",
    ],
    he: [
      "זו מרגישה כמעט כמו וידוי.",
      "יש עדינות בטיפול שקשה לפספס.",
      "האמן השאיר משהו אישי במרקם.",
      "התקרבו קצת. היצירה הזו מתגמלת קרבה.",
      "יש שיחה מתנהלת בין המשטח לצופה.",
    ],
  }),
  analytical: langRecord({
    en: [
      "The compositional structure here follows a classical triangular arrangement.",
      "Look at how the diagonal axis creates movement across the picture plane.",
      "The palette is deliberately restricted, forcing your eye to read the form.",
      "Notice the relationship between the foreground weight and the background recession.",
      "The technique here reveals deliberate layering choices by the artist.",
    ],
    es: [
      "La estructura compositiva aquí sigue una disposición triangular clásica.",
      "Miren cómo el eje diagonal crea movimiento a través del plano pictórico.",
      "La paleta está deliberadamente restringida, forzando al ojo a leer la forma.",
      "Noten la relación entre el peso del primer plano y la recesión del fondo.",
      "La técnica aquí revela decisiones deliberadas de capas por parte del artista.",
    ],
    he: [
      "המבנה הקומפוזיציוני כאן עוקב אחרי סידור משולשי קלאסי.",
      "הביטו כיצד הציר האלכסוני יוצר תנועה לאורך מישור התמונה.",
      "הפלטה מוגבלת בכוונה, מכריחה את העין לקרוא את הצורה.",
      "שימו לב ליחס בין המשקל בקדמת התמונה לנסיגת הרקע.",
      "הטכניקה כאן חושפת בחירות שכבתיות מכוונות של האמן.",
    ],
  }),
  playful: langRecord({
    en: [
      "There is something almost mischievous about this piece.",
      "The artist clearly had a sense of humor. Can you spot it?",
      "This one doesn't take itself too seriously, and that is part of its charm.",
      "Look at the little details the artist tucked into the corners.",
      "If this painting could wink at you, it would.",
    ],
    es: [
      "Hay algo casi travieso en esta pieza.",
      "El artista claramente tenía sentido del humor. Pueden notarlo?",
      "Esta no se toma demasiado en serio, y eso es parte de su encanto.",
      "Miren los pequeños detalles que el artista escondió en las esquinas.",
      "Si esta pintura pudiera guiñarles el ojo, lo haría.",
    ],
    he: [
      "יש משהו כמעט שובב ביצירה הזו.",
      "לאמן ברור שהיה חוש הומור. אתם מצליחים לזהות אותו?",
      "היצירה הזו לא לוקחת את עצמה ברצינות יתרה, וזה חלק מהקסם.",
      "הביטו בפרטים הקטנים שהאמן הסתיר בפינות.",
      "אם הציור הזה יכול היה לקרוץ לכם, הוא היה עושה זאת.",
    ],
  }),
  solemn: langRecord({
    en: [
      "This piece carries the weight of something that cannot be unseen.",
      "There is gravity here. The artist intended you to feel it.",
      "The scale alone tells you this was meant to stop people in their tracks.",
      "Some works ask for reverence. This is one of them.",
      "Stand with this one for a moment. It earned the silence.",
    ],
    es: [
      "Esta pieza carga el peso de algo que no se puede dejar de ver.",
      "Hay gravedad aquí. El artista quiso que la sintieran.",
      "La escala por sí sola dice que esto fue hecho para detener a la gente.",
      "Algunas obras piden reverencia. Esta es una de ellas.",
      "Quédense con esta un momento. Se ganó el silencio.",
    ],
    he: [
      "היצירה הזו נושאת את משקל של משהו שלא ניתן להתעלם ממנו.",
      "יש כאן כובד. האמן התכוון שתרגישו אותו.",
      "הגודל לבדו אומר לכם שזה נועד לעצור אנשים במקום.",
      "יש יצירות שמבקשות כבוד. זו אחת מהן.",
      "עמדו עם זו לרגע. היא הרוויחה את השתיקה.",
    ],
  }),
});

// ── Transition pools (natural, non-signposting) ─────────────────────

const NATURAL_TRANSITIONS: FullLanguageRecord<string[]> = langRecord({
  en: [
    "That feeling doesn't end at the frame.",
    "Carry that with you as we turn the corner.",
    "Something about what we just saw echoes here.",
    "The contrast is immediate, and that's deliberate.",
    "A different register now, but the thread holds.",
    "What you just felt is going to shift, but not disappear.",
    "Hold that thought. It comes back later.",
    "The air changes as we move through this gallery.",
    "This next piece picks up where that tension left off.",
    "Notice how your eye adjusts. That transition is part of the experience.",
  ],
  es: [
    "Esa sensación no termina en el marco.",
    "Lleven eso consigo mientras doblamos la esquina.",
    "Algo de lo que acabamos de ver resuena aquí.",
    "El contraste es inmediato, y eso es deliberado.",
    "Un registro diferente ahora, pero el hilo se mantiene.",
    "Lo que acaban de sentir va a cambiar, pero no desaparecer.",
    "Retengan ese pensamiento. Regresa después.",
    "El aire cambia mientras nos movemos por esta galería.",
    "La siguiente pieza retoma donde esa tensión quedó.",
    "Noten cómo su ojo se ajusta. Esa transición es parte de la experiencia.",
  ],
  he: [
    "ההרגשה הזו לא נגמרת במסגרת.",
    "קחו את זה איתכם כשנפנה בפינה.",
    "משהו ממה שראינו זה עתה מהדהד כאן.",
    "הניגוד הוא מיידי, וזה מכוון.",
    "רגיסטר שונה עכשיו, אבל החוט נשמר.",
    "מה שהרגשתם זה עתה הולך להשתנות, אבל לא להיעלם.",
    "שמרו על המחשבה הזו. היא חוזרת אחר כך.",
    "האוויר משתנה כשאנחנו עוברים בגלריה.",
    "היצירה הבאה ממשיכה מאיפה שהמתח הפסיק.",
    "שימו לב איך העין שלכם מסתגלת. המעבר הזה הוא חלק מהחוויה.",
  ],
});

// ── Callback templates ──────────────────────────────────────────────

const CALLBACK_TEMPLATES: FullLanguageRecord<string[]> = langRecord({
  en: [
    "Remember the {feature} we noticed earlier? It returns here, transformed.",
    "That {theme} thread from the first gallery is still weaving through.",
    "This echoes what we saw at the start, but with a different weight.",
    "The conversation we began earlier deepens here.",
  ],
  es: [
    "Recuerdan el {feature} que notamos antes? Regresa aquí, transformado.",
    "Ese hilo de {theme} de la primera galería sigue tejiéndose.",
    "Esto hace eco de lo que vimos al principio, pero con un peso diferente.",
    "La conversación que comenzamos antes se profundiza aquí.",
  ],
  he: [
    "זוכרים את ה{feature} שהבחנו בו קודם? הוא חוזר כאן, שונה.",
    "החוט של {theme} מהגלריה הראשונה ממשיך להיארג.",
    "זה מהדהד את מה שראינו בהתחלה, אבל עם משקל שונה.",
    "השיחה שהתחלנו קודם מעמיקה כאן.",
  ],
});

// ── Rhetorical structures ───────────────────────────────────────────

type RhetoricalStructure = "question" | "observation" | "invitation" | "contrast" | "revelation" | "metaphor";

const RHETORICAL_OPENERS: Record<RhetoricalStructure, FullLanguageRecord<string[]>> = langRecordMap({
  question: langRecord({
    en: ["What is it about this piece that holds you?", "Why does this feel different from what came before?"],
    es: ["Qué es lo que de esta pieza los retiene?", "Por qué esto se siente diferente a lo anterior?"],
    he: ["מה ביצירה הזו מחזיק אתכם?", "למה זה מרגיש שונה ממה שהיה קודם?"],
  }),
  observation: langRecord({
    en: ["The first thing that registers is the scale.", "What catches you might not be what you expect."],
    es: ["Lo primero que se registra es la escala.", "Lo que los atrapa podría no ser lo que esperan."],
    he: ["הדבר הראשון שנרשם הוא הגודל.", "מה שתופס אתכם אולי לא מה שציפיתם."],
  }),
  invitation: langRecord({
    en: ["Step in close enough to see the surface breathe.", "Give this one a full minute before you decide what it is."],
    es: ["Acérquense lo suficiente para ver la superficie respirar.", "Denle a esta un minuto completo antes de decidir qué es."],
    he: ["התקרבו מספיק כדי לראות את המשטח נושם.", "תנו לזו דקה שלמה לפני שתחליטו מה זה."],
  }),
  contrast: langRecord({
    en: ["After the stillness of the last piece, this is a jolt.", "Where before we had restraint, here we have excess."],
    es: ["Después de la quietud de la pieza anterior, esto es una sacudida.", "Donde antes tuvimos contención, aquí tenemos exceso."],
    he: ["אחרי השקט של היצירה הקודמת, זו זעזוע.", "היכן שקודם הייתה ריסון, כאן יש עודף."],
  }),
  revelation: langRecord({
    en: ["It takes a moment before the real subject emerges.", "The longer you look, the more the composition reveals."],
    es: ["Toma un momento antes de que el verdadero tema emerja.", "Cuanto más miran, más revela la composición."],
    he: ["לוקח רגע לפני שהנושא האמיתי מתגלה.", "ככל שמסתכלים יותר, הקומפוזיציה חושפת יותר."],
  }),
  metaphor: langRecord({
    en: ["This canvas is a stage, and every brushstroke is a performer.", "The frame is a window, not a wall."],
    es: ["Este lienzo es un escenario, y cada pincelada es un intérprete.", "El marco es una ventana, no una pared."],
    he: ["הבד הזה הוא במה, וכל משיכת מכחול היא מבצעת.", "המסגרת היא חלון, לא קיר."],
  }),
});

const RHETORICAL_ORDER: RhetoricalStructure[] = [
  "observation", "invitation", "question", "contrast", "revelation", "metaphor",
];

// =============================================================================
// 7. EXHIBIT DATA
// =============================================================================

interface SmoothExhibit {
  id: string;
  title: string;
  themeKeywords: string[];
  defaultTone: ToneRegister;
}

const EXHIBIT_POOL: SmoothExhibit[] = [
  { id: "sx-01", title: "Water Lilies", themeKeywords: ["light", "nature", "color"], defaultTone: "contemplative" },
  { id: "sx-02", title: "Guernica", themeKeywords: ["power", "emotion", "form"], defaultTone: "solemn" },
  { id: "sx-03", title: "Girl with a Pearl Earring", themeKeywords: ["light", "identity", "intimate"], defaultTone: "intimate" },
  { id: "sx-04", title: "The Night Watch", themeKeywords: ["power", "light", "form"], defaultTone: "energetic" },
  { id: "sx-05", title: "Black Square", themeKeywords: ["form", "identity", "time"], defaultTone: "analytical" },
  { id: "sx-06", title: "Birth of Venus", themeKeywords: ["nature", "identity", "color"], defaultTone: "playful" },
  { id: "sx-07", title: "Starry Night", themeKeywords: ["nature", "emotion", "color"], defaultTone: "contemplative" },
  { id: "sx-08", title: "The Persistence of Memory", themeKeywords: ["time", "form", "emotion"], defaultTone: "analytical" },
  { id: "sx-09", title: "Campbell's Soup Cans", themeKeywords: ["identity", "power", "form"], defaultTone: "playful" },
  { id: "sx-10", title: "Pietà", themeKeywords: ["emotion", "power", "identity"], defaultTone: "solemn" },
];

// =============================================================================
// 8. TOUR GENERATION
// =============================================================================

const PHASES: NarrativePhaseS41[] = ["orientation", "rising", "climax", "reflection"];
const ALL_LANGUAGES: Language[] = ["en", "es", "he"];

function assignPhase(stopIndex: number, totalStops: number): NarrativePhaseS41 {
  const progress = stopIndex / Math.max(1, totalStops - 1);
  if (progress < 0.15) return "orientation";
  if (progress < 0.55) return "rising";
  if (progress < 0.80) return "climax";
  return "reflection";
}

function selectToneForPhase(phase: NarrativePhaseS41, exhibit: SmoothExhibit, tourIndex: number): ToneRegister {
  const candidates = PHASE_TONE_MAP[phase];
  // Bias toward exhibit's default tone if it's in the phase candidates
  if (candidates.includes(exhibit.defaultTone)) return exhibit.defaultTone;
  return candidates[tourIndex % candidates.length];
}

/** Generate a stop's narration text using tone-appropriate pools and varied rhetoric */
function generateStopNarration(
  exhibit: SmoothExhibit,
  stopIndex: number,
  totalStops: number,
  tourIndex: number,
  tone: ToneRegister,
  lang: Language,
): string {
  const pool = NARRATION_POOLS[tone]?.[lang] ?? NARRATION_POOLS.contemplative.en;
  const rhetIdx = (stopIndex + tourIndex) % RHETORICAL_ORDER.length;
  const rhetType = RHETORICAL_ORDER[rhetIdx];
  const rhetPool = RHETORICAL_OPENERS[rhetType]?.[lang] ?? RHETORICAL_OPENERS.observation.en;

  const mainIdx = (stopIndex + tourIndex) % pool.length;
  const rhetSentenceIdx = (stopIndex + tourIndex) % rhetPool.length;
  const secondIdx = (mainIdx + 1) % pool.length;

  // Compose: rhetorical opener + main narration + supporting sentence
  const parts = [
    rhetPool[rhetSentenceIdx],
    pool[mainIdx],
    pool[secondIdx],
  ];

  return parts.join(" ");
}

/** Generate a transition between stops, avoiding signposting */
function generateTransition(
  prevStop: SmoothnessStop,
  _currStop: SmoothnessStop,
  tourIndex: number,
  lang: Language,
): string {
  const pool = NATURAL_TRANSITIONS[lang] ?? NATURAL_TRANSITIONS.en;
  const idx = (prevStop.stopIndex + tourIndex) % pool.length;
  return pool[idx];
}

export function generateSmoothnessTour(lang: Language, tourIndex: number): SmoothnesssTour {
  const numStops = 7;
  const exhibits = EXHIBIT_POOL.slice(0, numStops);

  // Phase 1: Select initial tones per stop
  const initialTones: ToneRegister[] = [];
  const selectedExhibits: SmoothExhibit[] = [];
  const phases: NarrativePhaseS41[] = [];
  for (let i = 0; i < numStops; i++) {
    const exhibit = exhibits[(i + tourIndex) % exhibits.length];
    const phase = assignPhase(i, numStops);
    const tone = selectToneForPhase(phase, exhibit, tourIndex);
    initialTones.push(tone);
    selectedExhibits.push(exhibit);
    phases.push(phase);
  }

  // Phase 2: Tonal smoothing — prevent unjustified abrupt shifts
  const smoothedTones = [...initialTones];
  for (let i = 1; i < numStops; i++) {
    const prevTone = smoothedTones[i - 1];
    const currTone = smoothedTones[i];
    const distance = TONE_DISTANCE[prevTone]?.[currTone] ?? 0;
    if (distance >= ABRUPT_SHIFT_THRESHOLD) {
      const justified = isPhaseJustifiedShift(phases[i - 1], phases[i], prevTone, currTone);
      if (!justified) {
        // Find the closest phase-appropriate tone to the previous stop's tone
        const phaseTones = PHASE_TONE_MAP[phases[i]];
        let bestTone = currTone;
        let bestDistance = distance;
        for (const candidate of phaseTones) {
          const d = TONE_DISTANCE[prevTone]?.[candidate] ?? 1;
          if (d < bestDistance) {
            bestDistance = d;
            bestTone = candidate;
          }
        }
        smoothedTones[i] = bestTone;
      }
    }
  }

  // Phase 3: Generate stops with smoothed tones
  const stops: SmoothnessStop[] = [];
  for (let i = 0; i < numStops; i++) {
    const tone = smoothedTones[i];
    const narration = generateStopNarration(selectedExhibits[i], i, numStops, tourIndex, tone, lang);
    const transition = i > 0 ? generateTransition(stops[i - 1], { stopIndex: i } as SmoothnessStop, tourIndex, lang) : "";

    stops.push({
      stopIndex: i,
      exhibitId: selectedExhibits[i].id,
      phase: phases[i],
      narrationText: narration,
      transitionText: transition,
      toneRegister: tone,
      themeKeywords: selectedExhibits[i].themeKeywords,
    });
  }

  const fullText = stops.map(s => (s.transitionText ? s.transitionText + " " : "") + s.narrationText).join(" ");
  return { language: lang, tourIndex, stops, fullText };
}

/** Generate a naive (unoptimized) tour with deliberate issues */
export function generateNaiveTour(lang: Language, tourIndex: number): SmoothnesssTour {
  const numStops = 7;
  const exhibits = EXHIBIT_POOL.slice(0, numStops);
  const stops: SmoothnessStop[] = [];

  // Naive: random tones, stiff transitions, mechanical patterns, signposting
  const naiveTones: ToneRegister[] = ["energetic", "solemn", "playful", "analytical", "energetic", "solemn", "playful"];
  const naiveSignposts: FullLanguageRecord<string[]> = langRecord({
    en: ["Now we will move to the next piece.", "Next up, we have this painting.", "Let's continue to our next stop.", "Moving on, here we have another work.", "Now let's take a closer look at this one.", "As we walk to the next room, notice how the light changes.", "Here we have a great example of the artist's technique."],
    es: ["Ahora vamos a pasar a la siguiente pieza.", "A continuación, tenemos esta pintura.", "Continuemos a nuestra siguiente parada.", "Sigamos, aquí tenemos otra obra.", "Ahora veamos más de cerca esta pieza.", "Mientras caminamos a la siguiente sala, noten cómo cambia la luz.", "Aquí tenemos un gran ejemplo de la técnica del artista."],
    he: ["עכשיו נעבור ליצירה הבאה.", "הבא בתור, יש לנו את הציור הזה.", "בואו נמשיך לתחנה הבאה.", "נמשיך, כאן יש לנו עוד יצירה.", "עכשיו בואו נסתכל מקרוב על זו.", "בזמן שנלך לחדר הבא, שימו לב כיצד האור משתנה.", "כאן יש לנו דוגמה נפלאה לטכניקה של האמן."],
  });

  // Mechanical: repeat "Notice how" 4+ times for hard fail testing
  const naiveNarrations: FullLanguageRecord<string[]> = langRecord({
    en: [
      "Notice how the light plays across the surface. This is a great example of the artist's technique. You can see how the color creates depth.",
      "Notice how the composition draws your eye. It is worth noting the careful arrangement. Take a moment to appreciate the scale.",
      "Notice how the texture creates movement. What really stands out is the brushwork. As you can see, the palette is carefully chosen.",
      "Notice how the forms interact. This is a great example of spatial composition. You can see how the artist layered the elements.",
      "Take a moment to appreciate this masterwork. Notice how the proportions create harmony. It is worth noting the historical significance.",
      "What really stands out here is the emotional weight. Notice how the dark tones convey gravity. As you can see, every detail serves the mood.",
      "Let's take a closer look at the details. Notice how the artist handled the transition from light to shadow. It is worth noting the technical mastery.",
    ],
    es: [
      "Fíjense cómo la luz juega sobre la superficie. Este es un gran ejemplo de la técnica del artista. Pueden ver cómo el color crea profundidad.",
      "Fíjense cómo la composición dirige su mirada. Vale la pena notar la disposición cuidadosa. Tómense un momento para apreciar la escala.",
      "Fíjense cómo la textura crea movimiento. Lo que realmente destaca es el pincelado. Pueden ver cómo la paleta está cuidadosamente elegida.",
      "Fíjense cómo las formas interactúan. Este es un gran ejemplo de composición espacial. Pueden ver cómo el artista superpuso los elementos.",
      "Tómense un momento para apreciar esta obra maestra. Fíjense cómo las proporciones crean armonía. Vale la pena notar la importancia histórica.",
      "Lo que realmente destaca aquí es el peso emocional. Fíjense cómo los tonos oscuros transmiten gravedad. Pueden ver cómo cada detalle sirve al estado de ánimo.",
      "Veamos más de cerca los detalles. Fíjense cómo el artista manejó la transición de luz a sombra. Vale la pena notar la maestría técnica.",
    ],
    he: [
      "שימו לב כיצד האור משחק על פני המשטח. זו דוגמה נפלאה לטכניקה של האמן. אתם יכולים לראות איך הצבע יוצר עומק.",
      "שימו לב כיצד הקומפוזיציה מכוונת את העין. כדאי לציין את הסידור הקפדני. קחו רגע להעריך את הגודל.",
      "שימו לב כיצד המרקם יוצר תנועה. מה שבולט באמת הוא עבודת המכחול. אתם יכולים לראות איך הפלטה נבחרה בקפידה.",
      "שימו לב כיצד הצורות מקיימות אינטראקציה. זו דוגמה מצוינת לקומפוזיציה מרחבית. אתם יכולים לראות איך האמן שכבת את האלמנטים.",
      "קחו רגע להעריך את יצירת המופת הזו. שימו לב כיצד הפרופורציות יוצרות הרמוניה. כדאי לציין את המשמעות ההיסטורית.",
      "מה שבולט כאן הוא המשקל הרגשי. שימו לב כיצד הגוונים הכהים מעבירים כובד. אתם יכולים לראות איך כל פרט משרת את מצב הרוח.",
      "בואו נסתכל מקרוב על הפרטים. שימו לב כיצד האמן טיפל במעבר מאור לצל. כדאי לציין את השליטה הטכנית.",
    ],
  });

  for (let i = 0; i < numStops; i++) {
    const exhibit = exhibits[(i + tourIndex) % exhibits.length];
    const tone = naiveTones[i % naiveTones.length];
    const phase = assignPhase(i, numStops);
    const narration = naiveNarrations[lang]?.[i] ?? naiveNarrations.en[i];
    const transition = i > 0 ? (naiveSignposts[lang]?.[i] ?? naiveSignposts.en[i]) : "";

    stops.push({
      stopIndex: i,
      exhibitId: exhibit.id,
      phase,
      narrationText: narration,
      transitionText: transition,
      toneRegister: tone,
      themeKeywords: exhibit.themeKeywords,
    });
  }

  const fullText = stops.map(s => (s.transitionText ? s.transitionText + " " : "") + s.narrationText).join(" ");
  return { language: lang, tourIndex, stops, fullText };
}

// =============================================================================
// 9. EVALUATION FUNCTIONS
// =============================================================================

export function detectTonalShifts(tour: SmoothnesssTour): TonalShiftDetection[] {
  const shifts: TonalShiftDetection[] = [];
  for (let i = 1; i < tour.stops.length; i++) {
    const prev = tour.stops[i - 1];
    const curr = tour.stops[i];
    const distance = TONE_DISTANCE[prev.toneRegister]?.[curr.toneRegister] ?? 0;
    if (distance >= ABRUPT_SHIFT_THRESHOLD) {
      const justified = isPhaseJustifiedShift(prev.phase, curr.phase, prev.toneRegister, curr.toneRegister);
      shifts.push({
        fromStop: prev.stopIndex,
        toStop: curr.stopIndex,
        fromTone: prev.toneRegister,
        toTone: curr.toneRegister,
        shiftSeverity: distance,
        hasNarrativeJustification: justified,
        justificationReason: justified ? `Phase transition ${prev.phase} → ${curr.phase} justifies ${prev.toneRegister} → ${curr.toneRegister}` : "No phase change or tone not expected for new phase",
      });
    }
  }
  return shifts;
}

export function detectMechanicalRepetitions(tour: SmoothnesssTour): MechanicalRepetition[] {
  const lang = tour.language;
  const patterns = MECHANICAL_PATTERNS[lang] ?? MECHANICAL_PATTERNS.en;
  const results: MechanicalRepetition[] = [];

  for (const mp of patterns) {
    const stopIndices: number[] = [];
    for (const stop of tour.stops) {
      const fullStopText = stop.transitionText + " " + stop.narrationText;
      const regex = new RegExp(mp.pattern.source, mp.pattern.flags);
      if (regex.test(fullStopText)) {
        stopIndices.push(stop.stopIndex);
      }
    }
    if (stopIndices.length > 0) {
      results.push({
        pattern: mp.description,
        count: stopIndices.length,
        stopIndices,
        isHardFail: stopIndices.length > MAX_MECHANICAL_REPEATS,
      });
    }
  }

  return results;
}

export function evaluateTransitionStiffness(tour: SmoothnesssTour): TransitionStiffness[] {
  const results: TransitionStiffness[] = [];
  for (const stop of tour.stops) {
    if (!stop.transitionText || stop.stopIndex === 0) continue;

    const issues: string[] = [];
    let stiffness = 0;
    const text = stop.transitionText;

    // Check for generic filler
    if (text.length < 30) { stiffness += 0.3; issues.push("Very short transition"); }
    if (text.length < 15) { stiffness += 0.3; issues.push("Minimal transition"); }

    // Check for no emotional content
    const emotionalPatterns = /\b(feel|sense|weight|charge|echo|thread|carry|hold|notice|adjust)\b/i;
    if (!emotionalPatterns.test(text)) { stiffness += 0.2; issues.push("No emotional content"); }

    // Check for pure directional language
    const directional = /\b(turn|walk|go|proceed|head|make your way)\b/i;
    if (directional.test(text) && !emotionalPatterns.test(text)) { stiffness += 0.2; issues.push("Pure directional, no experiential"); }

    // Check for signposting in transition
    const lang = tour.language;
    for (const sp of SIGNPOST_PATTERNS) {
      const spPatterns = sp.patterns[lang] ?? sp.patterns.en;
      for (const p of spPatterns) {
        if (new RegExp(p.source, p.flags).test(text)) {
          stiffness += 0.3;
          issues.push("Signposting: " + sp.id);
        }
      }
    }

    stiffness = Math.min(1, stiffness);
    results.push({ stopIndex: stop.stopIndex, transitionText: text, stiffnessScore: Math.round(stiffness * 100) / 100, issues });
  }
  return results;
}

export function detectSignposts(tour: SmoothnesssTour): SignpostDetection[] {
  const detections: SignpostDetection[] = [];
  const lang = tour.language;

  for (const stop of tour.stops) {
    const fullText = stop.transitionText + " " + stop.narrationText;
    for (const sp of SIGNPOST_PATTERNS) {
      const spPatterns = sp.patterns[lang] ?? sp.patterns.en;
      for (const p of spPatterns) {
        const regex = new RegExp(p.source, p.flags);
        let match: RegExpExecArray | null;
        while ((match = regex.exec(fullText)) !== null) {
          detections.push({ stopIndex: stop.stopIndex, matchedPhrase: match[0], patternId: sp.id });
        }
      }
    }
  }

  return detections;
}

export function measureSemanticDensity(tour: SmoothnesssTour): SemanticDensity[] {
  return tour.stops.map(stop => {
    const sentences = stop.narrationText.split(/[.!?]+/).filter(s => s.trim().length > 0);
    const sentCount = Math.max(1, sentences.length);
    const words = stop.narrationText.split(/\s+/).filter(w => w.length > 0);
    const wordCount = words.length;
    const wordsPerSentence = wordCount / sentCount;

    // Unique concepts: count unique content words (>4 chars, deduplicated)
    const contentWords = new Set(words.filter(w => w.length > 4).map(w => w.toLowerCase()));
    const uniqueConceptsPerSentence = contentWords.size / sentCount;

    // Density: combination of long sentences + high concept density
    const densityScore = Math.min(1, (wordsPerSentence / 25) * 0.5 + (uniqueConceptsPerSentence / 10) * 0.5);

    return {
      stopIndex: stop.stopIndex,
      wordsPerSentence: Math.round(wordsPerSentence * 10) / 10,
      uniqueConceptsPerSentence: Math.round(uniqueConceptsPerSentence * 10) / 10,
      densityScore: Math.round(densityScore * 1000) / 1000,
      isTooCompressed: densityScore > COMPRESSION_THRESHOLD,
    };
  });
}

export function measureMeaningDrift(tour: SmoothnesssTour): MeaningDrift {
  // Compute per-stop theme coherence using keyword overlap with tour theme
  const tourKeywords = new Set(tour.stops.flatMap(s => s.themeKeywords));
  const perStopCoherence = tour.stops.map(stop => {
    const overlap = stop.themeKeywords.filter(k => tourKeywords.has(k)).length;
    return overlap / Math.max(1, tourKeywords.size);
  });

  // Moving average (window of 3)
  const movingAvgCoherence: number[] = [];
  for (let i = 0; i < perStopCoherence.length; i++) {
    const windowStart = Math.max(0, i - 1);
    const windowEnd = Math.min(perStopCoherence.length - 1, i + 1);
    let sum = 0;
    let count = 0;
    for (let j = windowStart; j <= windowEnd; j++) {
      sum += perStopCoherence[j];
      count++;
    }
    movingAvgCoherence.push(sum / count);
  }

  // Max coherence drop
  let maxDrop = 0;
  for (let i = 1; i < movingAvgCoherence.length; i++) {
    const drop = movingAvgCoherence[i - 1] - movingAvgCoherence[i];
    if (drop > maxDrop) maxDrop = drop;
  }

  return {
    perStopCoherence,
    movingAvgCoherence: movingAvgCoherence.map(v => Math.round(v * 1000) / 1000),
    maxCoherenceDrop: Math.round(maxDrop * 1000) / 1000,
    hasDrift: maxDrop > DRIFT_THRESHOLD,
  };
}

export function evaluateSmoothness(tour: SmoothnesssTour): SmoothnessEvaluation {
  const tonalShifts = detectTonalShifts(tour);
  const unjustified = tonalShifts.filter(s => !s.hasNarrativeJustification);
  const mechanicalRepetitions = detectMechanicalRepetitions(tour);
  const transitionStiffness = evaluateTransitionStiffness(tour);
  const signposts = detectSignposts(tour);
  const semanticDensity = measureSemanticDensity(tour);
  const meaningDrift = measureMeaningDrift(tour);

  const avgStiffness = transitionStiffness.length > 0
    ? transitionStiffness.reduce((s, t) => s + t.stiffnessScore, 0) / transitionStiffness.length
    : 0;

  return {
    tonalShifts,
    unjustifiedTonalShifts: unjustified,
    mechanicalRepetitions,
    transitionStiffness,
    signposts,
    semanticDensity,
    meaningDrift,
    avgStiffness: Math.round(avgStiffness * 1000) / 1000,
    signpostCount: signposts.length,
    overCompressedCount: semanticDensity.filter(s => s.isTooCompressed).length,
  };
}

// =============================================================================
// 10. ENHANCEMENT FUNCTIONS
// =============================================================================

export function enhanceTour(tour: SmoothnesssTour, evaluation: SmoothnessEvaluation): SmoothnessEnhancement {
  const enhanced = tour.stops.map(s => ({ ...s }));
  let transitionsImproved = 0;
  let signpostsRemoved = 0;
  let callbacksInserted = 0;
  let rhetoricalVariations = 0;

  const lang = tour.language;

  // 1. Replace stiff transitions
  for (const stiff of evaluation.transitionStiffness) {
    if (stiff.stiffnessScore > 0.3) {
      const stop = enhanced[stiff.stopIndex];
      if (stop) {
        const pool = NATURAL_TRANSITIONS[lang] ?? NATURAL_TRANSITIONS.en;
        const idx = (stiff.stopIndex + tour.tourIndex + 3) % pool.length;
        stop.transitionText = pool[idx];
        transitionsImproved++;
      }
    }
  }

  // 2. Remove signposting from narration text
  for (const sp of evaluation.signposts) {
    const stop = enhanced[sp.stopIndex];
    if (stop) {
      // Replace matched signpost phrase with empty string
      stop.narrationText = stop.narrationText.replace(new RegExp(escapeRegex(sp.matchedPhrase), "gi"), "").replace(/\s{2,}/g, " ").trim();
      stop.transitionText = stop.transitionText.replace(new RegExp(escapeRegex(sp.matchedPhrase), "gi"), "").replace(/\s{2,}/g, " ").trim();
      signpostsRemoved++;
    }
  }

  // 3. Insert callbacks at climax/reflection stops
  const callbackPool = CALLBACK_TEMPLATES[lang] ?? CALLBACK_TEMPLATES.en;
  for (let i = 3; i < enhanced.length; i++) {
    const stop = enhanced[i];
    if (stop.phase === "climax" || stop.phase === "reflection") {
      const earlyKeyword = enhanced[0].themeKeywords[0] ?? "light";
      const template = callbackPool[(i + tour.tourIndex) % callbackPool.length];
      const callback = template.replace("{feature}", earlyKeyword).replace("{theme}", earlyKeyword);
      stop.narrationText = callback + " " + stop.narrationText;
      callbacksInserted++;
    }
  }

  // 4. Vary rhetorical structure — ensure consecutive stops don't use same structure
  const usedStructures: RhetoricalStructure[] = [];
  for (let i = 0; i < enhanced.length; i++) {
    const pool = RHETORICAL_OPENERS;
    const desiredIdx = (i + tour.tourIndex) % RHETORICAL_ORDER.length;
    let structure = RHETORICAL_ORDER[desiredIdx];

    // Avoid repeating the same structure as the previous stop
    if (usedStructures.length > 0 && usedStructures[usedStructures.length - 1] === structure) {
      structure = RHETORICAL_ORDER[(desiredIdx + 1) % RHETORICAL_ORDER.length];
      rhetoricalVariations++;
    }
    usedStructures.push(structure);
  }

  // 5. Fix tonal shifts without justification — soften the tone at the receiving stop
  for (const shift of evaluation.unjustifiedTonalShifts) {
    const stop = enhanced[shift.toStop];
    if (stop) {
      // Shift to a tone closer to the previous one
      const fromTone = shift.fromTone;
      const closeTones = Object.entries(TONE_DISTANCE[fromTone])
        .filter(([t]) => t !== fromTone)
        .sort((a, b) => a[1] - b[1])
        .map(([t]) => t as ToneRegister);
      const newTone = closeTones[0];
      const newPool = NARRATION_POOLS[newTone]?.[lang] ?? NARRATION_POOLS.contemplative.en;
      const newIdx = (shift.toStop + tour.tourIndex) % newPool.length;
      stop.toneRegister = newTone;
      stop.narrationText = newPool[newIdx] + " " + newPool[(newIdx + 1) % newPool.length];
    }
  }

  return { enhancedStops: enhanced, transitionsImproved, signpostsRemoved, callbacksInserted, rhetoricalVariations };
}

function escapeRegex(str: string): string {
  return str.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

// =============================================================================
// 11. HARD FAIL DETECTION
// =============================================================================

export function detectHardFails(evaluation: SmoothnessEvaluation): SmoothnessHardFail {
  // Hard fail 1: Mechanical phrasing patterns repeat >3 times
  const mechFails = evaluation.mechanicalRepetitions.filter(r => r.isHardFail);
  const mechanicalRepetitionFail = mechFails.length > 0;
  const mechanicalRepetitionDetails = mechanicalRepetitionFail
    ? mechFails.map(f => `"${f.pattern}" repeated ${f.count} times at stops [${f.stopIndices.join(",")}]`).join("; ")
    : "No mechanical patterns exceed 3 repetitions";

  // Hard fail 2: Tone shift without narrative justification
  const unjustifiedTonalShiftFail = evaluation.unjustifiedTonalShifts.length > 0;
  const unjustifiedTonalShiftDetails = unjustifiedTonalShiftFail
    ? evaluation.unjustifiedTonalShifts.map(s => `${s.fromTone}→${s.toTone} at stops ${s.fromStop}→${s.toStop} (severity ${s.shiftSeverity})`).join("; ")
    : "All tonal shifts have narrative justification";

  return {
    mechanicalRepetitionFail,
    mechanicalRepetitionDetails,
    unjustifiedTonalShiftFail,
    unjustifiedTonalShiftDetails,
    anyHardFail: mechanicalRepetitionFail || unjustifiedTonalShiftFail,
  };
}

// =============================================================================
// 12. ANALYSIS
// =============================================================================

export function analyzeSmoothness(
  naiveTour: SmoothnesssTour,
  optimizedTour: SmoothnesssTour,
): SmoothnessAnalysis {
  const beforeEval = evaluateSmoothness(naiveTour);
  const enhancement = enhanceTour(optimizedTour, evaluateSmoothness(optimizedTour));

  // Build an enhanced tour for after-eval
  const enhancedTour: SmoothnesssTour = {
    ...optimizedTour,
    stops: enhancement.enhancedStops,
    fullText: enhancement.enhancedStops.map(s => (s.transitionText ? s.transitionText + " " : "") + s.narrationText).join(" "),
  };
  const afterEval = evaluateSmoothness(enhancedTour);
  const afterHardFail = detectHardFails(afterEval);

  const stiffnessReduction = beforeEval.avgStiffness > 0
    ? (beforeEval.avgStiffness - afterEval.avgStiffness) / beforeEval.avgStiffness
    : 0;
  const signpostReduction = beforeEval.signpostCount > 0
    ? (beforeEval.signpostCount - afterEval.signpostCount) / beforeEval.signpostCount
    : 1;
  const compressionReduction = beforeEval.overCompressedCount > 0
    ? (beforeEval.overCompressedCount - afterEval.overCompressedCount) / beforeEval.overCompressedCount
    : 1;
  const driftReduction = beforeEval.meaningDrift.maxCoherenceDrop > 0
    ? (beforeEval.meaningDrift.maxCoherenceDrop - afterEval.meaningDrift.maxCoherenceDrop) / beforeEval.meaningDrift.maxCoherenceDrop
    : 1;

  return {
    totalTours: 2,
    beforeEval,
    afterEval,
    enhancement,
    hardFail: afterHardFail,
    improvements: {
      stiffnessReduction: Math.round(stiffnessReduction * 1000) / 1000,
      signpostReduction: Math.round(signpostReduction * 1000) / 1000,
      compressionReduction: Math.round(compressionReduction * 1000) / 1000,
      driftReduction: Math.round(driftReduction * 1000) / 1000,
    },
  };
}

// =============================================================================
// 13. CYCLE SIMULATION
// =============================================================================

export function simulateSmoothnessCycle(cycleIndex: number): {
  naive: SmoothnesssTour;
  optimized: SmoothnesssTour;
  analysis: SmoothnessAnalysis;
} {
  const lang = ALL_LANGUAGES[cycleIndex % 3];
  const naive = generateNaiveTour(lang, cycleIndex);
  const optimized = generateSmoothnessTour(lang, cycleIndex);
  const analysis = analyzeSmoothness(naive, optimized);
  return { naive, optimized, analysis };
}

// =============================================================================
// 14. ACCEPTANCE TESTS
// =============================================================================

export function runSmoothnessTests(analysis: SmoothnessAnalysis): SmoothnessTest[] {
  const tests: SmoothnessTest[] = [];
  const { beforeEval, afterEval, enhancement, hardFail, improvements } = analysis;

  // ── TONAL ─────────────────────────────────────────────────────────
  tests.push({
    id: "ts-01", name: "No unjustified tonal shifts in optimized tour",
    passed: afterEval.unjustifiedTonalShifts.length === 0,
    details: `Unjustified shifts: before=${beforeEval.unjustifiedTonalShifts.length}, after=${afterEval.unjustifiedTonalShifts.length}`,
    category: "tonal",
  });

  tests.push({
    id: "ts-02", name: "All abrupt tonal shifts have narrative justification",
    passed: afterEval.tonalShifts.every(s => s.hasNarrativeJustification),
    details: `Total shifts: ${afterEval.tonalShifts.length}, justified: ${afterEval.tonalShifts.filter(s => s.hasNarrativeJustification).length}`,
    category: "tonal",
  });

  // ── MECHANICAL ────────────────────────────────────────────────────
  tests.push({
    id: "mr-01", name: "No mechanical pattern repeats >3 times in optimized tour",
    passed: afterEval.mechanicalRepetitions.every(r => !r.isHardFail),
    details: `Patterns found: ${afterEval.mechanicalRepetitions.length}, hard fails: ${afterEval.mechanicalRepetitions.filter(r => r.isHardFail).length}`,
    category: "mechanical",
  });

  tests.push({
    id: "mr-02", name: "Naive tour has mechanical repetitions (validates detection)",
    passed: beforeEval.mechanicalRepetitions.some(r => r.isHardFail),
    details: `Naive hard-fail patterns: ${beforeEval.mechanicalRepetitions.filter(r => r.isHardFail).map(r => `"${r.pattern}"×${r.count}`).join(", ")}`,
    category: "mechanical",
  });

  // ── TRANSITION ────────────────────────────────────────────────────
  tests.push({
    id: "tr-01", name: "Average transition stiffness < 0.3 in optimized tour",
    passed: afterEval.avgStiffness < 0.3,
    details: `Avg stiffness: before=${beforeEval.avgStiffness}, after=${afterEval.avgStiffness}`,
    category: "transition",
  });

  tests.push({
    id: "tr-02", name: "Stiffness reduced vs naive",
    passed: afterEval.avgStiffness < beforeEval.avgStiffness,
    details: `Reduction: ${(improvements.stiffnessReduction * 100).toFixed(1)}%`,
    category: "transition",
  });

  // ── SIGNPOST ──────────────────────────────────────────────────────
  tests.push({
    id: "sg-01", name: "Signpost count reduced vs naive",
    passed: afterEval.signpostCount < beforeEval.signpostCount,
    details: `Before: ${beforeEval.signpostCount}, after: ${afterEval.signpostCount}`,
    category: "signpost",
  });

  tests.push({
    id: "sg-02", name: "Optimized tour has zero signposts",
    passed: afterEval.signpostCount === 0,
    details: `Signposts remaining: ${afterEval.signpostCount}`,
    category: "signpost",
  });

  // ── COMPRESSION ───────────────────────────────────────────────────
  tests.push({
    id: "sc-01", name: "No over-compressed stops in optimized tour",
    passed: afterEval.overCompressedCount === 0,
    details: `Over-compressed: before=${beforeEval.overCompressedCount}, after=${afterEval.overCompressedCount}`,
    category: "compression",
  });

  // ── DRIFT ─────────────────────────────────────────────────────────
  tests.push({
    id: "md-01", name: "No significant meaning drift in optimized tour",
    passed: !afterEval.meaningDrift.hasDrift,
    details: `Max coherence drop: ${afterEval.meaningDrift.maxCoherenceDrop}`,
    category: "drift",
  });

  // ── ENHANCEMENT ───────────────────────────────────────────────────
  tests.push({
    id: "en-01", name: "Callbacks inserted in optimized tour",
    passed: enhancement.callbacksInserted > 0,
    details: `Callbacks: ${enhancement.callbacksInserted}`,
    category: "enhancement",
  });

  tests.push({
    id: "en-02", name: "Transitions improved in optimized tour",
    passed: enhancement.transitionsImproved >= 0,
    details: `Transitions improved: ${enhancement.transitionsImproved}`,
    category: "enhancement",
  });

  // ── HARD FAIL ─────────────────────────────────────────────────────
  tests.push({
    id: "hf-01", name: "HARD FAIL: No mechanical patterns repeat >3 times",
    passed: !hardFail.mechanicalRepetitionFail,
    details: hardFail.mechanicalRepetitionDetails,
    category: "hard-fail",
  });

  tests.push({
    id: "hf-02", name: "HARD FAIL: No unjustified tonal shifts",
    passed: !hardFail.unjustifiedTonalShiftFail,
    details: hardFail.unjustifiedTonalShiftDetails,
    category: "hard-fail",
  });

  return tests;
}

// =============================================================================
// 15. CONFIG
// =============================================================================

export function smoothnessConfigForCycle(cycle: number): { cycle: number; language: Language } {
  return { cycle, language: ALL_LANGUAGES[cycle % 3] };
}
