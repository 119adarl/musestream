/**
 * TTS Provider Types and Interfaces
 * Defines the contract for text-to-speech providers
 * 
 * ============================================================================
 * CRITICAL RULE: Neural TTS Only - Browser/OS Default Voices FORBIDDEN
 * ============================================================================
 * 
 * The TTS engine MUST be:
 *   1. NEURAL - Not concatenative or formant-based synthesis
 *   2. CLOUD-BASED or HIGH-QUALITY LOCAL - No browser defaults
 *   3. EXPLICITLY NAMED IN CODE - Every voice must be traceable
 * 
 * APPROVED TTS PROVIDERS (explicitly named):
 *   - ElevenLabs (primary): Neural, cloud-based, high quality
 *   - Google Cloud TTS (WaveNet/Neural2): Neural, cloud-based
 *   - Azure Cognitive Services (Neural): Neural, cloud-based
 *   - Amazon Polly (Neural): Neural, cloud-based
 *   - OpenAI TTS: Neural, cloud-based
 * 
 * FORBIDDEN:
 *   - window.speechSynthesis (browser default)
 *   - SpeechSynthesisUtterance (Web Speech API)
 *   - OS system voices (macOS Say, Windows SAPI, etc.)
 *   - Any voice not explicitly identified by name/ID
 *   - Fallback to browser TTS under ANY circumstances
 * 
 * If neural TTS is unavailable, the system MUST:
 *   - Display a clear error message
 *   - Offer text-only mode as alternative
 *   - NEVER silently fall back to browser voices
 * 
 * Detection: If speechSynthesis or SpeechSynthesisUtterance is detected
 * in TTS playback code, it MUST be replaced or blocked.
 * 
 * Violation = degraded user experience = unacceptable.
 */

import type { Language, FullLanguageRecord } from "../i18n/languages";
import { langRecord, getLocalizedTemplate } from "../i18n/languages";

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
 * 
 * APPROVED NEURAL PROVIDERS:
 *   - elevenlabs: Primary provider, highest quality
 *   - google: Google Cloud TTS (WaveNet/Neural2)
 *   - azure: Azure Cognitive Services (Neural voices)
 *   - openai: OpenAI TTS
 *   - amazon: Amazon Polly (Neural voices)
 * 
 * NOTE: "browser" was removed — Web Speech API is FORBIDDEN and deleted.
 */
export type TTSProviderType = "elevenlabs" | "edge" | "google" | "azure" | "openai" | "amazon" | "huggingface";

/**
 * All TTSProviderType values are approved neural providers.
 * "browser" was removed from the type system entirely.
 */
export type ApprovedTTSProviderType = TTSProviderType;

/**
 * List of approved neural TTS providers.
 * Any provider not in this list should trigger an error.
 */
export const APPROVED_TTS_PROVIDERS: ApprovedTTSProviderType[] = [
  "elevenlabs",
  "huggingface",
  "edge",
  "google", 
  "azure",
  "openai",
  "amazon",
];

/**
 * Check if a provider is approved (neural, not browser default).
 */
export function isApprovedTTSProvider(provider: TTSProviderType): provider is ApprovedTTSProviderType {
  return APPROVED_TTS_PROVIDERS.includes(provider as ApprovedTTSProviderType);
}

/**
 * FORBIDDEN TTS providers — browser/OS voices were deleted from the codebase.
 * This list is kept for audit logging only; no forbidden provider can be instantiated.
 */
export const FORBIDDEN_TTS_PROVIDERS: string[] = ["browser"];

/**
 * Check if a provider string is forbidden (audit/logging only).
 */
export function isForbiddenTTSProvider(provider: string): boolean {
  return FORBIDDEN_TTS_PROVIDERS.includes(provider);
}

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
  /** Narrative phase for expressive voice modulation */
  narrativePhase?: "orientation" | "rising" | "climax" | "reflection";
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
 * TTS Provider Interface (Legacy)
 * @deprecated Use NeuralTTSProvider for new implementations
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

