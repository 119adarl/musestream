/**
 * =============================================================================
 * /api/audio-description — Generate rich visual descriptions for blind visitors
 * =============================================================================
 *
 * GET  /api/audio-description?stopIndex=0&museumId=xxx  → Get audio description
 * POST /api/audio-description                           → Generate for a stop
 *
 * Returns the rich artwork description (spatial + visual + details) that
 * is spoken BEFORE the art-historical narration for visually impaired users.
 * =============================================================================
 */

import type { Language } from "@/lib/i18n/languages";
import { NextRequest, NextResponse } from "next/server";
import {
  buildArtworkAudioDescription,
  type ArtworkAudioDescription,
} from "@/lib/accessibility/eyes-free-engine";
import type { VisitPlanStop } from "@/types/tour";

// In-memory cache for generated descriptions
const descriptionCache = new Map<string, ArtworkAudioDescription>();

// =============================================================================
// GET — Retrieve cached audio description
// =============================================================================

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const stopIndex = searchParams.get("stopIndex");
  const museumId = searchParams.get("museumId");

  if (stopIndex === null || !museumId) {
    return NextResponse.json(
      { error: "stopIndex and museumId are required" },
      { status: 400 },
    );
  }

  const cacheKey = `${museumId}_${stopIndex}`;
  const cached = descriptionCache.get(cacheKey);

  if (cached) {
    return NextResponse.json(cached, {
      headers: {
        "Cache-Control": "public, max-age=3600",
      },
    });
  }

  return NextResponse.json(
    { error: "Description not found. Use POST to generate." },
    { status: 404 },
  );
}

// =============================================================================
// POST — Generate audio description for a stop
// =============================================================================

export async function POST(request: NextRequest) {
  let body: Record<string, unknown>;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  const { stop, stopIndex, museumId, language } = body as {
    stop: VisitPlanStop;
    stopIndex: number;
    museumId: string;
    language?: string;
  };

  if (!stop || stopIndex === undefined || !museumId) {
    return NextResponse.json(
      { error: "stop, stopIndex, and museumId are required" },
      { status: 400 },
    );
  }

  const lang = (language === "es" || language === "he") ? language : "en";
  const description = buildArtworkAudioDescription(stop, stopIndex, lang);

  // Cache it
  const cacheKey = `${museumId}_${stopIndex}`;
  descriptionCache.set(cacheKey, description);

  return NextResponse.json(description, {
    status: 201,
    headers: {
      "Cache-Control": "public, max-age=3600",
    },
  });
}
