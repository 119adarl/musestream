/**
 * =============================================================================
 * GUIDE CHARACTER VOICE SYSTEM — Expressive Voice Personas
 * =============================================================================
 *
 * Each persona is tuned for **maximum expressiveness** with ElevenLabs neural
 * voices.  Voice settings favour low stability / high style so the TTS engine
 * has room to modulate naturally across narrative phases (orientation → rising
 * → climax → reflection).
 *
 * Core Personas:
 *   1. Storyteller   — dramatic, emotionally vivid, brings art to life
 *   2. Expert Docent  — authoritative yet warm, measured delivery
 *   3. Casual Companion — conversational, like a trusted friend
 *   4. Energetic Friend — upbeat, engaging, great for kids/groups
 *
 * Per-phase modulation (`getPhaseVoiceModulation`):
 *   The voice settings shift automatically depending on narrative phase so that
 *   a single tour never sounds monotone.  E.g. the Storyteller lowers stability
 *   and raises style at the "climax" phase for maximum drama.
 */

import type { VoicePersonality, VoiceGender, VoiceProfile } from "./types";
import type { Language } from "../i18n/languages";

// =============================================================================
// NARRATIVE PHASE MODULATION
// =============================================================================

/** Narrative phases used by the tour planner */
export type NarrativePhase = "orientation" | "rising" | "climax" | "reflection";

/**
 * Per-phase delta applied on top of a character's base voice settings.
 * Positive values increase, negative decrease.  Clamped to [0,1] at runtime.
 */
export interface PhaseVoiceDelta {
  stabilityDelta: number;
  styleDelta: number;
  rateDelta: number;       // multiplied onto base rate
  pitchDelta: string;      // e.g. "+2%"
  pauseMultiplierDelta: number;
}

/**
 * Get per-phase voice modulation for a guide character.
 *
 * This is the key expressiveness lever — it ensures the voice **changes** as
 * the narrative progresses rather than staying flat.
 */
export function getPhaseVoiceModulation(
  character: GuideCharacter,
  phase: NarrativePhase,
): PhaseVoiceDelta {
  const MODULATIONS: Record<GuideCharacter, Record<NarrativePhase, PhaseVoiceDelta>> = {
    storyteller: {
      orientation: { stabilityDelta: +0.05, styleDelta: -0.05, rateDelta: -0.03, pitchDelta: "+0%", pauseMultiplierDelta: +0.1 },
      rising:      { stabilityDelta: -0.08, styleDelta: +0.10, rateDelta: +0.02, pitchDelta: "+3%", pauseMultiplierDelta: -0.1 },
      climax:      { stabilityDelta: -0.15, styleDelta: +0.15, rateDelta: +0.04, pitchDelta: "+5%", pauseMultiplierDelta: -0.2 },
      reflection:  { stabilityDelta: +0.10, styleDelta: -0.05, rateDelta: -0.05, pitchDelta: "-2%", pauseMultiplierDelta: +0.3 },
    },
    professional: {
      orientation: { stabilityDelta: +0.03, styleDelta: +0.00, rateDelta: +0.00, pitchDelta: "+0%", pauseMultiplierDelta: 0 },
      rising:      { stabilityDelta: -0.03, styleDelta: +0.05, rateDelta: +0.01, pitchDelta: "+1%", pauseMultiplierDelta: -0.05 },
      climax:      { stabilityDelta: -0.06, styleDelta: +0.10, rateDelta: +0.02, pitchDelta: "+2%", pauseMultiplierDelta: -0.1 },
      reflection:  { stabilityDelta: +0.05, styleDelta: -0.03, rateDelta: -0.03, pitchDelta: "-1%", pauseMultiplierDelta: +0.15 },
    },
    warm: {
      orientation: { stabilityDelta: +0.02, styleDelta: +0.03, rateDelta: -0.02, pitchDelta: "+1%", pauseMultiplierDelta: +0.05 },
      rising:      { stabilityDelta: -0.05, styleDelta: +0.08, rateDelta: +0.01, pitchDelta: "+2%", pauseMultiplierDelta: -0.05 },
      climax:      { stabilityDelta: -0.10, styleDelta: +0.12, rateDelta: +0.03, pitchDelta: "+3%", pauseMultiplierDelta: -0.1 },
      reflection:  { stabilityDelta: +0.08, styleDelta: -0.04, rateDelta: -0.04, pitchDelta: "-1%", pauseMultiplierDelta: +0.2 },
    },
    enthusiastic: {
      orientation: { stabilityDelta: 0, styleDelta: +0.02, rateDelta: +0.00, pitchDelta: "+1%", pauseMultiplierDelta: 0 },
      rising:      { stabilityDelta: -0.05, styleDelta: +0.08, rateDelta: +0.03, pitchDelta: "+4%", pauseMultiplierDelta: -0.1 },
      climax:      { stabilityDelta: -0.10, styleDelta: +0.12, rateDelta: +0.05, pitchDelta: "+6%", pauseMultiplierDelta: -0.15 },
      reflection:  { stabilityDelta: +0.05, styleDelta: -0.05, rateDelta: -0.04, pitchDelta: "-2%", pauseMultiplierDelta: +0.1 },
    },
  };
  return MODULATIONS[character][phase];
}

