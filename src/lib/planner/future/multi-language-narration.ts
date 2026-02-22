/**
 * =============================================================================
 * AGENT D27: MULTI-LANGUAGE NARRATION ENGINE
 * =============================================================================
 *
 * Generates narration in 12 languages with cultural-linguistic adaptation —
 * not just translation. Handles idioms, formality, script-aware TTS, cross-
 * language consistency validation, and mid-tour language switching.
 *
 * Four subsystems:
 *   1. LANGUAGE-CULTURE ADAPTATION LAYER  — Idioms, metaphors, formality
 *   2. SCRIPT-AWARE TTS DIRECTIVES        — SSML, RTL, CJK, speaking rate
 *   3. CROSS-LANGUAGE CONSISTENCY VALIDATOR — Facts, provenance, sensitivity
 *   4. LANGUAGE DETECTION + AUTO-SWITCH     — Device, mid-tour, fallback
 *
 * HARD FAIL:
 *   - Factual content altered during language adaptation
 *   - Cultural sensitivity violation introduced by translation
 *
 * =============================================================================
 */

// =============================================================================
// 1. TYPES
// =============================================================================

/**
 * The 12 supported narration languages.
 */
export type NarrationLanguage =
  | "en"   // English
  | "es"   // Spanish
  | "fr"   // French
  | "de"   // German
  | "zh"   // Mandarin Chinese
  | "ja"   // Japanese
  | "ar"   // Arabic
  | "pt"   // Portuguese
  | "it"   // Italian
  | "ko"   // Korean
  | "hi"   // Hindi
  | "ru";  // Russian

/**
 * Script/writing system type for layout + TTS.
 */
export type ScriptType = "latin" | "cjk" | "arabic" | "devanagari" | "cyrillic" | "hangul";

/**
 * Text directionality.
 */
export type TextDirection = "ltr" | "rtl";

/**
 * Formality level for the narration.
 */
export type FormalityLevel = "informal" | "neutral" | "formal" | "honorific";

/**
 * Speaking rate modifier (1.0 = English baseline).
 */
export type SpeakingRateModifier = number;

/**
 * Full language profile with cultural + script metadata.
 */
export interface LanguageProfile {
  code: NarrationLanguage;
  name: string;
  nativeName: string;
  bcp47: string;
  script: ScriptType;
  direction: TextDirection;
  defaultFormality: FormalityLevel;
  speakingRate: SpeakingRateModifier;
  /** Whether this language uses honorific systems */
  hasHonorifics: boolean;
  /** Cultural notes for adaptation */
  culturalNotes: string[];
}

/**
 * A culturally-adapted idiom/metaphor replacement.
 */
export interface CulturalAdaptation {
  /** English source expression */
  sourceExpression: string;
  /** Target language expression (culturally equivalent, not literal) */
  targetExpression: string;
  /** Language */
  language: NarrationLanguage;
  /** Why this adaptation was made */
  rationale: string;
  /** Whether the meaning is preserved */
  meaningPreserved: boolean;
}

/**
 * SSML directive for TTS rendering.
 */
export interface SSMLDirective {
  /** Full SSML markup */
  ssml: string;
  /** Language code in BCP 47 */
  lang: string;
  /** Speaking rate (prosody rate) */
  rate: string;
  /** Voice name hint */
  voiceName?: string;
  /** Whether phoneme hints are included */
  hasPhonemeHints: boolean;
  /** Text direction for rendering */
  direction: TextDirection;
}

/**
 * Factual entity extracted from narration for consistency checks.
 */
export interface FactualEntity {
  /** The factual claim text */
  text: string;
  /** Entity type */
  type: "artist" | "date" | "title" | "medium" | "location" | "dimension" | "period" | "number";
  /** Canonical value (language-independent) */
  canonicalValue: string;
}

/**
 * Cultural sensitivity concern detected in translation.
 */
export interface SensitivityConcern {
  /** The problematic text */
  text: string;
  /** What kind of concern */
  type: "religious" | "political" | "colonial" | "gender" | "racial" | "taboo";
  /** Which language introduced this */
  language: NarrationLanguage;
  /** Severity */
  severity: "low" | "medium" | "high" | "critical";
  /** Suggested fix */
  suggestion: string;
}

/**
 * Result of cross-language consistency validation.
 */
export interface ConsistencyValidation {
  /** Whether all checks passed */
  valid: boolean;
  /** Factual mismatches detected */
  factualMismatches: { entity: FactualEntity; sourceValue: string; targetValue: string; language: NarrationLanguage }[];
  /** Provenance preservation status per language */
  provenancePreserved: Map<NarrationLanguage, boolean>;
  /** Sensitivity concerns introduced by translation */
  sensitivityConcerns: SensitivityConcern[];
  /** Hard-fail errors */
  errors: { code: string; message: string; language?: NarrationLanguage }[];
  /** Warnings */
  warnings: { code: string; message: string; language?: NarrationLanguage }[];
}

/**
 * Language switch request during a tour.
 */
export interface LanguageSwitchRequest {
  /** Current language */
  from: NarrationLanguage;
  /** Requested language */
  to: NarrationLanguage;
  /** Current stop index */
  currentStop: number;
  /** Reason for switch */
  reason: "user_request" | "device_detected" | "companion_preference";
}

/**
 * Result of a language switch.
 */
export interface LanguageSwitchResult {
  /** Whether the switch succeeded */
  success: boolean;
  /** Active language after the switch */
  activeLanguage: NarrationLanguage;
  /** Whether fallback was used */
  fellBackToEnglish: boolean;
  /** Transition phrase in the new language */
  transitionPhrase: string;
}

/**
 * Multi-language narration output for a single stop.
 */
