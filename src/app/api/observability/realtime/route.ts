/**
 * =============================================================================
 * REAL-TIME DASHBOARD API — GET /api/observability/realtime
 * =============================================================================
 *
 * Returns a snapshot of real-time system health:
 *   - Active tours (in-progress count)
 *   - TTS API latency (p50/p95/p99 from last 5 minutes)
 *   - Cache hit rate (Redis + CDN)
 *   - Tour generation success rate
 *   - Error rate (5xx / total)
 *   - Database connection pool status
 *
 * Protected by admin role or METRICS_SECRET.
 */

import { NextRequest, NextResponse } from "next/server";
import { env } from "@/lib/env";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/db";
import {
  registry,
  ttsRequestDuration,
  ttsCacheHitTotal,
  httpRequestsTotal,
  tourGenerationsTotal,
  activeToursGauge,
  tourCompletionsTotal,
  tourAbandonmentsTotal,
  npsResponsesTotal,
  npsScoreSum,
} from "@/lib/observability/metrics";
import { getBufferSize } from "@/lib/observability/pipeline";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest): Promise<NextResponse> {
  // Auth: require admin role or metrics secret
  const secret = env.METRICS_SECRET;
  const authHeader = request.headers.get("authorization");
  const hasSecretAuth = secret && authHeader === `Bearer ${secret}`;

  if (!hasSecretAuth) {
    const session = await auth();
    if (!session?.user || !["museum_admin", "super_admin"].includes(session.user.role)) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
  }

  try {
    // ── Active tours (from database — tours with heartbeat in last 5 min) ──
    const fiveMinAgo = new Date(Date.now() - 5 * 60 * 1000);
    const activeTours = await prisma.visitSession.count({
      where: {
        lastActiveAt: { gte: fiveMinAgo },
        completedAt: null,
        status: "active",
      },
    });

    // ── TTS metrics (from in-memory registry) ──
    const ttsObs = ttsRequestDuration.observations;
    const allTtsLatencies: number[] = [];
    for (const obs of ttsObs.values()) {
      allTtsLatencies.push(...obs);
    }
    // Only last 5 min of observations (approximate — buffer is append-only)
    const recentTts = allTtsLatencies.slice(-500);
    const ttsLatency = computePercentiles(recentTts);

    // ── Cache hit rate ──
    const cacheHits = ttsCacheHitTotal.values;
    const redisHits = cacheHits.get('cache_layer="redis"') || 0;
    const cdnHits = cacheHits.get('cache_layer="cdn"') || 0;
    const cacheMisses = cacheHits.get('cache_layer="miss"') || 0;
    const totalCacheRequests = redisHits + cdnHits + cacheMisses;
    const cacheHitRate = totalCacheRequests > 0
      ? Math.round(((redisHits + cdnHits) / totalCacheRequests) * 100)
      : 0;

    // ── Tour generation success rate ──
    const genSuccess = tourGenerationsTotal.values.get('success="true"') || 0;
    const genFailure = tourGenerationsTotal.values.get('success="false"') || 0;
    const genTotal = genSuccess + genFailure;
    const genSuccessRate = genTotal > 0 ? Math.round((genSuccess / genTotal) * 100) : 100;

    // ── Error rate ──
    let totalRequests = 0;
    let errorRequests = 0;
    for (const [key, value] of httpRequestsTotal.values) {
      totalRequests += value;
      if (key.includes('status="5')) {
        errorRequests += value;
      }
    }
    const errorRate = totalRequests > 0
      ? Math.round((errorRequests / totalRequests) * 10000) / 100
      : 0;

    // ── NPS ──
    const promoters = npsResponsesTotal.values.get('category="promoter"') || 0;
    const passives = npsResponsesTotal.values.get('category="passive"') || 0;
    const detractors = npsResponsesTotal.values.get('category="detractor"') || 0;
    const npsTotal = promoters + passives + detractors;
    const npsScore = npsTotal > 0
      ? Math.round(((promoters - detractors) / npsTotal) * 100)
      : null;

    // ── Tour completions ──
    let completions = 0;
    for (const value of tourCompletionsTotal.values.values()) {
      completions += value;
    }
    let abandonments = 0;
    for (const value of tourAbandonmentsTotal.values.values()) {
      abandonments += value;
    }
    const completionRate = (completions + abandonments) > 0
      ? Math.round((completions / (completions + abandonments)) * 100)
      : null;

    return NextResponse.json({
      timestamp: new Date().toISOString(),
      activeTours,
      tts: {
        latencyP50: ttsLatency.p50,
        latencyP95: ttsLatency.p95,
        latencyP99: ttsLatency.p99,
        cacheHitRate,
        totalRequests: totalCacheRequests,
      },
      tours: {
        generationSuccessRate: genSuccessRate,
        completionRate,
        totalCompleted: completions,
        totalAbandoned: abandonments,
      },
      http: {
        errorRate,
        totalRequests,
        totalErrors: errorRequests,
      },
      nps: {
        score: npsScore,
        promoters,
        passives,
        detractors,
        total: npsTotal,
      },
      pipeline: {
        eventBufferSize: getBufferSize(),
      },
    });
  } catch (error) {
    console.error("[Realtime Dashboard] Error:", error);
    return NextResponse.json(
      { error: "Failed to fetch realtime metrics" },
      { status: 500 }
    );
  }
}

// =============================================================================
// HELPERS
// =============================================================================

function computePercentiles(values: number[]): {
  p50: number | null;
  p95: number | null;
  p99: number | null;
  mean: number | null;
} {
  if (values.length === 0) {
    return { p50: null, p95: null, p99: null, mean: null };
  }

  const sorted = [...values].sort((a, b) => a - b);
  const len = sorted.length;

  return {
    p50: sorted[Math.floor(len * 0.5)],
    p95: sorted[Math.floor(len * 0.95)],
    p99: sorted[Math.floor(len * 0.99)],
    mean: Math.round(sorted.reduce((s, v) => s + v, 0) / len),
  };
}
