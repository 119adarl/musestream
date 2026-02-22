/**
 * =============================================================================
 * ELEVENLABS NEURAL TTS PROVIDER
 * =============================================================================
 * 
 * High-quality neural TTS provider using ElevenLabs API.
 * Implements the new NeuralTTSProvider interface.
 * 
 * Features:
 * - Neural voice synthesis (not concatenative)
 * - SSML support (limited - ElevenLabs uses custom markup)
 * - Audio caching per (textHash, voiceId)
 * - Voice listing from API
 * - Configurable rate, pitch, volume
 * 
 * Requires: ELEVENLABS_API_KEY environment variable
 */

import type {
  NeuralTTSProvider,
  NeuralVoiceInfo,
  SynthesisResult,
  ApprovedTTSProviderType,
} from "./types";
import { audioCache, generateCacheKey } from "./audio-cache";
import { env } from "@/lib/env";

// =============================================================================
// CONFIGURATION
// =============================================================================

const ELEVENLABS_API_URL = "https://api.elevenlabs.io/v1";

/** ElevenLabs model IDs */
const MODELS = {
  /** Multilingual v2 - best quality, supports 29 languages */
  MULTILINGUAL_V2: "eleven_multilingual_v2",
  /** Turbo v2.5 - faster, English optimized */
  TURBO_V2_5: "eleven_turbo_v2_5",
  /** Flash v2.5 - ultra-fast for real-time */
  FLASH_V2_5: "eleven_flash_v2_5",
} as const;

/** Output format configurations */
const OUTPUT_FORMATS = {
  mp3: { format: "mp3_44100_128", sampleRate: 44100 },
  wav: { format: "pcm_44100", sampleRate: 44100 },
  ogg: { format: "ogg_opus", sampleRate: 48000 },
  opus: { format: "ogg_opus", sampleRate: 48000 },
} as const;

/** Default voice settings */
const DEFAULT_VOICE_SETTINGS = {
  stability: 0.65,
  similarity_boost: 0.75,
  style: 0.45,
  use_speaker_boost: true,
};

// =============================================================================
// TYPES
// =============================================================================

interface ElevenLabsVoice {
  voice_id: string;
  name: string;
  category?: string;
  labels?: {
    accent?: string;
    description?: string;
    age?: string;
    gender?: string;
    use_case?: string;
  };
  preview_url?: string;
  available_for_tiers?: string[];
  settings?: {
    stability: number;
    similarity_boost: number;
    style?: number;
    use_speaker_boost?: boolean;
  };
}

interface ElevenLabsVoicesResponse {
  voices: ElevenLabsVoice[];
}

// =============================================================================
// HELPER FUNCTIONS
// =============================================================================

/**
 * Convert ElevenLabs voice to NeuralVoiceInfo
 */
function toNeuralVoiceInfo(voice: ElevenLabsVoice): NeuralVoiceInfo {
  const gender = voice.labels?.gender?.toLowerCase() || "neutral";
  
  return {
    voiceId: voice.voice_id,
    name: voice.name,
    languageCode: "en-US", // ElevenLabs voices are multilingual
    gender: gender === "male" ? "male" : gender === "female" ? "female" : "neutral",
    style: voice.labels?.use_case || voice.labels?.description || "general",
    sampleRate: 44100,
    isNeural: true,
    previewUrl: voice.preview_url,
  };
}

/**
 * Estimate audio duration from text
 */
function estimateDuration(text: string, rate: number = 1.0): number {
  const wordCount = text.split(/\s+/).filter(w => w.length > 0).length;
  const wordsPerSecond = (150 / 60) * rate; // ~150 WPM at normal rate
  return Math.ceil(wordCount / wordsPerSecond);
}

/**
 * Strip SSML tags for ElevenLabs (which uses its own markup)
 */
function stripSSML(text: string): string {
  // Remove <speak> wrapper
  let cleaned = text.replace(/<\/?speak>/g, "");
  
  // Convert <break time="..."/> to ellipses for pauses
  // ElevenLabs respects ellipses — more dots = longer pause
  cleaned = cleaned.replace(/<break\s+time="(\d+)(ms|s)"\s*\/?>/g, (_, time, unit) => {
    const ms = unit === "s" ? parseInt(time) * 1000 : parseInt(time);
    if (ms < 200) return " ";
    if (ms < 500) return "... ";          // Short breath
    if (ms < 1000) return "...... ";      // Natural pause
    if (ms < 2000) return "......... ";   // Contemplative pause
    return "............ ";               // Long, intentional silence
  });
  
  // Remove other SSML tags but keep content
  cleaned = cleaned.replace(/<[^>]+>/g, "");
  
  // Clean up extra whitespace
  cleaned = cleaned.replace(/\s+/g, " ").trim();
  
  return cleaned;
}

// =============================================================================
// ELEVENLABS NEURAL PROVIDER
// =============================================================================

/**
 * ElevenLabs Neural TTS Provider
 * 
 * Implements NeuralTTSProvider interface for high-quality neural synthesis.
 */
export class ElevenLabsNeuralProvider implements NeuralTTSProvider {
  readonly providerId: ApprovedTTSProviderType = "elevenlabs";
  readonly providerName = "ElevenLabs";
  
  /**
   * ElevenLabs uses custom markup, not standard SSML.
   * We convert common SSML patterns to ElevenLabs-compatible text.
   */
  readonly supportsSSML = false;
  
  readonly defaultSampleRate = 44100;
  readonly supportedFormats: ("mp3" | "wav" | "ogg" | "opus")[] = ["mp3", "wav", "ogg", "opus"];

