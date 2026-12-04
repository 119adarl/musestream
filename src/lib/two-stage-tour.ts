/**
 * =============================================================================
 * TWO-STAGE TOUR GENERATION PIPELINE
 * =============================================================================
 * 
 * Combines the Planner and Scriptwriter into a single pipeline.
 * 
 * STAGE 1: PLANNER
 * - Select stops that fit the theme
 * - Order by narrative arc
 * - Extract vivid details and human connections
 * - Does NOT write scripts
 * 
 * STAGE 2: SCRIPTWRITER
 * - Writes guideScriptSSML for each stop
 * - Uses short sentences
 * - Includes spatial language
 * - Includes 1 vivid detail + 1 human connection
 * 
 * WHY TWO STAGES:
 * - Separation of concerns
 * - Better content structure before writing
 * - Easier to debug and improve each stage
 * - Scriptwriter can focus on quality writing
 */

import { planTour, type ExhibitData, type MuseumContext, type PlannerOptions, type PlannedTour, type TourMode } from "./tour-planner";
import { writeScripts, validateTourScripts, type ScriptedTour, type ScriptedStop } from "./tour-scriptwriter";
import type { Language } from "./i18n/languages";
import type { NarrativeContinuityScore } from "./narrative-engine";

// =============================================================================
// TYPES
// =============================================================================

export interface TwoStageTourOptions {
  targetStops?: number;
  durationMinutes?: number;
  language?: Language;
  forceTheme?: string;
  validateScripts?: boolean;
  /** Tour mode — overrides targetStops and durationMinutes when set */
  tourMode?: TourMode;
}

export interface TwoStageTourResult {
  success: boolean;
  tour?: ScriptedTour;
  plannedTour?: PlannedTour;
  validation?: ReturnType<typeof validateTourScripts>;
  /** Violations from the free-access guard (empty = all clear) */
  freeAccessViolations?: string[];
  /** Narrative continuity score — undefined only if beats were not generated */
  narrativeContinuity?: NarrativeContinuityScore;
  /** True if the tour was rejected for lacking narrative continuity */
  narrativeRejected?: boolean;
  error?: string;
  stages: {
    planning: { durationMs: number; stopsPlanned: number };
    scripting: { durationMs: number; totalScriptDurationSec: number };
  };
}

// =============================================================================
// MAIN PIPELINE
// =============================================================================

/**
 * Generate a tour using the two-stage pipeline
 * 
 * @param exhibits - Raw exhibit data from database
 * @param museum - Museum context
 * @param options - Generation options
 * @returns Complete scripted tour
 */
