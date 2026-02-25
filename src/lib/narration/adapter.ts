/**
 * =============================================================================
 * ADAPTATION LAYER - Culturally-aware content adaptation
 * =============================================================================
 * 
 * Key principle: ADAPT, don't translate.
 * 
 * This layer transforms narration intents into language-specific content
 * while preserving:
 * - Emotional resonance
 * - Guide personality
 * - Pacing and rhythm
 * 
 * And adapting:
 * - Cultural references
 * - Idioms and expressions
 * - Sentence structure
 * - Formality level
 */

import type { Language } from "../i18n/languages";
import type {
  SupportedLanguage,
  NarrationScript,
  NarrationBeat,
  RenderedNarration,
  BeatType,
  EmotionMarker,
  PersonalityTrait,
  LANGUAGE_CONFIGS,
} from "./types";

// =============================================================================
// ADAPTATION STRATEGIES
// =============================================================================

/**
 * Cultural adaptation rules for each language
 */
export interface CulturalAdapter {
  language: SupportedLanguage;
  
  /** Transform a hook for cultural resonance */
  adaptHook(intent: string, emotion: EmotionMarker): string;
  
  /** Transform an observation for this culture's viewing style */
  adaptObservation(intent: string): string;
  
  /** Transform context for cultural relevance */
  adaptContext(intent: string): string;
  
  /** Add cultural-specific closing flourishes */
  adaptClosing(intent: string): string;
  
  /** Get culturally appropriate pause lengths */
  getPauseDuration(type: "short" | "medium" | "long"): number;
  
  /** Get speaking rate for emotional content */
  getEmotionalRate(emotion: EmotionMarker): number;
}

// =============================================================================
// ENGLISH ADAPTER
// =============================================================================

const englishAdapter: CulturalAdapter = {
  language: "en",
  
  adaptHook(intent: string, emotion: EmotionMarker): string {
    // English: Direct, engaging, story-focused
    return intent;
  },
  
  adaptObservation(intent: string): string {
    return intent;
  },
  
  adaptContext(intent: string): string {
    return intent;
  },
  
  adaptClosing(intent: string): string {
    return intent;
  },
  
  getPauseDuration(type) {
    return type === "short" ? 400 : type === "medium" ? 800 : 1200;
  },
  
  getEmotionalRate(emotion: EmotionMarker): number {
    const rates: Partial<Record<EmotionMarker, number>> = {
      excitement: 1.05,
      contemplation: 0.9,
      reverence: 0.85,
      peace: 0.85,
    };
    return rates[emotion] || 1.0;
  },
};

// =============================================================================
// SPANISH ADAPTER
// =============================================================================

const spanishAdapter: CulturalAdapter = {
  language: "es",
  
  adaptHook(intent: string, emotion: EmotionMarker): string {
    // Spanish: More emotional, warmer openings
    // Add warmth markers
    return intent;
  },
  
  adaptObservation(intent: string): string {
    // Spanish: Encourage shared experience
    return intent;
  },
  
  adaptContext(intent: string): string {
    // Spanish: Emphasize human stories
    return intent;
  },
  
  adaptClosing(intent: string): string {
    // Spanish: Warmer, more personal closings
    return intent;
  },
  
  getPauseDuration(type) {
    // Spanish: Slightly longer pauses for drama
    return type === "short" ? 500 : type === "medium" ? 900 : 1400;
  },
  
  getEmotionalRate(emotion: EmotionMarker): number {
    const rates: Partial<Record<EmotionMarker, number>> = {
      excitement: 1.08,
      warmth: 0.95,
      reverence: 0.8,
    };
    return rates[emotion] || 0.95;
  },
};

// =============================================================================
// HEBREW ADAPTER
// =============================================================================

const hebrewAdapter: CulturalAdapter = {
  language: "he",
  
  adaptHook(intent: string, emotion: EmotionMarker): string {
    // Hebrew: Can be more direct, but with warmth
    return intent;
  },
  
  adaptObservation(intent: string): string {
    // Hebrew: Encourage questioning
    return intent;
  },
  
  adaptContext(intent: string): string {
    // Hebrew: Historical connection valued
    return intent;
  },
  
  adaptClosing(intent: string): string {
    return intent;
  },
  
  getPauseDuration(type) {
    return type === "short" ? 400 : type === "medium" ? 750 : 1100;
  },
  
  getEmotionalRate(emotion: EmotionMarker): number {
    return 0.9; // Hebrew TTS often needs slightly slower rate
  },
};

