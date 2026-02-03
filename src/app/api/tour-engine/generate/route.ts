import { NextRequest, NextResponse } from "next/server";
import { getTourEngine, type TourRequest } from "@/lib/tour-engine";
import { prisma } from "@/lib/db";
import { nanoid } from "nanoid";

/**
 * POST /api/tour-engine/generate
 * 
 * Generate a tour using the TourEngine.
 * All tour logic is handled server-side.
 * Frontend just sends preferences and receives the complete tour.
 */
export async function POST(req: NextRequest) {
  const startTime = Date.now();
  
  try {
    const body = await req.json();
    const visitorId = req.headers.get("x-visitor-id") || nanoid();
    const language = (req.headers.get("x-language") || "en") as "en" | "es" | "he";
    
    // Validate request
    if (!body.museumId) {
      return NextResponse.json({
        success: false,
        error: "MISSING_MUSEUM_ID",
        message: "Museum ID is required",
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
    
    // Get the tour engine
    const engine = getTourEngine();
    
    // Check data sufficiency first
    const sufficiency = await engine.checkDataSufficiency(tourRequest.museumId);
    if (!sufficiency.sufficient) {
      return NextResponse.json({
        success: false,
        error: "INSUFFICIENT_MUSEUM_DATA",
        message: sufficiency.message,
        objectCount: sufficiency.objectCount,
        minimumRequired: sufficiency.minimumRequired,
      }, { status: 400 });
    }
    
    // Generate the tour
    const tour = await engine.generate(tourRequest);
    
    // Persist to database
    const session = await prisma.visitSession.create({
      data: {
        visitorId,
        museumId: tourRequest.museumId,
        visitPlan: tour as object,
        status: "active",
        language,
      },
    });
    
    // Convert to VisitPlan format for frontend compatibility
    const visitPlan = {
      id: tour.id,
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
    
    return NextResponse.json({
      success: true,
      tour,
      visitPlan, // For backward compatibility
      sessionId: session.id,
      generationTimeMs: Date.now() - startTime,
    });
    
  } catch (error) {
    console.error("[TourEngine] Generation error:", error);
    
    return NextResponse.json({
      success: false,
      error: "GENERATION_FAILED",
      message: error instanceof Error ? error.message : "Tour generation failed",
    }, { status: 500 });
  }
}