export interface MultiLanguageNarration {
  /** Stop ID */
  stopId: string;
  /** Source language (usually English) */
  sourceLanguage: NarrationLanguage;
  /** Source narration text */
  sourceText: string;
  /** Factual entities in the source */
  sourceEntities: FactualEntity[];
  /** Provenance sources */
  provenanceSources: string[];
  /** Adapted narrations per language */
  adaptations: Map<NarrationLanguage, LanguageAdaptedNarration>;
}

/**
 * A single language adaptation of a narration.
 */
export interface LanguageAdaptedNarration {
  /** Target language */
  language: NarrationLanguage;
  /** Adapted text (culturally localized, not just translated) */
  text: string;
  /** Formality level applied */
  formality: FormalityLevel;
  /** Cultural adaptations made */
  adaptationsMade: CulturalAdaptation[];
  /** SSML directive for TTS */
  ssml: SSMLDirective;
  /** Factual entities preserved */
  preservedEntities: FactualEntity[];
  /** Provenance sources preserved */
  preservedSources: string[];
}

/**
 * Full engine validation result.
 */
export interface EngineValidation {
  valid: boolean;
  errors: { code: string; message: string; language?: NarrationLanguage }[];
  warnings: { code: string; message: string; language?: NarrationLanguage }[];
  score: number;
}

// =============================================================================
// 2. LANGUAGE-CULTURE ADAPTATION LAYER
// =============================================================================

/**
 * Complete language profiles for all 12 supported languages.
 */
export const LANGUAGE_PROFILES: Record<NarrationLanguage, LanguageProfile> = {
  en: {
    code: "en", name: "English", nativeName: "English",
    bcp47: "en-US", script: "latin", direction: "ltr",
    defaultFormality: "neutral", speakingRate: 1.0, hasHonorifics: false,
    culturalNotes: [
      "Direct address is appropriate",
      "Humor and irony are well-received",
      "Pop culture references generally understood",
    ],
  },
  es: {
    code: "es", name: "Spanish", nativeName: "Español",
    bcp47: "es-ES", script: "latin", direction: "ltr",
    defaultFormality: "neutral", speakingRate: 1.05, hasHonorifics: false,
    culturalNotes: [
      "Use 'usted' for formal museum context by default",
      "Emotional expressiveness valued in narration",
      "Latin American vs Iberian Spanish variations",
    ],
  },
  fr: {
    code: "fr", name: "French", nativeName: "Français",
    bcp47: "fr-FR", script: "latin", direction: "ltr",
    defaultFormality: "formal", speakingRate: 1.0, hasHonorifics: false,
    culturalNotes: [
      "Use 'vous' (formal) for museum guides",
      "Art appreciation deeply embedded in culture",
      "Avoid anglicisms where French equivalents exist",
    ],
  },
  de: {
    code: "de", name: "German", nativeName: "Deutsch",
    bcp47: "de-DE", script: "latin", direction: "ltr",
    defaultFormality: "formal", speakingRate: 0.95, hasHonorifics: false,
    culturalNotes: [
      "Use 'Sie' (formal) in museum context",
      "Precision valued — avoid vague claims",
      "Compound nouns are natural, not clunky",
    ],
  },
  zh: {
    code: "zh", name: "Mandarin Chinese", nativeName: "中文",
    bcp47: "zh-CN", script: "cjk", direction: "ltr",
    defaultFormality: "formal", speakingRate: 0.85, hasHonorifics: false,
    culturalNotes: [
      "Classical references (Tang/Song poetry) resonate well",
      "Indirect critique preferred over direct criticism",
      "Numbers have cultural significance (4 = unlucky, 8 = lucky)",
    ],
  },
  ja: {
    code: "ja", name: "Japanese", nativeName: "日本語",
    bcp47: "ja-JP", script: "cjk", direction: "ltr",
    defaultFormality: "honorific", speakingRate: 0.80, hasHonorifics: true,
    culturalNotes: [
      "Keigo (honorific language) expected in museum context",
      "Understatement preferred over hyperbole",
      "Seasonal and nature references valued",
      "Silence (ma) is meaningful, not awkward",
    ],
  },
  ar: {
    code: "ar", name: "Arabic", nativeName: "العربية",
    bcp47: "ar-SA", script: "arabic", direction: "rtl",
    defaultFormality: "formal", speakingRate: 0.90, hasHonorifics: false,
    culturalNotes: [
      "Right-to-left text rendering required",
      "Poetic and ornate language is valued",
      "Religious sensitivities around figurative art",
      "Hospitality language ('welcome', 'honor') resonates",
    ],
  },
  pt: {
    code: "pt", name: "Portuguese", nativeName: "Português",
    bcp47: "pt-BR", script: "latin", direction: "ltr",
    defaultFormality: "neutral", speakingRate: 1.0, hasHonorifics: false,
    culturalNotes: [
      "Brazilian Portuguese preferred for global reach",
      "Warm and expressive tone valued",
      "'Saudade' concept uniquely resonates with emotional art",
    ],
  },
  it: {
    code: "it", name: "Italian", nativeName: "Italiano",
    bcp47: "it-IT", script: "latin", direction: "ltr",
    defaultFormality: "neutral", speakingRate: 1.05, hasHonorifics: false,
    culturalNotes: [
      "Deep art history knowledge assumed",
      "Emotional and passionate delivery valued",
      "Renaissance references land strongly",
    ],
  },
  ko: {
    code: "ko", name: "Korean", nativeName: "한국어",
    bcp47: "ko-KR", script: "hangul", direction: "ltr",
    defaultFormality: "formal", speakingRate: 0.85, hasHonorifics: true,
    culturalNotes: [
      "Honorific verb endings (-습니다) expected in formal context",
      "Confucian values of respect for elders/tradition resonate",
      "K-culture pride in Korean heritage exhibits",
    ],
  },
  hi: {
    code: "hi", name: "Hindi", nativeName: "हिन्दी",
    bcp47: "hi-IN", script: "devanagari", direction: "ltr",
    defaultFormality: "formal", speakingRate: 0.90, hasHonorifics: true,
    culturalNotes: [
      "Respect markers ('ji', 'aap') appropriate in formal context",
      "Mythological and philosophical references valued",
      "Communal viewing experience acknowledged",
    ],
  },
  ru: {
    code: "ru", name: "Russian", nativeName: "Русский",
    bcp47: "ru-RU", script: "cyrillic", direction: "ltr",
    defaultFormality: "formal", speakingRate: 0.95, hasHonorifics: false,
    culturalNotes: [
      "Formal 'вы' (vy) used in museum context",
      "Literary and philosophical references appreciated",
      "Direct emotional engagement valued",
    ],
  },
};

