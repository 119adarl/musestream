import { NextRequest, NextResponse } from "next/server";
import { checkRateLimit, commitRateLimitTicket, isRateLimited, RATE_LIMIT_TTS, checkTTSCharBudget } from "@/lib/rate-limit";
import { emitFailure, FAILURE_CODES } from "@/lib/pipeline-telemetry";
import type { TTSResponse } from "@/types/tour";
import {
  chunkText,
  estimateDuration,
  type VoicePacing,
  type VoiceStyle,
} from "@/lib/voice-config";
import { ttsService, chunkForLongform, huggingFaceProvider, getHFQualityMetrics } from "@/lib/tts";
import type { Language } from "@/lib/i18n/languages";
import type { VoicePersonality, VoiceGender, TTSPacing, VoiceProfile, GuideCharacterType } from "@/lib/tts/types";

// ── Cost optimization imports ────────────────────────────────────────────────
import { generateRedisCacheKey, redisTTSCache } from "@/lib/tts/redis-cache";
import { synthesizeWithTier, detectUserTier, type UserTier } from "@/lib/tts/tier-router";
import { trackTTSUsage, hashTextForTracking, startUsageTracking } from "@/lib/tts/usage-tracker";

// Start usage tracking on module load
startUsageTracking();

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
  /** Tour ID for analytics tracking and batch optimization */
  tourId?: string;
  /** Museum ID for analytics grouping */
  museumId?: string;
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
  /**
   * Override user tier for this request (normally detected from headers).
   * Values: "premium" | "standard" | "free" | "pre-generated"
   */
  userTier?: UserTier;
}

/**
 * Extended TTS Response with audio data
 */
