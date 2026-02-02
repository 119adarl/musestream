/**
 * =============================================================================
 * GUIDE CHARACTER VOICE SYSTEM
 * =============================================================================
 * 
 * Defines distinct guide personalities with matched TTS voice profiles
 * for natural, expressive narration.
 * 
 * Each personality maps to:
 * - A distinct ElevenLabs voiceId
 * - SSML style parameters (rate, pitch, emphasis patterns)
 * - Voice settings (stability, similarity, style)
 * 
 * Personalities:
 * - Warm Companion: Friendly, conversational, like a trusted friend
 * - Professional Docent: Authoritative, educational, measured delivery
 * - Storyteller: Dramatic, expressive, brings art to life
 * - Energetic Friend: Upbeat, engaging, great for kids/groups
 */

import type { VoicePersonality, VoiceGender, VoiceProfile } from "./types";
import type { Language } from "../i18n/languages";

/**
 * Guide character types available to users
 */
export type GuideCharacter = 
  | "warm"           // Warm Companion - soothing, conversational
  | "professional"   // Professional Docent - calm, authoritative
  | "storyteller"    // Storyteller - expressive, vivid
  | "enthusiastic";  // Energetic Friend - upbeat, engaging

/**
 * SSML style configuration for each personality
 */
export interface SSMLStyleConfig {
  /** Speaking rate (0.5 = slow, 1.0 = normal, 1.5 = fast) */
  rate: number;
  /** Pitch adjustment (e.g., "-5%" for lower, "+10%" for higher) */
  pitch: string;
  /** Volume level */
  volume: "soft" | "medium" | "loud";
  /** How much to emphasize artwork titles */
  emphasisLevel: "none" | "reduced" | "moderate" | "strong";
  /** Pause multiplier after sentences (1.0 = normal) */
  pauseMultiplier: number;
  /** Whether to add contemplative pauses */
  addContemplativePauses: boolean;
  /** Words per minute estimate for this style */
  wordsPerMinute: number;
}

/**
 * Guide character metadata for UI display and TTS configuration
 */
export interface GuideCharacterInfo {
  id: GuideCharacter;
  /** Display names by language */
  name: Record<Language, string>;
  /** Descriptions by language */
  description: Record<Language, string>;
  /** Short tagline for compact views */
  tagline: Record<Language, string>;
  /** Emoji representation */
  emoji: string;
  /** Voice personality category */
  voicePersonality: VoicePersonality;
  /** Preferred voice gender */
  preferredGender: VoiceGender;
  /** ElevenLabs voice settings */
  voiceSettings: {
    stability: number;       // 0-1, higher = more consistent
    similarity_boost: number; // 0-1, higher = more similar to original
    style: number;           // 0-1, higher = more expressive
    use_speaker_boost: boolean;
  };
  /** SSML style configuration */
  ssmlStyle: SSMLStyleConfig;
  /** Best for these contexts */
  bestFor: string[];
}

/**
 * Guide character definitions with optimal TTS and SSML settings
 */
