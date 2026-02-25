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
 *   │ premium         │ ElevenLabs → HuggingFace → Edge TTS → text-only     │
 *   │ standard        │ HuggingFace → Edge TTS → text-only                  │
 *   │ free            │ Edge TTS → text-only                                │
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
import {
  isHealthy,
  getSkipReason,
  getTimeoutBudget,
  recordSuccess,
  recordFailure,
  buildDegradedReason,
  type ProviderName,
  type FailoverStep,
  type FailoverTrace,
} from "./provider-health";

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

type ProviderType = "elevenlabs" | "huggingface" | "edge" | "text-only";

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
  /** Detailed failover trace for observability */
  failoverTrace?: FailoverTrace;
  /** Human-readable degradation reason (null when optimal provider succeeded) */
  ttsDegradedReason?: string | null;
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
        providerChain: ["elevenlabs", "huggingface", "edge", "text-only"],
        shouldCache: true,
        shouldUploadCDN: true,
        premiumVoicesAllowed: true,
        costMultiplier: 1.0,
      };

    case "standard":
      return {
        tier: "standard",
        providerChain: isPremiumVoice
          ? ["huggingface", "edge", "text-only"]  // No ElevenLabs premium voices
          : ["huggingface", "edge", "text-only"],
        shouldCache: true,
        shouldUploadCDN: false,
        premiumVoicesAllowed: false,
        costMultiplier: 0.0,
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
 * 2. Walk provider chain based on tier — with health checks + timeout budgets
 * 3. Cache successful results
 * 4. Track costs
 * 5. Build FailoverTrace so callers get structured degradation data
 */
export async function synthesizeWithTier(
  request: TierSynthesisRequest
): Promise<TierSynthesisResult> {
  const tier = request.userTier || DEFAULT_TIER;
  const routing = getRoutingDecision(tier, request.voiceId);
  const charCount = request.text.length;
  const traceStart = Date.now();
  const steps: FailoverStep[] = [];
  const optimalProvider = routing.providerChain[0];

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
    recordSuccess("cache" as ProviderName, Date.now() - traceStart);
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
      ttsDegradedReason: null,
    };
  }

  // ── Step 2: Walk provider chain with health + timeout ─────────────────
  let winningProvider: string | null = null;

  for (const providerType of routing.providerChain) {
    const providerName = providerType as ProviderName;

    // Health gate
    if (providerType !== "text-only" && !isHealthy(providerName)) {
      const reason = getSkipReason(providerName) || "unhealthy";
      steps.push({ provider: providerType, attempted: false, succeeded: false, skippedReason: reason });
      console.log(`[Tier Router] SKIP ${providerType}: ${reason}`);
      continue;
    }

    const stepStart = Date.now();

    try {
      const budget = providerType === "text-only" ? 0 : getTimeoutBudget(providerName);
      const result = await synthesizeWithTimeout(providerType, request, routing, budget);

      if (result && result.success && result.audio) {
        const latencyMs = Date.now() - stepStart;
        recordSuccess(providerName, latencyMs);
        steps.push({ provider: providerType, attempted: true, succeeded: true, latencyMs });
        winningProvider = providerType;

        // Cache the result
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

        const degraded = providerType !== optimalProvider;
        const trace: FailoverTrace = {
          steps,
          finalProvider: providerType,
          totalLatencyMs: Date.now() - traceStart,
          degraded,
          ttsDegradedReason: null,
        };
        if (degraded) {
          trace.ttsDegradedReason = buildDegradedReason(trace);
        }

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
          failoverTrace: trace,
          ttsDegradedReason: trace.ttsDegradedReason,
        };
      }

      // Provider returned null / non-success
      const errMsg = "returned null or non-success response";
      if (providerType !== "text-only") recordFailure(providerName, errMsg);
      steps.push({
        provider: providerType,
        attempted: true,
        succeeded: false,
        latencyMs: Date.now() - stepStart,
        error: errMsg,
      });
    } catch (error) {
      const errMsg = error instanceof Error ? error.message : String(error);
      if (providerType !== "text-only") recordFailure(providerName, errMsg);
      steps.push({
        provider: providerType,
        attempted: true,
        succeeded: false,
        latencyMs: Date.now() - stepStart,
        error: errMsg,
      });
      console.warn(`[Tier Router] Provider ${providerType} failed for tier=${tier}: ${errMsg}`);
    }
  }

  // ── All providers exhausted ───────────────────────────────────────────
  const trace: FailoverTrace = {
    steps,
    finalProvider: winningProvider || "none",
    totalLatencyMs: Date.now() - traceStart,
    degraded: true,
    ttsDegradedReason: null,
  };
  trace.ttsDegradedReason = buildDegradedReason(trace);

  return {
    success: false,
    provider: "none",
    cached: false,
    tier,
    costUSD: 0,
    charCount,
    error: `All providers exhausted for tier=${tier}`,
    failoverTrace: trace,
    ttsDegradedReason: trace.ttsDegradedReason,
  };
}

// =============================================================================
// TIMEOUT WRAPPER
// =============================================================================

async function synthesizeWithTimeout(
  providerType: ProviderType,
  request: TierSynthesisRequest,
  routing: RoutingDecision,
  budgetMs: number,
): Promise<TTSSynthesisResponse | null> {
  if (budgetMs <= 0) return synthesizeWithProvider(providerType, request, routing);

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), budgetMs);

  try {
    const result = await Promise.race([
      synthesizeWithProvider(providerType, request, routing),
      new Promise<null>((_, reject) => {
        controller.signal.addEventListener("abort", () =>
          reject(new Error(`TIMEOUT: ${providerType} exceeded ${budgetMs}ms budget`))
        );
      }),
    ]);
    return result;
  } finally {
    clearTimeout(timer);
  }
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
      providerChain: ["ElevenLabs", "HuggingFace", "Edge TTS", "Text-only"],
      estimatedCostPerTourUSD: 0.08,
      voiceQuality: "Highest (ElevenLabs Turbo v2.5 / Multilingual v2)",
    },
    standard: {
      description: "HuggingFace / Edge TTS neural voices (free)",
      providerChain: ["HuggingFace", "Edge TTS", "Text-only"],
      estimatedCostPerTourUSD: 0.0,
      voiceQuality: "High (HuggingFace open-source / Azure Neural)",
    },
    free: {
      description: "Edge TTS neural voices (Azure-quality, free)",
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
