import { NextRequest, NextResponse } from "next/server";
import { getTourEngine, type HeartbeatState, type PacingConfig } from "@/lib/tour-engine";

/**
 * POST /api/tour-engine/heartbeat
 * 
 * Get heartbeat acknowledgment and pacing signals.
 * Called periodically by the frontend to get guide check-ins.
 */
export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    
    const state: HeartbeatState = {
      currentStopIndex: body.currentStopIndex || 0,
      totalStops: body.totalStops || 0,
      stopDurations: body.stopDurations || [],
      questionsAsked: body.questionsAsked || 0,
      skippedStops: body.skippedStops || 0,
      replays: body.replays || 0,
    };
    
    const config: PacingConfig = body.pacingConfig || {
      baseRate: 1.0,
      interStopPauseSeconds: 3,
      depthLevel: "normal",
      includeOptional: true,
    };
    
    const engine = getTourEngine();
    
    // Get heartbeat phrase
    const heartbeat = engine.getHeartbeat(state);
    
    // Get pacing signal
    const pacingSignal = engine.getPacingSignal(state, config);
    
    return NextResponse.json({
      success: true,
      heartbeat,
      pacingSignal,
    });
    
  } catch (error) {
    console.error("[TourEngine] Heartbeat error:", error);
    
    return NextResponse.json({
      success: false,
      error: "HEARTBEAT_FAILED",
      message: error instanceof Error ? error.message : "Heartbeat failed",
    }, { status: 500 });
  }
}
