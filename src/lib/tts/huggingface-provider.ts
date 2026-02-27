/**
 * =============================================================================
 * HUGGING FACE TTS PROVIDER
 * =============================================================================
 *
 * High-quality open-source TTS via Hugging Face Inference API.
 *
 * Integrates multiple models with automatic failover:
 *   1. microsoft/VibeVoice-1.5B         — primary, expressive neural TTS
 *   2. coqui/XTTS-v2                    — multilingual + voice cloning
 *   3. parler-tts/parler-tts-large-v1   — natural with text-based voice prompts
 *   4. hexgrad/Kokoro-82M               — lightweight, fast fallback
 *   5. ResembleAI/chatterbox            — conversational fallback
 *
 * Features:
 * - Configurable provider list with priority ordering
 * - Automatic failover on model failure or low confidence
 * - Voice personality mapping (each guide style → preferred model + config)
 * - SSML-to-prompt conversion for models that use text prompts
 * - Audio caching via the shared audio-cache module
 * - Quality metrics logging
 *
 * Requires: HUGGINGFACE_API_TOKEN environment variable
 *
 * =============================================================================
 */

import type { Language } from "../i18n/languages";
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

const HF_INFERENCE_URL = "https://api-inference.huggingface.co/models";

/**
 * Hugging Face model definitions with priority ordering.
 * Models are tried in order; first successful response wins.
 */
export interface HFModelConfig {
  /** Model ID on Hugging Face Hub */
  modelId: string;
  /** Human-readable name */
  name: string;
  /** Priority (lower = tried first) */
  priority: number;
  /** Whether this model supports multilingual input */
  multilingual: boolean;
  /** Supported language codes (empty = all) */
  supportedLanguages: string[];
  /** Whether this model accepts text-based voice prompts (like Parler-TTS) */
  usesVoicePrompt: boolean;
  /** Whether this model supports voice cloning / reference audio */
  supportsVoiceCloning: boolean;
  /** Default output sample rate */
  sampleRate: number;
  /** Output audio format */
  outputFormat: "wav" | "mp3" | "ogg" | "flac";
  /** Maximum input character length */
  maxChars: number;
  /** Estimated latency tier */
  latencyTier: "fast" | "medium" | "slow";
  /** Whether to use the dedicated inference endpoint URL (for custom endpoints) */
  customEndpoint?: string;
}

/**
 * The ordered list of Hugging Face TTS models.
 * Tried in priority order; automatic failover on failure.
 */
export const HF_TTS_MODELS: HFModelConfig[] = [
  {
    modelId: "microsoft/VibeVoice-1.5B",
    name: "VibeVoice 1.5B",
    priority: 1,
    multilingual: true,
    supportedLanguages: ["en", "es", "he", "fr", "de", "it", "pt", "nl", "pl", "ru", "zh", "ja", "ko"],
    usesVoicePrompt: false,
    supportsVoiceCloning: false,
    sampleRate: 24000,
    outputFormat: "wav",
    maxChars: 5000,
    latencyTier: "medium",
  },
  {
    modelId: "coqui/XTTS-v2",
    name: "XTTS v2 (Multilingual)",
    priority: 2,
    multilingual: true,
    supportedLanguages: ["en", "es", "fr", "de", "it", "pt", "pl", "tr", "ru", "nl", "cs", "ar", "zh", "ja", "hu", "ko", "hi"],
    usesVoicePrompt: false,
    supportsVoiceCloning: true,
    sampleRate: 24000,
    outputFormat: "wav",
    maxChars: 4000,
    latencyTier: "slow",
  },
  {
    modelId: "parler-tts/parler-tts-large-v1",
    name: "Parler TTS Large",
    priority: 3,
    multilingual: false,
    supportedLanguages: ["en"],
    usesVoicePrompt: true,
    supportsVoiceCloning: false,
    sampleRate: 44100,
    outputFormat: "wav",
    maxChars: 3000,
    latencyTier: "slow",
  },
  {
    modelId: "hexgrad/Kokoro-82M",
    name: "Kokoro 82M",
    priority: 4,
    multilingual: false,
    supportedLanguages: ["en"],
    usesVoicePrompt: false,
    supportsVoiceCloning: false,
    sampleRate: 24000,
    outputFormat: "wav",
    maxChars: 5000,
    latencyTier: "fast",
  },
  {
    modelId: "ResembleAI/chatterbox",
    name: "Chatterbox (Conversational)",
    priority: 5,
    multilingual: false,
    supportedLanguages: ["en"],
    usesVoicePrompt: false,
    supportsVoiceCloning: false,
    sampleRate: 24000,
    outputFormat: "wav",
    maxChars: 5000,
    latencyTier: "fast",
  },
];

