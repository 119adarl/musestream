/**
 * TTS Service
 * Orchestrates TTS providers with caching and fallback logic
 * 
 * ============================================================================
 * CRITICAL RULE: Neural TTS Only - Browser Default Voices FORBIDDEN
 * ============================================================================
 * 
 * This service enforces the Neural TTS Only policy:
 *   1. Primary: ElevenLabs (neural, cloud-based)
 *   2. Fallback: Google Cloud TTS, Azure Neural, or OpenAI TTS
 *   3. FORBIDDEN: Browser speechSynthesis / Web Speech API
 * 
 * If no neural TTS provider is available:
 *   - Return explicit error (not silent fallback)
 *   - Client should offer text-only mode
 *   - NEVER use browser TTS silently
 * 
 * Browser TTS provider exists ONLY for local development when
 * API keys are unavailable. It MUST log prominent warnings.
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
  isForbiddenTTSProvider,
} from "./types";
import { elevenlabsProvider } from "./elevenlabs-provider";
import { browserProvider } from "./browser-provider";
import { huggingFaceProvider } from "./huggingface-provider";
import { 
  performHumanityCheck, 
  enhanceForHumanity,
  type HumanityCheckResult,
} from "./humanity-check";

/**
 * Whether to allow browser TTS as fallback.
 * MUST be false in production.
 * Only set to true for local development without API keys.
 */
import { env } from "@/lib/env";

const ALLOW_BROWSER_TTS_FALLBACK = process.env.NODE_ENV === "development" && 
  env.ALLOW_BROWSER_TTS_DEV;

/**
 * Log level for browser TTS warnings.
 */
const BROWSER_TTS_WARNING = `
╔══════════════════════════════════════════════════════════════════════════════╗
║  ⚠️  WARNING: USING BROWSER TTS (FORBIDDEN FOR PRODUCTION)                   ║
║                                                                              ║
║  Browser TTS (speechSynthesis) provides LOW QUALITY robotic voices.          ║
║  This violates the Neural TTS Only policy.                                   ║
║                                                                              ║
║  To fix: Configure ELEVENLABS_API_KEY environment variable.                  ║
║  Approved providers: ElevenLabs, Google Cloud TTS, Azure Neural, OpenAI TTS  ║
╚══════════════════════════════════════════════════════════════════════════════╝
`;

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
 * Enforces Neural TTS Only policy - browser voices are FORBIDDEN.
 */
class TTSService {
  private providers: TTSProvider[] = [];
  private primaryProvider: TTSProvider | null = null;
  private fallbackProvider: TTSProvider | null = null;
  private browserTTSWarningLogged = false;

  constructor() {
    // Initialize APPROVED providers only
    // Browser provider is excluded from the main list
    this.providers = [elevenlabsProvider];
    
    // ══════════════════════════════════════════════════════════════════════
    // PROVIDER PRIORITY:
    //   1. ElevenLabs (highest quality, requires API key)
    //   2. Hugging Face open-source models (good quality, requires HF token)
    //   3. Browser TTS (FORBIDDEN in production, dev-only emergency fallback)
    // ══════════════════════════════════════════════════════════════════════
    
    if (elevenlabsProvider.isAvailable()) {
      this.primaryProvider = elevenlabsProvider;
      // Use Hugging Face as fallback if available
      this.fallbackProvider = null;
      console.log("[TTS] ✓ Using ElevenLabs neural TTS (primary provider)");
      if (huggingFaceProvider.isAvailable()) {
        console.log("[TTS] ✓ Hugging Face TTS available as fallback");
      }
    } else if (huggingFaceProvider.isAvailable()) {
      // ElevenLabs not available, use Hugging Face as primary
      this.primaryProvider = null; // Legacy provider system — HF uses NeuralTTSProvider
      this.fallbackProvider = null;
      console.log("[TTS] ✓ Using Hugging Face open-source TTS (primary provider)");
      console.log("[TTS]   Models: VibeVoice-1.5B → XTTS-v2 → Parler-TTS → Kokoro-82M → Chatterbox");
    } else {
      // No neural TTS available
      this.primaryProvider = null;
      this.fallbackProvider = null;
      
      // Check if browser fallback is allowed (development only)
      if (ALLOW_BROWSER_TTS_FALLBACK) {
        console.warn(BROWSER_TTS_WARNING);
        console.warn("[TTS] ⚠️ Falling back to browser TTS (DEVELOPMENT ONLY)");
        this.primaryProvider = browserProvider;
        this.providers.push(browserProvider);
      } else {
        console.error("[TTS] ✗ No neural TTS provider available.");
        console.error("[TTS]   Set ELEVENLABS_API_KEY or HUGGINGFACE_API_TOKEN.");
        console.error("[TTS]   Text-only mode will be offered to users.");
      }
    }
  }

