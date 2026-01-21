import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { extractTopics, calculateInterestDelta } from "@/lib/visitor-memory";
import type { BehaviorEvent } from "@/lib/visitor-memory";

interface TrackBehaviorBody {
  sessionId: string;
  behavior: BehaviorEvent;
}

/**
 * POST /api/behavior
 * Track visitor behavior and update preferences
 */
export async function POST(request: NextRequest): Promise<NextResponse<{ success: boolean; error?: string }>> {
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
    if (behavior.topic) {
      topics = [behavior.topic];
    } else if (behavior.stopId) {
      // Fetch stop to extract topics
      const stop = await prisma.visitPlanStop.findUnique({
        where: { id: behavior.stopId },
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

    // Record behavior
    await prisma.visitBehavior.create({
      data: {
        visitorId,
        visitSessionId: sessionId,
        stopId: behavior.stopId,
        behaviorType: behavior.type,
        topic: topics[0] || behavior.topic || null,
        durationSeconds: behavior.durationSeconds || null,
        questionText: behavior.questionText || null,
        metadata: JSON.stringify(behavior.metadata || {}),
      },
    });

    // Update preferences based on behavior
    if (topics.length > 0) {
      const existingPrefs = await prisma.visitorPreferences.findUnique({
        where: { visitorId },
      });

      const currentTopics = existingPrefs
        ? JSON.parse(existingPrefs.topics || "[]")
        : [];
      const currentInterests = existingPrefs
        ? JSON.parse(existingPrefs.interests || "{}")
        : {};
      const currentSkipped = existingPrefs
        ? JSON.parse(existingPrefs.skippedTopics || "[]")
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

      // Save updated preferences
      await prisma.visitorPreferences.upsert({
        where: { visitorId },
        create: {
          visitorId,
          topics: JSON.stringify(updatedTopics),
          interests: JSON.stringify(updatedInterests),
          skippedTopics: JSON.stringify(updatedSkipped),
        },
        update: {
          topics: JSON.stringify(updatedTopics),
          interests: JSON.stringify(updatedInterests),
          skippedTopics: JSON.stringify(updatedSkipped),
        },
      });
    }

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Error tracking behavior:", error);
    return NextResponse.json(
      { success: false, error: "Failed to track behavior" },
      { status: 500 }
    );
  }
}