// =============================================================================
// VOICE PERSONALITY → MODEL MAPPING
// =============================================================================

/**
 * Guide voice personality configurations.
 * Each personality maps to a preferred model + voice configuration.
 */
export interface HFVoicePersonalityConfig {
  /** Preferred model ID (tried first) */
  preferredModel: string;
  /** Fallback model IDs (in order) */
  fallbackModels: string[];
  /**
   * Voice prompt text for Parler-TTS style models.
   * Describes the desired voice characteristics in natural language.
   */
  voicePrompt: string;
  /** Rate adjustment (0.8 = slower, 1.2 = faster) */
  rate: number;
  /** Description for logging */
  description: string;
}

export const HF_VOICE_PERSONALITIES: Record<string, HFVoicePersonalityConfig> = {
  professional: {
    preferredModel: "microsoft/VibeVoice-1.5B",
    fallbackModels: ["coqui/XTTS-v2", "hexgrad/Kokoro-82M"],
    voicePrompt: "A calm, clear, authoritative female voice with measured pacing. Professional museum docent delivery with warm undertones. Medium pitch, steady rhythm, confident and knowledgeable.",
    rate: 0.95,
    description: "Professional Docent — calm, authoritative, educational",
  },
  storyteller: {
    preferredModel: "microsoft/VibeVoice-1.5B",
    fallbackModels: ["parler-tts/parler-tts-large-v1", "coqui/XTTS-v2"],
    voicePrompt: "An expressive, dramatic female voice with varied intonation. Storyteller delivery — sometimes whispering, sometimes building excitement. Rich emotional range, deliberate pauses, vivid and engaging.",
    rate: 0.9,
    description: "Storyteller — expressive, dramatic, brings art to life",
  },
  warm: {
    preferredModel: "microsoft/VibeVoice-1.5B",
    fallbackModels: ["ResembleAI/chatterbox", "coqui/XTTS-v2"],
    voicePrompt: "A warm, friendly female voice like a trusted companion. Conversational and intimate, as if sharing secrets with a close friend. Gentle pacing, natural pauses, soft and inviting.",
    rate: 0.92,
    description: "Warm Companion — friendly, conversational, intimate",
  },
  enthusiastic: {
    preferredModel: "ResembleAI/chatterbox",
    fallbackModels: ["microsoft/VibeVoice-1.5B", "hexgrad/Kokoro-82M"],
    voicePrompt: "An energetic, upbeat female voice full of excitement and curiosity. Guide delivery for young visitors and groups — lively, engaging, with natural enthusiasm and a smile in the voice.",
    rate: 1.05,
    description: "Energetic Guide — upbeat, engaging, enthusiastic",
  },
};

// =============================================================================
// QUALITY METRICS
// =============================================================================

interface SynthesisMetrics {
  modelId: string;
  latencyMs: number;
  success: boolean;
  audioSizeBytes: number;
  textLength: number;
  timestamp: number;
  error?: string;
}

/** Rolling metrics window (last 100 attempts) */
const metricsLog: SynthesisMetrics[] = [];
const MAX_METRICS = 100;

function logMetrics(metrics: SynthesisMetrics): void {
  metricsLog.push(metrics);
  if (metricsLog.length > MAX_METRICS) {
    metricsLog.shift();
  }
}

/**
 * Get quality metrics summary for all models.
 */