/**
 * Apply a PhaseVoiceDelta to base voice settings, returning concrete values.
 */
export function applyPhaseModulation(
  base: GuideCharacterInfo["voiceSettings"],
  baseSSML: SSMLStyleConfig,
  delta: PhaseVoiceDelta,
): { voiceSettings: GuideCharacterInfo["voiceSettings"]; ssmlStyle: SSMLStyleConfig } {
  const clamp = (v: number, lo = 0, hi = 1) => Math.max(lo, Math.min(hi, v));
  return {
    voiceSettings: {
      stability: clamp(base.stability + delta.stabilityDelta),
      similarity_boost: base.similarity_boost,
      style: clamp(base.style + delta.styleDelta),
      use_speaker_boost: base.use_speaker_boost,
    },
    ssmlStyle: {
      ...baseSSML,
      rate: +(baseSSML.rate + delta.rateDelta).toFixed(3),
      pitch: delta.pitchDelta, // override — caller can merge if needed
      pauseMultiplier: +(baseSSML.pauseMultiplier + delta.pauseMultiplierDelta).toFixed(2),
    },
  };
}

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
 * Guide character definitions with EXPRESSIVE TTS settings.
 *
 * Compared to the previous "safe" configuration:
 *   • stability is LOWER → allows natural pitch/cadence variation
 *   • style is HIGHER → the ElevenLabs engine uses more expressive prosody
 *   • pause multipliers are tuned per persona so each one *feels* different
 *
 * Combined with per-phase modulation (`getPhaseVoiceModulation`), this
 * ensures no tour ever sounds monotone.
 */
