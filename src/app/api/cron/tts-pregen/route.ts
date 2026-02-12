/**
 * =============================================================================
 * CRON: Weekly TTS Pre-Generation
 * =============================================================================
 *
 * Pre-generates audio for the top 100 most popular tours.
 * Run weekly to keep the cache warm and ensure zero-latency audio delivery.
 *
 * POST /api/cron/tts-pregen
 *   Header: Authorization: Bearer <CRON_SECRET>
 *
 * Vercel cron config (vercel.json):
 *   {
 *     "crons": [{
 *       "path": "/api/cron/tts-pregen",
 *       "schedule": "0 4 * * 0"
 *     }]
 *   }
 *
 * This endpoint:
 *   1. Fetches top 100 most-visited tours (last 30 days)
 *   2. Checks Redis cache for existing audio
 *   3. Synthesizes missing stops (with budget cap)
 *   4. Uploads to CDN for edge delivery
 *   5. Reports results
 *
 * Budget: Defaults to $50 max per run. Configurable via TTS_PREGEN_BUDGET_USD.
 */

import { NextRequest, NextResponse } from "next/server";
import { runPreGeneration } from "@/lib/tts/pre-generator";

export const maxDuration = 300; // 5 minute timeout for Vercel

// =============================================================================
// AUTH — same as refresh-museums cron
// =============================================================================

function isAuthorized(request: NextRequest): boolean {
  const cronSecret = process.env.CRON_SECRET;

  // Vercel cron calls include this header automatically
  const vercelCron = request.headers.get("x-vercel-cron");
  if (vercelCron) return true;

  // Manual trigger with CRON_SECRET
  if (cronSecret) {
    const authHeader = request.headers.get("authorization");
    if (authHeader === `Bearer ${cronSecret}`) return true;
  }

  // Allow in development
  if (process.env.NODE_ENV === "development") return true;

  return false;
}

// =============================================================================
// POST — Run pre-generation
// =============================================================================

export async function POST(request: NextRequest): Promise<NextResponse> {
  if (!isAuthorized(request)) {
    return NextResponse.json(
      { error: "Unauthorized. Provide CRON_SECRET in Authorization header." },
      { status: 401 }
    );
  }

  console.log("[Cron] Starting TTS pre-generation...");

  try {
    const result = await runPreGeneration();

    return NextResponse.json({
      success: true,
      result,
      summary: {
        toursProcessed: result.toursProcessed,
        stopsSynthesized: result.stopsSynthesized,
        stopsAlreadyCached: result.stopsAlreadyCached,
        stopsFailed: result.stopsFailed,
        totalCostUSD: result.totalCostUSD,
        durationMs: result.durationMs,
        budgetExhausted: result.budgetExhausted,
      },
    });
  } catch (error) {
    console.error("[Cron] TTS pre-generation failed:", error);
    return NextResponse.json(
      {
        success: false,
        error: "Pre-generation failed",
        details: error instanceof Error ? error.message : "Unknown error",
      },
      { status: 500 }
    );
  }
}

// =============================================================================
// GET — Check last run status (for monitoring)
// =============================================================================

export async function GET(request: NextRequest): Promise<NextResponse> {
  if (!isAuthorized(request)) {
    return NextResponse.json(
      { error: "Unauthorized" },
      { status: 401 }
    );
  }

  return NextResponse.json({
    success: true,
    endpoint: "/api/cron/tts-pregen",
    schedule: "Weekly (Sunday 4:00 AM UTC)",
    method: "POST to trigger",
    env: {
      TTS_PREGEN_BUDGET_USD: process.env.TTS_PREGEN_BUDGET_USD || "50 (default)",
      TTS_PREGEN_MAX_TOURS: process.env.TTS_PREGEN_MAX_TOURS || "100 (default)",
      TTS_PREGEN_CONCURRENCY: process.env.TTS_PREGEN_CONCURRENCY || "3 (default)",
    },
  });
}
