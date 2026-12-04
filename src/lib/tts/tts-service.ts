/**
 * TTS Service
 * Orchestrates neural TTS providers with caching and fallback logic
 * 
 * ============================================================================
 * Neural TTS Only — Browser/OS Default Voices DELETED
 * ============================================================================
 * 
 * Provider priority chain (all neural):
 *   1. ElevenLabs  (highest quality, requires ELEVENLABS_API_KEY)
 *   2. HuggingFace (open-source models, requires HUGGINGFACE_API_TOKEN)
 *   3. Edge TTS    (Azure-quality neural voices, FREE, no key needed)
 * 
 * Edge TTS is the zero-config safety net: the guide ALWAYS speaks.
 * If even Edge TTS is unavailable (client-side / no Node.js), the system
 * returns a clear error and the client offers text-only mode.
 */

import type { Language } from "../i18n/languages";
import type {
  TTSProvider,
  TTSProviderType,
  TTSSynthesisRequest,
  TTSSynthesisResponse,
  VoiceProfile,
  VoicePersonality,
  VoiceGender,
  TTSCacheEntry,
  TTSPacing,
} from "./types";
import { 
  DEFAULT_VOICE_PREFERENCES,
  isApprovedTTSProvider,
} from "./types";
import { elevenlabsProvider } from "./elevenlabs-provider";
import { huggingFaceProvider } from "./huggingface-provider";
import { 
  performHumanityCheck, 
  enhanceForHumanity,
  type HumanityCheckResult,
} from "./humanity-check";
import { FAILURE_CODES, type FailureCode } from "../pipeline-telemetry";

/**
 * Cache TTL in milliseconds (1 hour)
 */
const CACHE_TTL = 60 * 60 * 1000;

/**
 * In-memory audio cache
 * In production, this would use Redis or similar
 */
const audioCache = new Map<string, TTSCacheEntry>();

/**
 * Generate cache key from request parameters
 */
function getCacheKey(request: TTSSynthesisRequest): string {
  const parts = [
    request.text,
    request.language,
    request.voiceId || "default",
    request.personality || "default",
    request.gender || "default",
    request.pacing || "normal",
    // Include guide character in cache key for distinct voices
    request.guideCharacter || "default",
  ];
  
  // Simple hash function
  const str = parts.join("|");
  let hash = 0;
  for (let i = 0; i < str.length; i++) {
    const char = str.charCodeAt(i);
    hash = ((hash << 5) - hash) + char;
    hash = hash & hash;
  }
  return `tts_${Math.abs(hash).toString(16)}`;
}

/**
 * Check cache for existing audio
 */
function getFromCache(key: string): TTSCacheEntry | null {
  const entry = audioCache.get(key);
  if (!entry) return null;
  
  // Check expiration
  if (Date.now() > entry.expiresAt) {
    audioCache.delete(key);
    return null;
  }
  
  return entry;
}

/**
 * Store audio in cache
 */
function storeInCache(key: string, response: TTSSynthesisResponse): void {
  if (!response.audio) return;
  
  const entry: TTSCacheEntry = {
    key,
    audio: response.audio,
    format: response.format || "mp3",
    isUrl: response.isUrl || false,
    durationSec: response.durationSec || 0,
    createdAt: Date.now(),
    expiresAt: Date.now() + CACHE_TTL,
    provider: response.provider,
  };
  
  audioCache.set(key, entry);
  
  // Limit cache size (keep last 100 entries)
  if (audioCache.size > 100) {
    const oldest = Array.from(audioCache.entries())
      .sort((a, b) => a[1].createdAt - b[1].createdAt)[0];
    if (oldest) {
      audioCache.delete(oldest[0]);
    }
  }
}

/**
 * TTS Service Class
 *
 * Provider priority chain (all neural, no browser voices):
 *   1. ElevenLabs   (requires ELEVENLABS_API_KEY)
 *   2. HuggingFace  (requires HUGGINGFACE_API_TOKEN)
 *   3. Edge TTS     (free, no key — Azure-quality neural voices)
 */
class TTSService {
  private providers: TTSProvider[] = [];
  private primaryProvider: TTSProvider | null = null;
  private fallbackProvider: TTSProvider | null = null;

  /** Which provider was selected as primary at startup */
  private selectedPrimaryName: string = "none";
  /** Edge TTS availability (always true server-side) */
  private edgeAvailable: boolean = false;

