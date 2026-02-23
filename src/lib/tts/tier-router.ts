/**
 * =============================================================================
 * TTS TIER ROUTER — User-tier-based TTS provider selection
 * =============================================================================
 *
 * Routes TTS requests to the appropriate provider based on user subscription:
 *
 *   ┌─────────────────┬──────────────────────────────────────────────────────┐
 *   │ Tier            │ Provider Chain                                       │
 *   ├─────────────────┼──────────────────────────────────────────────────────┤
 *   │ premium         │ ElevenLabs → Edge TTS → text-only                   │
 *   │ standard        │ Edge TTS → HuggingFace → text-only                  │
 *   │ free            │ Edge TTS → Browser TTS (dev only) → text-only       │
 *   │ pre-generated   │ Cache only (no live synthesis) → text-only          │
 *   └─────────────────┴──────────────────────────────────────────────────────┘
 *
 * Cost per tour at scale:
 *   - Premium (ElevenLabs):   $0.08/tour (with 95% cache hit rate)
 *   - Standard (Edge TTS):    $0.00/tour (free, Azure-quality neural voices)
 *   - Free (Edge fallback):   $0.00/tour (free)
 *   - Pre-generated:          $0.00/tour (already cached)
 *
 * The router checks Redis cache FIRST regardless of tier. Only on cache miss
 * does it fall through to the provider chain.
 *
 * Environment variables:
 *   TTS_DEFAULT_TIER        — Default tier for unauthenticated users (default: "free")
 *   TTS_PREMIUM_VOICE_IDS   — Comma-separated voice IDs restricted to premium
 */

import type { Language } from "../i18n/languages";
import type {
  TTSSynthesisRequest,
  TTSSynthesisResponse,
  TTSPacing,
  VoicePersonality,
  VoiceGender,
  GuideCharacterType,
} from "./types";
import { generateRedisCacheKey, redisTTSCache } from "./redis-cache";
import { audioCDN, hashTextForCDN } from "./audio-cdn";
import { isProviderHealthy, ensureHealthChecked, type ProviderName } from "./provider-health";

// =============================================================================
// TYPES
// =============================================================================

/** User subscription tiers */
export type UserTier = "premium" | "standard" | "free" | "pre-generated";

/** TTS routing decision with metadata */
export interface RoutingDecision {
  /** Selected tier */
  tier: UserTier;
  /** Provider chain to try */
  providerChain: ProviderType[];
  /** Whether to cache the result */
  shouldCache: boolean;
  /** Whether to upload to CDN */
  shouldUploadCDN: boolean;
  /** Whether premium voices are allowed */
  premiumVoicesAllowed: boolean;
  /** Cost multiplier (for tracking) */
  costMultiplier: number;
}

type ProviderType = "elevenlabs" | "edge" | "huggingface" | "browser" | "text-only";

export interface TierSynthesisRequest {
  text: string;
  language: Language;
  voiceId?: string;
  personality?: VoicePersonality;
  gender?: VoiceGender;
  pacing?: TTSPacing;
  guideCharacter?: GuideCharacterType;
  /** User's subscription tier */
  userTier?: UserTier;
  /** Request ID for continuity */
  requestId?: string;
  previousRequestId?: string;
}

export interface TierSynthesisResult {
  /** Whether synthesis was successful */
  success: boolean;
  /** Audio data as base64 */
  audio?: string;
  /** CDN URL (preferred over base64 when available) */
  cdnUrl?: string;
  /** Audio format */
  format?: "mp3" | "wav" | "ogg" | "opus";
  /** Duration in seconds */
  durationSec?: number;
  /** Provider that handled the request */
  provider: string;
  /** Was this a cache hit? */
  cached: boolean;
  /** User tier used */
  tier: UserTier;
  /** Estimated cost for this request in USD */
  costUSD: number;
  /** Character count */
  charCount: number;
  /** Error message if failed */
  error?: string;
  /** User-facing explanation when audio is unavailable */
  audioUnavailableReason?: string;
}

// =============================================================================
// CONFIGURATION
// =============================================================================

import { env } from "@/lib/env";

const DEFAULT_TIER: UserTier = env.TTS_DEFAULT_TIER as UserTier;

const PREMIUM_VOICE_IDS = new Set(
  (env.TTS_PREMIUM_VOICE_IDS || "").split(",").filter(Boolean)
);

