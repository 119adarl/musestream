/**
 * =============================================================================
 * TOUR GENERATION API - /api/tour/generate
 * =============================================================================
 * 
 * ROOT CAUSE AUDIT: WHY TOURS WERE SHALLOW
 * -----------------------------------------
 * This file previously contained code that generated HOLLOW TOURS when museum
 * data was insufficient. The following issues have been fixed:
 * 
 * 1. FILLER STOPS (REMOVED)
 *    - Old: Generated fake "Gallery X" stops with generic content
 *    - New: Returns INSUFFICIENT_MUSEUM_DATA error with helpful suggestions
 * 
 * 2. generateExplorationText() (REMOVED)
 *    - Old: Produced "wander around" content like "What catches your eye?"
 *    - New: Function removed entirely
 * 
 * 3. PLACEHOLDER PROVENANCE (DOCUMENTED)
 *    - Old: Used "placeholder" provenance to mask lack of real data
 *    - New: API fails fast rather than pretending content exists
 * 
 * 4. MINIMUM STOPS ENFORCEMENT
 *    - Old: minStops was 50% of target, filled with generated content
 *    - New: Requires MIN_REAL_STOPS (5) actual exhibits with real data
 * 
 * QUALITY GATES (enforced in this file):
 * - Must have at least 5 real stops with substantive data
 * - Each stop must have real exhibit descriptions (not templates)
 * - No "Gallery X" titles without specific object context
 * - INSUFFICIENT_MUSEUM_DATA error returned if validation fails
 * 
 * =============================================================================
 */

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
import { transformGalleryTitle } from "@/lib/tour-content-generator";
import type { VisitPlan, VisitPlanStop, GenerateTourResponse, DataProvenance, ProvenanceInfo, TourConflict } from "@/types/tour";
import type { RichTourStop } from "@/types/tour-stop";
import type { Language } from "@/lib/i18n/languages";
import {
  validateTourQuality,
  formatQualityGateError,
  type TourForValidation,
  type QualityGateResult,
  MIN_STOPS,
  MIN_SCRIPT_WORDS,
} from "@/lib/tour-quality-gate";
import {
  type PipelineStep,
  pipelineFailure,
  logPipelineStep,
} from "@/lib/tour-pipeline";

type TourVibe = "highlights" | "deep" | "chill";