// =============================================================================
// FRENCH ADAPTER
// =============================================================================

const frenchAdapter: CulturalAdapter = {
  language: "fr",
  
  adaptHook(intent: string, emotion: EmotionMarker): string {
    // French: Elegant phrasing, art appreciation assumed
    return intent;
  },
  
  adaptObservation(intent: string): string {
    // French: Aesthetic appreciation emphasized
    return intent;
  },
  
  adaptContext(intent: string): string {
    // French: Intellectual depth appreciated
    return intent;
  },
  
  adaptClosing(intent: string): string {
    // French: Poetic, thoughtful
    return intent;
  },
  
  getPauseDuration(type) {
    return type === "short" ? 450 : type === "medium" ? 850 : 1300;
  },
  
  getEmotionalRate(emotion: EmotionMarker): number {
    const rates: Partial<Record<EmotionMarker, number>> = {
      contemplation: 0.88,
      wonder: 0.92,
    };
    return rates[emotion] || 0.95;
  },
};

// =============================================================================
// GERMAN ADAPTER
// =============================================================================

const germanAdapter: CulturalAdapter = {
  language: "de",
  
  adaptHook(intent: string, emotion: EmotionMarker): string {
    // German: Precision, clear structure
    return intent;
  },
  
  adaptObservation(intent: string): string {
    // German: Technical appreciation
    return intent;
  },
  
  adaptContext(intent: string): string {
    // German: Depth and thoroughness valued
    return intent;
  },
  
  adaptClosing(intent: string): string {
    return intent;
  },
  
  getPauseDuration(type) {
    return type === "short" ? 400 : type === "medium" ? 800 : 1200;
  },
  
  getEmotionalRate(emotion: EmotionMarker): number {
    return 0.95;
  },
};

// =============================================================================
// CHINESE ADAPTER
// =============================================================================

const chineseAdapter: CulturalAdapter = {
  language: "zh",
  
  adaptHook(intent: string, emotion: EmotionMarker): string {
    // Chinese: Poetic references, indirect approach
    return intent;
  },
  
  adaptObservation(intent: string): string {
    // Chinese: Aesthetic philosophy
    return intent;
  },
  
  adaptContext(intent: string): string {
    // Chinese: Historical parallels with Chinese history
    return intent;
  },
  
  adaptClosing(intent: string): string {
    // Chinese: Philosophical reflection
    return intent;
  },
  
  getPauseDuration(type) {
    // Chinese: Shorter pauses, different rhythm
    return type === "short" ? 300 : type === "medium" ? 600 : 900;
  },
  
  getEmotionalRate(emotion: EmotionMarker): number {
    return 0.9;
  },
};

// =============================================================================
// JAPANESE ADAPTER
// =============================================================================

const japaneseAdapter: CulturalAdapter = {
  language: "ja",
  
  adaptHook(intent: string, emotion: EmotionMarker): string {
    // Japanese: Subtle suggestion, politeness
    return intent;
  },
  
  adaptObservation(intent: string): string {
    // Japanese: Appreciation of craft and detail
    return intent;
  },
  
  adaptContext(intent: string): string {
    // Japanese: Seasonal and natural references
    return intent;
  },
  
  adaptClosing(intent: string): string {
    // Japanese: Humble, appreciative
    return intent;
  },
  
  getPauseDuration(type) {
    return type === "short" ? 350 : type === "medium" ? 700 : 1000;
  },
  
  getEmotionalRate(emotion: EmotionMarker): number {
    return 0.9;
  },
};

// =============================================================================
// ARABIC ADAPTER
// =============================================================================

