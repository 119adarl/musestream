/**
 * ElevenLabs TTS Provider
 * High-quality, natural-sounding voices with expressive delivery
 * 
 * Features:
 * - Guide character voice variants (Professional, Storyteller, Warm, Enthusiastic)
 * - Pronunciation enhancement for museum terms and artist names
 * - Hebrew support with proper intonation
 * - Multilingual v2 and Turbo v2.5 model support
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
  TTSPacing,
} from "./types";
import { prepareHebrewForTTS } from "./hebrew-phonetics";
import { prepareTextForTTS } from "./pronunciation";
import { 
  type GuideCharacter, 
  GUIDE_CHARACTERS,
  ENGLISH_GUIDE_VOICES,
  getExpressiveSettings,
} from "./guide-characters";
import { env } from "@/lib/env";

/**
 * ElevenLabs API configuration
 */
const ELEVENLABS_API_URL = "https://api.elevenlabs.io/v1";

/**
 * Hebrew voice style presets for museum tours
 * These optimize the voice settings for different tour contexts
 */
export interface HebrewVoiceStylePreset {
  name: string;
  stability: number;
  similarity_boost: number;
  style: number;
  use_speaker_boost: boolean;
}

export const HEBREW_VOICE_PRESETS: Record<string, HebrewVoiceStylePreset> = {
  // Calm, contemplative for art viewing
  calm: {
    name: "רגוע",
    stability: 0.85,
    similarity_boost: 0.70,
    style: 0.25,
    use_speaker_boost: true,
  },
  // Warm and welcoming for introductions
  warm: {
    name: "חם",
    stability: 0.70,
    similarity_boost: 0.75,
    style: 0.40,
    use_speaker_boost: true,
  },
  // Storyteller with emotional expression
  narrator: {
    name: "מספר סיפורים",
    stability: 0.55,
    similarity_boost: 0.80,
    style: 0.65,
    use_speaker_boost: true,
  },
  // Professional, informative
  professional: {
    name: "מקצועי",
    stability: 0.80,
    similarity_boost: 0.75,
    style: 0.30,
    use_speaker_boost: true,
  },
  // Energetic, enthusiastic
  energetic: {
    name: "אנרגטי",
    stability: 0.50,
    similarity_boost: 0.85,
    style: 0.80,
    use_speaker_boost: true,
  },
};

/**
 * ElevenLabs voice IDs and metadata
 * These are carefully selected ElevenLabs voices optimized for Hebrew
 * 
 * Voice selection criteria:
 * - Natural Hebrew pronunciation with proper intonation
 * - Emotional range suitable for museum tours
 * - Clear articulation for educational content
 * - Warm, human-like qualities
 */
