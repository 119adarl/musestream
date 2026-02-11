import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { safeJsonParse } from "@/lib/safe-json";
import { checkRateLimit, commitRateLimitTicket, isRateLimited, RATE_LIMIT_GENERAL } from "@/lib/rate-limit";
import type { VisitPlan, VisitPlanStop, DataProvenance } from "@/types/tour";

interface SessionResponse {
  success: boolean;
  session?: {
    id: string;
    visitorId: string;
    visitPlanId: string;
    currentStopIndex: number;
    status: string;
    startedAt: string;
    lastActiveAt: string;
    completedAt: string | null;
    visitPlan: VisitPlan;
  };
  error?: string;
}

type DbVisitPlanStop = {
  id: string;
  order: number;
  title: string;
  sectionHint: string;
  durationMin: number;
  shortSpokenText: string;
  walkingInstruction: string;
  dataProvenance: string;
  provenanceSources: string;
  provenanceConfidence: number;
  provenanceNote: string | null;
};

type DbVisitPlan = {
  id: string;
  museumId: string;
  museumName: string;
  createdAt: Date;
  estimatedDurationMin: number;
  stops: DbVisitPlanStop[];
};

type DbSession = {
  id: string;
  visitorId: string;
  visitPlanId: string;
  currentStopIndex: number;
  status: string;
  startedAt: Date;
  lastActiveAt: Date;
  completedAt: Date | null;
  visitPlan: DbVisitPlan;
};

/** Helper to map DB session to API response */
function mapSessionToResponse(session: DbSession): SessionResponse["session"] {
  const visitPlan: VisitPlan = {
    id: session.visitPlan.id,
    museumId: session.visitPlan.museumId,
    museumName: session.visitPlan.museumName,
    createdAt: session.visitPlan.createdAt.toISOString(),
    estimatedDurationMin: session.visitPlan.estimatedDurationMin,
    conflicts: [], // Loaded from DB if available
    stops: session.visitPlan.stops.map((s): VisitPlanStop => ({
      id: s.id,
      order: s.order,
      title: s.title,
      sectionHint: s.sectionHint,
      durationMin: s.durationMin,
      shortSpokenText: s.shortSpokenText,
      walkingInstruction: s.walkingInstruction,
      dataProvenance: s.dataProvenance as DataProvenance,
      provenanceInfo: {
        provenance: s.dataProvenance as DataProvenance,
        sources: safeJsonParse(s.provenanceSources, []),
        confidence: s.provenanceConfidence,
        note: s.provenanceNote || undefined,
      },
      narrative: {
        whyThisStopMatters: s.shortSpokenText || "This piece is significant.",
        whatToNotice: "Take a moment to observe the details.",
        humanStory: "Every artwork has a story behind it.",
        emotionalHook: "Consider how this makes you feel.",
        spokenNarration: s.shortSpokenText || "",
        emotionalTone: {
          primaryTone: "curiosity",
          expressionPhrase: "Let me share something fascinating with you...",
        },
      },
    })),
  };

  return {
    id: session.id,
    visitorId: session.visitorId,
    visitPlanId: session.visitPlanId,
    currentStopIndex: session.currentStopIndex,
    status: session.status,
    startedAt: session.startedAt.toISOString(),
    lastActiveAt: session.lastActiveAt.toISOString(),
    completedAt: session.completedAt?.toISOString() || null,
    visitPlan,
  };
}

/**
 * GET /api/session
 * Get the active session for a visitor
 */
export async function GET(request: NextRequest): Promise<NextResponse<SessionResponse>> {
  try {
    const visitorId = request.headers.get("x-visitor-id");

    if (!visitorId) {
      return NextResponse.json(
        { success: false, error: "x-visitor-id header is required" },
        { status: 400 }
      );
    }

    // Find the most recent active session for this visitor
    const session = await prisma.visitSession.findFirst({
      where: {
        visitorId,
        status: { in: ["active", "paused"] },
      },
      orderBy: { lastActiveAt: "desc" },
      include: {
        visitPlan: {
          include: {
            stops: {
              orderBy: { order: "asc" },
            },
          },
        },
      },
    });

    if (!session) {
      return NextResponse.json({ success: true, session: undefined });
    }

    return NextResponse.json({
      success: true,
      session: mapSessionToResponse(session),
    });
  } catch (error) {
    console.error("Error fetching session:", error);
    return NextResponse.json(
      { success: false, error: "Failed to fetch session" },
      { status: 500 }
    );
  }
}

