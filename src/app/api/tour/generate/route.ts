import { NextRequest, NextResponse } from "next/server";
import { getMuseum } from "@/lib/museum-data";
import { getSyncedMuseum } from "@/lib/providers";
import { prisma } from "@/lib/db";
import { generateSpokenContent, type SpokenStopContent } from "@/lib/spoken-script";
import {
  createProvenanceInfo,
  createPlaceholderProvenance,
  serializeSources,
  PROVENANCE_CONFIDENCE,
} from "@/lib/provenance";
import { generatePersonalizedGreeting } from "@/lib/visitor-memory";
import type { VisitPlan, VisitPlanStop, GenerateTourResponse, DataProvenance, ProvenanceInfo } from "@/types/tour";
import type { Language } from "@/lib/i18n/languages";

type TourVibe = "highlights" | "deep" | "chill";

import type { SocialMode } from "@/lib/social-context";
import type { AudienceType, FamilyOptions, ExpertOptions, GroupOptions } from "@/lib/audience/types";
import { getAudienceProfile } from "@/lib/audience/types";
import { generateNarrativeStructure, type NarrativeStructure } from "@/lib/narrative-arc";

interface TourPreferences {
  duration?: number;
  vibe?: TourVibe;
  language?: Language;
  socialMode?: SocialMode;
  audienceType?: AudienceType;
  audienceOptions?: FamilyOptions | ExpertOptions | GroupOptions;
  isFirstTimer?: boolean;
  avoidJargon?: boolean;
  extraReassurance?: boolean;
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
    const { 
      duration = 60, 
      vibe = "highlights", 
      language = "en", 
      socialMode = "solo",
      audienceType = "casual",
      audienceOptions,
      isFirstTimer = false,
      avoidJargon = false,
      extraReassurance = false,
    } = preferences as TourPreferences;
    
    // Get audience profile for content adaptation
    const audienceProfile = getAudienceProfile(audienceType);
    
    // First-timer mode adjustments
    const firstTimerConfig = { isFirstTimer, avoidJargon, extraReassurance };
    
    // Generate narrative structure for story-based tour
    // Will be populated after we know the museum name
    let narrativeStructure: NarrativeStructure | null = null;
    const previousStopTitles: string[] = [];
    
    // Get language from header if not in preferences
    const headerLang = request.headers.get("x-language") as Language | null;
    const tourLanguage = language || headerLang || "en";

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

    // Get visitor preferences if available
    const visitorId = request.headers.get("x-visitor-id");
    let visitorPreferences = null;
    if (visitorId) {
      try {
        const prefs = await prisma.visitorPreferences.findUnique({
          where: { visitorId },
        });
        if (prefs) {
          visitorPreferences = {
            topics: JSON.parse(prefs.topics || "[]"),
            interests: JSON.parse(prefs.interests || "{}"),
            preferredDuration: prefs.preferredDuration ?? undefined,
            preferredPacing: (prefs.preferredPacing as "slow" | "normal" | "fast") ?? undefined,
            skippedTopics: JSON.parse(prefs.skippedTopics || "[]"),
          };
        }
      } catch (err) {
        console.error("Error loading visitor preferences:", err);
        // Continue without preferences
      }
    }

    // Use preferred duration if available
    const effectiveDuration = visitorPreferences?.preferredDuration || duration;
    
    // Calculate target stops based on duration
    const targetStops = getTargetStops(effectiveDuration, vibe);
    
    // Generate the narrative structure for story-based tour
    const museumNameForNarrative = syncedMuseum?.name || staticMuseum?.name || "Museum";
    narrativeStructure = generateNarrativeStructure(
      museumNameForNarrative,
      targetStops,
      tourLanguage,
      vibe
    );
    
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

            const artworkProvenance = artwork.provenance as DataProvenance;
            // Use museum website as source if available
            const museumSource = syncedMuseum.website ? 
              [{ url: syncedMuseum.website, title: `${syncedMuseum.name} Collection` }] : [];
            const provenanceInfo = createProvenanceInfo(artworkProvenance, {
              sources: museumSource,
            });

            // Generate embodied spoken content with rich tour guide narration
            const sectionName = `${section.name}${section.floor ? ` • ${section.floor}` : ""}`;
            const isLastStop = stops.length === targetStops - 1;
            const spokenContent = await generateEmbodiedContent(
              artwork.title,
              artwork.description || `A remarkable piece by ${artwork.artist || "an unknown artist"}.`,
              stopOrder === 1,
              vibe,
              sectionName,
              artwork.artist,
              tourLanguage,
              provenanceInfo,
              section.floor,
              socialMode,
              syncedMuseum.name,
              durationMin,
              stopOrder - 1, // 0-indexed for narrative arc
              targetStops,
              isLastStop,
              audienceType,
              isFirstTimer,
              avoidJargon,
              narrativeStructure || undefined,
              [...previousStopTitles]
            );

