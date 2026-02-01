/**
 * Browser TTS Provider (DEPRECATED - FORBIDDEN FOR PRODUCTION)
 * 
 * ============================================================================
 * WARNING: THIS PROVIDER IS FORBIDDEN FOR PRODUCTION USE
 * ============================================================================
 * 
 * Browser TTS (Web Speech API) is FORBIDDEN because:
 *   - Uses OS default voices, not neural synthesis
 *   - Quality is inconsistent across browsers/platforms
 *   - Sounds robotic and impersonal
 *   - Violates the Neural TTS Only policy
 * 
 * This file exists ONLY for:
 *   - Development/testing when API keys are unavailable
 *   - Graceful degradation with clear user warning
 * 
 * In production, if no neural TTS is available:
 *   - Display error message to user
 *   - Offer text-only mode
 *   - NEVER silently use browser TTS
 * 
 * @deprecated Use ElevenLabs, Google Cloud TTS, or Azure Neural TTS instead.
 */

import type { Language } from "../i18n/languages";
import { LANGUAGE_TTS_CODES } from "../i18n/languages";
import type {
  TTSProvider,
  TTSProviderType,
  TTSSynthesisRequest,
  TTSSynthesisResponse,
  VoiceProfile,
  VoicePersonality,
  VoiceGender,
} from "./types";

/**
 * Preferred browser voices by language
 */
const PREFERRED_VOICES: Record<Language, string[]> = {
  en: [
    "Samantha",         // macOS - very natural
    "Karen",            // macOS Australian
    "Daniel",           // macOS British
    "Google US English", // Chrome
    "Google UK English Female",
    "Microsoft Zira",
    "Microsoft David",
  ],
  es: [
    "Paulina",          // macOS Spanish
    "Diego",            // macOS Spanish
    "Monica",           // macOS Spanish
    "Google español",   // Chrome
    "Google español de España",
    "Microsoft Sabina",
    "Microsoft Pablo",
  ],
  he: [
    "Carmit",           // macOS Hebrew
    "Google עברית",     // Chrome Hebrew
    "Microsoft Asaf",   // Windows Hebrew
    "he-IL",            // Generic Hebrew
  ],
};

/**
 * Browser voice profiles (dynamically discovered)
 */
function getBrowserVoiceProfiles(): VoiceProfile[] {
  if (typeof window === "undefined" || !window.speechSynthesis) {
    return [];
  }

  const voices = window.speechSynthesis.getVoices();
  const profiles: VoiceProfile[] = [];

  for (const voice of voices) {
    let language: Language | null = null;
    
    if (voice.lang.startsWith("en")) {
      language = "en";
    } else if (voice.lang.startsWith("es")) {
      language = "es";
    } else if (voice.lang.startsWith("he") || voice.lang === "iw-IL") {
      language = "he";
    }

    if (language) {
      profiles.push({
        id: voice.name,
        name: voice.name,
        provider: "browser",
        language,
        gender: guessGender(voice.name),
        personality: "professional",
        description: `Browser voice: ${voice.name}`,
        isPremium: false,
      });
    }
  }

  return profiles;
}

/**
 * Guess gender from voice name
 */
function guessGender(name: string): VoiceGender {
  const femaleNames = ["samantha", "karen", "victoria", "paulina", "monica", "carmit", "zira", "susan", "fiona"];
  const maleNames = ["daniel", "alex", "tom", "diego", "david", "asaf", "george", "james"];
  
  const lowerName = name.toLowerCase();
  
  if (femaleNames.some(n => lowerName.includes(n))) {
    return "female";
  }
  if (maleNames.some(n => lowerName.includes(n))) {
    return "male";
  }
  return "neutral";
}

/**
 * Browser TTS Provider Implementation
 */
export class BrowserTTSProvider implements TTSProvider {
  id: TTSProviderType = "browser";
  name = "Browser (Fallback)";

  /**
   * Check if Web Speech API is available
   */
  isAvailable(): boolean {
    return typeof window !== "undefined" && "speechSynthesis" in window;
  }

  /**
   * Get available voices for a specific language
   */
  getVoices(language: Language): VoiceProfile[] {
    return getBrowserVoiceProfiles().filter(v => v.language === language);
  }

  /**
   * Get all available voices
   */
  getAllVoices(): VoiceProfile[] {
    return getBrowserVoiceProfiles();
  }

  /**
   * Get the best browser voice for a language
   */
  getDefaultVoice(
    language: Language,
    _personality?: VoicePersonality,
    gender?: VoiceGender
  ): VoiceProfile | null {
    if (typeof window === "undefined" || !window.speechSynthesis) {
      return null;
    }

    const voices = window.speechSynthesis.getVoices();
    const preferredNames = PREFERRED_VOICES[language] || [];
    const langCode = LANGUAGE_TTS_CODES[language];

    // Try preferred voices first
    for (const name of preferredNames) {
      const voice = voices.find(v => 
        v.name.includes(name) || v.lang.startsWith(language)
      );
      if (voice) {
        return {
          id: voice.name,
          name: voice.name,
          provider: "browser",
          language,
          gender: guessGender(voice.name),
          personality: "professional",
          description: `Browser voice: ${voice.name}`,
          isPremium: false,
        };
      }
    }

    // Fall back to any voice for the language
    const fallbackVoice = voices.find(v => 
      v.lang.startsWith(language) || v.lang.startsWith(langCode.split("-")[0])
    );

    if (fallbackVoice) {
      return {
        id: fallbackVoice.name,
        name: fallbackVoice.name,
        provider: "browser",
        language,
        gender: guessGender(fallbackVoice.name),
        personality: "professional",
        description: `Browser voice: ${fallbackVoice.name}`,
        isPremium: false,
      };
    }

    return null;
  }

  /**
   * Note: Browser TTS doesn't return audio data, it plays directly
   * This method returns metadata for the text
   */
  async synthesize(request: TTSSynthesisRequest): Promise<TTSSynthesisResponse> {
    // Browser TTS is handled client-side, not through API
    // This returns metadata only
    
    const wordCount = request.text.split(/\s+/).length;
    const durationSec = Math.ceil((wordCount / 150) * 60);

    return {
      success: true,
      // No audio data - browser plays directly
      format: "pcm",
      isUrl: false,
      durationSec,
      provider: this.id,
      voiceId: request.voiceId,
    };
  }
}

/**
 * Singleton instance
 */
export const browserProvider = new BrowserTTSProvider();

/**
 * Helper: Get the best browser voice for a language (for client-side use)
 */
export function getBestBrowserVoice(language: Language): SpeechSynthesisVoice | null {
  if (typeof window === "undefined" || !window.speechSynthesis) {
    return null;
  }

  const voices = window.speechSynthesis.getVoices();
  const preferredNames = PREFERRED_VOICES[language] || [];

  // Try preferred voices first
  for (const name of preferredNames) {
    const voice = voices.find(v => v.name.includes(name));
    if (voice) {
      return voice;
    }
  }

  // Fall back to any voice for the language
  return voices.find(v => 
    v.lang.startsWith(language) || 
    v.lang.startsWith(LANGUAGE_TTS_CODES[language].split("-")[0])
  ) || null;
}