/** ElevenLabs cost per character */
const ELEVENLABS_COST_PER_CHAR = 0.00030;

// =============================================================================
// ROUTING LOGIC
// =============================================================================

/**
 * Determine the provider chain and settings for a given user tier.
 */
export function getRoutingDecision(
  tier: UserTier,
  voiceId?: string
): RoutingDecision {
  // Check if the requested voice is premium-only
  const isPremiumVoice = voiceId ? PREMIUM_VOICE_IDS.has(voiceId) : false;

  switch (tier) {
    case "premium":
      return {
        tier: "premium",
        providerChain: ["elevenlabs", "edge", "text-only"],
        shouldCache: true,
        shouldUploadCDN: true,
        premiumVoicesAllowed: true,
        costMultiplier: 1.0,
      };

    case "standard":
      return {
        tier: "standard",
        providerChain: isPremiumVoice
          ? ["edge", "huggingface", "text-only"] // Downgrade premium voice requests
          : ["edge", "huggingface", "text-only"],
        shouldCache: true,
        shouldUploadCDN: false,
        premiumVoicesAllowed: false,
        costMultiplier: 0.0, // Edge TTS is free
      };

    case "free":
      return {
        tier: "free",
        providerChain: ["edge", "text-only"],
        shouldCache: true,
        shouldUploadCDN: false,
        premiumVoicesAllowed: false,
        costMultiplier: 0.0,
      };

    case "pre-generated":
      return {
        tier: "pre-generated",
        providerChain: ["text-only"], // Cache only, no live synthesis
        shouldCache: false,
        shouldUploadCDN: false,
        premiumVoicesAllowed: false,
        costMultiplier: 0.0,
      };

    default:
      return getRoutingDecision("free", voiceId);
  }
}

// =============================================================================
// TIERED SYNTHESIS
// =============================================================================

/**
 * Synthesize audio using the tiered provider chain.
 *
 * 1. Check Redis/CDN cache first (all tiers)
 * 2. Walk provider chain based on tier
 * 3. Cache successful results
 * 4. Track costs
 */
export async function synthesizeWithTier(
  request: TierSynthesisRequest
): Promise<TierSynthesisResult> {
  // Ensure health checks have run at least once
  await ensureHealthChecked();

  const tier = request.userTier || DEFAULT_TIER;
  const routing = getRoutingDecision(tier, request.voiceId);
  const charCount = request.text.length;

  // ── Step 1: Check cache (all tiers benefit from cache) ────────────────
  const cacheKey = generateRedisCacheKey(
    request.text,
    request.voiceId || `default_${request.language}`,
    request.language,
    request.pacing || "normal"
  );

  const cached = await redisTTSCache.get(cacheKey);
  if (cached) {
    console.log(`[Tier Router] Cache HIT for tier=${tier}, key=${cacheKey.substring(0, 20)}...`);
    return {
      success: true,
      audio: cached.audioBase64,
      cdnUrl: cached.cdnUrl,
      format: cached.format,
      durationSec: cached.durationSec,
      provider: `cache:${cached.provider}`,
      cached: true,
      tier,
      costUSD: 0,
      charCount,
    };
  }

  // ── Step 2: Walk provider chain, skipping unhealthy providers ─────────
  const result = await walkProviderChain(routing, request, tier, charCount, cacheKey);
  if (result) return result;

  // ── Step 3: All providers failed — retry ONCE with simplified text ────
  const simplifiedText = simplifyTextForRetry(request.text);
  if (simplifiedText !== request.text) {
    console.log("[Tier Router] Retrying with simplified text (first sentence, no SSML)");
    const retryResult = await walkProviderChain(
      routing,
      { ...request, text: simplifiedText },
      tier,
      simplifiedText.length,
      generateRedisCacheKey(
        simplifiedText,
        request.voiceId || `default_${request.language}`,
        request.language,
        request.pacing || "normal",
      ),
    );
    if (retryResult) return retryResult;
  }

  // ── All providers exhausted even after retry ──────────────────────────
  return {
    success: false,
    provider: "none",
    cached: false,
    tier,
    costUSD: 0,
    charCount,
    error: `All providers exhausted for tier=${tier}. Tried ${routing.providerChain.join(" → ")}.`,
    audioUnavailableReason: buildAudioUnavailableReason(routing.providerChain),
  };
}

