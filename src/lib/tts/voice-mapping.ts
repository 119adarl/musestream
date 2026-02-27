/**
 * =============================================================================
 * COMPREHENSIVE MULTI-LANGUAGE VOICE MAPPING
 * =============================================================================
 *
 * Centralizes voice selection across all TTS providers for all 8 supported
 * languages.  Each provider entry maps a Language to a default voice ID,
 * model configuration, and locale code so the provider can synthesize with
 * correct pronunciation.
 *
 * Providers covered:
 *   1. ElevenLabs  — multilingual voices, model_id selection
 *   2. Edge TTS    — Azure-quality neural voices (free)
 *   3. HuggingFace — open-source models
 */

import type { Language } from "../i18n/languages";

// =============================================================================
// TYPES
// =============================================================================

export interface VoiceMapping {
  voiceId: string;
  voiceName: string;
  locale: string;
  gender: "male" | "female" | "neutral";
  provider: "elevenlabs" | "edge" | "huggingface";
}

export interface ProviderLanguageConfig {
  defaultVoice: VoiceMapping;
  alternateVoices: VoiceMapping[];
  modelId?: string;
}

// =============================================================================
// ELEVENLABS VOICE MAPPING
// =============================================================================

/**
 * ElevenLabs multilingual voices work across all languages with the same
 * voice ID — the model_id controls language-aware synthesis.
 */
export const ELEVENLABS_LANGUAGE_CONFIG: Record<Language, ProviderLanguageConfig> = {
  en: {
    defaultVoice: { voiceId: "21m00Tcm4TlvDq8ikWAM", voiceName: "Rachel", locale: "en-US", gender: "female", provider: "elevenlabs" },
    alternateVoices: [
      { voiceId: "ErXwobaYiN019PkySvjV", voiceName: "Antoni", locale: "en-US", gender: "male", provider: "elevenlabs" },
    ],
    modelId: "eleven_turbo_v2_5",
  },
  es: {
    defaultVoice: { voiceId: "21m00Tcm4TlvDq8ikWAM", voiceName: "Rachel", locale: "es-ES", gender: "female", provider: "elevenlabs" },
    alternateVoices: [
      { voiceId: "ErXwobaYiN019PkySvjV", voiceName: "Antoni", locale: "es-ES", gender: "male", provider: "elevenlabs" },
    ],
    modelId: "eleven_multilingual_v2",
  },
  he: {
    defaultVoice: { voiceId: "21m00Tcm4TlvDq8ikWAM", voiceName: "Rachel", locale: "he-IL", gender: "female", provider: "elevenlabs" },
    alternateVoices: [
      { voiceId: "ErXwobaYiN019PkySvjV", voiceName: "Antoni", locale: "he-IL", gender: "male", provider: "elevenlabs" },
    ],
    modelId: "eleven_multilingual_v2",
  },
  fr: {
    defaultVoice: { voiceId: "21m00Tcm4TlvDq8ikWAM", voiceName: "Rachel", locale: "fr-FR", gender: "female", provider: "elevenlabs" },
    alternateVoices: [
      { voiceId: "ErXwobaYiN019PkySvjV", voiceName: "Antoni", locale: "fr-FR", gender: "male", provider: "elevenlabs" },
    ],
    modelId: "eleven_multilingual_v2",
  },
  de: {
    defaultVoice: { voiceId: "21m00Tcm4TlvDq8ikWAM", voiceName: "Rachel", locale: "de-DE", gender: "female", provider: "elevenlabs" },
    alternateVoices: [
      { voiceId: "ErXwobaYiN019PkySvjV", voiceName: "Antoni", locale: "de-DE", gender: "male", provider: "elevenlabs" },
    ],
    modelId: "eleven_multilingual_v2",
  },
  zh: {
    defaultVoice: { voiceId: "21m00Tcm4TlvDq8ikWAM", voiceName: "Rachel", locale: "zh-CN", gender: "female", provider: "elevenlabs" },
    alternateVoices: [
      { voiceId: "ErXwobaYiN019PkySvjV", voiceName: "Antoni", locale: "zh-CN", gender: "male", provider: "elevenlabs" },
    ],
    modelId: "eleven_multilingual_v2",
  },
  ja: {
    defaultVoice: { voiceId: "21m00Tcm4TlvDq8ikWAM", voiceName: "Rachel", locale: "ja-JP", gender: "female", provider: "elevenlabs" },
    alternateVoices: [
      { voiceId: "ErXwobaYiN019PkySvjV", voiceName: "Antoni", locale: "ja-JP", gender: "male", provider: "elevenlabs" },
    ],
    modelId: "eleven_multilingual_v2",
  },
  ar: {
    defaultVoice: { voiceId: "21m00Tcm4TlvDq8ikWAM", voiceName: "Rachel", locale: "ar-SA", gender: "female", provider: "elevenlabs" },
    alternateVoices: [
      { voiceId: "ErXwobaYiN019PkySvjV", voiceName: "Antoni", locale: "ar-SA", gender: "male", provider: "elevenlabs" },
    ],
    modelId: "eleven_multilingual_v2",
  },
};

// =============================================================================
// EDGE TTS VOICE MAPPING
// =============================================================================

