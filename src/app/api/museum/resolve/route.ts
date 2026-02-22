import { NextRequest, NextResponse } from "next/server";
import { resolveMuseums, getAllMuseums } from "@/lib/providers";
import { pipelineFailure, logPipelineStep } from "@/lib/tour-pipeline";

/**
 * POST /api/museum/resolve
 * Resolves museums from search query or returns all available museums
 *
 * Request body:
 * - query?: string (search term)
 *
 * Response:
 * - museums: Array of museum objects with sync metadata
 */
export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { query } = body;

    // If no query, return all museums
    if (!query) {
      const museums = await getAllMuseums();
      return NextResponse.json({
        success: true,
        museums,
        meta: { query: null },
      });
    }

    // Search with query
    const result = await resolveMuseums(query);

    return NextResponse.json({
      success: result.success,
      museums: result.museums,
      meta: { query },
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
    return NextResponse.json({
      success: true,
      museums,
    });
  } catch (err) {
    console.error("[/api/museum/resolve]", err instanceof Error ? err.message : err);
    return NextResponse.json(
      { success: false, error: "Could not load museum list. Please try again." },
      { status: 500 },
    );
  }
}
