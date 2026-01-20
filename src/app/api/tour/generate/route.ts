import { NextRequest, NextResponse } from "next/server";
import { getMuseum } from "@/lib/museum-data";
import type { VisitPlan, VisitPlanStop, GenerateTourResponse } from "@/types/tour";

/**
 * POST /api/tour/generate
 * Generates a personalized tour (VisitPlan) for a museum
 *
 * Request body:
 * - museumId: string
 * - preferences?: object (user preferences from onboarding questions)
 * - duration?: number (target tour duration in minutes)
 *
 * Response:
 * - visitPlan: VisitPlan object with ordered stops, time estimates, and spoken scripts
 */
export async function POST(request: NextRequest): Promise<NextResponse<GenerateTourResponse>> {
  try {
    const body = await request.json();
    const { museumId } = body;

    if (!museumId) {
      return NextResponse.json(
        { success: false, error: "museumId is required" },
        { status: 400 }
      );
    }

    const museum = getMuseum(museumId);
    if (!museum) {
      return NextResponse.json(
        { success: false, error: `Museum not found: ${museumId}` },
        { status: 404 }
      );
    }

    // Build the visit plan from museum data
    const stops: VisitPlanStop[] = [];
    let stopOrder = 1;
    let totalDuration = 0;

    // Generate walking instructions based on section transitions
    const walkingInstructions = [
      "Enter through the main doors and pause in the center of the space.",
      "Turn left and follow the main corridor to the next gallery.",
      "Continue straight ahead through the archway.",
      "Turn right at the end of this hall and take the stairs up one level.",
      "Follow the signs to your left.",
      "Walk through the connecting gallery ahead.",
      "Turn around and head back, then take the first right.",
      "Continue along the perimeter to the adjacent gallery.",
      "Follow the natural flow of the space to the next room.",
      "Head toward the large windows and enter the gallery on your right.",
    ];

    for (const section of museum.sections) {
      for (const highlight of section.highlights) {
        // Aim for 6-10 stops
        if (stops.length >= 10) break;

        const durationMin = section.id === "entrance" ? 3 : Math.floor(Math.random() * 4) + 5; // 5-8 minutes per stop
        totalDuration += durationMin;

        const stop: VisitPlanStop = {
          id: `stop_${stopOrder}`,
          order: stopOrder,
          title: highlight.title,
          sectionHint: `${section.name} • ${section.floor}`,
          durationMin,
          shortSpokenText: generateSpokenText(highlight.title, highlight.description, stopOrder === 1),
          walkingInstruction: walkingInstructions[(stopOrder - 1) % walkingInstructions.length],
          dataProvenance: "placeholder",
        };

        stops.push(stop);
        stopOrder++;
      }
      if (stops.length >= 10) break;
    }

    // Ensure we have at least 6 stops
    if (stops.length < 6) {
      // Add generic exploration stops if museum doesn't have enough data
      while (stops.length < 6) {
        const durationMin = 5;
        totalDuration += durationMin;
        const stop: VisitPlanStop = {
          id: `stop_${stopOrder}`,
          order: stopOrder,
          title: `Gallery Exploration ${stopOrder}`,
          sectionHint: "Main Gallery",
          durationMin,
          shortSpokenText: `Take your time to explore this area. Notice the works that catch your eye and feel free to linger on pieces that speak to you.`,
          walkingInstruction: walkingInstructions[(stopOrder - 1) % walkingInstructions.length],
          dataProvenance: "placeholder",
        };
        stops.push(stop);
        stopOrder++;
      }
    }

    const visitPlan: VisitPlan = {
      id: `vp_${Date.now()}`,
      museumId: museum.id,
      museumName: museum.name,
      createdAt: new Date().toISOString(),
      estimatedDurationMin: totalDuration,
      stops,
    };

    // Simulate a brief generation delay (in production, this would be AI processing time)
    await new Promise((resolve) => setTimeout(resolve, 800));

    return NextResponse.json({
      success: true,
      visitPlan,
    });
  } catch {
    return NextResponse.json(
      { success: false, error: "Failed to generate tour" },
      { status: 500 }
    );
  }
}

/**
 * Generate warm, human-like spoken text for a tour stop
 */
function generateSpokenText(title: string, description: string, isFirst: boolean): string {
  if (isFirst) {
    return `Welcome! Let's begin our journey. ${description} Take a moment to let your eyes wander and get comfortable. When you're ready, I'll guide you to our first major stop.`;
  }

  const intros = [
    `Now we've arrived at ${title}.`,
    `Here we have ${title}.`,
    `Take a look at ${title}.`,
    `This is ${title}.`,
    `Let me show you ${title}.`,
  ];

  const randomIntro = intros[Math.floor(Math.random() * intros.length)];
  return `${randomIntro} ${description}`;
}