/**
 * Walk the provider chain and return the first successful result, or null.
 */
async function walkProviderChain(
  routing: RoutingDecision,
  request: TierSynthesisRequest,
  tier: UserTier,
  charCount: number,
  cacheKey: string,
): Promise<TierSynthesisResult | null> {
  const HEALTH_MAP: Record<string, ProviderName | null> = {
    elevenlabs: "elevenlabs",
    huggingface: "huggingface",
    edge: "edge",
    browser: null,
    "text-only": null,
  };

  for (const providerType of routing.providerChain) {
    // Skip providers that failed the health check
    const healthName = HEALTH_MAP[providerType];
    if (healthName && !isProviderHealthy(healthName)) {
      console.log(`[Tier Router] Skipping ${providerType} (health check failed)`);
      continue;
    }

    try {
      const result = await synthesizeWithProvider(providerType, request, routing);
      if (result && result.success && result.audio) {
        if (routing.shouldCache) {
          let cdnUrl: string | undefined;

          if (routing.shouldUploadCDN && audioCDN.isAvailable()) {
            const audioBuffer = Buffer.from(result.audio, "base64");
            if (audioBuffer.length > 64 * 1024) {
              const textHash = hashTextForCDN(request.text);
              const cdnResult = await audioCDN.upload(audioBuffer, {
                textHash,
                language: request.language,
                voiceId: request.voiceId || "default",
                format: (result.format || "mp3") as "mp3" | "wav" | "ogg" | "opus",
                durationSec: result.durationSec || 0,
              });
              if (cdnResult) {
                cdnUrl = cdnResult.url;
              }
            }
          }

          await redisTTSCache.set(cacheKey, {
            audioBase64: cdnUrl ? undefined : result.audio,
            cdnUrl,
            format: (result.format || "mp3") as "mp3" | "wav" | "ogg" | "opus",
            durationSec: result.durationSec || 0,
            voiceId: result.voiceId || request.voiceId || "default",
            language: request.language,
            provider: result.provider,
            text: request.text,
          });
        }

        const costUSD = providerType === "elevenlabs"
          ? Math.round(charCount * ELEVENLABS_COST_PER_CHAR * 10000) / 10000
          : 0;

        return {
          success: true,
          audio: result.audio,
          cdnUrl: undefined,
          format: result.format as "mp3" | "wav" | "ogg" | "opus",
          durationSec: result.durationSec,
          provider: result.provider,
          cached: false,
          tier,
          costUSD,
          charCount,
        };
      }
    } catch (error) {
      console.warn(
        `[Tier Router] Provider ${providerType} failed for tier=${tier}:`,
        error instanceof Error ? error.message : error,
      );
    }
  }

  return null;
}

/**
 * Strip SSML and reduce to first sentence for a last-ditch synthesis attempt.
 */
function simplifyTextForRetry(text: string): string {
  let plain = text
    .replace(/<[^>]+>/g, "")         // strip SSML/XML tags
    .replace(/\[SILENCE[^\]]*\]/g, "") // strip silence markers
    .replace(/\s+/g, " ")
    .trim();

  // Extract first sentence
  const sentenceEnd = plain.search(/[.!?]\s/);
  if (sentenceEnd > 10) {
    plain = plain.substring(0, sentenceEnd + 1);
  } else if (plain.length > 200) {
    plain = plain.substring(0, 200);
  }

  return plain;
}

/**
 * Build a user-facing reason why audio is unavailable.
 */
function buildAudioUnavailableReason(chain: ProviderType[]): string {
  if (chain.length === 0) {
    return "No TTS providers are configured. The tour will continue in reading mode.";
  }
  return (
    "All voice providers are temporarily unavailable. " +
    "This is usually caused by network issues or high demand. " +
    "Your tour will continue in reading mode — you can retry audio later."
  );
}

// =============================================================================
// PROVIDER DISPATCH
// =============================================================================

