import { NextRequest, NextResponse } from "next/server";
import { getMuseum } from "@/lib/museum-data";
import { getSyncedMuseum } from "@/lib/providers";
import { prisma } from "@/lib/db";
import type { VisitPlan, VisitPlanStop, GenerateTourResponse } from "@/types/tour";

type TourVibe = "highlights" | "deep" | "chill";

interface TourPreferences {
  duration?: number;
  vibe?: TourVibe;
}

/**
 * POST /api/tour/generate
 * Generates a personalized tour (VisitPlan) for a museum
 *
 * Request body:
 * - museumId: string
 * - preferences?: { duration: 30|60|120, vibe: "highlights"|"deep"|"chill" }
 *
 * Response:
 * - visitPlan: VisitPlan object with ordered stops, time estimates, and spoken scripts
 */
export async function POST(request: NextRequest): Promise<NextResponse<GenerateTourResponse>> {
  try {
    const body = await request.json();
    const { museumId, preferences = {} } = body;
    const { duration = 60, vibe = "highlights" } = preferences as TourPreferences;

    if (!museumId) {
      return NextResponse.json(
        { success: false, error: "museumId is required" },
        { status: 400 }
      );
    }

    // Try synced data first, fall back to static data
    const syncedMuseum = getSyncedMuseum(museumId);
    const staticMuseum = getMuseum(museumId);
    
    if (!syncedMuseum && !staticMuseum) {
      return NextResponse.json(
        { success: false, error: `Museum not found: ${museumId}` },
        { status: 404 }
      );
    }

    // Calculate target stops based on duration
    const targetStops = getTargetStops(duration, vibe);
    
    // Build the visit plan
    const stops: VisitPlanStop[] = [];
    let stopOrder = 1;
    let totalDuration = 0;

    // Generate walking instructions
    const walkingInstructions = getWalkingInstructions(vibe);

    // Use synced data if available (has artworks)
    if (syncedMuseum) {
      for (const section of syncedMuseum.sections) {
        if (stops.length >= targetStops) break;
        
        // Process artworks in this section
        if (section.artworks && section.artworks.length > 0) {
          for (const artwork of section.artworks) {
            if (stops.length >= targetStops) break;
            
            const durationMin = getStopDuration(stopOrder, vibe, duration);
            totalDuration += durationMin;

            const stop: VisitPlanStop = {
              id: `stop_${stopOrder}`,
              order: stopOrder,
              title: artwork.title,
              sectionHint: `${section.name}${section.floor ? ` • ${section.floor}` : ""}`,
              durationMin,
              shortSpokenText: generateSpokenText(
                artwork.title,
                artwork.description || `A remarkable piece by ${artwork.artist || "an unknown artist"}.`,
                stopOrder === 1,
                vibe
              ),
              walkingInstruction: walkingInstructions[(stopOrder - 1) % walkingInstructions.length],
              dataProvenance: artwork.provenance,
            };

            stops.push(stop);
            stopOrder++;
          }
        } else if (section.description) {
          // Section without artworks but with description
          if (stops.length >= targetStops) break;
          
          const durationMin = getStopDuration(stopOrder, vibe, duration);
          totalDuration += durationMin;

          const stop: VisitPlanStop = {
            id: `stop_${stopOrder}`,
            order: stopOrder,
            title: section.name,
            sectionHint: section.floor || "Gallery",
            durationMin,
            shortSpokenText: generateSpokenText(
              section.name,
              section.description,
              stopOrder === 1,
              vibe
            ),
            walkingInstruction: walkingInstructions[(stopOrder - 1) % walkingInstructions.length],
            dataProvenance: section.provenance,
          };

          stops.push(stop);
          stopOrder++;
        }
      }
    }
    
    // Fall back to or supplement with static data
    if (staticMuseum && stops.length < targetStops) {
      for (const section of staticMuseum.sections) {
        if (stops.length >= targetStops) break;
        
        for (const highlight of section.highlights) {
          if (stops.length >= targetStops) break;
          
          // Skip if we already have a stop with this title
          if (stops.some(s => s.title === highlight.title)) continue;

          const durationMin = getStopDuration(stopOrder, vibe, duration);
          totalDuration += durationMin;

          const stop: VisitPlanStop = {
            id: `stop_${stopOrder}`,
            order: stopOrder,
            title: highlight.title,
            sectionHint: `${section.name} • ${section.floor}`,
            durationMin,
            shortSpokenText: generateSpokenText(
              highlight.title,
              highlight.description,
              stopOrder === 1,
              vibe
            ),
            walkingInstruction: walkingInstructions[(stopOrder - 1) % walkingInstructions.length],
            dataProvenance: "placeholder",
          };

          stops.push(stop);
          stopOrder++;
        }
      }
    }

    // Ensure minimum stops
    const minStops = Math.max(4, Math.floor(targetStops / 2));
    while (stops.length < minStops) {
      const durationMin = getStopDuration(stopOrder, vibe, duration);
      totalDuration += durationMin;
      
      const stop: VisitPlanStop = {
        id: `stop_${stopOrder}`,
        order: stopOrder,
        title: `Gallery ${stopOrder}`,
        sectionHint: "Exhibition Space",
        durationMin,
        shortSpokenText: generateExplorationText(vibe),
        walkingInstruction: walkingInstructions[(stopOrder - 1) % walkingInstructions.length],
        dataProvenance: "placeholder",
      };
      stops.push(stop);
      stopOrder++;
    }

    const museumName = syncedMuseum?.name || staticMuseum?.name || "Museum";

    // Persist to database
    const dbVisitPlan = await prisma.visitPlan.create({
      data: {
        museumId,
        museumName,
        estimatedDurationMin: Math.min(totalDuration, duration + 10),
        preferences: JSON.stringify({ duration, vibe }),
        stops: {
          create: stops.map((stop) => ({
            order: stop.order,
            title: stop.title,
            sectionHint: stop.sectionHint,
            durationMin: stop.durationMin,
            shortSpokenText: stop.shortSpokenText,
            walkingInstruction: stop.walkingInstruction,
            dataProvenance: stop.dataProvenance,
          })),
        },
      },
      include: {
        stops: {
          orderBy: { order: "asc" },
        },
      },
    });

    // Get visitor ID from request (or generate one)
    const visitorId = request.headers.get("x-visitor-id") || `visitor_${Date.now()}`;

    // Create a session for this tour
    const session = await prisma.visitSession.create({
      data: {
        visitorId,
        visitPlanId: dbVisitPlan.id,
        currentStopIndex: 0,
        status: "active",
      },
    });

    // Map DB result back to API types
    const visitPlan: VisitPlan = {
      id: dbVisitPlan.id,
      museumId: dbVisitPlan.museumId,
      museumName: dbVisitPlan.museumName,
      createdAt: dbVisitPlan.createdAt.toISOString(),
      estimatedDurationMin: dbVisitPlan.estimatedDurationMin,
      stops: dbVisitPlan.stops.map((s): VisitPlanStop => ({
        id: s.id,
        order: s.order,
        title: s.title,
        sectionHint: s.sectionHint,
        durationMin: s.durationMin,
        shortSpokenText: s.shortSpokenText,
        walkingInstruction: s.walkingInstruction,
        dataProvenance: s.dataProvenance as VisitPlanStop["dataProvenance"],
      })),
    };

    return NextResponse.json({
      success: true,
      visitPlan,
      sessionId: session.id,
    });
  } catch {
    return NextResponse.json(
      { success: false, error: "Failed to generate tour" },
      { status: 500 }
    );
  }
}