export const GUIDE_CHARACTERS: Record<GuideCharacter, GuideCharacterInfo> = {
  // =========================================================================
  // WARM COMPANION (Default)
  // =========================================================================
  warm: {
    id: "warm",
    name: {
      en: "Warm Companion",
      es: "Compañero Cálido",
      he: "מלווה חם",
    },
    tagline: {
      en: "Like a trusted friend",
      es: "Como un amigo de confianza",
      he: "כמו חבר אמין",
    },
    description: {
      en: "Soothing, conversational tone like a trusted friend sharing their favorite places with you. Perfect for a relaxed, personal experience.",
      es: "Tono tranquilizador y conversacional como un amigo de confianza compartiendo sus lugares favoritos contigo.",
      he: "טון מרגיע ושיחתי כמו חבר אמין שמשתף איתך את המקומות האהובים עליו.",
    },
    emoji: "☀️",
    voicePersonality: "warm",
    preferredGender: "female",
    voiceSettings: {
      stability: 0.65,
      similarity_boost: 0.75,
      style: 0.45,
      use_speaker_boost: true,
    },
    ssmlStyle: {
      rate: 0.95,              // Slightly slower for warmth
      pitch: "+2%",            // Slightly higher for friendliness
      volume: "medium",
      emphasisLevel: "moderate",
      pauseMultiplier: 1.1,    // Slightly longer pauses
      addContemplativePauses: true,
      wordsPerMinute: 140,
    },
    bestFor: ["solo visitors", "first-time museumgoers", "relaxed visits"],
  },

  // =========================================================================
  // PROFESSIONAL DOCENT
  // =========================================================================
  professional: {
    id: "professional",
    name: {
      en: "Professional Docent",
      es: "Guía Profesional",
      he: "מדריך מקצועי",
    },
    tagline: {
      en: "Expert & authoritative",
      es: "Experto y autorizado",
      he: "מומחה וסמכותי",
    },
    description: {
      en: "Calm, authoritative narration with clear, measured delivery. Perfect for detailed art historical context and serious study.",
      es: "Narración calmada y autoritativa con una entrega clara y medida. Perfecta para contexto histórico del arte detallado.",
      he: "הקראה רגועה וסמכותית עם משלוח ברור ומדוד. מושלם להקשר היסטורי מפורט של אמנות.",
    },
    emoji: "🎓",
    voicePersonality: "professional",
    preferredGender: "male",
    voiceSettings: {
      stability: 0.80,
      similarity_boost: 0.75,
      style: 0.25, // Less expressive, more consistent
      use_speaker_boost: true,
    },
    ssmlStyle: {
      rate: 0.90,              // Measured, unhurried pace
      pitch: "-3%",            // Slightly lower for authority
      volume: "medium",
      emphasisLevel: "reduced", // Subtle emphasis
      pauseMultiplier: 1.2,    // Longer pauses for clarity
      addContemplativePauses: true,
      wordsPerMinute: 130,
    },
    bestFor: ["art history students", "serious collectors", "in-depth study"],
  },

  // =========================================================================
  // STORYTELLER
  // =========================================================================
  storyteller: {
    id: "storyteller",
    name: {
      en: "The Storyteller",
      es: "El Narrador",
      he: "מספר הסיפורים",
    },
    tagline: {
      en: "Dramatic & expressive",
      es: "Dramático y expresivo",
      he: "דרמטי ואקספרסיבי",
    },
    description: {
      en: "Expressive, vivid delivery that brings art to life with dramatic flair and emotional depth. Every piece becomes a story.",
      es: "Entrega expresiva y vívida que da vida al arte con estilo dramático y profundidad emocional.",
      he: "משלוח אקספרסיבי וחי שמביא את האמנות לחיים עם סגנון דרמטי ועומק רגשי.",
    },
    emoji: "📖",
    voicePersonality: "narrator",
    preferredGender: "female",
    voiceSettings: {
      stability: 0.50,
      similarity_boost: 0.80,
      style: 0.75, // Highly expressive
      use_speaker_boost: true,
    },
    ssmlStyle: {
      rate: 1.0,               // Dynamic pacing varies within narration
      pitch: "0%",             // Natural, varies with emotion
      volume: "medium",
      emphasisLevel: "strong", // Strong emphasis on key moments
      pauseMultiplier: 1.0,    // Natural pauses
      addContemplativePauses: true,
      wordsPerMinute: 150,
    },
    bestFor: ["narrative lovers", "emotional experiences", "memorable visits"],
  },

  // =========================================================================
  // ENERGETIC FRIEND
  // =========================================================================
  enthusiastic: {
    id: "enthusiastic",
    name: {
      en: "Energetic Friend",
      es: "Amigo Energético",
      he: "חבר נמרץ",
    },
    tagline: {
      en: "Fun & engaging",
      es: "Divertido y cautivador",
      he: "כיפי ומעניין",
    },
    description: {
      en: "Upbeat, engaging energy that makes every piece feel like a discovery. Great for kids, families, and groups!",
      es: "Energía animada y cautivadora que hace que cada pieza se sienta como un descubrimiento. ¡Genial para niños y grupos!",
      he: "אנרגיה נמרצת ומושכת שגורמת לכל יצירה להרגיש כמו גילוי. מעולה לילדים וקבוצות!",
    },
    emoji: "⚡",
    voicePersonality: "energetic",
    preferredGender: "male",
    voiceSettings: {
      stability: 0.45,
      similarity_boost: 0.85,
      style: 0.85, // Very expressive and dynamic
      use_speaker_boost: true,
    },
    ssmlStyle: {
      rate: 1.05,              // Slightly faster, energetic
      pitch: "+5%",            // Higher, more excited
      volume: "loud",          // More projection
      emphasisLevel: "strong", // Enthusiastic emphasis
      pauseMultiplier: 0.9,    // Shorter pauses, keep momentum
      addContemplativePauses: false,
      wordsPerMinute: 165,
    },
    bestFor: ["families with kids", "groups", "casual visitors"],
  },
};

/**
 * ElevenLabs voice IDs optimized for each guide character
 * These are specific voices that match each character's personality
 */
export const ENGLISH_GUIDE_VOICES: Record<GuideCharacter, {
  voiceId: string;
  voiceName: string;
  description: string;
}> = {
  professional: {
    voiceId: "pNInz6obpgDQGcFmaJgB", // Adam - calm, deep male voice
    voiceName: "Adam",
    description: "Calm, authoritative male voice perfect for educational content",
  },
  storyteller: {
    voiceId: "jBpfuIE2acCO8z3wKNLl", // Gigi - expressive female narrator
    voiceName: "Gigi",
    description: "Expressive female storyteller with dramatic range",
  },
  warm: {
    voiceId: "21m00Tcm4TlvDq8ikWAM", // Rachel - warm, soothing female voice
    voiceName: "Rachel",
    description: "Warm, friendly female voice ideal for conversational narration",
  },
  enthusiastic: {
    voiceId: "cjVigY5qzO86Huf0OWal", // Eric - energetic male voice
    voiceName: "Eric",
    description: "Energetic, engaging male voice great for dynamic content",
  },
};