export const GUIDE_CHARACTERS: Record<GuideCharacter, GuideCharacterInfo> = {
  // =========================================================================
  // CASUAL COMPANION (Default) — conversational, warm, a trusted friend
  // =========================================================================
  warm: {
    id: "warm",
    name: {
      en: "Casual Companion",
      es: "Compañero Casual",
      he: "מלווה ידידותי",
    },
    tagline: {
      en: "Like a trusted friend",
      es: "Como un amigo de confianza",
      he: "כמו חבר אמין",
    },
    description: {
      en: "Relaxed, conversational tone — like a close friend sharing their favourite places with you. Natural laughs, small asides, personal warmth.",
      es: "Tono relajado y conversacional — como un amigo cercano compartiendo sus lugares favoritos contigo.",
      he: "טון רגוע ושיחתי — כמו חבר קרוב שמשתף איתך את המקומות האהובים עליו.",
    },
    emoji: "☀️",
    voicePersonality: "warm",
    preferredGender: "female",
    voiceSettings: {
      stability: 0.52,         // ↓ from 0.70 — allow natural variation
      similarity_boost: 0.75,
      style: 0.65,             // ↑ from 0.50 — more lively intonation
      use_speaker_boost: true,
    },
    ssmlStyle: {
      rate: 0.87,              // Unhurried, gentle pace
      pitch: "+2%",            // Slightly higher for friendliness
      volume: "medium",
      emphasisLevel: "moderate",
      pauseMultiplier: 1.4,    // Generous pauses — let thoughts land
      addContemplativePauses: true,
      wordsPerMinute: 125,     // Slower, more intimate
    },
    bestFor: ["solo visitors", "first-time museumgoers", "relaxed visits"],
  },

  // =========================================================================
  // EXPERT DOCENT — authoritative yet warm, measured delivery
  // =========================================================================
  professional: {
    id: "professional",
    name: {
      en: "Expert Docent",
      es: "Docente Experto",
      he: "מדריך מומחה",
    },
    tagline: {
      en: "Authoritative & insightful",
      es: "Experto y perspicaz",
      he: "סמכותי ומעמיק",
    },
    description: {
      en: "Clear, measured delivery that conveys deep knowledge without being dry. Subtle emphasis reveals hidden connections; contemplative pauses invite you to look closer.",
      es: "Narración clara y medida que transmite conocimiento profundo sin ser aburrida.",
      he: "הקראה ברורה ומדודה שמעבירה ידע עמוק מבלי להיות יבשה.",
    },
    emoji: "🎓",
    voicePersonality: "professional",
    preferredGender: "male",
    voiceSettings: {
      stability: 0.62,         // ↓ from 0.82 — less robotic, still composed
      similarity_boost: 0.75,
      style: 0.48,             // ↑ from 0.30 — warmer authority
      use_speaker_boost: true,
    },
    ssmlStyle: {
      rate: 0.84,              // Measured, deeply unhurried
      pitch: "-3%",            // Slightly lower for authority
      volume: "medium",
      emphasisLevel: "moderate", // ↑ from "reduced" — subtle but present
      pauseMultiplier: 1.5,    // Generous pauses for reflection
      addContemplativePauses: true,
      wordsPerMinute: 118,     // Slower, more thoughtful
    },
    bestFor: ["art history students", "serious collectors", "in-depth study"],
  },

  // =========================================================================
  // THE STORYTELLER — dramatic, emotionally vivid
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
      en: "Every artwork becomes a story. Dramatic tension, emotional peaks, whispered revelations — this voice paints pictures with words.",
      es: "Cada obra se convierte en una historia. Tensión dramática, picos emocionales, revelaciones susurradas.",
      he: "כל יצירה הופכת לסיפור. מתח דרמטי, שיאים רגשיים, גילויים לחושים.",
    },
    emoji: "📖",
    voicePersonality: "narrator",
    preferredGender: "female",
    voiceSettings: {
      stability: 0.38,         // ↓ from 0.55 — maximum expressive range
      similarity_boost: 0.80,
      style: 0.88,             // ↑ from 0.75 — peak expressiveness
      use_speaker_boost: true,
    },
    ssmlStyle: {
      rate: 0.90,              // Drama needs room to breathe
      pitch: "0%",             // Natural, varies with emotion
      volume: "medium",
      emphasisLevel: "strong", // Strong emphasis on key moments
      pauseMultiplier: 1.35,   // Dramatic pauses between beats
      addContemplativePauses: true,
      wordsPerMinute: 132,     // Let drama build
    },
    bestFor: ["narrative lovers", "emotional experiences", "memorable visits"],
  },

  // =========================================================================
  // ENERGETIC FRIEND — upbeat, great for families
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
      en: "Upbeat energy that makes every piece feel like a discovery. Infectious enthusiasm, playful questions, genuine excitement.",
      es: "Energía animada que hace que cada pieza se sienta como un descubrimiento.",
      he: "אנרגיה שגורמת לכל יצירה להרגיש כמו גילוי. התלהבות מדבקת ושאלות משחקיות.",
    },
    emoji: "⚡",
    voicePersonality: "energetic",
    preferredGender: "male",
    voiceSettings: {
      stability: 0.38,         // ↓ from 0.50 — dynamic, unpredictable
      similarity_boost: 0.85,
      style: 0.90,             // ↑ from 0.80 — maximum energy
      use_speaker_boost: true,
    },
    ssmlStyle: {
      rate: 0.95,              // Energetic but not rushed
      pitch: "+5%",            // Higher, more excited
      volume: "loud",          // More projection
      emphasisLevel: "strong", // Enthusiastic emphasis
      pauseMultiplier: 1.1,    // Brief pauses — keep energy but breathe
      addContemplativePauses: false,
      wordsPerMinute: 148,     // Lively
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
 * Get preview sample text for a character (varies by personality).
 * These samples are designed to SHOW the persona's voice:
 *   - Storyteller: dramatic scene, emotional peaks
 *   - Expert Docent: insight + pause + reveal
 *   - Casual Companion: chatty, personal asides
 *   - Energetic Friend: exclamatory, questions
 */
export function getPreviewTextForCharacter(character: GuideCharacter, language: Language = "en"): string {
  const samples: Record<GuideCharacter, Record<Language, string>> = {
    warm: {
      en: "Stand here with me a moment... See that light on the brushstrokes? That's what I love about this one. It's like the painting is still warm.",
      es: "Quédate aquí conmigo un momento... ¿Ves esa luz en las pinceladas? Eso es lo que me encanta. Es como si el cuadro aún estuviera cálido.",
      he: "עמוד כאן איתי רגע... רואה את האור על המכחול? זה מה שאני אוהב כאן. כאילו הציור עדיין חם.",
    },
    professional: {
      en: "Notice the composition here. The artist breaks every rule of the academy... deliberately. That diagonal? It pulls your eye exactly where he wants it. Masterful.",
      es: "Fíjate en la composición. El artista rompe todas las reglas de la academia... deliberadamente. Esa diagonal te lleva exactamente donde él quiere. Magistral.",
      he: "שים לב לקומפוזיציה כאן. האמן שובר כל כלל של האקדמיה... בכוונה. האלכסון הזה? הוא מושך את העין בדיוק לאן שהוא רוצה. מופתי.",
    },
    storyteller: {
      en: "It's 1889. The artist stands right here... heart racing, hands trembling. One brushstroke. Then another. He doesn't know it yet, but this moment... will change everything.",
      es: "Es 1889. El artista está justo aquí... corazón acelerado, manos temblando. Una pincelada. Luego otra. No lo sabe aún, pero este momento... lo cambiará todo.",
      he: "שנת 1889. האמן עומד ממש כאן... ליבו דוהר, ידיו רועדות. משיכת מכחול אחת. ואז עוד אחת. הוא עדיין לא יודע, אבל הרגע הזה... ישנה הכל.",
    },
    enthusiastic: {
      en: "Oh, you have to see this! Look at those colours — the artist literally invented a whole new way of seeing the world. How amazing is that? I get chills every time!",
      es: "¡Tienes que ver esto! Mira esos colores — el artista literalmente inventó una nueva forma de ver el mundo. ¿No es increíble? ¡Me emociona cada vez!",
      he: "אתה חייב לראות את זה! תסתכל על הצבעים — האמן ממש המציא דרך חדשה לראות את העולם. כמה מדהים זה? אני מתרגש כל פעם!",
    },
  };

  return samples[character][language] || samples[character].en;
}

/**
 * Get voice settings for a specific character + narrative phase combination.
 * This is the primary entry point for the scriptwriter/TTS pipeline to get
 * phase-appropriate expressive settings.
 */
export function getExpressiveSettings(
  character: GuideCharacter,
  phase: NarrativePhase,
): { voiceSettings: GuideCharacterInfo["voiceSettings"]; ssmlStyle: SSMLStyleConfig } {
  const info = GUIDE_CHARACTERS[character];
  const delta = getPhaseVoiceModulation(character, phase);
  return applyPhaseModulation(info.voiceSettings, info.ssmlStyle, delta);
}
