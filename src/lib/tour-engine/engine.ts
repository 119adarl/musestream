/**
 * =============================================================================
 * TOUR ENGINE - Core Implementation
 * =============================================================================
 * 
 * All tour logic lives here. Frontend NEVER decides tour content.
 * 
 * This engine handles:
 * - Stop selection (which objects to show)
 * - Narrative structure (theme, arc, connections)
 * - Pacing (speed, depth, breaks)
 * - Validation (quality checks)
 * - Regeneration (try different stops)
 */

import { prisma } from "@/lib/db";
import { nanoid } from "nanoid";
import {
  createError,
  logError,
  type AppError,
} from "@/lib/errors";
import type {
  ITourEngine,
  TourRequest,
  TourPreferences,
  GeneratedTour,
  TourStop,
  TourTheme,
  NarrativePhase,
  EmotionalTone,
  ValidationResult,
  ValidationError,
  ValidationWarning,
  RegenerationRequest,
  PacingConfig,
  PacingSignal,
  HeartbeatState,
  HeartbeatSignal,
  DepthLevel,
  TourExplanation,
  ThemeReasoning,
  StopSelectionReason,
  ExclusionReason,
  ExclusionType,
  NarrativeDecision,
  GenerationStats,
} from "./types";

// =============================================================================
// CONSTANTS
// =============================================================================

const ENGINE_VERSION = "2.0.0";
const MIN_OBJECTS_REQUIRED = 30;
const MIN_STOPS = 6;
const MAX_STOPS = 15;

// Stop counts by duration
const STOPS_BY_DURATION: Record<number, { min: number; max: number }> = {
  30: { min: 4, max: 6 },
  60: { min: 6, max: 10 },
  90: { min: 8, max: 12 },
  120: { min: 10, max: 15 },
};

// Theme configurations
const THEMES: Record<TourTheme, { title: string; question: string; keywords: string[] }> = {
  human_condition: {
    title: "What It Means to Be Human",
    question: "What do these works reveal about our shared humanity?",
    keywords: ["emotion", "life", "death", "love", "fear", "hope", "identity"],
  },
  power_and_resistance: {
    title: "Power and Resistance",
    question: "Who holds power, and who resists it?",
    keywords: ["authority", "rebellion", "freedom", "oppression", "revolution"],
  },
  beauty_and_truth: {
    title: "Beauty and Truth",
    question: "What is beauty, and can it reveal truth?",
    keywords: ["aesthetic", "nature", "ideal", "harmony", "perfection"],
  },
  time_and_memory: {
    title: "Time and Memory",
    question: "How do we hold onto what passes?",
    keywords: ["past", "memory", "decay", "preservation", "eternal"],
  },
  identity_and_belonging: {
    title: "Identity and Belonging",
    question: "Where do we come from, and where do we belong?",
    keywords: ["culture", "home", "diaspora", "tradition", "self"],
  },
  nature_and_civilization: {
    title: "Nature and Civilization",
    question: "How do humans relate to the natural world?",
    keywords: ["landscape", "urban", "wild", "tame", "environment"],
  },
  sacred_and_profane: {
    title: "Sacred and Profane",
    question: "What do we hold sacred, and why?",
    keywords: ["religion", "ritual", "spiritual", "secular", "sacred"],
  },
  custom: {
    title: "A Curated Journey",
    question: "What story will these objects tell?",
    keywords: [],
  },
};

// Emotional tones by narrative phase
const TONES_BY_PHASE: Record<NarrativePhase, EmotionalTone[]> = {
  opening: ["curiosity", "wonder"],
  rising: ["curiosity", "awe", "tension"],
  climax: ["awe", "contemplation", "tension"],
  falling: ["contemplation", "peace"],
  closing: ["peace", "wonder", "joy"],
};

// =============================================================================
// TOUR ENGINE IMPLEMENTATION
// =============================================================================

export class TourEngine implements ITourEngine {
  
  // ---------------------------------------------------------------------------
  // GENERATE (with explanation tracking)
  // ---------------------------------------------------------------------------
  
