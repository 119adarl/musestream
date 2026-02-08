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
      const museums = getAllMuseums();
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
    const reason = err instanceof Error
      ? `Museum search failed: ${err.message}`
      : "Museum search encountered an unexpected error. Please try again.";
    console.error("[/api/museum/resolve]", reason, err);
    const failure = pipelineFailure("museum_resolved", reason, { query: "unknown" });
    return NextResponse.json(
      { success: false, error: reason, pipelineFailure: failure },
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
    const museums = getAllMuseums();
    return NextResponse.json({
      success: true,
      museums,
    });
  } catch (err) {
    const reason = err instanceof Error
      ? `Could not load museum list: ${err.message}`
      : "Could not load museum list. Please try again.";
    console.error("[/api/museum/resolve]", reason, err);
    return NextResponse.json(
      { success: false, error: reason },
      { status: 500 },
    );
  }
}