/**
 * Get guide character info
 */
export function getGuideCharacter(character: GuideCharacter): GuideCharacterInfo {
  return GUIDE_CHARACTERS[character];
}

/**
 * Get all guide characters for selection UI
 */
export function getAllGuideCharacters(): GuideCharacterInfo[] {
  return Object.values(GUIDE_CHARACTERS);
}

/**
 * Get the optimal voice ID for a guide character
 */
export function getVoiceIdForCharacter(character: GuideCharacter): string {
  return ENGLISH_GUIDE_VOICES[character].voiceId;
}

/**
 * Get voice settings for a guide character
 */
export function getVoiceSettingsForCharacter(character: GuideCharacter): GuideCharacterInfo["voiceSettings"] {
  return GUIDE_CHARACTERS[character].voiceSettings;
}

/**
 * Get SSML style configuration for a guide character
 */
export function getSSMLStyleForCharacter(character: GuideCharacter): SSMLStyleConfig {
  return GUIDE_CHARACTERS[character].ssmlStyle;
}

/**
 * Get the best personality for a given context
 */
export function getRecommendedCharacter(context: {
  isFamily?: boolean;
  isGroup?: boolean;
  isFirstTime?: boolean;
  isExpert?: boolean;
  hasKids?: boolean;
}): GuideCharacter {
  if (context.hasKids || context.isFamily) {
    return "enthusiastic";
  }
  if (context.isExpert) {
    return "professional";
  }
  if (context.isFirstTime) {
    return "warm";
  }
  if (context.isGroup) {
    return "enthusiastic";
  }
  return "warm"; // Default
}

/**
 * Create a VoiceProfile for a guide character
 */
export function createVoiceProfileForCharacter(
  character: GuideCharacter,
  language: Language = "en"
): VoiceProfile {
  const charInfo = GUIDE_CHARACTERS[character];
  const voiceInfo = ENGLISH_GUIDE_VOICES[character];
  
  return {
    id: voiceInfo.voiceId,
    name: voiceInfo.voiceName,
    provider: "elevenlabs",
    language,
    gender: charInfo.preferredGender,
    personality: charInfo.voicePersonality,
    description: voiceInfo.description,
    isPremium: true,
  };
}

/**
 * Get preview sample text for a character (varies by personality)
 */
export function getPreviewTextForCharacter(character: GuideCharacter, language: Language = "en"): string {
  const samples: Record<GuideCharacter, Record<Language, string>> = {
    warm: {
      en: "Come stand with me here for a moment. See how the light catches the brushstrokes? That's what I love about this piece.",
      es: "Ven, quédate aquí conmigo un momento. ¿Ves cómo la luz captura las pinceladas? Eso es lo que me encanta de esta obra.",
      he: "בוא עמוד כאן איתי לרגע. רואה איך האור תופס את משיכות המכחול? זה מה שאני אוהב ביצירה הזו.",
    },
    professional: {
      en: "This work exemplifies the artist's mature period, demonstrating a masterful command of light and shadow. Notice the compositional balance.",
      es: "Esta obra ejemplifica el período maduro del artista, demostrando un dominio magistral de la luz y la sombra.",
      he: "יצירה זו מדגימה את תקופת הבגרות של האמן, ומפגינה שליטה מופתית באור ובצל.",
    },
    storyteller: {
      en: "Picture this: It's 1889, and the artist stands before this very canvas, heart racing, knowing this moment would define everything.",
      es: "Imagina esto: Es 1889, y el artista está frente a este mismo lienzo, con el corazón acelerado, sabiendo que este momento lo definiría todo.",
      he: "דמיין לעצמך: שנת 1889, והאמן עומד מול הקנבס הזה ממש, ליבו פועם, יודע שהרגע הזה יגדיר הכל.",
    },
    enthusiastic: {
      en: "Oh, you're going to love this one! See those colors? The artist basically invented a whole new way of seeing the world. How cool is that?",
      es: "¡Oh, te va a encantar esta! ¿Ves esos colores? El artista básicamente inventó una forma completamente nueva de ver el mundo. ¿Qué genial, no?",
      he: "אוי, אתה הולך לאהוב את זה! רואה את הצבעים האלה? האמן בעצם המציא דרך חדשה לגמרי לראות את העולם. כמה מגניב זה?",
    },
  };
  
  return samples[character][language] || samples[character].en;
}