  async generate(request: TourRequest): Promise<GeneratedTour> {
    const startTime = Date.now();
    const timings: GenerationStats["timings"] = {
      themeSelection: 0,
      stopScoring: 0,
      stopSelection: 0,
      narrativeBuilding: 0,
      scriptGeneration: 0,
      validation: 0,
      total: 0,
    };
    
    // Track explanations
    const stopSelections: StopSelectionReason[] = [];
    const exclusions: ExclusionReason[] = [];
    const narrativeDecisions: NarrativeDecision[] = [];
    
    // 1. Check data sufficiency
    const sufficiency = await this.checkDataSufficiency(request.museumId);
    if (!sufficiency.sufficient) {
      const error = createError("TOUR_INSUFFICIENT_DATA", {
        location: "TourEngine.generate",
        operation: "check-data-sufficiency",
        ids: { museumId: request.museumId },
      }, {
        details: {
          objectCount: sufficiency.objectCount,
          minimumRequired: sufficiency.minimumRequired,
          message: sufficiency.message,
        },
      });
      logError(error);
      throw error;
    }
    
    // 2. Load museum and objects
    const museum = await this.loadMuseum(request.museumId);
    const objects = await this.loadObjects(request.museumId);
    
    // 3. Select theme (with reasoning)
    const themeStart = Date.now();
    const themeResult = this.selectThemeWithReasoning(objects, request.preferences);
    timings.themeSelection = Date.now() - themeStart;
    
    narrativeDecisions.push({
      decision: `Selected theme: ${themeResult.theme.title}`,
      reasoning: themeResult.reasoning.explanation,
      alternatives: themeResult.reasoning.allScores
        .filter(s => s.theme !== themeResult.theme.type)
        .slice(0, 3)
        .map(s => `${THEMES[s.theme].title} (score: ${s.score})`),
    });
    
    // 4. Score and select stops (with reasoning)
    const scoringStart = Date.now();
    const scoredObjects = this.scoreAllObjects(objects, themeResult.theme, request.preferences);
    timings.stopScoring = Date.now() - scoringStart;
    
    const selectionStart = Date.now();
    const { selected, excluded } = this.selectStopsWithReasoning(
      scoredObjects,
      themeResult.theme,
      request.preferences
    );
    timings.stopSelection = Date.now() - selectionStart;
    
    // Record exclusions
    exclusions.push(...excluded);
    
    // 5. Build narrative structure (with reasoning)
    const narrativeStart = Date.now();
    const { stops, decisions } = this.buildNarrativeWithReasoning(
      selected,
      themeResult.theme,
      request.preferences
    );
    timings.narrativeBuilding = Date.now() - narrativeStart;
    narrativeDecisions.push(...decisions);
    
    // Record stop selections with full reasoning
    stops.forEach((stop, index) => {
      const scoredObj = selected.find(s => s.object.id === stop.object.id);
      stopSelections.push({
        objectId: stop.object.id,
        objectTitle: stop.object.title,
        order: index + 1,
        reasons: scoredObj?.reasons || [],
        scores: scoredObj?.scores || {
          themeRelevance: 0,
          sectionDiversity: 0,
          narrativeFit: 0,
          dataQuality: 0,
        },
        totalScore: scoredObj?.totalScore || 0,
        assignedPhase: stop.narrative.phase,
        phaseReasoning: `Position ${index + 1}/${stops.length} maps to ${stop.narrative.phase} phase`,
      });
    });
    
    // 6. Generate scripts for each stop
    const scriptStart = Date.now();
    const stopsWithScripts = await this.generateScripts(stops, themeResult.theme, request);
    timings.scriptGeneration = Date.now() - scriptStart;
    
    // 7. Generate final reflection
    const finalReflection = this.generateFinalReflection(themeResult.theme, stopsWithScripts, request);
    
    // 8. Calculate total duration
    const totalDuration = stopsWithScripts.reduce(
      (sum, s) => sum + Math.ceil(s.scripts.durationSeconds / 60),
      0
    );
    
    // 9. Build tour object
    timings.total = Date.now() - startTime;
    
    const explanation: TourExplanation = {
      themeReasoning: themeResult.reasoning,
      stopSelections,
      exclusions,
      narrativeDecisions,
      stats: {
        totalObjectsAvailable: objects.length,
        objectsScored: scoredObjects.length,
        objectsSelected: selected.length,
        objectsExcluded: excluded.length,
        timings,
      },
    };
    
    const tour: GeneratedTour = {
      id: nanoid(),
      museum: {
        id: museum.id,
        name: museum.name,
      },
      theme: {
        type: themeResult.theme.type,
        title: themeResult.theme.title,
        centralQuestion: themeResult.theme.question,
        throughLine: this.generateThroughLine(themeResult.theme, stopsWithScripts),
      },
      stops: stopsWithScripts,
      estimatedDurationMin: totalDuration,
      finalReflection,
      metadata: {
        generatedAt: new Date().toISOString(),
        engineVersion: ENGINE_VERSION,
        generationTimeMs: timings.total,
      },
      _explanation: explanation,
    };
    
    // 10. Validate
    const validationStart = Date.now();
    const validation = await this.validate(tour);
    timings.validation = Date.now() - validationStart;
    
    if (!validation.valid) {
      const error = createError("TOUR_VALIDATION_FAILED", {
        location: "TourEngine.generate",
        operation: "validate-tour",
        ids: { museumId: request.museumId, tourId: tour.id },
      }, {
        details: {
          errors: validation.errors,
          warnings: validation.warnings,
          stopCount: tour.stops.length,
        },
      });
      logError(error);
      
      console.error("[TourEngine] Validation failed:", {
        errors: validation.errors,
        warnings: validation.warnings,
      });
      
      throw error;
    }
    
    // Log explanation summary
    console.log("[TourEngine] Generation complete:", {
      theme: themeResult.theme.title,
      stopsSelected: stopSelections.length,
      objectsExcluded: exclusions.length,
      totalTimeMs: timings.total,
    });
    
    return tour;
  }
  