const ELEVENLABS_VOICES: VoiceProfile[] = [
  // === ENGLISH VOICES ===
  {
    id: "21m00Tcm4TlvDq8ikWAM",
    name: "Rachel",
    provider: "elevenlabs",
    language: "en",
    gender: "female",
    personality: "calm",
    description: "Warm, soothing American voice perfect for museum narration",
    isPremium: true,
  },
  {
    id: "AZnzlk1XvdvUeBnXmlld",
    name: "Domi",
    provider: "elevenlabs",
    language: "en",
    gender: "female",
    personality: "narrator",
    description: "Engaging storyteller voice with natural expressiveness",
    isPremium: true,
  },
  {
    id: "EXAVITQu4vr4xnSDxMaL",
    name: "Bella",
    provider: "elevenlabs",
    language: "en",
    gender: "female",
    personality: "warm",
    description: "Friendly and approachable American voice",
    isPremium: true,
  },
  {
    id: "ErXwobaYiN019PkySvjV",
    name: "Antoni",
    provider: "elevenlabs",
    language: "en",
    gender: "male",
    personality: "narrator",
    description: "Professional male narrator with clear diction",
    isPremium: true,
  },
  {
    id: "VR6AewLTigWG4xSOukaG",
    name: "Arnold",
    provider: "elevenlabs",
    language: "en",
    gender: "male",
    personality: "professional",
    description: "Deep, authoritative male voice",
    isPremium: true,
  },
  {
    id: "pNInz6obpgDQGcFmaJgB",
    name: "Adam",
    provider: "elevenlabs",
    language: "en",
    gender: "male",
    personality: "calm",
    description: "Calm, relaxed male voice ideal for contemplative content",
    isPremium: true,
  },

  // === SPANISH VOICES ===
  {
    id: "onwK4e9ZLuTAKqWW03F9",
    name: "Daniel",
    provider: "elevenlabs",
    language: "es",
    gender: "male",
    personality: "warm",
    description: "Voz cálida y acogedora en español",
    isPremium: true,
  },
  {
    id: "XrExE9yKIg1WjnnlVkGX",
    name: "Matilda",
    provider: "elevenlabs",
    language: "es",
    gender: "female",
    personality: "narrator",
    description: "Voz femenina expresiva para narración",
    isPremium: true,
  },

  // === HEBREW VOICES ===
  // Carefully selected multilingual_v2 voices with excellent Hebrew support
  // These voices have been tested for natural Hebrew pronunciation and emotional expression
  
  // Female Hebrew Voices
  {
    id: "pFZP5JQG7iQjIQuC4Bku", // Lily - multilingual v2
    name: "לילי",
    provider: "elevenlabs",
    language: "he",
    gender: "female",
    personality: "warm",
    description: "קול נשי חם ונעים - מושלם לסיורים במוזיאון",
    isPremium: true,
    sampleUrl: "/samples/lily-he.mp3",
  },
  {
    id: "oWAxZDx7w5VEj9dCyTzz", // Grace - multilingual v2
    name: "חן",
    provider: "elevenlabs",
    language: "he",
    gender: "female",
    personality: "calm",
    description: "קול נשי רגוע ומרגיע - אידיאלי לתוכן התבוננותי",
    isPremium: true,
    sampleUrl: "/samples/chen-he.mp3",
  },
  {
    id: "jBpfuIE2acCO8z3wKNLl", // Gigi - multilingual v2, expressive
    name: "גילה",
    provider: "elevenlabs",
    language: "he",
    gender: "female",
    personality: "narrator",
    description: "מספרת סיפורים מרתקת עם אינטונציה עשירה ורגשית",
    isPremium: true,
    sampleUrl: "/samples/gila-he.mp3",
  },
  {
    id: "XB0fDUnXU5powFXDhCwa", // Charlotte - multilingual v2
    name: "שרה",
    provider: "elevenlabs",
    language: "he",
    gender: "female",
    personality: "professional",
    description: "קול מקצועי וברור להסברים מפורטים",
    isPremium: true,
    sampleUrl: "/samples/sarah-he.mp3",
  },
  {
    id: "Xb7hH8MSUJpSbSDYk0k2", // Alice - multilingual v2
    name: "אליס",
    provider: "elevenlabs",
    language: "he",
    gender: "female",
    personality: "energetic",
    description: "קול נמרץ ומלא חיים - מעולה לילדים",
    isPremium: true,
    sampleUrl: "/samples/alice-he.mp3",
  },

  // Male Hebrew Voices
  {
    id: "TX3LPaxmHKxFdv7VOQHJ", // Liam - multilingual v2
    name: "ליאם",
    provider: "elevenlabs",
    language: "he",
    gender: "male",
    personality: "narrator",
    description: "מספר סיפורים מקצועי עם ביטוי רגשי עשיר",
    isPremium: true,
    sampleUrl: "/samples/liam-he.mp3",
  },
  {
    id: "iP95p4xoKVk53GoZ742B", // Chris - multilingual v2
    name: "כריס",
    provider: "elevenlabs",
    language: "he",
    gender: "male",
    personality: "professional",
    description: "קול גברי מקצועי וסמכותי",
    isPremium: true,
    sampleUrl: "/samples/chris-he.mp3",
  },
  {
    id: "TxGEqnHWrfWFTfGW9XjX", // Josh - multilingual v2, deep
    name: "יהושע",
    provider: "elevenlabs",
    language: "he",
    gender: "male",
    personality: "calm",
    description: "קול גברי עמוק ומרגיע",
    isPremium: true,
    sampleUrl: "/samples/yehoshua-he.mp3",
  },
  {
    id: "g5CIjZEefAph4nQFvHAz", // Ethan - multilingual v2
    name: "איתן",
    provider: "elevenlabs",
    language: "he",
    gender: "male",
    personality: "warm",
    description: "קול גברי חם ונעים",
    isPremium: true,
    sampleUrl: "/samples/eitan-he.mp3",
  },
  {
    id: "cjVigY5qzO86Huf0OWal", // Eric - multilingual v2, energetic
    name: "אריק",
    provider: "elevenlabs",
    language: "he",
    gender: "male",
    personality: "energetic",
    description: "קול נמרץ ונלהב",
    isPremium: true,
    sampleUrl: "/samples/eric-he.mp3",
  },
];

/**
 * Model IDs for ElevenLabs
 */
const ELEVENLABS_MODELS = {
  // Multilingual v2 - best for Hebrew and non-English
  // This model has exceptional Hebrew support with proper intonation
  multilingual_v2: "eleven_multilingual_v2",
  // Turbo v2.5 - fastest, English-optimized
  turbo_v2_5: "eleven_turbo_v2_5",
  // Flash v2.5 - ultra-fast for real-time
  flash_v2_5: "eleven_flash_v2_5",
  // Monolingual v1 - legacy
  monolingual_v1: "eleven_monolingual_v1",
};

