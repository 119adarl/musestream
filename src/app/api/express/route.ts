/**
 * =============================================================================
 * /api/express — Express mode: quick tour when time is limited
 * =============================================================================
 *
 * GET  /api/express?museumId=xxx                 → Closing time info
 * GET  /api/express?museumId=xxx&section=yyy     → Full express session
 * POST /api/express                              → Mid-tour express conversion
 *
 * =============================================================================
 */

import type { Language } from "@/lib/i18n/languages";
import { NextRequest, NextResponse } from "next/server";
import type { VisitPlanStop } from "@/types/tour";
import {
  getClosingTimeInfo,
  createExpressModeSession,
  convertToExpressStops,
} from "@/lib/express-mode-engine";
import { MUSEUMS } from "@/lib/museum-data";

// =============================================================================
// GET — Closing info or full express session
// =============================================================================

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const museumId = searchParams.get("museumId");
  const sectionId = searchParams.get("section");
  const timeParam = searchParams.get("time");
  const maxStopsParam = searchParams.get("maxStops");
  const language = (searchParams.get("language") || "en") as Language;

  if (!museumId) {
    return NextResponse.json({ error: "museumId is required" }, { status: 400 });
  }

  // Validate format
  if (museumId.length > 100 || /[<>"']/.test(museumId)) {
    return NextResponse.json({ error: "Invalid museumId format" }, { status: 400 });
  }

  // Just closing info (no section = just time check)
  if (!sectionId) {
    const closingInfo = getClosingTimeInfo(museumId);
    return NextResponse.json(closingInfo, {
      headers: { "Cache-Control": "no-cache, no-store, must-revalidate" },
    });
  }

  // Full express session
  const museum = MUSEUMS[museumId];
  if (!museum) {
    return NextResponse.json(
      { error: "Museum not found in static data" },
      { status: 404 },
    );
  }

  // Validate section exists
  const sectionExists = museum.sections.some(s => s.id === sectionId);
  if (!sectionExists) {
    return NextResponse.json(
      { error: "Section not found in museum" },
      { status: 404 },
    );
  }

  const visitedSections = searchParams.get("visited")?.split(",").filter(Boolean) || [];
  const timeAvailable = timeParam ? Math.min(60, Math.max(5, Number(timeParam))) : undefined;
  const maxStops = maxStopsParam ? Math.min(5, Math.max(1, Number(maxStopsParam))) : 3;

  const session = createExpressModeSession({
    museum,
    museumId,
    currentSectionId: sectionId,
    visitedSectionIds: visitedSections,
    timeAvailableMin: timeAvailable,
    maxStops,
    language,
  });

  return NextResponse.json(session, {
    headers: { "Cache-Control": "no-cache, no-store, must-revalidate" },
  });
}

// =============================================================================
// POST — Mid-tour express conversion
// =============================================================================

export async function POST(request: NextRequest) {
  let body: Record<string, unknown>;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  const { remainingStops, timeAvailableMin, maxStops, language } = body as {
    remainingStops: VisitPlanStop[];
    timeAvailableMin: number;
    maxStops?: number;
    language?: string;
  };

  if (!remainingStops || !Array.isArray(remainingStops) || timeAvailableMin === undefined) {
    return NextResponse.json(
      { error: "remainingStops (array) and timeAvailableMin are required" },
      { status: 400 },
    );
  }

  const lang = (language === "es" || language === "he") ? language : "en";
  const result = convertToExpressStops(
    remainingStops,
    timeAvailableMin,
    maxStops ? Math.min(5, Math.max(1, maxStops)) : 3,
    lang,
  );

  return NextResponse.json(result);
}
