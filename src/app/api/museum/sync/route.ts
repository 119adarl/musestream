import { NextRequest, NextResponse } from "next/server";
import { syncMuseum, getSyncedMuseum, isMuseumStale } from "@/lib/providers";
import { getMuseum } from "@/lib/museum-data";
import { pipelineFailure } from "@/lib/tour-pipeline";
import {
  refreshMuseumData,
  getActiveExhibitions,
  getRefreshSummary,
} from "@/lib/museum-refresh";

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
    const existingData = await getSyncedMuseum(museumId);
    const hasSections = existingData && existingData.sections && existingData.sections.length > 0;
    const needsSync = !existingData || !hasSections || forceRefresh || await isMuseumStale(museumId);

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
    console.log(`[/api/museum/sync] Fetching fresh data for ${museumId} (force=${forceRefresh}, stale=${await isMuseumStale(museumId)})`);

    const startTime = Date.now();
    const result = await syncMuseum(museumId, forceRefresh);
    const syncDuration = Date.now() - startTime;

    if (!result.success) {
      // If external sync failed, check if we have curated static data
      const staticMuseum = getMuseum(museumId);
      if (staticMuseum) {
        console.log(`[/api/museum/sync] External sync failed for ${museumId}, using static data (${staticMuseum.sections.length} sections)`);
        return NextResponse.json({
          success: true,
          museum: {
            id: staticMuseum.id,
            name: staticMuseum.name,
            city: staticMuseum.city,
            sections: staticMuseum.sections,
          },
          syncMeta: { lastSyncedAt: new Date().toISOString(), sources: [{ type: "static" }] },
          cached: false,
          static: true,
        });
      }

      const reason = result.error
        ? `Museum data sync failed: ${result.error}`
        : "Museum data could not be fetched from external sources. The museum's API may be temporarily unavailable.";
      const failure = pipelineFailure("museum_resolved", reason, { museumId });
      return NextResponse.json(
        { success: false, error: reason, pipelineFailure: failure },
        { status: 500 },
      );
    }

    // If sync succeeded but museum has no sections, enrich with static data
    const syncedSectionCount = result.museum?.sections?.length || 0;
    if (syncedSectionCount === 0) {
      const staticMuseum = getMuseum(museumId);
      if (staticMuseum && staticMuseum.sections.length > 0) {
        console.log(`[/api/museum/sync] Sync returned empty sections for ${museumId}, enriching with static data (${staticMuseum.sections.length} sections)`);
        return NextResponse.json({
          success: true,
          museum: {
            ...result.museum,
            id: result.museum?.id || staticMuseum.id,
            name: result.museum?.name || staticMuseum.name,
            city: result.museum?.city || staticMuseum.city,
            sections: staticMuseum.sections,
          },
          syncMeta: result.museum?.syncMeta || { lastSyncedAt: new Date().toISOString(), sources: [{ type: "static" }] },
          cached: false,
          static: true,
        });
      }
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
    const internalReason = err instanceof Error ? err.message : "Unknown";
    console.error("[/api/museum/sync]", internalReason, err);
    const safeReason = "Museum data sync failed. Please try again.";
    const failure = pipelineFailure("museum_resolved", safeReason);
    return NextResponse.json(
      { success: false, error: safeReason, pipelineFailure: failure },
      { status: 500 },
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
    const { validateMuseumId } = await import("@/lib/safe-json");
    const museumId = validateMuseumId(searchParams.get("museumId"));

    if (!museumId) {
      return NextResponse.json(
        { success: false, error: "Valid museumId query parameter is required." },
        { status: 400 },
      );
    }

    const data = await getSyncedMuseum(museumId);
    const stale = await isMuseumStale(museumId);

    // Also run a lightweight refresh check for exhibitions & closures
    const refreshCheck = await refreshMuseumData(museumId);
    const activeExhibitions = getActiveExhibitions(refreshCheck);

    return NextResponse.json({
      success: true,
      hasSyncedData: !!data,
      isStale: stale,
      syncMeta: data?.syncMeta || null,
      freshness: refreshCheck.freshnessCertificate,
      exhibitions: activeExhibitions.map(e => ({
        title: e.title,
        endDate: e.endDate,
        objectCount: e.objectCount,
      })),
      closures: refreshCheck.closures.map(c => ({
        gallery: c.galleryName,
        reason: c.reason,
        reopenDate: c.reopenDate,
      })),
    });
  } catch (err) {
    console.error("[/api/museum/sync]", err instanceof Error ? err.message : err);
    return NextResponse.json(
      { success: false, error: "Could not check sync status." },
      { status: 500 },
    );
  }
}