            const stop: VisitPlanStop = {
              id: `stop_${stopOrder}`,
              order: stopOrder,
              title: artwork.title,
              sectionHint: `${section.name}${section.floor ? ` • ${section.floor}` : ""}`,
              durationMin,
              shortSpokenText: spokenContent.shortSpoken,
              walkingInstruction: spokenContent.transitionSpoken,
              arrivalSpoken: spokenContent.arrivalSpoken,
              lookAtSpoken: spokenContent.lookAtSpoken,
              contextSpoken: spokenContent.contextSpoken,
              transitionSpoken: spokenContent.transitionSpoken,
              dataProvenance: artworkProvenance,
              provenanceInfo,
            };

            stops.push(stop);
            previousStopTitles.push(artwork.title); // Track for callbacks
            stopOrder++;
          }
        } else if (section.description) {
          // Section without artworks but with description
          if (stops.length >= targetStops) break;
          
          const durationMin = getStopDuration(stopOrder, vibe, duration);
          totalDuration += durationMin;

          const sectionProvenance = section.provenance as DataProvenance;
          const provenanceInfo = createProvenanceInfo(sectionProvenance);

          // Generate embodied spoken content with rich tour guide narration
          const isLastStop = stops.length === targetStops - 1;
          const spokenContent = await generateEmbodiedContent(
            section.name,
            section.description,
            stopOrder === 1,
            vibe,
            section.floor || "Gallery",
            undefined,
            tourLanguage,
            provenanceInfo,
            section.floor,
            socialMode,
            syncedMuseum?.name || staticMuseum?.name || "Museum",
            durationMin,
            stopOrder - 1,
            targetStops,
            isLastStop,
            audienceType,
            isFirstTimer,
            avoidJargon,
            narrativeStructure || undefined,
            [...previousStopTitles]
          );

          const stop: VisitPlanStop = {
            id: `stop_${stopOrder}`,
            order: stopOrder,
            title: section.name,
            sectionHint: section.floor || "Gallery",
            durationMin,
            shortSpokenText: spokenContent.shortSpoken,
            walkingInstruction: spokenContent.transitionSpoken,
            arrivalSpoken: spokenContent.arrivalSpoken,
            lookAtSpoken: spokenContent.lookAtSpoken,
            contextSpoken: spokenContent.contextSpoken,
            transitionSpoken: spokenContent.transitionSpoken,
            dataProvenance: sectionProvenance,
            provenanceInfo,
          };

          stops.push(stop);
          previousStopTitles.push(section.name);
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

          // Static data is placeholder until verified
          const provenanceInfo = createPlaceholderProvenance();

          // Generate embodied spoken content with rich tour guide narration
          const isLastStop = stops.length === targetStops - 1;
          const spokenContent = await generateEmbodiedContent(
            highlight.title,
            highlight.description,
            stopOrder === 1,
            vibe,
            `${section.name} • ${section.floor}`,
            undefined,
            tourLanguage,
            provenanceInfo,
            section.floor,
            socialMode,
            staticMuseum?.name || "Museum",
            durationMin,
            stopOrder - 1,
            targetStops,
            isLastStop,
            audienceType,
            isFirstTimer,
            avoidJargon,
            narrativeStructure || undefined,
            [...previousStopTitles]
          );

          const stop: VisitPlanStop = {
            id: `stop_${stopOrder}`,
            order: stopOrder,
            title: highlight.title,
            sectionHint: `${section.name} • ${section.floor}`,
            durationMin,
            shortSpokenText: spokenContent.shortSpoken,
            walkingInstruction: spokenContent.transitionSpoken,
            arrivalSpoken: spokenContent.arrivalSpoken,
            lookAtSpoken: spokenContent.lookAtSpoken,
            contextSpoken: spokenContent.contextSpoken,
            transitionSpoken: spokenContent.transitionSpoken,
            dataProvenance: "placeholder",
            provenanceInfo,
          };

          stops.push(stop);
          previousStopTitles.push(highlight.title);
          stopOrder++;
        }
      }
    }

    // Ensure minimum stops
    const minStops = Math.max(4, Math.floor(targetStops / 2));
    while (stops.length < minStops) {
      const durationMin = getStopDuration(stopOrder, vibe, duration);
      totalDuration += durationMin;
      
      // Filler stops get placeholder provenance with very low confidence
      const provenanceInfo = createProvenanceInfo("general-context", {
        note: "General exploration guidance",
      });

      // Generate embodied spoken content for exploration
      const explorationDesc = generateExplorationText(vibe);
      const isLastStop = stops.length === minStops - 1;
      const spokenContent = await generateEmbodiedContent(
        `Gallery ${stopOrder}`,
        explorationDesc,
        false,
        vibe,
        "Exhibition Space",
        undefined,
        tourLanguage,
        provenanceInfo,
        undefined,
        socialMode,
        syncedMuseum?.name || staticMuseum?.name || "Museum",
        durationMin,
        stopOrder - 1,
        minStops,
        isLastStop,
        audienceType,
        isFirstTimer,
        avoidJargon,
        narrativeStructure || undefined,
        [...previousStopTitles]
      );
      
      const stop: VisitPlanStop = {
        id: `stop_${stopOrder}`,
        order: stopOrder,
        title: `Gallery ${stopOrder}`,
        sectionHint: "Exhibition Space",
        durationMin,
        shortSpokenText: spokenContent.shortSpoken,
        walkingInstruction: spokenContent.transitionSpoken,
        arrivalSpoken: spokenContent.arrivalSpoken,
        lookAtSpoken: spokenContent.lookAtSpoken,
        contextSpoken: spokenContent.contextSpoken,
        transitionSpoken: spokenContent.transitionSpoken,
        dataProvenance: "general-context",
        provenanceInfo,
      };
      stops.push(stop);
      previousStopTitles.push(`Gallery ${stopOrder}`);
      stopOrder++;
    }

    const museumName = syncedMuseum?.name || staticMuseum?.name || "Museum";

    // Persist to database with full rich spoken content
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
            shortSpokenText: stop.shortSpokenText || "",
            walkingInstruction: stop.walkingInstruction || stop.transitionSpoken || "",
            arrivalSpoken: stop.arrivalSpoken || "",
            lookAtSpoken: stop.lookAtSpoken || "",
            contextSpoken: stop.contextSpoken || "",
            transitionSpoken: stop.transitionSpoken || "",
            dataProvenance: stop.dataProvenance,
            provenanceSources: serializeSources(stop.provenanceInfo.sources),
            provenanceConfidence: stop.provenanceInfo.confidence,
            provenanceNote: stop.provenanceInfo.note,
          })),
        },
      },
      include: {
        stops: {
          orderBy: { order: "asc" },
        },
      },
    });

    // visitorId already retrieved above for preferences
    const finalVisitorId = visitorId || `visitor_${Date.now()}`;

    // Create a session for this tour
    const session = await prisma.visitSession.create({
      data: {
        visitorId: finalVisitorId,
        visitPlanId: dbVisitPlan.id,
        currentStopIndex: 0,
        status: "active",
      },
    });
    
    // Add personalized greeting to first stop if preferences exist
    if (visitorPreferences && visitorPreferences.topics.length > 0 && stops.length > 0) {
      const greeting = generatePersonalizedGreeting(
        visitorPreferences,
        museumName,
        tourLanguage
      );
      // Prepend greeting to first stop's arrival text
      stops[0].arrivalSpoken = `${greeting} ${stops[0].arrivalSpoken || stops[0].shortSpokenText}`;
    }

    // Map DB result back to API types with full spoken content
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
        arrivalSpoken: s.arrivalSpoken || undefined,
        lookAtSpoken: s.lookAtSpoken || undefined,
        contextSpoken: s.contextSpoken || undefined,
        transitionSpoken: s.transitionSpoken || undefined,
        dataProvenance: s.dataProvenance as DataProvenance,
        provenanceInfo: {
          provenance: s.dataProvenance as DataProvenance,
          sources: JSON.parse(s.provenanceSources || "[]"),
          confidence: s.provenanceConfidence,
          note: s.provenanceNote || undefined,
        },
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
 * Generate embodied spoken content using the spoken script generator
 */
