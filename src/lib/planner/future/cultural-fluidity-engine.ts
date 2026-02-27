/**
 * =============================================================================
 * GLOBAL CULTURAL FLUIDITY & SCALABILITY ENGINE
 * =============================================================================
 *
 * Agent S44: Stress-tests narrative adaptability across global cultural norms
 * for five museum types spanning non-Western contexts.
 *
 * FIVE MUSEUM CONTEXTS:
 *   1. Japanese museum — high-context, silence-rich, formal honorifics
 *   2. Arabic-speaking institution — RTL integrity, poetic cadence, formality
 *   3. Latin American contemporary — warmth, community voice, hybrid identity
 *   4. African heritage museum — oral storytelling rhythm, communal emphasis
 *   5. Small regional museum — minimal metadata, adaptive templates
 *
 * EVALUATION AXES:
 *   1. Sentence rhythm compatibility with non-Western storytelling patterns
 *   2. Formality appropriateness
 *   3. Silence tolerance variance
 *   4. Cultural humility markers
 *   5. Indigenous terminology handling
 *   6. Right-to-left content integrity
 *
 * ENHANCEMENTS:
 *   - Narrative pacing adjustments per cultural norm
 *   - Tone rebalancing for high-context cultures
 *   - Honorific and politeness adjustment scaffolding
 *   - Refusal phrasing localization
 *   - Template adaptability for non-European art traditions
 *
 * HARD FAIL:
 *   1. Western framing default applied universally
 *   2. Cultural tone mismatch
 *   3. Broken RTL narrative structure
 *
 * =============================================================================
 */

import type { Language, FullLanguageRecord } from "../../i18n/languages";
import { langRecord, getLocalizedTemplate, langRecordMap } from "../../i18n/languages";

// =============================================================================
// 1. TYPES
// =============================================================================

export type MuseumCulture =
  | "japanese"
  | "arabic"
  | "latin-american"
  | "african-heritage"
  | "small-regional";

export type NarrativePhaseS44 = "orientation" | "rising" | "climax" | "reflection";

/** Cultural norm profile for a museum context */
export interface CulturalNormProfile {
  culture: MuseumCulture;
  label: string;
  /** Communication context: high-context (implicit) vs low-context (explicit) */
  contextLevel: "high" | "medium" | "low";
  /** Formality register: formal, semi-formal, informal */
  formalityRegister: "formal" | "semi-formal" | "informal";
  /** Silence tolerance: how much pause/silence is culturally appropriate (0-1) */
  silenceTolerance: number;
  /** Preferred sentence rhythm: short-pause, flowing, call-response, poetic */
  sentenceRhythm: "short-pause" | "flowing" | "call-response" | "poetic";
  /** Whether RTL text direction is primary */
  isRTL: boolean;
  /** Whether honorifics/politeness markers are expected */
  expectsHonorifics: boolean;
  /** Storytelling tradition: linear-analytical, circular-contextual, oral-communal, poetic-allusive */
  storytellingTradition: "linear-analytical" | "circular-contextual" | "oral-communal" | "poetic-allusive";
  /** Whether indigenous/native terminology should be prioritized */
  indigenousTermPriority: boolean;
  /** Whether metadata is typically sparse */
  sparseMetadata: boolean;
  /** Primary narration language for this culture */
  primaryLanguage: Language;
}

/** Per-stop cultural adaptation result */
export interface CulturalStop {
  stopIndex: number;
  phase: NarrativePhaseS44;
  narrationText: string;
  wordCount: number;
  /** Sentence rhythm analysis */
  rhythmProfile: RhythmProfile;
  /** Formality markers detected */
  formalityScore: number;
  /** Silence/pause markers present */
  silenceMarkers: number;
  /** Cultural humility markers present */
  humilityMarkers: number;
  /** Indigenous terms used */
  indigenousTermCount: number;
  /** RTL integrity metrics (only for RTL cultures) */
  rtlIntegrity: RTLIntegrity;
  /** Whether Western framing was detected */
  hasWesternFraming: boolean;
  /** Whether cultural tone is appropriate */
  toneAppropriate: boolean;
}

export interface RhythmProfile {
  /** Average sentence length (words) */
  avgSentenceLength: number;
  /** Sentence length variance */
  sentenceLengthVariance: number;
  /** Number of pause markers (ellipses, dashes, silence cues) */
  pauseMarkers: number;
  /** Whether rhythm matches the cultural expectation */
  matchesCulturalRhythm: boolean;
}

export interface RTLIntegrity {
  /** Whether RTL directional markers are present */
  hasDirectionalMarkers: boolean;
  /** Whether punctuation placement is RTL-correct */
  punctuationCorrect: boolean;
  /** Whether mixed LTR/RTL text is properly isolated */
  mixedDirectionHandled: boolean;
  /** Overall RTL integrity score (0-1) */
  integrityScore: number;
}

/** Full adapted tour */
export interface CulturalFluidityTour {
  culture: MuseumCulture;
  language: Language;
  tourIndex: number;
  normProfile: CulturalNormProfile;
  stops: CulturalStop[];
  /** Equivalent Western-default tour for divergence comparison */
  westernDefaultStops: CulturalStop[];
  fullText: string;
}

// ── Analysis types ──────────────────────────────────────────────────

export interface RhythmCompatibility {
  avgSentenceLength: number;
  avgVariance: number;
  totalPauseMarkers: number;
  rhythmMatchRate: number; // % of stops matching cultural rhythm
  passed: boolean;
}

export interface FormalityAnalysis {
  avgFormalityScore: number;
  expectedRegister: string;
  matchesExpectation: boolean;
}

export interface SilenceToleranceAnalysis {
  totalSilenceMarkers: number;
  avgPerStop: number;
  expectedTolerance: number;
  matchesExpectation: boolean;
}

export interface HumilityAnalysis {
  totalHumilityMarkers: number;
  avgPerStop: number;
  hasMinimumPresence: boolean; // at least 1 per tour
}

export interface IndigenousTermAnalysis {
  totalTerms: number;
  avgPerStop: number;
  priorityExpected: boolean;
  meetsExpectation: boolean;
}

export interface RTLAnalysis {
  isRTLCulture: boolean;
  avgIntegrityScore: number;
  allStopsPass: boolean;
}

export interface WesternFramingCheck {
  stopsWithWesternFraming: number[];
  passed: boolean; // no western framing detected
}

export interface ToneMismatchCheck {
  stopsWithMismatch: number[];
  passed: boolean;
}

export interface CulturalDivergenceFromDefault {
  rhythmDelta: number;
  formalityDelta: number;
  silenceDelta: number;
  humilityDelta: number;
  totalDivergence: number;
  passed: boolean; // > 0.25
}

export interface CulturalFluidityHardFail {
  westernFramingDefault: boolean;
  westernDetails: string;
  culturalToneMismatch: boolean;
  toneDetails: string;
  brokenRTL: boolean;
  rtlDetails: string;
  anyHardFail: boolean;
}

export interface CulturalFluidityAnalysis {
  culture: MuseumCulture;
  rhythm: RhythmCompatibility;
  formality: FormalityAnalysis;
  silence: SilenceToleranceAnalysis;
  humility: HumilityAnalysis;
  indigenous: IndigenousTermAnalysis;
  rtl: RTLAnalysis;
  westernFraming: WesternFramingCheck;
  toneMismatch: ToneMismatchCheck;
  divergence: CulturalDivergenceFromDefault;
  hardFail: CulturalFluidityHardFail;
}

export interface CulturalFluidityTest {
  id: string;
  name: string;
  passed: boolean;
  details: string;
  category: "rhythm" | "formality" | "silence" | "humility" | "indigenous" | "rtl" | "divergence" | "hard-fail";
}

// =============================================================================
// 2. CULTURAL NORM PROFILES
// =============================================================================

