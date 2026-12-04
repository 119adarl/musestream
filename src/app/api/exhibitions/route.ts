/**
 * =============================================================================
 * EXHIBITIONS API — CRUD + Ingestion + Deprecation
 * =============================================================================
 *
 * GET    /api/exhibitions?museumId=xxx              → List active exhibitions
 * GET    /api/exhibitions?museumId=xxx&all=true      → List all exhibitions
 * POST   /api/exhibitions                            → Ingest from URL or create manually
 * DELETE /api/exhibitions?museumId=xxx&id=yyy         → Remove an exhibition
 *
 * POST body (URL ingestion):
 *   { action: "ingest", museumId: string, url: string, pageText: string }
 *
 * POST body (manual creation):
 *   { action: "create", museumId: string, title: string, ... }
 *
 * POST body (deprecation sweep):
 *   { action: "deprecate", museumId: string }
 *
 * =============================================================================
 */

import type { Language } from "@/lib/i18n/languages";
import { NextRequest, NextResponse } from "next/server";
import {
  getActiveExhibitions,
  getExhibitions,
  parseExhibitionPage,
  ingestExhibition,
  createExhibition,
  runDeprecationSweep,
  buildExhibitionBanners,
  getExhibitionById,
  type ExhibitionSource,
  type ExhibitionProvenance,
  type ExhibitionArtwork,
} from "@/lib/exhibition-engine";

// =============================================================================
// GET — List exhibitions for a museum
// =============================================================================

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const museumId = searchParams.get("museumId");
  const all = searchParams.get("all") === "true";
  const banners = searchParams.get("banners") === "true";
  const language = (searchParams.get("language") || "en") as Language;

  if (!museumId) {
    return NextResponse.json(
      { error: "museumId query parameter is required" },
      { status: 400 },
    );
  }

  // Validate museum ID format
  if (!/^[a-z0-9_-]+$/i.test(museumId)) {
    return NextResponse.json(
      { error: "Invalid museumId format" },
      { status: 400 },
    );
  }

  if (banners) {
    const exhibitionBanners = buildExhibitionBanners(museumId, language);
    return NextResponse.json({ banners: exhibitionBanners });
  }

  const exhibitions = all
    ? getExhibitions(museumId)
    : getActiveExhibitions(museumId);

  return NextResponse.json({
    museumId,
    count: exhibitions.length,
    exhibitions: exhibitions.map(e => ({
      id: e.id,
      title: e.title,
      subtitle: e.subtitle,
      status: e.status,
      startDate: e.startDate,
      endDate: e.endDate,
      artworkCount: e.artworks.length,
      source: e.source,
      themes: e.themes,
    })),
  });
}

// =============================================================================
// POST — Ingest or create an exhibition
// =============================================================================

/** Shape of the JSON body accepted by POST (fields depend on `action`). */
interface ExhibitionRequestBody {
  action?: string;
  museumId?: string;
  url?: string;
  pageText?: unknown;
  title?: string;
  description?: string;
  startDate?: string;
  endDate?: string;
  artworks?: Array<Partial<ExhibitionArtwork>>;
  themes?: string[];
  source?: string;
  galleryIds?: string[];
  exhibitionId?: string;
}

export async function POST(request: NextRequest) {
  let body: ExhibitionRequestBody;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const { action } = body;

  // ── Ingest from URL ──
  if (action === "ingest") {
    const { museumId, url, pageText } = body;

    if (!museumId || !url || !pageText) {
      return NextResponse.json(
        { error: "museumId, url, and pageText are required for ingestion" },
        { status: 400 },
      );
    }

    if (typeof pageText !== "string" || pageText.length > 500_000) {
      return NextResponse.json(
        { error: "pageText must be a string under 500KB" },
        { status: 400 },
      );
    }

    const result = parseExhibitionPage(pageText, museumId, url);

    if (!result.success || !result.exhibition) {
      return NextResponse.json(
        { error: result.error || "Failed to parse exhibition page", warnings: result.warnings },
        { status: 422 },
      );
    }

    // Store the ingested exhibition
    const stored = ingestExhibition(result.exhibition);

    return NextResponse.json({
      success: true,
      exhibition: {
        id: stored.id,
        title: stored.title,
        status: stored.status,
        artworkCount: stored.artworks.length,
        startDate: stored.startDate,
        endDate: stored.endDate,
        themes: stored.themes,
      },
      warnings: result.warnings,
    });
  }

  // ── Manual creation ──
  if (action === "create") {
    const { museumId, title, description, startDate, endDate, artworks, themes, source, galleryIds } = body;

    if (!museumId || !title) {
      return NextResponse.json(
        { error: "museumId and title are required" },
        { status: 400 },
      );
    }

    const exhibition = createExhibition({
      museumId,
      title,
      description,
      startDate,
      endDate,
      artworks: (artworks || []).map((a, i) => ({
        id: `exhart_${museumId}_${i}`,
        title: a.title || "Untitled",
        artist: a.artist,
        date: a.date,
        medium: a.medium,
        description: a.description,
        imageUrl: a.imageUrl,
        galleryHint: a.galleryHint,
        isHighlight: a.isHighlight,
        provenance: (a.provenance || "web-sourced") as ExhibitionProvenance,
      })),
      themes: themes || [],
      source: (source || "manual") as ExhibitionSource,
      galleryIds: galleryIds || [],
    });

    return NextResponse.json({
      success: true,
      exhibition: {
        id: exhibition.id,
        title: exhibition.title,
        status: exhibition.status,
        artworkCount: exhibition.artworks.length,
      },
    });
  }

  // ── Deprecation sweep ──
  if (action === "deprecate") {
    const { museumId } = body;
    if (!museumId) {
      return NextResponse.json(
        { error: "museumId is required" },
        { status: 400 },
      );
    }

    const result = runDeprecationSweep(museumId);

    return NextResponse.json({
      success: true,
      ...result,
    });
  }

  return NextResponse.json(
    { error: "Invalid action. Use 'ingest', 'create', or 'deprecate'." },
    { status: 400 },
  );
}