interface UpdateSessionBody {
  sessionId: string;
  currentStopIndex?: number;
  status?: "active" | "paused" | "completed" | "abandoned";
}

/**
 * PUT /api/session
 * Update session state (current stop index, status)
 */
export async function PUT(request: NextRequest): Promise<NextResponse<SessionResponse>> {
  const rlResult = checkRateLimit(request, RATE_LIMIT_GENERAL);
  if (isRateLimited(rlResult)) return rlResult as NextResponse<SessionResponse>;
  const rateLimitTicket = rlResult;

  try {
    const visitorId = request.headers.get("x-visitor-id");
    if (!visitorId) {
      return NextResponse.json(
        { success: false, error: "x-visitor-id header is required" },
        { status: 400 }
      );
    }

    const body: UpdateSessionBody = await request.json();
    const { sessionId, currentStopIndex, status } = body;

    if (!sessionId) {
      return NextResponse.json(
        { success: false, error: "sessionId is required" },
        { status: 400 }
      );
    }

    // ── SECURITY: Verify session ownership before updating ──
    // Without this check, any user could modify any session (IDOR).
    const existingSession = await prisma.visitSession.findFirst({
      where: { id: sessionId, visitorId },
    });
    if (!existingSession) {
      return NextResponse.json(
        { success: false, error: "Session not found" },
        { status: 404 }
      );
    }

    const updateData: {
      currentStopIndex?: number;
      status?: string;
      lastActiveAt: Date;
      completedAt?: Date;
    } = {
      lastActiveAt: new Date(),
    };

    if (currentStopIndex !== undefined) {
      // ── SECURITY: Validate stop index is within bounds ──
      const plan = await prisma.visitPlan.findUnique({
        where: { id: existingSession.visitPlanId },
        include: { stops: { select: { id: true } } },
      });
      if (plan && (currentStopIndex < 0 || currentStopIndex >= plan.stops.length)) {
        return NextResponse.json(
          { success: false, error: "Invalid stop index" },
          { status: 400 }
        );
      }
      updateData.currentStopIndex = currentStopIndex;
    }

    if (status) {
      // ── SECURITY: Only allow valid status transitions ──
      const validStatuses = ["active", "paused", "completed", "abandoned"];
      if (!validStatuses.includes(status)) {
        return NextResponse.json(
          { success: false, error: "Invalid status" },
          { status: 400 }
        );
      }
      updateData.status = status;
      if (status === "completed") {
        updateData.completedAt = new Date();
      }
    }

    const session = await prisma.visitSession.update({
      where: { id: sessionId },
      data: updateData,
      include: {
        visitPlan: {
          include: {
            stops: {
              orderBy: { order: "asc" },
            },
          },
        },
      },
    });

    commitRateLimitTicket(rateLimitTicket);
    return NextResponse.json({
      success: true,
      session: mapSessionToResponse(session),
    });
  } catch (error) {
    console.error("Error updating session:", error);
    return NextResponse.json(
      { success: false, error: "Failed to update session" },
      { status: 500 }
    );
  }
}

/**
 * DELETE /api/session
 * Abandon a session
 */
export async function DELETE(request: NextRequest): Promise<NextResponse<{ success: boolean; error?: string }>> {
  try {
    const visitorId = request.headers.get("x-visitor-id");
    if (!visitorId) {
      return NextResponse.json(
        { success: false, error: "x-visitor-id header is required" },
        { status: 400 }
      );
    }

    const { searchParams } = new URL(request.url);
    const sessionId = searchParams.get("sessionId");

    if (!sessionId) {
      return NextResponse.json(
        { success: false, error: "sessionId query parameter is required" },
        { status: 400 }
      );
    }

    // ── SECURITY: Verify session ownership before deleting ──
    const session = await prisma.visitSession.findFirst({
      where: { id: sessionId, visitorId },
    });
    if (!session) {
      return NextResponse.json(
        { success: false, error: "Session not found" },
        { status: 404 }
      );
    }

    await prisma.visitSession.update({
      where: { id: sessionId },
      data: {
        status: "abandoned",
        lastActiveAt: new Date(),
      },
    });

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Error abandoning session:", error);
    return NextResponse.json(
      { success: false, error: "Failed to abandon session" },
      { status: 500 }
    );
  }
}