const arabicAdapter: CulturalAdapter = {
  language: "ar",
  
  adaptHook(intent: string, emotion: EmotionMarker): string {
    // Arabic: Eloquence valued, hospitality tone
    return intent;
  },
  
  adaptObservation(intent: string): string {
    // Arabic: Rich metaphors
    return intent;
  },
  
  adaptContext(intent: string): string {
    // Arabic: Historical depth, cross-cultural connections
    return intent;
  },
  
  adaptClosing(intent: string): string {
    // Arabic: Generous, blessing-like
    return intent;
  },
  
  getPauseDuration(type) {
    return type === "short" ? 450 : type === "medium" ? 900 : 1400;
  },
  
  getEmotionalRate(emotion: EmotionMarker): number {
    return 0.9;
  },
};

// =============================================================================
// ADAPTER REGISTRY
// =============================================================================

const ADAPTERS: Record<SupportedLanguage, CulturalAdapter> = {
  en: englishAdapter,
  es: spanishAdapter,
  he: hebrewAdapter,
  fr: frenchAdapter,
  de: germanAdapter,
  zh: chineseAdapter,
  ja: japaneseAdapter,
  ar: arabicAdapter,
};

export function getAdapter(language: SupportedLanguage): CulturalAdapter {
  return ADAPTERS[language] || englishAdapter;
}

// =============================================================================
// ADAPTATION SERVICE
// =============================================================================

export interface AdaptationRequest {
  /** The original content (in English or source language) */
  content: NarrationScript;
  /** Target language */
  targetLanguage: SupportedLanguage;
  /** Guide personality to preserve */
  personality: PersonalityTrait[];
  /** Optional: source language if not English */
  sourceLanguage?: SupportedLanguage;
}

export interface AdaptedContent {
  /** Adapted beats with translated intents */
  beats: NarrationBeat[];
  /** Language-specific pacing adjustments */
  pacingMultiplier: number;
  /** Additional SSML hints */
  ssmlHints: string[];
}

/**
 * Adapt narration content for a target language
 * 
 * This would integrate with an LLM in production to:
 * 1. Preserve emotional intent
 * 2. Adapt cultural references
 * 3. Maintain guide personality
 * 4. Adjust sentence structure for natural flow
 */
export async function adaptContent(request: AdaptationRequest): Promise<AdaptedContent> {
  const adapter = getAdapter(request.targetLanguage);
  
  // In production, this would call an LLM with specific prompts
  // For now, we apply cultural adaptations to preserve structure
  
  const adaptedBeats = request.content.beats.map(beat => {
    let adaptedIntent = beat.intent;
    
    // Apply cultural adaptation based on beat type
    switch (beat.type) {
      case "hook":
        adaptedIntent = adapter.adaptHook(beat.intent, beat.emotion);
        break;
      case "observation":
        adaptedIntent = adapter.adaptObservation(beat.intent);
        break;
      case "context":
        adaptedIntent = adapter.adaptContext(beat.intent);
        break;
      case "closing":
        adaptedIntent = adapter.adaptClosing(beat.intent);
        break;
    }
    
    return {
      ...beat,
      intent: adaptedIntent,
    };
  });
  
  // Calculate language-specific pacing
  const emotionalRates = adaptedBeats.map(b => adapter.getEmotionalRate(b.emotion));
  const avgRate = emotionalRates.reduce((a, b) => a + b, 0) / emotionalRates.length;
  
  return {
    beats: adaptedBeats,
    pacingMultiplier: avgRate,
    ssmlHints: [],
  };
}

// =============================================================================
// PERSONALITY PRESERVATION
// =============================================================================

/**
 * Phrases that express personality traits in each language
 */