async function generateEmbodiedContent(
  title: string,
  description: string,
  isFirst: boolean,
  vibe: TourVibe,
  sectionName: string = "Gallery",
  artist?: string,
  language: Language = "en",
  provenanceInfo?: ProvenanceInfo,
  floor?: string,
  socialMode: SocialMode = "solo",
  museumName?: string,
  durationMin: number = 3,
  stopIndex: number = 0,
  totalStops: number = 1,
  isLast: boolean = false,
  audienceType: AudienceType = "casual",
  isFirstTimer: boolean = false,
  avoidJargon: boolean = false,
  narrativeStructure?: NarrativeStructure,
  previousStopTitles: string[] = []
): Promise<SpokenStopContent> {
  // Use the new spoken content generator for embodied, spatial guide
  return await generateSpokenContent({
    title,
    artist,
    description,
    sectionName,
    floor,
    isFirstStop: isFirst,
    isLastStop: isLast,
    stopIndex,
    totalStops,
    durationMin,
    tourVibe: vibe,
    language,
    provenanceInfo,
    includeBehindScenes: true,
    socialMode,
    museumName,
    audienceType,
    isFirstTimer,
    avoidJargon,
    narrativeStructure,
    previousStopTitles,
  });
}

/**
 * Generate spoken text based on vibe (legacy function for backward compatibility)
 */
async function generateSpokenText(
  title: string,
  description: string,
  isFirst: boolean,
  vibe: TourVibe,
  sectionName: string = "Gallery",
  artist?: string,
  language: Language = "en"
): Promise<string> {
  const spokenContent = await generateEmbodiedContent(
    title,
    description,
    isFirst,
    vibe,
    sectionName,
    artist,
    language
  );
  
  return spokenContent.shortSpoken;
}

/**
 * Generate walking instruction using the spoken script generator
 */
function generateWalkingText(
  sectionName: string,
  floor?: string
): string {
  const spokenContent = generateSpokenContent({
    title: "",
    description: "",
    sectionName,
    floor,
  });
  
  return spokenContent.walkingSpoken;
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