export async function generateTwoStageTour(
  exhibits: ExhibitData[],
  museum: MuseumContext,
  options: TwoStageTourOptions = {}
): Promise<TwoStageTourResult> {
  const {
    targetStops,
    durationMinutes,
    language = "en",
    forceTheme,
    validateScripts = true,
    tourMode,
  } = options;
  
  console.log("╔═══════════════════════════════════════════════════════════╗");
  console.log("║  TWO-STAGE TOUR GENERATION                                ║");
  console.log("╚═══════════════════════════════════════════════════════════╝");
  console.log(`Museum: ${museum.name}`);
  console.log(`Exhibits available: ${exhibits.length}`);
  console.log(`Mode: ${tourMode ?? "standard"}`);
  if (targetStops) console.log(`Target stops (override): ${targetStops}`);
  if (durationMinutes) console.log(`Duration (override): ${durationMinutes} minutes`);
  console.log(`Language: ${language}`);
  
  // ==========================================================================
  // STAGE 1: PLANNING
  // ==========================================================================
  console.log("\n─── STAGE 1: PLANNING ───");
  
  const planningStart = Date.now();
  
  let plannedTour: PlannedTour;
  try {
    plannedTour = planTour(exhibits, museum, {
      targetStops,
      durationMinutes,
      language,
      forceTheme,
      tourMode,
    });
  } catch (err) {
    const error = err instanceof Error ? err.message : String(err);
    console.error(`[Stage 1] Planning failed: ${error}`);
    return {
      success: false,
      error: `Planning failed: ${error}`,
      stages: {
        planning: { durationMs: Date.now() - planningStart, stopsPlanned: 0 },
        scripting: { durationMs: 0, totalScriptDurationSec: 0 },
      },
    };
  }
  
  const planningDuration = Date.now() - planningStart;
  console.log(`✓ Planning complete: ${plannedTour.stopCount} stops in ${planningDuration}ms`);
  console.log(`  Theme: ${plannedTour.theme.name}`);
  console.log(`  Phases: ${plannedTour.stops.map(s => s.phase).join(" → ")}`);
  
  // ==========================================================================
  // STAGE 2: SCRIPTWRITING
  // ==========================================================================
  console.log("\n─── STAGE 2: SCRIPTWRITING ───");
  
  const scriptingStart = Date.now();
  
  let scriptedTour: ScriptedTour;
  try {
    scriptedTour = writeScripts(plannedTour);
  } catch (err) {
    const error = err instanceof Error ? err.message : String(err);
    console.error(`[Stage 2] Scriptwriting failed: ${error}`);
    return {
      success: false,
      plannedTour,
      error: `Scriptwriting failed: ${error}`,
      stages: {
        planning: { durationMs: planningDuration, stopsPlanned: plannedTour.stopCount },
        scripting: { durationMs: Date.now() - scriptingStart, totalScriptDurationSec: 0 },
      },
    };
  }
  
  const scriptingDuration = Date.now() - scriptingStart;
  const totalScriptDuration = scriptedTour.stops.reduce((sum, s) => sum + s.guideScriptDurationSec, 0);
  
  console.log(`✓ Scriptwriting complete in ${scriptingDuration}ms`);
  console.log(`  Total script duration: ${Math.round(totalScriptDuration / 60)} minutes`);
  
  // ==========================================================================
  // VALIDATION (optional)
  // ==========================================================================
  let validation: ReturnType<typeof validateTourScripts> | undefined;
  
  if (validateScripts) {
    console.log("\n─── VALIDATION ───");
    validation = validateTourScripts(scriptedTour);
    
    if (validation.isValid) {
      console.log("✓ All scripts passed validation");
    } else {
      console.warn("⚠ Some scripts failed validation:");
      validation.overallIssues.forEach(issue => console.warn(`  - ${issue}`));
    }
  }
  
  // ==========================================================================
  // NARRATIVE CONTINUITY CHECK
  // Reject tours that merely list facts without narrative continuity.
  // ==========================================================================
  const narrativeContinuity = scriptedTour.narrativeContinuityScore;
  let narrativeRejected = false;

  if (narrativeContinuity) {
    if (narrativeContinuity.passes) {
      console.log(
        `✓ Narrative continuity: ${narrativeContinuity.score}/100` +
        (narrativeContinuity.excellent ? " (excellent)" : ""),
      );
    } else {
      narrativeRejected = true;
      console.error(
        `✗ NARRATIVE REJECTED: score ${narrativeContinuity.score}/100 (minimum 60)`,
      );
      narrativeContinuity.issues.forEach(i => console.error(`  - ${i}`));
      if (narrativeContinuity.suggestions.length) {
        console.log("  Suggestions:");
        narrativeContinuity.suggestions.forEach(s => console.log(`    → ${s}`));
      }
    }
  }

  // ==========================================================================
  // FREE-ACCESS GUARD
  // Ensure core narrative and guidance are never paywalled.
  // ==========================================================================
  const freeAccessViolations = guardFreeAccess(scriptedTour);
  if (freeAccessViolations.length > 0) {
    console.warn("⚠ Free-access guard violations:");
    freeAccessViolations.forEach(v => console.warn(`  - ${v}`));
  } else {
    console.log("✓ Free-access guard passed — core content is accessible");
  }

  // ==========================================================================
  // RESULT
  // ==========================================================================
  console.log("\n═══════════════════════════════════════════════════════════");
  if (narrativeRejected) {
    console.log("TOUR GENERATION REJECTED — lacks narrative continuity");
    console.log("  The tour reads as a fact list, not a story.");
    console.log("  Re-plan with different exhibits or theme to improve narrative arc.");
  } else {
    console.log("TOUR GENERATION COMPLETE");
  }
  console.log(`  Stops: ${scriptedTour.stops.length}`);
  console.log(`  Theme: ${scriptedTour.theme.name}`);
  console.log(`  Duration: ~${scriptedTour.estimatedDurationMin} minutes`);
  if (narrativeContinuity) {
    console.log(`  Narrative score: ${narrativeContinuity.score}/100`);
  }
  console.log("═══════════════════════════════════════════════════════════\n");
  
  return {
    success: !narrativeRejected,
    tour: narrativeRejected ? undefined : scriptedTour,
    plannedTour,
    validation,
    freeAccessViolations,
    narrativeContinuity,
    narrativeRejected,
    error: narrativeRejected
      ? `Tour rejected: narrative continuity score ${narrativeContinuity!.score}/100 is below minimum 60. ${narrativeContinuity!.issues.join("; ")}`
      : undefined,
    stages: {
      planning: { durationMs: planningDuration, stopsPlanned: plannedTour.stopCount },
      scripting: { durationMs: scriptingDuration, totalScriptDurationSec: totalScriptDuration },
    },
  };
}