export const PERSONALITY_EXPRESSIONS: Record<PersonalityTrait, Record<SupportedLanguage, string[]>> = {
  knowledgeable: {
    en: ["Here's something lovely...", "What's special here..."],
    es: ["Hay algo precioso aquí...", "Lo especial aquí es..."],
    he: ["הנה משהו יפה...", "מה שמיוחד כאן..."],
    fr: ["Voici quelque chose de beau...", "Ce qui est spécial ici..."],
    de: ["Hier ist etwas Besonderes...", "Was hier besonders ist..."],
    zh: ["这里有些美好的...", "这里特别的是..."],
    ja: ["素敵なものがあります...", "ここで特別なのは..."],
    ar: ["هناك شيء جميل هنا...", "ما هو مميز هنا..."],
  },
  curious: {
    en: ["I've always wondered...", "What gets me is..."],
    es: ["Siempre me pregunté...", "Lo que me llama es..."],
    he: ["תמיד תהיתי...", "מה שתופס אותי זה..."],
    fr: ["Je me suis toujours demandé...", "Ce qui m'intrigue..."],
    de: ["Ich habe mich immer gefragt...", "Was mich berührt..."],
    zh: ["我一直在想...", "让我着迷的是..."],
    ja: ["いつも不思議に思っていた...", "心に残るのは..."],
    ar: ["لطالما تساءلت...", "ما يأسرني هو..."],
  },
  warm: {
    en: ["Come, look at this...", "You'll love this..."],
    es: ["Ven, mira esto...", "Te va a encantar..."],
    he: ["בוא, תסתכל...", "אתה הולך לאהוב את זה..."],
    fr: ["Venez voir...", "Vous allez adorer..."],
    de: ["Kommen Sie, schauen Sie...", "Das wird Ihnen gefallen..."],
    zh: ["来看看这个...", "你会喜欢的..."],
    ja: ["こちらを見て...", "きっと好きになりますよ..."],
    ar: ["تعال، انظر...", "ستحب هذا..."],
  },
  witty: {
    en: ["Here's a fun one...", "Between us..."],
    es: ["Esta es divertida...", "Entre nosotros..."],
    he: ["הנה משהו כיפי...", "בינינו..."],
    fr: ["En voici une amusante...", "Entre nous..."],
    de: ["Hier kommt was Lustiges...", "Unter uns..."],
    zh: ["有趣的来了...", "咱俩之间说..."],
    ja: ["面白いですよ...", "ここだけの話..."],
    ar: ["إليك واحدة ممتعة...", "بيننا..."],
  },
  poetic: {
    en: ["There's something magical here...", "Like a whisper across time..."],
    es: ["Hay algo mágico aquí...", "Como un susurro del pasado..."],
    he: ["יש כאן משהו קסום...", "כמו לחישה מהעבר..."],
    fr: ["Il y a quelque chose de magique...", "Comme un souffle du passé..."],
    de: ["Etwas Magisches...", "Wie ein Flüstern aus der Zeit..."],
    zh: ["这里有种魔力...", "像是时光的低语..."],
    ja: ["何か魔法のような...", "時の囁きのように..."],
    ar: ["هناك شيء سحري...", "مثل همسة من الماضي..."],
  },
  direct: {
    en: ["Here's the thing:", "Simply put —"],
    es: ["La cosa es:", "En pocas palabras —"],
    he: ["הנה העניין:", "בקצרה —"],
    fr: ["Voilà:", "En bref —"],
    de: ["Die Sache ist:", "Kurz gesagt —"],
    zh: ["事情是这样:", "简单说 —"],
    ja: ["大事なのは:", "つまり —"],
    ar: ["الأمر هو:", "ببساطة —"],
  },
  storyteller: {
    en: ["Let me tell you a story...", "Picture this..."],
    es: ["Déjame contarte...", "Imagina esto..."],
    he: ["תן לי לספר...", "דמיין..."],
    fr: ["Laissez-moi raconter...", "Imaginez..."],
    de: ["Lassen Sie mich erzählen...", "Stellen Sie sich vor..."],
    zh: ["让我讲个故事...", "想象一下..."],
    ja: ["お話しましょう...", "想像してください..."],
    ar: ["دعني أحكي...", "تخيل..."],
  },
  mentor: {
    en: ["Look at this closely...", "Notice this..."],
    es: ["Mira esto de cerca...", "Fíjate en esto..."],
    he: ["תסתכל מקרוב...", "שים לב לזה..."],
    fr: ["Regardez de près...", "Remarquez ceci..."],
    de: ["Schauen Sie genau hin...", "Achten Sie darauf..."],
    zh: ["仔细看...", "注意这个..."],
    ja: ["よく見てください...", "ここに注目..."],
    ar: ["انظر عن قرب...", "لاحظ هذا..."],
  },
};