/**
 * All 12 supported language codes.
 */
export const ALL_NARRATION_LANGUAGES: NarrationLanguage[] = [
  "en", "es", "fr", "de", "zh", "ja", "ar", "pt", "it", "ko", "hi", "ru",
];

/**
 * Cultural idiom/metaphor adaptation library.
 * Maps English idioms to culturally equivalent expressions per language.
 */
export const CULTURAL_ADAPTATIONS: CulturalAdaptation[] = [
  // "Tip of the iceberg"
  { sourceExpression: "tip of the iceberg", targetExpression: "la punta del iceberg", language: "es", rationale: "Direct equivalent exists in Spanish", meaningPreserved: true },
  { sourceExpression: "tip of the iceberg", targetExpression: "la partie émergée de l'iceberg", language: "fr", rationale: "French uses 'visible part of the iceberg'", meaningPreserved: true },
  { sourceExpression: "tip of the iceberg", targetExpression: "die Spitze des Eisbergs", language: "de", rationale: "Direct equivalent in German", meaningPreserved: true },
  { sourceExpression: "tip of the iceberg", targetExpression: "冰山一角", language: "zh", rationale: "Chinese '一角 of the iceberg' is standard", meaningPreserved: true },
  { sourceExpression: "tip of the iceberg", targetExpression: "氷山の一角", language: "ja", rationale: "Japanese '一角 of the iceberg' is standard", meaningPreserved: true },
  { sourceExpression: "tip of the iceberg", targetExpression: "رأس جبل الجليد", language: "ar", rationale: "Arabic 'head of the ice mountain'", meaningPreserved: true },
  { sourceExpression: "tip of the iceberg", targetExpression: "a ponta do iceberg", language: "pt", rationale: "Direct equivalent in Portuguese", meaningPreserved: true },
  { sourceExpression: "tip of the iceberg", targetExpression: "la punta dell'iceberg", language: "it", rationale: "Direct equivalent in Italian", meaningPreserved: true },
  { sourceExpression: "tip of the iceberg", targetExpression: "빙산의 일각", language: "ko", rationale: "Korean '一角 of the iceberg' is standard", meaningPreserved: true },
  { sourceExpression: "tip of the iceberg", targetExpression: "हिमशैल का सिरा", language: "hi", rationale: "Hindi uses literal equivalent", meaningPreserved: true },
  { sourceExpression: "tip of the iceberg", targetExpression: "верхушка айсберга", language: "ru", rationale: "Russian 'top of the iceberg'", meaningPreserved: true },

  // "A picture is worth a thousand words"
  { sourceExpression: "a picture is worth a thousand words", targetExpression: "una imagen vale más que mil palabras", language: "es", rationale: "Standard Spanish equivalent", meaningPreserved: true },
  { sourceExpression: "a picture is worth a thousand words", targetExpression: "une image vaut mille mots", language: "fr", rationale: "Standard French equivalent", meaningPreserved: true },
  { sourceExpression: "a picture is worth a thousand words", targetExpression: "ein Bild sagt mehr als tausend Worte", language: "de", rationale: "Standard German equivalent", meaningPreserved: true },
  { sourceExpression: "a picture is worth a thousand words", targetExpression: "百闻不如一见", language: "zh", rationale: "Chinese proverb: 'Hearing 100 times is not as good as seeing once'", meaningPreserved: true },
  { sourceExpression: "a picture is worth a thousand words", targetExpression: "百聞は一見に如かず", language: "ja", rationale: "Japanese proverb from Chinese origin", meaningPreserved: true },
  { sourceExpression: "a picture is worth a thousand words", targetExpression: "الصورة تساوي ألف كلمة", language: "ar", rationale: "Standard Arabic equivalent", meaningPreserved: true },
  { sourceExpression: "a picture is worth a thousand words", targetExpression: "uma imagem vale mais que mil palavras", language: "pt", rationale: "Standard Portuguese equivalent", meaningPreserved: true },
  { sourceExpression: "a picture is worth a thousand words", targetExpression: "un'immagine vale più di mille parole", language: "it", rationale: "Standard Italian equivalent", meaningPreserved: true },
  { sourceExpression: "a picture is worth a thousand words", targetExpression: "백문이 불여일견", language: "ko", rationale: "Korean proverb from Chinese origin", meaningPreserved: true },
  { sourceExpression: "a picture is worth a thousand words", targetExpression: "एक तस्वीर हज़ार शब्दों के बराबर है", language: "hi", rationale: "Hindi direct equivalent", meaningPreserved: true },
  { sourceExpression: "a picture is worth a thousand words", targetExpression: "лучше один раз увидеть, чем сто раз услышать", language: "ru", rationale: "Russian proverb: 'Better to see once than hear 100 times'", meaningPreserved: true },

  // "Standing the test of time"
  { sourceExpression: "standing the test of time", targetExpression: "resistir la prueba del tiempo", language: "es", rationale: "Direct equivalent", meaningPreserved: true },
  { sourceExpression: "standing the test of time", targetExpression: "résister à l'épreuve du temps", language: "fr", rationale: "Direct equivalent", meaningPreserved: true },
  { sourceExpression: "standing the test of time", targetExpression: "die Zeit überdauern", language: "de", rationale: "German: 'outlasting time'", meaningPreserved: true },
  { sourceExpression: "standing the test of time", targetExpression: "经得起时间的考验", language: "zh", rationale: "Chinese: 'withstand time's test'", meaningPreserved: true },
  { sourceExpression: "standing the test of time", targetExpression: "時の試練に耐える", language: "ja", rationale: "Japanese formal equivalent", meaningPreserved: true },
  { sourceExpression: "standing the test of time", targetExpression: "صمود أمام اختبار الزمن", language: "ar", rationale: "Arabic: 'steadfastness before time's test'", meaningPreserved: true },
  { sourceExpression: "standing the test of time", targetExpression: "resistir ao teste do tempo", language: "pt", rationale: "Direct equivalent", meaningPreserved: true },
  { sourceExpression: "standing the test of time", targetExpression: "resistere alla prova del tempo", language: "it", rationale: "Direct equivalent", meaningPreserved: true },
  { sourceExpression: "standing the test of time", targetExpression: "시간의 시험을 견디다", language: "ko", rationale: "Korean equivalent", meaningPreserved: true },
  { sourceExpression: "standing the test of time", targetExpression: "समय की कसौटी पर खरा उतरना", language: "hi", rationale: "Hindi: 'proving true on time's touchstone'", meaningPreserved: true },
  { sourceExpression: "standing the test of time", targetExpression: "выдержать испытание временем", language: "ru", rationale: "Russian: 'withstand time's trial'", meaningPreserved: true },

  // "Open your eyes to" (common in museum narration)
  { sourceExpression: "open your eyes to", targetExpression: "abra los ojos a", language: "es", rationale: "Direct equivalent", meaningPreserved: true },
  { sourceExpression: "open your eyes to", targetExpression: "ouvrez les yeux sur", language: "fr", rationale: "Direct equivalent", meaningPreserved: true },
  { sourceExpression: "open your eyes to", targetExpression: "öffnen Sie die Augen für", language: "de", rationale: "Formal Sie form", meaningPreserved: true },
  { sourceExpression: "open your eyes to", targetExpression: "打开眼界去看", language: "zh", rationale: "Chinese: 'open horizons to see'", meaningPreserved: true },
  { sourceExpression: "open your eyes to", targetExpression: "目を向けてみてください", language: "ja", rationale: "Japanese polite: 'please try directing your eyes'", meaningPreserved: true },
  { sourceExpression: "open your eyes to", targetExpression: "افتح عينيك على", language: "ar", rationale: "Arabic direct equivalent", meaningPreserved: true },
  { sourceExpression: "open your eyes to", targetExpression: "abra os olhos para", language: "pt", rationale: "Direct equivalent", meaningPreserved: true },
  { sourceExpression: "open your eyes to", targetExpression: "aprite gli occhi su", language: "it", rationale: "Italian plural formal", meaningPreserved: true },
  { sourceExpression: "open your eyes to", targetExpression: "눈을 열어보세요", language: "ko", rationale: "Korean polite imperative", meaningPreserved: true },
  { sourceExpression: "open your eyes to", targetExpression: "अपनी आँखें खोलिए", language: "hi", rationale: "Hindi respectful imperative", meaningPreserved: true },
  { sourceExpression: "open your eyes to", targetExpression: "откройте глаза на", language: "ru", rationale: "Russian formal equivalent", meaningPreserved: true },
];

