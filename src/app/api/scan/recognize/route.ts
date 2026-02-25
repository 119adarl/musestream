/**
 * =============================================================================
 * SCAN RECOGNIZE API — /api/scan/recognize
 * =============================================================================
 *
 * POST (FormData: image, museumId, tourStops?, language?)
 *   → OCR the image
 *   → Recognize the artwork (multi-source: local DB, museum API, fuzzy OCR)
 *   → Generate a 30-second guide-voiced narration
 *   → Offer tour re-integration position
 *
 * This endpoint extends /api/scan by:
 *   1. Searching BEYOND the current tour stops
 *   2. Generating instant narrations for ANY artwork
 *   3. Returning a tour insertion offer
 *
 * =============================================================================
 */

import type { Language } from "@/lib/i18n/languages";
import { NextRequest, NextResponse } from "next/server";
import { createWorker } from "tesseract.js";
import {
  recognizeArtwork,
  generateSerendipityNarration,
  calculateTourInsertion,
  type RecognizedArtwork,
  type SerendipityNarration,
  type TourInsertionOffer,
} from "@/lib/serendipity-engine";
import type { VisitPlan } from "@/types/tour";
import { checkRateLimit, commitRateLimitTicket, isRateLimited, RATE_LIMIT_SCAN } from "@/lib/rate-limit";

interface RecognizeResponse {
  success: boolean;
  /** OCR text extracted from the image */
  ocrText?: string;
  /** Recognized artwork (null if not recognized) */
  artwork?: RecognizedArtwork;
  /** Instant guide-voiced narration */
  narration?: SerendipityNarration;
  /** Tour insertion offer */
  insertionOffer?: TourInsertionOffer | null;
  /** Error message */
  error?: string;
}

export async function POST(request: NextRequest): Promise<NextResponse<RecognizeResponse>> {
  // ── Rate limiting ──
  const rlResult = checkRateLimit(request, RATE_LIMIT_SCAN);
  if (isRateLimited(rlResult)) return rlResult as NextResponse<RecognizeResponse>;
  const rateLimitTicket = rlResult;

  try {
    const formData = await request.formData();
    const imageFile = formData.get("image") as File | null;

    if (!imageFile) {
      return NextResponse.json(
        { success: false, error: "No image provided" },
        { status: 400 },
      );
    }

    // ── SECURITY: File size limit (10MB) ──
    if (imageFile.size > 10 * 1024 * 1024) {
      return NextResponse.json(
        { success: false, error: "Image too large. Maximum 10MB." },
        { status: 400 },
      );
    }

    // ── SECURITY: Validate MIME type ──
    const ALLOWED = ["image/jpeg", "image/png", "image/webp", "image/gif"];
    if (!ALLOWED.includes(imageFile.type)) {
      return NextResponse.json(
        { success: false, error: "Invalid file type. Accepted: JPEG, PNG, WebP, GIF." },
        { status: 400 },
      );
    }

    // Parse other fields
    const museumId = formData.get("museumId") as string;
    if (!museumId || !/^[a-zA-Z0-9_-]{1,100}$/.test(museumId)) {
      return NextResponse.json(
        { success: false, error: "Valid museumId is required" },
        { status: 400 },
      );
    }

    const language = (formData.get("language") as string) || "en";
    const validLangs = ["en", "es", "he", "fr", "de", "zh", "ja", "ar"];
    const lang = validLangs.includes(language) ? language : "en";

    // Parse tour stops (sent as JSON string)
    let tourStops: Array<{ id: string; title: string; sectionHint: string }> = [];
    const tourStopsJson = formData.get("tourStops") as string;
    if (tourStopsJson) {
      try {
        tourStops = JSON.parse(tourStopsJson);
      } catch { /* ignore parse errors */ }
    }

    // Parse current stop index
    const currentStopIdx = parseInt(formData.get("currentStopIndex") as string, 10);
    const currentStopIndex = isNaN(currentStopIdx) ? 0 : currentStopIdx;

    // Parse visit plan (for tour insertion calculation)
    let visitPlan: VisitPlan | null = null;
    const visitPlanJson = formData.get("visitPlan") as string;
    if (visitPlanJson) {
      try {
        visitPlan = JSON.parse(visitPlanJson);
      } catch { /* ignore */ }
    }

    // ── Step 1: OCR ──
    const arrayBuffer = await imageFile.arrayBuffer();
    const buffer = Buffer.from(arrayBuffer);

    // Multi-language OCR: combine English + tour language
    const tourLangCode = (formData.get("ocrLang") as string) || lang;
    const TESS_LANG_MAP: Record<string, string> = {
      en: "eng", es: "spa", fr: "fra", de: "deu",
      he: "heb", zh: "chi_sim", ja: "jpn", ar: "ara",
    };
    const tessLang = TESS_LANG_MAP[tourLangCode] || "eng";
    const ocrLang = tessLang === "eng" ? "eng" : `eng+${tessLang}`;
    const worker = await createWorker(ocrLang, 1, {
      logger: process.env.NODE_ENV === "development" ? (m: unknown) => console.log("[OCR]", m) : undefined,
    });

    const { data: { text } } = await worker.recognize(buffer);
    await worker.terminate();

    const ocrText = text.trim();
    if (!ocrText || ocrText.length < 3) {
      commitRateLimitTicket(rateLimitTicket);
      return NextResponse.json({
        success: true,
        ocrText: "",
        artwork: undefined,
        narration: undefined,
        insertionOffer: null,
      });
    }

    // ── Step 2: Recognize ──
    const artwork = await recognizeArtwork(ocrText, museumId, tourStops);

    if (!artwork) {
      commitRateLimitTicket(rateLimitTicket);
      return NextResponse.json({
        success: true,
        ocrText,
        artwork: undefined,
        narration: undefined,
        insertionOffer: null,
      });
    }

    // ── Step 3: Generate narration ──
    const narration = generateSerendipityNarration(artwork, lang as Language);

    // ── Step 4: Tour insertion offer ──
    let insertionOffer: TourInsertionOffer | null = null;
    if (visitPlan && !artwork.isOnTour) {
      insertionOffer = calculateTourInsertion(artwork, visitPlan, currentStopIndex);
    }

    commitRateLimitTicket(rateLimitTicket);

    console.log(
      `[ScanRecognize] ${artwork.title} (${artwork.confidence.toFixed(2)}) via ${artwork.recognitionSource}` +
      ` | onTour=${artwork.isOnTour} | insertion=${insertionOffer ? "yes" : "no"}`,
    );

    return NextResponse.json({
      success: true,
      ocrText,
      artwork,
      narration,
      insertionOffer,
    });
  } catch (error) {
    console.error("[ScanRecognize] Error:", error);
    return NextResponse.json(
      { success: false, error: "Recognition failed. Try scanning again." },
      { status: 500 },
    );
  }
}