/**
 * Calculate target number of stops based on duration and vibe
 */
function getTargetStops(duration: number, vibe: TourVibe): number {
  const baseStops = Math.floor(duration / 10); // ~10 min per stop base
  
  switch (vibe) {
    case "highlights":
      return Math.min(baseStops, 8); // Fewer stops, best pieces
    case "deep":
      return Math.min(baseStops - 1, 6); // Even fewer, more time each
    case "chill":
      return Math.min(baseStops + 2, 12); // More stops, leisurely
    default:
      return Math.min(baseStops, 8);
  }
}

/**
 * Get duration for a stop based on order and vibe
 */
function getStopDuration(order: number, vibe: TourVibe, totalDuration: number): number {
  // First stop is always shorter (intro)
  if (order === 1) return 3;
  
  switch (vibe) {
    case "highlights":
      return Math.floor(totalDuration / 8); // Even distribution
    case "deep":
      return Math.floor(totalDuration / 5); // Longer at each stop
    case "chill":
      return Math.floor(totalDuration / 12); // Quick stops
    default:
      return 6;
  }
}

/**
 * Get walking instructions based on vibe
 */
function getWalkingInstructions(vibe: TourVibe): string[] {
  const base = [
    "Enter through the main doors and pause in the center of the space.",
    "Turn left and follow the main corridor to the next gallery.",
    "Continue straight ahead through the archway.",
    "Follow the signs to your left.",
    "Walk through the connecting gallery ahead.",
    "Continue along the perimeter to the adjacent gallery.",
    "Follow the natural flow of the space to the next room.",
    "Head toward the large windows and enter the gallery on your right.",
  ];
  
  if (vibe === "chill") {
    return base.map(i => i.replace(".", ". Take your time."));
  }
  
  return base;
}

/**
 * Generate spoken text based on vibe
 */
function generateSpokenText(
  title: string,
  description: string,
  isFirst: boolean,
  vibe: TourVibe
): string {
  if (isFirst) {
    const intros: Record<TourVibe, string> = {
      highlights: `Welcome! I'm excited to show you the highlights. ${description} Let's begin our journey.`,
      deep: `Welcome to your in-depth exploration. ${description} We'll take our time to truly understand each piece.`,
      chill: `Hey, welcome! ${description} No rush today—let's just enjoy the art.`,
    };
    return intros[vibe];
  }

  const prefixes: Record<TourVibe, string[]> = {
    highlights: [
      `One of the must-sees: ${title}.`,
      `Here's ${title}.`,
      `Don't miss ${title}.`,
    ],
    deep: [
      `Let's spend some time with ${title}.`,
      `Now, ${title} deserves close attention.`,
      `Consider ${title}.`,
    ],
    chill: [
      `Oh nice, here's ${title}.`,
      `Check out ${title}.`,
      `This is ${title}—pretty cool, right?`,
    ],
  };

  const prefix = prefixes[vibe][Math.floor(Math.random() * prefixes[vibe].length)];
  return `${prefix} ${description}`;
}

/**
 * Generate exploration text for filler stops
 */
function generateExplorationText(vibe: TourVibe): string {
  const texts: Record<TourVibe, string> = {
    highlights: "Take a moment to appreciate this space. What catches your eye?",
    deep: "Pause here and let the artwork speak to you. What emotions or thoughts arise?",
    chill: "Just wander around here—no rush. See what you like.",
  };
  return texts[vibe];
}