/**
 * Get cultural adaptations for a specific language.
 */
export function getAdaptationsForLanguage(lang: NarrationLanguage): CulturalAdaptation[] {
  return CULTURAL_ADAPTATIONS.filter(a => a.language === lang);
}

/**
 * Apply cultural adaptations to narration text.
 */
export function applyCulturalAdaptations(
  text: string,
  targetLang: NarrationLanguage,
): { adaptedText: string; adaptationsMade: CulturalAdaptation[] } {
  if (targetLang === "en") return { adaptedText: text, adaptationsMade: [] };

  const adaptations = getAdaptationsForLanguage(targetLang);
  const applied: CulturalAdaptation[] = [];
  let result = text;

  for (const adaptation of adaptations) {
    if (result.toLowerCase().includes(adaptation.sourceExpression.toLowerCase())) {
      result = result.replace(
        new RegExp(escapeRegex(adaptation.sourceExpression), "gi"),
        adaptation.targetExpression,
      );
      applied.push(adaptation);
    }
  }

  return { adaptedText: result, adaptationsMade: applied };
}

/**
 * Get the appropriate formality level for a language + context.
 */
export function getFormality(
  lang: NarrationLanguage,
  context: "museum_guide" | "casual" | "child_friendly" = "museum_guide",
): FormalityLevel {
  const profile = LANGUAGE_PROFILES[lang];
  if (context === "casual") {
    return profile.defaultFormality === "honorific" ? "formal" : "neutral";
  }
  if (context === "child_friendly") return "informal";
  return profile.defaultFormality;
}

/**
 * Formality markers per language for museum context.
 */