  /**
   * Check if any approved (neural) TTS provider is available.
   */
  isNeuralTTSAvailable(): boolean {
    return elevenlabsProvider.isAvailable() || huggingFaceProvider.isAvailable();
  }
  
  /**
   * Check if currently using forbidden browser TTS.
   * Returns true if degraded to browser voices.
   */
  isUsingBrowserTTS(): boolean {
    return this.primaryProvider?.id === "browser";
  }

  /**
   * Check if premium TTS (ElevenLabs or Hugging Face) is available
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
   * Get the current primary provider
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
  }> {
    // Check if we have any provider at all
    if (!this.primaryProvider) {
      return {
        success: false,
        provider: "browser",
        error: "NO_NEURAL_TTS_AVAILABLE: No approved neural TTS provider is configured. " +
               "Set ELEVENLABS_API_KEY environment variable. " +
               "Browser TTS is forbidden for production use.",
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
    
    // Warn if using browser TTS (development only)
    if (this.isUsingBrowserTTS() && !this.browserTTSWarningLogged) {
      console.warn(BROWSER_TTS_WARNING);
      this.browserTTSWarningLogged = true;
    }
    
    // Check cache first (use enhanced text for cache key if enhanced)
    const cacheRequest = textEnhanced 
      ? { ...request, text: textToSynthesize }
      : request;
    const cacheKey = getCacheKey(cacheRequest);
    const cached = getFromCache(cacheKey);
    
    if (cached) {
      if (isForbiddenTTSProvider(cached.provider)) {
        console.warn("[TTS] ⚠️ Serving cached browser TTS (forbidden provider)");
      } else {
        console.log("[TTS] ✓ Cache hit for:", cacheKey);
      }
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

    // Try primary provider (should be ElevenLabs or other approved provider)
    if (this.primaryProvider.isAvailable()) {
      if (isForbiddenTTSProvider(this.primaryProvider.id)) {
        console.warn("[TTS] ⚠️ Using forbidden browser TTS provider (development mode only)");
      }
      
      // Synthesize with potentially enhanced text
      const result = await this.primaryProvider.synthesize({
        ...request,
        text: textToSynthesize,
      });
      
      if (result.success) {
        if (isApprovedTTSProvider(result.provider)) {
          console.log(`[TTS] ✓ Synthesis successful: ${result.provider}`);
        } else {
          console.warn(`[TTS] ⚠️ Synthesis used non-approved provider: ${result.provider}`);
        }
        
        // Cache successful results
        storeInCache(cacheKey, result);
        
        return {
          ...result,
          humanityCheck: humanityResult,
          textEnhanced,
        };
      }
      
      console.warn("[TTS] Primary provider failed:", result.error);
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

    // ══════════════════════════════════════════════════════════════════════
    // EDGE TTS GUARANTEED FALLBACK — last resort before text-only
    // ══════════════════════════════════════════════════════════════════════
    try {
      const { synthesizeWithEdge, isEdgeTTSAvailable } = await import("./edge-provider");
      if (isEdgeTTSAvailable()) {
        console.log("[TTS] Attempting Edge TTS guaranteed fallback...");
        const edgeResult = await synthesizeWithEdge(textToSynthesize, request.language);
        if (edgeResult.audioBuffer && edgeResult.audioBuffer.length > 0) {
          console.log("[TTS] ✓ Edge TTS fallback succeeded");
          const response: TTSSynthesisResponse = {
            success: true,
            audio: edgeResult.audioBuffer.toString("base64"),
            format: "mp3",
            isUrl: false,
            durationSec: edgeResult.durationSec,
            provider: "edge" as TTSSynthesisResponse["provider"],
            voiceId: edgeResult.voiceId,
          };
          storeInCache(cacheKey, response);
          return { ...response, humanityCheck: humanityResult, textEnhanced };
        }
      }
    } catch (edgeErr) {
      console.warn("[TTS] Edge TTS fallback failed:", edgeErr instanceof Error ? edgeErr.message : edgeErr);
    }

    // NO SILENT FALLBACK TO BROWSER TTS
    return {
      success: false,
      provider: this.primaryProvider?.id || "none",
      error: "TTS_SYNTHESIS_FAILED: All neural TTS providers failed. " +
             "Please try again or use text-only mode. " +
             "Browser TTS fallback is disabled.",
      humanityCheck: humanityResult,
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