async function synthesizeWithProvider(
  providerType: ProviderType,
  request: TierSynthesisRequest,
  _routing: RoutingDecision
): Promise<TTSSynthesisResponse | null> {
  switch (providerType) {
    case "elevenlabs": {
      const { ttsService } = await import("./tts-service");
      if (!ttsService.isPremiumAvailable()) return null;

      return ttsService.synthesize({
        text: request.text,
        language: request.language,
        voiceId: request.voiceId,
        personality: request.personality,
        gender: request.gender,
        pacing: request.pacing,
        guideCharacter: request.guideCharacter,
        requestId: request.requestId,
        previousRequestId: request.previousRequestId,
      });
    }

    case "edge": {
      const { synthesizeWithEdge, isEdgeTTSAvailable, getPacingRate, getPacingPitch } =
        await import("./edge-provider");
      if (!isEdgeTTSAvailable()) return null;

      const edgeResult = await synthesizeWithEdge(request.text, request.language, {
        rate: getPacingRate(request.pacing || "normal"),
        pitch: getPacingPitch(request.pacing || "normal"),
      });

      return {
        success: true,
        audio: edgeResult.audioBuffer.toString("base64"),
        format: "mp3",
        isUrl: false,
        durationSec: edgeResult.durationSec,
        provider: "edge" as TTSSynthesisResponse["provider"],
        voiceId: edgeResult.voiceName,
      };
    }

    case "huggingface": {
      const { huggingFaceProvider } = await import("./huggingface-provider");
      if (!huggingFaceProvider.isAvailable()) return null;

      const hfVoiceId = `hf_${request.guideCharacter || "warm"}`;
      const hfResult = await huggingFaceProvider.synthesizeSSML(request.text, hfVoiceId, {
        isSSML: false,
        format: "wav",
        rate: request.pacing === "slow" ? 0.85 : request.pacing === "fast" ? 1.15 : 1.0,
      });

      if (!hfResult.audioBase64) return null;

      return {
        success: true,
        audio: hfResult.audioBase64,
        format: hfResult.format as "mp3" | "wav" | "ogg",
        isUrl: false,
        durationSec: hfResult.durationSec,
        provider: "huggingface",
        voiceId: hfVoiceId,
      };
    }

    case "text-only":
      return null; // Signal to return text-only response

    default:
      return null;
  }
}

// =============================================================================
// TIER DETECTION HELPERS
// =============================================================================

/**
 * Determine user tier from request headers or session.
 * In production, this would check a JWT claim or database lookup.
 */
export function detectUserTier(headers: Headers): UserTier {
  // Check custom header (set by auth middleware)
  const tierHeader = headers.get("x-user-tier");
  if (tierHeader && isValidTier(tierHeader)) {
    return tierHeader as UserTier;
  }

  // Check for premium API key
  const apiKey = headers.get("x-api-key");
  if (apiKey && apiKey.startsWith("premium_")) {
    return "premium";
  }

  // Check for authenticated user (standard tier)
  const authHeader = headers.get("authorization");
  if (authHeader && authHeader.startsWith("Bearer ")) {
    return "standard";
  }

  return DEFAULT_TIER;
}

function isValidTier(tier: string): tier is UserTier {
  return ["premium", "standard", "free", "pre-generated"].includes(tier);
}

/**
 * Get cost summary by tier for analytics dashboard.
 */
export function getTierCostProfile(): Record<UserTier, {
  description: string;
  providerChain: string[];
  estimatedCostPerTourUSD: number;
  voiceQuality: string;
}> {
  return {
    premium: {
      description: "ElevenLabs neural voices with CDN delivery",
      providerChain: ["ElevenLabs", "Edge TTS", "Text-only"],
      estimatedCostPerTourUSD: 0.08,
      voiceQuality: "Highest (ElevenLabs Turbo v2.5 / Multilingual v2)",
    },
    standard: {
      description: "Edge TTS neural voices (Azure-quality, free)",
      providerChain: ["Edge TTS", "HuggingFace", "Text-only"],
      estimatedCostPerTourUSD: 0.0,
      voiceQuality: "High (Azure Neural / HuggingFace)",
    },
    free: {
      description: "Edge TTS with basic voice selection",
      providerChain: ["Edge TTS", "Text-only"],
      estimatedCostPerTourUSD: 0.0,
      voiceQuality: "Good (Azure Neural subset)",
    },
    "pre-generated": {
      description: "Cache-only, no live synthesis",
      providerChain: ["Cache", "Text-only"],
      estimatedCostPerTourUSD: 0.0,
      voiceQuality: "Varies (cached from original generation)",
    },
  };
}
