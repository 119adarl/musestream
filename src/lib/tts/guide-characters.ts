/**
 * Guide Character Voice System
 * 
 * Defines distinct guide personalities with matched TTS voice profiles
 * for natural, expressive English narration.
 */

import type { VoicePersonality, VoiceGender, VoiceProfile } from "./types";
import type { Language } from "../i18n/languages";

/**
 * Guide character types available to users
 */
export type GuideCharacter = 
  | "professional"   // Calm, authoritative narration
  | "storyteller"    // Expressive, vivid delivery
  | "warm"           // Soothing, conversational tone
  | "enthusiastic";  // Upbeat, engaging energy

/**
 * Guide character metadata for UI display
 */
export interface GuideCharacterInfo {
  id: GuideCharacter;
  name: Record<Language, string>;
  description: Record<Language, string>;
  emoji: string;
  voicePersonality: VoicePersonality;
  preferredGender: VoiceGender;
  /** ElevenLabs voice settings */
  voiceSettings: {
    stability: number;       // 0-1, higher = more consistent
    similarity_boost: number; // 0-1, higher = more similar to original
    style: number;           // 0-1, higher = more expressive
    use_speaker_boost: boolean;
  };
}

/**
 * Guide character definitions with optimal TTS settings
 */
export const GUIDE_CHARACTERS: Record<GuideCharacter, GuideCharacterInfo> = {
  professional: {
    id: "professional",
    name: {
      en: "Professional Guide",
      es: "Guía Profesional",
      he: "מדריך מקצועי",
    },
    description: {
      en: "Calm, authoritative narration with clear, measured delivery. Perfect for detailed art historical context.",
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
  },
  storyteller: {
    id: "storyteller",
    name: {
      en: "The Storyteller",
      es: "El Narrador",
      he: "מספר הסיפורים",
    },
    description: {
      en: "Expressive, vivid delivery that brings art to life with dramatic flair and emotional depth.",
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
  },
  warm: {
    id: "warm",
    name: {
      en: "Warm Companion",
      es: "Compañero Cálido",
      he: "מלווה חם",
    },
    description: {
      en: "Soothing, conversational tone like a trusted friend sharing their favorite places with you.",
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
  },
  enthusiastic: {
    id: "enthusiastic",
    name: {
      en: "Enthusiastic Guide",
      es: "Guía Entusiasta",
      he: "מדריך נלהב",
    },
    description: {
      en: "Upbeat, engaging energy that makes every piece feel like a discovery. Great for kids and groups!",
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