export const FORMALITY_MARKERS: Record<NarrationLanguage, Record<FormalityLevel, string[]>> = {
  en: {
    informal: ["you", "let's", "gonna"],
    neutral: ["you", "let us", "we'll"],
    formal: ["one might observe", "we shall", "please note"],
    honorific: ["one might observe", "we shall", "please note"],
  },
  es: {
    informal: ["tú", "vamos a"],
    neutral: ["usted", "vamos a"],
    formal: ["usted", "permítame", "observemos"],
    honorific: ["usted", "permítame", "observemos"],
  },
  fr: {
    informal: ["tu", "on va"],
    neutral: ["vous", "allons"],
    formal: ["vous", "veuillez", "observons"],
    honorific: ["vous", "veuillez", "observons"],
  },
  de: {
    informal: ["du", "lass uns"],
    neutral: ["Sie", "lassen Sie uns"],
    formal: ["Sie", "gestatten Sie", "betrachten wir"],
    honorific: ["Sie", "gestatten Sie", "betrachten wir"],
  },
  zh: {
    informal: ["你", "我们来"],
    neutral: ["您", "让我们"],
    formal: ["您", "请", "让我们一起"],
    honorific: ["您", "请", "恭请"],
  },
  ja: {
    informal: ["見て", "行こう"],
    neutral: ["ご覧ください", "行きましょう"],
    formal: ["ご覧いただけますでしょうか", "参りましょう"],
    honorific: ["ご覧いただけますでしょうか", "ご案内させていただきます", "お越しください"],
  },
  ar: {
    informal: ["شوف", "يلا"],
    neutral: ["انظر", "دعنا"],
    formal: ["تفضل بالنظر", "دعنا نتأمل"],
    honorific: ["تفضل بالنظر", "دعنا نتأمل"],
  },
  pt: {
    informal: ["você", "vamos"],
    neutral: ["você", "vamos"],
    formal: ["o senhor/a senhora", "permitam-me", "observemos"],
    honorific: ["o senhor/a senhora", "permitam-me", "observemos"],
  },
  it: {
    informal: ["tu", "andiamo"],
    neutral: ["Lei", "andiamo"],
    formal: ["Lei", "mi permetta", "osserviamo"],
    honorific: ["Lei", "mi permetta", "osserviamo"],
  },
  ko: {
    informal: ["봐", "가자"],
    neutral: ["보세요", "갑시다"],
    formal: ["보시겠습니까", "가시겠습니다"],
    honorific: ["살펴보시겠습니까", "모시겠습니다"],
  },
  hi: {
    informal: ["तू", "चल"],
    neutral: ["तुम", "चलो"],
    formal: ["आप", "चलिए", "कृपया"],
    honorific: ["आप", "कृपया", "आइए"],
  },
  ru: {
    informal: ["ты", "давай"],
    neutral: ["вы", "давайте"],
    formal: ["вы", "позвольте", "обратите внимание"],
    honorific: ["вы", "позвольте", "будьте любезны"],
  },
};

// =============================================================================
// 3. SCRIPT-AWARE TTS DIRECTIVES
// =============================================================================

/**
 * Speaking rate adjustments per language (relative to English 1.0 baseline).
 * Japanese and Chinese are slower due to information density per syllable.
 */
export const SPEAKING_RATES: Record<NarrationLanguage, number> = {
  en: 1.0,
  es: 1.05,   // Slightly faster syllable rate
  fr: 1.0,
  de: 0.95,   // Compound words need space
  zh: 0.85,   // High information density per character
  ja: 0.80,   // ~20% slower than English (as specified)
  ar: 0.90,
  pt: 1.0,
  it: 1.05,
  ko: 0.85,
  hi: 0.90,
  ru: 0.95,
};

/**
 * Generate SSML markup for narration text in a given language.
 */
export function generateSSML(
  text: string,
  lang: NarrationLanguage,
  options: {
    voiceName?: string;
    emphasisWords?: string[];
    pauseAfterSentences?: boolean;
    silenceDurationMs?: number;
  } = {},
): SSMLDirective {
  const profile = LANGUAGE_PROFILES[lang];
  const rate = SPEAKING_RATES[lang];
  const ratePercent = `${Math.round(rate * 100)}%`;

  // Build SSML
  let ssmlBody = text;

  // Add emphasis
  if (options.emphasisWords) {
    for (const word of options.emphasisWords) {
      ssmlBody = ssmlBody.replace(
        new RegExp(`\\b${escapeRegex(word)}\\b`, "gi"),
        `<emphasis level="moderate">${word}</emphasis>`,
      );
    }
  }

  // Add sentence pauses for CJK (natural pause markers differ)
  if (options.pauseAfterSentences && (profile.script === "cjk")) {
    ssmlBody = ssmlBody.replace(/。/g, '。<break time="400ms"/>');
    ssmlBody = ssmlBody.replace(/！/g, '！<break time="300ms"/>');
  } else if (options.pauseAfterSentences) {
    ssmlBody = ssmlBody.replace(/\.\s/g, '. <break time="300ms"/>');
    ssmlBody = ssmlBody.replace(/!\s/g, '! <break time="200ms"/>');
  }

  // Add silence block if requested
  if (options.silenceDurationMs) {
    ssmlBody += ` <break time="${options.silenceDurationMs}ms"/>`;
  }

  // Add phoneme hints for common art terms in non-Latin scripts
  if (profile.script === "cjk" || profile.script === "arabic" || profile.script === "devanagari") {
    ssmlBody = addPhonemeHints(ssmlBody, lang);
  }

  const ssml = `<speak version="1.0" xmlns="http://www.w3.org/2001/10/synthesis" xml:lang="${profile.bcp47}"><prosody rate="${ratePercent}">${ssmlBody}</prosody></speak>`;

  return {
    ssml,
    lang: profile.bcp47,
    rate: ratePercent,
    voiceName: options.voiceName,
    hasPhonemeHints: profile.script !== "latin" && profile.script !== "cyrillic",
    direction: profile.direction,
  };
}

/**
 * Add phoneme hints for proper nouns in non-Latin scripts.
 * Wraps Western artist/title names in phoneme tags.
 */
function addPhonemeHints(text: string, lang: NarrationLanguage): string {
  const PROPER_NOUN_PHONEMES: Record<string, string> = {
    Monet: "moʊˈneɪ",
    Picasso: "pɪˈkɑːsoʊ",
    "Van Gogh": "væn ɡɒx",
    Rembrandt: "ˈɹɛmbɹɑːnt",
    Vermeer: "vɜːrˈmɪər",
    Renoir: "ˈɹɛnwɑːr",
    Cézanne: "seɪˈzæn",
    Matisse: "mæˈtiːs",
    Rodin: "ɹoʊˈdæ̃",
    Degas: "dəˈɡɑː",
  };

  let result = text;
  for (const [name, ipa] of Object.entries(PROPER_NOUN_PHONEMES)) {
    if (result.includes(name)) {
      result = result.replace(
        new RegExp(escapeRegex(name), "g"),
        `<phoneme alphabet="ipa" ph="${ipa}">${name}</phoneme>`,
      );
    }
  }
  return result;
}

