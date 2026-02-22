/**
 * =============================================================================
 * POST /api/museum/[id]/refresh-exhibitions
 * =============================================================================
 *
 * Manually trigger an exhibition refresh for a museum. Scrapes the museum's
 * website for current exhibition data, diffs against the database, and
 * creates MuseumObject stubs for newly detected exhibition pieces.
 *
 * Can also be called automatically by the museum-refresh sync flow when
 * exhibition data is stale (>24h).
 *
 * =============================================================================
 */

import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import {
  scrapeMuseumExhibitions,
  type ExistingExhibition,
  type ScrapedExhibitionObject,
} from "@/lib/ingestion/exhibition-scraper";
import {
  ingestExhibition,
  parseExhibitionPage,
  type TemporaryExhibition,
} from "@/lib/exhibition-engine";

// =============================================================================
// POST — Trigger exhibition refresh
// =============================================================================

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> },
): Promise<NextResponse> {
  const { id: museumId } = await params;

  if (!museumId || museumId.length < 2) {
    return NextResponse.json(
      { error: "Invalid museum ID" },
      { status: 400 },
    );
  }

  try {
    // ── 1. Look up the museum ──
    const museum = await prisma.museum.findUnique({
      where: { externalId: museumId },
      select: {
        id: true,
        externalId: true,
        name: true,
        officialWebsite: true,
      },
    });

    if (!museum) {
      return NextResponse.json(
        { error: `Museum not found: ${museumId}` },
        { status: 404 },
      );
    }

    if (!museum.officialWebsite) {
      return NextResponse.json(
        { error: "Museum has no official website URL configured" },
        { status: 422 },
      );
    }

    // ── 2. Load existing exhibitions from in-memory store ──
    // (In a full implementation, we'd also query a DB table for exhibitions)
    const existingExhibitions: ExistingExhibition[] = [];

    // ── 3. Parse optional body for configuration ──
    let exhibitionPageUrl: string | undefined;
    let scrapeObjects = true;

    try {
      const body = await req.json();
      exhibitionPageUrl = body?.exhibitionPageUrl;
      scrapeObjects = body?.scrapeObjects !== false;
    } catch {
      // No body or invalid JSON — use defaults
    }

    // ── 4. Run the scraper ──
    const result = await scrapeMuseumExhibitions(
      museumId,
      museum.officialWebsite,
      existingExhibitions,
      {
        exhibitionPageUrl,
        scrapeObjects,
        maxExhibitions: 50,
      },
    );

    // ── 5. Ingest new exhibitions into the in-memory store ──
    const ingestedExhibitions: TemporaryExhibition[] = [];

    for (const entry of result.diff) {
      if (entry.type === "new" && entry.scraped) {
        const pageText = [
          entry.scraped.title,
          entry.scraped.description || "",
          entry.scraped.dateRangeText || "",
        ].join("\n");

        const parseResult = parseExhibitionPage(
          pageText,
          museumId,
          entry.scraped.detailUrl || museum.officialWebsite,
        );

        if (parseResult.success && parseResult.exhibition) {
          // Override with the more accurate scraped data
          parseResult.exhibition.startDate = entry.scraped.startDate;
          parseResult.exhibition.endDate = entry.scraped.endDate;
          parseResult.exhibition.galleryIds = entry.scraped.galleryLocation
            ? [entry.scraped.galleryLocation]
            : [];

          const ingested = ingestExhibition(parseResult.exhibition);
          ingestedExhibitions.push(ingested);
        }
      }
    }

    // ── 6. Create MuseumObject stubs for new exhibition pieces ──
    let objectStubsCreated = 0;

    if (result.objectStubs.length > 0) {
      objectStubsCreated = await createObjectStubs(
        museum.id,
        museumId,
        result.objectStubs,
      );
    }

    // ── 7. Return results ──
    return NextResponse.json({
      success: result.success,
      museumId,
      museumName: museum.name,
      exhibitionsFound: result.scraped.length,
      diff: {
        new: result.diff.filter((d) => d.type === "new").length,
        ended: result.diff.filter((d) => d.type === "ended").length,
        changed: result.diff.filter((d) => d.type === "changed").length,
        unchanged: result.diff.filter((d) => d.type === "unchanged").length,
      },
      exhibitions: result.scraped.map((s) => ({
        title: s.title,
        startDate: s.startDate,
        endDate: s.endDate,
        galleryLocation: s.galleryLocation,
        hasDetailPage: !!s.detailUrl,
      })),
      objectStubsCreated,
      ingestedCount: ingestedExhibitions.length,
      robotsAllowed: result.robotsAllowed,
      durationMs: result.durationMs,
      warnings: result.warnings,
      error: result.error,
    });
  } catch (err) {
    console.error(`[RefreshExhibitions] Error for ${museumId}:`, err);
    return NextResponse.json(
      {
        error: "Internal error during exhibition refresh",
        detail: err instanceof Error ? err.message : String(err),
      },
      { status: 500 },
    );
  }
}

// =============================================================================
// HELPER: Create MuseumObject stubs from scraped exhibition objects
// =============================================================================

async function createObjectStubs(
  museumDbId: string,
  museumExternalId: string,
  stubs: ScrapedExhibitionObject[],
): Promise<number> {
  let created = 0;

  for (const stub of stubs) {
    // Skip stubs with only a URL (no real title)
    if (stub.title.startsWith("Object from ")) continue;

    const externalId = `exh_${museumExternalId}_${stub.title.slice(0, 50).replace(/[^a-z0-9]/gi, "_").toLowerCase()}`;

    try {
      await prisma.museumObject.upsert({
        where: {
          museumId_externalId: {
            museumId: museumDbId,
            externalId,
          },
        },
        update: {
          title: stub.title,
          artist: stub.artist,
          date: stub.date,
          medium: stub.medium,
          description: stub.description,
          primaryImageUrl: stub.imageUrl,
          sourceUrl: stub.sourceUrl,
          dataSource: "exhibition-scrape",
          confidence: 0.6,
          isOnView: true,
          updatedAt: new Date(),
        },
        create: {
          museumId: museumDbId,
          externalId,
          title: stub.title,
          artist: stub.artist,
          date: stub.date,
          medium: stub.medium,
          description: stub.description,
          primaryImageUrl: stub.imageUrl,
          sourceUrl: stub.sourceUrl,
          dataSource: "exhibition-scrape",
          confidence: 0.6,
          isOnView: true,
        },
      });
      created++;
    } catch (err) {
      console.warn(
        `[RefreshExhibitions] Failed to upsert stub "${stub.title}":`,
        err instanceof Error ? err.message : String(err),
      );
    }
  }

  return created;
}
