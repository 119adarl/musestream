import { NextRequest, NextResponse } from "next/server";
import { getTourEngine, type GeneratedTour } from "@/lib/tour-engine";

/**
 * POST /api/tour-engine/validate
 * 
 * Validate a generated tour.
 * Returns validation errors and warnings.
 */
export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    
    if (!body.tour) {
      return NextResponse.json({
        success: false,
        error: "MISSING_TOUR",
        message: "Tour object is required",
      }, { status: 400 });
    }
    
    const engine = getTourEngine();
    const result = await engine.validate(body.tour as GeneratedTour);
    
    return NextResponse.json({
      success: true,
      validation: result,
    });
    
  } catch (error) {
    console.error("[TourEngine] Validation error:", error);
    
    return NextResponse.json({
      success: false,
      error: "VALIDATION_FAILED",
      message: error instanceof Error ? error.message : "Validation failed",
    }, { status: 500 });
  }
}