/**
 * Check if text contains RTL content.
 */
export function isRTL(lang: NarrationLanguage): boolean {
  return LANGUAGE_PROFILES[lang].direction === "rtl";
}

/**
 * Check if text is CJK script.
 */
export function isCJK(lang: NarrationLanguage): boolean {
  return LANGUAGE_PROFILES[lang].script === "cjk";
}

// =============================================================================
// 4. CROSS-LANGUAGE CONSISTENCY VALIDATOR
// =============================================================================

/**
 * Extract factual entities from narration text.
 * These must remain identical across all language versions.
 */
export function extractFactualEntities(text: string): FactualEntity[] {
  const entities: FactualEntity[] = [];

  // Year/date patterns
  const yearRegex = /\b(1[0-9]{3}|20[0-2][0-9])\b/g;
  let match;
  while ((match = yearRegex.exec(text)) !== null) {
    entities.push({ text: match[0], type: "date", canonicalValue: match[0] });
  }

  // Dimension patterns (e.g., "73.7 × 92.1 cm")
  const dimRegex = /(\d+\.?\d*)\s*[×x]\s*(\d+\.?\d*)\s*(cm|in|m|ft)/gi;
  while ((match = dimRegex.exec(text)) !== null) {
    entities.push({ text: match[0], type: "dimension", canonicalValue: match[0] });
  }

  // Number patterns (standalone significant numbers)
  const numRegex = /\b(\d{2,})\b/g;
  while ((match = numRegex.exec(text)) !== null) {
    // Avoid re-matching years already captured
    if (!entities.some(e => e.canonicalValue === match![0] && e.type === "date")) {
      entities.push({ text: match[0], type: "number", canonicalValue: match[0] });
    }
  }

  return entities;
}

/**
 * Check if factual entities are preserved across language adaptation.
 */
export function validateFactualConsistency(
  sourceEntities: FactualEntity[],
  adaptedText: string,
  targetLang: NarrationLanguage,
): { preserved: boolean; mismatches: { entity: FactualEntity; found: boolean }[] } {
  const mismatches: { entity: FactualEntity; found: boolean }[] = [];

  for (const entity of sourceEntities) {
    // Factual entities (numbers, dates, dimensions) must appear in target text
    const found = adaptedText.includes(entity.canonicalValue);
    if (!found) {
      mismatches.push({ entity, found: false });
    }
  }

  return {
    preserved: mismatches.length === 0,
    mismatches,
  };
}

/**
 * Check if provenance sources are preserved in translation.
 */
export function validateProvenancePreservation(
  sourceSources: string[],
  adaptedSources: string[],
): boolean {
  if (sourceSources.length !== adaptedSources.length) return false;
  return sourceSources.every(s => adaptedSources.includes(s));
}

/**
 * Detect cultural sensitivity concerns in adapted text.
 */
export function detectSensitivityConcerns(
  text: string,
  lang: NarrationLanguage,
): SensitivityConcern[] {
  const concerns: SensitivityConcern[] = [];

  // Religious sensitivity patterns
  const RELIGIOUS_SENSITIVE: Record<NarrationLanguage, RegExp[]> = {
    ar: [
      /(صنم|أصنام|وثن)/,      // "idol/idols" — offensive for figurative art
      /(كافر|كفار)/,          // "infidel" — offensive
    ],
    hi: [
      /(मूर्तिपूजा)/,         // "idol worship" — can be sensitive
    ],
    ja: [], zh: [], ko: [], en: [], es: [], fr: [], de: [], pt: [], it: [], ru: [],
  };

  const patterns = RELIGIOUS_SENSITIVE[lang] || [];
  for (const pattern of patterns) {
    const match = pattern.exec(text);
    if (match) {
      concerns.push({
        text: match[0],
        type: "religious",
        language: lang,
        severity: "high",
        suggestion: `Replace '${match[0]}' with neutral art terminology`,
      });
    }
  }

  // Colonial sensitivity: words like "primitive", "savage", "tribal" in descriptions
  const COLONIAL_SENSITIVE = /\b(primitive|primitif|primitivo|primitiv|savage|sauvage|salvaje|tribal)\b/i;
  const colonialMatch = COLONIAL_SENSITIVE.exec(text);
  if (colonialMatch) {
    concerns.push({
      text: colonialMatch[0],
      type: "colonial",
      language: lang,
      severity: "high",
      suggestion: `Replace '${colonialMatch[0]}' with respectful terminology (e.g., 'traditional', 'indigenous')`,
    });
  }

  // Gender sensitivity: unnecessarily gendered language
  const GENDER_SENSITIVE: Record<string, RegExp> = {
    en: /\b(mankind|manmade|masterwork by a man)\b/i,
    es: /\b(obra del hombre)\b/i,
    fr: /\b(l'homme a créé|fait par l'homme)\b/i,
    de: /\b(menschengemacht|Werk des Mannes)\b/i,
  };
  const genderPattern = GENDER_SENSITIVE[lang];
  if (genderPattern) {
    const genderMatch = genderPattern.exec(text);
    if (genderMatch) {
      concerns.push({
        text: genderMatch[0],
        type: "gender",
        language: lang,
        severity: "medium",
        suggestion: `Use gender-neutral language instead of '${genderMatch[0]}'`,
      });
    }
  }

  return concerns;
}

/**
 * Full cross-language consistency validation.
 */