// =============================================================================
// CONVERSION TO VISIT PLAN FORMAT
// =============================================================================

import type { VisitPlan, VisitPlanStop, DataProvenance, SourceReference, NarrativeRole, StopThreadLink, TourActNumber } from "@/types/tour";
import { guardFreeAccess, buildAccessPolicy, NARRATIVE_ROLE_LABELS } from "@/types/tour";

/**
 * Convert a ScriptedTour to the legacy VisitPlan format
 * This allows the two-stage pipeline to work with existing code
 */
export function convertToVisitPlan(tour: ScriptedTour): {
  visitPlan: Omit<VisitPlan, "id" | "createdAt">;
  stops: Omit<VisitPlanStop, "id">[];
} {
  const stops: Omit<VisitPlanStop, "id">[] = tour.stops.map((stop) => {
    // The planner's provenance scale has an extra "scholarly" tier that the
    // VisitPlan schema lacks; map it to "web-sourced" (external, non-museum)
    // so the plan never claims more verification than it has.
    const provenance: DataProvenance =
      stop.provenance.type === "scholarly" ? "web-sourced" : stop.provenance.type;
    // VisitPlan sources are link references: keep only sources that have a URL.
    const sources: SourceReference[] = stop.provenance.sources.flatMap((source) =>
      source.url ? [{ url: source.url, title: source.name, accessedAt: source.accessedAt }] : [],
    );
    
    return {
      order: stop.order,
      title: stop.exhibit.title,
      sectionHint: stop.exhibit.department || stop.exhibit.galleryLocation || "Gallery",
      durationMin: stop.durationMin,

      // Narrative role
      narrativeRole: stop.narrativeRole as NarrativeRole,
      narrativeRoleExplanation: stop.narrativeRoleExplanation
        || NARRATIVE_ROLE_LABELS[stop.narrativeRole as NarrativeRole]
        || "Supporting the narrative arc.",
      
      // Story thread links
      storyThreadLinks: stop.storyThreadLinks || [],

      // Curiosity setup
      curiositySetup: stop.curiositySetup,

      // Sensory cue
      sensoryCue: stop.sensoryCue,

      // Emotional intent
      emotionalIntent: stop.emotionalIntent,

      // Guide aside (human interjection)
      guideAside: stop.guideAside,

      // Agency moment
      agencyMoment: stop.agencyMoment,

      // Rhythm profile
      rhythmProfile: stop.rhythmProfile,

      // Guide presence moment
      guidePresenceMoment: stop.guidePresenceMoment,

      // Hidden detail moment
      hiddenDetailMoment: stop.hiddenDetailMoment,

      // Contrast stop
      contrastStop: stop.contrastStop,

      // Memory anchor
      memoryAnchor: stop.memoryAnchor,

      // Intentional silence
      silenceMoment: stop.silenceMoment,

      // Existential context
      existentialContext: stop.existentialContext,

      // Temporal modulation
      temporalModulation: stop.temporalModulation,

      // Implicit personalization
      personalization: stop.personalization,

      // Negative guidance
      negativeGuidance: stop.negativeGuidance,

      // Guide vulnerability
      guideVulnerability: stop.guideVulnerability,

      // Visitor identity mirroring
      visitorMirroring: stop.visitorMirroring,

      // Historical inflection moment
      inflectionMoment: stop.inflectionMoment,

      // Object-centered micro story
      microStory: stop.microStory,

      // Intra-tour guide memory
      guideMemoryReference: stop.guideMemoryReference,

      // Three-act structure
      tourAct: (stop as any).tourAct ?? (1 as TourActNumber),

      // Attention reset — cognitive breathing room after dense stops
      attentionReset: stop.attentionReset,

      // Temporal immediacy — present-moment framing
      temporalImmediacy: stop.temporalImmediacy,

      // Imagination prompt — brief invitational prompt
      imaginationPrompt: stop.imaginationPrompt,

      // Cognitive load profile — concept density regulation
      cognitiveLoadProfile: stop.cognitiveLoadProfile ?? {
        conceptDensity: 2,
        adjustments: [],
        densityReason: "Default moderate density — no specific regulation applied.",
      },

      // Guide confidence — calibrated certainty per stop
      guideConfidence: stop.guideConfidence ?? {
        confidenceLevel: "measured" as const,
        toneMarker: "thoughtful pacing, slight pauses for emphasis",
        calibrationReason: "Default measured confidence — balanced authority and openness.",
      },

      // Spatial narrative — space as storytelling element
      spatialNarrative: stop.spatialNarrative ?? {
        cues: ["threshold" as const],
        spokenIntegration: "Every room tells its own version of the story.",
        narrativePurpose: "Default spatial awareness — space always participates.",
      },

      // Legacy spoken fields (derived from guideScriptPlainText)
      shortSpokenText: stop.guideScriptPlainText,
      walkingInstruction: stop.transitionFromPrevious || "Continue to the next gallery.",
      arrivalSpoken: `Stand with me here. This is "${stop.exhibit.title}."`,
      lookAtSpoken: stop.vividDetail,
      contextSpoken: stop.humanConnection,
      transitionSpoken: stop.transitionToNext,
      
      // Provenance
      dataProvenance: provenance,
      provenanceInfo: {
        provenance,
        sources,
        confidence: stop.provenance.confidence === "high" ? 0.9 
                   : stop.provenance.confidence === "medium" ? 0.7 : 0.5,
        note: undefined,
      },
      
      // Narrative (for rich tour content)
      narrative: {
        whyThisStopMatters: stop.narrativeRoleExplanation || NARRATIVE_ROLE_LABELS[stop.narrativeRole as NarrativeRole],
        whatToNotice: stop.vividDetail,
        humanStory: stop.humanConnection,
        emotionalHook: stop.humanConnection,
        spokenNarration: stop.guideScriptPlainText,
        emotionalTone: {
          primaryTone: stop.emotionalTone,
          expressionPhrase: stop.humanConnection,
        },
        conflict: stop.conflict,
      },
    };
  });
  
  const visitPlan = {
    museumId: tour.museum.id,
    museumName: tour.museum.name,
    estimatedDurationMin: tour.estimatedDurationMin,
    stops: [],
    conflicts: tour.stops.filter(s => s.conflict).map(s => s.conflict!),
    accessPolicy: tour.accessPolicy,
    // Tour-level narration texts — played before/after stops
    orientationText: tour.orientationPlainText || undefined,
    reflectiveConclusionText: tour.reflectiveConclusionPlainText || undefined,
    afterYouLeaveText: tour.afterYouLeavePlainText || undefined,
    guideSignatureText: tour.guideSignaturePlainText || undefined,
    postVisitContinuity: tour.postVisitContinuity,
    actStructure: (tour as any).actStructure,
    unresolvedThread: (tour as any).unresolvedThread,
  };
  
  return { visitPlan, stops };
}

// =============================================================================
// EXPORTS
// =============================================================================

export { planTour, type PlannedTour, type PlannedStop, type ExhibitData, type MuseumContext } from "./tour-planner";
export { writeScripts, validateTourScripts, type ScriptedTour, type ScriptedStop } from "./tour-scriptwriter";