interface ExtendedTTSResponse extends TTSResponse {
  audio?: string;
  /** CDN URL for pre-cached audio (preferred over base64 when available) */
  cdnUrl?: string;
  audioFormat?: "mp3" | "wav" | "ogg" | "pcm" | "opus";
  isAudioUrl?: boolean;
  voices?: VoiceProfile[];
  isPremiumVoice?: boolean;
  /** Cost tracking: estimated cost in USD for this request */
  costUSD?: number;
  /** Cost tracking: user tier that handled this request */
  userTier?: string;
  /** Structured failover trace for observability */
  failoverTrace?: import("@/lib/tts/provider-health").FailoverTrace;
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
      useLongform = false,
      preferHuggingFace = false,
      preloadTexts,
    } = body;

    if (!text) {
      const fe = emitFailure(FAILURE_CODES.TTS_MISSING_TEXT, "tts_synthesize", 400, "text is required");
      return NextResponse.json(
        {
          success: false,
          chunks: [],
          totalDurationSec: 0,
          cached: false,
          pacing: "normal",
          voiceStyle: "normal",
          error: "text is required",
          failureEvent: fe,
        },
        { status: 400 }
      );
    }

    // ── Input size cap: prevent abuse of TTS as a free speech service ──
    // Narration can be long (up to ~10K chars for rich stops). Hard cap at 15K
    // to prevent abuse while allowing real narration through.
    const MAX_TTS_CHARS = 15_000;
    const SINGLE_REQUEST_LIMIT = 5000; // Individual TTS API call limit

    // ── SECURITY: Daily character budget to prevent denial-of-wallet ──
    const budgetExceeded = checkTTSCharBudget(request, text.length);
    if (budgetExceeded) return budgetExceeded as NextResponse<ExtendedTTSResponse>;

    if (text.length > MAX_TTS_CHARS) {
      const fe = emitFailure(FAILURE_CODES.TTS_TEXT_TOO_LONG, "tts_synthesize", 400, `Text exceeds maximum length of ${MAX_TTS_CHARS} characters`, { charCount: text.length, maxChars: MAX_TTS_CHARS });
      return NextResponse.json(
        {
          success: false,
          chunks: [],
          totalDurationSec: 0,
          cached: false,
          pacing: "normal",
          voiceStyle: "normal",
          error: `Text exceeds maximum length of ${MAX_TTS_CHARS} characters`,
          failureEvent: fe,
        },
        { status: 400 }
      );
    }

    // Auto-truncate to SINGLE_REQUEST_LIMIT for now (chunking handled client-side)
    const effectiveText = text.length > SINGLE_REQUEST_LIMIT
      ? text.slice(0, SINGLE_REQUEST_LIMIT - 3) + "..."
      : text;

    const requestStartMs = Date.now();

    // Log request
    const chunkMode = useLongform ? "longform (45-90s)" : "short (10-18s)";
    console.log(`[TTS] Request: ${text.substring(0, 50)}... | lang=${language} | pacing=${pacing} | ${chunkMode}${guideCharacter ? ` | character=${guideCharacter}` : ""}`);

    // ══════════════════════════════════════════════════════════════════════
    // DETECT USER TIER (from headers, JWT, or request body override)
    // ══════════════════════════════════════════════════════════════════════
    const userTier: UserTier = body.userTier || detectUserTier(request.headers);
    console.log(`[TTS] User tier: ${userTier}`);

    // ══════════════════════════════════════════════════════════════════════
    // REDIS CACHE CHECK — before any processing or provider calls
    // All tiers benefit from cache. This is the #1 cost saver.
    // ══════════════════════════════════════════════════════════════════════
    const cacheKey = generateRedisCacheKey(
      text,
      voiceId || `default_${language}`,
      language,
      pacing as string
    );
    const textHash = hashTextForTracking(text);

    try {
      const cachedEntry = await redisTTSCache.get(cacheKey);
      if (cachedEntry) {
        console.log(`[TTS] Redis CACHE HIT — serving instantly (${cachedEntry.durationSec}s, ${cachedEntry.provider})`);

        // Track cache hit
        trackTTSUsage({
          timestamp: Date.now(),
          tourId: body.tourId,
          stopId: body.stopId,
          museumId: body.museumId,
          charCount: text.length,
          textHash,
          language,
          voiceId: cachedEntry.voiceId,
          provider: `cache:${cachedEntry.provider}`,
          userTier,
          cacheHit: true,
          cdnHit: !!cachedEntry.cdnUrl,
          costUSD: 0,
          durationSec: cachedEntry.durationSec,
          latencyMs: Date.now() - requestStartMs,
        });

        const audioData = cachedEntry.audioBase64 || undefined;
        const cdnUrl = cachedEntry.cdnUrl || undefined;

        // Build chunk data for the response
        const textChunks = useLongform
          ? chunkForLongform(effectiveText, pacing as VoicePacing)
          : null;

        commitRateLimitTicket(rateLimitTicket);
        return NextResponse.json({
          success: true,
          audio: audioData,
          cdnUrl,
          audioFormat: cachedEntry.format,
          isAudioUrl: !!cdnUrl,
          chunks: textChunks
            ? textChunks.chunks.map((chunk) => ({
                text: chunk.text,
                durationSec: chunk.estimatedDurationSec,
                index: chunk.index,
                isFirst: chunk.isFirst,
                isLast: chunk.isLast,
              }))
            : chunkText(effectiveText, pacing as VoicePacing).map((ct, i) => ({
                text: ct,
                durationSec: estimateDuration(ct, pacing as VoicePacing),
                index: i,
              })),
          totalDurationSec: cachedEntry.durationSec,
          cached: true,
          pacing: pacing as VoicePacing,
          voiceStyle: voiceStyle as VoiceStyle,
          isPremiumVoice: cachedEntry.provider === "elevenlabs",
          ttsProvider: cachedEntry.provider,
          chunkingMode: useLongform ? "longform" : "short",
          costUSD: 0,
          userTier,
        });
      }
    } catch (cacheErr) {
      // Non-fatal — proceed to synthesis if cache check fails
      console.warn(`[TTS] Redis cache error:`, cacheErr instanceof Error ? cacheErr.message : cacheErr);
    }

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
          finalText = enhanceForHumanity(text, language as Language);
          const recheck = performHumanityCheck(finalText, { language: language as Language });
          console.log(`[TTS]   Auto-enhanced: score ${humanityResult.score} → ${recheck.score}`);
        } else {
          console.warn(`[TTS]   Narration needs ${humanityResult.recommendedAction}. Proceeding with current text.`);
        }
      } else {
        console.log(`[TTS] Humanity check passed (score: ${humanityResult.score})`);
      }
    } catch (humanityErr) {
      console.warn(`[TTS] Humanity check error:`, humanityErr instanceof Error ? humanityErr.message : humanityErr);
    }

    // Map pacing
    const ttsPacing: TTSPacing = 
      pacing === "calm" || pacing === "slow" ? "slow" :
      pacing === "fast" ? "fast" : "normal";

    // ══════════════════════════════════════════════════════════════════════
    // PRELOADING: Fire-and-forget synthesis for upcoming segments
    // ══════════════════════════════════════════════════════════════════════
    if (preloadTexts && preloadTexts.length > 0) {
      const preloadCount = Math.min(preloadTexts.length, 3);
      console.log(`[TTS] Preloading ${preloadCount} upcoming segments in background`);

      for (let i = 0; i < preloadCount; i++) {
        // Use tier router for preloads too (respects cache + tier)
        synthesizeWithTier({
          text: preloadTexts[i],
          language: language as Language,
          guideCharacter,
          pacing: ttsPacing,
          userTier,
        }).catch(err => {
          console.warn(`[TTS] Preload ${i + 1} failed:`, err instanceof Error ? err.message : err);
        });
      }
    }

    // ══════════════════════════════════════════════════════════════════════
    // TIERED SYNTHESIS: Route through tier-aware provider chain
    //
    // Premium:  ElevenLabs → Edge TTS → text-only
    // Standard: Edge TTS → HuggingFace → text-only
    // Free:     Edge TTS → text-only
    //
    // Results are automatically cached in Redis + CDN (for premium).
    // ══════════════════════════════════════════════════════════════════════
    const tierResult = await synthesizeWithTier({
      text: finalText,
      language: language as Language,
      voiceId,
      personality: personality || (voiceStyle === "calm" ? "calm" : voiceStyle === "expressive" ? "narrator" : "warm") as VoicePersonality,
      gender: gender as VoiceGender,
      pacing: ttsPacing,
      guideCharacter,
      userTier,
      requestId,
      previousRequestId,
    });

    // Track usage regardless of success/failure
    trackTTSUsage({
      timestamp: Date.now(),
      tourId: body.tourId,
      stopId: body.stopId,
      museumId: body.museumId,
      charCount: text.length,
      textHash,
      language,
      voiceId: voiceId || "default",
      provider: tierResult.provider,
      userTier,
      cacheHit: tierResult.cached,
      cdnHit: !!tierResult.cdnUrl,
      costUSD: tierResult.costUSD,
      durationSec: tierResult.durationSec || 0,
      latencyMs: Date.now() - requestStartMs,
    });

    if (tierResult.success && tierResult.audio) {
      const degradedReason = tierResult.ttsDegradedReason || null;
      if (degradedReason) {
        console.warn(`[TTS] Degraded: ${degradedReason}`);
      }
      console.log(
        `[TTS] Tier synthesis success: provider=${tierResult.provider}, ` +
        `tier=${tierResult.tier}, cached=${tierResult.cached}, ` +
        `cost=$${tierResult.costUSD.toFixed(4)}, latency=${Date.now() - requestStartMs}ms` +
        (degradedReason ? ` [DEGRADED]` : "")
      );

      // Build chunk data for the response
      const textChunks = useLongform
        ? chunkForLongform(finalText, pacing as VoicePacing)
        : null;

      commitRateLimitTicket(rateLimitTicket);
      return NextResponse.json({
        success: true,
        audio: tierResult.audio,
        cdnUrl: tierResult.cdnUrl,
        audioFormat: tierResult.format,
        isAudioUrl: !!tierResult.cdnUrl,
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
        totalDurationSec: tierResult.durationSec || 0,
        cached: tierResult.cached,
        pacing: pacing as VoicePacing,
        voiceStyle: voiceStyle as VoiceStyle,
        isPremiumVoice: tierResult.provider.includes("elevenlabs"),
        ttsProvider: tierResult.provider,
        chunkingMode: useLongform ? "longform" : "short",
        costUSD: tierResult.costUSD,
        userTier: tierResult.tier,
        ttsDegradedReason: degradedReason,
        failoverTrace: tierResult.failoverTrace,
      });
    }

    // ══════════════════════════════════════════════════════════════════════
    // ALL PROVIDERS EXHAUSTED — text-only fallback
    // ══════════════════════════════════════════════════════════════════════
    const allDownReason = tierResult.ttsDegradedReason || "All voice providers exhausted — text-only mode active";
    const feAllDown = emitFailure(FAILURE_CODES.TTS_ALL_PROVIDERS_DOWN, "tts_synthesize", 200, allDownReason, { userTier, provider: tierResult.provider });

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
      costUSD: 0,
      userTier,
      failureEvent: feAllDown,
      ttsDegradedReason: allDownReason,
      failoverTrace: tierResult.failoverTrace,
    });
  } catch (error) {
    console.error("[TTS] Error:", error);
    const fe = emitFailure(FAILURE_CODES.TTS_INTERNAL_ERROR, "tts_synthesize", 500, "Failed to generate speech", { reason: error instanceof Error ? error.message : "Unknown" });
    return NextResponse.json(
      {
        success: false,
        chunks: [],
        totalDurationSec: 0,
        cached: false,
        pacing: "normal",
        voiceStyle: "normal",
        error: "Failed to generate speech",
        failureEvent: fe,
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
    const fe = emitFailure(FAILURE_CODES.TTS_VOICES_FETCH_FAILED, "tts_synthesize", 500, "Failed to fetch voices");
    return NextResponse.json(
      { success: false, error: "Failed to fetch voices", failureEvent: fe },
      { status: 500 }
    );
  }
}
