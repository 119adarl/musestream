/**
 * =============================================================================
 * /api/scholarly — Research tools: citations, cross-refs, bibliography
 * =============================================================================
 *
 * GET  /api/scholarly?action=citation&museumId=aic&title=...&style=chicago
 * GET  /api/scholarly?action=crossref&museumId=aic&title=...
 * GET  /api/scholarly?action=catalog&museumId=aic&title=...
 * POST /api/scholarly  { action: "bibliography", stops, museumName, ... }
 *
 * =============================================================================
 */

import { NextRequest, NextResponse } from "next/server";
import {
  formatCitation,
  buildCatalogEntry,
  findCrossReferences,
  buildBibliography,
  extractCitationData,
  type CitationStyle,
  type ArtworkCitationData,
} from "@/lib/scholarly-engine";

// =============================================================================
// GET — Citations, cross-references, catalog links
// =============================================================================

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const action = searchParams.get("action");
  const museumId = searchParams.get("museumId") || "";
  const title = searchParams.get("title") || "";

  if (!action) {
    return NextResponse.json({ error: "action parameter is required" }, { status: 400 });
  }

  // Input validation
  if (museumId.length > 100 || /[<>"']/.test(museumId)) {
    return NextResponse.json({ error: "Invalid museumId" }, { status: 400 });
  }

  switch (action) {
    case "citation": {
      const style = (searchParams.get("style") || "chicago") as CitationStyle;
      if (!["chicago", "mla", "bibtex"].includes(style)) {
        return NextResponse.json({ error: "Invalid style. Use: chicago, mla, bibtex" }, { status: 400 });
      }

      const artist = searchParams.get("artist") || "Unknown";
      const date = searchParams.get("date") || "n.d.";
      const museum = searchParams.get("museum") || "";
      const city = searchParams.get("city") || "";
      const medium = searchParams.get("medium") || undefined;
      const accession = searchParams.get("accession") || undefined;
      const catalogUrl = searchParams.get("catalogUrl") || undefined;

      const data: ArtworkCitationData = {
        artist,
        title,
        date,
        medium,
        museum,
        city,
        accessionNumber: accession,
        catalogUrl,
        accessedDate: new Date().toISOString(),
      };

      const citation = formatCitation(data, style);
      return NextResponse.json({ citation, style, data });
    }

    case "crossref": {
      if (!title) {
        return NextResponse.json({ error: "title is required for cross-references" }, { status: 400 });
      }

      // Build a minimal stop object for cross-reference search
      const mockStop = {
        id: "query",
        order: 1,
        title,
        sectionHint: searchParams.get("section") || "",
        durationMin: 5,
        spokenNarration: searchParams.get("text") || title,
        shortSpokenText: title,
      } as any;

      const refs = findCrossReferences(mockStop, museumId);
      return NextResponse.json({ crossReferences: refs, query: title });
    }

    case "catalog": {
      if (!title) {
        return NextResponse.json({ error: "title is required" }, { status: 400 });
      }
      const accession = searchParams.get("accession") || "";
      const entry = buildCatalogEntry(museumId, accession, title);
      if (!entry) {
        return NextResponse.json({ error: "No catalog builder for this museum" }, { status: 404 });
      }
      return NextResponse.json(entry);
    }

    default:
      return NextResponse.json({ error: "Unknown action. Use: citation, crossref, catalog" }, { status: 400 });
  }
}

// =============================================================================
// POST — Bibliography generation
// =============================================================================

export async function POST(request: NextRequest) {
  let body: Record<string, unknown>;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  const { action } = body;

  if (action === "bibliography") {
    const {
      stops,
      museumName,
      museumId,
      museumCity,
      researchNotes,
    } = body as {
      stops: any[];
      museumName: string;
      museumId: string;
      museumCity: string;
      researchNotes?: Record<string, string>;
    };

    if (!stops || !Array.isArray(stops) || !museumName || !museumId) {
      return NextResponse.json(
        { error: "stops (array), museumName, museumId are required" },
        { status: 400 },
      );
    }

    const bib = buildBibliography(
      stops,
      museumName,
      museumId,
      museumCity || "",
      researchNotes || {},
    );

    return NextResponse.json(bib);
  }

  return NextResponse.json({ error: "Unknown action. Use: bibliography" }, { status: 400 });
}
