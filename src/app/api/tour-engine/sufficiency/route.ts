import { NextRequest, NextResponse } from "next/server";
import { getTourEngine } from "@/lib/tour-engine";

/**
 * GET /api/tour-engine/sufficiency?museumId=xxx
 * 
 * Check if a museum has enough data for tour generation.
 */
export async function GET(req: NextRequest) {
  try {
    const { validateMuseumId } = await import("@/lib/safe-json");
    const museumId = validateMuseumId(req.nextUrl.searchParams.get("museumId"));
    
    if (!museumId) {
      return NextResponse.json({
        success: false,
        error: "MISSING_MUSEUM_ID",
        message: "Museum ID is required",
      }, { status: 400 });
    }
    
    const engine = getTourEngine();
    const result = await engine.checkDataSufficiency(museumId);
    
    return NextResponse.json({
      success: true,
      ...result,
    });
    
  } catch (error) {
    console.error("[TourEngine] Sufficiency check error:", error);
    
    return NextResponse.json({
      success: false,
      error: "SUFFICIENCY_CHECK_FAILED",
      message: "Check failed",
    }, { status: 500 });
  }
}
