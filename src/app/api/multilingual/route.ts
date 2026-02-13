/**
 * =============================================================================
 * /api/multilingual — Language expansion, quality scoring, demographics
 * =============================================================================
 *
 * GET  /api/multilingual?action=languages&museumId=louvre    → Museum language options
 * GET  /api/multilingual?action=readiness&lang=ja            → Language readiness
 * GET  /api/multilingual?action=strategy&lang=ja&museumId=.. → Content strategy
 * GET  /api/multilingual?action=cultural&lang=ja             → Cultural profile
 * POST /api/multilingual  { action: "score", source, translated, targetLanguage }
 *
 * =============================================================================
 */

import { NextRequest, NextResponse } from "next/server";
import {
  getMuseumLanguageOptions,
  getLanguageReadiness,
  getContentStrategy,
  getCulturalProfile,
  scoreTranslationQuality,
  buildBasicModeTranslation,
  MUSEUM_DEMOGRAPHICS,
  type ExpandedLanguage,
} from "@/lib/multilingual-engine";

// =============================================================================
// GET
// =============================================================================

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const action = searchParams.get("action");

  if (!action) {
    return NextResponse.json({ error: "action parameter is required" }, { status: 400 });
  }

  switch (action) {
    case "languages": {
      const museumId = searchParams.get("museumId") || "";
      if (!museumId) {
        return NextResponse.json({ error: "museumId is required" }, { status: 400 });
      }
      const options = getMuseumLanguageOptions(museumId);
      const demographics = MUSEUM_DEMOGRAPHICS[museumId] || null;
      return NextResponse.json({ options: options.slice(0, 20), demographics });
    }

    case "readiness": {
      const lang = searchParams.get("lang") || "";
      if (!lang) {
        return NextResponse.json({ error: "lang is required" }, { status: 400 });
      }
      const readiness = getLanguageReadiness(lang);
      if (!readiness) {
        return NextResponse.json({ error: "Language not supported" }, { status: 404 });
      }
      return NextResponse.json(readiness);
    }

    case "strategy": {
      const lang = searchParams.get("lang") as ExpandedLanguage || "en";
      const museumId = searchParams.get("museumId") || "";
      const strategy = getContentStrategy(lang, museumId);
      return NextResponse.json(strategy);
    }

    case "cultural": {
      const lang = searchParams.get("lang") as ExpandedLanguage || "en";
      const profile = getCulturalProfile(lang);
      return NextResponse.json(profile);
    }

    default:
      return NextResponse.json(
        { error: "Unknown action. Use: languages, readiness, strategy, cultural" },
        { status: 400 },
      );
  }
}

// =============================================================================
// POST — Quality scoring and basic mode translation
// =============================================================================

export async function POST(request: NextRequest) {
  let body: Record<string, unknown>;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  const { action } = body;

  if (action === "score") {
    const { sourceText, translatedText, targetLanguage } = body as {
      sourceText: string;
      translatedText: string;
      targetLanguage: string;
    };

    if (!sourceText || !translatedText || !targetLanguage) {
      return NextResponse.json(
        { error: "sourceText, translatedText, and targetLanguage are required" },
        { status: 400 },
      );
    }

    const score = scoreTranslationQuality(
      sourceText,
      translatedText,
      targetLanguage as ExpandedLanguage,
    );
    return NextResponse.json(score);
  }

  if (action === "translate_basic") {
    const { sourceText, translatedText, sourceLanguage, targetLanguage } = body as {
      sourceText: string;
      translatedText: string;
      sourceLanguage: string;
      targetLanguage: string;
    };

    if (!sourceText || !translatedText || !targetLanguage) {
      return NextResponse.json(
        { error: "sourceText, translatedText, and targetLanguage are required" },
        { status: 400 },
      );
    }

    const result = buildBasicModeTranslation(
      sourceText,
      translatedText,
      (sourceLanguage || "en") as ExpandedLanguage,
      targetLanguage as ExpandedLanguage,
    );
    return NextResponse.json(result);
  }

  return NextResponse.json(
    { error: "Unknown action. Use: score, translate_basic" },
    { status: 400 },
  );
}
