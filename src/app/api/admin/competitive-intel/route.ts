/**
 * =============================================================================
 * API: /api/admin/competitive-intel
 * =============================================================================
 *
 * Endpoints for the competitive intelligence dashboard:
 *
 * GET ?view=report          → Full monthly report (cached)
 * GET ?view=feature-matrix  → Feature parity matrix only
 * GET ?view=market          → Market sizing (TAM/SAM/SOM)
 * GET ?view=whitespace      → White-space opportunities
 * GET ?view=competitors     → Competitor profiles
 * GET ?view=partnerships    → Museum partnership data
 * POST                      → Trigger report regeneration
 * =============================================================================
 */

import { NextRequest, NextResponse } from "next/server";
import {
  generateMonthlyReport,
  buildFeatureMatrix,
  estimateMarketSize,
  identifyWhiteSpace,
  rankOpportunities,
  getAllCompetitors,
  getKnownPartnerships,
} from "@/lib/competitive-intel";
import { requireAdmin, isGuardError } from "@/lib/auth/route-guards";

// In-memory cache for the report (in production: Redis or DB)
let cachedReport: Awaited<ReturnType<typeof generateMonthlyReport>> | null = null;
let lastGenerated = 0;
const CACHE_TTL_MS = 24 * 60 * 60 * 1000; // 24 hours

export async function GET(request: NextRequest) {
  // ── Defense-in-depth: require museum_admin+ regardless of middleware ──
  const guard = await requireAdmin();
  if (isGuardError(guard)) return guard;

  try {
    const { searchParams } = new URL(request.url);
    const view = searchParams.get("view") || "report";

    switch (view) {
      case "report": {
        // Return cached report if fresh enough
        if (cachedReport && Date.now() - lastGenerated < CACHE_TTL_MS) {
          return NextResponse.json({ success: true, report: cachedReport });
        }
        const report = await generateMonthlyReport();
        cachedReport = report;
        lastGenerated = Date.now();
        return NextResponse.json({ success: true, report });
      }

      case "feature-matrix": {
        const matrix = buildFeatureMatrix();
        return NextResponse.json({ success: true, matrix });
      }

      case "market": {
        const year = parseInt(searchParams.get("year") || "2026", 10);
        const data = estimateMarketSize(year);
        return NextResponse.json({ success: true, market: data });
      }

      case "whitespace": {
        const opportunities = rankOpportunities(identifyWhiteSpace());
        return NextResponse.json({ success: true, opportunities });
      }

      case "competitors": {
        const competitors = getAllCompetitors();
        return NextResponse.json({ success: true, competitors });
      }

      case "partnerships": {
        const partnerships = getKnownPartnerships();
        return NextResponse.json({ success: true, partnerships });
      }

      default:
        return NextResponse.json({ success: false, error: `Unknown view: ${view}` }, { status: 400 });
    }
  } catch (err) {
    console.error("[CompIntel API] Error:", err);
    return NextResponse.json(
      { success: false, error: "Failed to generate competitive intelligence data" },
      { status: 500 }
    );
  }
}

export async function POST() {
  // ── Defense-in-depth: require museum_admin+ regardless of middleware ──
  const guard = await requireAdmin();
  if (isGuardError(guard)) return guard;

  try {
    // Force regeneration
    const report = await generateMonthlyReport();
    cachedReport = report;
    lastGenerated = Date.now();
    return NextResponse.json({ success: true, report, regenerated: true });
  } catch (err) {
    console.error("[CompIntel API] Error:", err);
    return NextResponse.json(
      { success: false, error: "Failed to regenerate report" },
      { status: 500 }
    );
  }
}