  // ---------------------------------------------------------------------------
  // VALIDATE
  // ---------------------------------------------------------------------------
  
  async validate(tour: GeneratedTour): Promise<ValidationResult> {
    const errors: ValidationError[] = [];
    const warnings: ValidationWarning[] = [];
    
    // Check minimum stops
    if (tour.stops.length < MIN_STOPS) {
      errors.push({
        code: "INSUFFICIENT_STOPS",
        message: `Tour has ${tour.stops.length} stops, minimum is ${MIN_STOPS}`,
      });
    }
    
    // Check each stop
    for (const stop of tour.stops) {
      // Script length check
      const wordCount = stop.scripts.narrationPlainText.split(/\s+/).length;
      if (wordCount < 100) {
        warnings.push({
          code: "SHORT_SCRIPT",
          message: `Stop ${stop.order} script is only ${wordCount} words`,
          stopId: stop.id,
          suggestion: "Consider adding more context or detail",
        });
      }
      
      // Story-first check (first sentence shouldn't name object)
      const firstSentence = stop.scripts.narrationPlainText.split(/[.!?]/)[0] || "";
      const objectTitle = stop.object.title.toLowerCase();
      if (firstSentence.toLowerCase().includes(objectTitle.substring(0, 15))) {
        errors.push({
          code: "OBJECT_FIRST_VIOLATION",
          message: `Stop ${stop.order} starts with object name (should be story-first)`,
          stopId: stop.id,
        });
      }
      
      // Gallery number check (shouldn't be in narration substance)
      const galleryPattern = /gallery\s+\d+|room\s+\d+/i;
      const narrationWithoutWalking = stop.scripts.narrationPlainText
        .replace(stop.location.walkingInstruction || "", "");
      if (galleryPattern.test(narrationWithoutWalking)) {
        errors.push({
          code: "GALLERY_IN_NARRATION",
          message: `Stop ${stop.order} mentions gallery numbers in narration`,
          stopId: stop.id,
        });
      }
      
      // Human layer check
      if (!stop.layers.human || stop.layers.human.length < 20) {
        warnings.push({
          code: "WEAK_HUMAN_LAYER",
          message: `Stop ${stop.order} has weak human connection layer`,
          stopId: stop.id,
        });
      }
    }
    
    // Check narrative arc
    const phases = tour.stops.map(s => s.narrative.phase);
    if (!phases.includes("opening")) {
      warnings.push({
        code: "MISSING_OPENING",
        message: "Tour lacks clear opening phase",
      });
    }
    if (!phases.includes("climax")) {
      warnings.push({
        code: "MISSING_CLIMAX",
        message: "Tour lacks clear climax moment",
      });
    }
    if (!phases.includes("closing")) {
      errors.push({
        code: "MISSING_CLOSING",
        message: "Tour must have a closing phase",
      });
    }
    
    // Check final reflection
    if (!tour.finalReflection.plainText || tour.finalReflection.plainText.length < 50) {
      errors.push({
        code: "WEAK_REFLECTION",
        message: "Tour lacks meaningful final reflection",
      });
    }
    
    return {
      valid: errors.length === 0,
      errors,
      warnings,
    };
  }
  