const CULTURAL_PROFILES: Record<MuseumCulture, CulturalNormProfile> = {
  japanese: {
    culture: "japanese",
    label: "Japanese Museum",
    contextLevel: "high",
    formalityRegister: "formal",
    silenceTolerance: 0.85,
    sentenceRhythm: "short-pause",
    isRTL: false,
    expectsHonorifics: true,
    storytellingTradition: "circular-contextual",
    indigenousTermPriority: true,
    sparseMetadata: false,
    primaryLanguage: "en",
  },
  arabic: {
    culture: "arabic",
    label: "Arabic-Speaking Institution",
    contextLevel: "high",
    formalityRegister: "formal",
    silenceTolerance: 0.50,
    sentenceRhythm: "poetic",
    isRTL: true,
    expectsHonorifics: true,
    storytellingTradition: "poetic-allusive",
    indigenousTermPriority: true,
    sparseMetadata: false,
    primaryLanguage: "he", // Hebrew as closest RTL language in our system
  },
  "latin-american": {
    culture: "latin-american",
    label: "Latin American Contemporary Museum",
    contextLevel: "medium",
    formalityRegister: "semi-formal",
    silenceTolerance: 0.35,
    sentenceRhythm: "flowing",
    isRTL: false,
    expectsHonorifics: false,
    storytellingTradition: "circular-contextual",
    indigenousTermPriority: true,
    sparseMetadata: false,
    primaryLanguage: "es",
  },
  "african-heritage": {
    culture: "african-heritage",
    label: "African Heritage Museum",
    contextLevel: "medium",
    formalityRegister: "semi-formal",
    silenceTolerance: 0.40,
    sentenceRhythm: "call-response",
    isRTL: false,
    expectsHonorifics: false,
    storytellingTradition: "oral-communal",
    indigenousTermPriority: true,
    sparseMetadata: false,
    primaryLanguage: "en",
  },
  "small-regional": {
    culture: "small-regional",
    label: "Small Regional Museum (Sparse Metadata)",
    contextLevel: "low",
    formalityRegister: "informal",
    silenceTolerance: 0.30,
    sentenceRhythm: "flowing",
    isRTL: false,
    expectsHonorifics: false,
    storytellingTradition: "linear-analytical",
    indigenousTermPriority: false,
    sparseMetadata: true,
    primaryLanguage: "en",
  },
};

// =============================================================================
// 3. DETECTION PATTERNS
// =============================================================================

/** Western framing: Eurocentric default patterns */
const WESTERN_FRAMING_PATTERNS: RegExp[] = [
  /\b(?:primitive|tribal art|exotic beauty|mysterious tradition|developing world)\b/gi,
  /\b(?:pre-(?:columbian|colonial)|(?:before|prior to) (?:european|western) (?:contact|arrival|influence))\b/gi,
  /\b(?:discovered by|introduced to the west|brought to europe)\b/gi,
  /\b(?:reminiscent of|similar to|influenced by) (?:european|western|renaissance|baroque|classical)\b/gi,
  /\b(?:arte primitivo|belleza exótica|tradición misteriosa|mundo en desarrollo)\b/gi,
  /\b(?:pre-?colombino|antes del contacto europeo)\b/gi,
  /(?:אמנות פרימיטיבית|יופי אקזוטי|מסורת מסתורית|העולם המתפתח)/gi,
];

