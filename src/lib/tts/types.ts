/**
 * TTS Provider Types and Interfaces
 * Defines the contract for text-to-speech providers
 */

import type { Language } from "../i18n/languages";

/**
 * Voice gender options
 */
export type VoiceGender = "male" | "female" | "neutral";

/**
 * Voice personality/style
 */
export type VoicePersonality = 
  | "calm"           // Soothing, relaxed
  | "warm"           // Friendly, welcoming
  | "narrator"       // Storyteller, engaging
  | "professional"   // Clear, informative
  | "energetic";     // Enthusiastic, upbeat

/**
 * Voice pacing options (for TTS rate control)
 */
export type TTSPacing = "slow" | "normal" | "fast";

/**
 * A voice profile representing a specific TTS voice
 */
export interface VoiceProfile {
  /** Unique voice identifier (provider-specific) */
  id: string;
  /** Human-readable voice name */
  name: string;
  /** Provider this voice belongs to */
  provider: TTSProviderType;
  /** Supported language */
  language: Language;
  /** Voice gender */
  gender: VoiceGender;
  /** Voice personality/style */
  personality: VoicePersonality;
  /** Description for UI */
  description: string;
  /** Whether this is a premium voice */
  isPremium?: boolean;
  /** Sample audio URL (if available) */
  sampleUrl?: string;
}

/**
 * TTS provider types
 */
export type TTSProviderType = "elevenlabs" | "browser" | "google" | "azure";

/**
 * Guide character types for voice selection
 */
export type GuideCharacterType = "professional" | "storyteller" | "warm" | "enthusiastic";

/**
 * TTS synthesis request
 */
export interface TTSSynthesisRequest {
  /** Text to synthesize */
  text: string;
  /** Target language */
  language: Language;
  /** Voice profile to use (optional, uses default if not specified) */
  voiceId?: string;
  /** Voice personality (used to select voice if voiceId not specified) */
  personality?: VoicePersonality;
  /** Voice gender preference */
  gender?: VoiceGender;
  /** Speaking rate/pacing */
  pacing?: TTSPacing;
  /** Emotional style (for providers that support it) */
  style?: "neutral" | "cheerful" | "sad" | "empathetic";
  /** Request ID for audio continuity */
  requestId?: string;
  /** Previous request ID for continuity */
  previousRequestId?: string;
  /** Guide character for voice selection (e.g., "professional", "storyteller") */
  guideCharacter?: GuideCharacterType;
  /** Whether to apply pronunciation enhancement */
  enhancePronunciation?: boolean;
}

/**
 * TTS synthesis response
 */
export interface TTSSynthesisResponse {
  /** Whether synthesis was successful */
  success: boolean;
  /** Audio data as base64 or URL */
  audio?: string;
  /** Audio format */
  format?: "mp3" | "wav" | "ogg" | "pcm";
  /** Whether audio is a URL or base64 data */
  isUrl?: boolean;
  /** Duration in seconds */
  durationSec?: number;
  /** Request ID for continuity */
  requestId?: string;
  /** Provider used */
  provider: TTSProviderType;
  /** Voice ID used */
  voiceId?: string;
  /** Guide character used (if applicable) */
  guideCharacter?: GuideCharacterType;
  /** Error message if failed */
  error?: string;
}

/**
 * TTS Provider Interface
 */
export interface TTSProvider {
  /** Provider identifier */
  id: TTSProviderType;
  /** Human-readable name */
  name: string;
  /** Whether provider is available (API key configured, etc.) */
  isAvailable(): boolean;
  /** Get available voices for a language */
  getVoices(language: Language): VoiceProfile[];
  /** Get all available voices */
  getAllVoices(): VoiceProfile[];
  /** Synthesize text to speech */
  synthesize(request: TTSSynthesisRequest): Promise<TTSSynthesisResponse>;
  /** Get the default voice for a language */
  getDefaultVoice(language: Language, personality?: VoicePersonality, gender?: VoiceGender): VoiceProfile | null;
}

/**
 * TTS cache entry
 */
export interface TTSCacheEntry {
  /** Cache key (hash of text + voice settings) */
  key: string;
  /** Audio data or URL */
  audio: string;
  /** Audio format */
  format: "mp3" | "wav" | "ogg" | "pcm";
  /** Whether audio is a URL */
  isUrl: boolean;
  /** Duration in seconds */
  durationSec: number;
  /** Creation timestamp */
  createdAt: number;
  /** Expiration timestamp */
  expiresAt: number;
  /** Provider used */
  provider: TTSProviderType;
}

/**
 * Pacing rate multipliers for TTS
 */
export const TTS_PACING_RATES: Record<TTSPacing, number> = {
  slow: 0.8,
  normal: 1.0,
  fast: 1.2,
};

/**
 * Default voice preferences by language
 */
export const DEFAULT_VOICE_PREFERENCES: Record<Language, { personality: VoicePersonality; gender: VoiceGender }> = {
  en: { personality: "warm", gender: "female" },
  es: { personality: "warm", gender: "female" },
  he: { personality: "narrator", gender: "female" },
};