  // ---------------------------------------------------------------------------
  // REGENERATE
  // ---------------------------------------------------------------------------
  
  async regenerate(request: RegenerationRequest): Promise<GeneratedTour> {
    // For now, just generate a new tour with the same preferences
    // In future: load original tour and modify specific stops
    
    // Load original tour from database or cache
    // const originalTour = await this.loadTour(request.originalTourId);
    
    // For now, throw as not implemented
    const error = createError("TOUR_GENERATION_FAILED", {
      location: "TourEngine.regenerate",
      operation: "regenerate-tour",
      ids: { tourId: request.originalTourId },
    }, {
      details: {
        reason: "Regeneration not yet implemented. Please generate a new tour instead.",
        recoverable: true,
      },
    });
    logError(error);
    throw error;
  }
  
  // ---------------------------------------------------------------------------
  // PACING
  // ---------------------------------------------------------------------------
  
  getPacingSignal(state: HeartbeatState, config: PacingConfig): PacingSignal | null {
    const avgDuration = state.stopDurations.length > 0
      ? state.stopDurations.reduce((a, b) => a + b, 0) / state.stopDurations.length
      : 0;
    
    const expectedDuration = 5 * 60 * 1000; // 5 minutes default
    
    // Too slow
    if (avgDuration > expectedDuration * 1.5) {
      return {
        type: "speed_up",
        reason: "Visitor is taking longer than expected",
        adjustment: { baseRate: Math.min(config.baseRate + 0.1, 1.2) },
      };
    }
    
    // Too fast
    if (avgDuration < expectedDuration * 0.5) {
      return {
        type: "slow_down",
        reason: "Visitor is moving quickly",
        adjustment: { baseRate: Math.max(config.baseRate - 0.1, 0.8) },
      };
    }
    
    // Lots of questions = go deeper
    const questionRate = state.questionsAsked / Math.max(1, state.currentStopIndex);
    if (questionRate > 0.4 && config.depthLevel !== "deep") {
      return {
        type: "go_deeper",
        reason: "Visitor is asking many questions",
        adjustment: { depthLevel: "deep", includeOptional: true },
      };
    }
    
    // Lots of skips = keep light
    const skipRate = state.skippedStops / Math.max(1, state.currentStopIndex);
    if (skipRate > 0.25 && config.depthLevel !== "surface") {
      return {
        type: "keep_light",
        reason: "Visitor is skipping stops",
        adjustment: { depthLevel: "surface", includeOptional: false },
      };
    }
    
    return null;
  }
  
  // ---------------------------------------------------------------------------
  // HEARTBEAT
  // ---------------------------------------------------------------------------
  
  getHeartbeat(state: HeartbeatState): HeartbeatSignal | null {
    const progress = state.currentStopIndex / state.totalStops;
    
    // Progress milestones
    if (progress >= 0.45 && progress < 0.55) {
      return {
        type: "progress",
        phrase: "We're about halfway through now.",
      };
    }
    
    if (progress >= 0.25 && progress < 0.35) {
      return {
        type: "progress",
        phrase: "Good start. We've got a nice rhythm going.",
      };
    }
    
    if (progress >= 0.75 && progress < 0.85) {
      return {
        type: "progress",
        phrase: "We're in the home stretch now.",
      };
    }
    
    // Encouragement for engaged visitors
    const questionRate = state.questionsAsked / Math.max(1, state.currentStopIndex);
    if (questionRate > 0.3 && state.skippedStops === 0) {
      return {
        type: "encouragement",
        phrase: "Great questions today. You're really engaging with this.",
      };
    }
    
    return null;
  }
  
  // ---------------------------------------------------------------------------
  // DATA SUFFICIENCY
  // ---------------------------------------------------------------------------
  
  async checkDataSufficiency(museumId: string): Promise<{
    sufficient: boolean;
    objectCount: number;
    minimumRequired: number;
    message?: string;
  }> {
    const count = await prisma.museumObject.count({
      where: { museumId },
    });
    
    return {
      sufficient: count >= MIN_OBJECTS_REQUIRED,
      objectCount: count,
      minimumRequired: MIN_OBJECTS_REQUIRED,
      message: count < MIN_OBJECTS_REQUIRED
        ? `Museum has ${count} objects, but ${MIN_OBJECTS_REQUIRED} are required for tour generation`
        : undefined,
    };
  }
  
