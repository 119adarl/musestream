import { NextRequest, NextResponse } from "next/server";
import { syncMuseum, getSyncedMuseum, isMuseumStale } from "@/lib/providers";

/**
 * POST /api/museum/sync
 * Syncs museum data from external sources
 *
 * Request body:
 * - museumId: string
 * - forceRefresh?: boolean (bypass cache)
 *
 * Response:
 * - museum: Museum data with provenance labels
 * - syncMeta: Sync metadata including lastSyncedAt and sources
 */
export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { museumId, forceRefresh = false } = body;

    if (!museumId) {
      return NextResponse.json(
        { success: false, error: "museumId is required" },
        { status: 400 }
      );
    }

    // Check if we need to sync
    const existingData = getSyncedMuseum(museumId);
    const needsSync = !existingData || forceRefresh || isMuseumStale(museumId);

    if (!needsSync && existingData && !forceRefresh) {
      console.log(`[/api/museum/sync] Using cached data for ${museumId} (last synced: ${existingData.syncMeta.lastSyncedAt})`);
      return NextResponse.json({
        success: true,
        museum: existingData,
        syncMeta: existingData.syncMeta,
        cached: true,
      });
    }

    // Always fetch fresh data when forceRefresh is true or data is stale
    console.log(`[/api/museum/sync] Fetching fresh data for ${museumId} (force=${forceRefresh}, stale=${isMuseumStale(museumId)})`);

    const startTime = Date.now();
    const result = await syncMuseum(museumId, forceRefresh);
    const syncDuration = Date.now() - startTime;

    if (!result.success) {
      return NextResponse.json(
        {
          success: false,
          error: result.error || "Failed to sync museum",
        },
        { status: 500 }
      );
    }

    return NextResponse.json({
      success: true,
      museum: result.museum,
      syncMeta: result.museum?.syncMeta,
      cached: false,
      meta: {
        syncDuration,
        forceRefresh,
      },
    });
  } catch (err) {
    console.error("[/api/museum/sync] Error:", err);
    return NextResponse.json(
      { success: false, error: "Failed to sync museum data" },
      { status: 500 }
    );
  }
}

/**
 * GET /api/museum/sync?museumId=xxx
 * Get current sync status for a museum
 */
export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const museumId = searchParams.get("museumId");

    if (!museumId) {
      return NextResponse.json(
        { success: false, error: "museumId query param required" },
        { status: 400 }
      );
    }

    const data = getSyncedMuseum(museumId);
    const stale = isMuseumStale(museumId);

    return NextResponse.json({
      success: true,
      hasSyncedData: !!data,
      isStale: stale,
      syncMeta: data?.syncMeta || null,
    });
  } catch (err) {
    console.error("[/api/museum/sync] Error:", err);
    return NextResponse.json(
      { success: false, error: "Failed to get sync status" },
      { status: 500 }
    );
  }
}
