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
    en: ["Let me share something fascinating...", "What's remarkable here is..."],
    es: ["Permíteme compartir algo fascinante...", "Lo notable aquí es..."],
    he: ["תן לי לשתף משהו מרתק...", "מה שמדהים כאן זה..."],
    fr: ["Permettez-moi de partager quelque chose de fascinant...", "Ce qui est remarquable ici..."],
    de: ["Lassen Sie mich etwas Faszinierendes teilen...", "Was hier bemerkenswert ist..."],
    zh: ["让我分享一些有趣的事...", "这里值得注意的是..."],
    ja: ["興味深いことをお伝えします...", "ここで注目すべきは..."],
    ar: ["دعني أشاركك شيئًا رائعًا...", "ما هو ملحوظ هنا..."],
  },
  curious: {
    en: ["I've always wondered...", "What intrigues me is..."],
    es: ["Siempre me he preguntado...", "Lo que me intriga es..."],
    he: ["תמיד תהיתי...", "מה שמעניין אותי זה..."],
    fr: ["Je me suis toujours demandé...", "Ce qui m'intrigue..."],
    de: ["Ich habe mich immer gefragt...", "Was mich fasziniert ist..."],
    zh: ["我一直在想...", "让我感兴趣的是..."],
    ja: ["いつも不思議に思っていた...", "興味深いのは..."],
    ar: ["لطالما تساءلت...", "ما يثير فضولي هو..."],
  },
  warm: {
    en: ["Come, let me show you...", "You're going to love this..."],
    es: ["Ven, déjame mostrarte...", "Te va a encantar esto..."],
    he: ["בוא, תן לי להראות לך...", "אתה הולך לאהוב את זה..."],
    fr: ["Venez, laissez-moi vous montrer...", "Vous allez adorer..."],
    de: ["Kommen Sie, lassen Sie mich Ihnen zeigen...", "Das wird Ihnen gefallen..."],
    zh: ["来，让我给你看...", "你会喜欢这个的..."],
    ja: ["こちらへ、お見せしましょう...", "きっと気に入りますよ..."],
    ar: ["تعال، دعني أريك...", "ستحب هذا..."],
  },
  witty: {
    en: ["Here's a fun secret...", "Between you and me..."],
    es: ["Aquí hay un secreto divertido...", "Entre tú y yo..."],
    he: ["הנה סוד כיפי...", "בינינו..."],
    fr: ["Voici un petit secret amusant...", "Entre nous..."],
    de: ["Hier ist ein kleines Geheimnis...", "Unter uns gesagt..."],
    zh: ["这里有个有趣的秘密...", "就你和我之间..."],
    ja: ["面白い秘密があります...", "ここだけの話..."],
    ar: ["إليك سر ممتع...", "بيني وبينك..."],
  },
  poetic: {
    en: ["There's something almost magical...", "Like a whisper across time..."],
    es: ["Hay algo casi mágico...", "Como un susurro a través del tiempo..."],
    he: ["יש משהו כמעט קסום...", "כמו לחישה מעבר לזמן..."],
    fr: ["Il y a quelque chose de presque magique...", "Comme un murmure à travers le temps..."],
    de: ["Da ist etwas fast Magisches...", "Wie ein Flüstern durch die Zeit..."],
    zh: ["有一种近乎神奇的...", "像是穿越时空的低语..."],
    ja: ["何か魔法のような...", "時を超えたささやきのように..."],
    ar: ["هناك شيء يكاد يكون سحريًا...", "مثل همسة عبر الزمن..."],
  },
  direct: {
    en: ["Here's what matters:", "Simply put,"],
    es: ["Lo que importa:", "En pocas palabras,"],
    he: ["הנה מה שחשוב:", "בקצרה,"],
    fr: ["Voici ce qui compte:", "En bref,"],
    de: ["Das Wichtige ist:", "Kurz gesagt,"],
    zh: ["重要的是:", "简单来说,"],
    ja: ["大切なのは:", "簡単に言えば,"],
    ar: ["ما يهم هو:", "ببساطة,"],
  },
  storyteller: {
    en: ["Let me tell you a story...", "Picture this scene..."],
    es: ["Déjame contarte una historia...", "Imagina esta escena..."],
    he: ["תן לי לספר לך סיפור...", "דמיין את הסצנה הזו..."],
    fr: ["Laissez-moi vous raconter une histoire...", "Imaginez cette scène..."],
    de: ["Lassen Sie mich Ihnen eine Geschichte erzählen...", "Stellen Sie sich diese Szene vor..."],
    zh: ["让我给你讲个故事...", "想象这个场景..."],
    ja: ["物語を聞いてください...", "この場面を想像してください..."],
    ar: ["دعني أحكي لك قصة...", "تخيل هذا المشهد..."],
  },
  mentor: {
    en: ["Here's what I want you to see...", "Pay attention to this..."],
    es: ["Esto es lo que quiero que veas...", "Presta atención a esto..."],
    he: ["הנה מה שאני רוצה שתראה...", "שים לב לזה..."],
    fr: ["Voici ce que je veux vous montrer...", "Faites attention à ceci..."],
    de: ["Das möchte ich Ihnen zeigen...", "Achten Sie darauf..."],
    zh: ["这是我想让你看到的...", "请注意这个..."],
    ja: ["これを見てほしい...", "ここに注目してください..."],
    ar: ["هذا ما أريدك أن تراه...", "انتبه لهذا..."],
  },
};
