import { NextRequest, NextResponse } from "next/server";
import { resolveMuseums, getAllMuseums } from "@/lib/providers";
import { pipelineFailure, logPipelineStep } from "@/lib/tour-pipeline";
import {
  checkExternalSearchRateLimit,
  determineDataAvailability,
  getAvailabilityLabel,
} from "@/lib/providers/museum-search";

/**
 * POST /api/museum/resolve
 * Resolves museums from search query or returns all available museums.
 *
 * Now searches beyond the hardcoded WORLD_MUSEUMS list when no local
 * results match, using Google Places or OpenStreetMap Nominatim.
 *
 * Rate limited: 5 external searches per minute per visitor.
 */
export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { query } = body;

    if (!query) {
      const museums = await getAllMuseums();
      return NextResponse.json({
        success: true,
        museums: museums.map((m) => ({
          ...m,
          dataAvailability: determineDataAvailability(m),
          dataAvailabilityLabel: getAvailabilityLabel(determineDataAvailability(m)),
        })),
        meta: { query: null },
      });
    }

    // Rate limit external searches per visitor
    const visitorId =
      request.headers.get("x-visitor-id") ||
      request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
      "anonymous";

    const rateCheck = checkExternalSearchRateLimit(visitorId);
    const includeExternal = rateCheck.allowed;

    if (!rateCheck.allowed) {
      console.log(
        `[/api/museum/resolve] External search rate-limited for ${visitorId} ` +
          `(retry in ${rateCheck.retryAfterSec}s). Local results only.`,
      );
    }

    const result = await resolveMuseums(query, {
      userId: visitorId,
      includeExternal,
    });

    // Enrich all results with data availability
    const enriched = result.museums.map((m) => {
      if (m.dataAvailability) return m;
      const avail = determineDataAvailability(m);
      return {
        ...m,
        dataAvailability: avail,
        dataAvailabilityLabel: getAvailabilityLabel(avail),
      };
    });

    return NextResponse.json({
      success: result.success,
      museums: enriched,
      meta: {
        query,
        externalSearchUsed: includeExternal && result.museums.some((m) => m.id.startsWith("ext-")),
        rateLimited: !rateCheck.allowed,
        retryAfterSec: rateCheck.retryAfterSec,
      },
    });
  } catch (err) {
    console.error("[/api/museum/resolve]", err instanceof Error ? err.message : err);
    const safeReason = "Museum search failed. Please try again.";
    const failure = pipelineFailure("museum_resolved", safeReason, { query: "unknown" });
    return NextResponse.json(
      { success: false, error: safeReason, pipelineFailure: failure },
      { status: 500 },
    );
  }
}

/**
 * GET /api/museum/resolve
 * Returns all available museums
 */
export async function GET() {
  try {
    const museums = await getAllMuseums();
    const enriched = museums.map((m) => {
      const avail = determineDataAvailability(m);
      return {
        ...m,
        dataAvailability: avail,
        dataAvailabilityLabel: getAvailabilityLabel(avail),
      };
    });
    return NextResponse.json({
      success: true,
      museums: enriched,
    });
  } catch (err) {
    console.error("[/api/museum/resolve]", err instanceof Error ? err.message : err);
    return NextResponse.json(
      { success: false, error: "Could not load museum list. Please try again." },
      { status: 500 },
    );
  }
}