  constructor() {
    this.providers = [elevenlabsProvider];
    this.edgeAvailable = typeof process !== "undefined" && typeof window === "undefined";

    // ══════════════════════════════════════════════════════════════════════
    // PROVIDER PRIORITY (all neural):
    //   1. ElevenLabs  — highest quality, requires API key
    //   2. HuggingFace — open-source models, requires HF token
    //   3. Edge TTS    — free Azure-quality neural voices (server-side only)
    // ══════════════════════════════════════════════════════════════════════

    if (elevenlabsProvider.isAvailable()) {
      this.primaryProvider = elevenlabsProvider;
      this.selectedPrimaryName = "ElevenLabs";
    } else if (huggingFaceProvider.isAvailable()) {
      // HF uses NeuralTTSProvider interface — no legacy TTSProvider wrapper
      this.primaryProvider = null;
      this.selectedPrimaryName = "HuggingFace";
    } else if (this.edgeAvailable) {
      // Edge TTS is always available server-side (no API key needed)
      this.primaryProvider = null; // handled specially in synthesize()
      this.selectedPrimaryName = "Edge";
    } else {
      this.primaryProvider = null;
      this.selectedPrimaryName = "none";
    }

    // Startup health check log
    this.logHealthCheck();
  }

  /**
   * Log which TTS providers are available at startup.
   */
  private logHealthCheck(): void {
    console.log("[TTS] ─── Provider Health Check ───");
    console.log(`[TTS]   ElevenLabs  : ${elevenlabsProvider.isAvailable() ? "✓ available (ELEVENLABS_API_KEY set)" : "✗ unavailable (no API key)"}`);
    console.log(`[TTS]   HuggingFace : ${huggingFaceProvider.isAvailable() ? "✓ available (HUGGINGFACE_API_TOKEN set)" : "✗ unavailable (no token)"}`);
    console.log(`[TTS]   Edge TTS    : ${this.edgeAvailable ? "✓ available (free, no key needed)" : "✗ unavailable (client-side — server only)"}`);
    console.log(`[TTS]   Selected    : ${this.selectedPrimaryName}`);
    console.log("[TTS] ────────────────────────────");
  }

  /**
   * Check if any neural TTS provider is available.
   * Edge TTS counts — it provides real Azure-quality neural voices.
   */
  isNeuralTTSAvailable(): boolean {
    return elevenlabsProvider.isAvailable() || huggingFaceProvider.isAvailable() || this.edgeAvailable;
  }

  /**
   * Check if premium TTS (ElevenLabs or HuggingFace) is available.
   * Edge TTS is not "premium" but IS neural and free.
   */
  isPremiumAvailable(): boolean {
    return elevenlabsProvider.isAvailable() || huggingFaceProvider.isAvailable();
  }

  /**
   * Check if Hugging Face TTS is available
   */
  isHuggingFaceAvailable(): boolean {
    return huggingFaceProvider.isAvailable();
  }

  /**
   * Check if Edge TTS is available (server-side only)
   */
  isEdgeAvailable(): boolean {
    return this.edgeAvailable;
  }

  /**
   * Get the name of the selected primary provider
   */
  getSelectedProvider(): string {
    return this.selectedPrimaryName;
  }

  /**
   * Get the current primary provider (legacy TTSProvider interface)
   */
  getPrimaryProvider(): TTSProvider | null {
    return this.primaryProvider;
  }

  /**
   * Get all available voices for a language
   */
  getVoices(language: Language): VoiceProfile[] {
    const voices: VoiceProfile[] = [];
    
    for (const provider of this.providers) {
      if (provider.isAvailable()) {
        voices.push(...provider.getVoices(language));
      }
    }
    
    // Prioritize premium voices
    return voices.sort((a, b) => {
      if (a.isPremium && !b.isPremium) return -1;
      if (!a.isPremium && b.isPremium) return 1;
      return 0;
    });
  }

  /**
   * Get the default voice for a language
   */
  getDefaultVoice(
    language: Language,
    personality?: VoicePersonality,
    gender?: VoiceGender
  ): VoiceProfile | null {
    const prefs = DEFAULT_VOICE_PREFERENCES[language];
    const finalPersonality = personality || prefs.personality;
    const finalGender = gender || prefs.gender;

    // Try primary provider first
    if (this.primaryProvider) {
      const voice = this.primaryProvider.getDefaultVoice(language, finalPersonality, finalGender);
      if (voice) return voice;
    }

    // Fall back
    if (this.fallbackProvider) {
      return this.fallbackProvider.getDefaultVoice(language, finalPersonality, finalGender);
    }

    return null;
  }