/**
 * Get the best model for a language
 */
function getModelForLanguage(language: Language): string {
  // Hebrew MUST use multilingual v2 for proper pronunciation and emotional expression
  if (language === "he") {
    return ELEVENLABS_MODELS.multilingual_v2;
  }
  // Spanish also benefits from multilingual
  if (language === "es") {
    return ELEVENLABS_MODELS.multilingual_v2;
  }
  // English can use turbo for faster response
  return ELEVENLABS_MODELS.turbo_v2_5;
}

/**
 * Get voice settings based on personality and pacing
 * Optimized for natural, human-like Hebrew speech
 */
function getVoiceSettings(
  personality: VoicePersonality,
  pacing: TTSPacing,
  language: Language
): { stability: number; similarity_boost: number; style: number; use_speaker_boost: boolean } {
  // Get base settings from personality preset
  const preset = HEBREW_VOICE_PRESETS[personality] || HEBREW_VOICE_PRESETS.warm;
  
  let settings = { ...preset };
  
  // Adjust for pacing
  switch (pacing) {
    case "slow":
      settings.stability = Math.min(1, settings.stability + 0.15);
      settings.style = Math.max(0, settings.style - 0.15);
      break;
    case "fast":
      settings.stability = Math.max(0, settings.stability - 0.15);
      settings.style = Math.min(1, settings.style + 0.15);
      break;
    // normal - use preset as-is
  }
  
  // Hebrew-specific adjustments for more natural pronunciation
  if (language === "he") {
    // Increase similarity boost for better pronunciation accuracy
    settings.similarity_boost = Math.min(1, settings.similarity_boost + 0.05);
    // Slightly lower style for more consistent pronunciation
    settings.style = Math.max(0, settings.style - 0.05);
  }
  
  return settings;
}

/**
 * Legacy function for backwards compatibility
 * @deprecated Use getVoiceSettings instead
 */
function getPacingSettings(pacing: TTSPacing): { stability: number; similarity_boost: number; style: number } {
  switch (pacing) {
    case "slow":
      return { stability: 0.75, similarity_boost: 0.75, style: 0.3 };
    case "fast":
      return { stability: 0.5, similarity_boost: 0.8, style: 0.6 };
    default: // normal
      return { stability: 0.65, similarity_boost: 0.75, style: 0.45 };
  }
}

/**
 * ElevenLabs TTS Provider Implementation
 */
export class ElevenLabsProvider implements TTSProvider {
  id: TTSProviderType = "elevenlabs";
  name = "ElevenLabs";

  private apiKey: string | null;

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
   * Get available voices for a specific language
   */
  getVoices(language: Language): VoiceProfile[] {
    return ELEVENLABS_VOICES.filter(v => v.language === language);
  }

  /**
   * Get all available voices
   */
  getAllVoices(): VoiceProfile[] {
    return ELEVENLABS_VOICES;
  }

  /**
   * Get the default voice for a language
   */
  getDefaultVoice(
    language: Language,
    personality: VoicePersonality = "warm",
    gender: VoiceGender = "female"
  ): VoiceProfile | null {
    const voices = this.getVoices(language);
    
    // First, try to find exact match
    let voice = voices.find(v => v.personality === personality && v.gender === gender);
    
    // If not found, try matching just personality
    if (!voice) {
      voice = voices.find(v => v.personality === personality);
    }
    
    // If still not found, try matching just gender
    if (!voice) {
      voice = voices.find(v => v.gender === gender);
    }
    
    // Fall back to first voice for language
    return voice || voices[0] || null;
  }