  // ---------------------------------------------------------------------------
  // PRIVATE HELPERS
  // ---------------------------------------------------------------------------
  
  private async loadMuseum(museumId: string) {
    const museum = await prisma.museum.findUnique({
      where: { id: museumId },
    });
    
    if (!museum) {
      const error = createError("MUSEUM_NOT_FOUND", {
        location: "TourEngine.loadMuseum",
        operation: "load-museum",
        ids: { museumId },
      });
      logError(error);
      throw error;
    }
    
    return museum;
  }
  
  private async loadObjects(museumId: string) {
    return prisma.museumObject.findMany({
      where: { museumId },
      orderBy: { title: "asc" },
    });
  }
  
  private selectTheme(
    objects: { title: string; description?: string | null; keywords?: string | null }[],
    preferences: TourPreferences
  ): { type: TourTheme; title: string; question: string } {
    return this.selectThemeWithReasoning(objects, preferences).theme;
  }
  
  /**
   * Select theme with full reasoning tracked
   */
  private selectThemeWithReasoning(
    objects: { title: string; description?: string | null; keywords?: string | null }[],
    preferences: TourPreferences
  ): { theme: { type: TourTheme; title: string; question: string }; reasoning: ThemeReasoning } {
    // Analyze objects to find best theme match
    const allText = objects
      .map(o => `${o.title} ${o.description || ""} ${o.keywords || ""}`)
      .join(" ")
      .toLowerCase();
    
    const allScores: ThemeReasoning["allScores"] = [];
    let bestTheme: TourTheme = "human_condition";
    let bestScore = 0;
    
    for (const [themeKey, config] of Object.entries(THEMES)) {
      if (themeKey === "custom") continue;
      
      const matchedKeywords: string[] = [];
      const score = config.keywords.reduce((sum, keyword) => {
        const regex = new RegExp(keyword, "gi");
        const matches = allText.match(regex);
        if (matches && matches.length > 0) {
          matchedKeywords.push(`${keyword}(${matches.length})`);
        }
        return sum + (matches?.length || 0);
      }, 0);
      
      allScores.push({
        theme: themeKey as TourTheme,
        score,
        matchedKeywords,
      });
      
      if (score > bestScore) {
        bestScore = score;
        bestTheme = themeKey as TourTheme;
      }
    }
    
    // Sort scores descending
    allScores.sort((a, b) => b.score - a.score);
    
    const themeConfig = THEMES[bestTheme];
    const runnerUp = allScores.find(s => s.theme !== bestTheme);
    
    const explanation = bestScore > 0
      ? `Theme "${themeConfig.title}" chosen with score ${bestScore} (matched: ${allScores[0].matchedKeywords.join(", ")}). ` +
        (runnerUp ? `Runner-up was "${THEMES[runnerUp.theme].title}" with score ${runnerUp.score}.` : "")
      : `Default theme "${themeConfig.title}" chosen - no strong keyword matches found in collection.`;
    
    return {
      theme: {
        type: bestTheme,
        title: themeConfig.title,
        question: themeConfig.question,
      },
      reasoning: {
        chosenTheme: bestTheme,
        chosenScore: bestScore,
        allScores,
        explanation,
      },
    };
  }
  