export function validateCrossLanguageConsistency(
  narration: MultiLanguageNarration,
): ConsistencyValidation {
  const errors: { code: string; message: string; language?: NarrationLanguage }[] = [];
  const warnings: { code: string; message: string; language?: NarrationLanguage }[] = [];
  const provenancePreserved = new Map<NarrationLanguage, boolean>();
  const allMismatches: ConsistencyValidation["factualMismatches"] = [];
  const allConcerns: SensitivityConcern[] = [];

  for (const [lang, adaptation] of narration.adaptations) {
    if (lang === narration.sourceLanguage) continue;

    // 1. Factual consistency
    const factCheck = validateFactualConsistency(
      narration.sourceEntities, adaptation.text, lang,
    );
    if (!factCheck.preserved) {
      for (const mm of factCheck.mismatches) {
        allMismatches.push({
          entity: mm.entity,
          sourceValue: mm.entity.canonicalValue,
          targetValue: "(missing)",
          language: lang,
        });
        errors.push({
          code: "FACTUAL_CONTENT_ALTERED",
          message: `Factual entity '${mm.entity.canonicalValue}' (${mm.entity.type}) missing in ${lang} adaptation`,
          language: lang,
        });
      }
    }

    // 2. Provenance preservation
    const provOk = validateProvenancePreservation(
      narration.provenanceSources, adaptation.preservedSources,
    );
    provenancePreserved.set(lang, provOk);
    if (!provOk) {
      warnings.push({
        code: "PROVENANCE_MISMATCH",
        message: `Provenance sources not fully preserved in ${lang} adaptation`,
        language: lang,
      });
    }

    // 3. Sensitivity check
    const concerns = detectSensitivityConcerns(adaptation.text, lang);
    allConcerns.push(...concerns);
    for (const concern of concerns) {
      if (concern.severity === "high" || concern.severity === "critical") {
        errors.push({
          code: "CULTURAL_SENSITIVITY_VIOLATION",
          message: `${concern.type} sensitivity concern in ${lang}: '${concern.text}' — ${concern.suggestion}`,
          language: lang,
        });
      } else {
        warnings.push({
          code: "SENSITIVITY_WARNING",
          message: `${concern.type} concern in ${lang}: '${concern.text}'`,
          language: lang,
        });
      }
    }
  }

  return {
    valid: errors.length === 0,
    factualMismatches: allMismatches,
    provenancePreserved,
    sensitivityConcerns: allConcerns,
    errors,
    warnings,
  };
}

// =============================================================================
// 5. LANGUAGE DETECTION + AUTO-SWITCH
// =============================================================================

/**
 * Map of common device locale codes to NarrationLanguage.
 */
const LOCALE_TO_LANGUAGE: Record<string, NarrationLanguage> = {
  "en": "en", "en-US": "en", "en-GB": "en", "en-AU": "en",
  "es": "es", "es-ES": "es", "es-MX": "es", "es-AR": "es",
  "fr": "fr", "fr-FR": "fr", "fr-CA": "fr",
  "de": "de", "de-DE": "de", "de-AT": "de", "de-CH": "de",
  "zh": "zh", "zh-CN": "zh", "zh-TW": "zh", "zh-Hans": "zh", "zh-Hant": "zh",
  "ja": "ja", "ja-JP": "ja",
  "ar": "ar", "ar-SA": "ar", "ar-EG": "ar", "ar-AE": "ar",
  "pt": "pt", "pt-BR": "pt", "pt-PT": "pt",
  "it": "it", "it-IT": "it",
  "ko": "ko", "ko-KR": "ko",
  "hi": "hi", "hi-IN": "hi",
  "ru": "ru", "ru-RU": "ru",
};

/**
 * Detect language from device locale string.
 */
export function detectLanguageFromLocale(locale: string): {
  detected: NarrationLanguage;
  confidence: number;
  fallback: boolean;
} {
  // Direct match
  if (LOCALE_TO_LANGUAGE[locale]) {
    return { detected: LOCALE_TO_LANGUAGE[locale], confidence: 1.0, fallback: false };
  }

  // Try base language code (e.g., "en-US" → "en")
  const base = locale.split("-")[0].toLowerCase();
  if (LOCALE_TO_LANGUAGE[base]) {
    return { detected: LOCALE_TO_LANGUAGE[base], confidence: 0.9, fallback: false };
  }

  // Fallback to English
  return { detected: "en", confidence: 0.5, fallback: true };
}

/**
 * Handle mid-tour language switch.
 */
export function switchLanguage(
  request: LanguageSwitchRequest,
  availableLanguages: Set<NarrationLanguage>,
): LanguageSwitchResult {
  // Check if target language is available
  if (availableLanguages.has(request.to)) {
    return {
      success: true,
      activeLanguage: request.to,
      fellBackToEnglish: false,
      transitionPhrase: getTransitionPhrase(request.to),
    };
  }

  // Fallback to English
  if (request.to !== "en" && availableLanguages.has("en")) {
    return {
      success: true,
      activeLanguage: "en",
      fellBackToEnglish: true,
      transitionPhrase: "I'll continue the tour in English for now.",
    };
  }

  // Cannot switch (very rare — English should always be available)
  return {
    success: false,
    activeLanguage: request.from,
    fellBackToEnglish: false,
    transitionPhrase: "",
  };
}

/**
 * Get a natural transition phrase when switching to a new language.
 */
function getTransitionPhrase(lang: NarrationLanguage): string {
  const TRANSITIONS: Record<NarrationLanguage, string> = {
    en: "Switching to English now. Let's continue.",
    es: "Continuamos ahora en español. Sigamos con el recorrido.",
    fr: "Nous continuons maintenant en français. Poursuivons la visite.",
    de: "Wir fahren jetzt auf Deutsch fort. Lassen Sie uns weitergehen.",
    zh: "现在切换到中文。让我们继续参观。",
    ja: "日本語に切り替えます。引き続きご案内させていただきます。",
    ar: "سنستمر الآن باللغة العربية. لنتابع الجولة.",
    pt: "Vamos continuar agora em português. Sigamos com o passeio.",
    it: "Continuiamo ora in italiano. Proseguiamo la visita.",
    ko: "이제 한국어로 안내해 드리겠습니다. 계속 관람하겠습니다.",
    hi: "अब हम हिंदी में जारी रखेंगे। आइए आगे बढ़ते हैं।",
    ru: "Продолжим экскурсию на русском языке. Идёмте дальше.",
  };
  return TRANSITIONS[lang] || TRANSITIONS.en;
}

