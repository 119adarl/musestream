/**
 * =============================================================================
 * CRON: DAILY MUSEUM DATA REFRESH
 * =============================================================================
 *
 * Triggered by external cron scheduler (Vercel Cron, Railway Cron, etc.)
 *
 * POST /api/cron/refresh-museums
 *   Header: Authorization: Bearer <CRON_SECRET>
 *
 * Vercel cron config (vercel.json):
 *   {
 *     "crons": [{
 *       "path": "/api/cron/refresh-museums",
 *       "schedule": "0 3 * * *"
 *     }]
 *   }
 *
 * This endpoint:
 *   1. Finds museums with stale data (>24h since last sync)
 *   2. Re-runs ingestion pipelines for each
 *   3. Deduplicates and scores quality
 *   4. Reports results
 */

import { NextRequest, NextResponse } from "next/server";
import { env } from "@/lib/env";
import { runRefreshBatch } from "@/lib/content-ingestion/refresh-worker";
import { requireCron, isGuardError } from "@/lib/auth/route-guards";

export const maxDuration = 300; // 5 minute timeout for Vercel

export async function POST(request: NextRequest): Promise<NextResponse> {
  // ── Defense-in-depth: require cron auth regardless of middleware ──
  const guard = await requireCron(request);
  if (isGuardError(guard)) return guard;

  try {
    console.log("[Cron] Museum refresh triggered");

    const result = await runRefreshBatch();

    return NextResponse.json({
      success: true,
      ...result,
    });
  } catch (error) {
    console.error("[Cron] Refresh failed:", error);
    return NextResponse.json(
      {
        success: false,
        error: error instanceof Error ? error.message : "Refresh batch failed",
      },
      { status: 500 }
    );
  }
}

/**
 * GET — Show cron status (for monitoring dashboards)
 *
 * Also requires cron auth to avoid leaking configuration.
 */
export async function GET(request: NextRequest): Promise<NextResponse> {
  // ── Defense-in-depth: require cron auth regardless of middleware ──
  const guard = await requireCron(request);
  if (isGuardError(guard)) return guard;

  return NextResponse.json({
    success: true,
    endpoint: "/api/cron/refresh-museums",
    method: "POST",
    schedule: "Daily at 3:00 AM UTC",
    authentication: "Bearer token via CRON_SECRET env var",
    configuration: {
      REFRESH_STALE_HOURS: String(env.REFRESH_STALE_HOURS),
      REFRESH_BATCH_SIZE: String(env.REFRESH_BATCH_SIZE),
      REFRESH_DELAY_MS: String(env.REFRESH_DELAY_MS),
    },
  });
}