export function getHFQualityMetrics(): Record<string, {
  attempts: number;
  successes: number;
  avgLatencyMs: number;
  successRate: number;
}> {
  const summary: Record<string, { attempts: number; successes: number; totalLatency: number }> = {};

  for (const m of metricsLog) {
    if (!summary[m.modelId]) {
      summary[m.modelId] = { attempts: 0, successes: 0, totalLatency: 0 };
    }
    summary[m.modelId].attempts++;
    if (m.success) summary[m.modelId].successes++;
    summary[m.modelId].totalLatency += m.latencyMs;
  }

  const result: Record<string, { attempts: number; successes: number; avgLatencyMs: number; successRate: number }> = {};
  for (const [modelId, data] of Object.entries(summary)) {
    result[modelId] = {
      attempts: data.attempts,
      successes: data.successes,
      avgLatencyMs: Math.round(data.totalLatency / data.attempts),
      successRate: Math.round((data.successes / data.attempts) * 100) / 100,
    };
  }

  return result;
}

// =============================================================================
// SSML → PROMPT CONVERSION
// =============================================================================

/**
 * Convert SSML-enriched text to a plain-text version with natural markers.
 * Hugging Face models don't support SSML directly, so we convert:
 *   - <break> → "..." (pause)
 *   - <emphasis> → CAPS or repetition
 *   - <prosody rate="slow"> → (speaks slowly)
 *   - Strip all XML tags
 */
export function ssmlToNaturalText(ssml: string): string {
  let text = ssml;

  // Convert breaks to ellipsis pauses
  text = text.replace(/<break\s+time="[^"]*"\s*\/?>/gi, "...");
  text = text.replace(/<break\s+strength="[^"]*"\s*\/?>/gi, "...");

  // Convert emphasis to natural emphasis markers
  text = text.replace(/<emphasis\s+level="strong">(.*?)<\/emphasis>/gi, "— $1 —");
  text = text.replace(/<emphasis\s+level="moderate">(.*?)<\/emphasis>/gi, "$1");
  text = text.replace(/<emphasis[^>]*>(.*?)<\/emphasis>/gi, "$1");

  // Convert prosody hints to natural language
  text = text.replace(/<prosody\s+rate="slow">(.*?)<\/prosody>/gi, "$1");
  text = text.replace(/<prosody\s+rate="fast">(.*?)<\/prosody>/gi, "$1");
  text = text.replace(/<prosody[^>]*>(.*?)<\/prosody>/gi, "$1");

  // Strip remaining XML tags
  text = text.replace(/<[^>]+>/g, "");

  // Clean up excessive whitespace / ellipses
  text = text.replace(/\.{4,}/g, "...");
  text = text.replace(/\s{2,}/g, " ");
  text = text.trim();

  return text;
}

// =============================================================================
// HUGGING FACE INFERENCE
// =============================================================================

/**
 * Call the Hugging Face Inference API for a specific model.
 */
async function callHFInference(
  modelConfig: HFModelConfig,
  text: string,
  options?: {
    voicePrompt?: string;
    rate?: number;
  }
): Promise<{ audioBuffer: Buffer; format: string } | null> {
  const apiToken = env.HUGGINGFACE_API_TOKEN;
  if (!apiToken) {
    console.error("[HF-TTS] HUGGINGFACE_API_TOKEN not set");
    return null;
  }

  const endpoint = modelConfig.customEndpoint || `${HF_INFERENCE_URL}/${modelConfig.modelId}`;

  // Build request body based on model type
  let requestBody: Record<string, unknown>;

  if (modelConfig.usesVoicePrompt && options?.voicePrompt) {
    // Parler-TTS style: text + voice description prompt
    requestBody = {
      inputs: text,
      parameters: {
        description: options.voicePrompt,
      },
    };
  } else {
    // Standard TTS: just text input
    requestBody = {
      inputs: text,
    };
  }

  const startTime = Date.now();

  try {
    const response = await fetch(endpoint, {
      method: "POST",
      headers: {
        "Authorization": `Bearer ${apiToken}`,
        "Content-Type": "application/json",
        "Accept": "audio/wav,audio/mpeg,audio/flac,*/*",
      },
      body: JSON.stringify(requestBody),
    });

    const latencyMs = Date.now() - startTime;

    if (!response.ok) {
      const errorText = await response.text().catch(() => "Unknown error");
      const errorMsg = `HTTP ${response.status}: ${errorText.slice(0, 200)}`;
      console.warn(`[HF-TTS] ${modelConfig.name} failed: ${errorMsg}`);

      logMetrics({
        modelId: modelConfig.modelId,
        latencyMs,
        success: false,
        audioSizeBytes: 0,
        textLength: text.length,
        timestamp: Date.now(),
        error: errorMsg,
      });

      return null;
    }

    // Get audio data as ArrayBuffer
    const audioArrayBuffer = await response.arrayBuffer();
    const audioBuffer = Buffer.from(audioArrayBuffer);

    // Detect format from content-type header
    const contentType = response.headers.get("content-type") || "";
    let format = modelConfig.outputFormat;
    if (contentType.includes("audio/mpeg") || contentType.includes("audio/mp3")) format = "mp3";
    else if (contentType.includes("audio/ogg")) format = "ogg";
    else if (contentType.includes("audio/flac")) format = "flac" as typeof format;

    logMetrics({
      modelId: modelConfig.modelId,
      latencyMs,
      success: true,
      audioSizeBytes: audioBuffer.length,
      textLength: text.length,
      timestamp: Date.now(),
    });

    console.log(
      `[HF-TTS] ✓ ${modelConfig.name}: ${latencyMs}ms, ` +
      `${(audioBuffer.length / 1024).toFixed(1)}KB, ` +
      `${text.length} chars`
    );

    return { audioBuffer, format };

  } catch (error) {
    const latencyMs = Date.now() - startTime;
    const errorMsg = error instanceof Error ? error.message : "Unknown error";

    logMetrics({
      modelId: modelConfig.modelId,
      latencyMs,
      success: false,
      audioSizeBytes: 0,
      textLength: text.length,
      timestamp: Date.now(),
      error: errorMsg,
    });

    console.warn(`[HF-TTS] ${modelConfig.name} error: ${errorMsg}`);
    return null;
  }
}

