import type { Language } from "@/lib/i18n/languages";
import { NextRequest, NextResponse } from "next/server";
import { getTourEngine, type TourRequest } from "@/lib/tour-engine";
import { prisma } from "@/lib/db";
import { nanoid } from "nanoid";
import { checkRateLimit, commitRateLimitTicket, isRateLimited, RATE_LIMIT_TOUR_GENERATE } from "@/lib/rate-limit";
import {
  createError,
  logError,
  generateFallback,
  type AppError,
} from "@/lib/errors";

/**
 * POST /api/tour-engine/generate
 * 
 * Generate a tour using the TourEngine.
 * All tour logic is handled server-side.
 * Frontend just sends preferences and receives the complete tour.
 * 
 * EXPLICIT ERROR POLICY:
 * - No silent failures
 * - No fake tours
 * - Clear error messages
 * - Fallback explanations when appropriate
 */
export async function POST(req: NextRequest) {
  // ── Rate limiting ──
  const rlResult = checkRateLimit(req, RATE_LIMIT_TOUR_GENERATE);
  if (isRateLimited(rlResult)) return rlResult;
  const rateLimitTicket = rlResult;

  const startTime = Date.now();
  const VALID_LANGS = ["en", "es", "he", "fr", "de", "zh", "ja", "ar"];
  const rawLang = req.headers.get("x-language") || "en";
  const language = (VALID_LANGS.includes(rawLang) ? rawLang : "en") as Language | "fr" | "de" | "zh" | "ja" | "ar";
  
  try {
    const body = await req.json();
    const visitorId = req.headers.get("x-visitor-id") || nanoid();
    
    // Validate request — museumId must be alphanumeric+hyphen, max 100 chars
    if (!body.museumId || typeof body.museumId !== "string"
        || body.museumId.length > 100 || !/^[a-zA-Z0-9_-]+$/.test(body.museumId)) {
      const error = createError("VALIDATION_ERROR", {
        location: "api/tour-engine/generate",
        operation: "validate-request",
      }, {
        details: { field: "museumId", reason: "Museum ID is required" },
        language,
      });
      logError(error);
      
      return NextResponse.json({
        success: false,
        error: error.code,
        message: error.userMessage,
        suggestedAction: error.suggestedAction,
      }, { status: 400 });
    }
    
    // Build tour request
    const tourRequest: TourRequest = {
      museumId: body.museumId,
      preferences: {
        duration: body.preferences?.duration || 60,
        vibe: body.preferences?.vibe || "highlights",
        guideCharacter: body.preferences?.guideCharacter || "warm",
        audienceType: body.preferences?.audienceType || "casual",
        socialMode: body.preferences?.socialMode || "solo",
        isFirstVisit: body.preferences?.isFirstVisit ?? true,
        accessibility: body.preferences?.accessibility,
        interests: body.preferences?.interests,
        avoid: body.preferences?.avoid,
      },
      visitorId,
      language,
      sessionId: body.sessionId,
    };
    
    // ── Museum coverage check (BEFORE any data fetching) ──
    const { assessMuseumCoverage } = await import("@/lib/live-museum-data");
    const coverage = await assessMuseumCoverage(tourRequest.museumId);
    if (!coverage.canGenerateTour) {
      return NextResponse.json({
        success: false,
        error: "MUSEUM_NOT_SUPPORTED",
        message: coverage.userMessage,
        coverageTier: coverage.tier,
        missingSources: coverage.missingSources,
      }, { status: 422 });
    }

    // Get the tour engine
    const engine = getTourEngine();
    
    // Check data sufficiency first (explicit check before attempting generation)
    const sufficiency = await engine.checkDataSufficiency(tourRequest.museumId);
    if (!sufficiency.sufficient) {
      const error = createError("TOUR_INSUFFICIENT_DATA", {
        location: "api/tour-engine/generate",
        operation: "check-data-sufficiency",
        ids: { museumId: tourRequest.museumId },
      }, {
        details: {
          objectCount: sufficiency.objectCount,
          minimumRequired: sufficiency.minimumRequired,
        },
        language,
      });
      logError(error);
      
      const fallback = generateFallback(error, language);
      
      return NextResponse.json({
        success: false,
        error: error.code,
        message: error.userMessage,
        suggestedAction: error.suggestedAction,
        fallback: {
          type: fallback.type,
          content: fallback.content,
          reason: fallback.reason,
        },
        details: {
          objectCount: sufficiency.objectCount,
          minimumRequired: sufficiency.minimumRequired,
        },
      }, { status: 400 });
    }
    
    // Generate the tour
    const tour = await engine.generate(tourRequest);
    
    // Persist VisitPlan + stops + session in one transaction
    const dbPlan = await prisma.visitPlan.create({
      data: {
        museumId: tourRequest.museumId,
        museumName: tour.museum.name,
        estimatedDurationMin: tour.estimatedDurationMin,
        preferences: tourRequest.preferences as object,
        stops: {
          create: tour.stops.map(stop => ({
            order: stop.order,
            title: stop.object.title,
            sectionHint: stop.location.sectionHint,
            durationMin: Math.ceil(stop.scripts.durationSeconds / 60),
            shortSpokenText: stop.scripts.preview,
            walkingInstruction: stop.location.walkingInstruction || "Follow the signs.",
            dataProvenance: "web-sourced",
            provenanceConfidence: 0.7,
          })),
        },
        sessions: {
          create: {
            visitorId,
            status: "active",
          },
        },
      },
      include: { sessions: true },
    });

    const session = dbPlan.sessions[0];
    
    // Convert to VisitPlan format for frontend compatibility
    const visitPlan = {
      id: dbPlan.id,
      museumId: tour.museum.id,
      museumName: tour.museum.name,
      estimatedDurationMin: tour.estimatedDurationMin,
      stops: tour.stops.map(stop => ({
        id: stop.id,
        order: stop.order,
        title: stop.object.title,
        sectionHint: stop.location.sectionHint,
        walkingInstruction: stop.location.walkingInstruction,
        durationMin: Math.ceil(stop.scripts.durationSeconds / 60),
        arrivalSpoken: stop.scripts.narrationPlainText,
        shortSpokenText: stop.scripts.preview,
        guideScriptSSML: stop.scripts.narrationSSML,
        objectVisualDescription: stop.layers.surface,
        narrative: {
          phase: stop.narrative.phase,
          emotionalTone: stop.narrative.emotionalTone,
          emotionalHook: stop.scripts.preview,
          whyThisStopMatters: stop.narrative.connectionToTheme,
        },
      })),
    };
    
    console.log("[TourEngine] Tour generated successfully:", {
      tourId: tour.id,
      museumId: tour.museum.id,
      stopCount: tour.stops.length,
      durationMin: tour.estimatedDurationMin,
      generationTimeMs: Date.now() - startTime,
    });
    
    commitRateLimitTicket(rateLimitTicket);
    return NextResponse.json({
      success: true,
      tour,
      visitPlan, // For backward compatibility
      sessionId: session.id,
      generationTimeMs: Date.now() - startTime,
    });
    
  } catch (error) {
    // Handle typed AppErrors
    if (isAppError(error)) {
      logError(error);
      const fallback = generateFallback(error, language);
      
      return NextResponse.json({
        success: false,
        error: error.code,
        message: error.userMessage,
        suggestedAction: error.suggestedAction,
        recoverable: error.recoverable,
        fallback: {
          type: fallback.type,
          content: fallback.content,
          reason: fallback.reason,
          limitedFeatures: fallback.limitedFeatures,
        },
        details: error.details,
        generationTimeMs: Date.now() - startTime,
      }, { status: getStatusCode(error) });
    }
    
    // Handle unexpected errors (don't pretend everything is fine)
    console.error("[TourEngine] Unexpected error:", error);
    
    const unknownError = createError("UNKNOWN_ERROR", {
      location: "api/tour-engine/generate",
      operation: "generate-tour",
    }, {
      details: {
        message: "Tour generation failed",
        stack: process.env.NODE_ENV === "development" && error instanceof Error 
          ? error.stack 
          : undefined,
      },
      language,
    });
    logError(unknownError);
    
    const fallback = generateFallback(unknownError, language);
    
    return NextResponse.json({
      success: false,
      error: unknownError.code,
      message: unknownError.userMessage,
      suggestedAction: unknownError.suggestedAction,
      recoverable: true,
      fallback: {
        type: fallback.type,
        content: fallback.content,
        reason: fallback.reason,
      },
      generationTimeMs: Date.now() - startTime,
    }, { status: 500 });
  }
}

// Type guard for AppError
function isAppError(error: unknown): error is AppError {
  return (
    typeof error === "object" &&
    error !== null &&
    "code" in error &&
    "userMessage" in error &&
    "severity" in error
  );
}

// Map error severity to HTTP status code
function getStatusCode(error: AppError): number {
  switch (error.code) {
    case "VALIDATION_ERROR":
    case "TOUR_INSUFFICIENT_DATA":
    case "MUSEUM_OBJECTS_INSUFFICIENT":
      return 400;
    
    case "MUSEUM_NOT_FOUND":
    case "CONTENT_NOT_FOUND":
      return 404;
    
    case "PERMISSION_DENIED":
      return 403;
    
    case "TOUR_VALIDATION_FAILED":
    case "TOUR_GENERATION_FAILED":
      return 422; // Unprocessable Entity
    
    default:
      return error.severity === "critical" ? 500 : 400;
  }
}