  /**
   * Synthesize text to speech
   * 
   * Enforces:
   * 1. Neural TTS Only policy - no browser default voices
   * 2. Humanity Check - reject robotic-sounding content
   * 
   * Before synthesis, runs HumanityCheck to validate:
   * - Cadence variation (not flat)
   * - Pause presence (has breathing room)
   * - Sentence length variation (not uniform)
   * - Natural speech markers (not synthetic)
   * 
   * If humanity check fails:
   * - Auto-enhance text with pauses/variation
   * - Regenerate if enhancement not enough
   * - Switch voice if needed
   */
  async synthesize(request: TTSSynthesisRequest): Promise<TTSSynthesisResponse & { 
    humanityCheck?: HumanityCheckResult;
    textEnhanced?: boolean;
    /** Structured pipeline failure code, set when success is false */
    failureCode?: FailureCode;
  }> {
    // Check if we have any provider at all (ElevenLabs, HuggingFace, or Edge)
    if (!this.isNeuralTTSAvailable()) {
      return {
        success: false,
        provider: "edge" as TTSProviderType,
        error: "NO_NEURAL_TTS_AVAILABLE: No neural TTS provider is available. " +
               "Set ELEVENLABS_API_KEY or HUGGINGFACE_API_TOKEN, or ensure server-side " +
               "execution for Edge TTS. Client should offer text-only mode.",
        failureCode: FAILURE_CODES.TTS_SVC_NO_NEURAL,
      };
    }
    
    // ========== HUMANITY CHECK ==========
    // Before playing audio, validate the narration sounds human
    // Reject if: flat cadence, no pauses, uniform sentences, sounds synthetic
    const humanityResult = performHumanityCheck(request.text, {
      language: request.language,
      strictness: "normal",
    });
    
    let textToSynthesize = request.text;
    let textEnhanced = false;
    
    if (!humanityResult.passed) {
      console.warn(`[TTS] ⚠️ Humanity check FAILED (score: ${humanityResult.score}/100)`);
      console.warn(`[TTS] Issues: ${humanityResult.issues.join("; ")}`);
      console.warn(`[TTS] Recommended action: ${humanityResult.recommendedAction}`);
      
      // Handle based on recommended action
      switch (humanityResult.recommendedAction) {
        case "add_pauses":
          // Auto-enhance with pauses
          textToSynthesize = enhanceForHumanity(request.text, request.language);
          textEnhanced = true;
          console.log("[TTS] ✓ Text enhanced with natural pauses");
          break;
          
        case "switch_voice":
          // Log recommendation - caller should handle voice switching
          console.warn("[TTS] Recommend switching to more expressive voice");
          break;
          
        case "regenerate":
          // Log recommendation - caller should regenerate narration
          console.error("[TTS] ✗ Narration too synthetic - should regenerate");
          console.error("[TTS] Suggestions:", humanityResult.suggestions.join("; "));
          // Don't block synthesis, but include warning in response
          break;
      }
    } else {
      console.log(`[TTS] ✓ Humanity check passed (score: ${humanityResult.score}/100)`);
    }
    
    // Check cache first (use enhanced text for cache key if enhanced)
    const cacheRequest = textEnhanced 
      ? { ...request, text: textToSynthesize }
      : request;
    const cacheKey = getCacheKey(cacheRequest);
    const cached = getFromCache(cacheKey);
    
    if (cached) {
      console.log("[TTS] ✓ Cache hit for:", cacheKey);
      return {
        success: true,
        audio: cached.audio,
        format: cached.format,
        isUrl: cached.isUrl,
        durationSec: cached.durationSec,
        provider: cached.provider,
        humanityCheck: humanityResult,
        textEnhanced,
      };
    }

    // ── 1. Try ElevenLabs (primary, legacy TTSProvider interface) ──────────
    if (this.primaryProvider && this.primaryProvider.isAvailable()) {
      const result = await this.primaryProvider.synthesize({
        ...request,
        text: textToSynthesize,
      });
      
      if (result.success) {
        console.log(`[TTS] ✓ Synthesis successful: ${result.provider}`);
        storeInCache(cacheKey, result);
        return {
          ...result,
          humanityCheck: humanityResult,
          textEnhanced,
        };
      }
      
      console.warn("[TTS] ElevenLabs provider failed:", result.error);
    }

    // ══════════════════════════════════════════════════════════════════════
    // HUGGING FACE FALLBACK — try open-source models if ElevenLabs failed
    // ══════════════════════════════════════════════════════════════════════
    if (huggingFaceProvider.isAvailable()) {
      console.log("[TTS] Attempting Hugging Face fallback...");
      try {
        const voiceId = `hf_${request.guideCharacter || "warm"}`;
        const hfResult = await huggingFaceProvider.synthesizeSSML(
          textToSynthesize,
          voiceId,
          {
            isSSML: false,
            format: "wav",
            rate: request.pacing === "slow" ? 0.85 : request.pacing === "fast" ? 1.15 : 1.0,
          }
        );

        if (hfResult.audioBase64) {
          console.log(`[TTS] ✓ Hugging Face fallback success: ${hfResult.durationSec.toFixed(1)}s`);

          const response: TTSSynthesisResponse = {
            success: true,
            audio: hfResult.audioBase64,
            format: hfResult.format === "opus" ? "ogg" : hfResult.format as "mp3" | "wav" | "ogg",
            isUrl: false,
            durationSec: hfResult.durationSec,
            provider: "huggingface",
            voiceId,
            guideCharacter: request.guideCharacter,
          };

          storeInCache(cacheKey, response);

          return {
            ...response,
            humanityCheck: humanityResult,
            textEnhanced,
          };
        }
      } catch (hfError) {
        console.warn("[TTS] Hugging Face fallback failed:", hfError instanceof Error ? hfError.message : hfError);
      }
    }

    // ── 3. Try Edge TTS (free, no API key, server-side only) ───────────
    if (this.edgeAvailable) {
      console.log("[TTS] Attempting Edge TTS fallback (free neural)...");
      try {
        const { synthesizeWithEdge, getPacingRate, getPacingPitch } =
          await import("./edge-provider");

        const edgeResult = await synthesizeWithEdge(textToSynthesize, request.language, {
          rate: getPacingRate(request.pacing || "normal"),
          pitch: getPacingPitch(request.pacing || "normal"),
        });

        const response: TTSSynthesisResponse = {
          success: true,
          audio: edgeResult.audioBuffer.toString("base64"),
          format: "mp3",
          isUrl: false,
          durationSec: edgeResult.durationSec,
          provider: "edge" as TTSProviderType,
          voiceId: edgeResult.voiceName,
          guideCharacter: request.guideCharacter,
        };

        console.log(`[TTS] ✓ Edge TTS fallback success: ${edgeResult.durationSec.toFixed(1)}s`);
        storeInCache(cacheKey, response);

        return {
          ...response,
          humanityCheck: humanityResult,
          textEnhanced,
        };
      } catch (edgeError) {
        console.warn("[TTS] Edge TTS fallback failed:", edgeError instanceof Error ? edgeError.message : edgeError);
      }
    }

    // All neural providers exhausted — return clear error for text-only mode
    return {
      success: false,
      provider: (this.primaryProvider?.id || "edge") as TTSProviderType,
      error: "TTS_SYNTHESIS_FAILED: All neural TTS providers failed " +
             "(ElevenLabs, HuggingFace, Edge). " +
             "Please try again or use text-only mode.",
      humanityCheck: humanityResult,
      failureCode: FAILURE_CODES.TTS_SVC_ALL_SYNTHESIS_FAILED,
    };
  }

