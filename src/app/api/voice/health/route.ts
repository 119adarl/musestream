import { NextResponse } from "next/server";
import {
  ensureHealthChecked,
  getHealthSummary,
  getAllProviderHealth,
  isAnyProviderHealthy,
} from "@/lib/tts/provider-health";

/**
 * GET /api/voice/health
 *
 * Returns the current TTS provider health status.
 * The start page calls this before beginning a tour so the user
 * knows upfront if voice is available.
 */
export async function GET(): Promise<NextResponse> {
  try {
    await ensureHealthChecked();

    const summary = getHealthSummary();
    const providers = getAllProviderHealth();
    const anyHealthy = isAnyProviderHealthy();

    return NextResponse.json({
      success: true,
      ttsAvailable: anyHealthy,
      summary: {
        allHealthy: summary.allHealthy,
        healthyProviders: summary.healthyProviders,
        unhealthyProviders: summary.unhealthyProviders.map((p) => ({
          provider: p.provider,
          error: p.error,
        })),
        lastCheckedAt: summary.lastChecked
          ? new Date(summary.lastChecked).toISOString()
          : null,
      },
      providers: providers.map((p) => ({
        provider: p.provider,
        healthy: p.healthy,
        latencyMs: p.latencyMs,
        lastChecked: p.lastChecked
          ? new Date(p.lastChecked).toISOString()
          : null,
        error: p.lastError,
      })),
      message: anyHealthy
        ? "Voice is available. Your tour will have audio narration."
        : "Voice providers are temporarily unavailable. Tours will run in reading mode. You can try again later.",
    });
  } catch (err) {
    return NextResponse.json(
      {
        success: false,
        ttsAvailable: false,
        message:
          "Could not check voice availability. Tours will still work in reading mode.",
        error: err instanceof Error ? err.message : "Unknown error",
      },
      { status: 500 },
    );
  }
}