  /**
   * Score all objects for potential inclusion
   */
  private scoreAllObjects(
    objects: { id: string; title: string; description?: string | null; section?: string | null; galleryNumber?: string | null }[],
    theme: { type: TourTheme; title: string },
    preferences: TourPreferences
  ): {
    object: typeof objects[0];
    scores: StopSelectionReason["scores"];
    totalScore: number;
    reasons: string[];
  }[] {
    const themeKeywords = THEMES[theme.type].keywords;
    const sectionCounts = new Map<string, number>();
    
    // First pass: count sections
    objects.forEach(obj => {
      const section = obj.section || "unknown";
      sectionCounts.set(section, (sectionCounts.get(section) || 0) + 1);
    });
    
    return objects.map(obj => {
      const reasons: string[] = [];
      const text = `${obj.title} ${obj.description || ""}`.toLowerCase();
      
      // Theme relevance
      let themeRelevance = 0;
      const matchedKeywords: string[] = [];
      for (const keyword of themeKeywords) {
        if (text.includes(keyword)) {
          themeRelevance += 0.15;
          matchedKeywords.push(keyword);
        }
      }
      themeRelevance = Math.min(themeRelevance, 1);
      if (matchedKeywords.length > 0) {
        reasons.push(`Matches theme keywords: ${matchedKeywords.join(", ")}`);
      }
      
      // Section diversity (favor less-represented sections)
      const section = obj.section || "unknown";
      const sectionCount = sectionCounts.get(section) || 1;
      const sectionDiversity = 1 - (sectionCount / objects.length);
      if (sectionDiversity > 0.7) {
        reasons.push(`From less-crowded section: ${section}`);
      }
      
      // Data quality (based on description length)
      const descLength = (obj.description || "").length;
      const dataQuality = Math.min(descLength / 500, 1);
      if (dataQuality > 0.5) {
        reasons.push(`Good data quality (${descLength} chars)`);
      } else if (dataQuality < 0.2) {
        reasons.push(`Limited data available (${descLength} chars)`);
      }
      
      // Narrative fit (placeholder - would be more sophisticated)
      const narrativeFit = 0.5 + Math.random() * 0.3;
      
      const scores = {
        themeRelevance,
        sectionDiversity,
        narrativeFit,
        dataQuality,
      };
      
      const totalScore = (
        themeRelevance * 0.35 +
        sectionDiversity * 0.25 +
        narrativeFit * 0.2 +
        dataQuality * 0.2
      );
      
      return { object: obj, scores, totalScore, reasons };
    });
  }
  
  /**
   * Select stops with reasoning about why each was chosen/excluded
   */
  private selectStopsWithReasoning(
    scoredObjects: ReturnType<typeof this.scoreAllObjects>,
    theme: { type: TourTheme; title: string },
    preferences: TourPreferences
  ): {
    selected: typeof scoredObjects;
    excluded: ExclusionReason[];
  } {
    const { min, max } = STOPS_BY_DURATION[preferences.duration] || { min: 6, max: 10 };
    const targetCount = Math.floor((min + max) / 2);
    
    const excluded: ExclusionReason[] = [];
    const sectionSelected = new Map<string, number>();
    
    // Sort by score
    const sorted = [...scoredObjects].sort((a, b) => b.totalScore - a.totalScore);
    
    const selected: typeof scoredObjects = [];
    
    for (const item of sorted) {
      if (selected.length >= targetCount) {
        excluded.push({
          objectId: item.object.id,
          objectTitle: item.object.title,
          reason: "quota_reached",
          explanation: `Already selected ${targetCount} stops; this scored ${item.totalScore.toFixed(2)}`,
          score: item.totalScore,
        });
        continue;
      }
      
      // Check section diversity
      const section = item.object.section || "unknown";
      const sectionCount = sectionSelected.get(section) || 0;
      const maxPerSection = Math.ceil(targetCount / 3);
      
      if (sectionCount >= maxPerSection) {
        excluded.push({
          objectId: item.object.id,
          objectTitle: item.object.title,
          reason: "duplicate_section",
          explanation: `Section "${section}" already has ${sectionCount} stops (max ${maxPerSection})`,
          score: item.totalScore,
        });
        continue;
      }
      
      // Check data quality minimum
      if (item.scores.dataQuality < 0.1) {
        excluded.push({
          objectId: item.object.id,
          objectTitle: item.object.title,
          reason: "insufficient_data",
          explanation: `Data quality score ${item.scores.dataQuality.toFixed(2)} below minimum 0.1`,
          score: item.totalScore,
        });
        continue;
      }
      
      // Select it
      selected.push(item);
      sectionSelected.set(section, sectionCount + 1);
      item.reasons.push(`Selected as stop ${selected.length} of ${targetCount}`);
    }
    
    return { selected, excluded };
  }
  
