import { NextRequest, NextResponse } from "next/server";
import type { TTSResponse } from "@/types/tour";
import {
  VOICE_SYSTEM_PROMPT,
  chunkText,
  estimateDuration,
  type VoicePacing,
  type VoiceStyle,
} from "@/lib/voice-config";
import { ttsService } from "@/lib/tts";
import type { Language } from "@/lib/i18n/languages";
import type { VoicePersonality, VoiceGender, TTSPacing, VoiceProfile, GuideCharacterType } from "@/lib/tts/types";

/**
 * Extended TTS Request with new voice options
 */
interface ExtendedTTSRequest {
  text: string;
  language?: Language;
  voiceStyle?: VoiceStyle;
  voiceId?: string;
  personality?: VoicePersonality;
  gender?: VoiceGender;
  pacing?: VoicePacing | TTSPacing;
  stopId?: string;
  requestId?: string;
  previousRequestId?: string;
  usePremium?: boolean;
  /** Guide character for voice selection (overrides personality/gender) */
  guideCharacter?: GuideCharacterType;
}

/**
 * Extended TTS Response with audio data
 */
interface ExtendedTTSResponse extends TTSResponse {
  audio?: string;
  audioFormat?: "mp3" | "wav" | "ogg" | "pcm";
  isAudioUrl?: boolean;
  voices?: VoiceProfile[];
  isPremiumVoice?: boolean;
}

/**
 * POST /api/voice/tts
 * Converts text to speech with natural, human-like voices
 * Supports Hebrew, English, and Spanish with high-quality providers
 *
 * Request body:
 * - text: string (the text to synthesize)
 * - language?: "en" | "es" | "he" (default: "en")
 * - voiceId?: string (specific voice ID to use)
 * - personality?: "calm" | "warm" | "narrator" | "professional" | "energetic"
 * - gender?: "male" | "female" | "neutral"
 * - pacing?: "slow" | "normal" | "fast" or "calm" | "normal" | "fast" | "noisy"
 * - usePremium?: boolean (prefer ElevenLabs over browser TTS)
 * - requestId?: string (for audio continuity)
 * - previousRequestId?: string (for audio continuity between chunks)
 *
 * Response:
 * - success: boolean
 * - audio?: string (base64 encoded audio or URL)
 * - audioFormat?: "mp3" | "wav" | "ogg" | "pcm"
 * - chunks: Array of text chunks (for browser fallback)
 * - totalDurationSec: Total estimated duration
 * - isPremiumVoice: Whether premium voice was used
 */
export async function POST(request: NextRequest): Promise<NextResponse<ExtendedTTSResponse>> {
  try {
    const body: ExtendedTTSRequest = await request.json();
    const {
      text,
      language = "en",
      voiceStyle = "normal",
      voiceId,
      personality,
      gender,
      pacing = "normal",
      requestId,
      previousRequestId,
      usePremium = true,
      guideCharacter,
    } = body;

    if (!text) {
      return NextResponse.json(
        {
          success: false,
          chunks: [],
          totalDurationSec: 0,
          cached: false,
          pacing: "normal",
          voiceStyle: "normal",
          error: "text is required",
        },
        { status: 400 }
      );
    }

    // Log request
    console.log(`[TTS] Request: ${text.substring(0, 50)}... | lang=${language} | pacing=${pacing}${guideCharacter ? ` | character=${guideCharacter}` : ""}`);

    // Map voice style to personality if not specified
    const finalPersonality: VoicePersonality = personality || 
      (voiceStyle === "calm" ? "calm" : voiceStyle === "expressive" ? "narrator" : "warm");

    // Map pacing
    const ttsPacing: TTSPacing = 
      pacing === "calm" || pacing === "slow" ? "slow" :
      pacing === "fast" ? "fast" : "normal";

    // Try premium TTS (ElevenLabs) if available and requested
    if (usePremium && ttsService.isPremiumAvailable()) {
      const result = await ttsService.synthesize({
        text,
        language: language as Language,
        voiceId,
        personality: finalPersonality,
        gender: gender as VoiceGender,
        pacing: ttsPacing,
        requestId,
        previousRequestId,
        // Guide character overrides personality/gender with specific voice
        guideCharacter,
      });

      if (result.success && result.audio) {
        console.log(`[TTS] ElevenLabs success: ${result.durationSec}s, voice=${result.voiceId}`);
        
        // Chunk text for progress tracking
        const textChunks = chunkText(text, pacing as VoicePacing);

        return NextResponse.json({
          success: true,
          audio: result.audio,
          audioFormat: result.format,
          isAudioUrl: result.isUrl,
          chunks: textChunks.map((chunkText, index) => ({
            text: chunkText,
            durationSec: estimateDuration(chunkText, pacing as VoicePacing),
            index,
          })),
          totalDurationSec: result.durationSec || 0,
          cached: false,
          pacing: pacing as VoicePacing,
          voiceStyle: voiceStyle as VoiceStyle,
          isPremiumVoice: true,
        });
      }

      console.warn(`[TTS] ElevenLabs failed, falling back to browser TTS:`, result.error);
    }

    // Fallback: Return chunks for browser TTS
    console.log("[TTS] Using browser TTS fallback");

    // Chunk the text for smooth playback
    const textChunks = chunkText(text, pacing as VoicePacing);

    // Build response chunks with duration estimates
    const chunks = textChunks.map((chunkText, index) => ({
      text: chunkText,
      durationSec: estimateDuration(chunkText, pacing as VoicePacing),
      index,
    }));

    const totalDurationSec = chunks.reduce((sum, c) => sum + c.durationSec, 0);

    return NextResponse.json({
      success: true,
      chunks,
      totalDurationSec,
      cached: false,
      pacing: pacing as VoicePacing,
      voiceStyle: voiceStyle as VoiceStyle,
      isPremiumVoice: false,
    });
  } catch (error) {
    console.error("[TTS] Error:", error);
    return NextResponse.json(
      {
        success: false,
        chunks: [],
        totalDurationSec: 0,
        cached: false,
        pacing: "normal",
        voiceStyle: "normal",
        error: "Failed to generate speech",
      },
      { status: 500 }
    );
  }
}

/**
 * GET /api/voice/tts
 * Get available voices for a language
 *
 * Query params:
 * - language?: "en" | "es" | "he" (default: all)
 *
 * Response:
 * - voices: Array of available voice profiles
 * - isPremiumAvailable: Whether ElevenLabs is configured
 */
export async function GET(request: NextRequest): Promise<NextResponse> {
  try {
    const { searchParams } = new URL(request.url);
    const language = searchParams.get("language") as Language | null;

    const voices = language 
      ? ttsService.getVoices(language)
      : [
          ...ttsService.getVoices("en"),
          ...ttsService.getVoices("es"),
          ...ttsService.getVoices("he"),
        ];

    return NextResponse.json({
      success: true,
      voices,
      isPremiumAvailable: ttsService.isPremiumAvailable(),
      defaultVoice: language ? ttsService.getDefaultVoice(language) : null,
    });
  } catch (error) {
    console.error("[TTS] Error fetching voices:", error);
    return NextResponse.json(
      { success: false, error: "Failed to fetch voices" },
      { status: 500 }
    );
  }
}