// =============================================================================
// PROVIDER IMPLEMENTATION
// =============================================================================

/**
 * Hugging Face Neural TTS Provider.
 *
 * Implements the NeuralTTSProvider interface for seamless integration
 * with the existing TTS service. Uses automatic failover across multiple
 * Hugging Face models.
 */
export class HuggingFaceNeuralProvider implements NeuralTTSProvider {
  readonly providerId = "huggingface" as ApprovedTTSProviderType;
  readonly providerName = "Hugging Face Open-Source TTS";
  readonly supportsSSML = false; // SSML is converted to natural text
  readonly defaultSampleRate = 24000;
  readonly supportedFormats: ("mp3" | "wav" | "ogg" | "opus")[] = ["wav", "mp3", "ogg"];

  /**
   * Check if Hugging Face TTS is available.
   */
  isAvailable(): boolean {
    return !!env.HUGGINGFACE_API_TOKEN;
  }

  /**
   * List available voices (model + personality combinations).
   */
  async listVoices(languageCode?: string): Promise<NeuralVoiceInfo[]> {
    const voices: NeuralVoiceInfo[] = [];
    const lang = languageCode?.split("-")[0] || "";

    for (const [personalityId, config] of Object.entries(HF_VOICE_PERSONALITIES)) {
      // Find the preferred model
      const model = HF_TTS_MODELS.find(m => m.modelId === config.preferredModel);
      if (!model) continue;

      // Check language support
      if (lang && model.supportedLanguages.length > 0 && !model.supportedLanguages.includes(lang)) {
        continue;
      }

      voices.push({
        voiceId: `hf_${personalityId}`,
        name: `${config.description} (${model.name})`,
        languageCode: lang || "en",
        gender: "female",
        style: personalityId,
        sampleRate: model.sampleRate,
        isNeural: true,
      });
    }

    return voices;
  }