  /**
   * Build narrative with reasoning about decisions
   */
  private buildNarrativeWithReasoning(
    selected: ReturnType<typeof this.scoreAllObjects>,
    theme: { type: TourTheme; title: string },
    preferences: TourPreferences
  ): {
    stops: Omit<TourStop, "scripts">[];
    decisions: NarrativeDecision[];
  } {
    const decisions: NarrativeDecision[] = [];
    const totalStops = selected.length;
    
    // Decide on ordering
    decisions.push({
      decision: `Ordered ${totalStops} stops by narrative arc`,
      reasoning: `Opening → Rising (25%) → Climax (25-75%) → Falling → Closing`,
    });
    
    const stops = selected.map((item, index) => {
      const phase = this.getPhase(index, totalStops);
      const tones = TONES_BY_PHASE[phase];
      const tone = tones[Math.floor(Math.random() * tones.length)];
      
      return {
        id: nanoid(),
        order: index + 1,
        object: {
          id: item.object.id,
          title: item.object.title,
        },
        location: {
          sectionHint: item.object.section || "Main gallery",
          galleryNumber: item.object.galleryNumber || undefined,
        },
        narrative: {
          phase,
          emotionalTone: tone,
          connectionToTheme: this.generateThemeConnection(item.object, theme),
          connectionToPrevious: index > 0 
            ? this.generateTransition(selected[index - 1].object, item.object)
            : undefined,
        },
        layers: {
          surface: `This is ${item.object.title}.`,
          human: this.generateHumanLayer(item.object, theme),
        },
      };
    });
    
    // Record phase assignments
    const phaseCounts = stops.reduce((acc, s) => {
      acc[s.narrative.phase] = (acc[s.narrative.phase] || 0) + 1;
      return acc;
    }, {} as Record<NarrativePhase, number>);
    
    decisions.push({
      decision: `Phase distribution across ${totalStops} stops`,
      reasoning: Object.entries(phaseCounts)
        .map(([phase, count]) => `${phase}: ${count}`)
        .join(", "),
    });
    
    return { stops, decisions };
  }
  
  private selectStops(
    objects: { id: string; title: string; section?: string | null; galleryNumber?: string | null }[],
    theme: { type: TourTheme; title: string },
    preferences: TourPreferences
  ): typeof objects {
    const { min, max } = STOPS_BY_DURATION[preferences.duration] || { min: 6, max: 10 };
    const targetCount = Math.floor((min + max) / 2);
    
    // Shuffle and select
    const shuffled = [...objects].sort(() => Math.random() - 0.5);
    
    // Try to get diversity across sections
    const bySection = new Map<string, typeof objects>();
    for (const obj of shuffled) {
      const section = obj.section || "unknown";
      if (!bySection.has(section)) {
        bySection.set(section, []);
      }
      bySection.get(section)!.push(obj);
    }
    
    const selected: typeof objects = [];
    const sections = Array.from(bySection.keys());
    let sectionIndex = 0;
    
    while (selected.length < targetCount && sections.length > 0) {
      const section = sections[sectionIndex % sections.length];
      const sectionObjects = bySection.get(section)!;
      
      if (sectionObjects.length > 0) {
        selected.push(sectionObjects.shift()!);
      } else {
        sections.splice(sectionIndex % sections.length, 1);
      }
      
      sectionIndex++;
    }
    
    return selected;
  }
  
  private buildNarrative(
    objects: { id: string; title: string; section?: string | null; galleryNumber?: string | null }[],
    theme: { type: TourTheme; title: string },
    preferences: TourPreferences
  ): Omit<TourStop, "scripts">[] {
    const totalStops = objects.length;
    
    return objects.map((obj, index) => {
      const phase = this.getPhase(index, totalStops);
      const tones = TONES_BY_PHASE[phase];
      const tone = tones[Math.floor(Math.random() * tones.length)];
      
      return {
        id: nanoid(),
        order: index + 1,
        object: {
          id: obj.id,
          title: obj.title,
        },
        location: {
          sectionHint: obj.section || "Main gallery",
          galleryNumber: obj.galleryNumber || undefined,
        },
        narrative: {
          phase,
          emotionalTone: tone,
          connectionToTheme: this.generateThemeConnection(obj, theme),
          connectionToPrevious: index > 0 
            ? this.generateTransition(objects[index - 1], obj)
            : undefined,
        },
        layers: {
          surface: `This is ${obj.title}.`,
          human: this.generateHumanLayer(obj, theme),
        },
      };
    });
  }
  
  private getPhase(index: number, total: number): NarrativePhase {
    const progress = index / total;
    
    if (index === 0) return "opening";
    if (index === total - 1) return "closing";
    if (progress < 0.3) return "rising";
    if (progress < 0.7) return "climax";
    return "falling";
  }
  
  private generateThemeConnection(
    obj: { title: string },
    theme: { type: TourTheme; title: string }
  ): string {
    // Simple connection based on theme
    const connections: Record<TourTheme, string> = {
      human_condition: `This work speaks to what it means to be human.`,
      power_and_resistance: `This work engages with questions of power.`,
      beauty_and_truth: `This work explores what beauty can reveal.`,
      time_and_memory: `This work grapples with time and memory.`,
      identity_and_belonging: `This work asks where we belong.`,
      nature_and_civilization: `This work bridges nature and human creation.`,
      sacred_and_profane: `This work touches on what we hold sacred.`,
      custom: `This work tells part of our story today.`,
    };
    
    return connections[theme.type] || connections.custom;
  }
  