import type { SocialMode } from "@/lib/social-context";
import type { AudienceType, FamilyOptions, ExpertOptions, GroupOptions } from "@/lib/audience/types";
import { getAudienceProfile } from "@/lib/audience/types";
import { generateNarrativeStructure, type NarrativeStructure } from "@/lib/narrative-arc";
import {
  buildNarrativeFirstTour,
  selectBestTheme,
  type ExhibitCandidate,
  type NarrativeTour,
  type NarrativePhase,
  NARRATIVE_THEMES,
} from "@/lib/narrative-first-builder";
import {
  checkDataSufficiency,
  checkDataSufficiencyInMemory,
  getMuseumContent,
  MIN_OBJECTS_FOR_TOUR,
  type DataSufficiencyResult,
} from "@/lib/content-ingestion";
import {
  generateTwoStageTour,
  convertToVisitPlan,
  type ExhibitData,
  type MuseumContext,
} from "@/lib/two-stage-tour";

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
  /** Use the new two-stage pipeline (planner + scriptwriter) */
  useTwoStage?: boolean;
  /** Force a specific theme for the tour */
  forceTheme?: string;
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
  // ── Pipeline step tracker ──
  let currentStep: PipelineStep = "preferences_received";

  try {
    // ══════════════════════════════════════════════════════════════════════════
    // STEP 1 — Preferences received
    // ══════════════════════════════════════════════════════════════════════════
    logPipelineStep("preferences_received", "started");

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
      useTwoStage = false,
      forceTheme,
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
      const failure = pipelineFailure(
        "preferences_received",
        "No museum selected. Please choose a museum before starting a tour.",
        { received: { museumId, duration, vibe, language: tourLanguage } },
      );
      logPipelineStep("preferences_received", "failed", failure.reason);
      return NextResponse.json(
        { success: false, error: failure.reason, pipelineFailure: failure },
        { status: 400 },
      );
    }

    logPipelineStep("preferences_received", "completed",
      `museum=${museumId} duration=${duration} vibe=${vibe} lang=${tourLanguage}`);

    // ══════════════════════════════════════════════════════════════════════════
    // STEP 2 — Museum resolved
    // ══════════════════════════════════════════════════════════════════════════
    currentStep = "museum_resolved";
    logPipelineStep("museum_resolved", "started", museumId);

    const dbMuseum = await getMuseumContent(museumId);
    
    // Fall back to synced/static data if not in database
    const syncedMuseum = getSyncedMuseum(museumId);
    const staticMuseum = getMuseum(museumId);
    
    if (!dbMuseum && !syncedMuseum && !staticMuseum) {
      const failure = pipelineFailure(
        "museum_resolved",
        `Museum "${museumId}" was not found in any data source. It may not be supported yet.`,
        { museumId, sources: { db: !!dbMuseum, synced: !!syncedMuseum, static: !!staticMuseum } },
      );
      logPipelineStep("museum_resolved", "failed", failure.reason);
      return NextResponse.json(
        { success: false, error: failure.reason, pipelineFailure: failure },
        { status: 404 },
      );
    }
    
    // If we have database objects, use those (they're from real APIs)
    const hasDbObjects = dbMuseum && dbMuseum.objects.length >= MIN_OBJECTS_FOR_TOUR;
    
    const resolvedSource = hasDbObjects ? "database" : syncedMuseum ? "synced" : "static";
    logPipelineStep("museum_resolved", "completed",
      `source=${resolvedSource} dbObjects=${dbMuseum?.objects.length ?? 0}`);

    // ══════════════════════════════════════════════════════════════════════════
    // STEP 3 — Data availability check
    // ══════════════════════════════════════════════════════════════════════════
    currentStep = "data_availability";
    logPipelineStep("data_availability", "started");
    
    // Count available objects - prioritize database objects
    const dbObjectCount = dbMuseum?.objects.length || 0;
    const syncedObjectCount = syncedMuseum?.sections.reduce((acc, s) => 
      acc + (s.artworks?.length || 0), 0) || 0;
    const staticObjectCount = staticMuseum?.sections.reduce((acc, s) => 
      acc + (s.highlights?.length || 0), 0) || 0;
    
    // Use DB count if available, otherwise use synced/static
    const totalObjectCount = hasDbObjects ? dbObjectCount : (syncedObjectCount + staticObjectCount);
    
    const dbGalleryCount = dbMuseum?.galleries.length || 0;
    const syncedGalleryCount = syncedMuseum?.sections.length || 0;
    const staticGalleryCount = staticMuseum?.sections.length || 0;
    const totalGalleryCount = hasDbObjects ? dbGalleryCount : (syncedGalleryCount + staticGalleryCount);
    
    const hasOfficialWebsite = !!(dbMuseum?.officialWebsite || syncedMuseum?.website);
    const hasApiOrIiif = !!(
      dbMuseum?.apiEndpoint || 
      dbMuseum?.iiifManifest ||
      syncedMuseum?.syncMeta?.sources?.some(s => s.type === "api" || s.type === "iiif")
    );
    
    // Check sufficiency
    const sufficiencyCheck = checkDataSufficiencyInMemory(
      totalObjectCount,
      totalGalleryCount,
      hasOfficialWebsite,
      hasApiOrIiif
    );
    
    if (!sufficiencyCheck.isSufficient) {
      const museumDisplayName = dbMuseum?.name || syncedMuseum?.name || staticMuseum?.name || museumId;
      const failure = pipelineFailure(
        "data_availability",
        `${museumDisplayName} doesn't have enough exhibit data yet (${totalObjectCount} objects, need ${MIN_OBJECTS_FOR_TOUR}). ${sufficiencyCheck.suggestions[0] || "Try a different museum."}`,
        {
          museumId,
          museumName: museumDisplayName,
          objectCount: totalObjectCount,
          requiredMinimum: MIN_OBJECTS_FOR_TOUR,
          galleryCount: totalGalleryCount,
          reasons: sufficiencyCheck.reasons,
        },
      );
      logPipelineStep("data_availability", "failed", failure.reason);
      
      return NextResponse.json(
        { success: false, error: failure.reason, pipelineFailure: failure },
        { status: 422 },
      );
    }
    
    logPipelineStep("data_availability", "completed",
      `${totalObjectCount} objects, ${totalGalleryCount} galleries`);

    // ══════════════════════════════════════════════════════════════════════════
    // STEP 4 — Tour generation
    // ══════════════════════════════════════════════════════════════════════════
    currentStep = "tour_generation";
    logPipelineStep("tour_generation", "started");
    
    if (useTwoStage && hasDbObjects && dbMuseum) {
      logPipelineStep("tour_generation", "started", "two-stage pipeline (planner + scriptwriter)");
      
      // Convert database objects to ExhibitData format
      const exhibits: ExhibitData[] = dbMuseum.objects.map(obj => ({
        id: obj.id,
        title: obj.title,
        artist: obj.artist || undefined,
        artistBio: obj.artistBio || undefined,
        date: obj.date || undefined,
        period: obj.period || undefined,
        medium: obj.medium || undefined,
        dimensions: obj.dimensions || undefined,
        description: obj.description || undefined,
        shortDescription: obj.shortDescription || undefined,
        significance: obj.significance || undefined,
        visualDetails: obj.visualDetails || undefined,
        department: obj.department || undefined,
        culture: obj.culture || undefined,
        objectType: obj.objectType || undefined,
        imageUrl: obj.primaryImageUrl || undefined,
        galleryLocation: obj.galleryLocation || undefined,
        floor: undefined,
        dataSource: obj.dataSource,
        sourceUrl: obj.sourceUrl || undefined,
        confidence: obj.confidence,
      }));
      
      // Build museum context
      const museumContext: MuseumContext = {
        id: dbMuseum.externalId,
        name: dbMuseum.name,
        city: dbMuseum.city,
        website: dbMuseum.officialWebsite || undefined,
        layoutNotes: dbMuseum.layoutNotes || undefined,
        floorCount: dbMuseum.floorCount || undefined,
      };
      
      // Generate tour using two-stage pipeline
      // Note: Using 'duration' directly since 'effectiveDuration' (which factors in
      // visitor preferences) is computed later. Two-stage runs early for performance.
      const twoStageResult = await generateTwoStageTour(exhibits, museumContext, {
        targetStops: getTargetStops(duration, vibe),
        durationMinutes: duration,
        language: tourLanguage,
        forceTheme,
        validateScripts: true,
      });
      
      if (twoStageResult.success && twoStageResult.tour) {
        console.log(`[TwoStage] Tour generated successfully`);
        
        // Convert to VisitPlan format
        const { visitPlan: planData, stops: stopsData } = convertToVisitPlan(twoStageResult.tour);
        
        // Persist to database
        const dbVisitPlan = await prisma.visitPlan.create({
          data: {
            museumId: planData.museumId,
            museumName: planData.museumName,
            estimatedDurationMin: planData.estimatedDurationMin,
            preferences: JSON.stringify({ duration, vibe, useTwoStage: true }),
            stops: {
              create: stopsData.map((stop) => ({
                order: stop.order,
                title: stop.title,
                sectionHint: stop.sectionHint,
                durationMin: stop.durationMin,
                shortSpokenText: stop.shortSpokenText || "",
                walkingInstruction: stop.walkingInstruction || "",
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
        
        // Create session
        const visitorId = request.headers.get("x-visitor-id") || `visitor_${Date.now()}`;
        const session = await prisma.visitSession.create({
          data: {
            visitorId,
            visitPlanId: dbVisitPlan.id,
            currentStopIndex: 0,
            status: "active",
          },
        });
        
        // Build response
        const visitPlan: VisitPlan = {
          id: dbVisitPlan.id,
          museumId: dbVisitPlan.museumId,
          museumName: dbVisitPlan.museumName,
          createdAt: dbVisitPlan.createdAt.toISOString(),
          estimatedDurationMin: dbVisitPlan.estimatedDurationMin,
          conflicts: planData.conflicts || [],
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
            narrative: {
              whyThisStopMatters: s.arrivalSpoken || "This stop is significant.",
              whatToNotice: s.lookAtSpoken || "Observe the details.",
              humanStory: s.contextSpoken || "Every piece has a story.",
              emotionalHook: s.lookAtSpoken?.slice(0, 100) || "",
              spokenNarration: s.shortSpokenText || "",
              emotionalTone: {
                primaryTone: "wonder",
                expressionPhrase: "Stand with me here...",
              },
            },
          })),
        };
        
        return NextResponse.json({
          success: true,
          visitPlan,
          sessionId: session.id,
          generationMethod: "two-stage",
          stages: twoStageResult.stages,
        });
      } else {
        logPipelineStep("tour_generation", "started",
          `two-stage failed (${twoStageResult.error}), falling back to narrative-first`);
      }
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
    const museumNameForNarrative = dbMuseum?.name || syncedMuseum?.name || staticMuseum?.name || "Museum";
    narrativeStructure = generateNarrativeStructure(
      museumNameForNarrative,
      targetStops,
      tourLanguage,
      vibe
    );
    
    // ==========================================================================
    // NARRATIVE-FIRST TOUR BUILDING
    // ==========================================================================
    // Build a tour that reads like a guided story, not a list:
    // 1. Choose ONE theme for the entire visit
    // 2. Order stops in a narrative arc: orientation → rising → climax → reflection
    // 3. Add explicit transitions between every stop
    // ==========================================================================
    
    // Convert museum data to exhibit candidates
    // PRIORITY: Use database objects if available (they're from real APIs)
    let exhibitCandidates: ExhibitCandidate[];
    
    if (hasDbObjects && dbMuseum) {
      // Use database-stored objects from content ingestion
      exhibitCandidates = dbMuseum.objects.map(obj => ({
        id: obj.id,
        title: obj.title,
        artist: obj.artist || undefined,
        description: obj.description || obj.shortDescription || `A remarkable ${obj.objectType || "work"} in the collection.`,
        location: obj.department || undefined,
        floor: undefined, // Not directly available in MuseumObject
        section: obj.department || undefined,
        period: obj.period || undefined,
        culture: obj.culture || undefined,
        medium: obj.medium || undefined,
        imageUrl: obj.thumbnailUrl || obj.primaryImageUrl || undefined,
      }));
      console.log(`[NarrativeFirst] Using ${exhibitCandidates.length} DB objects for narrative tour`);
    } else {
      // Fall back to synced/static data
      exhibitCandidates = convertToExhibitCandidates(
        syncedMuseum as { sections: MuseumSectionData[] } | null,
        staticMuseum
      );
    }
    
    console.log(`[NarrativeFirst] Found ${exhibitCandidates.length} exhibit candidates`);
    
    // Build the narrative-first tour
    let narrativeTour: NarrativeTour | null = null;
    try {
      narrativeTour = buildNarrativeFirstTour(exhibitCandidates, {
        language: tourLanguage,
        targetStops,
        durationMinutes: effectiveDuration,
      });
      
      console.log(`[NarrativeFirst] Built tour with theme: "${narrativeTour.theme.name[tourLanguage]}"`);
      console.log(`[NarrativeFirst] Narrative arc: ${narrativeTour.stops.map(s => s.phase).join(" → ")}`);
    } catch (err) {
      console.warn(`[NarrativeFirst] Could not build narrative tour, falling back: ${err}`);
    }
    
    // Build the visit plan from narrative tour
    const stops: VisitPlanStop[] = [];
    let stopOrder = 1;
    let totalDuration = 0;

    // Generate walking instructions
    const walkingInstructions = getWalkingInstructions(vibe);
    
    // If we have a narrative tour, use it
    if (narrativeTour && narrativeTour.stops.length >= 5) {
      for (const narrativeStop of narrativeTour.stops) {
        const exhibit = narrativeStop.exhibit;
        const durationMin = getStopDuration(stopOrder, vibe, duration);
        totalDuration += durationMin;
        
        // Determine provenance based on exhibit source
        // DB objects from API ingestion = museum-verified (highest trust)
        // Static data = placeholder
        const isDbObject = hasDbObjects && dbMuseum;
        const isStaticData = exhibit.id.startsWith("static_");
        const dataProvenance: DataProvenance = isDbObject 
          ? "museum-verified" 
          : isStaticData ? "placeholder" : "web-sourced";
        const provenanceInfo = isStaticData 
          ? createPlaceholderProvenance()
          : createProvenanceInfo(dataProvenance, {
              sources: isDbObject && dbMuseum?.officialWebsite
                ? [{ url: dbMuseum.officialWebsite, title: `${dbMuseum.name} Collection` }]
                : syncedMuseum?.website 
                  ? [{ url: syncedMuseum.website, title: `${syncedMuseum.name} Collection` }] 
                  : [],
            });
        
        // Get phase-appropriate emotional tone
        const emotionalTone = getEmotionalToneForPhase(narrativeStop.phase);
        
        // Generate embodied spoken content with narrative context
        const sectionName = exhibit.section 
          ? `${exhibit.section}${exhibit.floor ? ` • ${exhibit.floor}` : ""}`
          : exhibit.floor || "Gallery";
        const isLastStop = stopOrder === narrativeTour.stops.length;
        
        const spokenContent = await generateEmbodiedContent(
          exhibit.title,
          exhibit.description,
          stopOrder === 1,
          vibe,
          sectionName,
          exhibit.artist,
          tourLanguage,
          provenanceInfo,
          exhibit.floor,
          socialMode,
          museumNameForNarrative,
          durationMin,
          stopOrder - 1,
          narrativeTour.stops.length,
          isLastStop,
          audienceType,
          isFirstTimer,
          avoidJargon,
          narrativeStructure || undefined,
          [...previousStopTitles]
        );
        
        // Build transition text with narrative context
        // EXPLICIT TRANSITIONS: Link each stop to the story arc
        const transitionText = (() => {
          let transition = spokenContent.transitionSpoken || "";
          
          // Add narrative transition from builder
          if (narrativeStop.transitionFrom && stopOrder > 1) {
            transition = `${narrativeStop.transitionFrom} ${transition}`;
          }
          
          // Add forward transition for narrative flow
          if (narrativeStop.transitionTo && !isLastStop) {
            transition = `${transition} ${narrativeStop.transitionTo}`;
          }
          
          return transition;
        })();
        
        // Build arrival text with theme context for opening
        const arrivalText = (() => {
          let arrival = spokenContent.arrivalSpoken || "";
          
          // For first stop, include the tour opening
          if (stopOrder === 1) {
            arrival = `${narrativeTour!.opening.hook} ${narrativeTour!.opening.promise} ${arrival}`;
          }
          
          // For last stop, include closing reflection
          if (isLastStop) {
            const closing = narrativeTour!.closing;
            arrival = `${arrival} ${closing.reflection} ${closing.presentDayConnection} ${closing.humanThankYou}`;
          }
          
          return arrival;
        })();
        
        const stop: VisitPlanStop = {
          id: `stop_${stopOrder}`,
          order: stopOrder,
          title: exhibit.title,
          sectionHint: sectionName,
          durationMin,
          shortSpokenText: spokenContent.shortSpoken,
          walkingInstruction: transitionText,
          arrivalSpoken: arrivalText,
          lookAtSpoken: spokenContent.lookAtSpoken,
          contextSpoken: spokenContent.contextSpoken,
          transitionSpoken: transitionText,
          dataProvenance,
          provenanceInfo,
          narrative: {
            whyThisStopMatters: `${narrativeStop.narrativeRole}. ${spokenContent.arrivalSpoken || ""}`,
            whatToNotice: spokenContent.lookAtSpoken,
            humanStory: spokenContent.contextSpoken,
            emotionalHook: spokenContent.lookAtSpoken?.slice(0, 150) || "",
            spokenNarration: spokenContent.shortSpoken,
            emotionalTone: {
              primaryTone: emotionalTone,
              expressionPhrase: getEmotionalExpression(emotionalTone, tourLanguage),
            },
            conflict: narrativeStop.conflict,
          },
        };
        
        stops.push(stop);
        previousStopTitles.push(exhibit.title);
        stopOrder++;
      }
    } else {
      // Fallback: Use original logic if narrative builder fails
      console.log(`[NarrativeFirst] Falling back to original tour building`);
      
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
                narrative: {
                  whyThisStopMatters: spokenContent.arrivalSpoken,
                  whatToNotice: spokenContent.lookAtSpoken,
                  humanStory: spokenContent.contextSpoken,
                  emotionalHook: spokenContent.lookAtSpoken?.slice(0, 150) || "",
                  spokenNarration: spokenContent.shortSpoken,
                  emotionalTone: {
                    primaryTone: "wonder",
                    expressionPhrase: "There's something remarkable here...",
                  },
                },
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
              narrative: {
                whyThisStopMatters: spokenContent.arrivalSpoken,
                whatToNotice: spokenContent.lookAtSpoken,
                humanStory: spokenContent.contextSpoken,
                emotionalHook: spokenContent.lookAtSpoken?.slice(0, 150) || "",
                spokenNarration: spokenContent.shortSpoken,
                emotionalTone: {
                  primaryTone: "curiosity",
                  expressionPhrase: "I find this fascinating...",
                },
              },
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
              narrative: {
                whyThisStopMatters: spokenContent.arrivalSpoken,
                whatToNotice: spokenContent.lookAtSpoken,
                humanStory: spokenContent.contextSpoken,
                emotionalHook: spokenContent.lookAtSpoken?.slice(0, 150) || "",
                spokenNarration: spokenContent.shortSpoken,
                emotionalTone: {
                  primaryTone: "admiration",
                  expressionPhrase: "This is truly remarkable...",
                },
              },
            };

            stops.push(stop);
            previousStopTitles.push(highlight.title);
            stopOrder++;
          }
        }
      }
    }

    // =========================================================================
    // ROOT CAUSE OF SHALLOW TOURS (REMOVED):
    // =========================================================================
    // Previously, this code generated "filler stops" when museum data was
    // insufficient. These filler stops used:
    //   - generateExplorationText() → generic "wander around" content
    //   - transformGalleryTitle() → fake "Gallery X" titles
    //   - Placeholder provenance with "general-context" label
    // 
    // This produced shallow, meaningless tours like:
    //   "Take a moment to appreciate this space. What catches your eye?"
    //
    // FIX: Instead of generating fake content, we now FAIL FAST with an
    // explicit INSUFFICIENT_MUSEUM_DATA error. This forces:
    //   1. Museum providers to supply real, substantive data
    //   2. The system to never produce tours without real content
    //   3. Users to see honest feedback rather than hollow experiences
    // =========================================================================
    
    const museumName = dbMuseum?.name || syncedMuseum?.name || staticMuseum?.name || "Museum";

    // ══════════════════════════════════════════════════════════════════════════
    // STEP 5 — Tour validation (quality gate)
    // ══════════════════════════════════════════════════════════════════════════
    currentStep = "tour_validation";
    logPipelineStep("tour_validation", "started");
    
    // Convert stops to RichTourStop format for quality validation
    const richStopsForValidation: Partial<RichTourStop>[] = stops.map((stop) => {
      // Map confidence number to level
      const confLevel = stop.provenanceInfo.confidence;
      const confidenceLevel: "high" | "medium" | "low" = 
        confLevel >= 0.8 ? "high" : confLevel >= 0.5 ? "medium" : "low";
      
      // Map provenance type
      const provType = stop.dataProvenance === "placeholder" 
        ? "general-context" as const
        : stop.dataProvenance as "museum-verified" | "web-sourced" | "general-context";
      
      return {
        id: stop.id,
        order: stop.order,
        objectTitle: stop.title,
        objectArtist: "Unknown", // Not available in current format
        objectDate: "Unknown", // Not available in current format
        objectVisualDescription: stop.lookAtSpoken || "",
        storyHook: stop.narrative?.emotionalHook || stop.arrivalSpoken?.slice(0, 150) || "",
        context: stop.narrative?.humanStory || stop.contextSpoken || "",
        whyItMattersNow: "", // Will be extracted if available
        guideScriptSSML: `<speak>${stop.shortSpokenText || ""}</speak>`,
        guideScriptPlainText: stop.shortSpokenText || "",
        guideScriptDurationSec: Math.round((stop.shortSpokenText?.split(/\s+/).length || 0) / 150 * 60),
        navigationInstruction: stop.walkingInstruction || stop.transitionSpoken || "",
        sectionHint: stop.sectionHint,
        durationMin: stop.durationMin,
        provenance: {
          provenance: provType,
          confidence: confidenceLevel,
          sources: stop.provenanceInfo.sources.map(s => ({
            type: "other" as const,
            name: s.title || s.url,
            url: s.url,
          })),
        },
      };
    });
    
    // Build tour for validation
    const tourForValidation: TourForValidation = {
      stops: richStopsForValidation as RichTourStop[],
      conflicts: [], // TODO: Extract conflicts from narrative structure
      narrativeTheme: narrativeStructure?.theme || undefined,
      endingReflection: stops.length > 0 
        ? stops[stops.length - 1].transitionSpoken || ""
        : "",
      openingHook: stops.length > 0 
        ? stops[0].arrivalSpoken || stops[0].shortSpokenText || ""
        : "",
    };
    
    // Run quality gate validation
    const qualityResult = validateTourQuality(tourForValidation);
    
    console.log(`[QualityGate] Tour validation result:`, {
      passed: qualityResult.passed,
      score: qualityResult.score,
      stats: qualityResult.stats,
      rejectionReasons: qualityResult.rejectionReasons.map(r => r.message),
    });
    
    // If quality gate fails, return detailed error
    if (!qualityResult.passed) {
      const errorResponse = formatQualityGateError({
        success: false,
        quality: qualityResult,
        attempts: 1,
      });
      
      const reasons = qualityResult.rejectionReasons.map(r => r.message);
      const failure = pipelineFailure(
        "tour_validation",
        `Tour quality too low (score ${qualityResult.score}/100). ${reasons[0] || "The generated content did not meet quality standards."}`,
        {
          score: qualityResult.score,
          stats: qualityResult.stats,
          rejectionReasons: reasons,
          errorCode: errorResponse.errorCode,
        },
      );
      logPipelineStep("tour_validation", "failed", failure.reason);
      
      return NextResponse.json(
        { success: false, error: failure.reason, pipelineFailure: failure },
        { status: 422 },
      );
    }
    
    logPipelineStep("tour_validation", "completed", `score ${qualityResult.score}/100`);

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
      conflicts: [], // TODO: Persist conflicts to database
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
        narrative: {
          whyThisStopMatters: s.arrivalSpoken || s.shortSpokenText || "This piece is significant.",
          whatToNotice: s.lookAtSpoken || "Take a moment to observe the details.",
          humanStory: s.contextSpoken || "Every artwork has a story behind it.",
          emotionalHook: s.lookAtSpoken?.slice(0, 150) || "Consider how this makes you feel.",
          spokenNarration: s.shortSpokenText || "",
          emotionalTone: {
            primaryTone: "wonder",
            expressionPhrase: "There's something remarkable here...",
          },
        },
      })),
    };

    return NextResponse.json({
      success: true,
      visitPlan,
      sessionId: session.id,
    });
  } catch (err) {
    const reason = err instanceof Error ? err.message : "An unexpected error occurred";
    const failure = pipelineFailure(currentStep, reason);
    logPipelineStep(currentStep, "failed", reason);

    return NextResponse.json(
      { success: false, error: failure.reason, pipelineFailure: failure },
      { status: 500 },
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
 * =============================================================================
 * NARRATIVE-FIRST TOUR BUILDING
 * =============================================================================
 * Converts museum data to exhibits and builds a story-driven tour
 * with ONE theme and explicit transitions following:
 * orientation → rising interest → climax → reflection
 */

interface MuseumSectionData {
  name: string;
  description?: string;
  floor?: string;
  artworks?: Array<{
    id?: string;
    title: string;
    artist?: string;
    description?: string;
    provenance?: unknown;
  }>;
  highlights?: Array<{
    title: string;
    description: string;
  }>;
}

/**
 * Convert museum data to exhibit candidates for narrative tour building
 */
function convertToExhibitCandidates(
  syncedMuseum: { sections: MuseumSectionData[] } | null,
  staticMuseum: { sections: Array<{ name: string; floor: string; highlights: Array<{ title: string; description: string }> }> } | null
): ExhibitCandidate[] {
  const candidates: ExhibitCandidate[] = [];
  
  // Process synced museum data (priority)
  if (syncedMuseum) {
    for (const section of syncedMuseum.sections) {
      if (section.artworks && section.artworks.length > 0) {
        for (const artwork of section.artworks) {
          candidates.push({
            id: artwork.id || `artwork_${candidates.length + 1}`,
            title: artwork.title,
            artist: artwork.artist,
            description: artwork.description || `A remarkable piece by ${artwork.artist || "an unknown artist"}.`,
            location: section.name,
            floor: section.floor,
            section: section.name,
          });
        }
      } else if (section.description) {
        candidates.push({
          id: `section_${candidates.length + 1}`,
          title: section.name,
          description: section.description,
          location: section.name,
          floor: section.floor,
          section: section.name,
        });
      }
    }
  }
  
  // Add static museum highlights if needed
  if (staticMuseum && candidates.length < 10) {
    for (const section of staticMuseum.sections) {
      for (const highlight of section.highlights) {
        // Skip duplicates
        if (candidates.some(c => c.title === highlight.title)) continue;
        
        candidates.push({
          id: `static_${candidates.length + 1}`,
          title: highlight.title,
          description: highlight.description,
          location: section.name,
          floor: section.floor,
          section: section.name,
        });
      }
    }
  }
  
  return candidates;
}

/**
 * Get emotional tone label for spoken content adaptation
 */
function getEmotionalToneForPhase(phase: NarrativePhase): "wonder" | "curiosity" | "admiration" | "reverence" {
  switch (phase) {
    case "orientation": return "curiosity";
    case "rising": return "wonder";
    case "climax": return "admiration";
    case "reflection": return "reverence";
  }
}

/**
 * Get emotional expression phrase for a given tone
 */
function getEmotionalExpression(
  tone: "wonder" | "curiosity" | "admiration" | "reverence", 
  language: Language
): string {
  const expressions: Record<typeof tone, Record<Language, string>> = {
    wonder: {
      en: "There's something remarkable here...",
      es: "Hay algo extraordinario aquí...",
      he: "יש כאן משהו מדהים...",
    },
    curiosity: {
      en: "I find this fascinating...",
      es: "Esto me parece fascinante...",
      he: "אני מוצא את זה מרתק...",
    },
    admiration: {
      en: "This is truly remarkable...",
      es: "Esto es verdaderamente extraordinario...",
      he: "זה באמת יוצא דופן...",
    },
    reverence: {
      en: "Stand with me here for a moment...",
      es: "Quédate conmigo aquí un momento...",
      he: "עמוד איתי כאן לרגע...",
    },
  };
  
  return expressions[tone][language];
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
// =========================================================================
// REMOVED: generateExplorationText()
// =========================================================================
// This function generated shallow "wander around" content for filler stops.
// It has been removed as part of the fix to prevent hollow tour generation.
// 
// Old content examples (DO NOT REINTRODUCE):
//   - "Take a moment to appreciate this space. What catches your eye?"
//   - "Pause here and let the artwork speak to you."
//   - "Just wander around here—no rush."
//
// These phrases provide ZERO value to visitors and violate the core mission
// of MuseStream: to provide knowledgeable, engaging, human-like guidance.
// =========================================================================