  /**
   * Synthesize text to audio using Hugging Face models.
   *
   * Tries models in priority order based on the requested voice personality.
   * Automatic failover if a model is unavailable or returns an error.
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
    // Convert SSML to natural text if needed
    const cleanText = options?.isSSML ? ssmlToNaturalText(text) : text;

    // Resolve personality from voiceId (e.g., "hf_storyteller" → "storyteller")
    const personalityKey = voiceId.replace(/^hf_/, "");
    const personality = HF_VOICE_PERSONALITIES[personalityKey] || HF_VOICE_PERSONALITIES["warm"];

    // Check cache first
    const cacheKey = generateCacheKey(cleanText, voiceId, options?.format || "wav", options?.rate || 1.0);
    const cached = audioCache.get(cacheKey);
    if (cached) {
      console.log(`[HF-TTS] Cache hit: ${cacheKey.slice(0, 16)}...`);
      return {
        audioBase64: cached.audioBase64,
        format: cached.format as "mp3" | "wav" | "ogg" | "opus",
        sampleRate: cached.sampleRate,
        durationSec: cached.durationSec,
        voiceId,
        cached: true,
        cacheKey,
      };
    }

    // Build model trylist: preferred model first, then fallbacks, then all remaining by priority
    const tryOrder = buildModelTryOrder(personality, cleanText);

    for (const model of tryOrder) {
      console.log(`[HF-TTS] Trying ${model.name} (${model.modelId})...`);

      const result = await callHFInference(model, cleanText, {
        voicePrompt: model.usesVoicePrompt ? personality.voicePrompt : undefined,
        rate: options?.rate ?? personality.rate,
      });

      if (result && result.audioBuffer.length > 1000) {
        // Success — encode and cache
        const audioBase64 = result.audioBuffer.toString("base64");
        const format = (result.format === "flac" ? "wav" : result.format) as "mp3" | "wav" | "ogg" | "opus";
        const estimatedDuration = estimateAudioDuration(result.audioBuffer.length, model.sampleRate, format);

        // Cache the result
        audioCache.set(cacheKey, {
          audioBase64,
          format,
          sampleRate: model.sampleRate,
          durationSec: estimatedDuration,
          voiceId,
          providerId: "huggingface",
          textPreview: cleanText.slice(0, 50),
          cachedAt: Date.now(),
          expiresAt: Date.now() + 3600000, // 1 hour
        });

        return {
          audioBase64,
          format,
          sampleRate: model.sampleRate,
          durationSec: estimatedDuration,
          voiceId,
          cached: false,
          cacheKey,
        };
      }

      console.warn(`[HF-TTS] ${model.name} returned insufficient audio, trying next...`);
    }

    // All models failed
    console.error("[HF-TTS] All models failed for text:", cleanText.slice(0, 80));
    throw new Error("HF_TTS_ALL_MODELS_FAILED: All Hugging Face TTS models failed. Check API token and model availability.");
  }

  /**
   * Get provider info for dev banner.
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
// HELPERS
// =============================================================================

/**
 * Build the ordered list of models to try for a given personality and text.
 */
function buildModelTryOrder(
  personality: HFVoicePersonalityConfig,
  text: string,
): HFModelConfig[] {
  const seen = new Set<string>();
  const ordered: HFModelConfig[] = [];

  // 1. Preferred model
  const preferred = HF_TTS_MODELS.find(m => m.modelId === personality.preferredModel);
  if (preferred && text.length <= preferred.maxChars) {
    ordered.push(preferred);
    seen.add(preferred.modelId);
  }

  // 2. Personality-specific fallbacks
  for (const fallbackId of personality.fallbackModels) {
    const model = HF_TTS_MODELS.find(m => m.modelId === fallbackId);
    if (model && !seen.has(model.modelId) && text.length <= model.maxChars) {
      ordered.push(model);
      seen.add(model.modelId);
    }
  }

  // 3. All remaining models by priority
  for (const model of HF_TTS_MODELS.sort((a, b) => a.priority - b.priority)) {
    if (!seen.has(model.modelId) && text.length <= model.maxChars) {
      ordered.push(model);
      seen.add(model.modelId);
    }
  }

  return ordered;
}

/**
 * Estimate audio duration from buffer size.
 */
function estimateAudioDuration(
  sizeBytes: number,
  sampleRate: number,
  format: string,
): number {
  // WAV: raw PCM = sampleRate * bytesPerSample * channels
  if (format === "wav") {
    const bytesPerSecond = sampleRate * 2 * 1; // 16-bit mono
    return Math.max(0.1, sizeBytes / bytesPerSecond);
  }
  // MP3: ~128kbps = 16KB/s
  if (format === "mp3") {
    return Math.max(0.1, sizeBytes / 16000);
  }
  // OGG: ~96kbps = 12KB/s
  return Math.max(0.1, sizeBytes / 12000);
}

// =============================================================================
// SINGLETON
// =============================================================================

export const huggingFaceProvider = new HuggingFaceNeuralProvider();