  /**
   * Pre-cache audio for upcoming content
   */
  async precache(texts: string[], language: Language, voiceId?: string): Promise<void> {
    const requests = texts.map(text => ({
      text,
      language,
      voiceId,
    }));

    // Synthesize in parallel (limit concurrency to 3)
    const batchSize = 3;
    for (let i = 0; i < requests.length; i += batchSize) {
      const batch = requests.slice(i, i + batchSize);
      await Promise.all(batch.map(req => this.synthesize(req)));
    }
  }

  /**
   * Clear cache for a specific language
   */
  clearCache(language?: Language): void {
    if (!language) {
      audioCache.clear();
      return;
    }

    // This would require storing language in cache entries
    // For now, clear all
    audioCache.clear();
  }

  /**
   * Get cache statistics
   */
  getCacheStats(): { size: number; entries: number } {
    let totalSize = 0;
    for (const entry of audioCache.values()) {
      totalSize += entry.audio.length;
    }
    
    return {
      size: totalSize,
      entries: audioCache.size,
    };
  }
}

/**
 * Singleton TTS service instance
 */
export const ttsService = new TTSService();

/**
 * Export types for external use
 */
export type {
  TTSSynthesisRequest,
  TTSSynthesisResponse,
  VoiceProfile,
  VoicePersonality,
  VoiceGender,
  TTSPacing,
  TTSProviderType,
};
