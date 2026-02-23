/**
 * =============================================================================
 * TOUR PREFLIGHT CHECK — /api/tour/preflight
 * =============================================================================
 *
 * Lightweight validation that runs pipeline steps 1-3 WITHOUT generating
 * the actual tour. Returns within milliseconds so the UI can gate the
 * "Start Tour" button.
 *
 * Checks:
 *   1. Preferences shape (museumId, duration, vibe)
 *   2. Museum resolution (exists in DB / synced / static)
 *   3. Data availability (object count ≥ MIN_OBJECTS_FOR_TOUR)
 *
 * Response:
 *   { ready: true } — all checks pass, safe to start
 *   { ready: false, issues: [{ code, message }] } — something is missing
 */

import { NextRequest, NextResponse } from "next/server";
import { getMuseum } from "@/lib/museum-data";
import { getSyncedMuseum } from "@/lib/providers";
import {
  getMuseumContent,
  checkDataSufficiencyInMemory,
  MIN_OBJECTS_FOR_TOUR,
} from "@/lib/content-ingestion";

// Valid enum values — must match the client-side types
const VALID_DURATIONS = [30, 60, 120];
const VALID_VIBES = ["highlights", "deep", "chill"];

interface PreflightIssue {
  code: string;
  message: string;
}

interface PreflightResponse {
  ready: boolean;
  issues: PreflightIssue[];
  /** Museum display name if resolved */
  museumName?: string;
  /** Number of available objects */
  objectCount?: number;
  /** Minimum required objects */
  requiredMinimum?: number;
  /** Coverage tier — how well-supported this museum is */
  coverageTier?: "full" | "partial" | "listed" | "unknown";
}

export async function POST(
  request: NextRequest,
): Promise<NextResponse<PreflightResponse>> {
  try {
    const body = await request.json();
    const { museumId, preferences = {} } = body;
    const { duration, vibe } = preferences;

    const issues: PreflightIssue[] = [];

    // ── 1. Validate preferences shape ──────────────────────────────────────

    if (!museumId || typeof museumId !== "string" || museumId.trim() === "") {
      issues.push({
        code: "MISSING_MUSEUM",
        message: "Please select a museum before starting.",
      });
    }

    if (duration !== undefined && !VALID_DURATIONS.includes(duration)) {
      issues.push({
        code: "INVALID_DURATION",
        message: `Duration must be 30, 60, or 120 minutes (received ${duration}).`,
      });
    }

    if (vibe !== undefined && !VALID_VIBES.includes(vibe)) {
      issues.push({
        code: "INVALID_VIBE",
        message: `Tour style must be highlights, deep, or chill (received "${vibe}").`,
      });
    }

    // If museumId is missing we can't check further
    if (!museumId) {
      return NextResponse.json({ ready: false, issues });
    }

    // ── 1b. Coverage tier check ────────────────────────────────────────────
    const { assessMuseumCoverage } = await import("@/lib/live-museum-data");
    const coverage = await assessMuseumCoverage(museumId);

    if (!coverage.canGenerateTour) {
      issues.push({
        code: "MUSEUM_NOT_SUPPORTED",
        message: coverage.userMessage,
      });
      return NextResponse.json({
        ready: false,
        issues,
        coverageTier: coverage.tier,
      });
    }

    // ── 2. Museum resolution ───────────────────────────────────────────────

    let dbMuseum: Awaited<ReturnType<typeof getMuseumContent>> | null = null;
    try { dbMuseum = await getMuseumContent(museumId); } catch { /* DB unavailable */ }
    let syncedMuseum: Awaited<ReturnType<typeof getSyncedMuseum>> | undefined = undefined;
    try { syncedMuseum = await getSyncedMuseum(museumId); } catch { /* DB unavailable */ }
    const staticMuseum = getMuseum(museumId);

    if (!dbMuseum && !syncedMuseum && !staticMuseum) {
      issues.push({
        code: "MUSEUM_NOT_FOUND",
        message: `"${museumId}" was not found in any data source. It may not be supported yet.`,
      });
      return NextResponse.json({ ready: false, issues, coverageTier: coverage.tier });
    }

    const museumName =
      dbMuseum?.name || syncedMuseum?.name || staticMuseum?.name || museumId;

    // ── 3. Data availability ───────────────────────────────────────────────

    const dbObjectCount = dbMuseum?.objects.length || 0;
    const syncedObjectCount =
      syncedMuseum?.sections.reduce(
        (acc: number, s: { artworks?: unknown[] }) =>
          acc + (s.artworks?.length || 0),
        0,
      ) || 0;
    const staticObjectCount =
      staticMuseum?.sections.reduce(
        (acc, s) => acc + (s.highlights?.length || 0),
        0,
      ) || 0;

    const hasDbObjects = dbMuseum && dbObjectCount >= MIN_OBJECTS_FOR_TOUR;
    const totalObjectCount = hasDbObjects
      ? dbObjectCount
      : syncedObjectCount + staticObjectCount;

    // Static museums are hand-curated with verified highlights — they don't
    // need to meet the same thresholds as auto-synced DB museums.
    const isStaticMuseum = !!staticMuseum && staticObjectCount >= 5;

    if (!isStaticMuseum) {
      const dbGalleryCount = dbMuseum?.galleries.length || 0;
      const syncedGalleryCount = syncedMuseum?.sections.length || 0;
      const staticGalleryCount = staticMuseum?.sections.length || 0;
      const totalGalleryCount = hasDbObjects
        ? dbGalleryCount
        : syncedGalleryCount + staticGalleryCount;

      const hasOfficialWebsite = !!(
        dbMuseum?.officialWebsite || syncedMuseum?.website
      );
      const hasApiOrIiif = !!(
        dbMuseum?.apiEndpoint ||
        dbMuseum?.iiifManifest ||
        syncedMuseum?.syncMeta?.sources?.some(
          (s: { type: string }) => s.type === "api" || s.type === "iiif",
        )
      );

      const sufficiency = checkDataSufficiencyInMemory(
        totalObjectCount,
        totalGalleryCount,
        hasOfficialWebsite,
        hasApiOrIiif,
      );

      if (!sufficiency.isSufficient) {
        issues.push({
          code: "INSUFFICIENT_DATA",
          message: `${museumName} has ${totalObjectCount} exhibits on file — we need at least ${MIN_OBJECTS_FOR_TOUR} to build a quality tour. Try another museum.`,
        });
      }
    }

    return NextResponse.json({
      ready: issues.length === 0,
      issues,
      museumName,
      objectCount: totalObjectCount,
      requiredMinimum: MIN_OBJECTS_FOR_TOUR,
      coverageTier: coverage.tier,
    });
  } catch (err) {
    console.error("[/api/tour/preflight]", err instanceof Error ? err.message : err);
    return NextResponse.json(
      {
        ready: false,
        issues: [{ code: "PREFLIGHT_ERROR", message: "Preflight check failed." }],
      },
      { status: 500 },
    );
  }
}
