/**
 * =============================================================================
 * PROMETHEUS METRICS ENDPOINT — GET /api/metrics
 * =============================================================================
 *
 * Exposes metrics in Prometheus exposition format.
 * Grafana scrapes this endpoint at configurable intervals.
 *
 * Security: Protected by METRICS_SECRET bearer token.
 * This endpoint should NOT be publicly accessible.
 */

import { NextRequest, NextResponse } from "next/server";
import { env } from "@/lib/env";
import { registry } from "@/lib/observability/metrics";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest): Promise<NextResponse> {
  // Authenticate with bearer token
  const secret = env.METRICS_SECRET;
  if (secret) {
    const authHeader = request.headers.get("authorization");
    if (authHeader !== `Bearer ${secret}`) {
      return new NextResponse("Unauthorized", { status: 401 });
    }
  }

  const metrics = registry.serialize();

  return new NextResponse(metrics, {
    status: 200,
    headers: {
      "Content-Type": "text/plain; version=0.0.4; charset=utf-8",
      "Cache-Control": "no-cache, no-store",
    },
  });
}