// =============================================================================
// NEW NEURAL TTS PROVIDER INTERFACE
// =============================================================================

/**
 * Voice info returned by listVoices()
 */
export interface NeuralVoiceInfo {
  /** Unique voice ID (provider-specific) */
  voiceId: string;
  /** Human-readable voice name */
  name: string;
  /** Language code (e.g., "en-US", "es-ES", "he-IL") */
  languageCode: string;
  /** Gender */
  gender: "male" | "female" | "neutral";
  /** Voice style/personality */
  style?: string;
  /** Sample rate (e.g., 22050, 44100) */
  sampleRate: number;
  /** Whether this is a premium/neural voice */
  isNeural: boolean;
  /** Preview audio URL (if available) */
  previewUrl?: string;
}

/**
 * Synthesis result from synthesizeSSML()
 */
export interface SynthesisResult {
  /** Audio data as base64-encoded string */
  audioBase64?: string;
  /** Audio data as Buffer (Node.js) */
  audioBuffer?: Buffer;
  /** Audio URL (if provider returns URL instead of data) */
  audioUrl?: string;
  /** Audio format */
  format: "mp3" | "wav" | "ogg" | "opus";
  /** Sample rate in Hz */
  sampleRate: number;
  /** Duration in seconds */
  durationSec: number;
  /** Voice ID used */
  voiceId: string;
  /** Whether result was from cache */
  cached: boolean;
  /** Cache key used (for debugging) */
  cacheKey?: string;
}

/**
 * NEW Neural TTS Provider Interface
 * 
 * Standard interface for all neural TTS providers.
 * Supports SSML, voice listing, and caching.
 */
export interface NeuralTTSProvider {
  /** Provider identifier */
  readonly providerId: ApprovedTTSProviderType;
  
  /** Human-readable provider name */
  readonly providerName: string;
  
  /** Whether this provider supports SSML input */
  readonly supportsSSML: boolean;
  
  /** Default sample rate for this provider */
  readonly defaultSampleRate: number;
  
  /** Supported audio formats */
  readonly supportedFormats: ("mp3" | "wav" | "ogg" | "opus")[];
  
  /**
   * Check if provider is available (API key configured, etc.)
   */
  isAvailable(): boolean;
  
  /**
   * List available voices, optionally filtered by language
   * @param languageCode Optional language code to filter (e.g., "en", "en-US")
   */
  listVoices(languageCode?: string): Promise<NeuralVoiceInfo[]>;
  
  /**
   * Synthesize text or SSML to audio
   * @param text Plain text or SSML markup
   * @param voiceId Voice ID to use
   * @param options Optional synthesis options
   * @returns Audio data or URL
   */
  synthesizeSSML(
    text: string,
    voiceId: string,
    options?: {
      /** Whether input is SSML (provider will check supportsSSML) */
      isSSML?: boolean;
      /** Output format (default: mp3) */
      format?: "mp3" | "wav" | "ogg" | "opus";
      /** Speaking rate multiplier (0.5 - 2.0, default: 1.0) */
      rate?: number;
      /** Pitch adjustment (-20 to 20 semitones, default: 0) */
      pitch?: number;
      /** Volume adjustment (0.0 - 1.0, default: 1.0) */
      volume?: number;
    }
  ): Promise<SynthesisResult>;
  
  /**
   * Get provider info for dev banner
   */
  getProviderInfo(): {
    providerId: string;
    providerName: string;
    supportsSSML: boolean;
    sampleRate: number;
    isAvailable: boolean;
  };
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
export const DEFAULT_VOICE_PREFERENCES: FullLanguageRecord<{ personality: VoicePersonality; gender: VoiceGender }> = langRecord({
  en: { personality: "warm", gender: "female" },
  es: { personality: "warm", gender: "female" },
  he: { personality: "narrator", gender: "female" },
  fr: { personality: "warm", gender: "female" },
  de: { personality: "professional", gender: "female" },
  zh: { personality: "warm", gender: "female" },
  ja: { personality: "calm", gender: "female" },
  ar: { personality: "warm", gender: "female" },
});
