import { NextRequest, NextResponse } from "next/server";
import { checkRateLimit, commitRateLimitTicket, isRateLimited, RATE_LIMIT_TTS, checkTTSCharBudget } from "@/lib/rate-limit";
import type { TTSResponse } from "@/types/tour";
import {
  VOICE_SYSTEM_PROMPT,
  chunkText,
  estimateDuration,
  type VoicePacing,
  type VoiceStyle,
} from "@/lib/voice-config";
import { ttsService, chunkForLongform, huggingFaceProvider, getHFQualityMetrics } from "@/lib/tts";
import { synthesizeWithEdge, isEdgeTTSAvailable, getPacingRate, getPacingPitch } from "@/lib/tts/edge-provider";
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
  /** 
   * Use longform chunking (45-90 seconds) instead of short (10-18 seconds)
   * 
   * IMPORTANT: Longform is preferred for narration content.
   * Short chunking should only be used for directions/Q&A.
   */
  useLongform?: boolean;
  /**
   * Prefer Hugging Face open-source TTS over commercial providers.
   * When true, HF models are tried first (with automatic failover).
   */
  preferHuggingFace?: boolean;
  /**
   * Preload: array of upcoming text segments to synthesize in background.
   * Enables smooth gapless playback on tour progression.
   */
  preloadTexts?: string[];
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
  // ── Rate limiting: TTS burns external API quota ──
  const rlResult = checkRateLimit(request, RATE_LIMIT_TTS);
  if (isRateLimited(rlResult)) return rlResult as NextResponse<ExtendedTTSResponse>;
  const rateLimitTicket = rlResult;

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
      narrativePhase,
      useLongform = false,
      preferHuggingFace = false,
      preloadTexts,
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

    // ── Input size cap: prevent abuse of TTS as a free speech service ──
    const MAX_TTS_CHARS = 5000;

    // ── SECURITY: Daily character budget to prevent denial-of-wallet ──
    const budgetExceeded = checkTTSCharBudget(request, text.length);
    if (budgetExceeded) return budgetExceeded as NextResponse<ExtendedTTSResponse>;

    if (text.length > MAX_TTS_CHARS) {
      return NextResponse.json(
        {
          success: false,
          chunks: [],
          totalDurationSec: 0,
          cached: false,
          pacing: "normal",
          voiceStyle: "normal",
          error: `Text exceeds maximum length of ${MAX_TTS_CHARS} characters`,
        },
        { status: 400 }
      );
    }

    // Log request
    const chunkMode = useLongform ? "longform (45-90s)" : "short (10-18s)";
    console.log(`[TTS] Request: ${text.substring(0, 50)}... | lang=${language} | pacing=${pacing} | ${chunkMode}${guideCharacter ? ` | character=${guideCharacter}` : ""}`);

    // ══════════════════════════════════════════════════════════════════════
    // HUMANITY GATE: Validate narration before synthesis.
    // If it fails with "add_pauses", auto-enhance.
    // Other failures are logged (caller is responsible for regeneration).
    // ══════════════════════════════════════════════════════════════════════
    let finalText = text;
    try {
      const { performHumanityCheck, enhanceForHumanity } = await import("@/lib/tts/humanity-check");
      const humanityResult = performHumanityCheck(text, {
        language: language as Language,
        strictness: "normal",
      });

      if (!humanityResult.passed) {
        console.log(`[TTS] Humanity check FAILED (score: ${humanityResult.score}, action: ${humanityResult.recommendedAction})`);
        console.log(`[TTS]   Issues: ${humanityResult.issues.join("; ")}`);

        if (humanityResult.recommendedAction === "add_pauses") {
          // Safe auto-enhancement: add pauses and natural markers
          finalText = enhanceForHumanity(text, language as Language);
          const recheck = performHumanityCheck(finalText, { language: language as Language });
          console.log(`[TTS]   Auto-enhanced: score ${humanityResult.score} → ${recheck.score}`);
        } else {
          // Log the failure — caller should regenerate, but we still
          // synthesize the current text rather than silently degrading.
          console.warn(`[TTS]   Narration needs ${humanityResult.recommendedAction}. Proceeding with current text.`);
        }
      } else {
        console.log(`[TTS] Humanity check passed (score: ${humanityResult.score})`);
      }
    } catch (humanityErr) {
      // Non-fatal — don't block TTS if humanity check itself fails
      console.warn(`[TTS] Humanity check error:`, humanityErr instanceof Error ? humanityErr.message : humanityErr);
    }

    // Map voice style to personality if not specified
    const finalPersonality: VoicePersonality = personality || 
      (voiceStyle === "calm" ? "calm" : voiceStyle === "expressive" ? "narrator" : "warm");

    // Map pacing
    const ttsPacing: TTSPacing = 
      pacing === "calm" || pacing === "slow" ? "slow" :
      pacing === "fast" ? "fast" : "normal";

    // ══════════════════════════════════════════════════════════════════════
    // PRELOADING: Fire-and-forget synthesis for upcoming segments
    // ══════════════════════════════════════════════════════════════════════
    if (preloadTexts && preloadTexts.length > 0) {
      const preloadCount = Math.min(preloadTexts.length, 3); // Limit to 3
      console.log(`[TTS] Preloading ${preloadCount} upcoming segments in background`);

      // Don't await — these synthesize in the background
      for (let i = 0; i < preloadCount; i++) {
        ttsService.synthesize({
          text: preloadTexts[i],
          language: language as Language,
          guideCharacter,
          pacing: ttsPacing,
        }).catch(err => {
          console.warn(`[TTS] Preload ${i + 1} failed:`, err instanceof Error ? err.message : err);
        });
      }
    }

    // ══════════════════════════════════════════════════════════════════════
    // HUGGING FACE DIRECT: When preferHuggingFace is set, try HF first
    // ══════════════════════════════════════════════════════════════════════
    if (preferHuggingFace && huggingFaceProvider.isAvailable()) {
      console.log(`[TTS] Hugging Face preferred — trying open-source models first`);
      try {
        const hfVoiceId = `hf_${guideCharacter || "warm"}`;
        const hfResult = await huggingFaceProvider.synthesizeSSML(finalText, hfVoiceId, {
          isSSML: false,
          format: "wav",
          rate: ttsPacing === "slow" ? 0.85 : ttsPacing === "fast" ? 1.15 : 1.0,
        });

        if (hfResult.audioBase64) {
          console.log(`[TTS] ✓ Hugging Face success: ${hfResult.durationSec.toFixed(1)}s, voice=${hfVoiceId}`);

          const textChunks = useLongform
            ? chunkForLongform(finalText, pacing as VoicePacing)
            : null;

          commitRateLimitTicket(rateLimitTicket);
          return NextResponse.json({
            success: true,
            audio: hfResult.audioBase64,
            audioFormat: hfResult.format,
            isAudioUrl: false,
            chunks: textChunks
              ? textChunks.chunks.map(chunk => ({
                  text: chunk.text,
                  durationSec: chunk.estimatedDurationSec,
                  index: chunk.index,
                  isFirst: chunk.isFirst,
                  isLast: chunk.isLast,
                }))
              : chunkText(finalText, pacing as VoicePacing).map((ct, i) => ({
                  text: ct,
                  durationSec: estimateDuration(ct, pacing as VoicePacing),
                  index: i,
                })),
            totalDurationSec: hfResult.durationSec,
            cached: hfResult.cached,
            pacing: pacing as VoicePacing,
            voiceStyle: voiceStyle as VoiceStyle,
            isPremiumVoice: true,
            ttsProvider: "huggingface",
            chunkingMode: useLongform ? "longform" : "short",
          });
        }
      } catch (hfError) {
        console.warn(`[TTS] Hugging Face direct failed, falling back to service:`, hfError instanceof Error ? hfError.message : hfError);
      }
    }

    // Try premium TTS (ElevenLabs) if available and requested
    if (usePremium && ttsService.isPremiumAvailable()) {
      const result = await ttsService.synthesize({
        text: finalText,
        language: language as Language,
        voiceId,
        personality: finalPersonality,
        gender: gender as VoiceGender,
        pacing: ttsPacing,
        requestId,
        previousRequestId,
        // Guide character overrides personality/gender with specific voice
        guideCharacter,
        narrativePhase: narrativePhase as "orientation" | "rising" | "climax" | "reflection" | undefined,
      });

      if (result.success && result.audio) {
        console.log(`[TTS] ElevenLabs success: ${result.durationSec}s, voice=${result.voiceId}`);
        
        // Chunk text for progress tracking
        // Use longform (45-90s) or short (10-18s) based on request
        if (useLongform) {
          const longformResult = chunkForLongform(finalText, pacing as VoicePacing);
          
          commitRateLimitTicket(rateLimitTicket);
          return NextResponse.json({
            success: true,
            audio: result.audio,
            audioFormat: result.format,
            isAudioUrl: result.isUrl,
            chunks: longformResult.chunks.map((chunk) => ({
              text: chunk.text,
              durationSec: chunk.estimatedDurationSec,
              index: chunk.index,
              isFirst: chunk.isFirst,
              isLast: chunk.isLast,
              crossfade: chunk.crossfade,
            })),
            totalDurationSec: result.durationSec || longformResult.totalDurationSec,
            cached: false,
            pacing: pacing as VoicePacing,
            voiceStyle: voiceStyle as VoiceStyle,
            isPremiumVoice: true,
            chunkingMode: "longform",
          });
        }
        
        // Short chunking (legacy mode for directions/Q&A)
        const textChunks = chunkText(finalText, pacing as VoicePacing);

        commitRateLimitTicket(rateLimitTicket);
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
          chunkingMode: "short",
        });
      }

      console.warn(`[TTS] ElevenLabs failed, falling back:`, result.error);
    }

    // ══════════════════════════════════════════════════════════════════════
    // EDGE TTS FALLBACK: Free Azure-quality neural voices (no API key)
    // ══════════════════════════════════════════════════════════════════════
    if (isEdgeTTSAvailable()) {
      console.log(`[TTS] Using Edge TTS (free neural voices) for: "${finalText.substring(0, 50)}..."`);
      try {
        const edgeResult = await synthesizeWithEdge(finalText, language as Language, {
          rate: getPacingRate(pacing),
          pitch: getPacingPitch(pacing),
        });

        const audioBase64 = edgeResult.audioBuffer.toString("base64");

        const textChunks = useLongform
          ? chunkForLongform(finalText, pacing as VoicePacing)
          : null;

        console.log(`[TTS] ✓ Edge TTS success: ${edgeResult.durationSec.toFixed(1)}s, voice=${edgeResult.voiceName}`);

        commitRateLimitTicket(rateLimitTicket);
        return NextResponse.json({
          success: true,
          audio: audioBase64,
          audioFormat: "mp3",
          isAudioUrl: false,
          chunks: textChunks
            ? textChunks.chunks.map((chunk) => ({
                text: chunk.text,
                durationSec: chunk.estimatedDurationSec,
                index: chunk.index,
                isFirst: chunk.isFirst,
                isLast: chunk.isLast,
              }))
            : chunkText(finalText, pacing as VoicePacing).map((ct, i) => ({
                text: ct,
                durationSec: estimateDuration(ct, pacing as VoicePacing),
                index: i,
              })),
          totalDurationSec: edgeResult.durationSec,
          cached: false,
          pacing: pacing as VoicePacing,
          voiceStyle: voiceStyle as VoiceStyle,
          isPremiumVoice: true,
          ttsProvider: "edge-neural",
          chunkingMode: useLongform ? "longform" : "short",
        });
      } catch (edgeError) {
        console.error(`[TTS] Edge TTS failed:`, edgeError instanceof Error ? edgeError.message : edgeError);
      }
    }

    // Last resort: text-only (no audio)
    console.log("[TTS] No TTS provider available — text-only mode");

    const textChunks = chunkText(finalText, pacing as VoicePacing);
    const chunks = textChunks.map((chunkText, index) => ({
      text: chunkText,
      durationSec: estimateDuration(chunkText, pacing as VoicePacing),
      index,
    }));
    const totalDurationSec = chunks.reduce((sum, c) => sum + c.durationSec, 0);

    commitRateLimitTicket(rateLimitTicket);
    return NextResponse.json({
      success: true,
      chunks,
      totalDurationSec,
      cached: false,
      pacing: pacing as VoicePacing,
      voiceStyle: voiceStyle as VoiceStyle,
      isPremiumVoice: false,
      chunkingMode: "short",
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

    // Include Hugging Face voices if available
    let hfVoices: { voiceId: string; name: string; style?: string }[] = [];
    if (huggingFaceProvider.isAvailable()) {
      const hfVoiceList = await huggingFaceProvider.listVoices(language || undefined);
      hfVoices = hfVoiceList.map(v => ({
        voiceId: v.voiceId,
        name: v.name,
        style: v.style,
      }));
    }

    return NextResponse.json({
      success: true,
      voices,
      huggingFaceVoices: hfVoices,
      isPremiumAvailable: ttsService.isPremiumAvailable(),
      isHuggingFaceAvailable: huggingFaceProvider.isAvailable(),
      defaultVoice: language ? ttsService.getDefaultVoice(language) : null,
      qualityMetrics: getHFQualityMetrics(),
    });
  } catch (error) {
    console.error("[TTS] Error fetching voices:", error);
    return NextResponse.json(
      { success: false, error: "Failed to fetch voices" },
      { status: 500 }
    );
  }
}