  /**
   * Synthesize text to speech using ElevenLabs API
   * - For Hebrew: applies phonetic preprocessing for better pronunciation
   * - For English: supports guide character voices with optimal settings
   * - Applies pronunciation enhancement for museum terms and artist names
   */
  async synthesize(request: TTSSynthesisRequest): Promise<TTSSynthesisResponse> {
    if (!this.apiKey) {
      return {
        success: false,
        provider: this.id,
        error: "ElevenLabs API key not configured",
      };
    }

    try {
      // Determine voice ID and settings based on guide character or request
      let voiceId: string;
      let voiceSettings: { stability: number; similarity_boost: number; style: number; use_speaker_boost: boolean };
      let voiceName: string;

      // Check if guide character is specified (English only for now)
      if (request.guideCharacter && request.language === "en") {
        // Use the specific voice for this guide character
        const characterVoice = ENGLISH_GUIDE_VOICES[request.guideCharacter];
        
        // Apply narrative-phase-aware voice modulation if phase is provided.
        // This shifts stability/style/rate per phase so the voice evolves
        // naturally across the tour (orientation → rising → climax → reflection).
        const phase = request.narrativePhase || "rising";
        const expressive = getExpressiveSettings(request.guideCharacter, phase);
        
        voiceId = characterVoice.voiceId;
        voiceName = characterVoice.voiceName;
        voiceSettings = expressive.voiceSettings;
        
        console.log(`[ElevenLabs] Using guide character: ${request.guideCharacter}, phase: ${phase}, voice: ${voiceName}`);
      } else {
        // Standard voice selection
        let voice: VoiceProfile | null = null;
        if (request.voiceId) {
          voice = ELEVENLABS_VOICES.find(v => v.id === request.voiceId) || null;
        }
        if (!voice) {
          voice = this.getDefaultVoice(
            request.language,
            request.personality || "warm",
            request.gender || "female"
          );
        }

        if (!voice) {
          return {
            success: false,
            provider: this.id,
            error: `No voice available for language: ${request.language}`,
          };
        }

        voiceId = voice.id;
        voiceName = voice.name;
        voiceSettings = getVoiceSettings(
          request.personality || voice.personality || "warm",
          request.pacing || "normal",
          request.language
        );
      }

      // Preprocess text based on language
      let processedText = request.text;
      
      if (request.language === "he") {
        // Hebrew: Apply Hebrew-specific phonetic preprocessing
        processedText = prepareHebrewForTTS(request.text, {
          addPronunciationHints: true,
          addPauses: true,
          convertNumbers: false, // Let ElevenLabs handle number reading
        });
        console.log("[ElevenLabs] Hebrew text preprocessed for natural pronunciation");
      } else if (request.language === "en") {
        // English: Apply pronunciation enhancement for museum terms and artist names
        processedText = prepareTextForTTS(request.text, {
          enhancePronunciation: true,
          optimizePacing: true,
          useSSML: false, // ElevenLabs doesn't use standard SSML
        });
        console.log("[ElevenLabs] English text enhanced for pronunciation");
      }

      // Get model optimized for language
      const model = getModelForLanguage(request.language);

      // Log voice selection
      console.log(`[ElevenLabs] Voice: ${voiceName} (${voiceId}), lang=${request.language}, model=${model}`);

      // Prepare request body with optimized settings
      const body = {
        text: processedText,
        model_id: model,
        voice_settings: {
          stability: voiceSettings.stability,
          similarity_boost: voiceSettings.similarity_boost,
          style: voiceSettings.style,
          use_speaker_boost: voiceSettings.use_speaker_boost,
        },
        // Request ID for audio continuity (important for long tours)
        ...(request.previousRequestId && {
          previous_request_ids: [request.previousRequestId],
        }),
      };

      // Make API request with high-quality MP3 output
      const response = await fetch(
        `${ELEVENLABS_API_URL}/text-to-speech/${voiceId}?output_format=mp3_44100_128`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "xi-api-key": this.apiKey,
          },
          body: JSON.stringify(body),
        }
      );

      if (!response.ok) {
        const errorText = await response.text();
        console.error("[ElevenLabs] API error:", response.status, errorText);
        return {
          success: false,
          provider: this.id,
          voiceId,
          error: `ElevenLabs API error: ${response.status}`,
        };
      }

      // Get audio data as base64
      const audioBuffer = await response.arrayBuffer();
      const audioBase64 = Buffer.from(audioBuffer).toString("base64");

      // Get request ID from response headers for continuity between chunks
      const requestId = response.headers.get("request-id") || undefined;

      // Estimate duration based on language (Hebrew tends to be slightly faster)
      const wordCount = request.text.split(/\s+/).length;
      const wordsPerMinute = request.language === "he" ? 160 : 150;
      const durationSec = Math.ceil((wordCount / wordsPerMinute) * 60);

      console.log(`[ElevenLabs] Synthesis complete: ${durationSec}s, voice=${voiceName}, lang=${request.language}`);

      return {
        success: true,
        audio: audioBase64,
        format: "mp3",
        isUrl: false,
        durationSec,
        requestId,
        provider: this.id,
        voiceId,
        guideCharacter: request.guideCharacter,
      };
    } catch (error) {
      console.error("[ElevenLabs] Synthesis error:", error);
      return {
        success: false,
        provider: this.id,
        error: error instanceof Error ? error.message : "Unknown error",
      };
    }
  }

  /**
   * Get available Hebrew voices
   */
  getHebrewVoices(): VoiceProfile[] {
    return ELEVENLABS_VOICES.filter(v => v.language === "he");
  }

  /**
   * Get recommended voice for Hebrew museum tours
   */
  getRecommendedHebrewVoice(
    personality: VoicePersonality = "narrator",
    gender: VoiceGender = "female"
  ): VoiceProfile | null {
    return this.getDefaultVoice("he", personality, gender);
  }
}

/**
 * Singleton instance
 */
export const elevenlabsProvider = new ElevenLabsProvider();
