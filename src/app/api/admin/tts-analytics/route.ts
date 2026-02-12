/**
 * =============================================================================
 * ADMIN API: TTS Analytics Dashboard
 * =============================================================================
 *
 * GET  /api/admin/tts-analytics         — Full analytics dashboard
 * GET  /api/admin/tts-analytics?view=costs      — Cost breakdown only
 * GET  /api/admin/tts-analytics?view=popular     — Popular stops only
 * GET  /api/admin/tts-analytics?view=cache       — Cache stats only
 * GET  /api/admin/tts-analytics?view=tiers       — Tier cost profiles
 *
 * Query params:
 *   period  — Number of days to cover (default: 30)
 *   view    — Specific data view (default: all)
 *
 * Auth: Requires admin API key via Authorization header or x-admin-key.
 */

import { NextRequest, NextResponse } from "next/server";
import { getAnalyticsDashboard, getTopStopsForPreGeneration } from "@/lib/tts/usage-tracker";
import { redisTTSCache } from "@/lib/tts/redis-cache";
import { audioCDN } from "@/lib/tts/audio-cdn";
import { getTierCostProfile } from "@/lib/tts/tier-router";

// =============================================================================
// AUTH
// =============================================================================

function isAuthorized(request: NextRequest): boolean {
  const adminKey = process.env.ADMIN_API_KEY;
  if (!adminKey) {
    // If no admin key is configured, allow in development
    return process.env.NODE_ENV === "development";
  }

  const authHeader = request.headers.get("authorization");
  if (authHeader === `Bearer ${adminKey}`) return true;

  const xAdminKey = request.headers.get("x-admin-key");
  if (xAdminKey === adminKey) return true;

  return false;
}

// =============================================================================
// GET — Analytics Dashboard
// =============================================================================

export async function GET(request: NextRequest): Promise<NextResponse> {
  if (!isAuthorized(request)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { searchParams } = new URL(request.url);
  const period = parseInt(searchParams.get("period") || "30", 10);
  const view = searchParams.get("view") || "all";

  try {
    switch (view) {
      case "costs": {
        const dashboard = getAnalyticsDashboard(period);
        return NextResponse.json({
          success: true,
          period: dashboard.period,
          costs: dashboard.costs,
          projectedMonthlyCostUSD: dashboard.projectedMonthlyCostUSD,
          projectedMonthlySavingsUSD: dashboard.projectedMonthlySavingsUSD,
        });
      }

      case "popular": {
        const topStops = getTopStopsForPreGeneration(100);
        return NextResponse.json({
          success: true,
          topStops,
          totalUniqueStops: topStops.length,
        });
      }

      case "cache": {
        const [redisStats, cdnStats] = await Promise.all([
          redisTTSCache.getStats(),
          audioCDN.isAvailable() ? audioCDN.getStats() : null,
        ]);
        const topEntries = await redisTTSCache.getTopEntries(20);

        return NextResponse.json({
          success: true,
          redis: redisStats,
          cdn: cdnStats,
          topEntries,
        });
      }

      case "tiers": {
        const tierProfiles = getTierCostProfile();
        return NextResponse.json({
          success: true,
          tiers: tierProfiles,
        });
      }

      default: {
        // Full dashboard
        const dashboard = getAnalyticsDashboard(period);
        const [redisStats, cdnStats] = await Promise.all([
          redisTTSCache.getStats(),
          audioCDN.isAvailable() ? audioCDN.getStats() : null,
        ]);
        const topEntries = await redisTTSCache.getTopEntries(20);
        const tierProfiles = getTierCostProfile();

        return NextResponse.json({
          success: true,
          dashboard,
          cache: {
            redis: redisStats,
            cdn: cdnStats,
            topEntries,
          },
          tiers: tierProfiles,
          // Cost reduction summary
          costReduction: {
            baselineCostPerTour: 1.50,
            currentCostPerTour: dashboard.overview.avgCostPerTour,
            reductionPercent: Math.round(
              (1 - dashboard.overview.avgCostPerTour / 1.50) * 100
            ),
            cacheHitRate: dashboard.overview.cacheHitRate,
            monthlySavings: dashboard.projectedMonthlySavingsUSD,
          },
        });
      }
    }
  } catch (error) {
    console.error("[TTS Analytics] Error:", error);
    return NextResponse.json(
      {
        success: false,
        error: "Failed to fetch analytics",
        details: error instanceof Error ? error.message : "Unknown error",
      },
      { status: 500 }
    );
  }
}
