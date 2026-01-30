/**
 * TTS Service
 * Orchestrates TTS providers with caching and fallback logic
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
import { DEFAULT_VOICE_PREFERENCES } from "./types";
import { elevenlabsProvider } from "./elevenlabs-provider";
import { browserProvider } from "./browser-provider";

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
 */
class TTSService {
  private providers: TTSProvider[] = [];
  private primaryProvider: TTSProvider | null = null;
  private fallbackProvider: TTSProvider | null = null;

  constructor() {
    // Initialize providers
    this.providers = [elevenlabsProvider, browserProvider];
    
    // Set primary (ElevenLabs if available)
    if (elevenlabsProvider.isAvailable()) {
      this.primaryProvider = elevenlabsProvider;
      this.fallbackProvider = browserProvider;
    } else {
      this.primaryProvider = browserProvider;
      this.fallbackProvider = null;
    }
  }

  /**
   * Check if premium TTS (ElevenLabs) is available
   */
  isPremiumAvailable(): boolean {
    return elevenlabsProvider.isAvailable();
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
   */
  async synthesize(request: TTSSynthesisRequest): Promise<TTSSynthesisResponse> {
    // Check cache first
    const cacheKey = getCacheKey(request);
    const cached = getFromCache(cacheKey);
    
    if (cached) {
      console.log("[TTS] Cache hit for:", cacheKey);
      return {
        success: true,
        audio: cached.audio,
        format: cached.format,
        isUrl: cached.isUrl,
        durationSec: cached.durationSec,
        provider: cached.provider,
      };
    }

    // Try primary provider
    if (this.primaryProvider && this.primaryProvider.isAvailable()) {
      const result = await this.primaryProvider.synthesize(request);
      
      if (result.success) {
        // Cache successful results
        storeInCache(cacheKey, result);
        return result;
      }
      
      console.warn("[TTS] Primary provider failed, trying fallback:", result.error);
    }

    // Try fallback provider
    if (this.fallbackProvider && this.fallbackProvider.isAvailable()) {
      const result = await this.fallbackProvider.synthesize(request);
      
      if (result.success) {
        return result;
      }
      
      console.error("[TTS] Fallback provider also failed:", result.error);
    }

    return {
      success: false,
      provider: this.primaryProvider?.id || "browser",
      error: "All TTS providers failed",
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