  private apiKey: string | null;
  private voiceCache: NeuralVoiceInfo[] | null = null;
  private voiceCacheTime = 0;
  private readonly VOICE_CACHE_TTL = 60 * 60 * 1000; // 1 hour

  constructor() {
    this.apiKey = env.ELEVENLABS_API_KEY || null;
  }

  /**
   * Check if provider is available (API key configured)
   */
  isAvailable(): boolean {
    return !!this.apiKey;
  }

  /**
   * List available voices from ElevenLabs API
   */
  async listVoices(languageCode?: string): Promise<NeuralVoiceInfo[]> {
    if (!this.apiKey) {
      console.warn("[ElevenLabs] API key not configured");
      return [];
    }

    // Return cached voices if fresh
    if (this.voiceCache && Date.now() - this.voiceCacheTime < this.VOICE_CACHE_TTL) {
      return languageCode
        ? this.voiceCache.filter(v => v.languageCode.startsWith(languageCode))
        : this.voiceCache;
    }

    try {
      const response = await fetch(`${ELEVENLABS_API_URL}/voices`, {
        headers: {
          "xi-api-key": this.apiKey,
        },
      });

      if (!response.ok) {
        console.error("[ElevenLabs] Failed to fetch voices:", response.status);
        return [];
      }

      const data: ElevenLabsVoicesResponse = await response.json();
      this.voiceCache = data.voices.map(toNeuralVoiceInfo);
      this.voiceCacheTime = Date.now();

      console.log(`[ElevenLabs] Loaded ${this.voiceCache.length} voices`);

      return languageCode
        ? this.voiceCache.filter(v => v.languageCode.startsWith(languageCode))
        : this.voiceCache;
    } catch (error) {
      console.error("[ElevenLabs] Error fetching voices:", error);
      return [];
    }
  }

  /**
   * Synthesize text or SSML to audio
   */
  async synthesizeSSML(
    text: string,
    voiceId: string,
    options?: {
      isSSML?: boolean;
      format?: "mp3" | "wav" | "ogg" | "opus";
      rate?: number;
      pitch?: number;
      volume?: number;
    }
  ): Promise<SynthesisResult> {
    if (!this.apiKey) {
      throw new Error("ElevenLabs API key not configured. Set ELEVENLABS_API_KEY env var.");
    }

    const format = options?.format || "mp3";
    const rate = options?.rate || 1.0;
    
    // Generate cache key
    const cacheKey = generateCacheKey(text, voiceId, format, rate);
    
    // Check cache first
    const cached = await audioCache.get(cacheKey);
    if (cached) {
      return {
        audioBase64: cached.audioBase64,
        format: cached.format,
        sampleRate: cached.sampleRate,
        durationSec: cached.durationSec,
        voiceId: cached.voiceId,
        cached: true,
        cacheKey,
      };
    }

    // Prepare text (strip SSML if present since ElevenLabs doesn't support it)
    let processedText = text;
    if (options?.isSSML) {
      processedText = stripSSML(text);
      console.log("[ElevenLabs] Converted SSML to plain text");
    }

    // Get output format configuration
    const outputConfig = OUTPUT_FORMATS[format];
    
    // Adjust voice settings based on rate
    const voiceSettings = {
      ...DEFAULT_VOICE_SETTINGS,
      // Slower rate = more stability for clarity
      stability: rate < 1.0 
        ? Math.min(1, DEFAULT_VOICE_SETTINGS.stability + 0.1)
        : DEFAULT_VOICE_SETTINGS.stability,
    };

    try {
      console.log(`[ElevenLabs] Synthesizing: voice=${voiceId}, format=${format}, rate=${rate}`);
      console.log(`[ElevenLabs] Text preview: "${processedText.substring(0, 50)}..."`);

      const response = await fetch(
        `${ELEVENLABS_API_URL}/text-to-speech/${voiceId}?output_format=${outputConfig.format}`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "xi-api-key": this.apiKey,
          },
          body: JSON.stringify({
            text: processedText,
            model_id: MODELS.TURBO_V2_5, // Fast, high-quality for English
            voice_settings: voiceSettings,
          }),
        }
      );

      if (!response.ok) {
        const errorText = await response.text();
        console.error("[ElevenLabs] API error:", response.status, errorText);
        throw new Error(`ElevenLabs API error: ${response.status} - ${errorText}`);
      }

      // Get audio data
      const audioBuffer = await response.arrayBuffer();
      const audioBase64 = Buffer.from(audioBuffer).toString("base64");
      const durationSec = estimateDuration(processedText, rate);

      console.log(`[ElevenLabs] ✓ Synthesis complete: ${durationSec}s, ${Math.round(audioBuffer.byteLength / 1024)}KB`);

      // Store in cache
      await audioCache.set(cacheKey, audioBase64, {
        format,
        sampleRate: outputConfig.sampleRate,
        durationSec,
        voiceId,
        providerId: this.providerId,
        text: processedText,
      });

      return {
        audioBase64,
        audioBuffer: Buffer.from(audioBuffer),
        format,
        sampleRate: outputConfig.sampleRate,
        durationSec,
        voiceId,
        cached: false,
        cacheKey,
      };
    } catch (error) {
      console.error("[ElevenLabs] Synthesis error:", error);
      throw error;
    }
  }

  /**
   * Get provider info for dev banner
   */
  getProviderInfo() {
    return {
      providerId: this.providerId,
      providerName: this.providerName,
      supportsSSML: this.supportsSSML,
      sampleRate: this.defaultSampleRate,
      isAvailable: this.isAvailable(),
    };
  }
}

// =============================================================================
// SINGLETON EXPORT
// =============================================================================

export const elevenLabsNeural = new ElevenLabsNeuralProvider();

export default elevenLabsNeural;