  private generateTransition(
    prev: { title: string },
    current: { title: string }
  ): string {
    const transitions = [
      `From ${prev.title}, we move to something quite different.`,
      `This next piece offers another perspective.`,
      `Now let's look at this.`,
      `Here's something that connects in a subtle way.`,
    ];
    return transitions[Math.floor(Math.random() * transitions.length)];
  }
  
  private generateHumanLayer(
    obj: { title: string },
    theme: { type: TourTheme }
  ): string {
    // Simple human layer based on theme
    const layers: Record<TourTheme, string> = {
      human_condition: `Someone made this to be remembered. That's deeply human.`,
      power_and_resistance: `Someone created this as an act of defiance or assertion.`,
      beauty_and_truth: `Someone believed beauty could change how we see the world.`,
      time_and_memory: `Someone wanted to hold onto a moment that was slipping away.`,
      identity_and_belonging: `Someone was asking: who am I, and where do I belong?`,
      nature_and_civilization: `Someone was trying to understand our place in the world.`,
      sacred_and_profane: `Someone was reaching toward something beyond themselves.`,
      custom: `Someone made this because they had something to say.`,
    };
    
    return layers[theme.type] || layers.custom;
  }
  
  private async generateScripts(
    stops: Omit<TourStop, "scripts">[],
    theme: { type: TourTheme; title: string; question: string },
    request: TourRequest
  ): Promise<TourStop[]> {
    // In production, this would call an LLM to generate rich scripts
    // For now, generate simple template-based scripts
    
    return stops.map((stop, index) => {
      const isFirst = index === 0;
      const isLast = index === stops.length - 1;
      
      let narration = "";
      
      // Story hook (never start with object name)
      if (isFirst) {
        narration += `Let's begin our journey. ${theme.question} `;
      } else if (stop.narrative.connectionToPrevious) {
        narration += `${stop.narrative.connectionToPrevious} `;
      }
      
      // Human layer first
      narration += `${stop.layers.human} `;
      
      // Then reveal object
      narration += `What you're looking at is "${stop.object.title}". `;
      
      // Theme connection
      narration += `${stop.narrative.connectionToTheme} `;
      
      // Closing for last stop
      if (isLast) {
        narration += `This is our final stop together. `;
      }
      
      // Calculate duration (rough: 150 words per minute)
      const wordCount = narration.split(/\s+/).length;
      const durationSeconds = Math.ceil(wordCount / 2.5); // ~150 wpm
      
      return {
        ...stop,
        scripts: {
          narrationSSML: this.wrapInSSML(narration),
          narrationPlainText: narration,
          preview: stop.layers.human,
          durationSeconds,
        },
      };
    });
  }
  
  private wrapInSSML(text: string): string {
    return `<speak><prosody rate="95%">${text}</prosody></speak>`;
  }
  
  private generateFinalReflection(
    theme: { type: TourTheme; title: string; question: string },
    stops: TourStop[],
    request: TourRequest
  ): { ssml: string; plainText: string } {
    const plainText = `
      We've reached the end of our journey together. 
      We started by asking: ${theme.question}
      And what we've seen today suggests that the answer isn't simple.
      People have always grappled with these questions. 
      Through art, through creation, through the act of making something that outlasts them.
      Take a moment. Breathe. 
      What you've seen today will stay with you in ways you might not expect.
      Thank you for walking with me.
    `.trim().replace(/\s+/g, " ");
    
    return {
      ssml: `<speak><prosody rate="90%">${plainText}</prosody></speak>`,
      plainText,
    };
  }
  
  private generateThroughLine(
    theme: { type: TourTheme; title: string },
    stops: TourStop[]
  ): string {
    return `From ${stops[0]?.object.title || "the beginning"} to ${stops[stops.length - 1]?.object.title || "the end"}, we explore ${theme.title.toLowerCase()}.`;
  }
}

// =============================================================================
// SINGLETON INSTANCE
// =============================================================================

let tourEngineInstance: TourEngine | null = null;

export function getTourEngine(): TourEngine {
  if (!tourEngineInstance) {
    tourEngineInstance = new TourEngine();
  }
  return tourEngineInstance;
}