export const EDGE_LANGUAGE_CONFIG: Record<Language, ProviderLanguageConfig> = {
  en: {
    defaultVoice: { voiceId: "en-US-AvaMultilingualNeural", voiceName: "Ava", locale: "en-US", gender: "female", provider: "edge" },
    alternateVoices: [
      { voiceId: "en-US-AndrewMultilingualNeural", voiceName: "Andrew", locale: "en-US", gender: "male", provider: "edge" },
      { voiceId: "en-US-AriaNeural", voiceName: "Aria", locale: "en-US", gender: "female", provider: "edge" },
    ],
  },
  es: {
    defaultVoice: { voiceId: "es-ES-ElviraNeural", voiceName: "Elvira", locale: "es-ES", gender: "female", provider: "edge" },
    alternateVoices: [
      { voiceId: "es-ES-AlvaroNeural", voiceName: "Alvaro", locale: "es-ES", gender: "male", provider: "edge" },
    ],
  },
  he: {
    defaultVoice: { voiceId: "he-IL-HilaNeural", voiceName: "Hila", locale: "he-IL", gender: "female", provider: "edge" },
    alternateVoices: [
      { voiceId: "he-IL-AvriNeural", voiceName: "Avri", locale: "he-IL", gender: "male", provider: "edge" },
    ],
  },
  fr: {
    defaultVoice: { voiceId: "fr-FR-DeniseNeural", voiceName: "Denise", locale: "fr-FR", gender: "female", provider: "edge" },
    alternateVoices: [
      { voiceId: "fr-FR-HenriNeural", voiceName: "Henri", locale: "fr-FR", gender: "male", provider: "edge" },
    ],
  },
  de: {
    defaultVoice: { voiceId: "de-DE-KatjaNeural", voiceName: "Katja", locale: "de-DE", gender: "female", provider: "edge" },
    alternateVoices: [
      { voiceId: "de-DE-ConradNeural", voiceName: "Conrad", locale: "de-DE", gender: "male", provider: "edge" },
    ],
  },
  zh: {
    defaultVoice: { voiceId: "zh-CN-XiaoxiaoNeural", voiceName: "Xiaoxiao", locale: "zh-CN", gender: "female", provider: "edge" },
    alternateVoices: [
      { voiceId: "zh-CN-YunxiNeural", voiceName: "Yunxi", locale: "zh-CN", gender: "male", provider: "edge" },
    ],
  },
  ja: {
    defaultVoice: { voiceId: "ja-JP-NanamiNeural", voiceName: "Nanami", locale: "ja-JP", gender: "female", provider: "edge" },
    alternateVoices: [
      { voiceId: "ja-JP-KeitaNeural", voiceName: "Keita", locale: "ja-JP", gender: "male", provider: "edge" },
    ],
  },
  ar: {
    defaultVoice: { voiceId: "ar-SA-ZariyahNeural", voiceName: "Zariyah", locale: "ar-SA", gender: "female", provider: "edge" },
    alternateVoices: [
      { voiceId: "ar-SA-HamedNeural", voiceName: "Hamed", locale: "ar-SA", gender: "male", provider: "edge" },
    ],
  },
};

// =============================================================================
// UTILITY FUNCTIONS
// =============================================================================

/**
 * Get the best available voice mapping for a language across all providers.
 * Priority: ElevenLabs > Edge TTS > HuggingFace
 */
export function getVoiceForLanguage(
  language: Language,
  provider: "elevenlabs" | "edge" | "huggingface" = "edge",
  gender?: "male" | "female",
): VoiceMapping {
  const config = provider === "elevenlabs"
    ? ELEVENLABS_LANGUAGE_CONFIG[language]
    : EDGE_LANGUAGE_CONFIG[language];

  if (gender && gender !== config.defaultVoice.gender) {
    const alt = config.alternateVoices.find(v => v.gender === gender);
    if (alt) return alt;
  }

  return config.defaultVoice;
}

/**
 * Get the ElevenLabs model_id for a language.
 * English uses turbo for speed; all other languages use multilingual_v2.
 */
export function getElevenLabsModelForLanguage(language: Language): string {
  return ELEVENLABS_LANGUAGE_CONFIG[language].modelId || "eleven_multilingual_v2";
}

/**
 * Check that a valid voice exists for every supported language + provider combo.
 * Used in tests to guarantee no silent tours.
 */
export function validateAllLanguageVoices(): {
  valid: boolean;
  missing: { language: Language; provider: string }[];
} {
  const missing: { language: Language; provider: string }[] = [];
  const languages: Language[] = ["en", "es", "he", "fr", "de", "zh", "ja", "ar"];

  for (const lang of languages) {
    if (!ELEVENLABS_LANGUAGE_CONFIG[lang]?.defaultVoice?.voiceId) {
      missing.push({ language: lang, provider: "elevenlabs" });
    }
    if (!EDGE_LANGUAGE_CONFIG[lang]?.defaultVoice?.voiceId) {
      missing.push({ language: lang, provider: "edge" });
    }
  }

  return { valid: missing.length === 0, missing };
}

/**
 * Get the locale string for a language (used by TTS providers for pronunciation).
 */
export function getLocaleForLanguage(language: Language): string {
  return EDGE_LANGUAGE_CONFIG[language]?.defaultVoice?.locale || `${language}-${language.toUpperCase()}`;
}