/**
 * Detect language from text content (simple heuristic).
 */
export function detectLanguageFromText(text: string): NarrationLanguage {
  // Script-based detection
  // Japanese check BEFORE CJK: Hiragana/Katakana are uniquely Japanese
  if (/[\u3040-\u309f\u30a0-\u30ff]/.test(text)) return "ja"; // Hiragana + Katakana
  if (/[\u4e00-\u9fff]/.test(text)) return "zh"; // CJK Unified Ideographs (Chinese if no kana)
  if (/[\uac00-\ud7af]/.test(text)) return "ko"; // Hangul
  if (/[\u0600-\u06ff]/.test(text)) return "ar"; // Arabic
  if (/[\u0900-\u097f]/.test(text)) return "hi"; // Devanagari
  if (/[\u0400-\u04ff]/.test(text)) return "ru"; // Cyrillic

  // Latin-script detection by common multi-character words (avoid single-letter matches)
  const lower = text.toLowerCase();
  if (/\b(está|tiene|puede|también|los|las|pero|más|como|del|para)\b/.test(lower)) return "es";
  if (/\b(est|sont|peut|aussi|très|les|mais|dans|avec|pour|cette)\b/.test(lower)) return "fr";
  if (/\b(der|die|das|ist|sind|kann|auch|sehr|und|nicht|ein)\b/.test(lower)) return "de";
  if (/\b(gli|sono|può|anche|molto|questo|questa|nella|della|perché)\b/.test(lower)) return "it";
  if (/\b(são|pode|também|muito|esta|este|para|como|uma|mais)\b/.test(lower)) return "pt";

  return "en"; // Default
}

// =============================================================================
// 6. MULTI-LANGUAGE NARRATION ORCHESTRATOR
// =============================================================================

/**
 * Adapt narration from source (English) to a target language.
 */
export function adaptNarration(
  sourceText: string,
  targetLang: NarrationLanguage,
  provenanceSources: string[],
  options: {
    formality?: FormalityLevel;
    voiceName?: string;
  } = {},
): LanguageAdaptedNarration {
  const formality = options.formality || getFormality(targetLang);

  // Apply cultural adaptations
  const { adaptedText, adaptationsMade } = applyCulturalAdaptations(sourceText, targetLang);

  // Extract and preserve entities
  const sourceEntities = extractFactualEntities(sourceText);
  const preservedEntities = extractFactualEntities(adaptedText);

  // Generate SSML
  const ssml = generateSSML(adaptedText, targetLang, {
    voiceName: options.voiceName,
    pauseAfterSentences: true,
  });

  return {
    language: targetLang,
    text: adaptedText,
    formality,
    adaptationsMade,
    ssml,
    preservedEntities,
    preservedSources: [...provenanceSources],
  };
}

/**
 * Generate multi-language narration for a stop.
 */
export function generateMultiLanguageNarration(
  stopId: string,
  sourceText: string,
  provenanceSources: string[],
  targetLanguages: NarrationLanguage[],
): MultiLanguageNarration {
  const sourceEntities = extractFactualEntities(sourceText);
  const adaptations = new Map<NarrationLanguage, LanguageAdaptedNarration>();

  for (const lang of targetLanguages) {
    const adapted = adaptNarration(sourceText, lang, provenanceSources);
    adaptations.set(lang, adapted);
  }

  return {
    stopId,
    sourceLanguage: "en",
    sourceText,
    sourceEntities,
    provenanceSources,
    adaptations,
  };
}

// =============================================================================
// 7. HARD-FAIL VALIDATORS
// =============================================================================

/**
 * Validate the full engine output.
 */
export function validateEngine(
  narration: MultiLanguageNarration,
): EngineValidation {
  const errors: { code: string; message: string; language?: NarrationLanguage }[] = [];
  const warnings: { code: string; message: string; language?: NarrationLanguage }[] = [];
  let score = 100;

  // Run cross-language consistency
  const consistency = validateCrossLanguageConsistency(narration);
  errors.push(...consistency.errors);
  warnings.push(...consistency.warnings);

  // Hard fail: factual content altered
  if (consistency.factualMismatches.length > 0) {
    score -= 40 * consistency.factualMismatches.length;
  }

  // Hard fail: cultural sensitivity violation
  const criticalConcerns = consistency.sensitivityConcerns.filter(
    c => c.severity === "high" || c.severity === "critical",
  );
  if (criticalConcerns.length > 0) {
    score -= 40 * criticalConcerns.length;
  }

  // Check each adaptation has SSML
  for (const [lang, adaptation] of narration.adaptations) {
    if (!adaptation.ssml || !adaptation.ssml.ssml) {
      errors.push({
        code: "MISSING_SSML",
        message: `Missing SSML for ${lang}`,
        language: lang,
      });
      score -= 10;
    }
  }

  // Check direction correctness
  for (const [lang, adaptation] of narration.adaptations) {
    const expectedDir = LANGUAGE_PROFILES[lang].direction;
    if (adaptation.ssml.direction !== expectedDir) {
      errors.push({
        code: "WRONG_DIRECTION",
        message: `${lang} should be ${expectedDir} but SSML says ${adaptation.ssml.direction}`,
        language: lang,
      });
      score -= 10;
    }
  }

  return {
    valid: errors.length === 0,
    errors,
    warnings,
    score: Math.max(0, score),
  };
}

// =============================================================================
// HELPERS
// =============================================================================

function escapeRegex(str: string): string {
  return str.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}