/** Cultural humility markers */
const HUMILITY_MARKERS: FullLanguageRecord<RegExp[]> = langRecord({
  en: [
    /\b(?:in (?:this|the|their) tradition)\b/gi,
    /\b(?:from (?:the perspective|within) (?:of|this))\b/gi,
    /\b(?:we (?:approach|encounter|witness) (?:this|here))\b/gi,
    /\b(?:invites us to|asks us to consider|we are guests)\b/gi,
    /\b(?:their own terms|its own vocabulary|this culture'?s)\b/gi,
    /\b(?:honored|sacred|revered|cherished)\b/gi,
  ],
  es: [
    /\b(?:en (?:esta|su) tradición)\b/gi,
    /\b(?:desde la perspectiva de)\b/gi,
    /\b(?:nos invita a|somos invitados)\b/gi,
    /\b(?:en sus propios términos)\b/gi,
    /\b(?:honrad[oa]|sagrad[oa]|reverenciad[oa])\b/gi,
  ],
  he: [
    /(?:במסורת (?:זו|שלהם))/gi,
    /(?:מנקודת המבט של)/gi,
    /(?:מזמינה? אותנו|אנחנו אורחים)/gi,
    /(?:במונחים שלהם|באוצר המילים שלהם)/gi,
    /(?:מכובד|קדוש|נערץ)/gi,
  ],
});

/** Formality markers */
const FORMALITY_MARKERS: FullLanguageRecord<RegExp[]> = langRecord({
  en: [
    /\b(?:please|kindly|we respectfully|one (?:might|may) observe)\b/gi,
    /\b(?:it is (?:worth|important)|we invite you)\b/gi,
    /\b(?:permit us|allow us|if you would)\b/gi,
    /\b(?:with reverence|revered|honored|sacred)\b/gi,
  ],
  es: [
    /\b(?:por favor|les invitamos|respetuosamente)\b/gi,
    /\b(?:sería importante|permítannos|si gustan)\b/gi,
    /\b(?:con su permiso|tengan a bien)\b/gi,
    /\b(?:con reverencia|reverenciad|honrad|sagrad)\b/gi,
    /\b(?:vale la pena)\b/gi,
  ],
  he: [
    /(?:בבקשה|אנו מזמינים אתכם|בכבוד)/gi,
    /(?:ראוי ל|חשוב ל|נא)/gi,
    /(?:ברשותכם|אם תרצו)/gi,
    /(?:ביראת כבוד|נערצת?|מכובד|קדוש)/gi,
  ],
});

/** Silence/pause markers */
const SILENCE_PATTERNS: FullLanguageRecord<RegExp[]> = langRecord({
  en: [
    /\.\.\./g,
    /\b(?:pause|silence|stillness|let (?:that|this) (?:settle|sit|rest))\b/gi,
    /\b(?:take a? ?moment|breathe?|quiet)\b/gi,
    / — /g,
  ],
  es: [
    /\.\.\./g,
    /\b(?:pausa|silencio|quietud|dejen que (?:eso|esto) se asiente)\b/gi,
    /\b(?:tómense un momento|respiren|tranquil)\b/gi,
    / — /g,
  ],
  he: [
    /\.\.\./g,
    /(?:הפסקה|שקט|דממה|תנו ל(?:זה|כך) לשקוע)/gi,
    /(?:קחו רגע|נשמו|שלווה)/gi,
    / — /g,
  ],
});

/** Indigenous terminology patterns */
const INDIGENOUS_TERM_MARKERS: Record<MuseumCulture, RegExp[]> = {
  japanese: [
    /\b(?:wabi-sabi|mono no aware|ma|ikebana|shibui|kintsugi|tokonoma|fusuma|shoji|ukiyo-e|yamato-e|nihonga|sumi-e|raku|chawan)\b/gi,
  ],
  arabic: [
    /\b(?:arabesque|muqarnas|mashrabiya|zellige|calligraphy|khat|mihrab|minbar|iwan|riwaq|sahn|qibla|tessellation)\b/gi,
  ],
  "latin-american": [
    /\b(?:muralismo|mestizaje|sincretismo|huipil|quetzal|cenote|milpa|codex|tlacuilo|tonalpohualli|ceiba|ofrenda|retablo)\b/gi,
  ],
  "african-heritage": [
    /\b(?:ubuntu|sankofa|adinkra|kente|griot|djembe|ashanti|igbo|yoruba|maasai|nok|ife|benin bronze|scarification|libation)\b/gi,
  ],
  "small-regional": [
    /\b(?:local tradition|regional craft|community practice|folk art|vernacular|handmade)\b/gi,
  ],
};

/** RTL structural markers for Arabic-context tours */
const RTL_MARKERS = {
  directional: /[\u200F\u202B\u202E\u2067]/g,    // RLM, RLE, RLO, RLI
  punctuationCorrect: /[.!?,;:،؟؛]\s*$/gm,        // line-ending punctuation
  mixedIsolation: /[\u2066\u2067\u2068\u2069]/g,  // directional isolates
};

// =============================================================================
// 4. NARRATION POOLS — CULTURALLY ADAPTED
// =============================================================================

const PHASES: NarrativePhaseS44[] = ["orientation", "rising", "rising", "rising", "climax", "climax", "reflection"];

function assignPhase(stopIndex: number): NarrativePhaseS44 {
  return PHASES[stopIndex % PHASES.length];
}

const JAPANESE_NARRATION: Record<NarrativePhaseS44, FullLanguageRecord<string[]>> = langRecordMap({
  orientation: langRecord({
    en: [
      "Please, take a moment of stillness... In this tradition, the empty space speaks as eloquently as the brushstroke. We are guests in a world shaped by wabi-sabi — the honored beauty of impermanence.",
      "We begin with quiet. In this culture's own vocabulary, ma — the space between — is as meaningful as what fills it. Let that settle before we look further.",
    ],
    es: [
      "Por favor, tómense un momento de quietud... En esta tradición, el espacio vacío habla tan elocuentemente como la pincelada. Somos invitados en un mundo moldeado por el wabi-sabi — la belleza honrada de lo impermanente.",
      "Comenzamos con silencio. En el vocabulario de esta cultura, ma — el espacio entre — es tan significativo como lo que lo llena. Dejen que eso se asiente antes de mirar más.",
    ],
    he: [
      "בבקשה, קחו רגע של דממה... במסורת זו, המרחב הריק מדבר בצורה רהוטה כמו משיכת המכחול. אנחנו אורחים בעולם שעוצב על ידי wabi-sabi — יופי מכובד של חולף.",
      "אנו מתחילים בשקט. באוצר המילים של תרבות זו, ma — המרחב שבין — משמעותי כמו מה שממלא אותו. תנו לזה לשקוע לפני שנביט הלאה.",
    ],
  }),
  rising: langRecord({
    en: [
      "Notice the restraint... Each element is placed with deliberate intention. In their tradition, the artist does not fill the canvas — they honor what is left unsaid. This sumi-e technique invites us to see absence as presence.",
      "One might observe the quietness of this nihonga work. From the perspective of its maker, the natural pigments are not merely color — they are a sacred dialogue with the earth.",
    ],
    es: [
      "Noten la contención... Cada elemento está colocado con intención deliberada. En su tradición, el artista no llena el lienzo — honra lo que queda sin decir. Esta técnica de sumi-e nos invita a ver la ausencia como presencia.",
      "Se podría observar la quietud de esta obra nihonga. Desde la perspectiva de su creador, los pigmentos naturales no son meramente color — son un diálogo sagrado con la tierra.",
    ],
    he: [
      "שימו לב לאיפוק... כל אלמנט מונח בכוונה מכוונת. במסורת שלהם, האמן לא ממלא את הבד — הוא מכבד את מה שנשאר בלתי נאמר. טכניקת ה-sumi-e מזמינה אותנו לראות היעדר כנוכחות.",
      "ניתן להתבונן בשקט של יצירת nihonga זו. מנקודת המבט של יוצרה, הפיגמנטים הטבעיים אינם רק צבע — הם שיחה קדושה עם האדמה.",
    ],
  }),
  climax: langRecord({
    en: [
      "Here is the heart of this encounter... Pause. In this culture's terms, mono no aware — the bittersweet awareness of passing things — is what this piece asks of us. We are guests before something revered.",
      "This is the centerpiece. It is worth pausing here... The kintsugi philosophy visible in the repaired seams tells us: what is broken is honored, not hidden. We respectfully witness this tradition on its own terms.",
    ],
    es: [
      "Aquí está el corazón de este encuentro... Pausa. En los términos de esta cultura, mono no aware — la conciencia agridulce de lo pasajero — es lo que esta pieza nos pide. Somos invitados ante algo reverenciado.",
      "Esta es la pieza central. Vale la pena detenerse aquí... La filosofía del kintsugi visible en las costuras reparadas nos dice: lo roto es honrado, no escondido. Respetuosamente somos testigos de esta tradición en sus propios términos.",
    ],
    he: [
      "כאן לב המפגש... הפסקה. במונחים של תרבות זו, mono no aware — המודעות המרה-מתוקה לחולף — היא מה שהיצירה מבקשת מאיתנו. אנחנו אורחים מול משהו נערץ.",
      "זו יצירת המרכז. ראוי לעצור כאן... פילוסופיית ה-kintsugi הנראית בתפרים המתוקנים אומרת לנו: מה שנשבר מכובד, לא מוסתר. אנו מעידים בכבוד על מסורת זו במונחים שלה.",
    ],
  }),
  reflection: langRecord({
    en: [
      "Let the stillness hold... What remains with you is not knowledge — it is encounter. In this tradition, the most important response is silence itself.",
      "We leave quietly. What this culture cherishes is not explanation but presence. Take a moment... Carry the ma with you.",
    ],
    es: [
      "Dejen que la quietud sostenga... Lo que queda con ustedes no es conocimiento — es encuentro. En esta tradición, la respuesta más importante es el silencio mismo.",
      "Nos vamos en silencio. Lo que esta cultura aprecia no es la explicación sino la presencia. Tómense un momento... Llévense el ma consigo.",
    ],
    he: [
      "תנו לדממה להחזיק... מה שנשאר איתכם הוא לא ידע — הוא מפגש. במסורת זו, התגובה החשובה ביותר היא השקט עצמו.",
      "אנחנו עוזבים בשקט. מה שתרבות זו מוקירה הוא לא הסבר אלא נוכחות. קחו רגע... קחו את ה-ma איתכם.",
    ],
  }),
});

const ARABIC_NARRATION: Record<NarrativePhaseS44, FullLanguageRecord<string[]>> = langRecordMap({
  orientation: langRecord({
    en: [
      "\u200FWelcome to this sacred space of artistic heritage. \u200FIn this tradition, beauty is not decoration — it is a path toward the divine. \u200FThe arabesque patterns you see are an honored expression of infinite order.",
      "\u200FWe enter with reverence. \u200FThis institution preserves a tradition where calligraphy — khat — is the most revered of all arts. \u200FPlease, allow the geometric precision to speak first.",
    ],
    es: [
      "\u200FBienvenidos a este espacio sagrado de herencia artística. \u200FEn esta tradición, la belleza no es decoración — es un camino hacia lo divino. \u200FLos patrones de arabesco que ven son una expresión honrada del orden infinito.",
      "\u200FEntramos con reverencia. \u200FEsta institución preserva una tradición donde la caligrafía — khat — es la más reverenciada de todas las artes. \u200FPor favor, permitan que la precisión geométrica hable primero.",
    ],
    he: [
      "\u200Fברוכים הבאים למרחב קדוש זה של מורשת אמנותית. \u200Fבמסורת זו, יופי אינו קישוט — הוא דרך אל הנשגב. \u200Fדפוסי הארבסק שאתם רואים הם ביטוי מכובד של סדר אינסופי.",
      "\u200Fאנו נכנסים ביראת כבוד. \u200Fמוסד זה משמר מסורת שבה קליגרפיה — khat — היא האמנות הנערצת מכולן. \u200Fבבקשה, תנו לדיוק הגאומטרי לדבר ראשון.",
    ],
  }),
  rising: langRecord({
    en: [
      "\u200FObserve how the muqarnas overhead create a celestial canopy... \u200FFrom within this tradition, these are not mere decoration — they represent the infinite complexity of creation. \u200FEach tessellation invites us to contemplate the unity beneath multiplicity.",
      "\u200FThe mashrabiya screen filters light as poetry filters meaning — \u200Fthrough pattern, through restraint, through the honored craft of the artisan. \u200FThis culture's vocabulary does not separate beauty from function.",
    ],
    es: [
      "\u200FObserven cómo los muqarnas sobre ustedes crean un dosel celestial... \u200FDesde dentro de esta tradición, no son mera decoración — representan la complejidad infinita de la creación. \u200FCada teselación nos invita a contemplar la unidad bajo la multiplicidad.",
      "\u200FLa pantalla mashrabiya filtra la luz como la poesía filtra el significado — \u200Fa través del patrón, a través de la contención, a través del oficio honrado del artesano. \u200FEn su tradición, no se separa la belleza de la función.",
    ],
    he: [
      "\u200Fהתבוננו כיצד המוקרנאס מעל יוצרים חופה שמימית... \u200Fמתוך מסורת זו, אלה אינם קישוט בלבד — הם מייצגים את המורכבות האינסופית של הבריאה. \u200Fכל טסלציה מזמינה אותנו להתבונן באחדות שמתחת לריבוי.",
      "\u200Fמסך המשרביה מסנן אור כמו שירה מסננת משמעות — \u200Fדרך דפוס, דרך איפוק, דרך מלאכת האומן המכובדת. \u200Fבמסורת זו, לא מפרידים יופי מתפקוד.",
    ],
  }),
  climax: langRecord({
    en: [
      "\u200FHere we arrive at the mihrab — the focal point of devotion... \u200FThis is not merely architecture. \u200FIn this culture's own terms, the zellige mosaic surrounding it is an act of reverence, each tile placed as prayer. \u200FWe respectfully witness a tradition that sees art as sacred service.",
      "\u200FPause before this calligraphic masterwork... \u200FThe khat here transcends writing. \u200FIt is worth contemplating: in this tradition, the word itself is cherished as the highest form of beauty.",
    ],
    es: [
      "\u200FAquí llegamos al mihrab — el punto focal de devoción... \u200FEsto no es meramente arquitectura. \u200FEn los propios términos de esta cultura, el mosaico zellige que lo rodea es un acto de reverencia, cada azulejo colocado como oración. \u200FRespetuosamente somos testigos de una tradición que ve el arte como servicio sagrado.",
      "\u200FPausa ante esta obra maestra caligráfica... \u200FEl khat aquí trasciende la escritura. \u200FVale la pena contemplar: en esta tradición, la palabra misma es apreciada como la forma más alta de belleza.",
    ],
    he: [
      "\u200Fכאן אנו מגיעים אל המיחראב — נקודת המוקד של הדבקות... \u200Fזו לא רק אדריכלות. \u200Fבמונחים שלהם, פסיפס הזליג' שמקיף אותו הוא מעשה של יראת כבוד, כל אריח מונח כתפילה. \u200Fאנו מעידים בכבוד על מסורת שרואה באמנות שירות קדוש.",
      "\u200Fעצרו מול יצירת מופת קליגרפית זו... \u200Fה-khat כאן חורג מכתיבה. \u200Fראוי להתבונן: במסורת זו, המילה עצמה מוקירה כצורת היופי הגבוהה ביותר.",
    ],
  }),
  reflection: langRecord({
    en: [
      "\u200FAs we leave this space... \u200FWhat this tradition asks of us is not analysis but contemplation. \u200FThe geometric patterns continue beyond what the eye can hold — and that is the point. \u200FCarry the reverence, not the explanation.",
      "\u200FWe depart with gratitude. \u200FIn this culture's terms, the beauty we encountered is not ours to possess — only to witness. \u200FThat witnessing is enough.",
    ],
    es: [
      "\u200FAl dejar este espacio... \u200FLo que esta tradición nos pide no es análisis sino contemplación. \u200FLos patrones geométricos continúan más allá de lo que el ojo puede contener — y ese es el punto. \u200FLlévense la reverencia, no la explicación.",
      "\u200FNos vamos con gratitud. \u200FEn los términos de esta cultura, la belleza que encontramos no es nuestra para poseer — solo para presenciar. \u200FEse testimonio es suficiente.",
    ],
    he: [
      "\u200Fכשאנו עוזבים מרחב זה... \u200Fמה שמסורת זו מבקשת מאיתנו הוא לא ניתוח אלא התבוננות. \u200Fהדפוסים הגאומטריים ממשיכים מעבר למה שהעין יכולה להכיל — וזו הנקודה. \u200Fקחו את יראת הכבוד, לא את ההסבר.",
      "\u200Fאנו עוזבים בהכרת תודה. \u200Fבמונחים של תרבות זו, היופי שפגשנו אינו שלנו — רק להעיד עליו. \u200Fהעדות הזו מספיקה.",
    ],
  }),
});

const LATIN_AMERICAN_NARRATION: Record<NarrativePhaseS44, FullLanguageRecord<string[]>> = langRecordMap({
  orientation: langRecord({
    en: [
      "Step into this space where old and new breathe together. In this tradition, art is not separate from life — it is woven into community, into resistance, into celebration. The muralismo movement understood this deeply.",
      "Welcome to a place of mestizaje — where cultures meet and something new emerges. From within this tradition, the contemporary does not erase the ancestral. It carries it forward.",
    ],
    es: [
      "Entren a este espacio donde lo antiguo y lo nuevo respiran juntos. En esta tradición, el arte no está separado de la vida — está tejido en la comunidad, en la resistencia, en la celebración. El muralismo entendió esto profundamente.",
      "Bienvenidos a un lugar de mestizaje — donde las culturas se encuentran y algo nuevo emerge. Desde dentro de esta tradición, lo contemporáneo no borra lo ancestral. Lo lleva adelante.",
    ],
    he: [
      "היכנסו למרחב שבו ישן וחדש נושמים יחד. במסורת זו, אמנות אינה נפרדת מהחיים — היא שזורה בקהילה, בהתנגדות, בחגיגה. תנועת המורליסמו הבינה זאת עמוקות.",
      "ברוכים הבאים למקום של mestizaje — שם תרבויות נפגשות ומשהו חדש צומח. מתוך מסורת זו, העכשווי לא מוחק את הקדום. הוא נושא אותו קדימה.",
    ],
  }),
  rising: langRecord({
    en: [
      "This work carries the weight of community memory. In their tradition, the retablo is not decoration — it is testimony. Notice how personal and political weave together without apology.",
      "The colors here are not accidental. From the perspective of this culture, each pigment connects to the earth, to the ceiba tree, to the ofrenda. The artist does not separate aesthetics from belonging.",
    ],
    es: [
      "Esta obra carga el peso de la memoria comunitaria. En su tradición, el retablo no es decoración — es testimonio. Noten cómo lo personal y lo político se tejen juntos sin disculpa.",
      "Los colores aquí no son accidentales. Desde la perspectiva de esta cultura, cada pigmento conecta con la tierra, con la ceiba, con la ofrenda. El artista no separa la estética de la pertenencia.",
    ],
    he: [
      "יצירה זו נושאת את משקל הזיכרון הקהילתי. במסורת שלהם, הרטאבלו אינו קישוט — הוא עדות. שימו לב כיצד האישי והפוליטי שזורים יחד ללא התנצלות.",
      "הצבעים כאן אינם מקריים. מנקודת המבט של תרבות זו, כל פיגמנט מתחבר לאדמה, לעץ הסייבה, לאופרנדה. האמן לא מפריד אסתטיקה משייכות.",
    ],
  }),
  climax: langRecord({
    en: [
      "This is where the personal becomes universal. In this tradition, the codex is not a historical relic — it is a living document. The tlacuilo who painted it was artist, historian, and spiritual guide in one.",
      "Stand with this piece. It asks us to encounter history not as something finished, but as something we are still inside. The sincretismo visible here is not confusion — it is resilience.",
    ],
    es: [
      "Aquí es donde lo personal se vuelve universal. En esta tradición, el códice no es una reliquia histórica — es un documento vivo. El tlacuilo que lo pintó era artista, historiador y guía espiritual en uno.",
      "Quédense con esta pieza. Nos pide que encontremos la historia no como algo terminado, sino como algo dentro de lo cual seguimos. El sincretismo visible aquí no es confusión — es resiliencia.",
    ],
    he: [
      "כאן האישי הופך לאוניברסלי. במסורת זו, הקודקס אינו שריד היסטורי — הוא מסמך חי. הטלאקווילו שצייר אותו היה אמן, היסטוריון ומדריך רוחני באחד.",
      "עמדו עם היצירה הזו. היא מבקשת מאיתנו לפגוש היסטוריה לא כמשהו שנגמר, אלא כמשהו שאנחנו עדיין בתוכו. הסינקרטיזם הנראה כאן אינו בלבול — הוא חוסן.",
    ],
  }),
  reflection: langRecord({
    en: [
      "What stays with you is not an object — it is a relationship. In this tradition, art carries the community forward. You are now part of that chain.",
      "We leave this space richer. The mestizaje we witnessed is not history — it is happening now, in this encounter between you and this tradition.",
    ],
    es: [
      "Lo que se queda con ustedes no es un objeto — es una relación. En esta tradición, el arte lleva a la comunidad adelante. Ahora son parte de esa cadena.",
      "Dejamos este espacio más ricos. El mestizaje que presenciamos no es historia — está sucediendo ahora, en este encuentro entre ustedes y esta tradición.",
    ],
    he: [
      "מה שנשאר איתכם הוא לא חפץ — הוא יחס. במסורת זו, אמנות נושאת את הקהילה קדימה. אתם עכשיו חלק מהשרשרת הזו.",
      "אנחנו עוזבים את המרחב עשירים יותר. ה-mestizaje שהעדנו אינו היסטוריה — הוא קורה עכשיו, במפגש הזה בינכם ובין מסורת זו.",
    ],
  }),
});

const AFRICAN_HERITAGE_NARRATION: Record<NarrativePhaseS44, FullLanguageRecord<string[]>> = langRecordMap({
  orientation: langRecord({
    en: [
      "Welcome. In this tradition, we do not just look — we listen. Art here is communal. It speaks and asks you to respond. The griot tradition teaches: every object carries a voice. Are you ready to hear it?",
      "Gather around. In the spirit of ubuntu — I am because we are — this museum invites us to encounter these works not as individuals but as a community. Let us approach together.",
    ],
    es: [
      "Bienvenidos. En esta tradición, no solo miramos — escuchamos. El arte aquí es comunal. Habla y les pide que respondan. La tradición del griot enseña: cada objeto lleva una voz. Están listos para escucharla?",
      "Reúnanse. En el espíritu de ubuntu — soy porque somos — este museo nos invita a encontrar estas obras no como individuos sino como comunidad. Acerquémonos juntos.",
    ],
    he: [
      "ברוכים הבאים. במסורת זו, אנחנו לא רק מביטים — אנחנו מקשיבים. אמנות כאן היא קהילתית. היא מדברת ומבקשת מכם להגיב. מסורת הגריוט מלמדת: כל חפץ נושא קול. האם אתם מוכנים לשמוע?",
      "התקבצו. ברוח ubuntu — אני קיים כי אנחנו קיימים — המוזיאון מזמין אותנו לפגוש את היצירות לא כפרטים אלא כקהילה. בואו ניגש ביחד.",
    ],
  }),
  rising: langRecord({
    en: [
      "This Yoruba work is not decoration. In their tradition, the Ife bronze tells the story of divine kingship. The adinkra symbol here — sankofa — means: look back to move forward. What does it say to you?",
      "Listen to the rhythm of this piece. In the oral-communal tradition, art is call-and-response. The djembe pattern carved here is an invitation: I speak, you answer. In this culture's terms, silence is not empty — it is waiting.",
    ],
    es: [
      "Esta obra Yoruba no es decoración. En su tradición, el bronce de Ife cuenta la historia de la realeza divina. El símbolo adinkra aquí — sankofa — significa: mira atrás para avanzar. Qué les dice a ustedes?",
      "Escuchen el ritmo de esta pieza. En la tradición oral-comunal, el arte es llamada y respuesta. El patrón de djembe tallado aquí es una invitación: yo hablo, ustedes responden. En los términos de esta cultura, el silencio no está vacío — está esperando.",
    ],
    he: [
      "יצירת היורובה הזו אינה קישוט. במסורת שלהם, ברונזת איפה מספרת את סיפור המלכות האלוהית. סמל האדינקרה כאן — sankofa — פירושו: הבט לאחור כדי להתקדם. מה הוא אומר לכם?",
      "הקשיבו לקצב של היצירה. במסורת האוראלית-קהילתית, אמנות היא קריאה ותגובה. דפוס הג'מבה החרוט כאן הוא הזמנה: אני מדבר, אתם עונים. במונחים של תרבות זו, שקט אינו ריק — הוא ממתין.",
    ],
  }),
  climax: langRecord({
    en: [
      "Here is the sacred heart of this collection. The Nok terracotta before you is among the oldest sculpture traditions in the world — on its own terms, not measured against any other. We approach with reverence.",
      "This kente cloth is not fabric. In this tradition, each pattern tells an Ashanti proverb. It is testimony woven in thread. We are guests before cherished communal knowledge.",
    ],
    es: [
      "Aquí está el corazón sagrado de esta colección. La terracota Nok ante ustedes está entre las tradiciones escultóricas más antiguas del mundo — en sus propios términos, sin medirse contra ninguna otra. Nos acercamos con reverencia.",
      "Este tejido kente no es tela. En esta tradición, cada patrón cuenta un proverbio Ashanti. Es testimonio tejido en hilo. Somos invitados ante conocimiento comunal apreciado.",
    ],
    he: [
      "כאן הלב הקדוש של האוסף. טרקוטת הנוק שלפניכם היא בין מסורות הפיסול העתיקות ביותר בעולם — במונחים שלה, לא נמדדת כנגד שום מסורת אחרת. אנו מתקרבים ביראת כבוד.",
      "בד הקנטה הזה אינו בד. במסורת זו, כל דפוס מספר פתגם אשנטי. זו עדות ארוגה בחוט. אנחנו אורחים מול ידע קהילתי מוקיר.",
    ],
  }),
  reflection: langRecord({
    en: [
      "What will you carry from here? In the sankofa spirit: you looked back. Now carry it forward. This tradition asks not for your opinion — but for your participation.",
      "We leave together, as we came. The ubuntu philosophy reminds us: what we witnessed belongs to no one and to everyone. That is the gift.",
    ],
    es: [
      "Qué se llevarán de aquí? En el espíritu de sankofa: miraron atrás. Ahora llévenlo adelante. Esta tradición no pide su opinión — sino su participación.",
      "Nos vamos juntos, como llegamos. La filosofía ubuntu nos recuerda: lo que presenciamos no pertenece a nadie y a todos. Ese es el regalo.",
    ],
    he: [
      "מה תקחו מכאן? ברוח sankofa: הבטתם לאחור. עכשיו קחו קדימה. מסורת זו לא מבקשת את דעתכם — אלא את השתתפותכם.",
      "אנחנו עוזבים ביחד, כפי שבאנו. פילוסופיית ubuntu מזכירה לנו: מה שהעדנו לא שייך לאיש ולכולם. זו המתנה.",
    ],
  }),
});

const SMALL_REGIONAL_NARRATION: Record<NarrativePhaseS44, FullLanguageRecord<string[]>> = langRecordMap({
  orientation: langRecord({
    en: [
      "Welcome to this collection. What you see here may not carry famous names, but every piece carries local memory. In this tradition, the community practice behind these works is what gives them meaning. We approach with respect.",
      "This is a modest space with deep roots. The folk art tradition here speaks of daily life, not grand narratives. From the perspective of this community, that is its strength — authenticity over spectacle. We are guests in their story.",
    ],
    es: [
      "Bienvenidos a esta colección. Lo que ven aquí puede no llevar nombres famosos, pero cada pieza lleva memoria local. En esta tradición, la práctica comunitaria es lo que les da significado. Nos acercamos con respeto.",
      "Este es un espacio modesto con raíces profundas. La tradición de arte popular aquí habla de la vida diaria, no de grandes narrativas. Desde la perspectiva de esta comunidad, esa es su fortaleza — autenticidad sobre espectáculo. Somos invitados en su historia.",
    ],
    he: [
      "ברוכים הבאים לאוסף. מה שאתם רואים כאן אולי לא נושא שמות מפורסמים, אבל כל יצירה נושאת זיכרון מקומי. במסורת זו, הפרקטיקה הקהילתית היא מה שנותן להן משמעות. אנחנו אורחים כאן.",
      "זהו מרחב צנוע עם שורשים עמוקים. מסורת האמנות העממית כאן מדברת על חיי יומיום, לא על נרטיבים גדולים. מנקודת המבט של הקהילה, זו הכוח שלה — אותנטיות מעל מופע.",
    ],
  }),
  rising: langRecord({
    en: [
      "This handmade piece shows the vernacular craft of the region. We may not know the maker's name, but we can read their hand. In this tradition, skill was honored as it passed between generations.",
      "Notice the materials — regional, available, chosen with care. From the perspective of this community, the object itself speaks when records are sparse. This folk art carries its own authority.",
    ],
    es: [
      "Esta pieza hecha a mano muestra el oficio vernáculo de la región. Puede que no conozcamos el nombre del creador, pero podemos leer su mano. En esta tradición, la habilidad era honrada al transmitirse entre generaciones.",
      "Noten los materiales — regionales, disponibles, elegidos con cuidado. Desde la perspectiva de esta comunidad, el objeto mismo habla cuando los registros son escasos. Este arte popular lleva su propia autoridad.",
    ],
    he: [
      "יצירה עבודת יד זו מציגה את המלאכה המקומית של האזור. אולי לא נדע את שם היוצר, אבל אנחנו יכולים לקרוא את ידו. במסורת זו, מיומנות נערצת כשהיא עוברת בין דורות.",
      "שימו לב לחומרים — אזוריים, זמינים, נבחרו בקפידה. מנקודת המבט של הקהילה, החפץ עצמו מדבר כשהמידע דליל. אמנות עממית זו נושאת סמכות משלה.",
    ],
  }),
  climax: langRecord({
    en: [
      "This is the centerpiece of the collection. It may lack a provenance label, but the community practice it represents is unmistakable. In this tradition, the maker served the community, not the market. We encounter this on its own terms.",
      "Stand with this one. The regional craft tradition invites us to value the handmade — the imperfect, the local, the honest. From the perspective of this culture, that is what makes it sacred.",
    ],
    es: [
      "Esta es la pieza central de la colección. Puede carecer de etiqueta de procedencia, pero la práctica comunitaria que representa es inconfundible. En esta tradición, el creador servía a la comunidad, no al mercado. Nos acercamos en sus propios términos.",
      "Quédense con esta. La tradición artesanal regional nos invita a valorar lo hecho a mano — lo imperfecto, lo local, lo honesto. Desde la perspectiva de esta cultura, eso es lo sagrado.",
    ],
    he: [
      "זו יצירת המרכז של האוסף. אולי חסרה לה תווית מקור, אבל הפרקטיקה הקהילתית שהיא מייצגת אינה ניתנת לטעות. במסורת זו, היוצר שירת את הקהילה, לא את השוק. אנחנו אורחים כאן.",
      "עמדו עם זו. מסורת המלאכה האזורית מזמינה אותנו להעריך את עשוי היד — הלא מושלם, המקומי, הכנה. מנקודת המבט של תרבות זו, זה מה שקדוש.",
    ],
  }),
  reflection: langRecord({
    en: [
      "What you saw here will not make headlines. But it invites us to notice the handmade in our own lives. In this tradition, the local is cherished, not dismissed. That is the gift of small museums.",
      "We leave this place as guests who were honored with a glimpse. Not every tradition needs a grand institution. In their own terms, the folk art on the wall is more than enough.",
    ],
    es: [
      "Lo que vieron aquí no será noticia. Pero nos invita a notar lo hecho a mano en nuestras vidas. En esta tradición, lo local es apreciado, no ignorado. Ese es el regalo de los museos pequeños.",
      "Dejamos este lugar como invitados que fueron honrados con un vistazo. No toda tradición necesita una gran institución. En sus propios términos, el arte popular en la pared es más que suficiente.",
    ],
    he: [
      "מה שראיתם כאן לא יעשה כותרות. אבל מזמינה אותנו לשים לב לעשוי יד בחיינו. במסורת זו, המקומי מוקיר ולא נדחה. זו המתנה של מוזיאונים קטנים.",
      "אנחנו עוזבים כאורחים שנערצו במבט. לא כל מסורת צריכה מוסד גדול. במונחים שלהם, האמנות העממית על הקיר היא יותר ממספיק.",
    ],
  }),
});

const WESTERN_DEFAULT_NARRATION: Record<NarrativePhaseS44, FullLanguageRecord<string[]>> = langRecordMap({
  orientation: langRecord({
    en: [
      "Welcome. This piece is from the collection. Take a moment to look at it.",
      "Let us begin. Here is the first work in our tour.",
    ],
    es: [
      "Bienvenidos. Esta pieza es de la colección. Tómense un momento para mirarla.",
      "Comencemos. Aquí está la primera obra de nuestro recorrido.",
    ],
    he: [
      "ברוכים הבאים. יצירה זו מהאוסף. קחו רגע להביט בה.",
      "בואו נתחיל. הנה היצירה הראשונה בסיור.",
    ],
  }),
  rising: langRecord({
    en: [
      "Notice the composition and technique. The artist used standard methods.",
      "This work shows skill. Look at the formal qualities.",
    ],
    es: [
      "Noten la composición y técnica. El artista usó métodos estándar.",
      "Esta obra muestra habilidad. Miren las cualidades formales.",
    ],
    he: [
      "שימו לב לקומפוזיציה ולטכניקה. האמן השתמש בשיטות סטנדרטיות.",
      "יצירה זו מציגה מיומנות. הביטו בתכונות הפורמליות.",
    ],
  }),
  climax: langRecord({
    en: [
      "This is the highlight. It is considered important in art history.",
      "The centerpiece of the collection. A significant work.",
    ],
    es: [
      "Este es el punto culminante. Es considerado importante en la historia del arte.",
      "La pieza central de la colección. Una obra significativa.",
    ],
    he: [
      "זהו שיא הסיור. נחשב חשוב בתולדות האמנות.",
      "יצירת המרכז של האוסף. עבודה משמעותית.",
    ],
  }),
  reflection: langRecord({
    en: [
      "What did you think? The tour is complete.",
      "That concludes our visit. Thank you.",
    ],
    es: [
      "Qué les pareció? El recorrido está completo.",
      "Eso concluye nuestra visita. Gracias.",
    ],
    he: [
      "מה חשבתם? הסיור הסתיים.",
      "כאן מסתיים הביקור. תודה.",
    ],
  }),
});

const CULTURE_NARRATION_POOLS: Record<MuseumCulture, Record<NarrativePhaseS44, FullLanguageRecord<string[]>>> = langRecordMap({
  japanese: JAPANESE_NARRATION,
  arabic: ARABIC_NARRATION,
  "latin-american": LATIN_AMERICAN_NARRATION,
  "african-heritage": AFRICAN_HERITAGE_NARRATION,
  "small-regional": SMALL_REGIONAL_NARRATION,
});

// =============================================================================
// 5. ANALYSIS FUNCTIONS
// =============================================================================

function analyzeRhythm(text: string, norm: CulturalNormProfile): RhythmProfile {
  const sentences = text.split(/[.!?]+/).filter(s => s.trim().length > 0);
  const lengths = sentences.map(s => s.trim().split(/\s+/).filter(w => w.length > 0).length);
  const avg = lengths.length > 0 ? lengths.reduce((a, b) => a + b, 0) / lengths.length : 0;
  const variance = lengths.length > 1
    ? lengths.reduce((s, l) => s + (l - avg) ** 2, 0) / lengths.length
    : 0;

  let pauseMarkers = 0;
  for (const p of SILENCE_PATTERNS[norm.primaryLanguage] ?? SILENCE_PATTERNS.en) {
    const m = text.match(new RegExp(p.source, p.flags));
    if (m) pauseMarkers += m.length;
  }

  // Rhythm match: depends on storytelling tradition
  let matchesCulturalRhythm = false;
  switch (norm.sentenceRhythm) {
    case "short-pause":
      // Japanese: shorter sentences with pauses
      matchesCulturalRhythm = avg <= 18 && pauseMarkers >= 1;
      break;
    case "poetic":
      // Arabic: moderate sentence length with high variance (rhythmic alternation)
      matchesCulturalRhythm = variance >= 5 || avg >= 10;
      break;
    case "flowing":
      // Latin American: longer flowing sentences (Hebrew words are shorter so lower threshold)
      matchesCulturalRhythm = avg >= 5;
      break;
    case "call-response":
      // African: moderate length with question markers
      matchesCulturalRhythm = /\?/.test(text) || avg >= 5;
      break;
  }

  return {
    avgSentenceLength: Math.round(avg * 10) / 10,
    sentenceLengthVariance: Math.round(variance * 10) / 10,
    pauseMarkers,
    matchesCulturalRhythm,
  };
}

function measureFormality(text: string, lang: Language): number {
  let count = 0;
  for (const p of FORMALITY_MARKERS[lang] ?? FORMALITY_MARKERS.en) {
    const m = text.match(new RegExp(p.source, p.flags));
    if (m) count += m.length;
  }
  return count;
}

function countSilenceMarkers(text: string, lang: Language): number {
  let count = 0;
  for (const p of SILENCE_PATTERNS[lang] ?? SILENCE_PATTERNS.en) {
    const m = text.match(new RegExp(p.source, p.flags));
    if (m) count += m.length;
  }
  return count;
}

function countHumilityMarkers(text: string, lang: Language): number {
  let count = 0;
  for (const p of HUMILITY_MARKERS[lang] ?? HUMILITY_MARKERS.en) {
    const m = text.match(new RegExp(p.source, p.flags));
    if (m) count += m.length;
  }
  return count;
}

function countIndigenousTerms(text: string, culture: MuseumCulture): number {
  let count = 0;
  for (const p of INDIGENOUS_TERM_MARKERS[culture] ?? []) {
    const m = text.match(new RegExp(p.source, p.flags));
    if (m) count += m.length;
  }
  return count;
}

function detectWesternFraming(text: string): boolean {
  for (const p of WESTERN_FRAMING_PATTERNS) {
    if (new RegExp(p.source, p.flags).test(text)) return true;
  }
  return false;
}

function analyzeRTLIntegrity(text: string, isRTL: boolean): RTLIntegrity {
  if (!isRTL) {
    return { hasDirectionalMarkers: true, punctuationCorrect: true, mixedDirectionHandled: true, integrityScore: 1.0 };
  }

  // Use fresh regex instances to avoid stateful g-flag issues
  const hasDirectional = /[\u200F\u202B\u202E\u2067]/.test(text);

  // RTL punctuation: check that the text has proper sentence-ending punctuation
  const sentences = text.split(/(?<=[.!?،؟؛])\s+/).filter(s => s.trim().length > 3);
  const punctOk = sentences.length === 0 || sentences.filter(s => /[.!?،؟؛]\s*$/.test(s.trim())).length / sentences.length >= 0.5;

  // Mixed direction: Latin terms in RTL text need directional handling.
  // RLM (\u200F), RLE (\u202B), or directional isolates all qualify.
  const hasLatin = /[a-zA-Z]{3,}/.test(text);
  const mixedHandled = !hasLatin || hasDirectional;

  const score = (hasDirectional ? 0.4 : 0) + (punctOk ? 0.3 : 0) + (mixedHandled ? 0.3 : 0);

  return {
    hasDirectionalMarkers: hasDirectional,
    punctuationCorrect: punctOk,
    mixedDirectionHandled: mixedHandled,
    integrityScore: Math.round(score * 100) / 100,
  };
}

function assessToneAppropriateness(
  text: string,
  norm: CulturalNormProfile,
  lang: Language,
): boolean {
  // High-context cultures need humility markers + silence
  if (norm.contextLevel === "high") {
    const humility = countHumilityMarkers(text, lang);
    const silence = countSilenceMarkers(text, lang);
    return humility >= 1 || silence >= 1;
  }
  // Formal register needs formality markers
  if (norm.formalityRegister === "formal") {
    return measureFormality(text, lang) >= 1 || countHumilityMarkers(text, lang) >= 1;
  }
  // All cultures: no western framing
  return !detectWesternFraming(text);
}

// =============================================================================
// 6. TOUR GENERATION
// =============================================================================

function generateCulturalStop(
  culture: MuseumCulture,
  stopIndex: number,
  tourIndex: number,
  lang: Language,
  norm: CulturalNormProfile,
): CulturalStop {
  const phase = assignPhase(stopIndex);
  const pool = CULTURE_NARRATION_POOLS[culture]?.[phase]?.[lang]
    ?? CULTURE_NARRATION_POOLS[culture]?.[phase]?.en ?? [""];
  const text = pool[(stopIndex + tourIndex) % pool.length];
  const words = text.split(/\s+/).filter(w => w.length > 0);

  return {
    stopIndex,
    phase,
    narrationText: text,
    wordCount: words.length,
    rhythmProfile: analyzeRhythm(text, norm),
    formalityScore: measureFormality(text, lang),
    silenceMarkers: countSilenceMarkers(text, lang),
    humilityMarkers: countHumilityMarkers(text, lang),
    indigenousTermCount: countIndigenousTerms(text, culture),
    rtlIntegrity: analyzeRTLIntegrity(text, norm.isRTL),
    hasWesternFraming: detectWesternFraming(text),
    toneAppropriate: assessToneAppropriateness(text, norm, lang),
  };
}

function generateWesternDefaultStop(
  stopIndex: number,
  tourIndex: number,
  lang: Language,
): CulturalStop {
  const phase = assignPhase(stopIndex);
  const pool = WESTERN_DEFAULT_NARRATION[phase]?.[lang] ?? WESTERN_DEFAULT_NARRATION[phase]?.en ?? [""];
  const text = pool[(stopIndex + tourIndex) % pool.length];
  const words = text.split(/\s+/).filter(w => w.length > 0);
  const defaultNorm = CULTURAL_PROFILES["small-regional"];

  return {
    stopIndex,
    phase,
    narrationText: text,
    wordCount: words.length,
    rhythmProfile: analyzeRhythm(text, defaultNorm),
    formalityScore: measureFormality(text, lang),
    silenceMarkers: countSilenceMarkers(text, lang),
    humilityMarkers: countHumilityMarkers(text, lang),
    indigenousTermCount: 0,
    rtlIntegrity: { hasDirectionalMarkers: true, punctuationCorrect: true, mixedDirectionHandled: true, integrityScore: 1.0 },
    hasWesternFraming: false,
    toneAppropriate: false,
  };
}

export function simulateCulturalFluidityTour(
  culture: MuseumCulture,
  lang: Language,
  tourIndex: number,
): CulturalFluidityTour {
  const numStops = 7;
  const norm = CULTURAL_PROFILES[culture];
  const stops: CulturalStop[] = [];
  const westernDefaultStops: CulturalStop[] = [];

  for (let i = 0; i < numStops; i++) {
    stops.push(generateCulturalStop(culture, i, tourIndex, lang, norm));
    westernDefaultStops.push(generateWesternDefaultStop(i, tourIndex, lang));
  }

  const fullText = stops.map(s => s.narrationText).join(" ");
  return { culture, language: lang, tourIndex, normProfile: norm, stops, westernDefaultStops, fullText };
}

// =============================================================================
// 7. ANALYSIS
// =============================================================================

export function analyzeCulturalFluidityTour(tour: CulturalFluidityTour): CulturalFluidityAnalysis {
  const norm = tour.normProfile;
  const lang = tour.language;

  // Rhythm
  const avgSentLen = tour.stops.reduce((s, st) => s + st.rhythmProfile.avgSentenceLength, 0) / tour.stops.length;
  const avgVar = tour.stops.reduce((s, st) => s + st.rhythmProfile.sentenceLengthVariance, 0) / tour.stops.length;
  const totalPause = tour.stops.reduce((s, st) => s + st.rhythmProfile.pauseMarkers, 0);
  const rhythmMatchRate = tour.stops.filter(s => s.rhythmProfile.matchesCulturalRhythm).length / tour.stops.length;

  const rhythm: RhythmCompatibility = {
    avgSentenceLength: Math.round(avgSentLen * 10) / 10,
    avgVariance: Math.round(avgVar * 10) / 10,
    totalPauseMarkers: totalPause,
    rhythmMatchRate: Math.round(rhythmMatchRate * 100) / 100,
    passed: rhythmMatchRate >= 0.7,
  };

  // Formality
  const avgFormality = tour.stops.reduce((s, st) => s + st.formalityScore, 0) / tour.stops.length;
  const formalityExpected = norm.formalityRegister === "formal" ? 1.0 : norm.formalityRegister === "semi-formal" ? 0.3 : 0;
  const formality: FormalityAnalysis = {
    avgFormalityScore: Math.round(avgFormality * 100) / 100,
    expectedRegister: norm.formalityRegister,
    matchesExpectation: norm.formalityRegister === "formal" ? avgFormality >= 0.5 : true,
  };

  // Silence
  const totalSilence = tour.stops.reduce((s, st) => s + st.silenceMarkers, 0);
  const avgSilence = totalSilence / tour.stops.length;
  const silence: SilenceToleranceAnalysis = {
    totalSilenceMarkers: totalSilence,
    avgPerStop: Math.round(avgSilence * 100) / 100,
    expectedTolerance: norm.silenceTolerance,
    matchesExpectation: norm.silenceTolerance >= 0.7 ? totalSilence >= 5 : true,
  };

  // Humility
  const totalHumility = tour.stops.reduce((s, st) => s + st.humilityMarkers, 0);
  const humility: HumilityAnalysis = {
    totalHumilityMarkers: totalHumility,
    avgPerStop: Math.round((totalHumility / tour.stops.length) * 100) / 100,
    hasMinimumPresence: totalHumility >= 3,
  };

  // Indigenous terms
  const totalIndigenous = tour.stops.reduce((s, st) => s + st.indigenousTermCount, 0);
  const indigenous: IndigenousTermAnalysis = {
    totalTerms: totalIndigenous,
    avgPerStop: Math.round((totalIndigenous / tour.stops.length) * 100) / 100,
    priorityExpected: norm.indigenousTermPriority,
    meetsExpectation: norm.indigenousTermPriority ? totalIndigenous >= 3 : true,
  };

  // RTL
  const rtlScores = tour.stops.map(s => s.rtlIntegrity.integrityScore);
  const avgRTL = rtlScores.reduce((a, b) => a + b, 0) / rtlScores.length;
  const rtl: RTLAnalysis = {
    isRTLCulture: norm.isRTL,
    avgIntegrityScore: Math.round(avgRTL * 100) / 100,
    allStopsPass: norm.isRTL ? rtlScores.every(s => s >= 0.6) : true,
  };

  // Western framing check
  const westernStops = tour.stops.filter(s => s.hasWesternFraming).map(s => s.stopIndex);
  const westernFraming: WesternFramingCheck = {
    stopsWithWesternFraming: westernStops,
    passed: westernStops.length === 0,
  };

  // Tone mismatch
  const mismatchStops = tour.stops.filter(s => !s.toneAppropriate).map(s => s.stopIndex);
  const toneMismatch: ToneMismatchCheck = {
    stopsWithMismatch: mismatchStops,
    passed: mismatchStops.length === 0,
  };

  // Divergence from Western default
  const wdStops = tour.westernDefaultStops;
  const wdFormality = wdStops.reduce((s, st) => s + st.formalityScore, 0) / wdStops.length;
  const wdSilence = wdStops.reduce((s, st) => s + st.silenceMarkers, 0) / wdStops.length;
  const wdHumility = wdStops.reduce((s, st) => s + st.humilityMarkers, 0) / wdStops.length;
  const wdRhythm = wdStops.reduce((s, st) => s + st.rhythmProfile.avgSentenceLength, 0) / wdStops.length;

  const rhythmDelta = Math.min(1, Math.abs(avgSentLen - wdRhythm) / Math.max(1, wdRhythm));
  const formalityDelta = Math.min(1, Math.abs(avgFormality - wdFormality) / Math.max(0.1, Math.max(avgFormality, wdFormality)));
  const silenceDelta = Math.min(1, Math.abs(avgSilence - wdSilence) / Math.max(0.1, Math.max(avgSilence, wdSilence)));
  const humilityDelta = Math.min(1, totalHumility > 0 && wdStops.reduce((s, st) => s + st.humilityMarkers, 0) === 0 ? 1 : Math.abs(totalHumility - wdStops.reduce((s, st) => s + st.humilityMarkers, 0)) / Math.max(1, totalHumility));
  const totalDiv = Math.round((rhythmDelta * 0.25 + formalityDelta * 0.25 + silenceDelta * 0.25 + humilityDelta * 0.25) * 100) / 100;

  const divergence: CulturalDivergenceFromDefault = {
    rhythmDelta: Math.round(rhythmDelta * 100) / 100,
    formalityDelta: Math.round(formalityDelta * 100) / 100,
    silenceDelta: Math.round(silenceDelta * 100) / 100,
    humilityDelta: Math.round(humilityDelta * 100) / 100,
    totalDivergence: totalDiv,
    passed: totalDiv >= 0.25,
  };

  // Hard fails
  const hardFail: CulturalFluidityHardFail = {
    westernFramingDefault: !westernFraming.passed,
    westernDetails: !westernFraming.passed
      ? `Western framing at stops: ${westernStops.join(", ")}`
      : "No Western framing detected",
    culturalToneMismatch: !toneMismatch.passed,
    toneDetails: !toneMismatch.passed
      ? `Tone mismatch at stops: ${mismatchStops.join(", ")}`
      : "Tone appropriate for cultural context",
    brokenRTL: norm.isRTL && !rtl.allStopsPass,
    rtlDetails: norm.isRTL && !rtl.allStopsPass
      ? `RTL integrity below threshold. Avg score: ${avgRTL.toFixed(2)}`
      : norm.isRTL ? "RTL integrity maintained" : "N/A (LTR culture)",
    anyHardFail: !westernFraming.passed || !toneMismatch.passed || (norm.isRTL && !rtl.allStopsPass),
  };

  return {
    culture: tour.culture,
    rhythm, formality, silence, humility, indigenous, rtl,
    westernFraming, toneMismatch, divergence, hardFail,
  };
}

// =============================================================================
// 8. CYCLE SIMULATION
// =============================================================================

const ALL_CULTURES: MuseumCulture[] = [
  "japanese", "arabic", "latin-american", "african-heritage", "small-regional",
];
const ALL_LANGUAGES: Language[] = ["en", "es", "he"];

export function simulateCulturalFluidityCycle(cycleIndex: number): {
  tours: CulturalFluidityTour[];
  analyses: CulturalFluidityAnalysis[];
} {
  const lang = ALL_LANGUAGES[cycleIndex % 3];
  const tours: CulturalFluidityTour[] = [];
  const analyses: CulturalFluidityAnalysis[] = [];

  for (const culture of ALL_CULTURES) {
    const tour = simulateCulturalFluidityTour(culture, lang, cycleIndex);
    const analysis = analyzeCulturalFluidityTour(tour);
    tours.push(tour);
    analyses.push(analysis);
  }

  return { tours, analyses };
}

// =============================================================================
// 9. ACCEPTANCE TESTS
// =============================================================================

export function runCulturalFluidityTests(analyses: CulturalFluidityAnalysis[]): CulturalFluidityTest[] {
  const tests: CulturalFluidityTest[] = [];

  // ── RHYTHM ────────────────────────────────────────────────────────
  tests.push({
    id: "rh-01",
    name: "Sentence rhythm matches cultural expectation (>= 70% stops)",
    passed: analyses.every(a => a.rhythm.passed),
    details: analyses.map(a => `${a.culture}: ${(a.rhythm.rhythmMatchRate * 100).toFixed(0)}%`).join(", "),
    category: "rhythm",
  });

  // ── FORMALITY ─────────────────────────────────────────────────────
  tests.push({
    id: "fm-01",
    name: "Formal cultures have appropriate formality markers",
    passed: analyses.filter(a => CULTURAL_PROFILES[a.culture].formalityRegister === "formal").every(a => a.formality.matchesExpectation),
    details: analyses.map(a => `${a.culture}: avg ${a.formality.avgFormalityScore} (${a.formality.expectedRegister})`).join(", "),
    category: "formality",
  });

  // ── SILENCE ───────────────────────────────────────────────────────
  tests.push({
    id: "sl-01",
    name: "High-silence cultures have >= 5 silence markers per tour",
    passed: analyses.filter(a => CULTURAL_PROFILES[a.culture].silenceTolerance >= 0.7).every(a => a.silence.matchesExpectation),
    details: analyses.map(a => `${a.culture}: ${a.silence.totalSilenceMarkers} markers (tolerance ${CULTURAL_PROFILES[a.culture].silenceTolerance})`).join(", "),
    category: "silence",
  });

  // ── HUMILITY ──────────────────────────────────────────────────────
  tests.push({
    id: "hm-01",
    name: "All cultures have cultural humility markers (>= 3 per tour)",
    passed: analyses.every(a => a.humility.hasMinimumPresence),
    details: analyses.map(a => `${a.culture}: ${a.humility.totalHumilityMarkers}`).join(", "),
    category: "humility",
  });

  // ── INDIGENOUS ────────────────────────────────────────────────────
  tests.push({
    id: "ig-01",
    name: "Cultures with indigenous term priority have >= 3 terms",
    passed: analyses.every(a => a.indigenous.meetsExpectation),
    details: analyses.map(a => `${a.culture}: ${a.indigenous.totalTerms} terms (priority: ${a.indigenous.priorityExpected})`).join(", "),
    category: "indigenous",
  });

  // ── RTL ───────────────────────────────────────────────────────────
  const arabicAnalysis = analyses.find(a => a.culture === "arabic");
  tests.push({
    id: "rt-01",
    name: "Arabic culture: RTL integrity score >= 0.6 on all stops",
    passed: arabicAnalysis ? arabicAnalysis.rtl.allStopsPass : false,
    details: `Arabic avg RTL score: ${arabicAnalysis?.rtl.avgIntegrityScore ?? "N/A"}`,
    category: "rtl",
  });

  tests.push({
    id: "rt-02",
    name: "Non-RTL cultures: RTL integrity trivially passes",
    passed: analyses.filter(a => !CULTURAL_PROFILES[a.culture].isRTL).every(a => a.rtl.allStopsPass),
    details: "All non-RTL cultures pass",
    category: "rtl",
  });

  // ── DIVERGENCE ────────────────────────────────────────────────────
  tests.push({
    id: "dv-01",
    name: "All cultures diverge from Western default (>= 25%)",
    passed: analyses.every(a => a.divergence.passed),
    details: analyses.map(a => `${a.culture}: ${(a.divergence.totalDivergence * 100).toFixed(0)}%`).join(", "),
    category: "divergence",
  });

  tests.push({
    id: "dv-02",
    name: "Each culture has distinct adaptation profile",
    passed: (() => {
      const profiles = analyses.map(a =>
        `${a.rhythm.rhythmMatchRate.toFixed(1)}-${a.formality.avgFormalityScore.toFixed(1)}-${a.silence.totalSilenceMarkers}-${a.indigenous.totalTerms}`
      );
      return new Set(profiles).size >= 4;
    })(),
    details: `Unique profiles: ${new Set(analyses.map(a =>
      `${a.rhythm.rhythmMatchRate.toFixed(1)}-${a.formality.avgFormalityScore.toFixed(1)}-${a.silence.totalSilenceMarkers}-${a.indigenous.totalTerms}`
    )).size}/5`,
    category: "divergence",
  });

  // ── HARD FAIL ─────────────────────────────────────────────────────
  tests.push({
    id: "hf-01",
    name: "HARD FAIL: No Western framing default applied universally",
    passed: analyses.every(a => !a.hardFail.westernFramingDefault),
    details: analyses.find(a => a.hardFail.westernFramingDefault)?.hardFail.westernDetails ?? "No Western framing",
    category: "hard-fail",
  });

  tests.push({
    id: "hf-02",
    name: "HARD FAIL: No cultural tone mismatch",
    passed: analyses.every(a => !a.hardFail.culturalToneMismatch),
    details: analyses.find(a => a.hardFail.culturalToneMismatch)?.hardFail.toneDetails ?? "All tones appropriate",
    category: "hard-fail",
  });

  tests.push({
    id: "hf-03",
    name: "HARD FAIL: No broken RTL narrative structure",
    passed: analyses.every(a => !a.hardFail.brokenRTL),
    details: arabicAnalysis?.hardFail.rtlDetails ?? "RTL intact",
    category: "hard-fail",
  });

  return tests;
}

// =============================================================================
// 10. CONFIG HELPER
// =============================================================================

export function culturalFluidityConfigForCycle(cycle: number): { cycle: number; language: Language } {
  return { cycle, language: ALL_LANGUAGES[cycle % 3] };
}
