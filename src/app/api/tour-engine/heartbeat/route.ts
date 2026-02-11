import { NextRequest, NextResponse } from "next/server";
import { getTourEngine, type HeartbeatState, type PacingConfig } from "@/lib/tour-engine";
import { checkRateLimit, commitRateLimitTicket, isRateLimited, RATE_LIMIT_GENERAL } from "@/lib/rate-limit";

/**
 * POST /api/tour-engine/heartbeat
 * 
 * Get heartbeat acknowledgment and pacing signals.
 * Called periodically by the frontend to get guide check-ins.
 */
export async function POST(req: NextRequest) {
  const rlResult = checkRateLimit(req, RATE_LIMIT_GENERAL);
  if (isRateLimited(rlResult)) return rlResult;
  const rateLimitTicket = rlResult;

  try {
    const body = await req.json();
    
    // ── SECURITY: Validate and clamp numeric inputs ──
    const state: HeartbeatState = {
      currentStopIndex: Math.max(0, Math.min(100, Number(body.currentStopIndex) || 0)),
      totalStops: Math.max(0, Math.min(100, Number(body.totalStops) || 0)),
      stopDurations: Array.isArray(body.stopDurations)
        ? body.stopDurations.slice(0, 100).map((d: unknown) => Math.max(0, Math.min(3600000, Number(d) || 0)))
        : [],
      questionsAsked: Math.max(0, Math.min(100, Number(body.questionsAsked) || 0)),
      skippedStops: Math.max(0, Math.min(100, Number(body.skippedStops) || 0)),
      replays: Math.max(0, Math.min(100, Number(body.replays) || 0)),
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
    
    commitRateLimitTicket(rateLimitTicket);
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
      message: "Heartbeat failed",
    }, { status: 500 });
  }
}
