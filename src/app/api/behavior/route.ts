import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { handleDbError } from "@/lib/db-errors";
import { extractTopics, calculateInterestDelta } from "@/lib/visitor-memory";
import type { BehaviorEvent } from "@/lib/visitor-memory";
import { safeJsonParse } from "@/lib/safe-json";
import { checkRateLimit, commitRateLimitTicket, isRateLimited, RATE_LIMIT_GENERAL } from "@/lib/rate-limit";

interface TrackBehaviorBody {
  sessionId: string;
  behavior: BehaviorEvent;
}

/**
 * POST /api/behavior
 * Track visitor behavior and update preferences
 */
export async function POST(request: NextRequest): Promise<NextResponse<{ success: boolean; error?: string }>> {
  const rlResult = checkRateLimit(request, RATE_LIMIT_GENERAL);
  if (isRateLimited(rlResult)) return rlResult as NextResponse<{ success: boolean; error?: string }>;
  const rateLimitTicket = rlResult;

  try {
    const visitorId = request.headers.get("x-visitor-id");

    if (!visitorId) {
      return NextResponse.json(
        { success: false, error: "x-visitor-id header is required" },
        { status: 400 }
      );
    }

    const body: TrackBehaviorBody = await request.json();
    const { sessionId, behavior } = body;

    // ── Input validation ──
    if (!sessionId || typeof sessionId !== "string" || sessionId.length > 100) {
      return NextResponse.json(
        { success: false, error: "Invalid sessionId" },
        { status: 400 }
      );
    }

    if (!behavior || typeof behavior !== "object" || !behavior.type) {
      return NextResponse.json(
        { success: false, error: "Invalid behavior object" },
        { status: 400 }
      );
    }

    // Allowlist behavior types
    const VALID_BEHAVIOR_TYPES = [
      "view", "skip", "linger", "favorite", "question",
      "navigate", "replay", "pause", "resume",
    ];
    if (!VALID_BEHAVIOR_TYPES.includes(behavior.type)) {
      return NextResponse.json(
        { success: false, error: "Invalid behavior type" },
        { status: 400 }
      );
    }

    // Clamp/sanitize numeric and string fields
    const safeDuration = typeof behavior.durationSeconds === "number"
      ? Math.max(0, Math.min(86400, behavior.durationSeconds))
      : null;
    const safeQuestionText = typeof behavior.questionText === "string"
      ? behavior.questionText.slice(0, 500)
      : null;
    const safeTopic = typeof behavior.topic === "string"
      ? behavior.topic.slice(0, 100)
      : undefined;
    const safeStopId = typeof behavior.stopId === "string" && behavior.stopId.length <= 100
      ? behavior.stopId
      : undefined;
    // Strip metadata to a small, flat allowlist of keys — prevent DB bloat
    // Native JSON type: pass object directly (no JSON.stringify needed for storage)
    const safeMetadata = typeof behavior.metadata === "object" && behavior.metadata !== null
      ? JSON.parse(JSON.stringify(behavior.metadata).slice(0, 1000))
      : {};

    // Verify session belongs to visitor
    const session = await prisma.visitSession.findFirst({
      where: {
        id: sessionId,
        visitorId,
      },
    });

    if (!session) {
      return NextResponse.json(
        { success: false, error: "Session not found" },
        { status: 404 }
      );
    }

    // Extract topics if we have a stop
    let topics: string[] = [];
    if (safeTopic) {
      topics = [safeTopic];
    } else if (safeStopId) {
      // Fetch stop to extract topics
      const stop = await prisma.visitPlanStop.findUnique({
        where: { id: safeStopId },
      });
      if (stop) {
        // Simple topic extraction from title
        const titleLower = stop.title.toLowerCase();
        const topicKeywords: Record<string, string[]> = {
          "ancient history": ["ancient", "egypt", "greece", "rome"],
          "impressionism": ["impressionist", "monet", "renoir"],
          "modern art": ["modern", "contemporary", "abstract"],
          "sculpture": ["sculpture", "statue"],
          "painting": ["painting", "canvas"],
        };
        for (const [topic, keywords] of Object.entries(topicKeywords)) {
          if (keywords.some((k) => titleLower.includes(k))) {
            topics.push(topic);
          }
        }
      }
    }

    // Record behavior (using sanitized values)
    await prisma.visitBehavior.create({
      data: {
        visitorId,
        visitSessionId: sessionId,
        stopId: safeStopId || null,
        behaviorType: behavior.type,
        topic: topics[0] || safeTopic || null,
        durationSeconds: safeDuration,
        questionText: safeQuestionText,
        metadata: safeMetadata,
      },
    });

    // Update preferences based on behavior
    if (topics.length > 0) {
      const existingPrefs = await prisma.visitorPreferences.findUnique({
        where: { visitorId },
      });

      // Native JSON fields — no parsing needed, just type assertion
      const currentTopics: string[] = existingPrefs
        ? (Array.isArray(existingPrefs.topics) ? existingPrefs.topics as string[] : [])
        : [];
      const currentInterests: Record<string, number> = existingPrefs
        ? (typeof existingPrefs.interests === "object" && existingPrefs.interests !== null ? existingPrefs.interests as Record<string, number> : {})
        : {};
      const currentSkipped: string[] = existingPrefs
        ? (Array.isArray(existingPrefs.skippedTopics) ? existingPrefs.skippedTopics as string[] : [])
        : [];

      // Update topics list
      const updatedTopics = [...new Set([...currentTopics, ...topics])];

      // Update interest scores
      const interestDelta = calculateInterestDelta(behavior);
      const updatedInterests = { ...currentInterests };
      for (const topic of topics) {
        updatedInterests[topic] = Math.max(
          0,
          Math.min(1, (updatedInterests[topic] || 0.3) + interestDelta)
        );
      }

      // Handle skipped topics
      let updatedSkipped = [...currentSkipped];
      if (behavior.type === "skip" && topics.length > 0) {
        updatedSkipped = [...new Set([...updatedSkipped, ...topics])];
      } else if (behavior.type === "favorite" || behavior.type === "linger") {
        // Remove from skipped if user shows interest
        updatedSkipped = updatedSkipped.filter((t) => !topics.includes(t));
      }

      // Save updated preferences — native JSON fields, no stringify needed
      await prisma.visitorPreferences.upsert({
        where: { visitorId },
        create: {
          visitorId,
          topics: updatedTopics,
          interests: updatedInterests,
          skippedTopics: updatedSkipped,
        },
        update: {
          topics: updatedTopics,
          interests: updatedInterests,
          skippedTopics: updatedSkipped,
        },
      });
    }

    commitRateLimitTicket(rateLimitTicket);
    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Error tracking behavior:", error);
    return handleDbError(error, "track behavior");
  }
}
