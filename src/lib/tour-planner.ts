/**
 * =============================================================================
 * TOUR PLANNER (Stage 1 of 2)
 * =============================================================================
 * 
 * Selects stops and structures the tour BEFORE writing scripts.
 * 
 * RESPONSIBILITIES:
 * - Select exhibits that fit the chosen theme
 * - Order stops following narrative arc (orientation → rising → climax → reflection)
 * - Determine each stop's role in the narrative
 * - Set up transitions between stops
 * - Identify conflicts/tensions for depth
 * 
 * DOES NOT:
 * - Write guideScriptSSML (that's the Scriptwriter's job)
 * - Generate TTS audio
 * - Handle styling/formatting
 * 
 * OUTPUT: PlannedTour with data + structure, ready for Scriptwriter
 */

import type { Language } from "./i18n/languages";
import type { TourConflict, EmotionalTone, NarrativeRole, StoryThread, StopThreadLink, CuriositySetup, CuriosityResolution, SensoryCue, SensoryChannel, EmotionalIntent, GuideAside, AsideType, AgencyMoment, AgencyChoice, AgencyChoiceKind, RhythmProfile, GuidePresenceMoment, PresenceTrigger, HiddenDetailMoment, ContrastStop, MemoryAnchor, SilenceMoment, SilencePlacement, ExistentialContext, ExistentialQuestion, TemporalModulation, TemporalScale, StopPersonalization, AdaptationDirective, AdaptationAction, NegativeGuidance, GuideVulnerability, VulnerabilityKind, VisitorMirroring, VisitorContext, PostVisitContinuity, PostVisitActionKind, TourActNumber, TourAct, TourActStructure, GuideMemoryReference, GuideMemoryTrigger, MicroStory, MicroStorySubject, InflectionMoment, InflectionDomain, UnresolvedThread, SpatialNarrative, SpatialCueKind, AttentionReset, GuideConfidence, ConfidenceLevel, TemporalImmediacy, ImmediacyAnchor, ImaginationPrompt, ImaginationKind, CognitiveLoadProfile, CognitiveAdjustment } from "@/types/tour";
import { NARRATIVE_ROLE_LABELS, validateNarrativeRoles, validateStoryThreads, validateCuriositySetups, validateSensoryCues, SENSORY_CHANNELS, validateEmotionalIntents, EMOTIONAL_INTENTS, validateGuideAsides, ASIDE_TYPES, validateAgencyMoments, AGENCY_CHOICE_KINDS, validateRhythmProfiles, RHYTHM_PROFILES, validatePresenceMoments, PRESENCE_TRIGGERS, validateHiddenDetails, validateContrastStops, validateMemoryAnchors, validateSilenceMoments, SILENCE_PLACEMENTS, validateExistentialContext, EXISTENTIAL_QUESTIONS, validateTemporalModulation, TEMPORAL_SCALES, validateStopPersonalization, validateNegativeGuidance, validateEmotionalArc, EMOTIONAL_INTENSITY, validateGuideVulnerability, VULNERABILITY_KINDS, validateVisitorMirroring, VISITOR_CONTEXTS, validatePostVisitContinuity, POST_VISIT_ACTION_KINDS, TOUR_ACT_LABELS, validateTourActs, ACT_ALLOWED_ROLES, validateGuideMemoryReferences, validateMicroStories, validateInflectionMoments, validateUnresolvedThread, validateSpatialNarratives, SPATIAL_CUE_KINDS, validateAttentionResets, validateGuideConfidence, CONFIDENCE_LEVELS, validateTemporalImmediacy, IMMEDIACY_ANCHORS, validateImaginationPrompts, IMAGINATION_KINDS, validateCognitiveLoad, COGNITIVE_ADJUSTMENTS } from "@/types/tour";
import type { DataProvenance, ConfidenceLevel, SourceReference } from "@/types/tour-stop";
import {
  THINKING_ALOUD_PHRASES,
  BACK_REFERENCE_PHRASES,
} from "./tour-memory";
import { selectAmbientLayers, buildSelectionContext } from "./ambient-audio";
import {
  generateEmotionalArc,
  generateNarrativeQuestion,
  generateNarrativeBeats,
  type EmotionalArc,
  type NarrativeQuestion,
  type NarrativeBeats,
} from "./narrative-engine";
import {
  enforceConstraints,
  getConstraintDiagnostic,
  type EnforcementResult,
  type ConstraintValidation,
} from "./tour-constraints";

// =============================================================================
// TYPES
// =============================================================================

/**
 * Narrative arc phases
 */
export type NarrativePhase = "orientation" | "rising" | "climax" | "reflection";

/**
 * Raw exhibit data from the database
 */
export interface ExhibitData {
  id: string;
  title: string;
  artist?: string;
  artistBio?: string;
  date?: string;
  period?: string;
  medium?: string;
  dimensions?: string;
  description?: string;
  shortDescription?: string;
  significance?: string;
  visualDetails?: string;
  department?: string;
  culture?: string;
  objectType?: string;
  imageUrl?: string;
  galleryLocation?: string;
  floor?: string;
  
  // Provenance
  dataSource: string;
  sourceUrl?: string;
  confidence: number;
}

/**
 * Museum context for planning
 */
export interface MuseumContext {
  id: string;
  name: string;
  city: string;
  website?: string;
  layoutNotes?: string;
  floorCount?: number;
}

/**
 * Tour theme for narrative coherence
 */
export interface TourTheme {
  id: string;
  name: string;
  centralQuestion: string;
  openingHook: string;
  closingReflection: string;
  keywords: string[];
}

/**
 * Guide intuition for a stop - reflects the guide's judgment and experience
 */
export interface GuideIntuition {
  /** Suggests the visitor linger longer at this stop */
  lingerSuggestion?: string;
  /** Acknowledges this may not be for everyone, offers graceful exit */
  optionalDepth?: string;
  /** Whether the guide may suggest skipping if visitor is tired/uninterested */
  skipAllowed: boolean;
  /** Reason for skip allowance */
  skipReason?: string;
  /** Intuition type for scripting purposes */
  intuitionType: "linger" | "optional" | "skippable" | "essential" | "hidden-gem";
}

/**
 * Guide thinking presence - makes the guide feel aware and intentional
 */
export interface GuideThinking {
  /** 
   * Thinking aloud moment: "I want to show you this next because..."
   * Only set if this stop should have one.
   */
  thinkingAloud?: {
    type: "showingNext" | "connecting" | "wondering" | "noticing" | "reflecting";
    phrase: string;
    reason?: string; // Why the guide is sharing this thought
  };
  
  /**
   * Back-reference to a past stop: "Remember that object we saw earlier..."
   * Only set if there's a relevant connection.
   */
  backReference?: {
    type: "remember" | "earlier" | "contrast" | "continuation";
    pastStopTitle: string;
    pastStopIndex: number;
    connectionReason: string; // How this connects
  };
}

/**
 * Layered meaning for a stop - adapts to visitor curiosity
 * 
 * Each stop supports 3 optional layers:
 * 1) Surface layer — what it is (short, accessible)
 * 2) Deeper layer — why it exists (historical/cultural context)
 * 3) Human layer — what it reveals about people (universal meaning)
 * 
 * RULES:
 * - Default: Layer 1 + 3 (accessible + meaningful)
 * - Layer 2 offered gently: "If you want to go a bit deeper..."
 * - Adapts based on user engagement patterns
 */
export interface MeaningLayers {
  /** Layer 1: Surface - What it is (short, accessible) */
  surface: {
    text: string;
    durationSec: number;
  };
  
  /** Layer 2: Deeper - Why it exists (historical/cultural) - OPTIONAL */
  deeper?: {
    text: string;
    durationSec: number;
    /** Gentle offer phrase: "If you want to go a bit deeper..." */
    offerPhrase: string;
  };
  
  /** Layer 3: Human - What it reveals about people (universal) */
  human: {
    text: string;
    durationSec: number;
  };
  
  /** Which layers to speak by default */
  defaultLayers: (1 | 2 | 3)[];
  
  /** Recommendation for this specific stop */
  recommendation: "surface-only" | "surface-human" | "all-layers";
}

/**
 * Environmental signals that affect how the guide behaves.
 * Makes the guide feel physically present in the museum.
 */
export interface EnvironmentSignals {
  /** Crowd density at this stop */
  crowdLevel: "empty" | "quiet" | "moderate" | "crowded" | "packed";
  
  /** Ambient noise level */
  noiseLevel: "silent" | "quiet" | "moderate" | "noisy" | "loud";
  
  /** Lighting conditions */
  lighting: "dim" | "normal" | "bright" | "natural" | "dramatic";
  
  /** Visitor fatigue estimate (based on time/stops so far) */
  fatigueLevel: "fresh" | "engaged" | "tiring" | "tired" | "exhausted";
  
  /** Time pressure (museum closing soon, etc.) */
  timePressure: "relaxed" | "normal" | "rushed" | "urgent";
  
  /** Source of these signals */
  signalSource: "sensor" | "estimate" | "default";
}

/**
 * Environment-based adjustments the guide should make
 */
export interface EnvironmentAdjustments {
  /** Spoken phrase acknowledging the environment */
  acknowledgement?: string;
  
  /** Duration adjustment multiplier (1.0 = normal) */
  durationMultiplier: number;
  
  /** Whether to shorten narration */
  shortenNarration: boolean;
  
  /** Whether to skip the deeper layer */
  skipDeeperLayer: boolean;
  
  /** Whether to suggest a break */
  suggestBreak: boolean;
  
  /** Focus recommendation */
  focusRecommendation?: "single-detail" | "overview" | "contemplative";
}

// =============================================================================
// INTERACTIVE ENGAGEMENT
// =============================================================================

/**
 * Type of interactive prompt offered to the visitor.
 *
 *  go-deeper           — "Would you like to go deeper here?"
 *  related-story       — "Would you like to hear a related story?"
 *  compare             — "Want to see how this connects to something we saw earlier?"
 *  personal-reflection — "Take a moment — what does this remind you of?"
 */
export type EngagementType =
  | "go-deeper"
  | "related-story"
  | "compare"
  | "personal-reflection";

/**
 * What happens when the visitor accepts (or declines) a prompt.
 */
export interface EngagementAction {
  /** The kind of response the UI should perform */
  type: "play-deeper-layer" | "play-related-story" | "redirect-to-stop" | "continue";

  /**
   * Optional extra script content (plain text) for the action.
   * For "play-related-story" this is the tangential narrative;
   * for "redirect-to-stop" it's a brief transition sentence.
   */
  content?: string;

  /** Target stop index (1-based) — only used by "redirect-to-stop" */
  targetStopOrder?: number;
}

/**
 * An interactive engagement prompt attached to a stop.
 *
 * RULES:
 *  - Appear every 2-3 stops (never back-to-back)
 *  - Prompt text is short, warm, and conversational
 *  - The tour remains great even if every prompt is declined
 *  - A prompt must be contextually relevant to the current stop
 */
export interface EngagementPrompt {
  /** Kind of engagement */
  type: EngagementType;

  /** Spoken prompt (plain text) */
  promptText: string;

  /** What happens when the visitor accepts */
  acceptAction: EngagementAction;

  /** What happens when the visitor declines (always graceful) */
  declineAction: EngagementAction;
}

// =============================================================================

/**
 * Walking commentary — spoken WHILE the visitor walks between stops.
 *
 * Creates physical continuity so the museum doesn't feel like a list of
 * disconnected rooms.  Each walking segment covers:
 *
 *   1. PASSING BY  — what the visitor walks past (galleries, objects, spaces)
 *   2. BRIDGE      — how what we just saw connects to what's coming next
 *   3. LOOK-FOR    — a specific thing to notice along the way
 *
 * Walking commentary is attached to the DESTINATION stop (describes the
 * walk *toward* it).  The first stop has no walking commentary (the
 * orientation handles that role).
 */
/**
 * The four possible PURPOSE LAYERS a walking segment can carry.
 * Each segment must include at least TWO of these layers.
 * Direction-only commentary (no layers) is rejected.
 */
export type WalkingLayer =
  | "spatial-orientation"     // Where the visitor is, where they're heading, what they pass
  | "narrative-bridge"        // How the previous stop connects to the next
  | "preview-next-idea"       // A teaser / setup for what's coming next
  | "contextual-comparison";  // Comparing what was just seen with what's ahead

export const WALKING_LAYERS: readonly WalkingLayer[] = [
  "spatial-orientation", "narrative-bridge", "preview-next-idea", "contextual-comparison",
] as const;

export interface WalkingCommentary {
  /** What the visitor passes through on the walk (galleries, corridors, etc.) */
  passingBy: string;
  /** How the previous stop builds toward the next highlight */
  narrativeBridge: string;
  /** A specific, interesting detail to look for while walking */
  lookFor: string;
  /** A teaser / setup of the idea waiting at the next stop */
  previewNextIdea?: string;
  /** A comparison between the previous and next exhibits (medium, era, intent, style) */
  contextualComparison?: string;
  /**
   * Which purpose layers are present in this segment.
   * Must contain at least 2 distinct layers.
   */
  layers: WalkingLayer[];
}

/**
 * Validate that every walking commentary segment is layered, not direction-only.
 * Returns errors for segments with < 2 layers.
 */
export function validateWalkingLayers(
  stops: { walkingCommentary?: WalkingCommentary }[],
): { valid: boolean; errors: string[]; layerCounts: Record<WalkingLayer, number> } {
  const errors: string[] = [];
  const layerCounts: Record<WalkingLayer, number> = {
    "spatial-orientation": 0,
    "narrative-bridge": 0,
    "preview-next-idea": 0,
    "contextual-comparison": 0,
  };

  for (let i = 0; i < stops.length; i++) {
    const wc = stops[i].walkingCommentary;
    if (!wc) continue; // First stop has no walking commentary

    for (const layer of wc.layers) {
      layerCounts[layer]++;
    }

    if (wc.layers.length < 2) {
      errors.push(
        `Stop ${i + 1} walking commentary has only ${wc.layers.length} layer(s) ` +
        `[${wc.layers.join(", ")}]. Minimum 2 required.`
      );
    }

    // Reject direction-only: if passingBy is present but narrativeBridge,
    // previewNextIdea, and contextualComparison are all missing/empty
    const hasNarrative = wc.narrativeBridge && wc.narrativeBridge.trim().length > 10;
    const hasPreview = wc.previewNextIdea && wc.previewNextIdea.trim().length > 10;
    const hasComparison = wc.contextualComparison && wc.contextualComparison.trim().length > 10;
    if (!hasNarrative && !hasPreview && !hasComparison) {
      errors.push(
        `Stop ${i + 1} walking commentary is direction-only (no narrative bridge, ` +
        `preview, or comparison). This is not allowed.`
      );
    }
  }

  return { valid: errors.length === 0, errors, layerCounts };
}

/**
 * Climax context — only present on climax-phase stops.
 *
 * Ensures the masterpiece is shown IN THE CONTEXT OF THE ARC, not as
 * an isolated highlight.  The guide must:
 *   1. Reference what came before (tension build)
 *   2. Explain WHY this piece is the peak of the narrative
 *   3. Connect back to the central question
 */
export interface ClimaxContext {
  /** One sentence referencing earlier stops to build tension */
  tensionBuild: string;
  /** Why this piece is the climax of the narrative (not just "it's famous") */
  whyThisIsThePeak: string;
  /** How this piece answers or deepens the central narrative question */
  questionPayoff: string;
  /** References to earlier stops that set this up (indices, 0-based) */
  buildsOnStops: number[];
}

/**
 * A planned stop (before scriptwriting)
 */
export interface PlannedStop {
  order: number;
  phase: NarrativePhase;
  
  // Raw exhibit data
  exhibit: ExhibitData;
  
  // Narrative planning
  narrativeRole: NarrativeRole;       // Typed narrative purpose of this stop
  narrativeRoleExplanation: string;   // Human-readable reason for the role
  transitionFromPrevious?: string;  // How we got here from the previous stop
  transitionToNext?: string;   // Hint about what's coming next
  emotionalTone: EmotionalTone;
  
  // Content planning (NOT the actual script)
  vividDetail: string;         // The ONE specific visual detail to highlight
  humanConnection: string;     // The ONE human story/emotion to connect with
  
  // Layered meaning - adapts to visitor curiosity
  meaningLayers: MeaningLayers;
  
  // Guide intuition and judgment
  guideIntuition: GuideIntuition;
  
  // Guide thinking presence - awareness and intentionality
  guideThinking?: GuideThinking;
  
  // Environment awareness - physically present guide
  environment: EnvironmentSignals;
  environmentAdjustments?: EnvironmentAdjustments;
  
  // Curator insight - insider knowledge moments (RARE and MEANINGFUL)
  curatorInsight?: CuratorInsight;
  
  // Closing loop - mid-tour summary (every 2-3 stops)
  closingLoop?: ClosingLoop;

  // Reflective check-in — interactive dialogue every 2-3 stops
  reflectiveCheckIn?: ReflectiveCheckIn;
  
  // Optional conflict/tension
  conflict?: TourConflict;
  
  // Interactive engagement — periodic prompts that invite visitor choice
  engagementPrompt?: EngagementPrompt;
  
  // Ambient audio layers — optional soundscapes and clips for immersion
  ambientAudio?: import("./ambient-audio").AmbientAudioPlan;

  // ── Narrative engine beats (required for narrative-driven tours) ────
  /** The 4 required beats: hook, conflict, connection, reflection */
  narrativeBeats?: NarrativeBeats;

  /**
   * Climax context — present ONLY on climax-phase stops.
   * Ties the masterpiece to the narrative arc so it doesn't feel
   * like an isolated highlight.
   */
  climaxContext?: ClimaxContext;

  /**
   * Walking commentary — spoken while the visitor walks toward this stop.
   * Undefined for the first stop (the orientation covers that walk).
   */
  walkingCommentary?: WalkingCommentary;

  /**
   * Story thread links — how this stop connects to recurring thematic threads.
   * Assigned by the story-thread system after all stops are planned.
   */
  storyThreadLinks: StopThreadLink[];

  /**
   * Curiosity setup — a mystery, question, or tension planted at this stop.
   * At least 40% of tour stops must have one.  The payoff may come later.
   */
  curiositySetup?: CuriositySetup;

  /**
   * REQUIRED: A sensory cue that grounds narration in physical experience.
   * Every stop must have one.  Stops without sensory language are flagged.
   */
  sensoryCue: SensoryCue;

  /**
   * REQUIRED: The emotional state the guide deliberately creates here.
   * No two consecutive stops may share the same intent.
   */
  emotionalIntent: EmotionalIntent;

  /**
   * Optional human aside — a surprising fact, reflective comment, or
   * rhetorical question (≤ 2 sentences).  20–30% of stops get one.
   */
  guideAside?: GuideAside;

  /**
   * Optional agency moment — the guide offers the visitor a choice.
   * At least 2 per tour.
   */
  agencyMoment?: AgencyMoment;

  /**
   * REQUIRED: Pacing shape of this stop.
   * quick-hit (20–40s), standard (45–90s), immersive (90–150s).
   */
  rhythmProfile: RhythmProfile;

  /**
   * Optional embodied presence moment — the guide acknowledges
   * the shared physical space (footsteps, silence, crowd, light).
   */
  guidePresenceMoment?: GuidePresenceMoment;

  /**
   * Optional hidden detail — something most visitors miss,
   * why it's overlooked, and why it matters.  At least 2 per tour.
   */
  hiddenDetailMoment?: HiddenDetailMoment;

  /**
   * Optional contrast stop — this less-famous piece is paired with a
   * famous counterpart.  At least 1 per tour.
   */
  contrastStop?: ContrastStop;

  /**
   * REQUIRED: A vivid metaphor or image simple enough to recall days later.
   */
  memoryAnchor: MemoryAnchor;

  /**
   * Optional intentional silence — a purposeful 1-2 s pause placed before
   * emotional peaks or realizations.  At least 3 per tour, never back-to-back.
   */
  silenceMoment?: SilenceMoment;

  /**
   * REQUIRED: Existential framing — at least one of why-made, why-here,
   * why-then, why-still-matters.  Prevents description without purpose.
   */
  existentialContext: ExistentialContext;

  /**
   * REQUIRED: Temporal modulation — how the guide manipulates time
   * (compress centuries, stretch a second, juxtapose eras).
   */
  temporalModulation: TemporalModulation;

  /**
   * REQUIRED: Implicit personalization — pre-computed adaptation directives
   * based on inferred visitor behavior.  Explicit questions only at
   * reflection-moment stops.
   */
  personalization: StopPersonalization;

  /**
   * Optional counterintuitive viewing guidance — tells the visitor what
   * NOT to focus on, redirects attention, and explains why.
   * 20–40% of stops, never back-to-back.
   */
  negativeGuidance?: NegativeGuidance;

  /**
   * Optional: once per tour, the guide admits uncertainty or debate.
   * Humanizes without breaking authority.
   */
  guideVulnerability?: GuideVulnerability;

  /**
   * REQUIRED: Subtle narration adaptation that mirrors the visitor's
   * situation (solo / group / rushed) without explicitly labelling it.
   */
  visitorMirroring: VisitorMirroring;

  /**
   * Optional inflection moment — marks this stop as a historical turning
   * point in art, history, or culture.  1–2 per tour, assigned post-loop.
   */
  inflectionMoment?: InflectionMoment;

  /**
   * Optional object-centered micro story — a short narrative with
   * beginning, tension, and resolution.  2–3 per tour, assigned post-loop.
   */
  microStory?: MicroStory;

  /**
   * Optional intra-tour memory callback — the guide subtly references
   * an earlier reaction, question, or choice.  ≤ 3 per tour, assigned post-loop.
   */
  guideMemoryReference?: GuideMemoryReference;

  /**
   * REQUIRED: Which act of the three-act structure this stop belongs to.
   * Assigned post-loop based on position and narrative role.
   */
  tourAct: TourActNumber;

  /**
   * REQUIRED: How the physical space participates in the story at this stop.
   * Space is always present — every stop gets a spatial narrative.
   */
  spatialNarrative: SpatialNarrative;

  /**
   * Optional attention reset — cognitive breathing room after a dense stop.
   * Uses simpler language, shorter sentences, visual-only prompts.
   * ≥ 2 per tour, assigned post-loop.
   */
  attentionReset?: AttentionReset;

  /**
   * REQUIRED: Calibrated guide confidence — how certain the guide sounds,
   * derived from data provenance and emotional intent.
   */
  guideConfidence: GuideConfidence;

  /**
   * Optional present-moment framing — connects the exhibit, the current
   * time, and the visitor's presence right now.  ≥ 1 per tour, assigned post-loop.
   */
  temporalImmediacy?: TemporalImmediacy;

  /**
   * Optional imagination prompt — brief invitation to imagine a sound,
   * past scene, or human moment.  2–3 per tour, assigned post-loop.
   */
  imaginationPrompt?: ImaginationPrompt;

  /**
   * REQUIRED: Cognitive load profile — concept density score and
   * prescribed adjustments.  Heavy stops get reduced terminology and
   * increased metaphor usage.
   */
  cognitiveLoadProfile: CognitiveLoadProfile;
  
  // Timing
  durationMin: number;
  
  // Provenance
  provenance: {
    type: DataProvenance;
    confidence: ConfidenceLevel;
    sources: SourceReference[];
  };
}

/**
 * Curator insight - insider knowledge that feels like access beyond signage.
 * 
 * RULES:
 * - Must be RARE (1-2 per tour maximum)
 * - Must be MEANINGFUL (not trivia)
 * - Must be GROUNDED in sources or LABELED as interpretation
 * 
 * TYPES:
 * - debate: "Curators still debate this..."
 * - display: "This wasn't always displayed like this..."
 * - placement: "There's a reason this is placed here."
 * - acquisition: "The story of how this got here..."
 * - restoration: "This has been restored/changed..."
 * - hidden: "Most visitors don't notice..."
 */
export interface CuratorInsight {
  /** Type of insider knowledge */
  type: "debate" | "display" | "placement" | "acquisition" | "restoration" | "hidden";
  
  /** The insight content */
  content: string;
  
  /** Opening phrase that signals insider knowledge */
  leadIn: string;
  
  /** Whether this is grounded in verifiable sources */
  isGrounded: boolean;
  
  /** Source reference if grounded */
  source?: string;
  
  /** If not grounded, label as interpretation */
  interpretationLabel?: string;
}

/**
 * Visitor response to a reflective check-in.
 *
 * The UI presents these as soft buttons or accepts voice input.
 * Each response drives a concrete adaptive action.
 */
export type CheckInResponseType =
  | "fits-well"       // Story matches expectations — keep going
  | "surprise-me"     // Visitor wants more unexpected angles
  | "more-context"    // Visitor wants deeper background
  | "less-detail"     // Visitor wants lighter / faster
  | "go-deeper"       // Visitor wants the full deep-dive
  | "no-response";    // Visitor didn't respond — treat as neutral

/**
 * Adaptive action triggered by a check-in response.
 */
export interface CheckInAdaptation {
  /** Pace multiplier override (applied via heartbeat) */
  paceMultiplier: number;
  /** Depth override */
  depthLevel: "surface" | "normal" | "deep";
  /** Spoken acknowledgment from the guide */
  guideAck: string;
}

/**
 * Reflective check-in — an interactive dialogue moment every 2–3 stops.
 *
 * Unlike the closing loop (a monologue summary) or the heartbeat
 * (an implicit signal), a check-in is a DIRECT QUESTION to the visitor:
 *
 *   "Does this story fit with what you expected?"
 *   "Do you want more context, less detail?"
 *
 * The visitor can respond by voice or button.  The guide adapts.
 *
 * RULES:
 *   - Appear every 2-3 stops (never on the first stop)
 *   - Never back-to-back with a closing loop (they fill similar space)
 *   - Always warm and non-judgmental
 *   - A non-response is totally fine — guide carries on
 */
export interface ReflectiveCheckIn {
  /** The check-in question (spoken by the guide) */
  question: string;
  /** A follow-up prompt offering concrete choices */
  followUp: string;
  /** Map of possible responses to adaptive actions */
  responses: Record<CheckInResponseType, CheckInAdaptation>;
  /** Stop index where this check-in occurs (for logging) */
  atStopIndex: number;
}

/**
 * Mid-tour closing loop - summarizes what's emerging and reframes the theme.
 * 
 * These happen every 2-3 stops to create continuity and build momentum.
 * They make the tour feel like an evolving conversation, not a checklist.
 */
export interface ClosingLoop {
  /** What we've seen so far (dynamic summary) */
  emergingSummary: string;
  
  /** Subtle reframe of the theme based on what's emerged */
  themeReframe: string;
  
  /** Tease of what's coming (without spoiling) */
  lookAhead?: string;
  
  /** Connection to visitor's observed engagement (if tracked) */
  engagementAcknowledgement?: string;
}

/**
 * Engagement signals for tracking visitor's journey
 */
export interface EngagementSignals {
  /** Stops where visitor lingered */
  lingeredStops: number[];
  
  /** Stops that were skipped */
  skippedStops: number[];
  
  /** Topics the visitor asked about */
  questionTopics: string[];
  
  /** Which layers were requested */
  deeperLayersRequested: number[];
  
  /** Observed curiosity style */
  curiosityStyle: "explorer" | "contemplative" | "efficient" | "questioner" | "unknown";
}

/**
 * Personalized final reflection based on the actual journey
 */
export interface PersonalizedReflection {
  /** Acknowledgement of their specific path */
  journeyAcknowledgement: string;
  
  /** What they seemed most drawn to */
  resonanceObservation: string;
  
  /** Their curiosity style */
  curiosityStyleNote: string;
  
  /** The universal theme, personalized */
  personalizedTheme: string;
  
  /** Final invitation */
  closingInvitation: string;
}

/**
 * Orientation step — spoken BEFORE the first object.
 *
 * The guide must orient the visitor in three ways:
 *   1. WHERE WE ARE   — physical position in the museum
 *   2. WHAT STORY     — the narrative we're about to tell
 *   3. WHAT TO WATCH  — two surprising teasers from upcoming stops
 *
 * No tour may begin with object commentary.  The orientation ensures
 * the visitor is grounded in space and story before seeing anything.
 */
export interface TourOrientation {
  /** Physical positioning: "We're standing in the East Wing…" */
  museumPosition: string;
  /** Story preview: "The story we're about to follow is…" */
  storyPreview: string;
  /** Teaser 1 — a surprising thing from one of the first stops */
  teaser1: string;
  /** Teaser 2 — a different surprising thing from another early stop */
  teaser2: string;
}

/**
 * A complete planned tour (ready for Scriptwriter)
 */
export interface PlannedTour {
  theme: TourTheme;
  museum: MuseumContext;
  language: Language;
  /** The mode that shaped this tour's depth and pacing */
  tourMode: TourMode;

  // ── Narrative engine fields ──────────────────────────────────────────
  /** The central question that threads through every stop */
  narrativeQuestion: NarrativeQuestion;
  /** The emotional arc the visitor will travel */
  emotionalArc: EmotionalArc;

  /**
   * Orientation step — REQUIRED.  Spoken before any object commentary.
   * Grounds the visitor in the museum and previews the story ahead.
   */
  orientation: TourOrientation;
  
  // Tour structure
  opening: {
    hook: string;
    themeIntro: string;
    promise: string;
    /** Emotional arc introduction (spoken after hook) */
    arcIntro: string;
  };
  
  stops: PlannedStop[];
  
  /**
   * Tour closing — NO exhibit summaries.
   *
   * Structure:
   *   1. narrativeReturn   — revisit the central question from the opening
   *   2. modernConnection  — connect museum themes to the visitor's modern life
   *   3. lingeringThought  — one sentence that stays with the visitor for days
   *   4. thankyou          — warm, conversational goodbye
   */
  closing: {
    /** Revisits the tour's central narrative question (NOT a recap of exhibits). */
    narrativeReturn: string;
    /** Connects the theme to something real in modern life. */
    modernConnection: string;
    /** A single sentence designed to linger after the visitor leaves. */
    lingeringThought: string;
    /** Warm, human thank-you. */
    thankyou: string;
  };

  /**
   * "After you leave" reflection — spoken softly as the very last thing.
   * A private, almost whispered thought the visitor carries out the door.
   */
  afterYouLeave: string;

  /**
   * Personal takeaway - the final reflection that leaves the visitor changed.
   * 
   * RULES:
   * - Connect what the user saw to a universal human theme
   * - Invite one moment of reflection (NOT a quiz)
   * - Avoid facts, instructions
   * - Focus on meaning
   * - Spoken slowly
   * 
   * EXAMPLES:
   * - "People thousands of years ago wrestled with the same fears we do."
   * - "Art survives because humans need to be remembered."
   */
  finalReflection: {
    universalTheme: string;      // Connection to humanity
    momentOfReflection: string;  // Invitation to pause and feel
    lastingImpression: string;   // What stays with them
  };
  
  // Metadata
  estimatedDurationMin: number;
  stopCount: number;

  /**
   * Recurring story threads woven through the tour.
   * Each thread reappears in ≥ 3 stops with explicit callbacks.
   */
  storyThreads: StoryThread[];

  /**
   * Constraint enforcement result (set by planTour).
   * Records whether the tour satisfies geographic progression,
   * theme progression, backtracking, distance, and impact constraints.
   */
  constraintEnforcement?: {
    passed: boolean;
    overallScore: number;
    wasReordered: boolean;
    attempts: number;
    failedConstraints: string[];
    constraintScores: Record<string, number>;
  };

  /**
   * Post-visit continuity — one small action to take after leaving.
   * Extends the narrative beyond the museum walls.
   */
  postVisitContinuity: PostVisitContinuity;

  /**
   * Three-act structure — the macro-level dramatic shape of the tour.
   * Contains act boundaries, labels, and spoken transitions between acts.
   */
  actStructure: TourActStructure;

  /**
   * Productive ambiguity — one story thread left intentionally unresolved.
   * The guide acknowledges the ambiguity and ties it to the post-visit action.
   */
  unresolvedThread: UnresolvedThread;
}

// =============================================================================
// THEME LIBRARY
// =============================================================================

export const TOUR_THEMES: Record<string, TourTheme> = {
  "human-condition": {
    id: "human-condition",
    name: "What It Means to Be Human",
    centralQuestion: "What connects us across centuries and cultures?",
    openingHook: "Every piece here was made by human hands, for human eyes. Today, we're not just looking at art — we're meeting people who lived, loved, and struggled, just like us.",
    closingReflection: "What we've seen is a mirror. Different eras, different styles, but the same human heart. These stories are part of you now.",
    keywords: ["human", "life", "death", "love", "struggle", "hope", "fear", "joy", "family", "portrait"],
  },
  "power-and-resistance": {
    id: "power-and-resistance",
    name: "Power and Resistance",
    centralQuestion: "Who holds power, and who challenges it?",
    openingHook: "Every image is a power move. Who gets to be immortalized? Who tells the story? Today, we're reading between the brushstrokes.",
    closingReflection: "Power is never permanent. Empires rise, voices rebel, and art captures it all. The question isn't just historical — it's ours too.",
    keywords: ["king", "queen", "ruler", "empire", "revolution", "protest", "authority", "freedom", "crown"],
  },
  "beauty-and-truth": {
    id: "beauty-and-truth",
    name: "Beauty and Truth",
    centralQuestion: "What is beautiful, and can it show us truth?",
    openingHook: "In a world of filters and illusions, we still hunger for authenticity. Art has always asked: what is beautiful, and is it honest?",
    closingReflection: "Beauty isn't just decoration — it's a way of seeing. Maybe the truth isn't somewhere else. Maybe it's right here, in how we choose to look.",
    keywords: ["beauty", "truth", "ideal", "nature", "light", "form", "harmony", "color"],
  },
  "innovation-and-tradition": {
    id: "innovation-and-tradition",
    name: "Breaking the Rules",
    centralQuestion: "When should we follow tradition, and when should we break it?",
    openingHook: "Every masterpiece was once a rule-breaker. Today, we're looking at the moments where artists said 'enough' and changed everything.",
    closingReflection: "The rules were made by someone. And someone had to break them for the next era to begin. What rules are you ready to question?",
    keywords: ["modern", "traditional", "revolution", "experiment", "avant-garde", "classical", "change"],
  },
};

// =============================================================================
// REFLECTIVE CLOSING GENERATORS — No exhibit summaries, only meaning
// =============================================================================

/**
 * Generate the narrativeReturn: revisit the central question.
 * This explicitly echoes the opening question and reframes it after the journey.
 */
function generateNarrativeReturn(theme: TourTheme): string {
  const TEMPLATES: Record<string, string[]> = {
    "human-condition": [
      `We started with a question: ${theme.centralQuestion} After everything we've seen, I don't think the answer has changed — but the question is deeper now.`,
      `Remember what I asked at the beginning? "${theme.centralQuestion}" I hope you feel it differently now. Not more certain — more curious.`,
    ],
    "power-and-resistance": [
      `We began by asking: ${theme.centralQuestion} The art didn't answer it — it made it more urgent.`,
      `That question we started with — "${theme.centralQuestion}" — it's not one that gets resolved. But now you've seen it from a dozen angles.`,
    ],
    "beauty-and-truth": [
      `At the start I asked: ${theme.centralQuestion} I still don't know the answer. But I think the asking itself is the point.`,
      `"${theme.centralQuestion}" — that's where we began. And honestly, after this tour, the question feels bigger, not smaller.`,
    ],
    "tradition-vs-innovation": [
      `We opened with: ${theme.centralQuestion} Every piece we saw gave a different answer. Which one felt most true to you?`,
      `Remember the question? "${theme.centralQuestion}" I think the artists would say: both. Always both.`,
    ],
  };
  const pool = TEMPLATES[theme.id] || [
    `We started this tour with a question: ${theme.centralQuestion} I hope the answer is messier now — in the best way.`,
    `"${theme.centralQuestion}" — that's what brought us here. The art didn't settle the question. It deepened it.`,
  ];
  return pool[Math.floor(Math.random() * pool.length)];
}

/**
 * Generate the modernConnection: link the museum themes to today.
 */
function generateModernConnection(theme: TourTheme): string {
  const TEMPLATES: Record<string, string[]> = {
    "human-condition": [
      "The people in these galleries faced the same loneliness, the same hope, the same fear of being forgotten that we do. The centuries between us are thinner than you think.",
      "Next time you scroll past a stranger's photo online, remember: the impulse to be seen, to matter, to leave a mark — that's exactly what you just walked through.",
    ],
    "power-and-resistance": [
      "The power dynamics we saw here aren't relics. They're in your news feed, in your workplace, in whose voices get amplified and whose get silenced.",
      "Every protest song, every viral image, every act of defiance today — they're all descendants of what these artists started. The resistance never stopped.",
    ],
    "beauty-and-truth": [
      "We curate our lives just like these galleries. What we show the world, what we hide — the question of beauty and truth isn't historical. It's in your pocket right now.",
      "In a world of filters and algorithms, asking 'what is real?' isn't philosophical — it's survival. These artists were asking it centuries before us.",
    ],
    "tradition-vs-innovation": [
      "Every industry, every relationship, every generation faces the same choice these artists did: honour what came before, or tear it up and start fresh.",
      "The tension between old and new isn't just in art. It's in how you live your life — what you keep, what you let go, and why.",
    ],
  };
  const pool = TEMPLATES[theme.id] || [
    "What we saw today isn't locked behind these walls. These themes are alive — in your conversations, your choices, your city. The museum just made them visible.",
    "The gap between 'then' and 'now' is an illusion. The same human questions echo across every century. You just spent an hour proving it.",
  ];
  return pool[Math.floor(Math.random() * pool.length)];
}

/**
 * Generate the lingeringThought: one sentence that stays with them.
 */
function generateLingeringThought(theme: TourTheme): string {
  const TEMPLATES: Record<string, string[]> = {
    "human-condition": [
      "The oldest piece we saw today was made by someone who wanted to be remembered — just like you do.",
      "Every brushstroke was a heartbeat.",
    ],
    "power-and-resistance": [
      "The powerful always commission art. The brave always disrupt it.",
      "Silence is also a choice — and these artists refused it.",
    ],
    "beauty-and-truth": [
      "Maybe beauty isn't something you find. Maybe it's something you decide to see.",
      "The most honest thing in this museum might be the one that makes you uncomfortable.",
    ],
    "tradition-vs-innovation": [
      "Every tradition started as someone's reckless experiment.",
      "The artists who followed the rules are forgotten. The ones who broke them — you just met them.",
    ],
  };
  const pool = TEMPLATES[theme.id] || [
    "These objects survived wars, floods, and forgetting — because someone believed they mattered. The question is: what will you make that survives?",
    "You've been looking at the past for an hour. But the past has been looking back at you the whole time.",
  ];
  return pool[Math.floor(Math.random() * pool.length)];
}

/**
 * Generate the afterYouLeave: a soft, private, almost whispered final thought.
 */
function generateAfterYouLeave(theme: TourTheme): string {
  // These must work regardless of whether the visitor was deeply moved
  // or simply mildly interested. Never presume emotional impact —
  // that's the visitor's to decide.
  const TEMPLATES: Record<string, string[]> = {
    "human-condition": [
      "When you step outside, see if the city looks any different. Sometimes it does.",
      "Carry one thing from today. Not a fact — just a feeling, if you have one.",
    ],
    "power-and-resistance": [
      "On your way out, notice who gets a portrait on the wall. It's worth thinking about.",
      "Keep an eye out. The same patterns are everywhere, once you start looking.",
    ],
    "beauty-and-truth": [
      "Tomorrow, find one thing worth looking at slowly. That's a good start.",
      "The light outside is worth a look too.",
    ],
    "tradition-vs-innovation": [
      "Whatever you make next — a meal, a choice — you get to decide which rules matter.",
      "There's no wrong way to leave a museum. Just take your time.",
    ],
  };
  const pool = TEMPLATES[theme.id] || [
    "Take something with you. Not a souvenir — a question, if one came up.",
    "The museum ends here. Whatever you carry out is yours.",
  ];
  return pool[Math.floor(Math.random() * pool.length)];
}

// =============================================================================
// PERSONAL TAKEAWAY TEMPLATES
// =============================================================================

/**
 * Personal takeaway templates organized by theme.
 * 
 * Each template focuses on:
 * - Universal human themes (not facts)
 * - Meaning over information
 * - Invitation to feel, not to answer
 * 
 * These are spoken SLOWLY at the end of the tour.
 */
interface PersonalTakeaway {
  universalTheme: string;
  momentOfReflection: string;
  lastingImpression: string;
}

const PERSONAL_TAKEAWAYS: Record<string, PersonalTakeaway[]> = {
  "human-condition": [
    {
      universalTheme: "People thousands of years ago wrestled with the same fears we do. The same longing. The same hope that someone, someday, would understand.",
      momentOfReflection: "Take a breath. Feel how ancient that feeling is. It didn't start with you.",
      lastingImpression: "You're part of a very long story. And it's still being written.",
    },
    {
      universalTheme: "Every face we've seen today was once alive. They laughed. They cried. They woke up in the middle of the night wondering if they mattered.",
      momentOfReflection: "Right now, someone centuries from now might wonder the same about you.",
      lastingImpression: "We're all just passing through. But we leave traces. That's what this place is.",
    },
    {
      universalTheme: "Art survives because humans need to be remembered. That need hasn't changed in ten thousand years.",
      momentOfReflection: "Think about what you'd want to leave behind. Not things. Feelings.",
      lastingImpression: "Maybe that's why we make things. To say: I was here. I felt this.",
    },
  ],
  "power-and-resistance": [
    {
      universalTheme: "Every empire thought it would last forever. Every rebel thought they were alone. Both were wrong.",
      momentOfReflection: "Feel the weight of that. Power fades. Courage echoes.",
      lastingImpression: "The question isn't who holds power. It's what you do with yours.",
    },
    {
      universalTheme: "The powerful always write history. But art? Art remembers everyone. Even the ones who were supposed to be forgotten.",
      momentOfReflection: "Think about whose stories you carry. Whose voices you amplify.",
      lastingImpression: "You're not just a witness. You're part of the resistance too.",
    },
  ],
  "beauty-and-truth": [
    {
      universalTheme: "We've spent centuries trying to capture beauty. Not because it's useful. Because we can't help it.",
      momentOfReflection: "Let that sink in. The need for beauty is as old as hunger.",
      lastingImpression: "Maybe beauty isn't optional. Maybe it's how we survive.",
    },
    {
      universalTheme: "Everything we saw today was someone's attempt to freeze a moment. To make it last. To say: this mattered.",
      momentOfReflection: "What would you freeze if you could?",
      lastingImpression: "The world is full of moments like that. Most people don't notice. Now you do.",
    },
  ],
  "innovation-and-tradition": [
    {
      universalTheme: "Every tradition was once someone's bold experiment. Every rebellion will someday be the old guard.",
      momentOfReflection: "Feel how strange that is. Progress isn't a line. It's a spiral.",
      lastingImpression: "The past isn't behind you. It's under your feet. And you're adding to it.",
    },
    {
      universalTheme: "The artists we saw today didn't ask permission. They trusted their vision. Some were wrong. Some changed everything.",
      momentOfReflection: "What would you make if you weren't afraid to fail?",
      lastingImpression: "Maybe the world is waiting for exactly that.",
    },
  ],
};

/**
 * Universal takeaways that work for any theme
 */
const UNIVERSAL_TAKEAWAYS: PersonalTakeaway[] = [
  {
    universalTheme: "Everything here was made by someone who wanted to be understood. Across time. Across language. Across everything.",
    momentOfReflection: "Right now, that connection is happening. You're understanding them.",
    lastingImpression: "That's what museums really are. Not buildings. Conversations.",
  },
  {
    universalTheme: "Thousands of years of human creativity. All of it saying the same thing: I exist. I feel. This matters.",
    momentOfReflection: "Feel how big that is. And how small. And how both are true.",
    lastingImpression: "You're part of that now. These stories live in you.",
  },
  {
    universalTheme: "We've walked through centuries today. But time doesn't move the way we think. The past is still here. In these walls. In us.",
    momentOfReflection: "Take a moment. Let the weight of it settle.",
    lastingImpression: "When you leave, you're not leaving this behind. You're carrying it with you.",
  },
];

/**
 * Get a personal takeaway for a theme
 */
function getPersonalTakeaway(themeId: string): PersonalTakeaway {
  const themeSpecific = PERSONAL_TAKEAWAYS[themeId];
  
  if (themeSpecific && themeSpecific.length > 0) {
    // 70% chance of theme-specific, 30% chance of universal
    if (Math.random() < 0.7) {
      return themeSpecific[Math.floor(Math.random() * themeSpecific.length)];
    }
  }
  
  // Fall back to universal
  return UNIVERSAL_TAKEAWAYS[Math.floor(Math.random() * UNIVERSAL_TAKEAWAYS.length)];
}

// =============================================================================
// PHASE DETERMINATION
// =============================================================================

/**
 * Determine the narrative phase for each stop based on position.
 *
 * THE LAST THIRD MUST BUILD TENSION:
 *   - Orientation: first ~15% of stops  (grounding)
 *   - Rising:      15–60%               (building complexity)
 *   - Climax:      60–85%               (peak tension — masterpieces in context)
 *   - Reflection:  85–100%              (landing the meaning)
 *
 * This ensures the climax zone is substantial and never just one stop.
 * For a 7-stop tour: 1 orientation, 3 rising, 2 climax, 1 reflection.
 */
function determinePhase(stopIndex: number, totalStops: number): NarrativePhase {
  if (totalStops <= 1) return "climax";
  const position = stopIndex / (totalStops - 1);

  if (position <= 0.15) return "orientation";
  if (position <= 0.60) return "rising";
  if (position <= 0.85) return "climax";
  return "reflection";
}

/**
 * Get emotional tone for a phase
 * Maps narrative phases to appropriate EmotionalTone values
 */
function getPhaseEmotionalTone(phase: NarrativePhase): EmotionalTone {
  switch (phase) {
    case "orientation":
      // Welcoming, accessible start - curiosity
      return "curiosity";
    case "rising":
      // Building interest and engagement - wonder
      return "wonder";
    case "climax":
      // Peak emotional moment - reverence/admiration
      return "reverence";
    case "reflection":
      // Contemplative close - melancholy or admiration
      return "admiration";
  }
}

/**
 * Assign a typed NarrativeRole and a human-readable explanation.
 *
 * The mapping from NarrativePhase → NarrativeRole is NOT 1-to-1.
 * Multiple rising-phase stops may receive different roles (foreshadowing,
 * deep-dive, contrast) depending on their content and position.
 */
function assignNarrativeRole(
  phase: NarrativePhase,
  exhibit: ExhibitData,
  _themeId: string,
  stopIndex: number,
  totalStops: number,
): { role: NarrativeRole; explanation: string } {
  const title = exhibit.title;
  const isLast = stopIndex === totalStops - 1;
  const isFirst = stopIndex === 0;
  const inFinalThird = stopIndex >= Math.floor(totalStops * (2 / 3));

  // ── FIRST STOP: always orientation ──
  if (isFirst) {
    return {
      role: "orientation",
      explanation:
        `Opens the tour by grounding visitors with "${title}". ` +
        `Sets the stage, introduces the theme, and establishes expectations.`,
    };
  }

  // ── LAST STOP: always cooldown ──
  if (isLast) {
    return {
      role: "cooldown",
      explanation:
        `"${title}" provides a reflective close, helping visitors carry ` +
        `meaning out of the museum.`,
    };
  }

  // ── CLIMAX PHASE in final third: emotional-peak ──
  if (phase === "climax" && inFinalThird) {
    return {
      role: "emotional-peak",
      explanation:
        `"${title}" is the emotional peak — the most powerful expression of the theme, ` +
        `placed in the final third where tension is highest.`,
    };
  }

  // ── RISING PHASE: distribute among foreshadowing, deep-dive, contrast ──
  if (phase === "rising" || phase === "orientation") {
    // Second stop after orientation → foreshadowing
    if (stopIndex === 1) {
      return {
        role: "foreshadowing",
        explanation:
          `"${title}" plants a seed early in the tour — hinting at the ` +
          `central question the arc will explore.`,
      };
    }

    // If the exhibit's period/culture differs markedly from the previous stop
    // we'd assign contrast, but without previous-stop data here we use
    // positional heuristics: every third rising stop is a contrast.
    if (stopIndex % 3 === 0) {
      return {
        role: "contrast",
        explanation:
          `"${title}" shifts the perspective — showing a different angle, era, ` +
          `or style that challenges what came before.`,
      };
    }

    // Default rising → deep-dive
    return {
      role: "deep-dive",
      explanation:
        `"${title}" invites the visitor to slow down and unpack detail, ` +
        `technique, and meaning.`,
    };
  }

  // ── REFLECTION PHASE (but not last — last is cooldown) ──
  if (phase === "reflection") {
    return {
      role: "synthesis",
      explanation:
        `"${title}" ties earlier threads together, connecting what the visitor ` +
        `has seen into a coherent understanding.`,
    };
  }

  // ── CLIMAX PHASE outside final third (rare for shorter tours) ──
  // Use synthesis to bridge into the peak
  return {
    role: "synthesis",
    explanation:
      `"${title}" connects the narrative threads before the tour reaches its peak.`,
  };
}

/**
 * @deprecated Use assignNarrativeRole instead.
 * Kept for backwards compatibility with test fixtures.
 */
function generateNarrativeRole(phase: NarrativePhase, exhibit: ExhibitData, themeId: string): string {
  const { explanation } = assignNarrativeRole(phase, exhibit, themeId, 1, 7);
  return explanation;
}

/**
 * Repair narrative roles in-place when the initial assignment violates rules.
 *
 * Strategy:
 *   1. Force first stop → orientation
 *   2. Force last stop → cooldown
 *   3. Place emotional-peak in the final third (pick the climax-phase stop
 *      closest to the 3/4 mark)
 *   4. Distribute remaining roles to ensure ≥ 4 distinct values
 */
function repairNarrativeRoles(stops: PlannedStop[]): void {
  if (stops.length < 2) return;
  const n = stops.length;

  // Rule 1 & 2: first = orientation, last = cooldown
  stops[0].narrativeRole = "orientation";
  stops[0].narrativeRoleExplanation =
    `[Repaired] Opens the tour — grounding with "${stops[0].exhibit.title}".`;

  stops[n - 1].narrativeRole = "cooldown";
  stops[n - 1].narrativeRoleExplanation =
    `[Repaired] Reflective close — "${stops[n - 1].exhibit.title}" carries meaning outward.`;

  // Rule 3: emotional-peak in final third
  const finalThirdStart = Math.floor(n * (2 / 3));
  const hasPeakInFinalThird = stops.some(
    (s, i) => s.narrativeRole === "emotional-peak" && i >= finalThirdStart && i < n - 1,
  );

  if (!hasPeakInFinalThird) {
    // Pick the best candidate in the final third (prefer climax-phase stops)
    let bestIdx = -1;
    for (let i = finalThirdStart; i < n - 1; i++) {
      if (stops[i].phase === "climax") {
        bestIdx = i;
        break;
      }
    }
    if (bestIdx < 0) bestIdx = Math.max(finalThirdStart, n - 2);
    stops[bestIdx].narrativeRole = "emotional-peak";
    stops[bestIdx].narrativeRoleExplanation =
      `[Repaired] Emotional peak — "${stops[bestIdx].exhibit.title}" is the most powerful moment.`;
  }

  // Rule 4: ensure ≥ 4 distinct roles
  const existing = new Set(stops.map(s => s.narrativeRole));
  const needed: NarrativeRole[] = (
    ["foreshadowing", "deep-dive", "contrast", "synthesis"] as NarrativeRole[]
  ).filter(r => !existing.has(r));

  // Assign missing roles to middle stops (skip first and last)
  let nextNeeded = 0;
  for (let i = 1; i < n - 1 && nextNeeded < needed.length; i++) {
    // Don't overwrite emotional-peak
    if (stops[i].narrativeRole === "emotional-peak") continue;
    if (existing.size >= 4 && nextNeeded >= needed.length) break;

    // Only replace if this stop's role is already represented elsewhere
    const thisRole = stops[i].narrativeRole;
    const othersWithSameRole = stops.filter(
      (s, j) => j !== i && s.narrativeRole === thisRole,
    ).length;
    if (othersWithSameRole > 0) {
      const newRole = needed[nextNeeded++];
      stops[i].narrativeRole = newRole;
      stops[i].narrativeRoleExplanation =
        `[Repaired] ${NARRATIVE_ROLE_LABELS[newRole]} — "${stops[i].exhibit.title}".`;
      existing.add(newRole);
    }
  }
}

// =============================================================================
// STORY THREAD SYSTEM — Recurring thematic threads woven through the tour
// =============================================================================

/**
 * Library of available story threads.
 * 2–4 are selected per tour based on theme + exhibit content overlap.
 */
const STORY_THREAD_LIBRARY: Record<string, Omit<StoryThread, "id"> & { id: string }> = {
  "power-and-authority": {
    id: "power-and-authority",
    label: "Power & Authority",
    description: "How rulers, institutions, and systems assert and maintain control.",
    keywords: ["king", "queen", "empire", "throne", "crown", "authority", "rule", "power", "government", "war", "conquest", "dynasty", "pharaoh", "emperor"],
  },
  "innovation-and-craft": {
    id: "innovation-and-craft",
    label: "Innovation & Craft",
    description: "Breakthroughs in technique, material, and artistic method.",
    keywords: ["technique", "innovation", "invention", "experiment", "material", "method", "craft", "new", "breakthrough", "pioneer", "revolutionary", "perspective", "light"],
  },
  "symbolism-and-meaning": {
    id: "symbolism-and-meaning",
    label: "Symbolism & Meaning",
    description: "Hidden meanings, allegory, and the language of symbols in art.",
    keywords: ["symbol", "allegory", "meaning", "represent", "metaphor", "hidden", "signify", "motif", "iconography", "emblem", "sacred", "ritual"],
  },
  "identity-and-self": {
    id: "identity-and-self",
    label: "Identity & Self",
    description: "How individuals and groups express who they are.",
    keywords: ["identity", "portrait", "self", "face", "personal", "individual", "gender", "race", "culture", "belonging", "outsider", "community"],
  },
  "beauty-and-form": {
    id: "beauty-and-form",
    label: "Beauty & Form",
    description: "The pursuit of aesthetic perfection and its evolving standards.",
    keywords: ["beauty", "form", "proportion", "harmony", "elegance", "aesthetic", "ideal", "body", "composition", "balance", "graceful"],
  },
  "conflict-and-struggle": {
    id: "conflict-and-struggle",
    label: "Conflict & Struggle",
    description: "Tension, resistance, and the human experience of adversity.",
    keywords: ["conflict", "struggle", "battle", "war", "tension", "resist", "fight", "oppression", "suffering", "hardship", "revolution", "protest"],
  },
  "nature-and-environment": {
    id: "nature-and-environment",
    label: "Nature & Environment",
    description: "The relationship between humans and the natural world.",
    keywords: ["nature", "landscape", "garden", "animal", "flower", "tree", "water", "sky", "earth", "season", "weather", "environment", "organic"],
  },
  "time-and-memory": {
    id: "time-and-memory",
    label: "Time & Memory",
    description: "How humans reckon with impermanence, legacy, and the passage of time.",
    keywords: ["time", "memory", "legacy", "death", "immortal", "ancient", "ruin", "decay", "preservation", "history", "ancestor", "eternal", "ephemeral"],
  },
  "sacred-and-spiritual": {
    id: "sacred-and-spiritual",
    label: "Sacred & Spiritual",
    description: "Faith, devotion, ritual, and humanity's quest for transcendence.",
    keywords: ["sacred", "spiritual", "religious", "faith", "prayer", "temple", "church", "god", "divine", "ritual", "worship", "devotion", "soul"],
  },
  "everyday-life": {
    id: "everyday-life",
    label: "Everyday Life",
    description: "Ordinary moments, domestic scenes, and daily human existence.",
    keywords: ["daily", "domestic", "home", "food", "family", "market", "street", "child", "work", "simple", "ordinary", "genre", "everyday"],
  },
};

/**
 * Score how well an exhibit matches a story thread.
 * Returns 0–1.
 */
function scoreThreadFit(exhibit: ExhibitData, thread: StoryThread): number {
  const searchable = [
    exhibit.title,
    exhibit.description,
    exhibit.significance,
    exhibit.visualDetails,
    exhibit.department,
    exhibit.culture,
    exhibit.period,
    exhibit.medium,
    exhibit.objectType,
  ]
    .filter(Boolean)
    .join(" ")
    .toLowerCase();

  if (!searchable) return 0;

  let hits = 0;
  for (const kw of thread.keywords) {
    if (searchable.includes(kw.toLowerCase())) hits++;
  }

  return Math.min(hits / Math.max(thread.keywords.length * 0.25, 1), 1);
}

/**
 * Select 2–4 story threads that best fit the tour's exhibits and theme.
 */
function selectStoryThreads(
  exhibits: ExhibitData[],
  theme: TourTheme,
): StoryThread[] {
  const allThreads = Object.values(STORY_THREAD_LIBRARY);

  // Score each thread by total fit across all exhibits
  const scored = allThreads.map(thread => {
    // Bonus for overlap with theme keywords
    const themeOverlap = thread.keywords.filter(kw =>
      theme.keywords.some(tk => tk.toLowerCase().includes(kw) || kw.includes(tk.toLowerCase())),
    ).length;

    const exhibitScore = exhibits.reduce(
      (sum, ex) => sum + scoreThreadFit(ex, thread),
      0,
    );

    return {
      thread,
      score: exhibitScore + themeOverlap * 0.5,
      exhibitCoverage: exhibits.filter(ex => scoreThreadFit(ex, thread) > 0).length,
    };
  });

  // Sort by score descending, then by coverage
  scored.sort((a, b) => {
    if (Math.abs(a.score - b.score) < 0.5) return b.exhibitCoverage - a.exhibitCoverage;
    return b.score - a.score;
  });

  // Take 2–4, requiring at least 3 exhibits of coverage each
  const selected: StoryThread[] = [];
  for (const { thread, exhibitCoverage } of scored) {
    if (selected.length >= 4) break;
    // Allow threads that cover ≥ 3 exhibits (or relax for the first 2)
    if (exhibitCoverage >= 3 || (selected.length < 2 && exhibitCoverage >= 2)) {
      selected.push(thread);
    }
  }

  // Ensure at least 2 threads (take top 2 regardless of coverage)
  if (selected.length < 2) {
    for (const { thread } of scored) {
      if (!selected.find(s => s.id === thread.id)) {
        selected.push(thread);
        if (selected.length >= 2) break;
      }
    }
  }

  return selected;
}

/**
 * Callback phrase templates — used to generate the spoken reference to an earlier stop.
 */
const CALLBACK_PHRASES = [
  `Remember when we stood in front of "{title}" in {gallery}? That same thread of {threadLabel} reappears here, but transformed.`,
  `As we saw earlier with "{title}", {threadLabel} runs through this collection — and here it takes a new shape.`,
  `Think back to "{title}" for a moment. The {threadLabel} we noticed there? It deepens here.`,
  `There's a connection to what we saw at "{title}". The {threadLabel} that began there continues.`,
  `Earlier, at "{title}", we encountered {threadLabel}. Now the story advances.`,
  `You might recall "{title}" — the {threadLabel} we explored there echoes in what you're seeing now.`,
];

/**
 * Generate a callback phrase for a thread reference.
 */
function generateCallbackPhrase(
  thread: StoryThread,
  earlierStop: PlannedStop,
): string {
  const template = CALLBACK_PHRASES[
    Math.floor(Math.random() * CALLBACK_PHRASES.length)
  ];
  return template
    .replace("{title}", earlierStop.exhibit.title)
    .replace("{gallery}", earlierStop.exhibit.galleryLocation || earlierStop.exhibit.department || "that gallery")
    .replace(/{threadLabel}/g, thread.label.toLowerCase());
}

/**
 * Assign story thread links to all stops.
 * Each thread gets introduced at its first appearance, then callbacks at later stops.
 */
function assignStoryThreadLinks(
  stops: PlannedStop[],
  threads: StoryThread[],
): void {
  // For each thread, find the stops where it resonates
  const threadStopScores: Map<string, { stopIndex: number; score: number }[]> = new Map();

  for (const thread of threads) {
    const scores: { stopIndex: number; score: number }[] = [];
    for (let i = 0; i < stops.length; i++) {
      const score = scoreThreadFit(stops[i].exhibit, thread);
      if (score > 0) {
        scores.push({ stopIndex: i, score });
      }
    }
    // Sort by score descending
    scores.sort((a, b) => b.score - a.score);
    threadStopScores.set(thread.id, scores);
  }

  // Initialize all stops with empty thread links
  for (const stop of stops) {
    if (!stop.storyThreadLinks) {
      stop.storyThreadLinks = [];
    }
  }

  // Assign threads to stops, ensuring each thread appears in ≥ 3 stops
  for (const thread of threads) {
    const scores = threadStopScores.get(thread.id) || [];

    // Pick at least 3 stops (more if they fit well)
    const selectedIndices: number[] = [];
    for (const { stopIndex } of scores) {
      selectedIndices.push(stopIndex);
      if (selectedIndices.length >= Math.max(3, Math.min(stops.length - 1, 5))) break;
    }

    // If we don't have 3, spread across evenly
    if (selectedIndices.length < 3) {
      const step = Math.floor(stops.length / 3);
      for (let i = 0; i < stops.length && selectedIndices.length < 3; i += step) {
        if (!selectedIndices.includes(i)) {
          selectedIndices.push(i);
        }
      }
    }

    // Sort by stop order (for intro → callback sequencing)
    selectedIndices.sort((a, b) => a - b);

    // First occurrence = introduction, rest = callbacks
    let introStopIndex: number | undefined;

    for (const idx of selectedIndices) {
      if (introStopIndex == null) {
        // Introduction
        introStopIndex = idx;
        stops[idx].storyThreadLinks.push({
          threadId: thread.id,
          type: "introduction",
          connectionNote: `Introduces the "${thread.label}" thread: ${thread.description}`,
        });
      } else {
        // Callback — must reference the intro or most recent callback stop
        const refStop = stops[introStopIndex];
        stops[idx].storyThreadLinks.push({
          threadId: thread.id,
          type: "callback",
          callbackText: generateCallbackPhrase(thread, refStop),
          callbackToStopOrder: introStopIndex + 1, // 1-indexed
          connectionNote: `Callback to "${thread.label}" first seen at stop ${introStopIndex + 1} ("${refStop.exhibit.title}").`,
        });
      }
    }
  }
}

// =============================================================================
// GUIDE ASIDES — Controlled human interjections at 20–30% of stops
// =============================================================================

/**
 * Templates keyed by AsideType.  Each list contains short, ≤ 2-sentence
 * asides that feel natural when spoken aloud.  Placeholders:
 *   {title}       — exhibit title
 *   {artist}      — artist / creator name
 *   {medium}      — medium or material
 *   {year}        — year or period
 *   {section}     — gallery / section name
 */
const ASIDE_TEMPLATES: Record<AsideType, string[]> = {
  "surprising-fact": [
    "Most visitors walk right past this — which is a shame.",
    "This is actually one of the most reproduced images in the world, yet almost nobody recognises the original.",
    "Funny thing — {artist} made this in under a week. It took the museum three years to acquire it.",
    "The frame alone is worth a small fortune. But nobody ever talks about the frame.",
    "This spent decades in a basement before anyone realised what it was.",
    "Believe it or not, {artist} almost destroyed this piece before anyone saw it.",
    "There are only three of these in the world. We're standing in front of one.",
    "When this was first shown, critics called it a scandal. Now it's on postcards.",
    "The {medium} here is surprisingly fragile — it takes a team of conservators just to keep the colour from fading.",
  ],
  "reflective-comment": [
    "I always pause a little longer here. There's something about it that holds you.",
    "Every time I come back to this, I notice something I missed before.",
    "I think this is one of those works that changes depending on the day you see it.",
    "Whenever I bring someone here for the first time, this is the one they remember.",
    "If you stood here long enough, you'd start to see things the artist probably didn't intend.",
    "There's a quietness to this piece that the rest of the gallery doesn't have.",
    "I sometimes wonder what {artist} would think if they could see the crowds today.",
  ],
  "rhetorical-question": [
    "Have you ever wondered why we frame some things and throw others away?",
    "What do you think {artist} was actually trying to say here?",
    "Is this beautiful, or is it just old? Sometimes I'm not sure there's a difference.",
    "Would this be in a museum if the artist weren't famous? It's worth thinking about.",
    "What would happen if we hung this in a living room instead of a gallery?",
    "Do we admire this because we understand it — or because we feel like we should?",
    "If this were made today, would anyone notice?",
  ],
};

/**
 * Pick an aside type that fits the emotional intent of the stop.
 */
const INTENT_ASIDE_AFFINITY: Record<EmotionalIntent, AsideType[]> = {
  awe:         ["surprising-fact", "reflective-comment"],
  curiosity:   ["rhetorical-question", "surprising-fact"],
  discomfort:  ["rhetorical-question", "reflective-comment"],
  intimacy:    ["reflective-comment", "surprising-fact"],
  humor:       ["surprising-fact", "rhetorical-question"],
  reflection:  ["reflective-comment", "rhetorical-question"],
  tension:     ["rhetorical-question", "surprising-fact"],
};

/**
 * Placement affinity per aside type — where the aside feels most natural.
 */
const TYPE_PLACEMENT: Record<AsideType, GuideAside["placement"]> = {
  "surprising-fact":      "after-hook",
  "reflective-comment":   "before-close",
  "rhetorical-question":  "before-main",
};

/**
 * Fill template placeholders with exhibit data.
 */
function fillAsideTemplate(template: string, exhibit: ExhibitData): string {
  return template
    .replace(/\{title\}/g, exhibit.title || "this piece")
    .replace(/\{artist\}/g, exhibit.artist || exhibit.creator || "the artist")
    .replace(/\{medium\}/g, exhibit.medium || "material")
    .replace(/\{year\}/g, exhibit.year?.toString() || exhibit.period || "its time")
    .replace(/\{section\}/g, exhibit.galleryName || exhibit.section || "this gallery");
}

/**
 * A simple seeded-ish shuffle — deterministic enough for reproducibility
 * within a single planning run but varied across runs.
 */
function pickRandom<T>(arr: readonly T[], seed: number): T {
  return arr[Math.abs(seed) % arr.length];
}

/**
 * Determine which stops get an aside (targeting 20–30% of total).
 * Returns an array of booleans aligned with stop indices.
 */
function selectAsideSlots(stopCount: number): boolean[] {
  const targetRate = 0.25; // Aim for 25% — comfortably inside 20–30%
  const targetCount = Math.max(1, Math.round(stopCount * targetRate));

  // Spread asides evenly with jitter
  const slots = new Array<boolean>(stopCount).fill(false);
  if (stopCount <= 2) {
    // Very short tour: give one aside to stop 1
    if (stopCount >= 1) slots[Math.min(1, stopCount - 1)] = true;
    return slots;
  }

  const spacing = stopCount / targetCount;
  for (let k = 0; k < targetCount; k++) {
    // Offset by 1 to avoid always picking the first stop
    const idx = Math.min(Math.round(spacing * k + spacing * 0.5), stopCount - 1);
    slots[idx] = true;
  }

  return slots;
}

/**
 * Generate a GuideAside for a specific stop, or undefined if the stop
 * isn't in an aside slot.
 */
function generateGuideAside(
  exhibit: ExhibitData,
  emotionalIntent: EmotionalIntent,
  stopIndex: number,
  shouldHaveAside: boolean,
): GuideAside | undefined {
  if (!shouldHaveAside) return undefined;

  // Pick aside type based on emotional intent affinity
  const preferredTypes = INTENT_ASIDE_AFFINITY[emotionalIntent] || ASIDE_TYPES;
  const asideType = pickRandom(preferredTypes, stopIndex * 7 + 3);

  // Pick a template
  const templates = ASIDE_TEMPLATES[asideType];
  const template = pickRandom(templates, stopIndex * 13 + 5);

  return {
    type: asideType,
    spokenText: fillAsideTemplate(template, exhibit),
    placement: TYPE_PLACEMENT[asideType],
  };
}

// =============================================================================
// RHYTHM PROFILE ASSIGNMENT — Pacing shape per stop
// =============================================================================

/**
 * Role → preferred rhythm mapping.
 * Immersive is only allowed on emotional-peak and deep-dive.
 */
const ROLE_RHYTHM_AFFINITY: Record<NarrativeRole, RhythmProfile[]> = {
  "orientation":    ["standard", "quick-hit"],
  "foreshadowing":  ["quick-hit", "standard"],
  "deep-dive":      ["immersive", "standard"],
  "contrast":       ["quick-hit", "standard"],
  "emotional-peak": ["immersive", "standard"],
  "synthesis":      ["standard", "quick-hit"],
  "cooldown":       ["standard", "quick-hit"],
};

/** Roles that are allowed to be immersive. */
const IMMERSIVE_ELIGIBLE_ROLES: Set<NarrativeRole> = new Set(["emotional-peak", "deep-dive"]);

/**
 * Assign a rhythm profile to a stop.
 * - Uses role affinity as the primary signal
 * - Prevents >2 consecutive identical rhythms
 * - Caps immersive stops at 2 total
 */
function assignRhythmProfile(
  narrativeRole: NarrativeRole,
  previousRhythms: RhythmProfile[],
  immersiveCount: number,
): RhythmProfile {
  const candidates = ROLE_RHYTHM_AFFINITY[narrativeRole] || ["standard"];

  // Check what the last two rhythms were (for the no-triple-repeat rule)
  const last1 = previousRhythms.length >= 1 ? previousRhythms[previousRhythms.length - 1] : null;
  const last2 = previousRhythms.length >= 2 ? previousRhythms[previousRhythms.length - 2] : null;
  const wouldTriple = (r: RhythmProfile) => r === last1 && r === last2;

  for (const c of candidates) {
    // Enforce immersive cap
    if (c === "immersive" && (immersiveCount >= 2 || !IMMERSIVE_ELIGIBLE_ROLES.has(narrativeRole))) {
      continue;
    }
    // Enforce no-triple-repeat
    if (wouldTriple(c)) continue;

    return c;
  }

  // Fallback: pick the first rhythm that doesn't triple
  for (const r of RHYTHM_PROFILES) {
    if (r === "immersive" && (immersiveCount >= 2 || !IMMERSIVE_ELIGIBLE_ROLES.has(narrativeRole))) continue;
    if (!wouldTriple(r)) return r;
  }

  return "standard";
}

/**
 * Repair rhythm profiles in-place to fix any remaining violations
 * (e.g. after stop reordering by constraint enforcement).
 */
function repairRhythmProfiles(stops: PlannedStop[]): void {
  let immersiveCount = 0;

  for (let i = 0; i < stops.length; i++) {
    const s = stops[i];

    // Rule 1: immersive only on eligible roles
    if (s.rhythmProfile === "immersive" && !IMMERSIVE_ELIGIBLE_ROLES.has(s.narrativeRole)) {
      s.rhythmProfile = "standard";
    }

    // Rule 2: cap immersive at 2
    if (s.rhythmProfile === "immersive") {
      immersiveCount++;
      if (immersiveCount > 2) {
        s.rhythmProfile = "standard";
        immersiveCount--; // undo increment
      }
    }

    // Rule 3: no triple repeat
    if (i >= 2 &&
        s.rhythmProfile === stops[i - 1].rhythmProfile &&
        s.rhythmProfile === stops[i - 2].rhythmProfile) {
      // Pick a different rhythm
      const alt = RHYTHM_PROFILES.find(r => {
        if (r === s.rhythmProfile) return false;
        if (r === "immersive" && (!IMMERSIVE_ELIGIBLE_ROLES.has(s.narrativeRole) || immersiveCount >= 2)) return false;
        return true;
      });
      if (alt) s.rhythmProfile = alt;
    }
  }
}

// =============================================================================
// MEMORY ANCHORS — Vivid metaphors visitors recall days later
// =============================================================================

/**
 * Content-driven anchor templates.  Each entry has a detector regex
 * and a pool of vivid, single-sentence metaphors using {title} and
 * {artist} placeholders.
 */
const MEMORY_ANCHOR_TEMPLATES: { detector: RegExp; anchors: string[] }[] = [
  {
    detector: /\b(portrait|face|gaze|eyes|self-portrait)\b/i,
    anchors: [
      "Think of this face as a voicemail from someone who died centuries ago — still waiting to be heard.",
      "This portrait is a mirror that only reflects one person, frozen in the moment they wanted to be remembered.",
      "Imagine this as the last photo someone ever took — except it took six months to make.",
    ],
  },
  {
    detector: /\b(landscape|sky|horizon|field|mountain|sea|river)\b/i,
    anchors: [
      "This isn't a landscape — it's a window someone built because the real one wasn't beautiful enough.",
      "Think of this scene as a breath the artist held and never let go.",
      "Imagine this as the view from a house that no longer exists.",
    ],
  },
  {
    detector: /\b(battle|war|soldier|sword|armour|shield|conflict)\b/i,
    anchors: [
      "This isn't a painting of a battle — it's the sound of metal on metal, frozen in oil.",
      "Think of this room as the moment right before the shouting starts.",
      "Imagine holding this scene in your hand like a grenade with the pin still in.",
    ],
  },
  {
    detector: /\b(sacred|religious|prayer|altar|madonna|christ|saint|angel)\b/i,
    anchors: [
      "This piece is a prayer someone made with their hands instead of their voice.",
      "Think of this as a letter to God that was never meant to be read by anyone else.",
      "Imagine this room as a whisper that's been echoing for five hundred years.",
    ],
  },
  {
    detector: /\b(abstract|modern|geometric|colour|shape|form|composition)\b/i,
    anchors: [
      "Think of this as a sentence in a language you almost understand.",
      "This is what music would look like if you could pin it to a wall.",
      "Imagine this as the inside of a feeling that doesn't have a name yet.",
    ],
  },
  {
    detector: /\b(sculpture|marble|bronze|stone|carved|figure|statue)\b/i,
    anchors: [
      "This figure is a shout that someone trapped inside a block of stone.",
      "Think of this as a person holding their breath for three hundred years.",
      "Imagine the marble remembers being a mountain — and this shape is what it became instead.",
    ],
  },
  {
    detector: /\b(textile|tapestry|weav|fabric|silk|thread|loom)\b/i,
    anchors: [
      "Think of this as a novel written in thread instead of ink.",
      "Every knot here is a decision someone made with their fingers — thousands of tiny choices.",
      "Imagine unravelling this and finding a whole life tangled inside.",
    ],
  },
  {
    detector: /\b(ceramic|pottery|vessel|vase|bowl|clay|porcelain)\b/i,
    anchors: [
      "This vessel held something once — and the shape still remembers what.",
      "Think of this as a container for silence.",
      "Imagine the hands that made this — they knew the clay better than their own face.",
    ],
  },
];

/**
 * Generic fallback anchors when no content detector matches.
 */
const MEMORY_ANCHOR_FALLBACK: string[] = [
  "Think of this room as a conversation frozen mid-sentence.",
  "Imagine carrying this piece in your pocket — what would it weigh?",
  "This is the kind of thing you'll remember at 2 AM for no reason.",
  "Think of this as a question the artist asked and never answered.",
  "Imagine showing this to someone you love. What would you say about it?",
  "This piece is a door left slightly open — you decide whether to walk through.",
];

/**
 * Generate a memory anchor for an exhibit.
 */
function generateMemoryAnchor(
  exhibit: ExhibitData,
  stopIndex: number,
): MemoryAnchor {
  const text = [
    exhibit.description,
    exhibit.significance,
    exhibit.visualDetails,
    exhibit.title,
    exhibit.medium,
    exhibit.objectType,
  ].filter(Boolean).join(" ");

  // Find matching template pool
  let pool: string[] = MEMORY_ANCHOR_FALLBACK;
  for (const tpl of MEMORY_ANCHOR_TEMPLATES) {
    if (tpl.detector.test(text)) {
      pool = tpl.anchors;
      break;
    }
  }

  const anchor = pool[(stopIndex * 11 + 7) % pool.length]
    .replace(/\{title\}/g, exhibit.title || "this piece")
    .replace(/\{artist\}/g, exhibit.artist || "the artist");

  return { anchor };
}

// =============================================================================
// INTENTIONAL SILENCE — Purposeful pauses before emotional peaks
// =============================================================================

/**
 * Narrative roles and emotional intents that benefit most from a preceding
 * or succeeding silence moment.
 */
const SILENCE_AFFINITY_ROLES: Set<string> = new Set([
  "emotional-peak",
  "deep-dive",
  "contrast",
  "synthesis",
]);

const SILENCE_AFFINITY_INTENTS: Set<string> = new Set([
  "awe",
  "discomfort",
  "reflection",
  "tension",
  "intimacy",
]);

/**
 * Short framing whispers (≤ 5 words) that can optionally accompany
 * the silence.  Grouped by emotional intent.
 */
const FRAMING_WHISPERS: Record<string, string[]> = {
  awe:         ["Just look.", "Stay here a moment.", "Let it land."],
  discomfort:  ["Sit with that.", "Don't look away.", "Feel that."],
  reflection:  ["Think about that.", "Let it settle.", "Take a breath."],
  tension:     ["Wait for it.", "Hold that thought.", "Not yet."],
  intimacy:    ["Just you and this.", "Come closer.", "Listen."],
  _default:    ["Take a moment.", "Breathe.", "Just look."],
};

/**
 * Pick the best placement for the silence based on the stop's narrative role.
 */
function pickSilencePlacement(
  narrativeRole: NarrativeRole | undefined,
  emotionalIntent: EmotionalIntent | undefined,
): SilencePlacement {
  // Before a reveal for emotional peaks and tension
  if (
    narrativeRole === "emotional-peak" ||
    emotionalIntent === "tension" ||
    emotionalIntent === "awe"
  ) {
    return "before-reveal";
  }
  // After narration for reflective / synthesis moments
  if (
    narrativeRole === "synthesis" ||
    emotionalIntent === "reflection" ||
    emotionalIntent === "discomfort"
  ) {
    return "after-narration";
  }
  // Before narration as default — a centering breath
  return "before-narration";
}

/**
 * Select which stop indices should receive a silence moment.
 *
 * Strategy:
 *   1. Score every stop by narrative role + emotional intent affinity.
 *   2. Sort by score descending.
 *   3. Greedily pick stops, skipping any that would be back-to-back.
 *   4. Keep at least 3 (or as many as possible without back-to-back).
 */
function selectSilenceSlots(
  stops: { narrativeRole?: NarrativeRole; emotionalIntent?: EmotionalIntent }[],
  minCount: number = 3,
): Set<number> {
  const scored: { idx: number; score: number }[] = stops.map((s, idx) => {
    let score = 0;
    if (s.narrativeRole && SILENCE_AFFINITY_ROLES.has(s.narrativeRole)) score += 3;
    if (s.emotionalIntent && SILENCE_AFFINITY_INTENTS.has(s.emotionalIntent)) score += 2;
    // Slight preference for second half of tour (where peaks usually live)
    if (idx >= stops.length / 2) score += 1;
    return { idx, score };
  });

  // Sort descending by score, break ties by index (earlier first)
  scored.sort((a, b) => b.score - a.score || a.idx - b.idx);

  const selected = new Set<number>();
  for (const { idx } of scored) {
    if (selected.has(idx - 1) || selected.has(idx + 1)) continue; // no back-to-back
    selected.add(idx);
    if (selected.size >= Math.max(minCount, 3)) break;
  }

  // If we still don't have enough, do a second pass with lower bar
  if (selected.size < minCount) {
    for (const { idx } of scored) {
      if (selected.has(idx)) continue;
      if (selected.has(idx - 1) || selected.has(idx + 1)) continue;
      selected.add(idx);
      if (selected.size >= minCount) break;
    }
  }

  return selected;
}

/**
 * Generate a silence moment for a stop.
 */
function generateSilenceMoment(
  narrativeRole: NarrativeRole | undefined,
  emotionalIntent: EmotionalIntent | undefined,
  stopIndex: number,
): SilenceMoment {
  const placement = pickSilencePlacement(narrativeRole, emotionalIntent);

  // Duration: 1.5s for before-reveal / after-narration, 1s for before-narration
  const durationSec = placement === "before-narration" ? 1 : 1.5;

  // Pick a framing whisper ~50% of the time
  const useWhisper = (stopIndex * 13 + 5) % 2 === 0;
  let framingWhisper: string | undefined;
  if (useWhisper) {
    const intentKey = emotionalIntent && FRAMING_WHISPERS[emotionalIntent]
      ? emotionalIntent
      : "_default";
    const pool = FRAMING_WHISPERS[intentKey];
    framingWhisper = pool[(stopIndex * 7 + 3) % pool.length];
  }

  return { durationSec, placement, framingWhisper };
}

// =============================================================================
// EXISTENTIAL CONTEXT — Why this exists, why here, why then, why it matters
// =============================================================================

/**
 * Content detectors that map exhibit text to specific existential questions.
 * Each detector has a regex and a pool of template strings with {title},
 * {artist}, {period}, {medium} placeholders.
 */
const WHY_MADE_DETECTORS: { detector: RegExp; templates: string[] }[] = [
  {
    detector: /\b(commission|patron|order|request|court)\b/i,
    templates: [
      "This wasn't made on a whim — someone powerful asked for it, and the reason tells you everything about what mattered then.",
      "Behind {title} is a commission, a deal between money and talent that shaped what you see on this wall.",
    ],
  },
  {
    detector: /\b(protest|revolution|resist|dissent|freedom|oppression)\b/i,
    templates: [
      "{artist} made this because staying silent wasn't an option. This is art as a raised fist.",
      "This exists because someone needed to say what couldn't be spoken aloud.",
    ],
  },
  {
    detector: /\b(devot|faith|sacred|worship|prayer|ritual)\b/i,
    templates: [
      "This was made to bring people closer to something they couldn't see — faith made physical.",
      "Before this was art, it was a prayer. {artist} built it as a bridge to the divine.",
    ],
  },
  {
    detector: /\b(experiment|innovat|technique|breakthrough|discover)\b/i,
    templates: [
      "{artist} made this to prove something was possible — it's an experiment that happened to become a masterpiece.",
      "This exists because {artist} wanted to break the rules of {medium} and see what happened.",
    ],
  },
];

const WHY_HERE_DETECTORS: { detector: RegExp; templates: string[] }[] = [
  {
    detector: /\b(donat|gift|bequest|collection|acquir)\b/i,
    templates: [
      "It's here because someone believed this object deserved a permanent audience — and they gave it one.",
      "This piece travelled from private hands to public walls. The journey here is its own story.",
    ],
  },
  {
    detector: /\b(loot|seiz|stolen|restitut|repatriat|colonial)\b/i,
    templates: [
      "Why it's here is complicated — and that complication is part of what makes looking at it uncomfortable.",
      "The path this took to reach this room is tangled with power, conquest, and questions we're still arguing about.",
    ],
  },
];

const WHY_THEN_DETECTORS: { detector: RegExp; templates: string[] }[] = [
  {
    detector: /\b(war|plague|famine|crisis|collaps|upheaval)\b/i,
    templates: [
      "This was made during a crisis — and you can feel the urgency if you look closely.",
      "The world around {artist} was falling apart. This is what they chose to make in the middle of it.",
    ],
  },
  {
    detector: /\b(renaissance|enlightenment|golden age|boom|flourish)\b/i,
    templates: [
      "This came from a moment when everything seemed possible — you can see the confidence in every detail.",
      "The {period} wasn't just a label — it was a mood. This object carries that mood.",
    ],
  },
  {
    detector: /\b(industrial|modern|machine|urban|factory)\b/i,
    templates: [
      "Machines were changing everything when this was made — and {artist} was watching.",
      "This belongs to a moment when the old world was disappearing and nobody knew what came next.",
    ],
  },
];

const WHY_STILL_MATTERS_TEMPLATES: string[] = [
  "We keep coming back to this because the question it asks hasn't been answered yet.",
  "Strip away the date and the frame — what you're looking at is still happening, right now, somewhere.",
  "This matters today because the feeling it captures didn't end when {artist} put down the brush.",
  "Centuries later, people still stop in front of this. That pause — that's the proof it still matters.",
  "What makes this relevant isn't the technique. It's the fact that it still makes you feel something you can't quite name.",
];

/**
 * Fallbacks when no content detector matches a specific question.
 */
const WHY_MADE_FALLBACK: string[] = [
  "Someone decided this needed to exist — that decision alone is worth thinking about.",
  "This was made because {artist} had something to say that words alone couldn't carry.",
];

const WHY_HERE_FALLBACK: string[] = [
  "It ended up in this room through a chain of choices — collectors, curators, accidents of history.",
  "Why this room, this wall, this light? Because someone decided you should see it exactly like this.",
];

const WHY_THEN_FALLBACK: string[] = [
  "The moment this was made shaped everything about it — the materials, the mood, the meaning.",
  "You can't separate this from its time. The {period} is baked into every surface.",
];

/**
 * Determine which existential questions are most relevant for an exhibit
 * and generate answers.
 *
 * Strategy:
 *   1. Build a text corpus from exhibit fields.
 *   2. Run detectors for each question; pick best-match template.
 *   3. Every stop gets at least one answer.
 *   4. To guarantee tour-wide coverage of all 4 questions, the caller
 *      does a post-loop repair pass.
 */
function generateExistentialContext(
  exhibit: ExhibitData,
  stopIndex: number,
  totalStops: number,
): ExistentialContext {
  const corpus = [
    exhibit.description,
    exhibit.significance,
    exhibit.visualDetails,
    exhibit.artistBio,
    exhibit.culture,
    exhibit.period,
    exhibit.medium,
  ].filter(Boolean).join(" ");

  const fill = (tpl: string) =>
    tpl
      .replace(/\{title\}/g, exhibit.title || "this piece")
      .replace(/\{artist\}/g, exhibit.artist || "the artist")
      .replace(/\{period\}/g, exhibit.period || exhibit.date || "its era")
      .replace(/\{medium\}/g, exhibit.medium || "this medium");

  const pick = (pool: string[], idx: number) =>
    pool[(idx * 13 + 7) % pool.length];

  // Try each question
  let whyMade: string | undefined;
  for (const d of WHY_MADE_DETECTORS) {
    if (d.detector.test(corpus)) {
      whyMade = fill(pick(d.templates, stopIndex));
      break;
    }
  }

  let whyHere: string | undefined;
  for (const d of WHY_HERE_DETECTORS) {
    if (d.detector.test(corpus)) {
      whyHere = fill(pick(d.templates, stopIndex));
      break;
    }
  }

  let whyThen: string | undefined;
  for (const d of WHY_THEN_DETECTORS) {
    if (d.detector.test(corpus)) {
      whyThen = fill(pick(d.templates, stopIndex));
      break;
    }
  }

  // why-still-matters always has a viable answer
  const whyStillMatters = fill(pick(WHY_STILL_MATTERS_TEMPLATES, stopIndex));

  // Guarantee at least one answer per stop
  const hasAny = [whyMade, whyHere, whyThen, whyStillMatters].some(
    v => v && v.trim().length >= 20,
  );

  if (!hasAny) {
    // Force whyStillMatters (always meaningful)
    return { whyStillMatters };
  }

  return {
    ...(whyMade ? { whyMade } : {}),
    ...(whyHere ? { whyHere } : {}),
    ...(whyThen ? { whyThen } : {}),
    ...(whyStillMatters ? { whyStillMatters } : {}),
  };
}

/**
 * Post-loop repair: ensure all four existential questions are covered
 * across the tour.  If a question is missing, inject a fallback answer
 * into the most suitable stop.
 */
function repairExistentialCoverage(
  stops: { existentialContext: ExistentialContext; exhibit: ExhibitData }[],
): void {
  const coverage = new Set<ExistentialQuestion>();
  for (const s of stops) {
    const ctx = s.existentialContext;
    if (ctx.whyMade && ctx.whyMade.length >= 20) coverage.add("why-made");
    if (ctx.whyHere && ctx.whyHere.length >= 20) coverage.add("why-here");
    if (ctx.whyThen && ctx.whyThen.length >= 20) coverage.add("why-then");
    if (ctx.whyStillMatters && ctx.whyStillMatters.length >= 20) coverage.add("why-still-matters");
  }

  const fill = (tpl: string, exhibit: ExhibitData) =>
    tpl
      .replace(/\{title\}/g, exhibit.title || "this piece")
      .replace(/\{artist\}/g, exhibit.artist || "the artist")
      .replace(/\{period\}/g, exhibit.period || exhibit.date || "its era")
      .replace(/\{medium\}/g, exhibit.medium || "this medium");

  const missing: { q: ExistentialQuestion; field: keyof ExistentialContext; fallback: string[] }[] = [
    { q: "why-made", field: "whyMade", fallback: WHY_MADE_FALLBACK },
    { q: "why-here", field: "whyHere", fallback: WHY_HERE_FALLBACK },
    { q: "why-then", field: "whyThen", fallback: WHY_THEN_FALLBACK },
    { q: "why-still-matters", field: "whyStillMatters", fallback: WHY_STILL_MATTERS_TEMPLATES },
  ];

  for (const { q, field, fallback } of missing) {
    if (coverage.has(q)) continue;

    // Assign to the stop with the fewest existing answers (spread coverage)
    let bestIdx = 0;
    let bestCount = Infinity;
    for (let i = 0; i < stops.length; i++) {
      const ctx = stops[i].existentialContext;
      const count = [ctx.whyMade, ctx.whyHere, ctx.whyThen, ctx.whyStillMatters]
        .filter(v => v && v.length >= 20).length;
      if (count < bestCount) {
        bestCount = count;
        bestIdx = i;
      }
    }

    const tpl = fallback[bestIdx % fallback.length];
    (stops[bestIdx].existentialContext as any)[field] = fill(tpl, stops[bestIdx].exhibit);
  }
}

// =============================================================================
// TEMPORAL MODULATION — Compressing centuries or stretching a single second
// =============================================================================

/**
 * Content signals that suggest a "compress" lens — vast spans collapsed
 * into a single moment.
 */
const COMPRESS_DETECTORS: RegExp[] = [
  /\b(centur|millennium|dynasty|era|epoch|generation|ancient|medieval|civiliz)\b/i,
  /\b(tradition|lineage|heritage|legacy|endur|surviv|persist)\b/i,
  /\b(\d{3,4})\s*[-–]\s*(\d{3,4})/,  // date ranges spanning centuries
];

/**
 * Content signals that suggest a "stretch" lens — a single gesture or
 * second magnified into a full story.
 */
const STRETCH_DETECTORS: RegExp[] = [
  /\b(gesture|brushstroke|glance|touch|fold|crack|drip|stitch|chisel)\b/i,
  /\b(moment|instant|second|breath|pause|frozen|still|capture)\b/i,
  /\b(detail|close-up|miniature|tiny|subtle|barely|almost)\b/i,
];

/**
 * Spoken cue templates per scale, with {title}, {artist}, {period},
 * {timeSpan} placeholders.
 */
const TEMPORAL_CUE_TEMPLATES: Record<TemporalScale, string[]> = {
  compress: [
    "Five hundred years collapse into this one look.",
    "Everything that happened between {timeSpan} — all of it funnels into what you're seeing right now.",
    "Centuries of {period} thinking, compressed into a single surface.",
    "Imagine folding {timeSpan} into an envelope small enough to hold in your hand — that's this.",
    "Whole dynasties rose and fell while this idea took shape. And here it is, in one room.",
    "This carries the weight of {timeSpan}. You're looking at compressed time.",
  ],
  stretch: [
    "Slow down here. This one brushstroke — just this one — took a decision that changed everything.",
    "Forget the whole painting for a moment. Just look at the hand. That gesture is a story by itself.",
    "There's a single second frozen here — and it has more to say than some entire galleries.",
    "This detail is so small most people never see it. But once you do, you can't unsee it.",
    "The artist paused right here. You can feel the hesitation. That pause is the whole point.",
    "One breath. That's all this captures — but it's the most honest breath in the room.",
  ],
  juxtapose: [
    "Stand here and you're in two centuries at once. The {period} made this, but right now it's talking to you.",
    "This was made in a world that looks nothing like ours — and yet the feeling hasn't moved an inch.",
    "Then and now, side by side. The gap is smaller than you'd think.",
    "Put {timeSpan} next to today — the difference isn't as big as the label makes it sound.",
    "The artist couldn't have imagined you standing here. And yet they made this for exactly this moment.",
    "Two timelines collide in front of this piece. Neither one wins.",
  ],
};

/**
 * Time-span descriptions derived from exhibit dates/periods.
 */
function deriveTimeSpan(exhibit: ExhibitData): string {
  if (exhibit.date) {
    // Try to detect a range like "1503-1519"
    const rangeMatch = exhibit.date.match(/(\d{3,4})\s*[-–]\s*(\d{3,4})/);
    if (rangeMatch) return `${rangeMatch[1]}–${rangeMatch[2]}`;
    // Single date — span to present
    const yearMatch = exhibit.date.match(/(\d{3,4})/);
    if (yearMatch) {
      const year = parseInt(yearMatch[1], 10);
      if (year < 1900) return `${year} to today`;
    }
    return exhibit.date;
  }
  if (exhibit.period) return `the ${exhibit.period}`;
  return "centuries";
}

/**
 * Choose the best temporal scale for an exhibit.
 */
function chooseTemporalScale(
  exhibit: ExhibitData,
  stopIndex: number,
  totalStops: number,
  prevScale: TemporalScale | undefined,
  consecutiveCount: number,
): TemporalScale {
  const corpus = [
    exhibit.description,
    exhibit.significance,
    exhibit.visualDetails,
    exhibit.artistBio,
    exhibit.period,
    exhibit.date,
    exhibit.medium,
  ].filter(Boolean).join(" ");

  // Score each scale by content affinity
  const scores: Record<TemporalScale, number> = { compress: 0, stretch: 0, juxtapose: 0 };

  for (const re of COMPRESS_DETECTORS) {
    if (re.test(corpus)) scores.compress += 2;
  }
  for (const re of STRETCH_DETECTORS) {
    if (re.test(corpus)) scores.stretch += 2;
  }

  // Juxtapose works well for the second half of tours and when dates exist
  if (exhibit.date && stopIndex >= totalStops / 2) scores.juxtapose += 2;
  if (exhibit.period) scores.juxtapose += 1;

  // Break ties with variety: avoid more than 3 consecutive same scale
  if (prevScale && consecutiveCount >= 2) {
    scores[prevScale] -= 3; // strongly discourage a 4th repeat
  }
  // Mild variety bonus
  if (prevScale) {
    for (const s of TEMPORAL_SCALES) {
      if (s !== prevScale) scores[s] += 1;
    }
  }

  // Pick highest scoring
  let best: TemporalScale = "compress";
  let bestScore = -Infinity;
  for (const s of TEMPORAL_SCALES) {
    if (scores[s] > bestScore) {
      bestScore = scores[s];
      best = s;
    }
  }

  return best;
}

/**
 * Generate a temporal modulation for a stop.
 */
function generateTemporalModulation(
  exhibit: ExhibitData,
  stopIndex: number,
  totalStops: number,
  prevScale: TemporalScale | undefined,
  consecutiveCount: number,
): TemporalModulation {
  const scale = chooseTemporalScale(exhibit, stopIndex, totalStops, prevScale, consecutiveCount);
  const timeSpan = deriveTimeSpan(exhibit);

  const pool = TEMPORAL_CUE_TEMPLATES[scale];
  const raw = pool[(stopIndex * 11 + 3) % pool.length];
  const spokenCue = raw
    .replace(/\{title\}/g, exhibit.title || "this piece")
    .replace(/\{artist\}/g, exhibit.artist || "the artist")
    .replace(/\{period\}/g, exhibit.period || "its era")
    .replace(/\{timeSpan\}/g, timeSpan);

  return { scale, spokenCue, timeSpan };
}

// =============================================================================
// IMPLICIT PERSONALIZATION — Silent preference inference from visitor behavior
// =============================================================================

/**
 * Narrative roles where explicit preference questions are permitted.
 */
const EXPLICIT_QUESTION_ROLES: Set<NarrativeRole> = new Set([
  "synthesis",
  "cooldown",
  "contrast",
]);

/**
 * Reflection questions — short, conversational prompts used only when
 * confidence in the visitor profile is low and the stop role allows it.
 */
const REFLECTION_QUESTIONS: string[] = [
  "Want more of that, or shall we keep moving?",
  "Too much detail, or just right?",
  "Should I go deeper here, or save time for later?",
  "Shall I slow down, or are you ready to move on?",
  "More context, or more objects?",
];

/**
 * Build adaptation directives for a stop based on its narrative role,
 * rhythm profile, and emotional intent.
 */
function buildAdaptationDirectives(
  narrativeRole: NarrativeRole | undefined,
  rhythmProfile: RhythmProfile | undefined,
  emotionalIntent: EmotionalIntent | undefined,
): AdaptationDirective[] {
  const directives: AdaptationDirective[] = [];

  // ── Depth appetite adaptations ──────────────────────────────────────
  // Low depth → abbreviate, quicken pace
  directives.push({
    dimension: "depthAppetite",
    trigger: "low",
    action: {
      durationFactor: 0.65,
      narrationVariant: "abbreviated",
      ssmlRate: "+12%",
      description: "Visitor prefers brevity — shorten narration, quicken pace.",
    },
  });

  // High depth → extend, slow down (but only on suitable stops)
  if (
    narrativeRole === "deep-dive" ||
    narrativeRole === "emotional-peak" ||
    rhythmProfile === "immersive"
  ) {
    directives.push({
      dimension: "depthAppetite",
      trigger: "high",
      action: {
        durationFactor: 1.35,
        narrationVariant: "extended",
        ssmlRate: "-8%",
        description: "Visitor is engaged deeply — extend narration, slow pace.",
      },
    });
  }

  // ── Pacing preference adaptations ───────────────────────────────────
  // Slow pacer → longer pauses, gentler SSML rate
  directives.push({
    dimension: "pacingPreference",
    trigger: "high",
    action: {
      ssmlRate: "-15%",
      durationFactor: 1.2,
      description: "Visitor is lingering — slow delivery, let moments breathe.",
    },
  });

  // Fast pacer → crisper delivery
  directives.push({
    dimension: "pacingPreference",
    trigger: "low",
    action: {
      ssmlRate: "+10%",
      durationFactor: 0.8,
      description: "Visitor moves quickly — energetic, concise delivery.",
    },
  });

  // ── Tone gravity adaptations ────────────────────────────────────────
  // Light tone seeker at a serious stop → inject warmth
  if (
    emotionalIntent === "discomfort" ||
    emotionalIntent === "tension" ||
    emotionalIntent === "awe"
  ) {
    directives.push({
      dimension: "toneGravity",
      trigger: "low",
      action: {
        toneShift: "lighter",
        description: "Visitor prefers lighter tone — soften intensity, add warmth.",
      },
    });
  }

  // Scholarly seeker at a light stop → add depth
  if (
    emotionalIntent === "humor" ||
    emotionalIntent === "curiosity"
  ) {
    directives.push({
      dimension: "toneGravity",
      trigger: "high",
      action: {
        toneShift: "deeper",
        description: "Visitor prefers depth — add scholarly nuance.",
      },
    });
  }

  return directives;
}

/**
 * Generate stop personalization for a single stop.
 */
function generateStopPersonalization(
  narrativeRole: NarrativeRole | undefined,
  rhythmProfile: RhythmProfile | undefined,
  emotionalIntent: EmotionalIntent | undefined,
  stopIndex: number,
  totalStops: number,
): StopPersonalization {
  const adaptations = buildAdaptationDirectives(
    narrativeRole,
    rhythmProfile,
    emotionalIntent,
  );

  // Explicit questions only at reflection-appropriate roles
  const allowExplicitQuestion =
    !!narrativeRole && EXPLICIT_QUESTION_ROLES.has(narrativeRole);

  let reflectionQuestion: string | undefined;
  if (allowExplicitQuestion) {
    reflectionQuestion = REFLECTION_QUESTIONS[
      (stopIndex * 7 + 3) % REFLECTION_QUESTIONS.length
    ];
  }

  return { adaptations, allowExplicitQuestion, reflectionQuestion };
}

// =============================================================================
// NEGATIVE GUIDANCE — Counterintuitive viewing directions
// =============================================================================

/**
 * Content-aware negative guidance templates.
 * Each entry has a detector regex and a pool of { avoidFocus, redirectTo,
 * reason, spokenTemplate } objects.  spokenTemplate uses {avoid} and
 * {redirect} placeholders.
 */
interface NegativeGuidanceTemplate {
  avoidFocus: string;
  redirectTo: string;
  reason: string;
  spokenTemplate: string;
}

const NEGATIVE_GUIDANCE_TEMPLATES: {
  detector: RegExp;
  templates: NegativeGuidanceTemplate[];
}[] = [
  {
    detector: /\b(portrait|face|gaze|eyes|self-portrait)\b/i,
    templates: [
      {
        avoidFocus: "the face and expression",
        redirectTo: "the hands and what they're holding",
        reason: "Hands reveal status, trade, and personality — things the face was trained to hide.",
        spokenTemplate: "Don't worry about the face yet — look at the hands first. They tell you what the smile won't.",
      },
      {
        avoidFocus: "the subject's eyes",
        redirectTo: "the background behind the figure",
        reason: "The background is the artist's commentary — it shows the world the subject wanted you to see.",
        spokenTemplate: "Skip the eyes for a moment. Look at what's behind them — that background is the real message.",
      },
    ],
  },
  {
    detector: /\b(landscape|sky|horizon|field|mountain|river|sea)\b/i,
    templates: [
      {
        avoidFocus: "the dramatic sky or horizon",
        redirectTo: "the foreground details at the bottom edge",
        reason: "The foreground is where the artist hid their opinion about the world — tiny figures, broken fences, abandoned tools.",
        spokenTemplate: "Ignore the sky for now — everyone looks up. Look down instead, at the very bottom edge. That's where the story hides.",
      },
      {
        avoidFocus: "the central subject of the landscape",
        redirectTo: "what's happening at the edges",
        reason: "Edges are where painters put the things they didn't want censored or questioned.",
        spokenTemplate: "Don't look at the centre — look at the margins. The edges of this painting are where the artist was most honest.",
      },
    ],
  },
  {
    detector: /\b(battle|war|soldier|sword|armour|conflict)\b/i,
    templates: [
      {
        avoidFocus: "the heroes and main figures",
        redirectTo: "the fallen, wounded, or fleeing in the margins",
        reason: "The margins show the cost the commissioner didn't want you to dwell on.",
        spokenTemplate: "Don't look at the heroes — look at the ones on the ground. That's the part nobody was paying to see.",
      },
    ],
  },
  {
    detector: /\b(sacred|religious|madonna|christ|saint|altar)\b/i,
    templates: [
      {
        avoidFocus: "the holy figures at the centre",
        redirectTo: "the ordinary people at the edges or below",
        reason: "The real humanity is in the crowd — the artist painted belief through the faces of real neighbours.",
        spokenTemplate: "Skip the saints for a second — look at the ordinary faces around them. Those are the artist's neighbours. That's where real belief lives.",
      },
    ],
  },
  {
    detector: /\b(abstract|modern|colour|shape|form|composition)\b/i,
    templates: [
      {
        avoidFocus: "the bold colours or dominant shapes",
        redirectTo: "the texture and surface marks",
        reason: "The texture shows the artist's body — speed, pressure, hesitation. The colour is just the costume.",
        spokenTemplate: "Don't get caught by the colour — step closer and look at the surface. Every scrape and drag mark is a decision the artist made with their body.",
      },
    ],
  },
  {
    detector: /\b(sculpture|marble|bronze|stone|carved|statue)\b/i,
    templates: [
      {
        avoidFocus: "the face or front of the sculpture",
        redirectTo: "the back or base — the parts not meant for display",
        reason: "Unfinished or hidden surfaces reveal the maker's process and priorities.",
        spokenTemplate: "Don't stand where everyone else stands — walk around and look at the back. The parts nobody was supposed to see tell you more than the front ever will.",
      },
    ],
  },
  {
    detector: /\b(textile|tapestry|weav|fabric|silk)\b/i,
    templates: [
      {
        avoidFocus: "the grand scene or figures woven in",
        redirectTo: "the borders and repeating patterns at the edges",
        reason: "Borders encode symbols, status markers, and messages separate from the main image.",
        spokenTemplate: "Forget the big picture for a second — look at the border. Those patterns aren't decoration. They're a code that tells you who this was made for.",
      },
    ],
  },
];

/**
 * Generic fallback templates for when no content detector matches.
 */
const NEGATIVE_GUIDANCE_FALLBACK: NegativeGuidanceTemplate[] = [
  {
    avoidFocus: "the most obvious focal point",
    redirectTo: "the smallest detail in the corner",
    reason: "The least noticed element often carries the artist's most personal statement.",
    spokenTemplate: "Don't look at what grabs you first — find the smallest thing in the corner. That's usually where the real story is hiding.",
  },
  {
    avoidFocus: "the label and title card",
    redirectTo: "the object itself, without reading first",
    reason: "Labels front-load interpretation — looking first lets you form your own impression.",
    spokenTemplate: "Don't read the label yet. Look first. Let the thing speak before the museum tells you what to think.",
  },
  {
    avoidFocus: "the most famous element everyone photographs",
    redirectTo: "what's directly next to it that nobody stops for",
    reason: "Proximity in a gallery is never accidental — the neighbour was chosen to create a conversation.",
    spokenTemplate: "Ignore the piece everyone's photographing. Look at what's right next to it — the curator put it there for a reason, and almost nobody notices.",
  },
];

/**
 * Select which stop indices should receive negative guidance.
 * Target: 20–40% of stops, evenly spread, never back-to-back.
 */
function selectNegativeGuidanceSlots(stopCount: number): Set<number> {
  const target = Math.max(
    Math.round(stopCount * 0.25),
    Math.min(2, stopCount),
  );
  const capped = Math.min(target, Math.floor(stopCount * 0.4));

  const selected = new Set<number>();
  if (stopCount <= 2) {
    selected.add(0);
    return selected;
  }

  // Spread evenly
  const step = stopCount / capped;
  for (let j = 0; j < capped; j++) {
    const idx = Math.min(Math.round(j * step + step * 0.4), stopCount - 1);
    // Never back-to-back
    if (selected.has(idx - 1) || selected.has(idx + 1)) continue;
    selected.add(idx);
  }

  return selected;
}

/**
 * Generate negative guidance for an exhibit.
 */
function generateNegativeGuidance(
  exhibit: ExhibitData,
  stopIndex: number,
): NegativeGuidance {
  const corpus = [
    exhibit.description,
    exhibit.significance,
    exhibit.visualDetails,
    exhibit.title,
    exhibit.medium,
    exhibit.objectType,
  ].filter(Boolean).join(" ");

  // Find matching template pool
  let pool: NegativeGuidanceTemplate[] = NEGATIVE_GUIDANCE_FALLBACK;
  for (const entry of NEGATIVE_GUIDANCE_TEMPLATES) {
    if (entry.detector.test(corpus)) {
      pool = entry.templates;
      break;
    }
  }

  const tpl = pool[(stopIndex * 11 + 5) % pool.length];

  return {
    avoidFocus: tpl.avoidFocus,
    redirectTo: tpl.redirectTo,
    reason: tpl.reason,
    spokenText: tpl.spokenTemplate
      .replace(/\{avoid\}/g, tpl.avoidFocus)
      .replace(/\{redirect\}/g, tpl.redirectTo),
  };
}

// =============================================================================
// GUIDE VULNERABILITY — Admitting uncertainty or debate (once per tour)
// =============================================================================

/**
 * Content-aware vulnerability templates.  Each has a detector regex
 * and a pool of { kind, subject, spokenText } objects.
 */
interface VulnerabilityTemplate {
  kind: VulnerabilityKind;
  subject: string;
  spokenText: string;
}

const VULNERABILITY_TEMPLATES: {
  detector: RegExp;
  templates: VulnerabilityTemplate[];
}[] = [
  {
    detector: /\b(attribu|workshop|circle of|school of|follower|manner of|after)\b/i,
    templates: [
      {
        kind: "scholarly-debate",
        subject: "disputed attribution of the work",
        spokenText: "There's real disagreement about who actually made this. Some scholars say one thing, others say another — and honestly, the evidence doesn't settle it.",
      },
      {
        kind: "personal-uncertainty",
        subject: "whether the credited artist truly painted it",
        spokenText: "The label says one name, but I've seen convincing arguments for at least two others. I don't think anyone really knows for sure.",
      },
    ],
  },
  {
    detector: /\b(dat(e|ing)|undated|circa|approximate|uncertain.*period)\b/i,
    templates: [
      {
        kind: "scholarly-debate",
        subject: "the uncertain dating of this piece",
        spokenText: "We say it's from around this period, but the truth is we're guessing within a century. That uncertainty is part of the story.",
      },
    ],
  },
  {
    detector: /\b(symbol|meaning|interpret|allegory|iconograph)\b/i,
    templates: [
      {
        kind: "scholarly-debate",
        subject: "what the symbolism actually means",
        spokenText: "Historians still argue about what this means — and honestly, I'm not sure either. Maybe the artist wanted it that way.",
      },
      {
        kind: "open-question",
        subject: "whether the symbolism was intentional",
        spokenText: "Was this symbolism deliberate, or are we reading things in? That's a question nobody has settled, and I find that more interesting than any answer.",
      },
    ],
  },
  {
    detector: /\b(purpose|function|use|ritual|ceremon)\b/i,
    templates: [
      {
        kind: "open-question",
        subject: "the original purpose of the object",
        spokenText: "We think we know what this was for — but honestly, we're projecting our logic onto people who thought very differently. The real answer might surprise us.",
      },
    ],
  },
  {
    detector: /\b(restor|conserv|repair|clean|overpainting|retouched)\b/i,
    templates: [
      {
        kind: "personal-uncertainty",
        subject: "how much of the original survives restoration",
        spokenText: "This has been restored more than once. How much of what you see is the original artist's hand, and how much is a later conservator's? I genuinely don't know.",
      },
    ],
  },
  {
    detector: /\b(provenance|origin|looted|stolen|acquired|colonial)\b/i,
    templates: [
      {
        kind: "scholarly-debate",
        subject: "the ethics of how this arrived here",
        spokenText: "There's an uncomfortable question behind this piece — should it even be here? Smart people disagree, and I don't think there's a clean answer.",
      },
    ],
  },
];

/**
 * Generic fallback templates.
 */
const VULNERABILITY_FALLBACK: VulnerabilityTemplate[] = [
  {
    kind: "personal-uncertainty",
    subject: "the artist's true intention",
    spokenText: "I've looked at this many times, and I still change my mind about what it means. I think that's the point — it's meant to stay open.",
  },
  {
    kind: "scholarly-debate",
    subject: "an ongoing academic disagreement",
    spokenText: "Experts have argued about this for decades and still haven't agreed. I find that reassuring — it means the question is worth asking.",
  },
  {
    kind: "open-question",
    subject: "a question the work leaves unanswered",
    spokenText: "There's something unresolved here that nobody — not the curator, not the scholar, not me — can fully explain. And maybe that's what makes it unforgettable.",
  },
];

/**
 * Pick the best stop for the single vulnerability moment.
 *
 * Strategy: prefer stops with narrative roles that suit introspection
 * (deep-dive, contrast, synthesis) and emotional intents that pair
 * well with honesty (reflection, discomfort, curiosity).
 * Place it in the middle third to avoid weakening the opening or climax.
 */
function selectVulnerabilityStop(
  stops: { narrativeRole?: NarrativeRole; emotionalIntent?: EmotionalIntent; exhibit: ExhibitData }[],
): number {
  const middleStart = Math.floor(stops.length / 3);
  const middleEnd = Math.ceil((stops.length * 2) / 3);

  const ROLE_SCORES: Partial<Record<NarrativeRole, number>> = {
    "deep-dive": 3,
    "contrast": 3,
    "synthesis": 2,
    "foreshadowing": 1,
  };
  const INTENT_SCORES: Partial<Record<EmotionalIntent, number>> = {
    reflection: 3,
    discomfort: 2,
    curiosity: 2,
    intimacy: 1,
  };

  let bestIdx = middleStart;
  let bestScore = -Infinity;

  for (let i = middleStart; i < middleEnd && i < stops.length; i++) {
    const s = stops[i];
    let score = 0;
    if (s.narrativeRole) score += ROLE_SCORES[s.narrativeRole] ?? 0;
    if (s.emotionalIntent) score += INTENT_SCORES[s.emotionalIntent] ?? 0;

    // Bonus if exhibit content matches a vulnerability detector
    const corpus = [
      s.exhibit.description, s.exhibit.significance, s.exhibit.visualDetails,
    ].filter(Boolean).join(" ");
    for (const entry of VULNERABILITY_TEMPLATES) {
      if (entry.detector.test(corpus)) { score += 4; break; }
    }

    if (score > bestScore) {
      bestScore = score;
      bestIdx = i;
    }
  }

  return bestIdx;
}

/**
 * Generate the guide vulnerability moment for a stop.
 */
function generateGuideVulnerability(
  exhibit: ExhibitData,
  stopIndex: number,
): GuideVulnerability {
  const corpus = [
    exhibit.description, exhibit.significance, exhibit.visualDetails,
    exhibit.artistBio, exhibit.culture, exhibit.period,
  ].filter(Boolean).join(" ");

  let pool: VulnerabilityTemplate[] = VULNERABILITY_FALLBACK;
  for (const entry of VULNERABILITY_TEMPLATES) {
    if (entry.detector.test(corpus)) {
      pool = entry.templates;
      break;
    }
  }

  const tpl = pool[(stopIndex * 7 + 3) % pool.length];
  return {
    kind: tpl.kind,
    subject: tpl.subject,
    spokenText: tpl.spokenText,
  };
}

// =============================================================================
// VISITOR IDENTITY MIRRORING — Subtly reflect the visitor's situation
// =============================================================================

/**
 * Framing style per visitor context — how pronouns, pacing language,
 * and spatial references shift.
 */
const FRAMING_STYLES: Record<VisitorContext, string> = {
  solo:   "quiet second-person, introspective invitation",
  group:  "inclusive plural, shared discovery language",
  rushed: "direct, present-tense, no-filler momentum",
};

/**
 * Spoken cue pools per visitor context, keyed by emotional intent for
 * tighter fit.  Each cue subtly mirrors the visitor's situation without
 * naming it.  {title} and {artist} placeholders are filled at runtime.
 */
const MIRRORING_CUES: Record<VisitorContext, Record<string, string[]>> = {
  solo: {
    awe:        [
      "It's just you and this piece right now — let that register.",
      "No one is watching you look. Take the time this deserves.",
    ],
    curiosity:  [
      "Follow your own eye here — where does it land first?",
      "There's nobody to agree with. Your reading is the only one that matters right now.",
    ],
    discomfort: [
      "Sit with this feeling for a moment — it's yours alone to sort through.",
      "You don't have to explain your reaction to anyone. Just notice it.",
    ],
    intimacy:   [
      "This is a private conversation between you and {artist}.",
      "Imagine the artist made this knowing only one person would be standing here.",
    ],
    humor:      [
      "Smile if you want to — nobody's checking.",
      "This is the kind of thing you'll laugh about later, on the walk home.",
    ],
    reflection: [
      "Take a breath. This room has nowhere to be either.",
      "There's no one waiting for your verdict. Just let it settle.",
    ],
    tension:    [
      "Feel that tightness? That's just you and the work, in disagreement.",
      "Hold the discomfort. You don't owe anyone a resolved opinion.",
    ],
    _default:   [
      "This moment is entirely yours — no one else sees it the same way.",
      "Let your attention wander. There's no wrong way to look when it's just you.",
    ],
  },
  group: {
    awe:        [
      "Look at each other for a second — you're all seeing this for the first time together.",
      "There's something about standing in front of this with other people that changes it.",
    ],
    curiosity:  [
      "See if someone next to you noticed something different — they probably did.",
      "Point something out to each other. Two pairs of eyes always find more.",
    ],
    discomfort: [
      "Glance at the people around you — you're all feeling something right now.",
      "There's comfort in knowing you're not the only one unsettled by this.",
    ],
    intimacy:   [
      "This is the kind of thing you'll talk about over dinner tonight.",
      "Lean in together — {artist} made this for exactly this kind of closeness.",
    ],
    humor:      [
      "You can laugh — that's half the point of seeing this together.",
      "Catch someone's eye. If they're smiling too, you've found your person.",
    ],
    reflection: [
      "Take a quiet moment together. Not everything needs words right away.",
      "Stand here a little longer — this is the kind of stop you'll remember as a group.",
    ],
    tension:    [
      "You might disagree about this — and that's exactly what makes it worth seeing together.",
      "Notice how different people react differently. That gap is the conversation.",
    ],
    _default:   [
      "This is better together — each of you is bringing something to it.",
      "Share a look. Sometimes the best part of a museum is who you're with.",
    ],
  },
  rushed: {
    awe:        [
      "Ten seconds is enough — this one hits fast.",
      "You don't need long. One good look and this stays with you.",
    ],
    curiosity:  [
      "Quick scan — what's the first thing that doesn't make sense? That's the interesting part.",
      "Trust your first impression here. It's usually right when you're moving fast.",
    ],
    discomfort: [
      "This one lands quick. Don't overthink it — just let it register.",
      "You felt that? Good. Keep moving, but carry it with you.",
    ],
    intimacy:   [
      "A glance is enough. Some things don't need time to connect.",
      "Even at this pace, this one reaches you. Notice that.",
    ],
    humor:      [
      "Quick win — this one's fun. Take it and go.",
      "Fastest smile in the gallery. You're welcome.",
    ],
    reflection: [
      "One deep breath, one look. That's all this needs.",
      "Even in a rush, some things make you pause. This is one.",
    ],
    tension:    [
      "This is uncomfortable and you're moving fast. Perfect — it sticks better that way.",
      "No time to resolve this. Carry the question with you.",
    ],
    _default:   [
      "You're moving fast, and that's fine — this piece meets you at your speed.",
      "Quick doesn't mean shallow. You're seeing exactly what you need to see.",
    ],
  },
};

/**
 * Generate visitor mirroring for a stop.
 *
 * The visitor context is determined once per tour (passed in).
 * Each stop gets a spoken cue matched to its emotional intent.
 */
function generateVisitorMirroring(
  visitorContext: VisitorContext,
  emotionalIntent: EmotionalIntent | undefined,
  stopIndex: number,
): VisitorMirroring {
  const intentKey = emotionalIntent && MIRRORING_CUES[visitorContext][emotionalIntent]
    ? emotionalIntent
    : "_default";
  const pool = MIRRORING_CUES[visitorContext][intentKey];
  const spokenCue = pool[(stopIndex * 11 + 5) % pool.length];

  return {
    context: visitorContext,
    spokenCue,
    framingStyle: FRAMING_STYLES[visitorContext],
  };
}

/**
 * Infer the visitor context from tour mode configuration.
 *
 * This is a heuristic — the real signal comes from the client at
 * tour start time.  The planner uses mode duration as a proxy:
 *   - Quick mode (≤ 30 min) → rushed
 *   - Standard / deep mode  → solo (default, most common)
 *
 * The client can override this via the tour request payload.
 */
function inferVisitorContext(
  tourDurationMin: number,
  explicitContext?: VisitorContext,
): VisitorContext {
  if (explicitContext) return explicitContext;
  if (tourDurationMin <= 30) return "rushed";
  return "solo";  // conservative default
}

// =============================================================================
// POST-VISIT CONTINUITY — One small action after leaving
// =============================================================================

/**
 * Theme-aware post-visit action templates.
 * Each entry has a theme pattern and pools for each action kind.
 */
const POST_VISIT_TEMPLATES: {
  themePattern: RegExp;
  actions: { kind: PostVisitActionKind; subject: string; spokenText: string; narrativeConnection: string }[];
}[] = [
  {
    themePattern: /human.condition|portrait|identity|self/i,
    actions: [
      {
        kind: "observation",
        subject: "noticing faces on the way home",
        spokenText: "On your way home, look at the first three faces you pass. Really look — the way the artists in there did. You'll see something you normally miss.",
        narrativeConnection: "Carries the tour's attention to human expression into the real world.",
      },
      {
        kind: "conversation-starter",
        subject: "asking someone what they'd paint",
        spokenText: "Ask someone tonight: if you could have your portrait painted, what would you want it to say about you? The answers are always surprising.",
        narrativeConnection: "Extends the tour's exploration of identity into personal conversation.",
      },
    ],
  },
  {
    themePattern: /power|empire|politics|authority|ruler/i,
    actions: [
      {
        kind: "thought",
        subject: "who builds monuments today",
        spokenText: "Here's something to sit with: everything we saw in there was made to impress. On the walk home, ask yourself — what are we building today that's meant to do the same thing?",
        narrativeConnection: "Connects historical power displays to contemporary equivalents.",
      },
      {
        kind: "observation",
        subject: "spotting power symbols in the city",
        spokenText: "Before you get home, look up at one building and ask: who paid for that, and what did they want you to feel? Same question the artists were answering.",
        narrativeConnection: "Transfers the tour's lens on power into urban observation.",
      },
    ],
  },
  {
    themePattern: /innovat|technique|craft|making|material/i,
    actions: [
      {
        kind: "observation",
        subject: "noticing craft in everyday objects",
        spokenText: "Next time you pick up something well-made — a cup, a chair, a jacket — turn it over and look at how it's joined. Someone made a decision there, just like the artists did.",
        narrativeConnection: "Extends the tour's appreciation of craft into daily life.",
      },
      {
        kind: "thought",
        subject: "what skill means without machines",
        spokenText: "Think about this: almost everything we saw was made by hand, with no undo button. What does that change about how you see it?",
        narrativeConnection: "Deepens the tour's theme of human making beyond the gallery.",
      },
    ],
  },
  {
    themePattern: /sacred|faith|spirit|ritual|belief/i,
    actions: [
      {
        kind: "thought",
        subject: "what you'd build for something you believe in",
        spokenText: "Here's a question to carry home: if you believed in something enough to build for it, what would you make? Not a church — something personal.",
        narrativeConnection: "Personalizes the tour's exploration of faith and devotion.",
      },
    ],
  },
  {
    themePattern: /nature|landscape|environment|garden/i,
    actions: [
      {
        kind: "observation",
        subject: "pausing outside to really see the sky",
        spokenText: "Step outside and look up — just for ten seconds. The sky right now is doing something no painter could capture. That's the point.",
        narrativeConnection: "Bridges the tour's landscape theme to the visitor's immediate environment.",
      },
    ],
  },
];

/**
 * Generic fallback templates.
 */
const POST_VISIT_FALLBACK: { kind: PostVisitActionKind; subject: string; spokenText: string; narrativeConnection: string }[] = [
  {
    kind: "thought",
    subject: "what stayed with you most",
    spokenText: "Tonight, before you sleep, ask yourself: which piece is still in your head? Don't think about why — just notice which one stuck.",
    narrativeConnection: "Invites the visitor to let the tour's narrative settle naturally.",
  },
  {
    kind: "conversation-starter",
    subject: "sharing one thing you noticed",
    spokenText: "Tell someone about one thing you saw today — not the famous one, the one that surprised you. Their reaction will tell you something about both of you.",
    narrativeConnection: "Turns the tour's discoveries into social connection.",
  },
  {
    kind: "observation",
    subject: "seeing art in something ordinary",
    spokenText: "On the way home, find one ordinary thing that reminds you of something in the museum. A colour, a shape, a mood. That's the tour working.",
    narrativeConnection: "Extends the tour's visual attention into everyday perception.",
  },
];

/**
 * Generate the post-visit continuity action for a tour.
 */
function generatePostVisitContinuity(
  theme: TourTheme,
): PostVisitContinuity {
  const themeText = [theme.id, theme.label, theme.description].join(" ");

  let pool = POST_VISIT_FALLBACK;
  for (const entry of POST_VISIT_TEMPLATES) {
    if (entry.themePattern.test(themeText)) {
      pool = entry.actions;
      break;
    }
  }

  // Pick based on theme id hash for determinism
  const hash = theme.id.split("").reduce((a, c) => a + c.charCodeAt(0), 0);
  const action = pool[hash % pool.length];

  return {
    kind: action.kind,
    spokenText: action.spokenText,
    subject: action.subject,
    narrativeConnection: action.narrativeConnection,
  };
}

// =============================================================================
// THREE-ACT STRUCTURE — Assign every stop to an act and build act boundaries
// =============================================================================

/**
 * Determine the ideal act-boundary split for a list of stops.
 *
 * Strategy:
 *   - Act I  gets ~20-25% of stops (minimum 1): orientation + first seeds.
 *   - Act II gets ~45-55% of stops (minimum 1): the dramatic core.
 *   - Act III gets the remainder (minimum 1): meaning, climax, cooldown.
 *
 * We also consult narrative roles to nudge boundaries:
 *   - orientation/foreshadowing prefer Act I.
 *   - contrast/deep-dive prefer Act II.
 *   - emotional-peak/synthesis/cooldown prefer Act III.
 *
 * Returns [endOfActI, endOfActII] where the indices are the last stop
 * index (0-based, inclusive) of each act.  Act III runs from endOfActII+1
 * to the last stop.
 */
function computeActBoundaries(
  roles: NarrativeRole[],
  totalStops: number,
): [number, number] {
  if (totalStops <= 2) {
    // Degenerate: 1 stop per act is impossible.  Best effort.
    if (totalStops === 1) return [0, 0]; // all in act 1 (validation will flag)
    return [0, 0]; // act I = stop 0, act II = nothing useful, act III = stop 1
  }
  if (totalStops === 3) return [0, 1, 2] as unknown as [number, number]; // 1 each

  // Rough proportional split
  const rawAct1End = Math.max(0, Math.round(totalStops * 0.22) - 1);
  const rawAct2End = Math.max(rawAct1End + 1, Math.round(totalStops * 0.7) - 1);

  // Nudge act 1 boundary: extend if the next stop is still foreshadowing
  let act1End = rawAct1End;
  while (
    act1End + 1 < totalStops - 2 &&
    (roles[act1End + 1] === "foreshadowing" || roles[act1End + 1] === "orientation")
  ) {
    act1End++;
  }

  // Nudge act 2 boundary: pull back if the next stop is emotional-peak/synthesis/cooldown
  let act2End = Math.max(act1End + 1, rawAct2End);
  while (
    act2End > act1End + 1 &&
    (roles[act2End] === "emotional-peak" || roles[act2End] === "synthesis" || roles[act2End] === "cooldown")
  ) {
    act2End--;
  }

  // Ensure Act III has at least 1 stop
  if (act2End >= totalStops - 1) {
    act2End = totalStops - 2;
  }
  // Ensure Act II has at least 1 stop
  if (act1End >= act2End) {
    act1End = Math.max(0, act2End - 1);
  }

  return [act1End, act2End];
}

/**
 * Spoken transitions between acts.
 * These are delivered when crossing from one act to the next.
 */
const ACT_TRANSITION_TEMPLATES: Record<string, string[]> = {
  "1→2": [
    "Now that you know where we are — and why — let's go deeper.",
    "You have the map. Now let's explore the territory.",
    "That was our invitation. What follows is the real story.",
    "Good — you're oriented. Now the tour begins in earnest.",
  ],
  "2→3": [
    "We've seen the contrasts and the tensions. Now it's time to ask what it all means.",
    "The pieces are on the table. Let's see what picture they form.",
    "We've challenged assumptions. Now let's find meaning.",
    "That was the tension. What comes next is the release.",
  ],
};

/**
 * Build the complete three-act structure for a list of stops.
 * Assigns tourAct to each stop and returns the TourActStructure.
 */
function buildActStructure(
  stops: PlannedStop[],
): TourActStructure {
  const roles = stops.map(s => s.narrativeRole);
  const totalStops = stops.length;

  const [act1End, act2End] = computeActBoundaries(roles, totalStops);

  // Assign tourAct to each stop
  for (let i = 0; i < totalStops; i++) {
    if (i <= act1End) {
      stops[i].tourAct = 1;
    } else if (i <= act2End) {
      stops[i].tourAct = 2;
    } else {
      stops[i].tourAct = 3;
    }
  }

  // Pick spoken transitions (deterministic via stop count hash)
  const hashSeed = totalStops * 7 + roles.length;
  const trans12 = ACT_TRANSITION_TEMPLATES["1→2"];
  const trans23 = ACT_TRANSITION_TEMPLATES["2→3"];

  const acts: [TourAct, TourAct, TourAct] = [
    {
      act: 1,
      label: TOUR_ACT_LABELS[1].label,
      description: TOUR_ACT_LABELS[1].description,
      startStopIndex: 0,
      endStopIndex: act1End,
      stopCount: act1End + 1,
      spokenTransition: undefined, // Act I has no preceding transition
    },
    {
      act: 2,
      label: TOUR_ACT_LABELS[2].label,
      description: TOUR_ACT_LABELS[2].description,
      startStopIndex: act1End + 1,
      endStopIndex: act2End,
      stopCount: act2End - act1End,
      spokenTransition: trans12[hashSeed % trans12.length],
    },
    {
      act: 3,
      label: TOUR_ACT_LABELS[3].label,
      description: TOUR_ACT_LABELS[3].description,
      startStopIndex: act2End + 1,
      endStopIndex: totalStops - 1,
      stopCount: totalStops - act2End - 1,
      spokenTransition: trans23[(hashSeed + 3) % trans23.length],
    },
  ];

  return { acts, totalStops };
}

/**
 * After act assignment, repair any narrative-role / act misalignment.
 * Strategy: if a stop's role isn't allowed in its act, swap it with
 * the most suitable allowed role that preserves meaning.
 */
function repairActRoleAlignment(stops: PlannedStop[]): void {
  for (const stop of stops) {
    const allowed = ACT_ALLOWED_ROLES[stop.tourAct];
    if (!allowed.includes(stop.narrativeRole)) {
      // Pick the best replacement from allowed roles
      const preferred: Record<NarrativeRole, NarrativeRole[]> = {
        "orientation": ["orientation", "foreshadowing", "deep-dive"],
        "foreshadowing": ["foreshadowing", "deep-dive", "contrast"],
        "deep-dive": ["deep-dive", "contrast", "foreshadowing"],
        "contrast": ["contrast", "deep-dive", "foreshadowing"],
        "emotional-peak": ["emotional-peak", "synthesis", "deep-dive"],
        "synthesis": ["synthesis", "emotional-peak", "deep-dive"],
        "cooldown": ["cooldown", "synthesis", "deep-dive"],
      };
      const candidates = preferred[stop.narrativeRole] || [];
      const replacement = candidates.find(r => allowed.includes(r)) || allowed[0];
      stop.narrativeRoleExplanation =
        `[Repaired: "${stop.narrativeRole}" → "${replacement}" for Act ${stop.tourAct} alignment] ` +
        stop.narrativeRoleExplanation;
      stop.narrativeRole = replacement;
    }
  }
}

// =============================================================================
// INTRA-TOUR GUIDE MEMORY — Subtle callbacks to earlier moments
// =============================================================================

/**
 * Spoken templates for each trigger type.
 * Placeholders:
 *   {exhibit}  — title of the earlier exhibit
 *   {detail}   — a vivid detail from the earlier stop
 *
 * All templates are written in shared-experience language, never surveillance.
 */
const MEMORY_REACTION_TEMPLATES: string[] = [
  "You lingered back there — and this connects to why.",
  "Remember how the room felt at \"{exhibit}\"? Hold that feeling here.",
  "That pause you took earlier? This is the answer to it.",
  "Something shifted back at \"{exhibit}.\" Let's follow that thread.",
  "Earlier, the air changed. This is where that change leads.",
];

const MEMORY_QUESTION_TEMPLATES: string[] = [
  "That question from earlier? This is where it starts to make sense.",
  "We circled something back at \"{exhibit}.\" Now we're landing on it.",
  "Remember wondering about that? Stand here — the answer is in front of you.",
  "The question we left open is answered by what you're seeing now.",
  "Earlier, something didn't quite resolve. This is its resolution.",
];

const MEMORY_CHOICE_TEMPLATES: string[] = [
  "The path you chose earlier brought us here — and it matters.",
  "Because of what you picked back there, this lands differently.",
  "Your earlier choice shaped what we're about to see together.",
  "That decision echoes here. You'll see why in a moment.",
  "The thread from your choice weaves right into this moment.",
];

const MEMORY_TEMPLATES: Record<GuideMemoryTrigger, string[]> = {
  reaction: MEMORY_REACTION_TEMPLATES,
  question: MEMORY_QUESTION_TEMPLATES,
  choice: MEMORY_CHOICE_TEMPLATES,
};

/**
 * Narrative reasons per trigger type (internal, not shown to visitor).
 */
const MEMORY_NARRATIVE_REASONS: Record<GuideMemoryTrigger, string[]> = {
  reaction: [
    "Connects an earlier emotional moment to a new revelation, deepening the arc.",
    "Uses the visitor's body-language memory to make the current stop personal.",
    "Bridges two emotionally similar stops, reinforcing the tour's thematic spine.",
  ],
  question: [
    "Resolves earlier curiosity, rewarding the visitor's engagement.",
    "Creates a satisfying callback loop that makes the tour feel intentional.",
    "Demonstrates that the guide was listening and the tour adapts.",
  ],
  choice: [
    "Validates the visitor's agency by showing consequences of their decision.",
    "Makes the tour feel bespoke — the path they chose has narrative weight.",
    "Reinforces that choices within the tour shape the experience.",
  ],
};

/**
 * Select which stops get a guide-memory reference (max 3).
 *
 * Strategy:
 *   - Never on the first 2 stops (nothing to reference yet).
 *   - Prefer stops in Act II and Act III (the payoff acts).
 *   - Prefer stops whose narrativeRole is deep-dive, synthesis, or emotional-peak.
 *   - No two consecutive memory stops.
 *   - Rotate through trigger types for variety.
 */
function selectGuideMemorySlots(
  stops: PlannedStop[],
): Map<number, { trigger: GuideMemoryTrigger; refIndex: number }> {
  const slots = new Map<number, { trigger: GuideMemoryTrigger; refIndex: number }>();
  if (stops.length < 4) return slots; // Not enough stops for meaningful memory

  // Score each candidate stop (index ≥ 2)
  const PREFERRED_ROLES: NarrativeRole[] = ["deep-dive", "synthesis", "emotional-peak", "contrast"];
  const candidates: { index: number; score: number }[] = [];
  for (let i = 2; i < stops.length; i++) {
    let score = 0;
    if (PREFERRED_ROLES.includes(stops[i].narrativeRole)) score += 3;
    if (stops[i].tourAct >= 2) score += 2; // Act II or III
    if (stops[i].emotionalIntent === "reflection" || stops[i].emotionalIntent === "intimacy") score += 2;
    // Prefer mid-to-late tour
    score += Math.floor((i / stops.length) * 3);
    candidates.push({ index: i, score });
  }

  // Sort by score desc, pick up to 3 with no-consecutive constraint
  candidates.sort((a, b) => b.score - a.score);

  const triggers: GuideMemoryTrigger[] = ["reaction", "question", "choice"];
  let triggerIdx = 0;
  let lastSlotIdx = -3; // sentinel

  for (const cand of candidates) {
    if (slots.size >= 3) break;
    if (cand.index - lastSlotIdx < 2) continue; // no consecutive

    // Pick a reference stop — prefer a stop with high emotional intensity
    // from the first half of stops before this one
    const eligibleRefs = stops
      .slice(0, cand.index)
      .map((s, ri) => ({
        ri,
        score:
          (PREFERRED_ROLES.includes(s.narrativeRole) ? 2 : 0) +
          (s.emotionalIntent === "awe" || s.emotionalIntent === "tension" ? 2 : 1),
      }))
      .sort((a, b) => b.score - a.score);
    const refIndex = eligibleRefs.length > 0 ? eligibleRefs[0].ri : 0;

    const trigger = triggers[triggerIdx % triggers.length];
    slots.set(cand.index, { trigger, refIndex });
    triggerIdx++;
    lastSlotIdx = cand.index;
  }

  return slots;
}

/**
 * Generate a GuideMemoryReference for a stop.
 */
function generateGuideMemoryReference(
  trigger: GuideMemoryTrigger,
  refIndex: number,
  currentIndex: number,
  refStop: PlannedStop,
): GuideMemoryReference {
  const templates = MEMORY_TEMPLATES[trigger];
  const reasons = MEMORY_NARRATIVE_REASONS[trigger];

  // Pick template based on position hash for determinism
  const hash = (currentIndex * 7 + refIndex * 13) % templates.length;
  let spokenText = templates[hash];

  // Fill placeholders if present
  spokenText = spokenText.replace("{exhibit}", refStop.exhibit.title);
  if (refStop.vividDetail) {
    spokenText = spokenText.replace("{detail}", refStop.vividDetail);
  }

  const reasonIdx = (currentIndex + refIndex) % reasons.length;

  return {
    trigger,
    referenceStopIndex: refIndex,
    spokenText,
    narrativeReason: reasons[reasonIdx],
  };
}

// =============================================================================
// INFLECTION MOMENTS — Stops that mark a turning point
// =============================================================================

/**
 * Content-aware inflection detectors.
 * Each entry maps a regex on exhibit text to a domain and template.
 *
 * Templates use backward-looking afterReveal language per the rules.
 */
const INFLECTION_TEMPLATES: {
  pattern: RegExp;
  domain: InflectionDomain;
  beforeReveal: string;
  afterReveal: string;
  whyItMattered: string;
}[] = [
  // Art domain — stylistic / conceptual breaks
  {
    pattern: /\b(impressionist|impressionism|post-impressionist|cubis[mt]|abstract|expressionist|fauvism|futuris[mt]|dada|surrealis[mt]|minimalis[mt]|pop art|avant[- ]garde|modern(?:ist|ism))\b/i,
    domain: "art",
    beforeReveal: "Take your time with this. Notice how it feels different from what came before.",
    afterReveal: "What you just saw broke every rule that existed when it was made. This wasn't evolution — it was rupture.",
    whyItMattered: "Everything that came after had to define itself in relation to this moment. The old rules were gone, and nobody could pretend otherwise.",
  },
  {
    pattern: /\b(first|earliest|pioneer|broke with|revolutioni[sz]e|radical departure|unprecedented|nothing like it)\b/i,
    domain: "art",
    beforeReveal: "Look at this for a moment before I say anything. Just look.",
    afterReveal: "Now that you've seen it — this was the first time anyone did this. What feels normal to us was once unthinkable.",
    whyItMattered: "This single work opened a door that an entire generation of artists walked through. Without it, the next century of art looks completely different.",
  },
  // History domain — political / social pivots
  {
    pattern: /\b(revolution|uprising|independence|emancipation|liberation|reform|abolition|suffrage|constitution|treaty|armistice|declaration)\b/i,
    domain: "history",
    beforeReveal: "Stand with this piece for a moment. It was made at a time when the world was about to change.",
    afterReveal: "What you just saw was made on one side of a line that history drew right through this moment. The world before and after were not the same place.",
    whyItMattered: "The political order that followed was built on the ashes of what came before. This object is a witness to that hinge.",
  },
  {
    pattern: /\b(war|battle|siege|conflict|conquest|invasion|occupation|resistance|exile|refugee)\b/i,
    domain: "history",
    beforeReveal: "This was made during a time of conflict. Let it settle before I explain.",
    afterReveal: "Now you know what this looked like in the middle of it — before anyone knew how it would end. That uncertainty is what you just felt.",
    whyItMattered: "The outcome reshaped borders, languages, and identities. This object survived the very forces that were trying to destroy what it represented.",
  },
  // Culture domain — shifts in values, consciousness
  {
    pattern: /\b(sacred|secular|enlightenment|reformation|renaissance|counter[- ]reformation|colonial|post[- ]colonial|globaliz|identity|gender|race|class|democratiz)\b/i,
    domain: "culture",
    beforeReveal: "This piece carries more weight than it looks. Sit with it for a second.",
    afterReveal: "What you just experienced was made at the exact moment a culture decided to believe something different about itself. That shift is in every detail.",
    whyItMattered: "A whole society's understanding of the world pivoted here. The values we take for granted now were radical when this was made.",
  },
  {
    pattern: /\b(taboo|censored|banned|controversial|scandal|shock|provocat|transgress|forbidden|outrage)\b/i,
    domain: "culture",
    beforeReveal: "This caused an uproar when it was first shown. See if you can tell why.",
    afterReveal: "Now that you've seen it — this was the work that forced people to confront something they'd been avoiding. The controversy wasn't about art. It was about identity.",
    whyItMattered: "The conversation this started never really ended. It's still shaping how we think about what art is allowed to do.",
  },
];

/**
 * Fallback inflection templates when no pattern matches.
 */
const INFLECTION_FALLBACKS: {
  domain: InflectionDomain;
  beforeReveal: string;
  afterReveal: string;
  whyItMattered: string;
}[] = [
  {
    domain: "art",
    beforeReveal: "There's something about this piece that's easy to miss. Don't rush — let it work.",
    afterReveal: "What you just saw was a turning point, even if it didn't announce itself. After this, the conversation changed.",
    whyItMattered: "Artists who came after couldn't unsee what this piece had shown. It redefined what was possible.",
  },
  {
    domain: "history",
    beforeReveal: "This was created at a moment when nothing was certain. That tension is in the work.",
    afterReveal: "Now that you've seen it — this object sat at the centre of a historical pivot. The world it was made for was already disappearing.",
    whyItMattered: "What replaced it was built partly in response to what you're looking at. History is full of these quiet hinges.",
  },
  {
    domain: "culture",
    beforeReveal: "This piece reflects a set of beliefs that were about to change forever.",
    afterReveal: "Having seen it — you now understand the last moment before that change. The old world is right there in front of you.",
    whyItMattered: "The cultural shift that followed reshaped how people saw themselves and each other. This object is the before photo.",
  },
];

/**
 * Select which stops get an inflection moment (1–2).
 *
 * Strategy:
 *   - Score each stop by exhibit content matching inflection patterns.
 *   - Prefer deep-dive, contrast, or emotional-peak roles.
 *   - Prefer Act II or early Act III.
 *   - When selecting 2, ensure different domains.
 *   - Never the first or last stop.
 */
function selectInflectionSlots(
  stops: PlannedStop[],
): Map<number, InflectionDomain> {
  const slots = new Map<number, InflectionDomain>();
  if (stops.length < 4) return slots;

  const PREFERRED_ROLES: NarrativeRole[] = ["deep-dive", "contrast", "emotional-peak"];
  const candidates: { index: number; score: number; domain: InflectionDomain }[] = [];

  for (let i = 1; i < stops.length - 1; i++) { // skip first and last
    const s = stops[i];
    const text = [s.exhibit.title, s.exhibit.description, s.exhibit.significance, s.exhibit.artist]
      .filter(Boolean).join(" ");

    // Check each template for a match
    let bestScore = 0;
    let bestDomain: InflectionDomain = "art";

    for (const tmpl of INFLECTION_TEMPLATES) {
      if (tmpl.pattern.test(text)) {
        let score = 5; // base for pattern match
        if (PREFERRED_ROLES.includes(s.narrativeRole)) score += 3;
        if (s.tourAct === 2) score += 2;
        if (s.tourAct === 3 && s.narrativeRole !== "cooldown") score += 1;
        if (s.emotionalIntent === "awe" || s.emotionalIntent === "tension") score += 1;
        // Rich description helps
        if ((s.exhibit.description || "").length > 150) score += 1;

        if (score > bestScore) {
          bestScore = score;
          bestDomain = tmpl.domain;
        }
      }
    }

    // Even without a pattern match, high-scoring stops can get a fallback
    if (bestScore === 0) {
      let score = 0;
      if (PREFERRED_ROLES.includes(s.narrativeRole)) score += 3;
      if (s.tourAct === 2) score += 2;
      if (s.emotionalIntent === "awe" || s.emotionalIntent === "tension") score += 2;
      if ((s.exhibit.significance || "").length > 50) score += 1;
      bestScore = score;
      // Pick fallback domain based on exhibit content heuristics
      const lowerText = text.toLowerCase();
      if (/\b(style|technique|movement|composition|palette)\b/.test(lowerText)) {
        bestDomain = "art";
      } else if (/\b(society|belief|value|identity|tradition)\b/.test(lowerText)) {
        bestDomain = "culture";
      } else {
        bestDomain = "history";
      }
    }

    if (bestScore > 0) {
      candidates.push({ index: i, score: bestScore, domain: bestDomain });
    }
  }

  candidates.sort((a, b) => b.score - a.score);

  // Pick 1–2 with different domains when possible
  for (const cand of candidates) {
    if (slots.size >= 2) break;
    // If we already have one, try for a different domain
    if (slots.size === 1) {
      const existingDomain = [...slots.values()][0];
      if (cand.domain === existingDomain) {
        // Try to find a different-domain candidate
        const alt = candidates.find(
          c => c.index !== cand.index && c.domain !== existingDomain && !slots.has(c.index),
        );
        if (alt) {
          slots.set(alt.index, alt.domain);
          break;
        }
      }
    }
    slots.set(cand.index, cand.domain);
  }

  return slots;
}

/**
 * Generate an InflectionMoment for a stop.
 */
function generateInflectionMoment(
  exhibit: ExhibitData,
  domain: InflectionDomain,
): InflectionMoment {
  const text = [exhibit.title, exhibit.description, exhibit.significance, exhibit.artist]
    .filter(Boolean).join(" ");

  // Try content-aware template
  const match = INFLECTION_TEMPLATES.find(
    t => t.domain === domain && t.pattern.test(text),
  );

  if (match) {
    return {
      domain: match.domain,
      beforeReveal: match.beforeReveal,
      afterReveal: match.afterReveal,
      whyItMattered: match.whyItMattered,
    };
  }

  // Fallback for this domain
  const fb = INFLECTION_FALLBACKS.find(f => f.domain === domain)
    || INFLECTION_FALLBACKS[0];

  return {
    domain: fb.domain,
    beforeReveal: fb.beforeReveal,
    afterReveal: fb.afterReveal,
    whyItMattered: fb.whyItMattered,
  };
}

// =============================================================================
// COGNITIVE LOAD PROFILE — Concept density regulation
// =============================================================================

/**
 * Jargon / concept-heavy indicator words.  More matches = higher density.
 */
const CONCEPT_HEAVY_TERMS =
  /\b(iconograph|allegory|dialectic|paradigm|juxtapos|chiaroscuro|sfumato|tenebrism|provenance|attribution|impasto|contrapposto|vanitas|memento mori|trompe l'oeil|pentiment|sinopia|grisaille|sotto in su|quadratura|symbolism|eschatolog|hermeneutic|semiot|ontolog|epistemolog|phenomenolog|post-?structur|deconstructi|liminal|hegemony|subaltern|discourse|commodity|reification|gestalt|praxis)\b/gi;

/**
 * Metaphor templates keyed by rough exhibit content.
 * Each metaphor grounds abstract content in concrete experience.
 */
const METAPHOR_TEMPLATES: { pattern: RegExp; metaphors: string[] }[] = [
  {
    pattern: /technique|method|process|composition|palette/i,
    metaphors: [
      "Think of this technique like a conversation where both people talk at the same time — layered, not sequential.",
      "Imagine building a house, but starting with the roof. That's what this artist did with colour.",
      "It's like cooking without a recipe — every decision is a response to what just happened.",
    ],
  },
  {
    pattern: /power|authority|politic|empire|state/i,
    metaphors: [
      "Picture a chess game where the board keeps changing shape — that's the power dynamic here.",
      "It's like a family argument that's been going on for centuries, with each generation adding a new grievance.",
      "Think of this as a stage set — everything is arranged to make one person look inevitable.",
    ],
  },
  {
    pattern: /symbol|allegory|meaning|represent|signif/i,
    metaphors: [
      "Every detail here is a word in a language most of us have forgotten — but the grammar still works on us.",
      "Think of this like a map where the landmarks are emotions, not places.",
      "It's like reading a text message from someone who lived five centuries ago — the shorthand is different, but the feelings are the same.",
    ],
  },
  {
    pattern: /perspective|space|depth|dimension|vanishing/i,
    metaphors: [
      "Imagine looking through a window that bends light — that's what this painter did with your eyes.",
      "It's like a magic trick: the flat surface disappears and your brain insists there's a room behind the paint.",
      "Think of it as a stage set where the walls aren't real, but your sense of distance is.",
    ],
  },
  {
    pattern: /light|colour|color|shadow|tone|luminous/i,
    metaphors: [
      "The light here works like a spotlight in a theatre — it tells you where to look and how to feel.",
      "Think of the colours as music: some are loud, some are quiet, and the painting is the whole song.",
      "It's like adjusting the brightness on a screen — small changes shift everything.",
    ],
  },
];

const METAPHOR_FALLBACKS: string[] = [
  "Think of this the way you'd think of a song you can't get out of your head — it works on you before you understand why.",
  "It's like a handshake across centuries — you don't need to speak the same language to feel the grip.",
  "Imagine being in a conversation where you understand the tone perfectly, even though you only catch half the words.",
  "Think of this as a letter that was never meant to be read by you — but it speaks to you anyway.",
];

/**
 * Density reason templates by level.
 */
const DENSITY_REASONS: Record<number, string[]> = {
  1: [
    "Primarily visual content; minimal conceptual scaffolding needed.",
    "This stop is experiential — the object speaks through presence, not explanation.",
  ],
  2: [
    "Light contextual framing; one or two concepts but nothing stacked.",
    "Moderate factual content with straightforward vocabulary.",
  ],
  3: [
    "Several interlocking ideas require careful framing to avoid overload.",
    "Historical context plus interpretive layer — needs a grounding metaphor.",
  ],
  4: [
    "Dense interpretive content with specialised vocabulary — must simplify.",
    "Multiple abstract concepts stacked; terminology reduction is essential.",
  ],
  5: [
    "Extremely concept-heavy — overlapping scholarly debates and technical terms.",
    "Maximum cognitive load; every adjustment must be applied to keep the visitor engaged.",
  ],
};

/**
 * Compute concept density (1–5) for a stop.
 *
 * Factors:
 *   - Number of jargon/concept-heavy terms in exhibit text
 *   - Narrative role (deep-dive = +1, orientation = –1)
 *   - Rhythm profile (immersive = +1, quick-hit = –1)
 *   - Emotional intent (reflection/tension = +1, humor = –1)
 *   - Presence of micro story / inflection moment (each +0.5)
 */
function computeConceptDensity(stop: PlannedStop): number {
  const text = [
    stop.exhibit.description || "",
    stop.exhibit.significance || "",
    stop.exhibit.visualDetails || "",
    stop.exhibit.period || "",
  ].join(" ");

  // Count jargon matches
  const matches = text.match(CONCEPT_HEAVY_TERMS);
  const jargonCount = matches ? matches.length : 0;

  let density = 1; // base

  // Jargon contribution
  if (jargonCount >= 5) density += 2;
  else if (jargonCount >= 3) density += 1.5;
  else if (jargonCount >= 1) density += 0.5;

  // Narrative role
  if (stop.narrativeRole === "deep-dive") density += 1;
  if (stop.narrativeRole === "contrast") density += 0.5;
  if (stop.narrativeRole === "orientation") density -= 0.5;
  if (stop.narrativeRole === "cooldown") density -= 0.5;

  // Rhythm profile
  if (stop.rhythmProfile === "immersive") density += 0.5;
  if (stop.rhythmProfile === "quick-hit") density -= 0.5;

  // Emotional intent
  if (stop.emotionalIntent === "reflection" || stop.emotionalIntent === "tension") density += 0.5;
  if (stop.emotionalIntent === "humor") density -= 0.5;

  // Optional features adding complexity
  if (stop.microStory) density += 0.5;
  if (stop.inflectionMoment) density += 0.5;

  return Math.max(1, Math.min(5, Math.round(density)));
}

/**
 * Generate a CognitiveLoadProfile for a stop.
 */
function generateCognitiveLoadProfile(
  stop: PlannedStop,
  stopIndex: number,
): CognitiveLoadProfile {
  const density = computeConceptDensity(stop);

  // Determine adjustments
  const adjustments: CognitiveAdjustment[] = [];
  if (density >= 4) {
    adjustments.push("reduce-terminology", "increase-metaphor");
  }
  if (density >= 3) {
    adjustments.push("shorten-sentences");
  }
  if (density >= 4) {
    adjustments.push("slow-pacing");
  }
  if (density >= 3 && !adjustments.includes("increase-metaphor")) {
    adjustments.push("increase-metaphor");
  }
  if (density >= 2 && stop.rhythmProfile === "immersive") {
    if (!adjustments.includes("add-visual-anchor")) adjustments.push("add-visual-anchor");
  }

  // Metaphor suggestion (required for density ≥ 3)
  let metaphorSuggestion: string | undefined;
  if (density >= 3) {
    const text = [
      stop.exhibit.description || "",
      stop.exhibit.significance || "",
      stop.exhibit.title || "",
    ].join(" ");
    const match = METAPHOR_TEMPLATES.find(t => t.pattern.test(text));
    if (match) {
      metaphorSuggestion = match.metaphors[stopIndex % match.metaphors.length];
    } else {
      metaphorSuggestion = METAPHOR_FALLBACKS[stopIndex % METAPHOR_FALLBACKS.length];
    }
  }

  // Density reason
  const reasonPool = DENSITY_REASONS[density] || DENSITY_REASONS[3];
  const densityReason = reasonPool[stopIndex % reasonPool.length];

  return {
    conceptDensity: density,
    adjustments,
    metaphorSuggestion,
    densityReason,
  };
}

// =============================================================================
// IMAGINATION PROMPTS — Brief invitations to imagine
// =============================================================================

/**
 * Content-aware prompt templates keyed by exhibit content.
 * Each entry carries a kind and prompt options.
 */
const IMAGINATION_TEMPLATES: { pattern: RegExp; kind: ImaginationKind; prompts: string[] }[] = [
  // Sound prompts
  {
    pattern: /battle|war|soldier|sword|cannon|siege/i,
    kind: "sound",
    prompts: [
      "Imagine the sound that filled this scene — steel, shouting, the ground shaking.",
      "For a moment, hear the noise this painting silences.",
      "Listen — imagine what this silence replaced.",
    ],
  },
  {
    pattern: /music|instrument|concert|violin|piano|organ|choir|sing/i,
    kind: "sound",
    prompts: [
      "Imagine the music that filled the room this captures.",
      "For a moment, hear what this painting is trying to play.",
      "Listen — the sound this image makes is still here if you let it.",
    ],
  },
  {
    pattern: /market|crowd|street|festival|feast|celebration/i,
    kind: "sound",
    prompts: [
      "Imagine the noise — voices, laughter, bargaining, life.",
      "For a moment, hear the crowd this scene holds still.",
      "Picture the sound: dozens of conversations layered on top of each other.",
    ],
  },
  {
    pattern: /landscape|sea|ocean|river|storm|rain|wind|forest|garden/i,
    kind: "sound",
    prompts: [
      "Imagine the sound of this place — water, wind, birdsong, silence.",
      "For a moment, hear what the painter heard standing here.",
      "Listen — imagine the wind moving through this scene.",
    ],
  },
  // Past-scene prompts
  {
    pattern: /portrait|face|person|figure|man|woman|child|family/i,
    kind: "past-scene",
    prompts: [
      "Picture the moment just before this — someone arranging their collar, taking a breath.",
      "Imagine walking into the room where this person sat. What does it smell like?",
      "For a moment, picture the life that continued after the sitting ended.",
    ],
  },
  {
    pattern: /ruin|ancient|temple|tomb|archaeological|fragment/i,
    kind: "past-scene",
    prompts: [
      "Picture this when it was whole — painted, crowded, alive.",
      "Imagine the last person who saw this intact. What were they thinking?",
      "For a moment, see the building this fragment belonged to — complete, sunlit, used.",
    ],
  },
  {
    pattern: /studio|artist|workshop|palette|easel|sketch/i,
    kind: "past-scene",
    prompts: [
      "Picture the studio — the mess, the light, the smell of turpentine.",
      "Imagine the artist stepping back from this, squinting, deciding it was done.",
      "For a moment, see the hand that made this, pausing mid-stroke.",
    ],
  },
  // Human-moment prompts
  {
    pattern: /sacred|prayer|church|altar|devotion|faith|worship/i,
    kind: "human-moment",
    prompts: [
      "Feel what it was like to kneel before this — not as art, but as faith.",
      "Imagine the moment someone looked at this and believed it could save them.",
      "For a moment, feel the weight of prayer this object carried.",
    ],
  },
  {
    pattern: /death|mourning|grief|loss|farewell|memorial/i,
    kind: "human-moment",
    prompts: [
      "Feel what it was like to stand here in grief, looking for comfort in beauty.",
      "Imagine the person who commissioned this — what loss drove them here.",
      "For a moment, feel the silence that surrounded this when it mattered most.",
    ],
  },
  {
    pattern: /love|marriage|wedding|couple|embrace|kiss/i,
    kind: "human-moment",
    prompts: [
      "Feel the tenderness this captures — real people, a real moment.",
      "Imagine the warmth between these two. It existed once, exactly like this.",
      "For a moment, feel what it was like to be held the way this painting holds its subjects.",
    ],
  },
];

const IMAGINATION_FALLBACKS: { kind: ImaginationKind; prompts: string[] }[] = [
  {
    kind: "sound",
    prompts: [
      "Imagine the sound this room held when this was first displayed.",
      "For a moment, hear the silence between the artist's brushstrokes.",
      "Listen — picture the quiet footsteps of someone seeing this for the first time.",
    ],
  },
  {
    kind: "past-scene",
    prompts: [
      "Picture the moment this left the artist's hands for the last time.",
      "Imagine the room this was made for — the light, the walls, the audience.",
      "For a moment, see the journey this object took to end up here, in front of you.",
    ],
  },
  {
    kind: "human-moment",
    prompts: [
      "Feel what it was like to make something this beautiful with only your hands.",
      "Imagine the pride — or doubt — the maker felt standing where you're standing now.",
      "For a moment, feel the human intention behind every choice in this object.",
    ],
  },
];

/**
 * Select which stops should receive an imagination prompt.
 *
 * Strategy:
 *   - Score each stop by content-match richness, narrative role
 *     (deep-dive, contrast, emotional-peak preferred), emotional
 *     intent (awe, intimacy, reflection preferred), and act position.
 *   - Pick 2–3 stops, ensuring no consecutive.
 *   - Rotate kinds so the tour uses at least 2 distinct kinds.
 *   - Avoid stops already carrying attention resets (don't overload
 *     breathing-room stops).
 */
function selectImaginationSlots(
  stops: PlannedStop[],
): { idx: number; kind: ImaginationKind }[] {
  if (stops.length < 3) return [];

  const candidates: { idx: number; score: number; matchedKind: ImaginationKind | null }[] = [];

  for (let i = 0; i < stops.length; i++) {
    const s = stops[i];
    const text = [
      s.exhibit.title || "",
      s.exhibit.description || "",
      s.exhibit.significance || "",
      s.exhibit.medium || "",
      s.exhibit.objectType || "",
      s.exhibit.culture || "",
    ].join(" ");

    let score = 0;
    let matchedKind: ImaginationKind | null = null;

    // Template match
    const match = IMAGINATION_TEMPLATES.find(t => t.pattern.test(text));
    if (match) {
      score += 3;
      matchedKind = match.kind;
    }

    // Role bonus
    if (s.narrativeRole === "deep-dive" || s.narrativeRole === "emotional-peak") score += 2;
    if (s.narrativeRole === "contrast") score += 1;

    // Emotional intent bonus
    if (s.emotionalIntent === "awe" || s.emotionalIntent === "intimacy") score += 2;
    if (s.emotionalIntent === "reflection") score += 1;

    // Penalty: attention reset stops shouldn't also prompt imagination
    if (s.attentionReset) score -= 3;

    // Penalty: first and last stops (orientation/cooldown)
    if (i === 0 || i === stops.length - 1) score -= 2;

    candidates.push({ idx: i, score, matchedKind });
  }

  candidates.sort((a, b) => b.score - a.score);

  // Pick 2–3, no consecutive, rotate kinds
  const selected: { idx: number; kind: ImaginationKind }[] = [];
  const usedIndices = new Set<number>();
  const kindsUsed = new Set<ImaginationKind>();
  const targetCount = stops.length >= 6 ? 3 : 2;

  for (const c of candidates) {
    if (selected.length >= targetCount) break;
    if (usedIndices.has(c.idx - 1) || usedIndices.has(c.idx + 1)) continue;

    // Determine kind — prefer matched, else rotate to unused kind
    let kind = c.matchedKind;
    if (!kind || kindsUsed.size < 2) {
      // Try to diversify
      const unused = IMAGINATION_KINDS.filter(k => !kindsUsed.has(k));
      if (unused.length > 0 && (kindsUsed.has(kind!) || !kind)) {
        kind = unused[c.idx % unused.length];
      }
    }
    if (!kind) kind = IMAGINATION_KINDS[c.idx % IMAGINATION_KINDS.length];

    selected.push({ idx: c.idx, kind });
    usedIndices.add(c.idx);
    kindsUsed.add(kind);
  }

  return selected;
}

/**
 * Generate an ImaginationPrompt for a stop.
 */
function generateImaginationPrompt(
  exhibit: ExhibitData,
  stopIndex: number,
  kind: ImaginationKind,
): ImaginationPrompt {
  const text = [
    exhibit.title || "",
    exhibit.description || "",
    exhibit.significance || "",
    exhibit.medium || "",
    exhibit.objectType || "",
  ].join(" ");

  // Try content-aware template for the given kind
  const match = IMAGINATION_TEMPLATES.find(t => t.pattern.test(text) && t.kind === kind);
  let spokenPrompt: string;

  if (match) {
    spokenPrompt = match.prompts[stopIndex % match.prompts.length];
  } else {
    const fb = IMAGINATION_FALLBACKS.find(f => f.kind === kind)!;
    spokenPrompt = fb.prompts[stopIndex % fb.prompts.length];
  }

  // Narrative connection
  const CONNECTION_TEMPLATES: Record<ImaginationKind, string[]> = {
    sound: [
      "Sound completes the scene the eye alone cannot — it adds dimension to a flat image.",
      "Imagining sound activates a different part of attention, deepening the visitor's engagement.",
      "The absent sound is part of the story this object tells — inviting it back makes the narrative whole.",
    ],
    "past-scene": [
      "Picturing the original context transforms the object from artefact to lived experience.",
      "The past scene gives the visitor ownership of the narrative — they build the world around the object.",
      "Imagining the scene before or after this moment extends the story beyond the frame.",
    ],
    "human-moment": [
      "Feeling the human moment behind the object creates empathy that facts alone cannot.",
      "The human moment collapses the distance between then and now — the visitor becomes a witness.",
      "Imagining the maker or subject as a person, not a name, makes the art personal.",
    ],
  };

  const narrativeConnection = CONNECTION_TEMPLATES[kind][stopIndex % CONNECTION_TEMPLATES[kind].length];

  return { kind, spokenPrompt, narrativeConnection };
}

// =============================================================================
// TEMPORAL IMMEDIACY — Present-moment framing
// =============================================================================

/**
 * Content-aware spoken framings.
 * Each entry has a pattern that matches exhibit text and a set of
 * spoken lines that connect exhibit + now + visitor.
 */
const IMMEDIACY_SPOKEN_TEMPLATES: { pattern: RegExp; anchor: ImmediacyAnchor; lines: string[] }[] = [
  {
    pattern: /power|authority|ruler|king|queen|empire|political|govern/i,
    anchor: "cultural-moment",
    lines: [
      "You're seeing this at a moment when the question of who holds power is being asked all over again.",
      "Right now, as you stand here, this painting's argument about authority is happening in real time, on every screen you own.",
      "Today, this image of power reads differently than it did a decade ago — and you're standing in front of it at exactly the right moment to feel that shift.",
    ],
  },
  {
    pattern: /identity|self|portrait|face|human|individual/i,
    anchor: "personal-now",
    lines: [
      "You're seeing this face at a moment when the question of identity has never been more complicated — or more personal.",
      "Standing here today, your own sense of self meets theirs. That collision is the whole point.",
      "Right now, in this room, you and this portrait are having a conversation about what it means to be seen.",
    ],
  },
  {
    // NOTE: Do NOT assume the current season matches the painting's season.
    // A winter visitor seeing a summer landscape would find "the light outside
    // is doing something similar" to be false.  Keep the framing season-neutral.
    pattern: /nature|landscape|garden|tree|water|sky|season/i,
    anchor: "seasonal",
    lines: [
      "You're seeing this landscape in a controlled gallery — but its power comes from the fact that the world outside still looks like this somewhere, right now.",
      "Standing here, think about the last time you noticed light like this in real life. That connection between your experience and the artist's eye — that's the whole point.",
      "This artist froze a moment of nature. But nature keeps going. Whatever's happening outside right now is its own version of this painting.",
    ],
  },
  {
    pattern: /war|conflict|peace|soldier|battle|revolution/i,
    anchor: "contemporary-echo",
    lines: [
      "You're seeing this at a moment when the same argument is still being fought — just on different ground.",
      "Today this isn't history. As you stand here, the echoes of this conflict are alive in the morning news.",
      "Right now, this image of struggle is not a relic. It's a mirror. And you're standing close enough to see your own reflection.",
    ],
  },
  {
    pattern: /innovation|science|machine|technology|progress|invent/i,
    anchor: "contemporary-echo",
    lines: [
      "You're seeing this at a moment when the pace of invention makes this object feel both ancient and prophetic.",
      "Today, standing here, you're watching an old argument about progress play out in a world that moves faster than this artist could have imagined.",
      "Right now, the tension between human craft and machine precision that this object embodies is the defining question of your generation.",
    ],
  },
  {
    pattern: /sacred|religious|spiritual|faith|ritual|prayer|church|temple/i,
    anchor: "personal-now",
    lines: [
      "You're standing here at a moment when questions of faith are as unsettled as they were when this was made.",
      "Right now, in this secular space, this sacred object asks you the same question it asked its original audience: what do you believe?",
      "Today, your presence in front of this is its own kind of pilgrimage — whether you intended it or not.",
    ],
  },
  {
    pattern: /woman|gender|feminine|masculine|body|nude/i,
    anchor: "cultural-moment",
    lines: [
      "You're seeing this at a moment when how we look at bodies — and who gets to look — is being rewritten.",
      "Today, standing here, the gaze this painting assumes has become the very thing we're questioning. That makes your presence political.",
      "Right now, this image means something different than it did even five years ago. You're seeing it at a turning point.",
    ],
  },
];

const IMMEDIACY_FALLBACK_LINES: { anchor: ImmediacyAnchor; lines: string[] }[] = [
  {
    anchor: "personal-now",
    lines: [
      "You're seeing this at a moment that will never repeat — this exact light, this exact crowd, this exact version of you.",
      "Right now, your presence changes this room. The object doesn't know you're here, but the experience is entirely yours.",
      "Today, in this moment, you and this object are sharing the same space for what might be the only time.",
    ],
  },
  {
    anchor: "contemporary-echo",
    lines: [
      "You're seeing this at a moment when its questions feel more urgent than they have in decades.",
      "Right now, what this object says about the human condition is not abstract — it's your daily life.",
      "Today, standing here, the distance between then and now collapses. This isn't history. It's a conversation.",
    ],
  },
];

/**
 * Select which stops should receive a temporal immediacy moment.
 *
 * Strategy:
 *   - Score each stop by content richness (how well it matches templates),
 *     narrative role (synthesis, deep-dive, emotional-peak preferred),
 *     and act position (Act 2 or 3 preferred).
 *   - Select 1–2 stops, ensuring at least 1.
 *   - Prefer stops that aren't already carrying heavy optional features
 *     (micro story, inflection moment) to avoid overloading.
 */
function selectTemporalImmediacySlots(stops: PlannedStop[]): number[] {
  if (stops.length < 2) return stops.length === 1 ? [0] : [];

  const candidates: { idx: number; score: number }[] = [];

  for (let i = 0; i < stops.length; i++) {
    const s = stops[i];
    const text = [
      s.exhibit.title || "",
      s.exhibit.description || "",
      s.exhibit.significance || "",
      s.exhibit.period || "",
      s.exhibit.culture || "",
    ].join(" ");

    let score = 0;

    // Template match bonus
    if (IMMEDIACY_SPOKEN_TEMPLATES.some(t => t.pattern.test(text))) score += 3;

    // Role preference
    if (s.narrativeRole === "synthesis" || s.narrativeRole === "deep-dive") score += 2;
    if (s.narrativeRole === "emotional-peak") score += 1;

    // Act preference (later acts feel more earned)
    if (s.tourAct === 3) score += 2;
    if (s.tourAct === 2) score += 1;

    // Emotional intent bonus (reflection, awe pair well with immediacy)
    if (s.emotionalIntent === "reflection" || s.emotionalIntent === "awe") score += 1;

    // Penalty if already carrying micro story or inflection moment
    if (s.microStory) score -= 1;
    if (s.inflectionMoment) score -= 1;

    candidates.push({ idx: i, score });
  }

  candidates.sort((a, b) => b.score - a.score);

  // Pick 1–2 best, non-consecutive
  const selected: number[] = [];
  for (const c of candidates) {
    if (selected.some(s => Math.abs(s - c.idx) <= 1)) continue;
    selected.push(c.idx);
    if (selected.length >= 2) break;
  }

  // Ensure at least 1
  if (selected.length === 0 && stops.length > 0) {
    // Last resort: middle stop
    selected.push(Math.floor(stops.length / 2));
  }

  return selected;
}

/**
 * Generate a TemporalImmediacy for a stop.
 */
function generateTemporalImmediacy(
  exhibit: ExhibitData,
  stopIndex: number,
): TemporalImmediacy {
  const text = [
    exhibit.title || "",
    exhibit.description || "",
    exhibit.significance || "",
    exhibit.period || "",
    exhibit.culture || "",
    exhibit.objectType || "",
  ].join(" ");

  // Try content-aware template
  const match = IMMEDIACY_SPOKEN_TEMPLATES.find(t => t.pattern.test(text));
  let anchor: ImmediacyAnchor;
  let spokenFraming: string;

  if (match) {
    anchor = match.anchor;
    spokenFraming = match.lines[stopIndex % match.lines.length];
  } else {
    const fb = IMMEDIACY_FALLBACK_LINES[stopIndex % IMMEDIACY_FALLBACK_LINES.length];
    anchor = fb.anchor;
    spokenFraming = fb.lines[stopIndex % fb.lines.length];
  }

  // exhibitToNowConnection — explain the bridge
  const exhibitToNowConnection =
    match
      ? `The exhibit's theme (${match.pattern.source.split("|").slice(0, 2).join("/")}) resonates with ongoing cultural conversations, creating a natural bridge to the present.`
      : `The exhibit's subject matter carries forward into the visitor's lived experience, creating temporal resonance even without explicit current-event alignment.`;

  // visitorPresenceReason — why being HERE NOW matters
  const PRESENCE_REASONS: string[] = [
    "The visitor's physical presence completes the circuit — the object was made to be seen, and this moment is the latest instance of that intention.",
    "Standing in front of this work at this particular point in time gives the visitor a unique interpretive lens no previous audience had.",
    "The visitor brings their own context — their news cycle, their worries, their generation — and that context changes what the object means.",
    "Being here now means the visitor isn't reading about this work; they're experiencing it in real space and time, which is irreducible.",
  ];

  return {
    anchor,
    spokenFraming,
    exhibitToNowConnection,
    visitorPresenceReason: PRESENCE_REASONS[stopIndex % PRESENCE_REASONS.length],
  };
}

// =============================================================================
// GUIDE CONFIDENCE — Calibrated certainty per stop
// =============================================================================

/**
 * Tone markers for SSML / prosody, keyed by confidence level.
 */
const CONFIDENCE_TONE_MARKERS: Record<ConfidenceLevel, string[]> = {
  definitive: [
    "steady, authoritative, clear diction",
    "firm pace, grounded delivery, no hesitation",
    "even cadence, matter-of-fact warmth",
  ],
  confident: [
    "warm authority, measured pace",
    "assured but conversational, slight smile in voice",
    "knowledgeable and relaxed, clear enunciation",
  ],
  measured: [
    "thoughtful pacing, slight pauses for emphasis",
    "considered, as if weighing words carefully",
    "reflective delivery, balancing assertion with openness",
  ],
  speculative: [
    "slower, softer, invitational tone",
    "exploratory cadence, gentle uncertainty",
    "lighter touch, as if thinking aloud",
  ],
  open: [
    "quiet, almost confiding, leaving space for silence",
    "soft and wondering, deliberately unresolved",
    "unhurried, open-ended phrasing, trailing off gently",
  ],
};

/**
 * Hedging phrases for low-confidence stops (speculative / open).
 */
const SPOKEN_HEDGE_TEMPLATES: Record<"speculative" | "open", string[]> = {
  speculative: [
    "One reading of this suggests…",
    "It's hard to say for certain, but…",
    "Scholars have debated this, and one possibility is…",
    "The evidence is thin here, but what's compelling is…",
    "We can't be sure, but there's a persuasive case that…",
    "This is interpretation, not fact — but it's worth considering…",
  ],
  open: [
    "I don't think there's one answer here.",
    "What you see might be different from what I see — and that's the point.",
    "The honest answer is: nobody knows for sure.",
    "This is one of those moments where the question matters more than the answer.",
    "I'll give you my reading, but yours is equally valid.",
    "The meaning here is genuinely open — that's not a cop-out, it's the truth.",
  ],
};

/**
 * Calibration reason templates.
 */
const CALIBRATION_REASON_TEMPLATES: Record<ConfidenceLevel, string[]> = {
  definitive: [
    "Museum-verified provenance and established scholarly consensus support full authority.",
    "Well-documented attribution and dating; the guide can state facts with certainty.",
    "Primary-source data from museum records — no hedging needed.",
  ],
  confident: [
    "Strong sourcing with minor gaps; the guide is authoritative but leaves room for nuance.",
    "Well-sourced content, though some interpretive elements warrant a slightly softer tone.",
    "Reliable provenance supports confident delivery with occasional qualification.",
  ],
  measured: [
    "Mix of fact and interpretation; the guide balances assertion with thoughtfulness.",
    "Emotional intent calls for reflective delivery that tempers academic certainty.",
    "Content is partly interpretive — measured tone respects the visitor's intelligence.",
  ],
  speculative: [
    "Limited provenance or contested scholarship — the guide should signal uncertainty honestly.",
    "Emotional intent (intimacy/reflection) plus thin sourcing warrant a speculative register.",
    "The interpretive layer here is strong; facts are sparse. Hedging is appropriate.",
  ],
  open: [
    "Deliberately ambiguous content — the guide invites the visitor to form their own reading.",
    "Emotional intent and narrative role call for open-ended exploration, not assertion.",
    "This stop is about the question, not the answer. Open confidence is the right register.",
  ],
};

/**
 * Determine the appropriate confidence level for a stop.
 *
 * Two axes:
 *   1. Scholarship certainty: derived from data provenance + exhibit confidence score.
 *   2. Emotional softness: derived from emotional intent.
 *
 * The final level is the LOWER of the two axes — e.g., a museum-verified
 * fact with an "intimacy" intent becomes "measured" (softer for emotion),
 * not "definitive".
 */
function determineConfidenceLevel(
  provenanceType: string,
  exhibitConfidence: number,
  emotionalIntent: EmotionalIntent,
  narrativeRole: NarrativeRole,
): ConfidenceLevel {
  // Axis 1: Scholarship certainty
  let scholarshipLevel: ConfidenceLevel;
  if (provenanceType === "museum-verified" && exhibitConfidence >= 0.8) {
    scholarshipLevel = "definitive";
  } else if (provenanceType === "museum-verified" || exhibitConfidence >= 0.7) {
    scholarshipLevel = "confident";
  } else if (provenanceType === "web-sourced" && exhibitConfidence >= 0.5) {
    scholarshipLevel = "measured";
  } else if (exhibitConfidence >= 0.3) {
    scholarshipLevel = "speculative";
  } else {
    scholarshipLevel = "open";
  }

  // Axis 2: Emotional softness
  let emotionalLevel: ConfidenceLevel;
  switch (emotionalIntent) {
    case "awe":
    case "tension":
      emotionalLevel = "confident"; // strong emotions still need authority
      break;
    case "curiosity":
    case "humor":
      emotionalLevel = "confident"; // playful but grounded
      break;
    case "discomfort":
      emotionalLevel = "measured"; // sensitive topics need care
      break;
    case "intimacy":
      emotionalLevel = "measured"; // personal moments need softness
      break;
    case "reflection":
      emotionalLevel = "speculative"; // invitational, open-ended
      break;
    default:
      emotionalLevel = "measured";
  }

  // Narrative role adjustments
  if (narrativeRole === "orientation" || narrativeRole === "synthesis") {
    // These roles need grounding — nudge up if emotional axis pulled too low
    if (emotionalLevel === "speculative" || emotionalLevel === "open") {
      emotionalLevel = "measured";
    }
  }

  // Take the lower of the two axes
  const LEVEL_ORDER: ConfidenceLevel[] = ["definitive", "confident", "measured", "speculative", "open"];
  const scholarshipIdx = LEVEL_ORDER.indexOf(scholarshipLevel);
  const emotionalIdx = LEVEL_ORDER.indexOf(emotionalLevel);
  return LEVEL_ORDER[Math.max(scholarshipIdx, emotionalIdx)]; // higher index = lower confidence
}

/**
 * Generate a GuideConfidence for a stop.
 */
function generateGuideConfidence(
  exhibit: ExhibitData,
  emotionalIntent: EmotionalIntent,
  narrativeRole: NarrativeRole,
  stopIndex: number,
): GuideConfidence {
  const provenanceType = exhibit.dataSource === "museum-api" ? "museum-verified"
    : exhibit.dataSource === "iiif" ? "web-sourced"
    : "general-context";

  const confidenceLevel = determineConfidenceLevel(
    provenanceType, exhibit.confidence, emotionalIntent, narrativeRole,
  );

  // Tone marker
  const tonePool = CONFIDENCE_TONE_MARKERS[confidenceLevel];
  const toneMarker = tonePool[stopIndex % tonePool.length];

  // Spoken hedge (only for speculative / open)
  let spokenHedge: string | undefined;
  if (confidenceLevel === "speculative" || confidenceLevel === "open") {
    const hedgePool = SPOKEN_HEDGE_TEMPLATES[confidenceLevel];
    spokenHedge = hedgePool[stopIndex % hedgePool.length];
  }

  // Calibration reason
  const reasonPool = CALIBRATION_REASON_TEMPLATES[confidenceLevel];
  const calibrationReason = reasonPool[stopIndex % reasonPool.length];

  return {
    confidenceLevel,
    toneMarker,
    spokenHedge,
    calibrationReason,
  };
}

// =============================================================================
// ATTENTION RESET — Cognitive breathing room after dense stops
// =============================================================================

/**
 * Visual-only prompt templates — pure looking invitations, no analysis.
 * Keyed loosely by exhibit content.
 */
const VISUAL_PROMPT_TEMPLATES: { pattern: RegExp; prompts: string[] }[] = [
  {
    pattern: /paint|canvas|oil|watercolor|fresco/i,
    prompts: [
      "Just look at the surface for a moment. See the texture.",
      "Let your eyes rest on the colour. Nothing else matters right now.",
      "Follow one brushstroke from edge to edge. That's all.",
      "Look at the lightest part of the painting. Stay there a second.",
    ],
  },
  {
    pattern: /sculpt|marble|bronze|stone|carv/i,
    prompts: [
      "Look at the shadow this form casts. Just the shadow.",
      "Follow the curve with your eyes. Don't think — just trace.",
      "Notice where the light hits first. Stay with that.",
      "Look at the surface from this angle. See how it catches light.",
    ],
  },
  {
    pattern: /photograph|photo|print|lithograph/i,
    prompts: [
      "Look at the edges of the frame. What's almost out of view?",
      "Focus on the darkest area. Let your eyes adjust.",
      "Notice the grain. That's the texture of the moment.",
      "Just sit with the image. No reading, no labels. Just looking.",
    ],
  },
  {
    pattern: /textile|tapestry|fabric|weav/i,
    prompts: [
      "Look at the threads up close. Each one was a decision.",
      "Let your eyes follow the pattern without trying to decode it.",
      "Notice the colour changes in the weave. Just notice.",
      "Step close enough to see the individual threads. That's all.",
    ],
  },
];

const VISUAL_PROMPT_FALLBACK: string[] = [
  "Just look for a moment. No thinking — just seeing.",
  "Let your eyes rest on whatever catches them first.",
  "Take a breath and just observe. The details will come to you.",
  "Look at this the way a child would — with no agenda.",
  "Find one colour or shape that draws you. Stay with it.",
];

/**
 * Simple spoken templates — short sentences, everyday words, no jargon.
 */
const SIMPLE_SPOKEN_TEMPLATES: string[] = [
  "This one is quieter. Let it be quiet.",
  "Sometimes the simplest things say the most. This is one of those.",
  "Not every stop needs a lecture. This one just needs your eyes.",
  "Take a breath here. This room is gentler.",
  "This piece is straightforward. It doesn't need explaining — it needs seeing.",
  "After all that, here's something that speaks for itself.",
  "Let this one wash over you. It's not complicated. It's just honest.",
  "No history lesson here. Just a beautiful thing, simply made.",
  "This is the part where we slow down. Short sentences. Easy ideas.",
  "Your brain did a lot back there. Let this stop be easy.",
];

/**
 * Reset reason templates.
 */
const RESET_REASON_TEMPLATES: string[] = [
  "The previous stop was cognitively demanding — visitor needs lighter processing here.",
  "After an immersive deep-dive, the visitor's attention needs a visual palate cleanser.",
  "The preceding emotional peak required full engagement — this stop gives the brain rest.",
  "Dense content at the previous stop calls for simpler framing here.",
  "Heavy contextual load at the prior stop — reset with visual simplicity.",
];

/**
 * Determine which stops are "cognitively dense" — candidates for triggering
 * an attention reset at the FOLLOWING stop.
 *
 * A stop is dense if it has ANY of:
 *   - immersive rhythm profile
 *   - deep-dive or emotional-peak narrative role
 *   - high-intensity emotional intent (awe, tension, discomfort)
 *   - a micro story (adds narrative complexity)
 *   - an inflection moment (adds historical weight)
 */
function isDenseStop(stop: PlannedStop): boolean {
  if (stop.rhythmProfile === "immersive") return true;
  if (stop.narrativeRole === "deep-dive" || stop.narrativeRole === "emotional-peak") return true;
  if (stop.emotionalIntent === "awe" || stop.emotionalIntent === "tension" || stop.emotionalIntent === "discomfort") return true;
  if (stop.microStory) return true;
  if (stop.inflectionMoment) return true;
  return false;
}

/**
 * Select stops that should receive an attention reset.
 *
 * Strategy:
 *   - Walk through stops; when the PREVIOUS stop is dense, mark
 *     the current stop as a reset candidate.
 *   - Skip the first stop (nothing precedes it) and the last stop
 *     (cooldown handles its own energy).
 *   - Ensure ≥ 2 resets for tours ≥ 5 stops.
 *   - No consecutive resets.
 *   - Never place a reset on a stop that is itself an emotional-peak
 *     (would undercut the climax).
 */
function selectAttentionResetSlots(
  stops: PlannedStop[],
): { resetIndex: number; denseIndex: number }[] {
  if (stops.length < 4) return [];

  const candidates: { resetIndex: number; denseIndex: number; score: number }[] = [];

  for (let i = 1; i < stops.length - 1; i++) {
    const prev = stops[i - 1];
    const curr = stops[i];

    // Skip if current stop is itself an emotional-peak
    if (curr.narrativeRole === "emotional-peak") continue;

    if (isDenseStop(prev)) {
      // Score: how dense was the previous stop? (more triggers = higher need)
      let score = 0;
      if (prev.rhythmProfile === "immersive") score += 3;
      if (prev.narrativeRole === "deep-dive") score += 2;
      if (prev.narrativeRole === "emotional-peak") score += 3;
      if (prev.emotionalIntent === "awe" || prev.emotionalIntent === "tension") score += 2;
      if (prev.emotionalIntent === "discomfort") score += 2;
      if (prev.microStory) score += 1;
      if (prev.inflectionMoment) score += 1;
      candidates.push({ resetIndex: i, denseIndex: i - 1, score });
    }
  }

  // Sort by density score (highest need first)
  candidates.sort((a, b) => b.score - a.score);

  // Pick slots ensuring no consecutive resets
  const selected: { resetIndex: number; denseIndex: number }[] = [];
  const usedIndices = new Set<number>();

  for (const c of candidates) {
    // Check no adjacent reset already selected
    if (usedIndices.has(c.resetIndex - 1) || usedIndices.has(c.resetIndex + 1)) continue;
    selected.push({ resetIndex: c.resetIndex, denseIndex: c.denseIndex });
    usedIndices.add(c.resetIndex);
  }

  // If we have < 2 resets for a tour ≥ 5 stops, try to add more from
  // any non-dense-but-after-standard stops (lighter resets)
  if (stops.length >= 5 && selected.length < 2) {
    for (let i = 1; i < stops.length - 1; i++) {
      if (usedIndices.has(i)) continue;
      if (usedIndices.has(i - 1) || usedIndices.has(i + 1)) continue;
      if (stops[i].narrativeRole === "emotional-peak") continue;
      // Accept any stop whose predecessor is at least "standard" rhythm
      if (stops[i - 1].rhythmProfile !== "quick-hit") {
        selected.push({ resetIndex: i, denseIndex: i - 1 });
        usedIndices.add(i);
        if (selected.length >= 2) break;
      }
    }
  }

  return selected;
}

/**
 * Generate an AttentionReset for a stop.
 */
function generateAttentionReset(
  exhibit: ExhibitData,
  resetIndex: number,
  denseIndex: number,
): AttentionReset {
  const text = [
    exhibit.title || "",
    exhibit.medium || "",
    exhibit.description || "",
    exhibit.objectType || "",
  ].join(" ");

  // Visual prompt: content-aware, then fallback
  const matchedTemplate = VISUAL_PROMPT_TEMPLATES.find(t => t.pattern.test(text));
  const promptPool = matchedTemplate ? matchedTemplate.prompts : VISUAL_PROMPT_FALLBACK;
  const visualPrompt = promptPool[resetIndex % promptPool.length];

  // Simple spoken
  const simpleSpoken = SIMPLE_SPOKEN_TEMPLATES[resetIndex % SIMPLE_SPOKEN_TEMPLATES.length];

  // Reset reason
  const resetReason = RESET_REASON_TEMPLATES[denseIndex % RESET_REASON_TEMPLATES.length];

  return {
    visualPrompt,
    simpleSpoken,
    resetReason,
    precedingDenseStopIndex: denseIndex,
  };
}

// =============================================================================
// SPATIAL NARRATIVE — Space as a storytelling element
// =============================================================================

/**
 * Content-aware spoken integration templates.
 * Each entry pairs a spatial cue kind with spoken lines that weave
 * the spatial quality into narrative, not wayfinding.
 */
const SPATIAL_SPOKEN_TEMPLATES: Record<SpatialCueKind, string[]> = {
  "room-transition": [
    "We've crossed a threshold — and the mood shifts with it.",
    "Feel how the room changes. The story changes with it.",
    "Every doorway in a museum is a sentence break. This one is a new paragraph.",
    "We've just stepped into a different conversation.",
  ],
  "scale-shift": [
    "Notice the scale here — everything is suddenly larger, and so is the ambition.",
    "The size shifts. What was intimate is now monumental.",
    "We've gone from whisper-scale to something that demands you step back.",
    "This room opens up — and so does the idea.",
  ],
  "ceiling-height": [
    "Look up. The ceiling is telling you something — this space was built for weight.",
    "The ceiling drops here. The artist wanted you close, almost conspiratorial.",
    "There's a reason the vaults are this high. You're supposed to feel small.",
    "Low ceilings change the relationship. Suddenly it's just you and the work.",
  ],
  "openness": [
    "This gallery stretches wide. Let your eyes wander — that's the point.",
    "There's breathing room here. The curators wanted you to have distance.",
    "The openness is part of the experience. Space is the frame around everything.",
    "Wide rooms let big ideas sit without crowding each other.",
  ],
  "light-quality": [
    "Notice the light. It's doing half the storytelling.",
    "The light shifts here — warmer, more intimate. That's intentional.",
    "This dim corner isn't an accident. It asks you to lean in.",
    "Natural light floods this room. Everything looks alive, which is the point.",
  ],
  "enclosure": [
    "This small room holds you close. That's not claustrophobia — it's intimacy.",
    "The walls tighten around us. The work demands your full attention.",
    "Feel how enclosed this is. The curator is controlling your gaze.",
    "Tight spaces force concentration. Everything unnecessary falls away.",
  ],
  "threshold": [
    "Pause at this doorway. What's on the other side is a different world.",
    "This archway is a dividing line — between eras, between ideas.",
    "Stand at the threshold for a moment. Transitions deserve attention.",
    "Every passage between galleries is a chance to reset your eyes.",
  ],
  "proximity": [
    "Step closer. This was made to be seen from inches away.",
    "Stand back for a moment. Distance changes what this painting says.",
    "You're close enough to see the brushstrokes — and that changes everything.",
    "The distance between you and this object is part of the story.",
  ],
};

/**
 * Narrative purpose templates keyed by spatial cue kind.
 */
const SPATIAL_PURPOSE_TEMPLATES: Record<SpatialCueKind, string[]> = {
  "room-transition": [
    "The room change physically enacts the narrative shift — the visitor feels the pivot, not just hears it.",
    "Crossing into a new room resets attention and signals a new chapter in the story.",
    "The transition between rooms mirrors the transition between ideas in the narrative.",
  ],
  "scale-shift": [
    "The scale change amplifies the emotional register — what was personal becomes public.",
    "The shift in physical scale mirrors the shift in conceptual ambition at this stop.",
    "Scale becomes a metaphor for the artwork's aspirations.",
  ],
  "ceiling-height": [
    "Ceiling height controls the visitor's sense of self — tall ceilings diminish, low ceilings focus.",
    "The vertical space shapes whether the visitor feels awe or intimacy.",
    "The ceiling participates in the emotional texture of this stop.",
  ],
  "openness": [
    "The open gallery lets the eye roam, mirroring the exploratory quality of this part of the tour.",
    "Spaciousness gives the visitor room to process before the next idea arrives.",
    "The openness of the room acts as a visual palate cleanser between dense stops.",
  ],
  "light-quality": [
    "Light quality shapes mood before the guide speaks a word — it primes the emotional register.",
    "The lighting here does narrative work: it reveals or conceals depending on the story's needs.",
    "Natural vs. artificial light changes how the visitor reads the work — and the guide leverages that.",
  ],
  "enclosure": [
    "The enclosed space forces focus, eliminating peripheral distractions so the story can land.",
    "Physical tightness mirrors the emotional intensity of this stop's content.",
    "Enclosure creates a sense of being let in on a secret — a private viewing.",
  ],
  "threshold": [
    "Pausing at the threshold gives the visitor a moment of anticipation before the reveal.",
    "The physical passage becomes a narrative device — marking the turn between acts or themes.",
    "Thresholds are natural story beats; the guide uses this one to signal what's ahead.",
  ],
  "proximity": [
    "How close the visitor stands changes what they see — detail vs. composition, craft vs. meaning.",
    "The guide choreographs distance to control which layer of the work the visitor reads first.",
    "Proximity turns the visitor from observer into participant.",
  ],
};

/**
 * Transition-from-previous templates for when a spatial change
 * happens between stops.
 */
const SPATIAL_TRANSITION_TEMPLATES: string[] = [
  "We've moved from a large, open gallery into something more contained.",
  "The space tightens as we walk deeper. That's by design.",
  "Notice the shift — the ceiling is higher, the room brighter.",
  "We've left the intimate alcove and entered a space built for spectacle.",
  "The corridor narrows before opening up. The museum is pacing your experience.",
  "We're on a different floor now, and the whole atmosphere has changed.",
  "The lighting shifts as we move — warmer here, more personal.",
  "From grand hall to quiet corner. The story contracts.",
];

/**
 * Determine the best spatial cues for a stop based on context.
 *
 * Uses exhibit data (gallery, floor, dimensions), position in tour,
 * narrative role, and emotional intent to pick 1–2 relevant cues.
 */
function selectSpatialCues(
  exhibit: ExhibitData,
  stopIndex: number,
  totalStops: number,
  narrativeRole: NarrativeRole,
  emotionalIntent: EmotionalIntent,
  prevExhibit: ExhibitData | null,
): SpatialCueKind[] {
  const cues: SpatialCueKind[] = [];
  const text = [
    exhibit.galleryLocation || "",
    exhibit.description || "",
    exhibit.significance || "",
    exhibit.dimensions || "",
    exhibit.department || "",
  ].join(" ").toLowerCase();

  // Room transition: if gallery changed from previous stop
  if (prevExhibit && exhibit.galleryLocation !== prevExhibit.galleryLocation) {
    cues.push("room-transition");
  }
  // Or if we're at a threshold stop (first stop, orientation)
  if (stopIndex === 0 || narrativeRole === "orientation") {
    cues.push("threshold");
  }

  // Scale shift: large dimensions, monumental works, sculpture
  if (/monumental|large|huge|massive|colossal|grand|mural|tapestry/i.test(text) ||
      (exhibit.dimensions && parseLargestDimension(exhibit.dimensions) > 200)) {
    cues.push("scale-shift");
  }
  // Small intimate works
  if (/miniature|small|tiny|intimate|cabinet|jewel/i.test(text) ||
      (exhibit.dimensions && parseLargestDimension(exhibit.dimensions) < 30 && parseLargestDimension(exhibit.dimensions) > 0)) {
    cues.push("proximity");
  }

  // Ceiling / openness based on gallery hints
  if (/hall|atrium|vault|dome|grand|rotunda|nave/i.test(text)) {
    cues.push("ceiling-height");
  }
  if (/alcove|chamber|cabinet|corridor|niche/i.test(text)) {
    cues.push("enclosure");
  }

  // Light quality for emotional moments
  if (emotionalIntent === "awe" || emotionalIntent === "intimacy" || emotionalIntent === "reflection") {
    cues.push("light-quality");
  }

  // Openness for synthesis / cooldown
  if (narrativeRole === "synthesis" || narrativeRole === "cooldown") {
    cues.push("openness");
  }

  // Ensure at least one cue
  if (cues.length === 0) {
    // Default based on position in tour
    if (stopIndex < totalStops / 3) {
      cues.push("threshold");
    } else if (stopIndex < (2 * totalStops) / 3) {
      cues.push("scale-shift");
    } else {
      cues.push("openness");
    }
  }

  // Deduplicate and limit to 2
  return [...new Set(cues)].slice(0, 2);
}

/** Parse the largest dimension in cm from a dimension string like "200 x 150 cm" */
function parseLargestDimension(dimStr: string): number {
  const nums = dimStr.match(/[\d.]+/g);
  if (!nums) return 0;
  return Math.max(...nums.map(Number));
}

/**
 * Generate a SpatialNarrative for a stop.
 */
function generateSpatialNarrative(
  exhibit: ExhibitData,
  stopIndex: number,
  totalStops: number,
  narrativeRole: NarrativeRole,
  emotionalIntent: EmotionalIntent,
  prevExhibit: ExhibitData | null,
): SpatialNarrative {
  const cues = selectSpatialCues(exhibit, stopIndex, totalStops, narrativeRole, emotionalIntent, prevExhibit);
  const primaryCue = cues[0];

  // Pick spoken integration from template pool for the primary cue
  const spokenPool = SPATIAL_SPOKEN_TEMPLATES[primaryCue];
  const spokenIntegration = spokenPool[stopIndex % spokenPool.length];

  // Pick narrative purpose
  const purposePool = SPATIAL_PURPOSE_TEMPLATES[primaryCue];
  const narrativePurpose = purposePool[stopIndex % purposePool.length];

  // Transition from previous (only if gallery changed)
  let transitionFromPrevious: string | undefined;
  if (prevExhibit && exhibit.galleryLocation !== prevExhibit.galleryLocation) {
    transitionFromPrevious = SPATIAL_TRANSITION_TEMPLATES[
      stopIndex % SPATIAL_TRANSITION_TEMPLATES.length
    ];
  }

  return {
    cues,
    spokenIntegration,
    narrativePurpose,
    transitionFromPrevious,
  };
}

// =============================================================================
// UNRESOLVED THREAD — Productive ambiguity that extends beyond the tour
// =============================================================================

/**
 * Setup spoken lines — planted early, hinting the thread won't resolve.
 * Keyed by a rough thread-keyword category; fallback array at end.
 */
const UNRESOLVED_SETUP_TEMPLATES: { pattern: RegExp; lines: string[] }[] = [
  {
    pattern: /power|authority|ruler|empire|resistance/i,
    lines: [
      "We'll keep circling this question of power — but I'm warning you, it doesn't land neatly.",
      "There's a thread here about who holds power. It'll keep coming up. Don't expect a tidy answer.",
      "Pay attention to how power shifts as we walk. By the end, you'll see why the question stays open.",
    ],
  },
  {
    pattern: /identity|self|individual|human|portrait/i,
    lines: [
      "There's a question about identity running through everything we'll see. It doesn't resolve — and that's the point.",
      "We'll keep asking who these people were. But the truth is, we only ever get fragments.",
      "Hold onto this question of identity. It'll change shape as we go, but it won't disappear.",
    ],
  },
  {
    pattern: /beauty|truth|ideal|form|harmony/i,
    lines: [
      "We'll keep coming back to what beauty means here. I'll be honest — I still don't have one answer.",
      "There's a thread about beauty that's going to weave through today. It won't tie off cleanly.",
      "Notice how different each definition of beauty is. By the end, you'll see why the question outlasts every answer.",
    ],
  },
  {
    pattern: /innovation|tradition|break|revolution|change/i,
    lines: [
      "We're going to follow a thread about breaking rules. Spoiler: nobody agrees on where to draw the line.",
      "This tension between old and new will keep surfacing. Don't try to resolve it — just watch it evolve.",
      "The argument between tradition and innovation is alive in this room. It's still going, centuries later.",
    ],
  },
];

const UNRESOLVED_SETUP_FALLBACK: string[] = [
  "There's a thread running through what we'll see today. I want to be honest — it doesn't resolve.",
  "One question will keep surfacing. By the end, I won't have an answer. But you'll understand why.",
  "I'm going to plant a question early. Let it sit. We'll come back to it — but we won't solve it.",
];

/**
 * Ambiguity acknowledgment templates — delivered late in the tour.
 */
const AMBIGUITY_ACK_TEMPLATES: { pattern: RegExp; lines: string[] }[] = [
  {
    pattern: /power|authority/i,
    lines: [
      "We've been following this thread about power. The truth is, the question of who deserves it is still open — and honestly, I'm not sure anyone has a better answer than what these walls show.",
      "I said this wouldn't tie up neatly. The question of power remains unanswered — not because we failed, but because the question is bigger than any tour.",
    ],
  },
  {
    pattern: /identity|self|human/i,
    lines: [
      "We've been circling identity all tour. The honest answer is: we still don't know who these people fully were. And maybe that's the point — identity is always unfinished.",
      "That question about identity I planted earlier? It's still open. No one knows for certain, and I think that's what makes it worth carrying with you.",
    ],
  },
  {
    pattern: /beauty|truth/i,
    lines: [
      "We've followed beauty through every room. I still can't give you one definition. The truth is, every era rewrites the answer, and ours is no different.",
      "The thread about beauty? It remains unresolved. Honestly, I think it's supposed to. The question is the gift, not the answer.",
    ],
  },
  {
    pattern: /innovation|tradition/i,
    lines: [
      "That tension between old and new we've been tracking? It's still alive. No one knows where the line is — and honestly, I think that's what keeps art moving.",
      "I told you this thread wouldn't resolve. The argument between tradition and innovation is still open — and it's still productive. That's not a failure. That's how culture works.",
    ],
  },
];

const AMBIGUITY_ACK_FALLBACK: string[] = [
  "The thread I planted early on? It remains open. Honestly, I don't think it has a final answer — and I think that's what makes it worth thinking about after you leave.",
  "We followed this question all tour. I can't resolve it for you. No one can. But now you know why it matters — and that's more valuable than a neat answer.",
  "I promised you honesty. Here it is: this question is still open. It's bigger than this museum, bigger than any single visit. But now it's yours to carry.",
];

/**
 * Post-visit connection templates — explains how the unresolved thread
 * ties to the post-visit continuity.
 */
const POST_VISIT_CONNECTION_TEMPLATES: string[] = [
  "The unresolved thread becomes the visitor's personal question to sit with — the post-visit action gives it a concrete shape outside the museum.",
  "By leaving this thread open, the tour creates intellectual momentum that the post-visit action channels into reflection.",
  "The ambiguity isn't a gap — it's a bridge. The post-visit continuity picks up where the guide deliberately stopped.",
  "The unresolved question is what makes the post-visit action feel necessary rather than optional.",
];

/**
 * Select which story thread to leave unresolved and where to plant/acknowledge.
 *
 * Strategy:
 *   - Pick the thread that appears in the most stops (most woven in).
 *   - Setup stop = first stop where the thread is introduced (must be first half).
 *   - Acknowledge stop = last stop where the thread appears (must be second half).
 *   - If no thread spans both halves, pick the most frequent and use the
 *     closest valid indices.
 */
function selectUnresolvedThread(
  storyThreads: StoryThread[],
  stops: PlannedStop[],
  postVisitContinuity: PostVisitContinuity,
): UnresolvedThread | null {
  if (storyThreads.length === 0 || stops.length < 4) return null;

  const midpoint = Math.floor(stops.length / 2);

  // Count appearances per thread and track first/last stop indices
  const threadStats = new Map<string, { count: number; firstIdx: number; lastIdx: number; label: string }>();
  for (const t of storyThreads) {
    threadStats.set(t.id, { count: 0, firstIdx: stops.length, lastIdx: -1, label: t.label });
  }
  for (let i = 0; i < stops.length; i++) {
    for (const link of stops[i].storyThreadLinks) {
      const stat = threadStats.get(link.threadId);
      if (stat) {
        stat.count++;
        if (i < stat.firstIdx) stat.firstIdx = i;
        if (i > stat.lastIdx) stat.lastIdx = i;
      }
    }
  }

  // Rank threads by count (most woven in = best candidate for ambiguity)
  const ranked = [...threadStats.entries()]
    .filter(([, s]) => s.count >= 2)
    .sort((a, b) => b[1].count - a[1].count);

  if (ranked.length === 0) return null;

  // Pick the best thread that spans both halves
  let chosen = ranked.find(([, s]) => s.firstIdx <= midpoint && s.lastIdx >= midpoint);
  if (!chosen) chosen = ranked[0]; // fallback to most frequent

  const [threadId, stat] = chosen;
  const thread = storyThreads.find(t => t.id === threadId)!;
  const threadText = [thread.label, thread.description, ...thread.keywords].join(" ");

  // Setup stop: first occurrence, clamped to first half
  const setupStopIndex = Math.min(stat.firstIdx, midpoint);

  // Acknowledge stop: last occurrence, clamped to second half
  const acknowledgeStopIndex = Math.max(stat.lastIdx, midpoint);

  // Pick setup spoken
  const setupMatch = UNRESOLVED_SETUP_TEMPLATES.find(t => t.pattern.test(threadText));
  const setupPool = setupMatch ? setupMatch.lines : UNRESOLVED_SETUP_FALLBACK;
  const setupSpoken = setupPool[setupStopIndex % setupPool.length];

  // Pick acknowledgment spoken
  const ackMatch = AMBIGUITY_ACK_TEMPLATES.find(t => t.pattern.test(threadText));
  const ackPool = ackMatch ? ackMatch.lines : AMBIGUITY_ACK_FALLBACK;
  const ambiguityAcknowledgment = ackPool[acknowledgeStopIndex % ackPool.length];

  // Post-visit connection
  const postVisitConnection = POST_VISIT_CONNECTION_TEMPLATES[
    (threadId.length + stops.length) % POST_VISIT_CONNECTION_TEMPLATES.length
  ];

  return {
    threadId,
    threadLabel: stat.label,
    setupStopIndex,
    setupSpoken,
    acknowledgeStopIndex,
    ambiguityAcknowledgment,
    postVisitConnection,
  };
}

// =============================================================================
// MICRO STORIES — Short object-centered narratives with arc structure
// =============================================================================

/**
 * Content-aware micro-story templates.
 * Each entry matches exhibit text and produces a three-beat narrative.
 * Placeholders:
 *   {title}  — the exhibit title
 *   {artist} — the artist name (or "its creator")
 */
const MICRO_STORY_TEMPLATES: {
  pattern: RegExp;
  subject: MicroStorySubject;
  beginning: string;
  tension: string;
  resolution: string;
  objectConnection: string;
}[] = [
  // Portrait / person-focused
  // NOTE: These are GENERAL reflections about portrait-making, NOT claims about
  // the specific artwork. They must use language like "imagine", "often", "sometimes"
  // to avoid presenting fabricated drama as historical fact about THIS painting.
  {
    pattern: /\b(portrait|self-portrait|likeness|sitter|face|gaze)\b/i,
    subject: "person",
    beginning: "Imagine sitting for a portrait — holding still for hours, barely breathing.",
    tension: "Portrait sittings were often fraught. Subjects sometimes hated what the artist revealed about them.",
    resolution: "But the portraits that survived are the honest ones. And now it's looking at you.",
    objectConnection: "There's a silent negotiation between subject and artist in \"{title}\" — see if you can feel it.",
  },
  {
    pattern: /\b(commission|patron|court|king|queen|noble|duke|prince)\b/i,
    subject: "decision",
    beginning: "Commissioning art was a gamble — patrons chose artists the way we choose investments.",
    tension: "Sometimes the choice was controversial. Sometimes the artist delivered something the patron never expected.",
    resolution: "The commissions that survived are the ones where the gamble paid off.",
    objectConnection: "Think about the decision behind \"{title}\" — someone chose to make this happen.",
  },
  // Craft / technique
  // NOTE: "picked up the tool and hesitated" fabricates a specific moment.
  // Use reflective language about the general nature of irreversible craft decisions.
  {
    pattern: /\b(technique|brushstroke|chisel|carved|sculpted|cast|moulded|painted|pigment|colour|color|canvas)\b/i,
    subject: "moment",
    beginning: "Every mark in a work like this was irreversible — especially before modern materials.",
    tension: "One wrong stroke, one slip of the chisel, and months of work could be lost. There was no undo.",
    resolution: "What you see survived that process. Every visible mark was a commitment.",
    objectConnection: "Look closely at \"{title}\" — the confidence of those marks tells you something about the artist's skill.",
  },
  // War / conflict
  // NOTE: This template MUST NOT claim specific survival narratives for the artwork.
  // Many artworks did survive wars, but the specific story (burned building, market stall)
  // is FABRICATED unless verified. Use general reflection instead.
  {
    pattern: /\b(war|battle|soldier|conflict|siege|revolution|uprising|resistance)\b/i,
    subject: "moment",
    beginning: "Art made during conflict carries something extra — urgency, defiance, grief.",
    tension: "Many works from turbulent periods were lost, scattered, or hidden. Survival was never guaranteed.",
    resolution: "The ones that made it to museum walls did so through a chain of unlikely decisions.",
    objectConnection: "\"{title}\" exists in part because someone, at some point, decided it was worth saving.",
  },
  // Sacred / religious
  // NOTE: Do NOT fabricate specific apprentice/clergy conflict stories.
  // These are general reflections about the tension between religious commission and artistic vision.
  {
    pattern: /\b(sacred|divine|prayer|altar|chapel|saint|madonna|christ|temple|worship|reliquary)\b/i,
    subject: "person",
    beginning: "Sacred art was rarely free expression — it was made under rules, for a purpose.",
    tension: "But artists often pushed boundaries. The tension between what was asked for and what was created is part of what makes religious art alive.",
    resolution: "What you see is usually a negotiation — between faith and vision, tradition and individuality.",
    objectConnection: "Look at \"{title}\" and ask: where does the commission end and the artist begin?",
  },
  // Still life / everyday objects
  // NOTE: "Critics laughed" is a generalization. Some still life painters were highly respected.
  // Keep this as a reflective observation, not a specific historical claim.
  {
    pattern: /\b(still life|fruit|flower|table|domestic|everyday|kitchen|vase|bowl)\b/i,
    subject: "decision",
    beginning: "Painting ordinary things was itself a bold choice — a statement that everyday life deserved attention.",
    tension: "Still life was often dismissed as a lesser genre. Why paint fruit when you could paint gods?",
    resolution: "And yet — the fruit is gone, the table is dust, but the painting endures.",
    objectConnection: "\"{title}\" is proof that attention, not subject matter, creates lasting meaning.",
  },
  // Landscape / nature
  // NOTE: "went to this exact place" is fabricated for unknown artworks.
  // Use language that reflects the general practice of plein-air painting without
  // claiming specific actions about THIS artist and THIS painting.
  {
    pattern: /\b(landscape|mountain|river|sea|forest|sky|horizon|field|garden|nature)\b/i,
    subject: "moment",
    beginning: "Landscape painters often worked against the clock — natural light doesn't wait.",
    tension: "The moment they were trying to capture was always slipping away. The sky changed, the shadows moved.",
    resolution: "What you see is the artist's attempt to hold a fleeting instant still.",
    objectConnection: "\"{title}\" captures something that no longer exists — a specific quality of light, frozen in time.",
  },
];

/**
 * Fallback micro-story templates for exhibits that don't match any pattern.
 *
 * GROUNDING RULE: These fallbacks fire for ANY artwork, so they MUST NOT
 * assert specific biographical or historical facts.  They should invite
 * reflection and observation, not fabricate drama.
 */
const MICRO_STORY_FALLBACKS: {
  subject: MicroStorySubject;
  beginning: string;
  tension: string;
  resolution: string;
  objectConnection: string;
}[] = [
  {
    subject: "person",
    beginning: "Someone made this — a real person, with a life beyond this object.",
    tension: "We don't always know their full story. But we know they chose to make something that would outlast them.",
    resolution: "And here it is, still speaking — long after everything else about that life has faded.",
    objectConnection: "The hand behind \"{title}\" left something permanent. That's worth a moment of your attention.",
  },
  {
    subject: "decision",
    beginning: "Every work of art is the result of thousands of small decisions — and a few big ones.",
    tension: "At some point, a choice was made that could have gone differently.",
    resolution: "The version you're seeing is the one that survived. Other possibilities disappeared the moment the work was finished.",
    objectConnection: "\"{title}\" is one outcome among many that could have existed. This is the one we got.",
  },
  {
    subject: "moment",
    beginning: "There's usually a detail people miss — something small that changes how you see the whole work.",
    tension: "It's not always obvious. Sometimes you have to look past the main subject.",
    resolution: "When you find it, the piece shifts. It's like hearing a song you know and suddenly catching a lyric you missed.",
    objectConnection: "Spend an extra moment with \"{title}\" — see if something catches your eye that you didn't notice at first.",
  },
];

/**
 * Select which stops get a micro story (2–3).
 *
 * Strategy:
 *   - Prefer stops with rich exhibit data (long descriptions, artist info).
 *   - Prefer deep-dive, emotional-peak, or contrast roles.
 *   - Spread across acts (no two in the same act when possible).
 *   - Rotate subject types.
 *   - No two consecutive stops.
 */
function selectMicroStorySlots(
  stops: PlannedStop[],
): Set<number> {
  if (stops.length < 4) return new Set(); // too short

  // Score each stop
  const candidates: { index: number; score: number }[] = [];
  const PREFERRED_ROLES: NarrativeRole[] = ["deep-dive", "emotional-peak", "contrast"];

  for (let i = 0; i < stops.length; i++) {
    const s = stops[i];
    let score = 0;

    // Rich exhibit data
    const descLen = (s.exhibit.description || "").length;
    if (descLen > 200) score += 3;
    else if (descLen > 100) score += 1;

    // Artist info
    if (s.exhibit.artist && s.exhibit.artist.length > 3) score += 2;

    // Preferred roles
    if (PREFERRED_ROLES.includes(s.narrativeRole)) score += 3;

    // Prefer Act II (dramatic core)
    if (s.tourAct === 2) score += 2;
    else if (s.tourAct === 3) score += 1;

    // Emotional intensity helps
    if (s.emotionalIntent === "awe" || s.emotionalIntent === "tension" || s.emotionalIntent === "intimacy") score += 1;

    candidates.push({ index: i, score });
  }

  candidates.sort((a, b) => b.score - a.score);

  const slots = new Set<number>();
  const target = Math.min(3, Math.max(2, Math.floor(stops.length * 0.35)));
  const actsUsed = new Set<TourActNumber>();
  let lastIdx = -3;

  for (const cand of candidates) {
    if (slots.size >= target) break;
    if (cand.index - lastIdx < 2) continue; // no consecutive

    // Prefer spreading across acts
    const act = stops[cand.index].tourAct;
    if (actsUsed.has(act) && slots.size < target - 1) {
      // Skip if this act already has one and we're not at the last slot
      const remaining = candidates.filter(
        c => !slots.has(c.index) && c.index - lastIdx >= 2 && !actsUsed.has(stops[c.index].tourAct),
      );
      if (remaining.length > 0) continue;
    }

    slots.add(cand.index);
    actsUsed.add(act);
    lastIdx = cand.index;
  }

  return slots;
}

/**
 * Generate a MicroStory for a given stop.
 */
function generateMicroStory(
  exhibit: ExhibitData,
  stopIndex: number,
  subjectsUsed: Set<MicroStorySubject>,
): MicroStory {
  const text = [exhibit.title, exhibit.description, exhibit.significance, exhibit.artist]
    .filter(Boolean)
    .join(" ")
    .toLowerCase();

  // Try content-aware templates first
  let match = MICRO_STORY_TEMPLATES.find(t => t.pattern.test(text));

  // If the matched subject was already used and we have alternatives, try another
  if (match && subjectsUsed.has(match.subject) && subjectsUsed.size < 3) {
    const alt = MICRO_STORY_TEMPLATES.find(
      t => t.pattern.test(text) && !subjectsUsed.has(t.subject),
    );
    if (alt) match = alt;
  }

  let template: {
    subject: MicroStorySubject;
    beginning: string;
    tension: string;
    resolution: string;
    objectConnection: string;
  };

  if (match) {
    template = match;
  } else {
    // Fallback — pick one with an unused subject if possible
    const unused = MICRO_STORY_FALLBACKS.find(f => !subjectsUsed.has(f.subject));
    template = unused || MICRO_STORY_FALLBACKS[stopIndex % MICRO_STORY_FALLBACKS.length];
  }

  const artist = exhibit.artist || "its creator";
  const fill = (s: string) =>
    s.replace(/\{title\}/g, exhibit.title).replace(/\{artist\}/g, artist);

  subjectsUsed.add(template.subject);

  return {
    subject: template.subject,
    beginning: fill(template.beginning),
    tension: fill(template.tension),
    resolution: fill(template.resolution),
    objectConnection: fill(template.objectConnection),
  };
}

// =============================================================================
// CONTRAST STOPS — Less-famous works paired with famous counterparts
// =============================================================================

/**
 * Heuristic "fame score" for an exhibit.
 * Higher = more likely to be famous.  Uses multiple signals.
 */
function estimateFameScore(exhibit: ExhibitData): number {
  let score = 0;
  const text = [exhibit.description, exhibit.significance, exhibit.title]
    .filter(Boolean).join(" ").toLowerCase();

  // Well-known artist names (incomplete but practical)
  const FAMOUS_ARTISTS = /\b(rembrandt|vermeer|van gogh|monet|picasso|da vinci|michelangelo|raphael|caravaggio|renoir|cézanne|matisse|warhol|dalí|degas|rodin|turner|goya|velázquez|botticelli|titian|rubens|klimt|hokusai|dürer)\b/i;
  if (FAMOUS_ARTISTS.test(exhibit.artist || "")) score += 40;

  // Significance language that signals fame
  if (/\b(masterpiece|iconic|renowned|celebrated|landmark|famous|world-famous|best.known)\b/i.test(text)) score += 30;
  if (/\b(highlight|must.see|centerpiece|jewel|treasure)\b/i.test(text)) score += 20;

  // High confidence from museum API usually means well-documented = well-known
  if (exhibit.confidence >= 0.9) score += 10;

  return score;
}

/**
 * Why-famous templates (why the counterpart gets all the attention).
 */
const WHY_FAMOUS_TEMPLATES: string[] = [
  "Everyone flocks to \"{famous}\" — and for good reason. It's breathtaking.",
  "\"{famous}\" is the piece on every postcard, every guide book, every selfie.",
  "You've probably seen \"{famous}\" a hundred times before you walked in today.",
  "\"{famous}\" is the star of this gallery. It earns every bit of attention it gets.",
];

/**
 * What-fame-hides templates (what the famous piece's fame obscures).
 */
const WHAT_FAME_HIDES_TEMPLATES: string[] = [
  "But fame creates a blind spot. When everyone looks at \"{famous}\", nobody looks at what's beside it.",
  "The problem with celebrity is it swallows everything nearby. \"{famous}\" is so bright that the things around it go dark.",
  "Here's what fame hides: the conversation this piece is having with \"{famous}\" — a conversation most visitors never hear.",
  "When a piece becomes iconic, it stops being part of a story. It becomes the whole story. And that's what \"{famous}\" does — it erases context.",
];

/**
 * Why-this-matters templates (why the less-famous piece deserves attention).
 */
const WHY_THIS_MATTERS_TEMPLATES: string[] = [
  "This piece, right here, answers a question that \"{famous}\" only asks. Stand with it for a moment.",
  "What you're looking at was made in direct response to \"{famous}\". It's the reply nobody remembers.",
  "This is the piece the artist's students studied. Not \"{famous}\" — this one. Because this is where the technique lives.",
  "Without this work, \"{famous}\" wouldn't exist. It laid the groundwork that made the masterpiece possible.",
  "This piece does something \"{famous}\" can't: it's honest. No patron to impress, no reputation to maintain.",
];

/**
 * Identify which stops should be contrast stops (≥ 1 per tour).
 * Strategy: find the least-famous exhibit that has a famous neighbour
 * in the same tour.
 */
function identifyContrastStops(
  exhibits: ExhibitData[],
): { contrastIndex: number; famousIndex: number }[] {
  if (exhibits.length < 2) return [];

  // Score all exhibits
  const scores = exhibits.map(e => estimateFameScore(e));
  const maxScore = Math.max(...scores);
  const minScore = Math.min(...scores);

  // If all exhibits have similar fame, pick a sensible pair anyway
  if (maxScore - minScore < 10) {
    // Just pair the first and second
    return [{ contrastIndex: 1, famousIndex: 0 }];
  }

  // Find the most-famous exhibit
  const famousIndex = scores.indexOf(maxScore);

  // Find the least-famous that isn't the famous one
  let contrastIndex = -1;
  let lowestScore = Infinity;
  for (let i = 0; i < scores.length; i++) {
    if (i === famousIndex) continue;
    if (scores[i] < lowestScore) {
      lowestScore = scores[i];
      contrastIndex = i;
    }
  }

  if (contrastIndex === -1) return [];

  return [{ contrastIndex, famousIndex }];
}

/**
 * Generate a ContrastStop for a given exhibit, contrasted with a famous one.
 */
function generateContrastStop(
  lessFamousExhibit: ExhibitData,
  famousExhibit: ExhibitData,
  stopIndex: number,
): ContrastStop {
  const famous = famousExhibit.title || "the masterpiece nearby";
  const pick = (arr: string[]) => arr[(stopIndex * 7 + 5) % arr.length];

  const whyFamousGetsAttention = pick(WHY_FAMOUS_TEMPLATES).replace(/\{famous\}/g, famous);
  const whatFameHides = pick(WHAT_FAME_HIDES_TEMPLATES).replace(/\{famous\}/g, famous);
  const whyThisMatters = pick(WHY_THIS_MATTERS_TEMPLATES).replace(/\{famous\}/g, famous);

  const spokenText = `${whyFamousGetsAttention} ${whatFameHides} ${whyThisMatters}`;

  return {
    famousCounterpart: famous,
    whyFamousGetsAttention,
    whatFameHides,
    whyThisMatters,
    spokenText,
  };
}

// =============================================================================
// HIDDEN DETAIL MOMENTS — Things most visitors miss
// =============================================================================

/**
 * Detail categories with templates.
 * Placeholders: {title}, {artist}, {medium}, {detail}
 */
interface HiddenDetailTemplate {
  /** Regex to detect when this category applies (tested against exhibit text). */
  detector: RegExp;
  /** The hidden detail text. */
  details: string[];
  /** Why most people miss it. */
  overlooked: string[];
  /** Why it changes the meaning. */
  matters: string[];
}

const HIDDEN_DETAIL_TEMPLATES: HiddenDetailTemplate[] = [
  {
    detector: /\b(hand|finger|gesture|pointing|clasp|grip|fist|palm)\b/i,
    details: [
      "Look at the hand position — it's not accidental.",
      "Most people never notice the fingers here. One hand is open, the other clenched.",
      "There's a subtle gesture in the hands that changes the whole story.",
    ],
    overlooked: [
      "Your eye goes to the face first, so the hands disappear.",
      "It's positioned below your natural line of sight.",
      "The composition draws you to the centre, not the edges where the hands are.",
    ],
    matters: [
      "In this period, hand position was a coded language. This one signals power — or surrender.",
      "That gesture was the artist's signature way of saying something the patron didn't want spoken aloud.",
      "It connects this piece to a tradition most viewers don't know exists.",
    ],
  },
  {
    detector: /\b(eye|gaze|look|stare|glance|pupil)\b/i,
    details: [
      "Notice where the eyes are looking. Not at you — past you.",
      "The gaze here is deliberately off-centre. That's a choice.",
      "One eye is slightly different from the other. It's intentional.",
    ],
    overlooked: [
      "We're conditioned to meet the subject's eyes, not follow them.",
      "The scale makes it hard to read the direction of the gaze from where most people stand.",
      "Labels don't mention it, so nobody looks.",
    ],
    matters: [
      "The direction of the gaze tells you who has power in the scene.",
      "That subtle asymmetry was the artist's way of showing inner conflict.",
      "It changes whether you read the figure as confident or fearful.",
    ],
  },
  {
    detector: /\b(background|behind|distance|horizon|sky|landscape|window)\b/i,
    details: [
      "Forget the foreground for a moment. Look at what's happening in the background.",
      "There's an entire scene hidden in the distance that almost nobody notices.",
      "The background tells a different story from the foreground — and that's the point.",
    ],
    overlooked: [
      "The main subject dominates, so the background becomes wallpaper.",
      "It's painted in softer focus, which your brain reads as 'unimportant.'",
      "Museum lighting emphasises the centre, not the periphery.",
    ],
    matters: [
      "The background reveals what the artist really thought about the subject.",
      "It's a commentary hidden in plain sight — a subversive message the patron never caught.",
      "Without the background, you read this as a portrait. With it, it's a warning.",
    ],
  },
  {
    detector: /\b(colour|color|hue|pigment|paint|brushstroke|texture|surface)\b/i,
    details: [
      "Look at the colour near the edge. It's completely different from the centre.",
      "There's a brushstroke here that breaks the pattern. It's not a mistake.",
      "The surface texture changes in one section. Run your eye across it slowly.",
    ],
    overlooked: [
      "We look at colour globally, not locally. The edges disappear.",
      "Reproductions flatten the texture, so people never know to look for it in person.",
      "It's only visible from this angle. Stand two feet to the right and it vanishes.",
    ],
    matters: [
      "That shift in colour was the artist changing their mind mid-work. The hesitation is the story.",
      "It reveals a different hand — an apprentice, or a later restorer. The piece has layers of authorship.",
      "It's the moment the technique broke new ground. Art history pivots on details like this.",
    ],
  },
  {
    detector: /\b(inscription|text|letter|sign|symbol|mark|signature|stamp|seal)\b/i,
    details: [
      "There's an inscription most people never see. Look at the lower edge.",
      "Hidden in the composition is a symbol that changes everything.",
      "The signature isn't where you'd expect. It's embedded in the scene itself.",
    ],
    overlooked: [
      "It's tiny, and the label doesn't mention it.",
      "You'd need to crouch down to see it — and who does that in a museum?",
      "It blends into the composition so well it reads as decoration.",
    ],
    matters: [
      "It tells you who this was really made for — and it wasn't the public.",
      "That symbol was a message to a specific audience. You're now part of that audience.",
      "The hidden signature dates this piece decades earlier than anyone thought.",
    ],
  },
];

/**
 * Fallback templates when no specific detector matches.
 */
const HIDDEN_DETAIL_FALLBACK: HiddenDetailTemplate = {
  detector: /./,
  details: [
    "Most people never notice the small detail at the edge — but it changes everything.",
    "There's something here that almost every visitor walks past.",
    "Look closer at the bottom section. There's a detail hiding in plain sight.",
  ],
  overlooked: [
    "The main subject is so striking that peripheral details vanish.",
    "Museum fatigue means most people look for about 8 seconds. This detail takes 20.",
    "It's positioned just below comfortable eye height.",
  ],
  matters: [
    "It reveals the artist's true intention — one that contradicts the obvious reading.",
    "Without it, this is a beautiful object. With it, it's a conversation.",
    "It connects this piece to a completely different work in another gallery.",
  ],
};

/**
 * Select which stops get hidden detail moments (≥ 2 per tour).
 * Targets about 30% of stops, minimum 2.
 */
function selectHiddenDetailSlots(stopCount: number): boolean[] {
  const slots = new Array<boolean>(stopCount).fill(false);
  if (stopCount < 2) {
    // Still give the minimum
    for (let i = 0; i < stopCount; i++) slots[i] = true;
    return slots;
  }

  const targetCount = Math.max(2, Math.round(stopCount * 0.3));
  const spacing = stopCount / targetCount;
  for (let k = 0; k < targetCount; k++) {
    const idx = Math.min(Math.round(spacing * k + spacing * 0.3), stopCount - 1);
    slots[idx] = true;
  }
  return slots;
}

/**
 * Generate a HiddenDetailMoment for a stop.
 */
function generateHiddenDetail(
  exhibit: ExhibitData,
  stopIndex: number,
  shouldHave: boolean,
): HiddenDetailMoment | undefined {
  if (!shouldHave) return undefined;

  const text = [
    exhibit.description,
    exhibit.significance,
    exhibit.visualDetails,
    exhibit.title,
    exhibit.medium,
  ].filter(Boolean).join(" ");

  // Find matching template
  let tpl = HIDDEN_DETAIL_FALLBACK;
  for (const t of HIDDEN_DETAIL_TEMPLATES) {
    if (t.detector.test(text)) {
      tpl = t;
      break;
    }
  }

  const pick = (arr: string[]) => arr[(stopIndex * 7 + 3) % arr.length];

  const detail = pick(tpl.details);
  const whyOverlooked = pick(tpl.overlooked);
  const whyItMatters = pick(tpl.matters);

  // Compose the spoken text as a natural guide monologue
  const spokenText = `${detail} ${whyOverlooked} But here's why it matters: ${whyItMatters}`;

  return { detail, whyOverlooked, whyItMatters, spokenText };
}

// =============================================================================
// GUIDE PRESENCE MOMENTS — Embodied awareness of shared space
// =============================================================================

/**
 * Subtle spoken lines per trigger.  Each must be ≤ 1 sentence.
 */
const PRESENCE_LINES: Record<PresenceTrigger, string[]> = {
  footsteps: [
    "Let's pause here a second — this room changes when you stop moving.",
    "Listen to our footsteps. The floor itself is part of the exhibit.",
    "Hear that echo? These halls were designed for exactly this sound.",
    "Slow your steps for a moment. Let the space catch up.",
  ],
  silence: [
    "Notice how quiet it just got. Some rooms earn their silence.",
    "This hush isn't accidental — the curators planned it.",
    "Stay with this quiet for a beat. Not every stop needs words.",
    "There's a stillness here that most visitors rush past.",
  ],
  "crowd-noise": [
    "Ignore the noise for a second and just look.",
    "Funny — all these people, and the painting still feels like it's speaking only to you.",
    "The crowd is part of the experience. This work was always meant for a room full of people.",
  ],
  "light-change": [
    "See how the light falls here? That's not accidental.",
    "The colours shift depending on where you stand. Try moving a step to the left.",
    "This lighting is designed to make you feel something before you even read the label.",
    "Watch the shadows. The artist used the same trick centuries ago.",
  ],
};

/**
 * Map environmental cues from exhibit data to likely triggers.
 */
const TRIGGER_DETECTORS: { pattern: RegExp; trigger: PresenceTrigger }[] = [
  { pattern: /\b(marble|stone|mosaic|tile|floor|hall|corridor|footstep)\b/i, trigger: "footsteps" },
  { pattern: /\b(chapel|tomb|meditat|prayer|sacred|altar|crypt)\b/i, trigger: "silence" },
  { pattern: /\b(stained.?glass|window|skylight|candle|torch|glow|shadow|sunlight|spotlight)\b/i, trigger: "light-change" },
  { pattern: /\b(crowd|gathering|market|festival|public|square|performance)\b/i, trigger: "crowd-noise" },
];

/**
 * Placement affinity per trigger.
 */
const TRIGGER_PLACEMENT: Record<PresenceTrigger, GuidePresenceMoment["placement"]> = {
  footsteps:      "on-arrival",
  silence:        "mid-pause",
  "crowd-noise":  "on-arrival",
  "light-change": "mid-pause",
};

/**
 * Select which stops get presence moments (targeting ~25%, max 40%).
 * Spread them evenly, avoiding clustering.
 */
function selectPresenceSlots(stopCount: number): boolean[] {
  const slots = new Array<boolean>(stopCount).fill(false);
  if (stopCount < 3) return slots;

  const targetCount = Math.max(2, Math.round(stopCount * 0.25));
  const capped = Math.min(targetCount, Math.floor(stopCount * 0.4));
  const spacing = stopCount / capped;

  for (let k = 0; k < capped; k++) {
    const idx = Math.min(Math.round(spacing * k + spacing * 0.4), stopCount - 1);
    slots[idx] = true;
  }
  return slots;
}

/**
 * Detect the best trigger for a stop based on exhibit content.
 */
function detectPresenceTrigger(
  exhibit: ExhibitData,
  usedTriggers: Map<PresenceTrigger, number>,
): PresenceTrigger {
  const text = [
    exhibit.description,
    exhibit.significance,
    exhibit.visualDetails,
    exhibit.title,
    exhibit.galleryName,
    exhibit.medium,
  ].filter(Boolean).join(" ");

  // Content-based detection
  for (const { pattern, trigger } of TRIGGER_DETECTORS) {
    if (pattern.test(text)) {
      return trigger;
    }
  }

  // Fallback: pick the least-used trigger for variety
  let leastUsed: PresenceTrigger = "silence";
  let leastCount = Infinity;
  for (const t of PRESENCE_TRIGGERS) {
    const count = usedTriggers.get(t) || 0;
    if (count < leastCount) {
      leastCount = count;
      leastUsed = t;
    }
  }
  return leastUsed;
}

/**
 * Generate a presence moment for a stop, or undefined if the stop
 * isn't in a presence slot.
 */
function generatePresenceMoment(
  exhibit: ExhibitData,
  stopIndex: number,
  shouldHavePresence: boolean,
  usedTriggers: Map<PresenceTrigger, number>,
): GuidePresenceMoment | undefined {
  if (!shouldHavePresence) return undefined;

  const trigger = detectPresenceTrigger(exhibit, usedTriggers);
  usedTriggers.set(trigger, (usedTriggers.get(trigger) || 0) + 1);

  const lines = PRESENCE_LINES[trigger];
  const spokenText = lines[(stopIndex * 11 + 3) % lines.length];

  return {
    trigger,
    spokenText,
    placement: TRIGGER_PLACEMENT[trigger],
  };
}

// =============================================================================
// AGENCY MOMENTS — Visitor choice points (≥ 2 per tour)
// =============================================================================

/**
 * Conversational lead-in templates, keyed by the narrative phase.
 * These set up the choice without sounding like a menu.
 */
const AGENCY_LEAD_INS: Record<NarrativePhase, string[]> = {
  orientation: [
    "Before we move on — this is your tour. Would you like to…",
    "We could go a few directions from here. What feels right?",
  ],
  rising: [
    "There's more to this story, if you're interested. Or we can keep moving.",
    "I could tell you something most people never hear about this piece. Up to you.",
    "We're at a fork. Do you want to stay with this thread, or shift gears?",
  ],
  climax: [
    "This is the heart of the tour. Take your time — what would you like?",
    "We could spend a while here. There's a lot to unpack, or we can let it settle.",
  ],
  reflection: [
    "We're winding down. One last choice — would you rather…",
    "Before we close, I want to give you the option.",
  ],
};

/**
 * Conversational prompts for each choice kind, varied per emotional intent.
 */
const AGENCY_PROMPTS: Record<AgencyChoiceKind, string[]> = {
  "go-deeper": [
    "Shall we go deeper into this?",
    "Want to hear the full story behind this one?",
    "I could tell you something surprising about this — interested?",
    "There's a hidden layer here. Want to see it?",
    "Shall I slow down and dig into the details?",
  ],
  "move-on": [
    "Or we can keep the momentum and head to the next stop.",
    "We could also move on — there's something wonderful waiting.",
    "If you're ready, let's keep walking. The next one's worth it.",
    "No pressure — we can always come back to this.",
  ],
  "shift-theme": [
    "Actually, there's a completely different angle we could explore.",
    "If you're in the mood for something different, I have an idea.",
    "We could pivot here — there's a thread I've been saving.",
    "Want to change direction? I know a detour you'd enjoy.",
  ],
};

/**
 * Select which stops get agency moments.
 * Targets 2–3 moments, evenly spaced but avoiding the very first and last stop.
 */
function selectAgencySlots(stopCount: number): boolean[] {
  const slots = new Array<boolean>(stopCount).fill(false);
  if (stopCount < 3) return slots; // Too few stops for meaningful choice

  const momentCount = stopCount <= 5 ? 2 : 3;
  // Usable range: stop index 1 through stopCount-2 (avoid first/last)
  const usableStart = 1;
  const usableEnd = stopCount - 2;
  const usableRange = usableEnd - usableStart + 1;

  if (usableRange <= 0) return slots;

  const spacing = usableRange / momentCount;
  for (let k = 0; k < momentCount; k++) {
    const idx = usableStart + Math.min(Math.round(spacing * k + spacing * 0.5), usableRange - 1);
    slots[idx] = true;
  }

  return slots;
}

/**
 * Which choice kinds to offer at a given stop, based on narrative role.
 * Returns [kind1, kind2] or [kind1, kind2, kind3].
 */
function pickAgencyKinds(
  narrativeRole: NarrativeRole,
  _phase: NarrativePhase,
  stopIndex: number,
  usedKinds: Set<AgencyChoiceKind>,
): AgencyChoiceKind[] {
  // Ensure all three kinds appear across the tour
  const missing = AGENCY_CHOICE_KINDS.filter(k => !usedKinds.has(k));

  // Role-based affinity for the primary kind
  const roleAffinity: Record<NarrativeRole, AgencyChoiceKind> = {
    "orientation":    "move-on",
    "foreshadowing":  "go-deeper",
    "deep-dive":      "go-deeper",
    "contrast":       "shift-theme",
    "emotional-peak": "go-deeper",
    "synthesis":      "shift-theme",
    "cooldown":       "move-on",
  };

  const primary = roleAffinity[narrativeRole] || "go-deeper";
  const others = AGENCY_CHOICE_KINDS.filter(k => k !== primary);

  // Always include a missing kind if any, plus the primary
  const kinds: AgencyChoiceKind[] = [];
  if (missing.length > 0 && !missing.includes(primary)) {
    kinds.push(primary, missing[0]);
    if (stopIndex % 2 === 0 && others.length > 1) {
      // Sometimes offer 3 choices
      const third = others.find(k => k !== missing[0]);
      if (third) kinds.push(third);
    }
  } else {
    kinds.push(primary, ...others.slice(0, 1));
    if (stopIndex % 2 === 0) kinds.push(others[1] || others[0]);
  }

  // Deduplicate
  return [...new Set(kinds)];
}

/**
 * Generate an AgencyMoment for a stop, or undefined if the stop isn't a choice point.
 */
function generateAgencyMoment(
  exhibit: ExhibitData,
  narrativeRole: NarrativeRole,
  phase: NarrativePhase,
  stopIndex: number,
  shouldHaveAgency: boolean,
  usedKinds: Set<AgencyChoiceKind>,
): AgencyMoment | undefined {
  if (!shouldHaveAgency) return undefined;

  // Lead-in
  const leadInPool = AGENCY_LEAD_INS[phase] || AGENCY_LEAD_INS.rising;
  const leadIn = leadInPool[stopIndex % leadInPool.length];

  // Pick kinds
  const kinds = pickAgencyKinds(narrativeRole, phase, stopIndex, usedKinds);

  // Build choices; the first kind is the default path
  const choices: AgencyChoice[] = kinds.map((kind, idx) => {
    const promptPool = AGENCY_PROMPTS[kind];
    const prompt = promptPool[(stopIndex * 7 + idx * 3) % promptPool.length];
    return {
      kind,
      prompt,
      isDefault: idx === 0, // First choice = default
    };
  });

  // Track which kinds we've used
  for (const c of choices) usedKinds.add(c.kind);

  return { leadIn, choices };
}

// =============================================================================
// EMOTIONAL INTENT ASSIGNMENT — Deliberate emotional modulation per stop
// =============================================================================

/**
 * Map narrative role + content signals → preferred EmotionalIntent.
 * The assignment ensures no two consecutive stops share the same intent.
 */
const ROLE_INTENT_AFFINITY: Record<NarrativeRole, EmotionalIntent[]> = {
  "orientation":    ["curiosity", "awe", "intimacy"],
  "foreshadowing":  ["tension", "curiosity", "humor"],
  "deep-dive":      ["awe", "reflection", "intimacy"],
  "contrast":       ["discomfort", "tension", "humor"],
  "emotional-peak": ["awe", "discomfort", "tension"],
  "synthesis":      ["reflection", "intimacy", "curiosity"],
  "cooldown":       ["reflection", "intimacy", "humor"],
};

/**
 * Content-based signals that can override the role-based affinity.
 */
const CONTENT_INTENT_SIGNALS: { pattern: RegExp; intent: EmotionalIntent }[] = [
  { pattern: /\b(scandal|controversy|stolen|looted|colonialism|oppression|slavery|death)\b/i, intent: "discomfort" },
  { pattern: /\b(tiny|miniature|letter|diary|personal|private|secret)\b/i, intent: "intimacy" },
  { pattern: /\b(monumental|colossal|cathedral|palace|vast|panoram)\b/i, intent: "awe" },
  { pattern: /\b(funny|absurd|ironic|satire|caricature|prank|wit)\b/i, intent: "humor" },
  { pattern: /\b(unknown|mystery|puzzle|cipher|lost|vanish|disappear)\b/i, intent: "curiosity" },
  { pattern: /\b(war|battle|siege|conquer|revolution|uprising|resist)\b/i, intent: "tension" },
  { pattern: /\b(prayer|meditation|silence|eternal|memory|legacy|farewell)\b/i, intent: "reflection" },
];

/**
 * Pick an EmotionalIntent for a stop, ensuring it differs from the previous stop's.
 */
function assignEmotionalIntent(
  exhibit: ExhibitData,
  narrativeRole: NarrativeRole,
  previousIntent: EmotionalIntent | null,
): EmotionalIntent {
  const searchable = [
    exhibit.description,
    exhibit.significance,
    exhibit.visualDetails,
    exhibit.title,
  ].filter(Boolean).join(" ");

  // 1. Check content signals first
  let contentMatch: EmotionalIntent | null = null;
  for (const { pattern, intent } of CONTENT_INTENT_SIGNALS) {
    if (pattern.test(searchable)) {
      contentMatch = intent;
      break;
    }
  }

  // 2. Build a candidate list: content match first, then role affinity
  const roleAffinity = ROLE_INTENT_AFFINITY[narrativeRole] || ["curiosity", "awe", "reflection"];
  const candidates: EmotionalIntent[] = [];

  if (contentMatch) candidates.push(contentMatch);
  for (const r of roleAffinity) {
    if (!candidates.includes(r)) candidates.push(r);
  }
  // Fill remaining intents as fallback
  for (const intent of EMOTIONAL_INTENTS) {
    if (!candidates.includes(intent)) candidates.push(intent);
  }

  // 3. Pick the first candidate that differs from the previous stop
  for (const c of candidates) {
    if (c !== previousIntent) return c;
  }

  // Absolute fallback (should never happen with 7 intents)
  return candidates[0];
}

/**
 * Repair consecutive-duplicate emotional intents in-place.
 * If two adjacent stops share the same intent, swap the second to
 * the best alternative from the role affinity list.
 */
function repairConsecutiveIntents(stops: PlannedStop[]): void {
  for (let i = 1; i < stops.length; i++) {
    if (stops[i].emotionalIntent === stops[i - 1].emotionalIntent) {
      const prev = stops[i - 1].emotionalIntent;
      const roleAffinity = ROLE_INTENT_AFFINITY[stops[i].narrativeRole] || [];
      const next = i < stops.length - 1 ? stops[i + 1]?.emotionalIntent : null;

      for (const candidate of [...roleAffinity, ...EMOTIONAL_INTENTS]) {
        if (candidate !== prev && candidate !== next) {
          stops[i].emotionalIntent = candidate;
          break;
        }
      }
    }
  }
}

// =============================================================================
// SENSORY CUE GENERATION — Grounding narration in physical experience
// =============================================================================

/**
 * Keyword patterns mapped to sensory channels.
 * Used to detect which channel an exhibit naturally supports.
 */
const SENSORY_DETECTORS: { channel: SensoryChannel; patterns: RegExp }[] = [
  { channel: "light",    patterns: /\b(light|shadow|glow|illuminat|shimmer|reflect|gleam|lumin|sunlit|candle|golden|radiant|dark|bright)\b/i },
  { channel: "texture",  patterns: /\b(texture|rough|smooth|grain|polish|carv|chisel|etch|engrav|woven|fabric|silk|velvet|surface|patina|crackle)\b/i },
  { channel: "scale",    patterns: /\b(monumental|tiny|massive|miniature|towering|vast|intimate|enormous|grand|small|delicate|colossal|life-size|oversized)\b/i },
  { channel: "movement", patterns: /\b(movement|motion|gesture|flow|danc|sway|twist|turn|reach|lean|stride|run|fall|frozen|still|dynamic|energy)\b/i },
  { channel: "sound",    patterns: /\b(silent|quiet|loud|music|sound|echo|whisper|roar|bell|drum|sing|chant|acoustic|hush|noise)\b/i },
  { channel: "space",    patterns: /\b(space|room|gallery|ceiling|corridor|arch|dome|window|open|enclosed|narrow|wide|intimate|expansive|threshold)\b/i },
  { channel: "sight",    patterns: /\b(colour|color|hue|red|blue|green|gold|silver|palette|vivid|muted|contrast|pattern|stripe|dot|line|shape|form)\b/i },
];

/**
 * Spoken cue templates per sensory channel.
 * Each template has a `{detail}` placeholder filled by exhibit data.
 */
const SENSORY_TEMPLATES: Record<SensoryChannel, string[]> = {
  sight: [
    "Notice the {detail} — let your eye follow it across the surface.",
    "Look at how the {detail} draws your attention before anything else.",
    "The {detail} here is deliberate. The artist wanted your eye to land there first.",
  ],
  sound: [
    "If you pause for a moment, listen to the space around you. {detail}.",
    "Imagine the sounds that once surrounded this — {detail}.",
    "Stand still and feel the quiet here. {detail}.",
  ],
  scale: [
    "Step back and take in the sheer {detail} of this piece.",
    "Notice how {detail} it feels compared to what we just saw.",
    "The {detail} is part of the message — it's meant to make you feel something.",
  ],
  texture: [
    "Look closely at the surface — you can almost feel the {detail}.",
    "Imagine running your fingers across this. The {detail} tells its own story.",
    "The {detail} gives this piece a physical presence that a photograph can't capture.",
  ],
  light: [
    "Watch how the {detail} plays across the surface right now.",
    "The way the {detail} falls here changes how you read the whole piece.",
    "Stand where you are and notice the {detail}. It's doing half the work.",
  ],
  movement: [
    "There's a sense of {detail} here — your eye wants to follow it.",
    "Even though this is still, there's {detail} built into the composition.",
    "Look at the {detail}. The artist captured a split second of motion.",
  ],
  space: [
    "Feel the {detail} of this gallery for a moment before we look closer.",
    "The {detail} of this room is part of the experience — it was designed that way.",
    "Step to the side and notice how the {detail} changes what you see.",
  ],
};

/**
 * Fallback detail words when no content-specific detail is extracted.
 */
const SENSORY_FALLBACK_DETAILS: Record<SensoryChannel, string[]> = {
  sight:    ["interplay of colour", "visual rhythm", "bold contrast"],
  sound:    ["The silence here is intentional", "This was made to be experienced in quiet", "Imagine a crowd once gathered here"],
  scale:    ["intimate", "monumental", "surprisingly small"],
  texture:  ["rough grain of the stone", "smooth polish", "visible brushstrokes"],
  light:    ["overhead light", "soft gallery glow", "natural light from the windows"],
  movement: ["implied motion", "frozen energy", "dynamic tension"],
  space:    ["openness", "intimacy of this corner", "height of the ceiling above you"],
};

/**
 * Detect the best sensory channel for an exhibit based on its content.
 */
function detectSensoryChannel(exhibit: ExhibitData): SensoryChannel {
  const searchable = [
    exhibit.visualDetails,
    exhibit.description,
    exhibit.significance,
    exhibit.medium,
  ].filter(Boolean).join(" ");

  // Score each channel by number of keyword hits
  let best: SensoryChannel = "sight";
  let bestScore = 0;

  for (const { channel, patterns } of SENSORY_DETECTORS) {
    const matches = (searchable.match(patterns) || []).length;
    if (matches > bestScore) {
      bestScore = matches;
      best = channel;
    }
  }

  return best;
}

/**
 * Extract a specific detail word/phrase for the detected channel.
 */
function extractSensoryDetail(exhibit: ExhibitData, channel: SensoryChannel): string {
  const searchable = [
    exhibit.visualDetails,
    exhibit.description,
    exhibit.significance,
  ].filter(Boolean).join(". ");

  const detector = SENSORY_DETECTORS.find(d => d.channel === channel);
  if (detector) {
    const match = searchable.match(detector.patterns);
    if (match) {
      // Extract the sentence containing the match for context
      const sentences = searchable.split(/[.!?]+/).filter(s => s.trim());
      for (const s of sentences) {
        if (detector.patterns.test(s)) {
          // Pull a short phrase around the match
          const trimmed = s.trim();
          if (trimmed.length <= 60) return trimmed.toLowerCase();
          // Truncate to a reasonable phrase
          return trimmed.slice(0, 55).trim().toLowerCase() + "…";
        }
      }
    }
  }

  // Fallback
  const fallbacks = SENSORY_FALLBACK_DETAILS[channel];
  return fallbacks[Math.floor(Math.random() * fallbacks.length)];
}

/**
 * Detect whether an exhibit's description is purely abstract/factual
 * (no sensory language at all).
 */
function isAbstractOnly(exhibit: ExhibitData): boolean {
  const text = [
    exhibit.visualDetails,
    exhibit.description,
    exhibit.significance,
  ].filter(Boolean).join(" ");

  if (!text || text.length < 20) return true;

  // Check if ANY sensory detector fires
  for (const { patterns } of SENSORY_DETECTORS) {
    if (patterns.test(text)) return false;
  }
  return true;
}

/**
 * Generate a SensoryCue for a stop.
 */
function generateSensoryCue(exhibit: ExhibitData): SensoryCue {
  const wasAbstract = isAbstractOnly(exhibit);
  const channel = wasAbstract ? "space" : detectSensoryChannel(exhibit);
  const detail = extractSensoryDetail(exhibit, channel);

  const templates = SENSORY_TEMPLATES[channel];
  const template = templates[Math.floor(Math.random() * templates.length)];
  const spokenCue = template.replace("{detail}", detail);

  return {
    channel,
    spokenCue,
    wasAbstractRescue: wasAbstract || undefined,
  };
}

// =============================================================================
// CURIOSITY SETUP — Mystery / question / tension planted at stops
// =============================================================================

/**
 * Templates for generating curiosity hooks.
 *
 * Each template targets a different trigger: visual anomaly, historical
 * question, technique mystery, hidden detail, or artist intent.
 * The guide deliberately withholds the explanation.
 */
const CURIOSITY_TEMPLATES: {
  trigger: string;
  templates: string[];
  resolution: CuriosityResolution;
}[] = [
  {
    trigger: "visual-anomaly",
    templates: [
      `There's something strange about this {element} — see if you can spot it before I say more.`,
      `Look closely at the {element}. Something's off. We'll get to why in a moment.`,
      `Most people walk past this without noticing, but there's a hidden detail in the {element} that changes everything.`,
    ],
    resolution: "same-stop",
  },
  {
    trigger: "historical-question",
    templates: [
      `Why would {agent} commission something like this? The answer is more surprising than you'd think.`,
      `This was considered scandalous when it was first shown. Can you guess why?`,
      `When this was created, it was meant to deliver a message — but not the one you'd expect.`,
    ],
    resolution: "same-stop",
  },
  {
    trigger: "deferred-mystery",
    templates: [
      `There's something about this figure — but we'll come back to that at our next stop.`,
      `Keep this image in your mind. In a few minutes, you'll see why it matters.`,
      `Remember this detail. It connects to something we'll encounter soon.`,
      `I want you to notice the {element} here. Don't forget it — it reappears later in a way that might surprise you.`,
    ],
    resolution: "future-stop",
  },
  {
    trigger: "technique-mystery",
    templates: [
      `How do you get {material} to look like that? The technique behind this is a story in itself.`,
      `This looks simple, but the process of making it was anything but. Let me explain — slowly.`,
      `The surface is deceiving. What you see took a method that most artists wouldn't attempt.`,
    ],
    resolution: "same-stop",
  },
  {
    trigger: "open-question",
    templates: [
      `Scholars still argue about what this represents. I'll share the leading theory — but I'm not sure I agree.`,
      `We don't actually know who made this. That mystery is part of its power.`,
      `There's a debate about whether this was made as art or as something practical. What do you think?`,
    ],
    resolution: "open",
  },
  {
    trigger: "artist-intent",
    templates: [
      `The artist left a clue here that wasn't discovered until decades later.`,
      `There's a hidden self-portrait somewhere in this scene — see if you can find it.`,
      `This was the last piece the artist ever made. The reason why might surprise you.`,
    ],
    resolution: "same-stop",
  },
];

/**
 * Detect element keywords from exhibit data for template substitution.
 */
function detectCuriosityElement(exhibit: ExhibitData): string {
  const searchable = [
    exhibit.visualDetails,
    exhibit.description,
    exhibit.significance,
  ].filter(Boolean).join(" ").toLowerCase();

  const elements = [
    { pattern: /\b(hand|finger|gesture)\b/, word: "hands" },
    { pattern: /\b(eye|gaze|stare|look)\b/, word: "gaze" },
    { pattern: /\b(face|expression|smile)\b/, word: "expression" },
    { pattern: /\b(color|colour|hue|palette)\b/, word: "colour palette" },
    { pattern: /\b(background|horizon|sky|landscape)\b/, word: "background" },
    { pattern: /\b(shadow|light|illumin|glow)\b/, word: "play of light" },
    { pattern: /\b(symbol|motif|pattern|emblem)\b/, word: "symbols" },
    { pattern: /\b(frame|border|edge)\b/, word: "frame" },
    { pattern: /\b(texture|surface|brush|stroke)\b/, word: "texture" },
    { pattern: /\b(figure|body|form|pose)\b/, word: "figure" },
  ];

  for (const { pattern, word } of elements) {
    if (pattern.test(searchable)) return word;
  }
  return "composition";
}

/**
 * Detect material/medium keywords for template substitution.
 */
function detectCuriosityMaterial(exhibit: ExhibitData): string {
  const medium = (exhibit.medium || "").toLowerCase();
  if (medium.includes("oil")) return "oil paint";
  if (medium.includes("marble")) return "marble";
  if (medium.includes("bronze")) return "bronze";
  if (medium.includes("ceramic") || medium.includes("pottery")) return "clay";
  if (medium.includes("wood")) return "wood";
  if (medium.includes("gold") || medium.includes("silver")) return "metal";
  if (medium.includes("watercolor")) return "watercolour";
  if (medium.includes("fresco")) return "wet plaster";
  if (medium.includes("stone")) return "stone";
  return "this material";
}

/**
 * Detect the agent (patron, artist, culture) for template substitution.
 */
function detectCuriosityAgent(exhibit: ExhibitData): string {
  if (exhibit.artist) return exhibit.artist;
  if (exhibit.culture) return `the ${exhibit.culture}`;
  return "someone";
}

/**
 * Decide whether a stop should get a curiosity setup.
 *
 * We target ≥ 40% of stops.  To distribute naturally:
 *   - Orientation/cooldown stops rarely get curiosity setups
 *   - Foreshadowing and contrast stops are natural fits
 *   - Otherwise distribute probabilistically
 */
function shouldHaveCuriosity(
  stopIndex: number,
  totalStops: number,
  phase: NarrativePhase,
  narrativeRole: NarrativeRole,
  currentCount: number,
): boolean {
  const minRequired = Math.ceil(totalStops * 0.4);
  const remaining = totalStops - stopIndex;
  const stillNeeded = minRequired - currentCount;

  // Force if we're running out of stops to meet the 40% threshold
  if (stillNeeded >= remaining) return true;

  // Strong candidates
  if (narrativeRole === "foreshadowing") return true;
  if (narrativeRole === "contrast") return true;

  // Orientation and cooldown are less natural for curiosity setups
  if (narrativeRole === "orientation" || narrativeRole === "cooldown") return false;

  // Probabilistic for others — rising and climax phases are good fits
  if (phase === "rising") return stopIndex % 2 === 0;
  if (phase === "climax") return stopIndex % 2 === 1;

  // Fallback: every other stop
  return stopIndex % 2 === 0;
}

/**
 * Pick a curiosity template group based on exhibit content.
 */
function pickCuriosityTrigger(
  exhibit: ExhibitData,
  stopIndex: number,
  totalStops: number,
): typeof CURIOSITY_TEMPLATES[number] {
  const searchable = [
    exhibit.description,
    exhibit.significance,
    exhibit.visualDetails,
  ].filter(Boolean).join(" ").toLowerCase();

  // Prefer deferred-mystery for early stops (payoff comes later)
  if (stopIndex < totalStops * 0.4) {
    const deferred = CURIOSITY_TEMPLATES.find(t => t.trigger === "deferred-mystery");
    if (deferred) return deferred;
  }

  // Content-based matching
  if (/\b(scandal|controversy|radical|forbidden|shock)\b/.test(searchable)) {
    return CURIOSITY_TEMPLATES.find(t => t.trigger === "historical-question")!;
  }
  if (/\b(technique|method|process|craft|skill)\b/.test(searchable)) {
    return CURIOSITY_TEMPLATES.find(t => t.trigger === "technique-mystery")!;
  }
  if (/\b(debate|unknown|mystery|disputed|anonymous)\b/.test(searchable)) {
    return CURIOSITY_TEMPLATES.find(t => t.trigger === "open-question")!;
  }
  if (/\b(hidden|secret|clue|discover|reveal)\b/.test(searchable)) {
    return CURIOSITY_TEMPLATES.find(t => t.trigger === "artist-intent")!;
  }
  if (/\b(hand|eye|face|shadow|light|figure|strange|odd|unusual)\b/.test(searchable)) {
    return CURIOSITY_TEMPLATES.find(t => t.trigger === "visual-anomaly")!;
  }

  // Default: rotate through triggers
  return CURIOSITY_TEMPLATES[stopIndex % CURIOSITY_TEMPLATES.length];
}

/**
 * Generate a CuriositySetup for a stop.
 */
function generateCuriositySetup(
  exhibit: ExhibitData,
  stopIndex: number,
  totalStops: number,
): CuriositySetup {
  const group = pickCuriosityTrigger(exhibit, stopIndex, totalStops);
  const template = group.templates[Math.floor(Math.random() * group.templates.length)];

  const element = detectCuriosityElement(exhibit);
  const material = detectCuriosityMaterial(exhibit);
  const agent = detectCuriosityAgent(exhibit);

  const hook = template
    .replace(/{element}/g, element)
    .replace(/{material}/g, material)
    .replace(/{agent}/g, agent);

  const setup: CuriositySetup = {
    hook,
    resolution: group.resolution,
  };

  // For future-stop resolutions, we'll assign payoffAtStopOrder in a second pass
  // once all stops are planned (see assignCuriosityPayoffs).
  return setup;
}

/**
 * Second pass: wire up deferred curiosity payoffs.
 * For each stop with resolution === "future-stop", assign a target stop
 * and generate the payoff callback text.
 */
function assignCuriosityPayoffs(stops: PlannedStop[]): void {
  for (let i = 0; i < stops.length; i++) {
    const cs = stops[i].curiositySetup;
    if (!cs || cs.resolution !== "future-stop") continue;

    // Pick a future stop (2-3 stops ahead, or the last available)
    const targetIdx = Math.min(i + 2 + Math.floor(Math.random() * 2), stops.length - 1);
    if (targetIdx <= i) continue; // safety

    cs.payoffAtStopOrder = targetIdx + 1; // 1-indexed

    // Generate payoff callback text
    const sourceTitle = stops[i].exhibit.title;
    const sourceGallery = stops[i].exhibit.galleryLocation || stops[i].exhibit.department || "earlier";

    const payoffTemplates = [
      `Remember what I pointed out at "${sourceTitle}" in ${sourceGallery}? Here's the payoff.`,
      `Earlier, at "${sourceTitle}", I asked you to keep something in mind. Now you can see why.`,
      `That mystery from "${sourceTitle}"? This is where it connects.`,
      `I told you we'd come back to "${sourceTitle}". Look at this — the thread continues.`,
    ];
    cs.payoffText = payoffTemplates[Math.floor(Math.random() * payoffTemplates.length)];
  }
}

// =============================================================================
// VIVID DETAIL EXTRACTION
// =============================================================================

/**
 * Extract ONE vivid visual detail from exhibit data
 * This is what the scriptwriter will highlight
 */
function extractVividDetail(exhibit: ExhibitData): string {
  // Priority: visualDetails > description > medium
  
  if (exhibit.visualDetails) {
    // Extract first specific observation
    const sentences = exhibit.visualDetails.split(/[.!?]+/).filter(s => s.trim());
    if (sentences.length > 0) {
      return sentences[0].trim();
    }
  }
  
  if (exhibit.description) {
    // Look for visual language
    const visualPatterns = [
      /look at|notice|see|observe/i,
      /color|texture|light|shadow|detail/i,
      /hand|eye|face|gesture/i,
    ];
    
    const sentences = exhibit.description.split(/[.!?]+/).filter(s => s.trim());
    for (const sentence of sentences) {
      for (const pattern of visualPatterns) {
        if (pattern.test(sentence)) {
          return sentence.trim();
        }
      }
    }
    
    // Fallback: first sentence
    if (sentences.length > 0) {
      return sentences[0].trim();
    }
  }
  
  // Last resort: medium/materials
  if (exhibit.medium) {
    return `Made with ${exhibit.medium}`;
  }
  
  return `The craftsmanship of ${exhibit.title}`;
}

/**
 * Extract ONE human connection from exhibit data
 * This is the emotional/human story element
 */
function extractHumanConnection(exhibit: ExhibitData): string {
  // Priority: significance > artistBio > cultural context
  
  if (exhibit.significance) {
    return exhibit.significance;
  }
  
  if (exhibit.artistBio) {
    // Look for human elements
    const humanPatterns = [
      /life|death|struggle|love|fear|hope|dream/i,
      /family|child|mother|father/i,
      /poor|wealthy|exile|home/i,
    ];
    
    const sentences = exhibit.artistBio.split(/[.!?]+/).filter(s => s.trim());
    for (const sentence of sentences) {
      for (const pattern of humanPatterns) {
        if (pattern.test(sentence)) {
          return sentence.trim();
        }
      }
    }
    
    // Fallback: first sentence of bio
    if (sentences.length > 0) {
      return sentences[0].trim();
    }
  }
  
  // Cultural/period connection
  if (exhibit.culture && exhibit.period) {
    return `Created during the ${exhibit.period} in ${exhibit.culture}`;
  }
  
  if (exhibit.artist) {
    return `${exhibit.artist} created this with intention and care`;
  }
  
  return `Someone made this to be seen, to be remembered`;
}

// =============================================================================
// TRANSITION GENERATION
// =============================================================================

/**
 * Generate transition from previous stop
 */
function generateTransitionFrom(
  currentPhase: NarrativePhase,
  previousStop: PlannedStop | null,
  currentExhibit: ExhibitData
): string | undefined {
  if (!previousStop) return undefined;
  
  const previousTitle = previousStop.exhibit.title;
  const currentTitle = currentExhibit.title;
  
  const transitions: Record<string, string[]> = {
    "orientation->rising": [
      `Now that we've started to see the theme in "${previousTitle}", let me show you where it gets deeper...`,
      `Building on what we saw, this next piece takes us further...`,
    ],
    "rising->rising": [
      `And the story continues...`,
      `This connects to what we just saw...`,
    ],
    "rising->climax": [
      `Everything we've seen so far has been leading to this...`,
      `Now I want to show you the heart of what we've been exploring...`,
    ],
    "climax->reflection": [
      `After that intensity, let's take a breath...`,
      `Now, as we near the end, let's connect this back...`,
    ],
    "reflection->reflection": [
      `And one more thread to tie together...`,
      `Before we go, there's something else...`,
    ],
  };
  
  const key = `${previousStop.phase}->${currentPhase}`;
  const pool = transitions[key] || [`Moving from "${previousTitle}" to something new...`];
  
  return pool[Math.floor(Math.random() * pool.length)];
}

/**
 * Generate transition to next stop
 */
function generateTransitionTo(
  currentPhase: NarrativePhase,
  nextPhase: NarrativePhase | null
): string | undefined {
  if (!nextPhase) return undefined;
  
  const hints: Record<string, string[]> = {
    "orientation": [
      "There's more to discover...",
      "Let me show you what comes next...",
    ],
    "rising": [
      "And it only gets more interesting from here...",
      "Wait until you see what's next...",
    ],
    "climax": [
      "What I'm about to show you is something special...",
      "The best is just ahead...",
    ],
    "reflection": [
      "As we wrap up, I want you to see one more thing...",
      "Before we finish, there's something important...",
    ],
  };
  
  const pool = hints[nextPhase] || ["Let's continue..."];
  return pool[Math.floor(Math.random() * pool.length)];
}

// =============================================================================
// GUIDE INTUITION GENERATION
// =============================================================================

/**
 * Linger suggestion phrases - used when the guide feels the visitor should stay longer
 */
const LINGER_SUGGESTIONS = {
  en: [
    "This one rewards a slower look.",
    "Take your time with this one.",
    "There's more here than first meets the eye.",
    "I'd spend a few extra minutes here if I were you.",
    "This is worth lingering over.",
    "Don't rush past this one.",
    "Let it sink in. There's no hurry.",
  ],
  es: [
    "Este merece una mirada más lenta.",
    "Tómate tu tiempo con este.",
    "Hay más aquí de lo que parece a primera vista.",
    "Yo pasaría unos minutos extra aquí.",
    "Vale la pena quedarse un rato.",
  ],
  he: [
    "זה שווה מבט ארוך יותר.",
    "קחו את הזמן עם זה.",
    "יש כאן יותר ממה שנראה במבט ראשון.",
    "הייתי מבלה כאן עוד כמה דקות.",
    "שווה להתעכב על זה.",
  ],
};

/**
 * Optional depth phrases - acknowledges this may not be for everyone
 */
const OPTIONAL_DEPTH_PHRASES = {
  en: [
    "If this doesn't speak to you, that's okay—let's move on.",
    "Not everyone connects with this one, and that's fine.",
    "This piece can be polarizing. Trust your gut.",
    "If you're not feeling it, we can keep going.",
    "Some people love this, some walk right by. Both are valid.",
    "I won't be offended if this isn't your thing.",
    "Art is subjective. If this isn't landing, let's find something that does.",
  ],
  es: [
    "Si esto no te habla, está bien—sigamos adelante.",
    "No todos conectan con esta pieza, y está bien.",
    "Esta obra puede ser polarizante. Confía en tu instinto.",
    "Si no lo sientes, podemos seguir.",
  ],
  he: [
    "אם זה לא מדבר אליך, זה בסדר—נמשיך הלאה.",
    "לא כולם מתחברים לזה, וזה בסדר.",
    "היצירה הזו יכולה להיות מקטבת. סמוך על התחושה שלך.",
    "אם לא מרגיש לך, נוכל להמשיך.",
  ],
};

/**
 * Skip suggestion phrases - used when the guide allows skipping
 */
/**
 * Pacing suggestions — respectful language for lighter stops.
 * INVARIANT: Never use "skip", "optional", or "you don't have to" about
 * museum-selected exhibits. Frame as pacing choices, not quality judgments.
 */
const PACING_SUGGESTIONS = {
  en: [
    "This is a quieter moment in the tour — a good chance to catch your breath.",
    "We can take this one at a lighter pace before the next highlight.",
    "Think of this as a palate cleanser — something to settle into before what's ahead.",
    "This stop is a brief pause in the arc. Let it wash over you.",
    "We're pacing ourselves here — the next section rewards fresh attention.",
  ],
  es: [
    "Este es un momento más tranquilo del tour — una buena oportunidad para respirar.",
    "Podemos tomar este a un ritmo más ligero antes del siguiente punto destacado.",
    "Piensa en esto como un respiro — algo para asentarte antes de lo que viene.",
  ],
  he: [
    "זה רגע שקט יותר בסיור — הזדמנות טובה לנשום.",
    "נוכל לקחת את זה בקצב קליל יותר לפני הדגשה הבאה.",
    "חשוב על זה כהפסקה קצרה — משהו להירגע לפני מה שלפנינו.",
  ],
};

/**
 * Hidden gem phrases - guide's excitement about underrated pieces
 */
const HIDDEN_GEM_PHRASES = {
  en: [
    "Most people walk right past this. Their loss.",
    "Here's something the crowds miss.",
    "Between you and me, this is underrated.",
    "This one doesn't get the attention it deserves.",
    "I always make sure to stop here, even when I'm alone.",
  ],
  es: [
    "La mayoría de la gente pasa de largo. Su pérdida.",
    "Aquí hay algo que las multitudes se pierden.",
    "Entre tú y yo, esto está subestimado.",
  ],
  he: [
    "רוב האנשים עוברים על זה. ההפסד שלהם.",
    "הנה משהו שהקהל מפספס.",
    "בינינו, זה לא מוערך מספיק.",
  ],
};

/**
 * Determine guide intuition for a stop based on context
 */
function generateGuideIntuition(
  exhibit: ExhibitData,
  phase: NarrativePhase,
  stopIndex: number,
  totalStops: number,
  previousStops: PlannedStop[]
): GuideIntuition {
  // Check for repetition with previous stops
  const isRepetitive = previousStops.some(prev => {
    const sameDepartment = prev.exhibit.department === exhibit.department;
    const sameArtist = prev.exhibit.artist === exhibit.artist;
    const samePeriod = prev.exhibit.period === exhibit.period;
    return (sameDepartment && samePeriod) || sameArtist;
  });
  
  // Check if this is a highlight or essential stop
  const isHighlight = exhibit.significance && exhibit.significance.length > 100;
  const isClimaxPhase = phase === "climax";
  const isOrientationPhase = phase === "orientation";
  
  // Check if this might be a hidden gem (high quality but maybe not famous)
  const isHiddenGem = exhibit.confidence >= 0.8 && 
    exhibit.visualDetails && 
    exhibit.visualDetails.length > 150 &&
    !exhibit.significance?.toLowerCase().includes("famous");
  
  // Check if this is a good candidate for lingering
  const isLingerWorthy = 
    isClimaxPhase || 
    (exhibit.visualDetails && exhibit.visualDetails.length > 200) ||
    (exhibit.description && exhibit.description.length > 300);
  
  // Determine intuition type
  let intuitionType: GuideIntuition["intuitionType"] = "essential";
  
  if (isRepetitive) {
    intuitionType = "skippable";
  } else if (isHiddenGem && !isClimaxPhase) {
    intuitionType = "hidden-gem";
  } else if (isLingerWorthy) {
    intuitionType = "linger";
  } else if (!isOrientationPhase && !isClimaxPhase && stopIndex > 1) {
    // Middle stops that aren't special
    intuitionType = "optional";
  }
  
  // Generate specific phrases
  const lingerSuggestion = intuitionType === "linger" || intuitionType === "hidden-gem"
    ? getRandomPhrase(LINGER_SUGGESTIONS.en)
    : undefined;
  
  const optionalDepth = intuitionType === "optional"
    ? getRandomPhrase(OPTIONAL_DEPTH_PHRASES.en)
    : undefined;
  
  const skipAllowed = intuitionType === "skippable" || intuitionType === "optional";
  const skipReason = isRepetitive 
    ? "Similar to what we've already seen"
    : skipAllowed 
    ? "Not essential to the main narrative"
    : undefined;
  
  return {
    lingerSuggestion,
    optionalDepth,
    skipAllowed,
    skipReason,
    intuitionType,
  };
}

/**
 * Get a random phrase from an array
 */
function getRandomPhrase(phrases: string[]): string {
  return phrases[Math.floor(Math.random() * phrases.length)];
}

// =============================================================================
// GUIDE THINKING GENERATION
// =============================================================================

/**
 * Generate guide thinking (awareness and intentionality) for a stop
 * 
 * This makes the guide feel like a THINKING PRESENCE, not pre-recorded.
 */
function generateGuideThinking(
  exhibit: ExhibitData,
  phase: NarrativePhase,
  stopIndex: number,
  totalStops: number,
  previousStops: PlannedStop[],
  language: Language
): GuideThinking | undefined {
  const thinking: GuideThinking = {};
  
  // Determine if we should think aloud
  const position = stopIndex / totalStops;
  
  // Don't think aloud at first stop (orientation) or too often
  const shouldThinkAloud = stopIndex > 0 && Math.random() < 0.45;
  
  if (shouldThinkAloud) {
    // Choose type based on position in tour
    type ThinkingType = "showingNext" | "connecting" | "wondering" | "noticing" | "reflecting";
    let type: ThinkingType = "showingNext";
    
    if (position < 0.3) {
      type = "showingNext";
    } else if (position < 0.6) {
      type = Math.random() > 0.5 ? "connecting" : "wondering";
    } else if (position < 0.85) {
      type = Math.random() > 0.5 ? "connecting" : "noticing";
    } else {
      type = "reflecting";
    }
    
    const phrasesForLang = THINKING_ALOUD_PHRASES[language] || THINKING_ALOUD_PHRASES.en;
    const phrases = phrasesForLang[type];
    const phrase = getRandomPhrase(phrases);
    
    // Generate a reason based on the exhibit
    let reason: string | undefined;
    if (type === "showingNext" && exhibit.significance) {
      reason = exhibit.significance.split(".")[0];
    } else if (type === "wondering" && exhibit.description) {
      reason = "there's more here than meets the eye";
    }
    
    thinking.thinkingAloud = { type, phrase, reason };
  }
  
  // Determine if we should back-reference a past stop
  // Only if we have at least 2 previous stops
  const shouldBackReference = previousStops.length >= 2 && Math.random() < 0.35;
  
  if (shouldBackReference) {
    // Find a relevant past stop to reference
    // Prefer stops where we might have lingered (high-quality content)
    const relevantStops = previousStops.filter(prev => {
      // Look for thematic connections
      const sameArtist = prev.exhibit.artist === exhibit.artist;
      const samePeriod = prev.exhibit.period === exhibit.period;
      const sameCulture = prev.exhibit.culture === exhibit.culture;
      const sameTheme = prev.exhibit.significance && exhibit.significance &&
        (prev.exhibit.significance.includes(exhibit.title) || 
         exhibit.significance.includes(prev.exhibit.title));
      
      return sameArtist || samePeriod || sameCulture || sameTheme;
    });
    
    // Fall back to any previous stop (not immediately previous)
    const stopToReference = relevantStops.length > 0 
      ? relevantStops[Math.floor(Math.random() * relevantStops.length)]
      : previousStops.length >= 2 
        ? previousStops[Math.floor(Math.random() * (previousStops.length - 1))] // Skip most recent
        : undefined;
    
    if (stopToReference) {
      // Determine connection type
      const sameArtist = stopToReference.exhibit.artist === exhibit.artist;
      const samePeriod = stopToReference.exhibit.period === exhibit.period;
      
      type BackRefType = "remember" | "earlier" | "contrast" | "continuation";
      let backRefType: BackRefType = "remember";
      let connectionReason = "there's a thread connecting them";
      
      if (sameArtist) {
        backRefType = "continuation";
        connectionReason = `both by ${exhibit.artist}`;
      } else if (samePeriod) {
        backRefType = "earlier";
        connectionReason = "from the same era, but a different perspective";
      } else if (relevantStops.length === 0) {
        // Random connection for contrast
        backRefType = Math.random() > 0.5 ? "contrast" : "remember";
        connectionReason = backRefType === "contrast" 
          ? "they're almost opposites" 
          : "they share something deeper";
      }
      
      const backRefPhrasesForLang = BACK_REFERENCE_PHRASES[language] || BACK_REFERENCE_PHRASES.en;
      const backRefPhrases = backRefPhrasesForLang[backRefType];
      // Note: phraseTemplate is used for logging/debugging if needed
      const _phraseTemplate = getRandomPhrase(backRefPhrases);
      
      thinking.backReference = {
        type: backRefType,
        pastStopTitle: stopToReference.exhibit.title,
        pastStopIndex: stopToReference.order,
        connectionReason,
      };
    }
  }
  
  // Only return if we have at least one thinking element
  if (thinking.thinkingAloud || thinking.backReference) {
    return thinking;
  }
  
  return undefined;
}

// =============================================================================
// MEANING LAYERS GENERATION
// =============================================================================

/**
 * Gentle offer phrases for Layer 2 (deeper context)
 */
const DEEPER_LAYER_OFFER_PHRASES: Record<Language, string[]> = {
  en: [
    "If you want to go a bit deeper...",
    "For those who want more context...",
    "Here's something interesting if you have a moment...",
    "If you're curious about the history...",
    "Want to know why this exists?",
    "There's a story behind this, if you're interested...",
    "For the curious among you...",
  ],
  es: [
    "Si quieres profundizar un poco...",
    "Para los que quieren más contexto...",
    "Aquí hay algo interesante si tienes un momento...",
    "Si tienes curiosidad sobre la historia...",
  ],
  he: [
    "אם רוצים להעמיק קצת...",
    "למי שרוצה יותר הקשר...",
    "הנה משהו מעניין אם יש לך רגע...",
    "אם אתה סקרן לגבי ההיסטוריה...",
  ],
};

/**
 * Generate meaning layers for a stop
 * 
 * Layer 1 (Surface): What it is - short and accessible
 * Layer 2 (Deeper): Why it exists - historical/cultural context
 * Layer 3 (Human): What it reveals about people - universal meaning
 */
function generateMeaningLayers(
  exhibit: ExhibitData,
  phase: NarrativePhase,
  vividDetail: string,
  humanConnection: string,
  language: Language,
  modeDefault?: TourModeConfig["defaultLayerRecommendation"],
): MeaningLayers {
  // ==========================================================================
  // LAYER 1: SURFACE - What it is (short)
  // ==========================================================================
  let surfaceText = "";
  
  if (exhibit.artist && exhibit.date) {
    surfaceText = `This is ${exhibit.title}, created by ${exhibit.artist} around ${exhibit.date}.`;
  } else if (exhibit.artist) {
    surfaceText = `This is ${exhibit.title} by ${exhibit.artist}.`;
  } else if (exhibit.date) {
    surfaceText = `This is ${exhibit.title}, from around ${exhibit.date}.`;
  } else {
    surfaceText = `This is ${exhibit.title}.`;
  }
  
  // Add medium/material if interesting
  if (exhibit.medium && exhibit.medium.length < 50) {
    surfaceText += ` It's made with ${exhibit.medium.toLowerCase()}.`;
  }
  
  const surfaceDuration = Math.round(surfaceText.split(/\s+/).length / 2.5); // ~150 wpm
  
  // ==========================================================================
  // LAYER 2: DEEPER - Why it exists (historical/cultural) - OPTIONAL
  // ==========================================================================
  let deeperText: string | undefined;
  let deeperDuration = 0;
  
  // Extract historical/cultural context from description or significance
  const contextSource = exhibit.significance || exhibit.description || "";
  
  if (contextSource.length > 50) {
    // Extract 1-3 sentences of context
    const sentences = contextSource.split(/[.!?]+/).filter(s => s.trim().length > 20);
    const contextSentences = sentences.slice(0, 2).map(s => s.trim());
    
    if (contextSentences.length > 0) {
      deeperText = contextSentences.join(". ") + ".";
      
      // Add cultural context if available
      if (exhibit.culture && !deeperText.toLowerCase().includes(exhibit.culture.toLowerCase())) {
        deeperText = `In ${exhibit.culture}, ` + deeperText.charAt(0).toLowerCase() + deeperText.slice(1);
      }
      
      // Add period context if available
      if (exhibit.period && !deeperText.toLowerCase().includes(exhibit.period.toLowerCase())) {
        deeperText += ` This was during the ${exhibit.period}.`;
      }
      
      deeperDuration = Math.round(deeperText.split(/\s+/).length / 2.5);
    }
  }
  
  // Get offer phrase for layer 2
  const offerPhrases = DEEPER_LAYER_OFFER_PHRASES[language] || DEEPER_LAYER_OFFER_PHRASES.en;
  const offerPhrase = offerPhrases[Math.floor(Math.random() * offerPhrases.length)];
  
  // ==========================================================================
  // LAYER 3: HUMAN - What it reveals about people (universal)
  // ==========================================================================
  let humanText = humanConnection;
  
  // Enhance with universal framing
  const universalFramings = [
    "This tells us something about all of us: ",
    "What this reveals about people is simple: ",
    "The human story here is: ",
    "What connects this to us today: ",
    "This is really about: ",
  ];
  
  // Only add framing if humanConnection doesn't already have one
  const hasFraming = /this (tells|reveals|shows|is about)/i.test(humanConnection);
  if (!hasFraming && humanConnection.length > 20) {
    const framing = universalFramings[Math.floor(Math.random() * universalFramings.length)];
    humanText = framing + humanConnection.charAt(0).toLowerCase() + humanConnection.slice(1);
  }
  
  const humanDuration = Math.round(humanText.split(/\s+/).length / 2.5);
  
  // ==========================================================================
  // DETERMINE RECOMMENDATION
  // Respect the optional modeDefault override so the planner can inject the
  // tour-mode preference without threading the config through every call.
  // ==========================================================================
  let recommendation: MeaningLayers["recommendation"] = "surface-human";
  
  // Recommend all layers for climax and if deeper content is rich
  if (phase === "climax" && deeperText && deeperText.length > 100) {
    recommendation = "all-layers";
  }
  // Recommend surface-only for orientation (keep it light)
  else if (phase === "orientation") {
    recommendation = "surface-human";
  }
  // If there's no deeper content, just surface + human
  else if (!deeperText) {
    recommendation = "surface-human";
  }
  
  // Mode-level override: the planner passes this at call-time.
  // "all-layers" mode default upgrades recommendations when deeper content
  // exists; "surface-only" mode default downgrades from all-layers.
  if (modeDefault === "all-layers" && deeperText) {
    recommendation = "all-layers";
  } else if (modeDefault === "surface-only") {
    recommendation = "surface-human"; // never skip human layer
  }
  
  return {
    surface: {
      text: surfaceText,
      durationSec: surfaceDuration,
    },
    deeper: deeperText ? {
      text: deeperText,
      durationSec: deeperDuration,
      offerPhrase,
    } : undefined,
    human: {
      text: humanText,
      durationSec: humanDuration,
    },
    defaultLayers: recommendation === "all-layers" ? [1, 2, 3] : [1, 3],
    recommendation,
  };
}

// =============================================================================
// ENVIRONMENT AWARENESS
// =============================================================================

/**
 * Environment acknowledgement phrases by condition
 */
const ENVIRONMENT_PHRASES: Record<Language, {
  crowded: string[];
  quiet: string[];
  noisy: string[];
  dim: string[];
  bright: string[];
  tired: string[];
  rushed: string[];
  lightingNote: string[];
}> = {
  en: {
    crowded: [
      "It's a bit busy here, so let's focus on one key detail.",
      "Lots of people around this one — must be worth the crowd.",
      "It's crowded, but there's a reason everyone's here.",
      "Don't worry about the crowd. Just focus on this...",
    ],
    quiet: [
      "It's nice and quiet here. Let's take our time.",
      "We have this space to ourselves for a moment.",
      "The quiet here is part of the experience.",
    ],
    noisy: [
      "It's a bit noisy, but try to tune it out...",
      "I know it's loud in here. Just focus on what I'm showing you.",
      "Let's block out the noise and look closely...",
    ],
    dim: [
      "The lighting is low here — deliberately so.",
      "They keep it dim to protect the piece. Look carefully.",
      "Your eyes will adjust. The darkness is intentional.",
    ],
    bright: [
      "The light here is beautiful on this piece.",
      "Notice how the light catches it from this angle.",
      "They've lit this one perfectly.",
    ],
    tired: [
      "Let's take a lighter stop here. You've earned it.",
      "I can tell we've been walking a while. This one's quick.",
      "Let's rest our minds for a moment before the next big one.",
      "This is a gentler stop. Take a breath.",
    ],
    rushed: [
      "We're a bit pressed for time, so I'll keep this brief.",
      "Quick stop here — but it's worth seeing.",
      "Let me give you the essentials on this one.",
    ],
    lightingNote: [
      "This piece changes depending on where you stand.",
      "Move a little to the left — the light hits it differently.",
      "The way they've lit this... watch how it shifts as you move.",
    ],
  },
  es: {
    crowded: [
      "Hay bastante gente aquí, así que enfoquémonos en un detalle clave.",
      "Mucha gente alrededor — debe valer la pena.",
    ],
    quiet: [
      "Está tranquilo aquí. Tomemos nuestro tiempo.",
      "Tenemos este espacio para nosotros por un momento.",
    ],
    noisy: [
      "Está un poco ruidoso, pero intenta ignorarlo...",
      "Sé que está ruidoso. Solo enfócate en lo que te muestro.",
    ],
    dim: [
      "La iluminación es baja aquí — a propósito.",
      "Lo mantienen oscuro para proteger la pieza.",
    ],
    bright: [
      "La luz aquí es hermosa en esta pieza.",
      "Nota cómo la luz la atrapa desde este ángulo.",
    ],
    tired: [
      "Tomemos una parada más ligera aquí. Te lo has ganado.",
      "Esta es una parada más suave. Respira.",
    ],
    rushed: [
      "Estamos un poco apurados, así que seré breve.",
      "Parada rápida aquí — pero vale la pena verla.",
    ],
    lightingNote: [
      "Esta pieza cambia según dónde te pares.",
      "Muévete un poco — la luz la golpea diferente.",
    ],
  },
  he: {
    crowded: [
      "יש פה קצת עומס, אז בואו נתמקד בפרט אחד מרכזי.",
      "הרבה אנשים סביב זה — כנראה שווה את ההמתנה.",
    ],
    quiet: [
      "שקט ונעים כאן. בואו ניקח את הזמן שלנו.",
      "יש לנו את המקום לעצמנו לרגע.",
    ],
    noisy: [
      "קצת רועש כאן, אבל נסה להתעלם...",
      "אני יודע שרועש. פשוט התמקד במה שאני מראה לך.",
    ],
    dim: [
      "התאורה נמוכה כאן — בכוונה.",
      "הם שומרים על חושך כדי להגן על היצירה.",
    ],
    bright: [
      "האור כאן יפהפה על היצירה הזו.",
      "שים לב איך האור תופס אותה מזווית זו.",
    ],
    tired: [
      "בואו ניקח תחנה קלה יותר. מגיע לך.",
      "זו תחנה עדינה יותר. קח נשימה.",
    ],
    rushed: [
      "אנחנו קצת לחוצים בזמן, אז אהיה קצר.",
      "תחנה מהירה כאן — אבל שווה לראות.",
    ],
    lightingNote: [
      "היצירה הזו משתנה בהתאם למקום שאתה עומד בו.",
      "זוז קצת — האור פוגע בה אחרת.",
    ],
  },
};

/**
 * Estimate environment signals based on stop position and time
 * Uses defaults if sensors are unavailable
 */
function estimateEnvironment(
  stopIndex: number,
  totalStops: number,
  phase: NarrativePhase
): EnvironmentSignals {
  // Estimate fatigue based on position in tour
  let fatigueLevel: EnvironmentSignals["fatigueLevel"] = "fresh";
  const progress = stopIndex / totalStops;
  
  if (progress < 0.2) {
    fatigueLevel = "fresh";
  } else if (progress < 0.4) {
    fatigueLevel = "engaged";
  } else if (progress < 0.7) {
    fatigueLevel = "tiring";
  } else if (progress < 0.9) {
    fatigueLevel = "tired";
  } else {
    fatigueLevel = "exhausted";
  }
  
  // Default environment (can be updated by sensors later)
  return {
    crowdLevel: "moderate",  // Default assumption
    noiseLevel: "quiet",     // Museums are usually quiet
    lighting: "normal",      // Default
    fatigueLevel,
    timePressure: "normal",
    signalSource: "estimate",
  };
}

/**
 * Generate environment adjustments based on signals
 */
function generateEnvironmentAdjustments(
  environment: EnvironmentSignals,
  phase: NarrativePhase,
  language: Language
): EnvironmentAdjustments {
  const phrases = ENVIRONMENT_PHRASES[language] || ENVIRONMENT_PHRASES.en;
  const adjustments: EnvironmentAdjustments = {
    durationMultiplier: 1.0,
    shortenNarration: false,
    skipDeeperLayer: false,
    suggestBreak: false,
  };
  
  // Crowd adjustments
  if (environment.crowdLevel === "crowded" || environment.crowdLevel === "packed") {
    adjustments.acknowledgement = getRandomPhrase(phrases.crowded);
    adjustments.focusRecommendation = "single-detail";
    adjustments.shortenNarration = true;
    adjustments.durationMultiplier = 0.8;
  } else if (environment.crowdLevel === "empty" || environment.crowdLevel === "quiet") {
    // Sometimes mention the quiet (not always)
    if (Math.random() > 0.7) {
      adjustments.acknowledgement = getRandomPhrase(phrases.quiet);
    }
    adjustments.durationMultiplier = 1.2; // More time when quiet
  }
  
  // Noise adjustments (only if not already acknowledging crowds)
  if (!adjustments.acknowledgement && environment.noiseLevel === "noisy") {
    adjustments.acknowledgement = getRandomPhrase(phrases.noisy);
    adjustments.shortenNarration = true;
  }
  
  // Lighting acknowledgement
  if (!adjustments.acknowledgement && environment.lighting === "dim") {
    adjustments.acknowledgement = getRandomPhrase(phrases.dim);
  } else if (!adjustments.acknowledgement && environment.lighting === "dramatic") {
    // Sometimes mention dramatic lighting
    if (Math.random() > 0.6) {
      adjustments.acknowledgement = getRandomPhrase(phrases.lightingNote);
    }
  }
  
  // Fatigue adjustments
  if (environment.fatigueLevel === "tired" || environment.fatigueLevel === "exhausted") {
    if (!adjustments.acknowledgement) {
      adjustments.acknowledgement = getRandomPhrase(phrases.tired);
    }
    adjustments.shortenNarration = true;
    adjustments.skipDeeperLayer = true;
    adjustments.durationMultiplier = Math.min(adjustments.durationMultiplier, 0.7);
    
    // Suggest break at exhaustion (except during climax)
    if (environment.fatigueLevel === "exhausted" && phase !== "climax") {
      adjustments.suggestBreak = true;
    }
  }
  
  // Time pressure adjustments
  if (environment.timePressure === "rushed" || environment.timePressure === "urgent") {
    if (!adjustments.acknowledgement) {
      adjustments.acknowledgement = getRandomPhrase(phrases.rushed);
    }
    adjustments.shortenNarration = true;
    adjustments.skipDeeperLayer = true;
    adjustments.durationMultiplier = environment.timePressure === "urgent" ? 0.5 : 0.7;
  }
  
  return adjustments;
}

// =============================================================================
// CURATOR INSIGHTS (INSIDER KNOWLEDGE)
// =============================================================================

/**
 * Curator insight lead-in phrases by type.
 * These signal to the visitor that they're getting privileged access.
 */
const CURATOR_INSIGHT_LEADS: Record<Language, Record<CuratorInsight["type"], string[]>> = {
  en: {
    debate: [
      "Curators still debate this...",
      "There's disagreement among scholars about...",
      "Not everyone agrees on this, but...",
      "The experts are still arguing over...",
      "Here's something the placard won't tell you...",
    ],
    display: [
      "This wasn't always displayed like this...",
      "They used to show this differently...",
      "The way this is hung has a story...",
      "This display decision was controversial...",
      "There's a reason it's positioned this way now...",
    ],
    placement: [
      "There's a reason this is placed here...",
      "This position in the gallery isn't random...",
      "Notice what they put next to it...",
      "The curators wanted you to see this after...",
      "The placement tells you something...",
    ],
    acquisition: [
      "The story of how this got here...",
      "The museum almost didn't get this...",
      "Getting this piece was complicated...",
      "There's drama behind this acquisition...",
      "This arrived here under unusual circumstances...",
    ],
    restoration: [
      "This has been restored, and not everyone was happy about it...",
      "Look closely — this was once in pieces...",
      "The restoration revealed something unexpected...",
      "We almost lost this, but...",
      "What you see now isn't what they saw 50 years ago...",
    ],
    hidden: [
      "Most visitors walk right past this detail...",
      "Here's what the crowds miss...",
      "Almost nobody notices this, but...",
      "If you look very closely, you'll see...",
      "There's a secret hidden in plain sight...",
    ],
  },
  es: {
    debate: [
      "Los curadores todavía debaten esto...",
      "No todos están de acuerdo en esto, pero...",
      "Aquí hay algo que el cartel no te dirá...",
    ],
    display: [
      "Esto no siempre se exhibió así...",
      "Solían mostrar esto de manera diferente...",
      "La forma en que está colgado tiene una historia...",
    ],
    placement: [
      "Hay una razón por la que esto está aquí...",
      "Esta posición en la galería no es aleatoria...",
      "Nota lo que pusieron al lado...",
    ],
    acquisition: [
      "La historia de cómo esto llegó aquí...",
      "El museo casi no obtiene esto...",
      "Hay drama detrás de esta adquisición...",
    ],
    restoration: [
      "Esto ha sido restaurado, y no todos estuvieron contentos...",
      "Mira de cerca — esto una vez estuvo en pedazos...",
      "La restauración reveló algo inesperado...",
    ],
    hidden: [
      "La mayoría de los visitantes pasan de largo este detalle...",
      "Aquí está lo que las multitudes se pierden...",
      "Casi nadie nota esto, pero...",
    ],
  },
  he: {
    debate: [
      "האוצרים עדיין מתווכחים על זה...",
      "לא כולם מסכימים על זה, אבל...",
      "הנה משהו שהשלט לא יגיד לך...",
    ],
    display: [
      "זה לא תמיד הוצג ככה...",
      "הם היו מראים את זה אחרת...",
      "לאופן התצוגה יש סיפור...",
    ],
    placement: [
      "יש סיבה שזה ממוקם כאן...",
      "המיקום הזה בגלריה לא מקרי...",
      "שים לב מה שמו לידו...",
    ],
    acquisition: [
      "הסיפור של איך זה הגיע לכאן...",
      "המוזיאון כמעט לא קיבל את זה...",
      "יש דרמה מאחורי הרכישה הזו...",
    ],
    restoration: [
      "זה שוחזר, ולא כולם היו מרוצים...",
      "תסתכל מקרוב — זה פעם היה בחתיכות...",
      "השחזור חשף משהו בלתי צפוי...",
    ],
    hidden: [
      "רוב המבקרים עוברים ליד הפרט הזה...",
      "הנה מה שההמונים מפספסים...",
      "כמעט אף אחד לא שם לב לזה, אבל...",
    ],
  },
};

/**
 * Interpretation labels for non-grounded insights
 */
const INTERPRETATION_LABELS: Record<Language, string[]> = {
  en: [
    "At least, that's one interpretation.",
    "Of course, we can't know for certain.",
    "This is my reading of it, anyway.",
    "Scholars have different views on this.",
  ],
  es: [
    "Al menos, esa es una interpretación.",
    "Por supuesto, no podemos saberlo con certeza.",
    "Esta es mi lectura, de todos modos.",
  ],
  he: [
    "לפחות, זו פרשנות אחת.",
    "כמובן, אנחנו לא יכולים לדעת בוודאות.",
    "זו הקריאה שלי לזה, בכל מקרה.",
  ],
};

/**
 * Determine if this stop should have a curator insight.
 * 
 * RULES:
 * - Only 1-2 insights per tour (RARE)
 * - Only on high-quality stops (climax or high confidence)
 * - Must have enough content to generate insight
 * - Random chance to prevent predictability
 */
function shouldHaveCuratorInsight(
  stopIndex: number,
  totalStops: number,
  phase: NarrativePhase,
  exhibit: ExhibitData,
  insightsAlreadyAssigned: number,
  maxInsights: number = 2,
  chanceDelta: number = 0,
): boolean {
  // Maximum insights per tour (mode-configurable)
  if (insightsAlreadyAssigned >= maxInsights) return false;
  
  // Must be past orientation phase (not too early)
  if (phase === "orientation") return false;
  
  // Higher chance for climax stops
  const isClimax = phase === "climax";
  
  // Higher chance for high-confidence exhibits with rich content
  const hasRichContent = (exhibit.significance && exhibit.significance.length > 100) ||
                         (exhibit.description && exhibit.description.length > 200);
  
  // Base chance + mode delta
  let chance = 0.15 + chanceDelta;
  
  if (isClimax) chance += 0.25;
  if (hasRichContent) chance += 0.15;
  if (exhibit.confidence >= 0.8) chance += 0.1;
  
  // Position-based: prefer middle-to-late stops
  const position = stopIndex / totalStops;
  if (position > 0.4 && position < 0.8) chance += 0.1;
  
  return Math.random() < Math.max(0, chance);
}

/**
 * Determine insight type based on exhibit content
 */
function determineInsightType(exhibit: ExhibitData): CuratorInsight["type"] {
  const text = [exhibit.description, exhibit.significance].filter(Boolean).join(" ").toLowerCase();
  
  // Check for content that suggests specific types
  if (text.includes("debate") || text.includes("controversy") || text.includes("disagree")) {
    return "debate";
  }
  if (text.includes("restored") || text.includes("conservation") || text.includes("damaged")) {
    return "restoration";
  }
  if (text.includes("acquired") || text.includes("donated") || text.includes("purchased")) {
    return "acquisition";
  }
  if (text.includes("display") || text.includes("exhibition") || text.includes("hung")) {
    return "display";
  }
  if (text.includes("detail") || text.includes("hidden") || text.includes("notice")) {
    return "hidden";
  }
  
  // Default to hidden (most universally applicable)
  const types: CuratorInsight["type"][] = ["hidden", "placement", "debate"];
  return types[Math.floor(Math.random() * types.length)];
}

/**
 * Generate a curator insight for a stop
 */
function generateCuratorInsight(
  exhibit: ExhibitData,
  language: Language
): CuratorInsight | undefined {
  const insightType = determineInsightType(exhibit);
  
  // Get lead-in phrases
  const leadIns = CURATOR_INSIGHT_LEADS[language]?.[insightType] || CURATOR_INSIGHT_LEADS.en[insightType];
  const leadIn = leadIns[Math.floor(Math.random() * leadIns.length)];
  
  // Generate content based on type and exhibit
  let content = "";
  let isGrounded = false;
  let source: string | undefined;
  
  // Try to extract content from exhibit data
  const significanceText = exhibit.significance || "";
  const descriptionText = exhibit.description || "";
  
  switch (insightType) {
    case "debate":
      content = significanceText.includes("debate") || significanceText.includes("controversy")
        ? extractSentenceContaining(significanceText, ["debate", "controversy", "disagree"]) || 
          "the true meaning of this piece is still contested."
        : "there's more to this than the label suggests.";
      isGrounded = significanceText.length > 50;
      break;
      
    case "restoration":
      content = significanceText.includes("restored") || descriptionText.includes("conservation")
        ? extractSentenceContaining(significanceText + " " + descriptionText, ["restored", "conservation", "damaged"]) ||
          "this piece has been through a lot to look like this today."
        : "what you're seeing has been carefully preserved and sometimes altered.";
      isGrounded = significanceText.includes("restored") || descriptionText.includes("conservation");
      break;
      
    case "hidden":
      content = exhibit.visualDetails 
        ? `Look at ${extractFirstDetail(exhibit.visualDetails)}. Most people miss it entirely.`
        : "there's a detail here that rewards a closer look.";
      isGrounded = !!exhibit.visualDetails;
      break;
      
    case "placement":
      content = exhibit.department
        ? `The curators placed this in ${exhibit.department} for a reason. Think about what came before and after.`
        : "the position of this piece in the gallery tells a story.";
      isGrounded = false;
      break;
      
    case "acquisition":
      content = significanceText.includes("acquired") || significanceText.includes("donated")
        ? extractSentenceContaining(significanceText, ["acquired", "donated", "purchased", "gift"]) ||
          "the journey of this piece to the museum is a story in itself."
        : "getting this piece here wasn't straightforward.";
      isGrounded = significanceText.includes("acquired") || significanceText.includes("donated");
      break;
      
    case "display":
      content = "the way you see this now is a curatorial choice. It hasn't always been this way.";
      isGrounded = false;
      break;
  }
  
  // Add interpretation label if not grounded
  let interpretationLabel: string | undefined;
  if (!isGrounded) {
    const labels = INTERPRETATION_LABELS[language] || INTERPRETATION_LABELS.en;
    interpretationLabel = labels[Math.floor(Math.random() * labels.length)];
  }
  
  // Add source if grounded
  if (isGrounded && exhibit.sourceUrl) {
    source = exhibit.sourceUrl;
  }
  
  return {
    type: insightType,
    content,
    leadIn,
    isGrounded,
    source,
    interpretationLabel,
  };
}

/**
 * Extract a sentence containing any of the given keywords
 */
function extractSentenceContaining(text: string, keywords: string[]): string | undefined {
  const sentences = text.split(/[.!?]+/).filter(s => s.trim().length > 20);
  for (const sentence of sentences) {
    const lower = sentence.toLowerCase();
    if (keywords.some(kw => lower.includes(kw))) {
      return sentence.trim();
    }
  }
  return undefined;
}

/**
 * Extract the first visual detail
 */
function extractFirstDetail(visualDetails: string): string {
  const details = visualDetails.split(/[,;.]/).filter(d => d.trim().length > 10);
  return details[0]?.trim().toLowerCase() || "the subtle details";
}

// =============================================================================
// ADAPTIVE CLOSING LOOPS
// =============================================================================

/**
 * Closing loop templates for summarizing what's emerging
 */
const CLOSING_LOOP_TEMPLATES: Record<Language, {
  summary: string[];
  reframe: string[];
  lookAhead: string[];
}> = {
  en: {
    summary: [
      "So far, we've seen {count} pieces that all share something: {thread}.",
      "What's emerging here is a pattern: {thread}.",
      "Notice what connects these pieces: {thread}.",
      "Step back for a moment. What we're really looking at is {thread}.",
      "These aren't random stops. They all touch on {thread}.",
    ],
    reframe: [
      "But it's not just about {oldFrame}. It's really about {newFrame}.",
      "The theme I started with was {oldFrame}. Now I'm thinking it's more about {newFrame}.",
      "What started as {oldFrame} is becoming something deeper: {newFrame}.",
      "I thought I'd show you {oldFrame}. But you're showing me it's about {newFrame}.",
    ],
    lookAhead: [
      "The next piece changes everything.",
      "What's coming next will surprise you.",
      "Hold that thought. Something's coming that will connect it.",
      "We're building to something. Stay with me.",
      "The best is still ahead.",
    ],
  },
  es: {
    summary: [
      "Hasta ahora, hemos visto {count} piezas que comparten algo: {thread}.",
      "Lo que está surgiendo es un patrón: {thread}.",
      "Nota lo que conecta estas piezas: {thread}.",
    ],
    reframe: [
      "Pero no se trata solo de {oldFrame}. Realmente se trata de {newFrame}.",
      "El tema con el que empecé era {oldFrame}. Ahora pienso que es más sobre {newFrame}.",
    ],
    lookAhead: [
      "La siguiente pieza cambia todo.",
      "Lo que viene te sorprenderá.",
      "Estamos construyendo hacia algo. Quédate conmigo.",
    ],
  },
  he: {
    summary: [
      "עד כה, ראינו {count} יצירות שמשתפות משהו: {thread}.",
      "מה שמתגלה כאן הוא דפוס: {thread}.",
      "שים לב למה שמחבר את היצירות האלה: {thread}.",
    ],
    reframe: [
      "אבל זה לא רק על {oldFrame}. זה באמת על {newFrame}.",
      "הנושא שהתחלתי איתו היה {oldFrame}. עכשיו אני חושב שזה יותר על {newFrame}.",
    ],
    lookAhead: [
      "היצירה הבאה משנה הכל.",
      "מה שמגיע יפתיע אותך.",
      "אנחנו בונים למשהו. הישאר איתי.",
    ],
  },
};

/**
 * Curiosity style phrases for personalized reflections
 */
const CURIOSITY_STYLE_PHRASES: Record<Language, Record<EngagementSignals["curiosityStyle"], string[]>> = {
  en: {
    explorer: [
      "You wanted to see everything. I love that.",
      "Your curiosity took you everywhere today.",
      "You covered more ground than most — and noticed more too.",
    ],
    contemplative: [
      "You took your time. That's rare, and it shows.",
      "You let the pieces speak to you. Not everyone does that.",
      "You lingered where others rushed. That's how you see what matters.",
    ],
    efficient: [
      "You knew what you wanted and went for it.",
      "You were focused today. That's a skill.",
      "You didn't waste time — and you still saw what mattered.",
    ],
    questioner: [
      "You asked questions. That means you were really thinking.",
      "Your questions showed you were engaging deeply.",
      "The questions you asked — those are the right ones.",
    ],
    unknown: [
      "Everyone experiences art differently. Today was your way.",
      "Your path through this museum was uniquely yours.",
      "However you experienced this — it was the right way for you.",
    ],
  },
  es: {
    explorer: ["Querías verlo todo. Me encanta eso."],
    contemplative: ["Te tomaste tu tiempo. Eso es raro, y se nota."],
    efficient: ["Sabías lo que querías y fuiste por ello."],
    questioner: ["Hiciste preguntas. Eso significa que realmente estabas pensando."],
    unknown: ["Cada uno experimenta el arte de manera diferente."],
  },
  he: {
    explorer: ["רצית לראות הכל. אני אוהב את זה."],
    contemplative: ["לקחת את הזמן. זה נדיר, וזה ניכר."],
    efficient: ["ידעת מה אתה רוצה והלכת על זה."],
    questioner: ["שאלת שאלות. זה אומר שבאמת חשבת."],
    unknown: ["כל אחד חווה אמנות אחרת."],
  },
};

/**
 * Journey acknowledgement phrases
 */
const JOURNEY_ACKNOWLEDGEMENT_PHRASES: Record<Language, string[]> = {
  en: [
    "Of everything we saw today, you spent the most time with {piece}. I noticed.",
    "You lingered at {piece}. There's a reason for that.",
    "Something about {piece} caught you. I could tell.",
    "The way you looked at {piece} — that was your moment today.",
  ],
  es: [
    "De todo lo que vimos hoy, pasaste más tiempo con {piece}. Lo noté.",
    "Te quedaste en {piece}. Hay una razón para eso.",
  ],
  he: [
    "מכל מה שראינו היום, בילית הכי הרבה זמן עם {piece}. שמתי לב.",
    "התעכבת ב-{piece}. יש סיבה לזה.",
  ],
};

/**
 * Determine if this stop should have a closing loop
 * (every 2-3 stops after the first couple)
 */
function shouldHaveClosingLoop(
  stopIndex: number,
  totalStops: number,
  phase: NarrativePhase
): boolean {
  // A real guide doesn't pause every 3 stops to summarize. The tour IS
  // the summary. Only provide a single closing loop at the tour's
  // midpoint for longer tours (6+ stops). Shorter tours don't need one.
  if (totalStops < 6) return false;
  if (phase === "orientation") return false;
  if (stopIndex >= totalStops - 1) return false;
  
  // Single midpoint loop — only the stop closest to the halfway mark
  const midpoint = Math.floor(totalStops / 2);
  return stopIndex === midpoint;
}

// =============================================================================
// INTERACTIVE ENGAGEMENT — prompt selection and generation
// =============================================================================

/**
 * Templates for each engagement type, keyed by language.
 * Each entry provides the spoken prompt and a graceful decline phrase.
 */
const ENGAGEMENT_TEMPLATES: Record<
  EngagementType,
  Record<"en" | "he", { prompts: string[]; decline: string }>
> = {
  "go-deeper": {
    en: {
      prompts: [
        "Would you like to go deeper here?",
        "There's more to this story — shall I continue?",
        "Shall I tell you what lies beneath the surface?",
      ],
      decline: "No worries — let's keep moving.",
    },
    he: {
      prompts: [
        "רוצה לשמוע עוד על זה?",
        "יש עוד לסיפור הזה — להמשיך?",
      ],
      decline: "בסדר גמור — נמשיך הלאה.",
    },
  },
  "related-story": {
    en: {
      prompts: [
        "Would you like to hear a related story?",
        "This reminds me of something — want to hear it?",
        "There's a fascinating connection here — shall I share it?",
      ],
      decline: "That's alright — we have plenty ahead.",
    },
    he: {
      prompts: [
        "רוצה לשמוע סיפור קשור?",
        "יש כאן קשר מרתק — לספר?",
      ],
      decline: "בסדר — יש עוד הרבה לפנינו.",
    },
  },
  compare: {
    en: {
      prompts: [
        "Want to see how this connects to something we saw earlier?",
        "Remember what we saw a few stops back? There's a hidden link.",
        "This piece and an earlier one share a secret — curious?",
      ],
      decline: "No problem — let's continue our path.",
    },
    he: {
      prompts: [
        "רוצה לראות איך זה מתקשר למה שראינו קודם?",
        "יש קשר נסתר לתחנה קודמת — רוצה לשמוע?",
      ],
      decline: "בסדר — נמשיך במסלול.",
    },
  },
  "personal-reflection": {
    en: {
      prompts: [
        "Take a moment — what does this remind you of?",
        "Before we move on, pause for a second. What do you feel here?",
        "What's the first memory that comes to mind when you look at this?",
      ],
      decline: "That's okay — some things need no words.",
    },
    he: {
      prompts: [
        "רגע — על מה זה מזכיר לך?",
        "מה אתה מרגיש כשאתה מסתכל על זה?",
      ],
      decline: "בסדר — לפעמים אין צורך במילים.",
    },
  },
};

/**
 * Determine whether this stop should carry an engagement prompt.
 *
 * Rules:
 *  - Never on the first stop (let the visitor settle in)
 *  - Never on the last stop (closing handles engagement)
 *  - Not back-to-back: at least 2 stops between prompts
 *  - Higher probability on rising/climax stops
 *  - Reduced frequency in quick mode
 */
function shouldHaveEngagement(
  stopIndex: number,
  totalStops: number,
  phase: NarrativePhase,
  lastPromptIndex: number,
  tourMode: TourMode,
): boolean {
  // Never first or last
  if (stopIndex === 0 || stopIndex >= totalStops - 1) return false;

  // Enforce spacing
  const minGap = tourMode === "deep" ? 2 : 3;
  if (stopIndex - lastPromptIndex < minGap) return false;

  // Base probability varies by mode
  let chance: number;
  switch (tourMode) {
    case "quick":  chance = 0.25; break;
    case "deep":   chance = 0.50; break;
    default:       chance = 0.40; break;
  }

  // Phase bonus
  if (phase === "rising")  chance += 0.10;
  if (phase === "climax")  chance += 0.15;

  return Math.random() < chance;
}

/**
 * Pick the best engagement type for a given stop context.
 *
 * Selection priority:
 *  1. "go-deeper"   — when a deeper layer exists and isn't already auto-included
 *  2. "compare"     — when there's a plausible link to an earlier stop
 *  3. "related-story" — when exhibit has rich significance or artistBio
 *  4. "personal-reflection" — climax/reflection phases, or as fallback
 */
function pickEngagementType(
  stop: { exhibit: ExhibitData; meaningLayers: MeaningLayers; phase: NarrativePhase },
  previousStops: PlannedStop[],
  autoIncludeDeeperLayers: boolean,
): EngagementType {
  // 1. Deeper layer available and not auto-included
  if (stop.meaningLayers.deeper && !autoIncludeDeeperLayers) {
    return "go-deeper";
  }

  // 2. Link to an earlier stop (shared artist, culture, or period)
  if (previousStops.length >= 2) {
    const current = stop.exhibit;
    const linked = previousStops.some(
      p =>
        (current.artist && p.exhibit.artist === current.artist) ||
        (current.culture && p.exhibit.culture === current.culture) ||
        (current.period && p.exhibit.period === current.period),
    );
    if (linked) return "compare";
  }

  // 3. Rich content → related story
  if (
    (stop.exhibit.significance && stop.exhibit.significance.length > 120) ||
    (stop.exhibit.artistBio && stop.exhibit.artistBio.length > 80)
  ) {
    return "related-story";
  }

  // 4. Reflective phases → personal reflection
  if (stop.phase === "climax" || stop.phase === "reflection") {
    return "personal-reflection";
  }

  // Fallback
  return "related-story";
}

/**
 * Generate a related-story snippet from exhibit data.
 * Draws on artistBio, significance, or cultural context.
 */
function generateRelatedStory(exhibit: ExhibitData): string {
  if (exhibit.artistBio && exhibit.artistBio.length > 40) {
    return `Here's something most people don't know: ${exhibit.artistBio.split(/[.!?]/)[0]}.`;
  }
  if (exhibit.significance && exhibit.significance.length > 40) {
    const firstSentence = exhibit.significance.split(/[.!?]/)[0];
    return `There's an interesting side-note: ${firstSentence}.`;
  }
  if (exhibit.culture) {
    return `In ${exhibit.culture} tradition, works like this often carried hidden meanings that only initiates would understand.`;
  }
  return `There's a small, surprising detail here that changes how you see the whole piece.`;
}

/**
 * Find a comparable earlier stop for a "compare" prompt.
 */
function findComparableStop(
  current: ExhibitData,
  previousStops: PlannedStop[],
): PlannedStop | undefined {
  return previousStops.find(
    p =>
      (current.artist && p.exhibit.artist === current.artist) ||
      (current.culture && p.exhibit.culture === current.culture) ||
      (current.period && p.exhibit.period === current.period),
  );
}

/**
 * Build an EngagementPrompt for a stop.
 */
function buildEngagementPrompt(
  type: EngagementType,
  stop: { exhibit: ExhibitData; meaningLayers: MeaningLayers },
  previousStops: PlannedStop[],
  language: Language,
): EngagementPrompt {
  const lang = (language === "en" || language === "he") ? language : "en";
  const templates = ENGAGEMENT_TEMPLATES[type][lang];
  const promptText = templates.prompts[Math.floor(Math.random() * templates.prompts.length)];

  let acceptAction: EngagementAction;
  let declineAction: EngagementAction = { type: "continue", content: templates.decline };

  switch (type) {
    case "go-deeper":
      acceptAction = { type: "play-deeper-layer" };
      break;

    case "related-story":
      acceptAction = {
        type: "play-related-story",
        content: generateRelatedStory(stop.exhibit),
      };
      break;

    case "compare": {
      const comparable = findComparableStop(stop.exhibit, previousStops);
      if (comparable) {
        const sharedTrait = stop.exhibit.artist === comparable.exhibit.artist
          ? `the hand of ${stop.exhibit.artist}`
          : stop.exhibit.culture === comparable.exhibit.culture
            ? `the ${stop.exhibit.culture} tradition`
            : `the ${stop.exhibit.period} period`;
        acceptAction = {
          type: "redirect-to-stop",
          targetStopOrder: comparable.order,
          content: `Let's step back for a moment to ${comparable.exhibit.title}. Both pieces share ${sharedTrait}, but look how differently they express it.`,
        };
      } else {
        // Fallback to related story if no comparable found
        acceptAction = {
          type: "play-related-story",
          content: generateRelatedStory(stop.exhibit),
        };
      }
      break;
    }

    case "personal-reflection":
      acceptAction = { type: "continue" };
      break;
  }

  return { type, promptText, acceptAction, declineAction };
}

// =============================================================================

/**
 * Find the emerging thread from previous stops
 */
function findEmergingThread(previousStops: PlannedStop[], theme: TourTheme): string {
  // Look for common elements
  const artists = previousStops.map(s => s.exhibit.artist).filter(Boolean);
  const periods = previousStops.map(s => s.exhibit.period).filter(Boolean);
  const cultures = previousStops.map(s => s.exhibit.culture).filter(Boolean);
  
  // Check for repeated artists
  const artistCounts = new Map<string, number>();
  artists.forEach(a => artistCounts.set(a!, (artistCounts.get(a!) || 0) + 1));
  const repeatedArtist = [...artistCounts.entries()].find(([_, count]) => count >= 2);
  
  if (repeatedArtist) {
    return `the vision of ${repeatedArtist[0]}`;
  }
  
  // Check for common periods
  const periodCounts = new Map<string, number>();
  periods.forEach(p => periodCounts.set(p!, (periodCounts.get(p!) || 0) + 1));
  const repeatedPeriod = [...periodCounts.entries()].find(([_, count]) => count >= 2);
  
  if (repeatedPeriod) {
    return `how ${repeatedPeriod[0]} shaped our world`;
  }
  
  // Check for common cultures
  const cultureCounts = new Map<string, number>();
  cultures.forEach(c => cultureCounts.set(c!, (cultureCounts.get(c!) || 0) + 1));
  const repeatedCulture = [...cultureCounts.entries()].find(([_, count]) => count >= 2);
  
  if (repeatedCulture) {
    return `the spirit of ${repeatedCulture[0]}`;
  }
  
  // Fall back to theme
  return theme.name.toLowerCase();
}

/**
 * Generate a theme reframe based on what's emerged
 */
function generateThemeReframe(
  theme: TourTheme,
  previousStops: PlannedStop[],
  language: Language
): string {
  const templates = CLOSING_LOOP_TEMPLATES[language]?.reframe || CLOSING_LOOP_TEMPLATES.en.reframe;
  const template = templates[Math.floor(Math.random() * templates.length)];
  
  // Old frame is the original theme
  const oldFrame = theme.name.toLowerCase();
  
  // New frame is derived from what we've actually seen
  const humanConnections = previousStops.map(s => s.humanConnection).filter(Boolean);
  let newFrame = "what it means to be human";
  
  if (humanConnections.length > 0) {
    // Extract common themes from human connections
    const combined = humanConnections.join(" ").toLowerCase();
    if (combined.includes("love") || combined.includes("connection")) {
      newFrame = "connection and belonging";
    } else if (combined.includes("power") || combined.includes("control")) {
      newFrame = "the struggle for meaning";
    } else if (combined.includes("beauty") || combined.includes("see")) {
      newFrame = "how we see and are seen";
    } else if (combined.includes("time") || combined.includes("memory")) {
      newFrame = "time and memory";
    } else if (combined.includes("fear") || combined.includes("hope")) {
      newFrame = "fear and hope";
    }
  }
  
  return template.replace("{oldFrame}", oldFrame).replace("{newFrame}", newFrame);
}

/**
 * Generate a closing loop for a stop
 */
function generateClosingLoop(
  previousStops: PlannedStop[],
  theme: TourTheme,
  language: Language
): ClosingLoop {
  const templates = CLOSING_LOOP_TEMPLATES[language] || CLOSING_LOOP_TEMPLATES.en;
  
  // Generate summary
  const summaryTemplate = templates.summary[Math.floor(Math.random() * templates.summary.length)];
  const emergingThread = findEmergingThread(previousStops, theme);
  const emergingSummary = summaryTemplate
    .replace("{count}", previousStops.length.toString())
    .replace("{thread}", emergingThread);
  
  // Generate reframe
  const themeReframe = generateThemeReframe(theme, previousStops, language);
  
  // Generate look ahead (optional, ~50% chance)
  let lookAhead: string | undefined;
  if (Math.random() > 0.5) {
    lookAhead = templates.lookAhead[Math.floor(Math.random() * templates.lookAhead.length)];
  }
  
  return {
    emergingSummary,
    themeReframe,
    lookAhead,
  };
}

// =============================================================================
// REFLECTIVE CHECK-IN GENERATION
// =============================================================================

/**
 * Whether a stop should have a reflective check-in.
 *
 * Rules:
 *   - Every 2-3 stops, starting after stop 1
 *   - Never on the first stop (orientation handles that)
 *   - Never on a stop that already has a closingLoop (avoid stacking)
 *   - Never on the very last stop (final reflection handles that)
 */
function shouldHaveCheckIn(
  stopIndex: number,
  totalStops: number,
  hasClosingLoop: boolean,
): boolean {
  if (stopIndex === 0) return false;
  if (stopIndex >= totalStops - 1) return false;
  if (hasClosingLoop) return false;

  // Check-in interval: every 2 stops, offset by 1 from the closing loop
  // so they interleave.  Closing loop uses offset 2 + interval 3.
  // Check-in uses offset 1 + interval 2-3.
  const candidateInterval = 2;
  const candidateOffset = 1;
  return (stopIndex - candidateOffset) % candidateInterval === 0 && stopIndex >= candidateOffset;
}

/**
 * Check-in question templates — warm, conversational, non-judgmental.
 */
const CHECKIN_QUESTIONS: string[] = [
  "What caught your eye first? Before I said anything — what did you notice?",
  "If you had to describe this piece to someone who'd never see it, what would you say?",
  "Does this remind you of anything? Not art — something from your own life.",
  "What's the one detail here you'll remember tomorrow?",
  "If the artist were standing here, what would you ask them?",
];

const CHECKIN_FOLLOWUPS: string[] = [
  "Take your time. There's no wrong answer.",
  "Just curious. We can keep moving whenever you're ready.",
  "It's fine if nothing comes to mind. Sometimes a piece just needs to sit with you.",
  "No pressure — I just like hearing what people notice.",
];

/**
 * Build the adaptations map for each response type.
 */
function buildCheckInAdaptations(): Record<CheckInResponseType, CheckInAdaptation> {
  return {
    "fits-well": {
      paceMultiplier: 1.0,
      depthLevel: "normal",
      guideAck: "Great. Let's keep going just like this.",
    },
    "surprise-me": {
      paceMultiplier: 1.05,
      depthLevel: "normal",
      guideAck: "You want surprises? I've got a few up my sleeve. Let's shake things up.",
    },
    "more-context": {
      paceMultiplier: 0.9,
      depthLevel: "deep",
      guideAck: "I'll bring more background into the story. You'll get the full picture.",
    },
    "less-detail": {
      paceMultiplier: 1.15,
      depthLevel: "surface",
      guideAck: "Understood. I'll keep it tighter from here — just the good stuff.",
    },
    "go-deeper": {
      paceMultiplier: 0.85,
      depthLevel: "deep",
      guideAck: "Let's go all in. I'll give you everything I've got on these next pieces.",
    },
    "no-response": {
      paceMultiplier: 1.0,
      depthLevel: "normal",
      guideAck: "", // silence is fine — guide just carries on
    },
  };
}

/**
 * Generate a reflective check-in for a specific stop.
 */
function generateReflectiveCheckIn(
  stopIndex: number,
): ReflectiveCheckIn {
  const question = CHECKIN_QUESTIONS[stopIndex % CHECKIN_QUESTIONS.length];
  const followUp = CHECKIN_FOLLOWUPS[stopIndex % CHECKIN_FOLLOWUPS.length];
  const responses = buildCheckInAdaptations();

  return { question, followUp, responses, atStopIndex: stopIndex };
}

// =============================================================================

/**
 * Determine curiosity style from engagement signals
 */
export function determineCuriosityStyle(signals: EngagementSignals): EngagementSignals["curiosityStyle"] {
  const { lingeredStops, skippedStops, questionTopics, deeperLayersRequested } = signals;
  
  // Questioner: asked multiple questions
  if (questionTopics.length >= 2) return "questioner";
  
  // Contemplative: lingered on many stops
  if (lingeredStops.length >= 3) return "contemplative";
  
  // Efficient: skipped some stops, requested few deeper layers
  if (skippedStops.length >= 2 && deeperLayersRequested.length === 0) return "efficient";
  
  // Explorer: saw everything, requested deeper layers
  if (skippedStops.length === 0 && deeperLayersRequested.length >= 2) return "explorer";
  
  return "unknown";
}

/**
 * Generate personalized final reflection based on journey
 */
export function generatePersonalizedReflection(
  stops: PlannedStop[],
  engagement: EngagementSignals,
  theme: TourTheme,
  language: Language
): PersonalizedReflection {
  const curiosityStyle = determineCuriosityStyle(engagement);
  
  // Journey acknowledgement - what they lingered on
  const journeyTemplates = JOURNEY_ACKNOWLEDGEMENT_PHRASES[language] || JOURNEY_ACKNOWLEDGEMENT_PHRASES.en;
  let journeyAcknowledgement = "";
  
  if (engagement.lingeredStops.length > 0) {
    const lingerIndex = engagement.lingeredStops[0];
    const lingeredStop = stops[lingerIndex];
    if (lingeredStop) {
      const template = journeyTemplates[Math.floor(Math.random() * journeyTemplates.length)];
      journeyAcknowledgement = template.replace("{piece}", `"${lingeredStop.exhibit.title}"`);
    }
  }
  
  // Resonance observation
  const resonanceObservation = engagement.lingeredStops.length > 0
    ? "Something here spoke to you today. Trust that."
    : "Every piece you saw left something with you.";
  
  // Curiosity style note
  const styleTemplates = CURIOSITY_STYLE_PHRASES[language]?.[curiosityStyle] || 
                         CURIOSITY_STYLE_PHRASES.en[curiosityStyle];
  const curiosityStyleNote = styleTemplates[Math.floor(Math.random() * styleTemplates.length)];
  
  // Personalized theme
  const personalizedTheme = engagement.questionTopics.length > 0
    ? `You asked about ${engagement.questionTopics[0]}. Keep asking. That's where the meaning is.`
    : `${theme.name} was our theme. But your theme was whatever moved you.`;
  
  // Closing invitation
  const closingInvitation = language === "es"
    ? "Vuelve cuando quieras. Las piezas estarán aquí, pero tú serás diferente."
    : language === "he"
    ? "תחזור מתי שתרצה. היצירות יהיו כאן, אבל אתה תהיה שונה."
    : "Come back whenever you want. The pieces will be here, but you'll be different.";
  
  return {
    journeyAcknowledgement,
    resonanceObservation,
    curiosityStyleNote,
    personalizedTheme,
    closingInvitation,
  };
}

// =============================================================================
// THEME SCORING
// =============================================================================

/**
 * Score how well an exhibit fits a theme
 */
function scoreThemeFit(exhibit: ExhibitData, theme: TourTheme): number {
  const text = [
    exhibit.title,
    exhibit.description,
    exhibit.significance,
    exhibit.culture,
    exhibit.period,
    exhibit.department,
  ].filter(Boolean).join(" ").toLowerCase();
  
  let score = 0;
  for (const keyword of theme.keywords) {
    if (text.includes(keyword.toLowerCase())) {
      score += 1;
    }
  }
  
  // Normalize to 0-1
  return Math.min(score / 3, 1);
}

/**
 * Select the best theme for a set of exhibits
 */
export function selectBestTheme(exhibits: ExhibitData[]): TourTheme {
  let bestTheme = TOUR_THEMES["human-condition"];
  let bestScore = 0;
  
  for (const theme of Object.values(TOUR_THEMES)) {
    let totalScore = 0;
    for (const exhibit of exhibits) {
      totalScore += scoreThemeFit(exhibit, theme);
    }
    
    if (totalScore > bestScore) {
      bestScore = totalScore;
      bestTheme = theme;
    }
  }
  
  return bestTheme;
}

// =============================================================================
// CLIMAX CONTEXT GENERATION
// =============================================================================

/**
 * Generate the climax context for a stop, tying it to the narrative arc.
 */
function generateClimaxContext(
  exhibit: ExhibitData,
  previousStops: PlannedStop[],
  theme: TourTheme,
  narrativeQuestion: NarrativeQuestion,
): ClimaxContext {
  // Reference 1–2 earlier stops that built toward this moment
  const buildsOnStops: number[] = [];
  const refStops: PlannedStop[] = [];

  // Prefer rising-phase stops (they set up the climax)
  for (let j = previousStops.length - 1; j >= 0 && refStops.length < 2; j--) {
    if (previousStops[j].phase === "rising" || previousStops[j].phase === "orientation") {
      refStops.push(previousStops[j]);
      buildsOnStops.push(j);
    }
  }

  // Tension build — reference earlier stops
  let tensionBuild: string;
  if (refStops.length >= 2) {
    tensionBuild =
      `Everything we've explored — from "${refStops[1].exhibit.title}" ` +
      `to "${refStops[0].exhibit.title}" — has been building to this moment.`;
  } else if (refStops.length === 1) {
    tensionBuild =
      `Remember "${refStops[0].exhibit.title}"? That was the question. This is the answer.`;
  } else {
    tensionBuild = "Everything we've seen so far has been leading here.";
  }

  // Why this is the peak — derive from exhibit significance
  const sig = exhibit.significance || exhibit.description || "";
  let whyThisIsThePeak: string;
  if (sig.length > 30) {
    whyThisIsThePeak =
      `This isn't just another piece on the tour. ${sig.split(".")[0]}. ` +
      `That's what makes it the heart of everything we've been exploring.`;
  } else {
    whyThisIsThePeak =
      `Of everything in this museum, this is where the theme hits hardest. ` +
      `This is the piece that makes the whole story click.`;
  }

  // Question payoff — tie to narrative question
  const questionPayoff =
    `Our question — "${narrativeQuestion.shortForm}" — finds its most ` +
    `powerful answer here. Not a final answer. But the one that changes how you ` +
    `see everything that came before.`;

  return { tensionBuild, whyThisIsThePeak, questionPayoff, buildsOnStops };
}

// =============================================================================
// DRAMATIC REORDERING — place masterpieces in the climax zone
// =============================================================================

/**
 * How "dramatic" an exhibit is — higher = better for climax.
 *
 * Uses theme fit, richness of metadata (significance, description,
 * visual detail), and presence of conflict-adjacent keywords.
 */
function scoreDramaticWeight(exhibit: ExhibitData, theme: TourTheme): number {
  let weight = scoreThemeFit(exhibit, theme); // 0–1

  // Richness bonus: longer descriptions indicate richer stories
  const descLen = (exhibit.description || "").length + (exhibit.significance || "").length;
  weight += Math.min(descLen / 500, 0.4); // up to 0.4

  // Conflict keywords boost
  const text = `${exhibit.description || ""} ${exhibit.significance || ""}`.toLowerCase();
  const conflictKeywords = [
    "controversy", "debate", "struggle", "revolution", "break",
    "sacrifice", "mystery", "masterpiece", "famous", "iconic",
    "power", "death", "transform", "radical", "provocative",
  ];
  const conflictHits = conflictKeywords.filter(k => text.includes(k)).length;
  weight += Math.min(conflictHits * 0.15, 0.5);

  // Visual detail bonus
  if (exhibit.visualDetails) weight += 0.15;

  return weight;
}

/**
 * Reorder selected exhibits so the most dramatic pieces land in the
 * climax zone (roughly the 60–85% range by position).
 *
 * Strategy:
 *   1. Score every exhibit by dramatic weight
 *   2. Partition into zones by target position
 *   3. Place the highest-weight exhibits into the climax slots
 *   4. Place the lightest into orientation
 *   5. Distribute the rest across rising/reflection naturally
 *
 * This prevents the best pieces from being wasted early or buried
 * at the end.
 */
function dramaticReorder(
  exhibits: ExhibitData[],
  theme: TourTheme,
): ExhibitData[] {
  const n = exhibits.length;
  if (n <= 2) return exhibits; // too few to reorder meaningfully

  // Score and rank
  const scored = exhibits.map(e => ({
    exhibit: e,
    drama: scoreDramaticWeight(e, theme),
  }));

  // Zone boundaries (must match determinePhase thresholds)
  const orientEnd = Math.max(1, Math.ceil(n * 0.15));
  const risingEnd = Math.max(orientEnd + 1, Math.ceil(n * 0.60));
  const climaxEnd = Math.max(risingEnd + 1, Math.ceil(n * 0.85));
  // reflection = climaxEnd .. n-1

  // Sort by drama descending
  const ranked = [...scored].sort((a, b) => b.drama - a.drama);

  // Allocate slots
  const climaxSlotCount = climaxEnd - risingEnd;
  const orientSlotCount = orientEnd;
  const reflectionSlotCount = n - climaxEnd;
  const risingSlotCount = risingEnd - orientEnd;

  // Pull exhibits into zones
  const climaxExhibits = ranked.splice(0, climaxSlotCount).map(s => s.exhibit);
  // Lightest for orientation
  const orientExhibits = ranked.splice(-orientSlotCount, orientSlotCount).map(s => s.exhibit);
  // Reflection: next-lightest
  const reflectionExhibits = ranked.splice(-reflectionSlotCount, reflectionSlotCount).map(s => s.exhibit);
  // Remaining = rising
  const risingExhibits = ranked.map(s => s.exhibit);

  // Assemble in order
  const reordered = [
    ...orientExhibits,
    ...risingExhibits,
    ...climaxExhibits,
    ...reflectionExhibits,
  ];

  console.log(
    `[TourPlanner] Dramatic reorder: orientation=${orientExhibits.length}, ` +
    `rising=${risingExhibits.length}, climax=${climaxExhibits.length}, ` +
    `reflection=${reflectionExhibits.length}`,
  );

  return reordered;
}

// =============================================================================
// WALKING COMMENTARY GENERATOR
// =============================================================================

/**
 * Generate walking commentary for the walk TOWARD a stop.
 *
 * Uses the previous stop, the current stop's exhibit data, and spatial
 * context to produce three components:
 *   1. passingBy      — what the visitor walks through
 *   2. narrativeBridge — how the previous stop feeds the next
 *   3. lookFor         — a specific thing to notice along the way
 */
function generateWalkingCommentary(
  previousStop: PlannedStop,
  currentExhibit: ExhibitData,
  currentPhase: NarrativePhase,
  theme: TourTheme,
): WalkingCommentary {
  const layers: WalkingLayer[] = [];

  // ── 1. Spatial orientation (passingBy) ─────────────────────────────
  const prevGallery = previousStop.exhibit.galleryLocation
    || previousStop.exhibit.department || "";
  const nextGallery = currentExhibit.galleryLocation
    || currentExhibit.department || "";
  const sameGallery = !!(prevGallery && nextGallery && prevGallery === nextGallery);

  let passingBy: string;
  if (sameGallery) {
    passingBy = `We're staying right here in ${prevGallery}. Take a few steps and shift your attention.`;
  } else if (prevGallery && nextGallery) {
    passingBy = `As we leave ${prevGallery} and walk toward ${nextGallery}, look around you. The space itself is part of the story.`;
  } else if (nextGallery) {
    passingBy = `We're heading into ${nextGallery} now. Notice how the atmosphere changes as we walk.`;
  } else {
    passingBy = "As we walk, let your eyes wander. Museums hide stories in the spaces between the highlights.";
  }
  layers.push("spatial-orientation");

  // ── 2. Narrative bridge ────────────────────────────────────────────
  const prevTitle = previousStop.exhibit.title;

  const BRIDGE_TEMPLATES: Record<NarrativePhase, string[]> = {
    orientation: [
      `What we just saw with "${prevTitle}" was just the surface. We're about to go deeper.`,
      `That was our starting point. Now the story begins to unfold.`,
    ],
    rising: [
      `"${prevTitle}" raised a question. What we're walking toward might sharpen it.`,
      `The thread we started is getting more complex. Keep it in mind as we walk.`,
      `There's a connection between what we just left and where we're going. See if you feel it.`,
    ],
    climax: [
      `Everything so far has been building to what's ahead. This is where the story turns.`,
      `You've been gathering threads. Now they're about to converge.`,
    ],
    reflection: [
      `We're nearing the end. Let what we've seen settle as we walk.`,
      `After everything, this last piece offers a different kind of quiet.`,
    ],
  };

  const pool = BRIDGE_TEMPLATES[currentPhase] || BRIDGE_TEMPLATES.rising;
  const narrativeBridge = pool[Math.floor(Math.random() * pool.length)];
  layers.push("narrative-bridge");

  // ── 3. Look-for detail ─────────────────────────────────────────────
  const lookForOptions = buildLookForOptions(previousStop, currentExhibit, sameGallery);
  const lookFor = lookForOptions[Math.floor(Math.random() * lookForOptions.length)];

  // ── 4. Preview of next idea ────────────────────────────────────────
  let previewNextIdea: string | undefined;
  const nextTitle = currentExhibit.title;
  const nextSignificance = currentExhibit.significance || "";

  const PREVIEW_TEMPLATES: string[][] = [
    // Phase-generic previews using exhibit data
    [`What's waiting for us next turns ${theme.name || "our story"} on its head.`],
    [`In a moment you'll see "${nextTitle}" — and it'll reframe everything we just discussed.`],
    [`The next piece asks a question the last one didn't dare to.`],
  ];
  if (nextSignificance) {
    PREVIEW_TEMPLATES.push([
      `Here's a hint about what's ahead: ${nextSignificance.split(/[.!?]/)[0].trim()}.`,
    ]);
  }
  if (currentPhase === "climax") {
    PREVIEW_TEMPLATES.push([
      `What's ahead is arguably the most important thing we'll see today. Let that sink in as we walk.`,
    ]);
  }
  if (currentPhase === "reflection") {
    PREVIEW_TEMPLATES.push([
      `Our last stop won't give you answers — it'll give you a better question.`,
    ]);
  }
  const previewPool = PREVIEW_TEMPLATES.flat();
  previewNextIdea = previewPool[Math.floor(Math.random() * previewPool.length)];
  layers.push("preview-next-idea");

  // ── 5. Contextual comparison ───────────────────────────────────────
  let contextualComparison: string | undefined;
  const prevMedium = previousStop.exhibit.medium || "";
  const nextMedium = currentExhibit.medium || "";
  const prevPeriod = previousStop.exhibit.period || previousStop.exhibit.year?.toString() || "";
  const nextPeriod = currentExhibit.period || currentExhibit.year?.toString() || "";
  const prevArtist = previousStop.exhibit.artist || previousStop.exhibit.creator || "";
  const nextArtist = currentExhibit.artist || currentExhibit.creator || "";
  const prevCulture = previousStop.exhibit.culture || "";
  const nextCulture = currentExhibit.culture || "";

  const comparisonOptions: string[] = [];

  if (prevMedium && nextMedium && prevMedium !== nextMedium) {
    comparisonOptions.push(
      `We're moving from ${prevMedium} to ${nextMedium} — a different material, a different way of thinking.`,
    );
  }
  if (prevPeriod && nextPeriod && prevPeriod !== nextPeriod) {
    comparisonOptions.push(
      `We're jumping from ${prevPeriod} to ${nextPeriod}. Watch how intent shifts even when the subject doesn't.`,
    );
  }
  if (prevArtist && nextArtist && prevArtist !== nextArtist) {
    comparisonOptions.push(
      `${prevArtist} and ${nextArtist} — two minds, same impulse. See if you agree.`,
    );
  }
  if (prevCulture && nextCulture && prevCulture !== nextCulture) {
    comparisonOptions.push(
      `From ${prevCulture} to ${nextCulture}. Different traditions, but the human need behind them? Identical.`,
    );
  }
  // Generic comparison fallbacks
  comparisonOptions.push(
    `"${prevTitle}" and what's next share more than you'd expect. Keep that in the back of your mind.`,
    `The contrast between what we just left and what's ahead is the whole point.`,
  );

  contextualComparison = comparisonOptions[Math.floor(Math.random() * comparisonOptions.length)];
  layers.push("contextual-comparison");

  return { passingBy, narrativeBridge, lookFor, previewNextIdea, contextualComparison, layers };
}

/**
 * Build a pool of "things to look for on the way" between two stops.
 */
function buildLookForOptions(
  prevStop: PlannedStop,
  nextExhibit: ExhibitData,
  sameGallery: boolean,
): string[] {
  const options: string[] = [];

  // Floor / architectural cues
  if (nextExhibit.floor && prevStop.exhibit.floor && nextExhibit.floor !== prevStop.exhibit.floor) {
    options.push(
      `As you take the stairs or elevator, notice the architecture. Even the building tells a story.`,
    );
  }

  // Culture / period shift
  const prevCulture = prevStop.exhibit.culture || "";
  const nextCulture = nextExhibit.culture || "";
  if (prevCulture && nextCulture && prevCulture !== nextCulture) {
    options.push(
      `We're crossing from ${prevCulture} to ${nextCulture}. Watch how the shapes and materials change around you.`,
    );
  }

  const prevPeriod = prevStop.exhibit.period || "";
  const nextPeriod = nextExhibit.period || "";
  if (prevPeriod && nextPeriod && prevPeriod !== nextPeriod) {
    options.push(
      `We're jumping from ${prevPeriod} to ${nextPeriod}. See if you can spot the moment the style shifts.`,
    );
  }

  // Same gallery — look at the neighbors
  if (sameGallery) {
    options.push(
      "While we're still here, glance at the pieces around us. There's a reason they were placed together.",
    );
  }

  // Generic enriching details
  options.push(
    "Look at the walls and labels as we pass. Sometimes the smallest text tells the biggest story.",
    "Pay attention to the other visitors. Notice what catches their eye — it might surprise you.",
    "Watch the light change as we move. Curators use it like painters use shadow.",
  );

  return options;
}

// =============================================================================
// ORIENTATION GENERATOR
// =============================================================================

/**
 * Build the orientation step that is spoken BEFORE the first object.
 *
 * Draws on:
 *   - museum context  → physical position
 *   - theme + question → story preview
 *   - first 2-3 stops → surprising teasers
 */
function generateOrientation(
  museum: MuseumContext,
  theme: TourTheme,
  narrativeQuestion: NarrativeQuestion,
  stops: PlannedStop[],
): TourOrientation {
  // ── 1. Museum position ──────────────────────────────────────────────
  const firstGallery = stops[0]?.exhibit.galleryLocation
    || stops[0]?.exhibit.department
    || "";
  const floorHint = stops[0]?.exhibit.floor
    ? ` on floor ${stops[0].exhibit.floor}`
    : "";
  const layoutHint = museum.layoutNotes
    ? ` ${museum.layoutNotes}`
    : "";

  const museumPosition = firstGallery
    ? `We're starting in ${firstGallery}${floorHint} at ${museum.name}.${layoutHint}`
    : `We're here at ${museum.name}.${floorHint}${layoutHint} Take a moment to look around — this is where our story begins.`;

  // ── 2. Story preview ────────────────────────────────────────────────
  const storyPreview =
    `The story we're about to follow asks: ${narrativeQuestion.question} ` +
    `Through ${stops.length} stops, we'll uncover different sides of that question. ` +
    `Each piece we see is a chapter, and together they tell one story.`;

  // ── 3. Two teasers from upcoming stops ──────────────────────────────
  const teaserSources = stops.slice(0, Math.min(stops.length, 3));

  const teaser1 = buildTeaser(teaserSources[0]);
  const teaser2 = teaserSources.length >= 2
    ? buildTeaser(teaserSources[1])
    : "There's also something here that's easy to walk past. I'll point it out when we get there.";

  return { museumPosition, storyPreview, teaser1, teaser2 };
}

/**
 * Extract a surprising teaser from a planned stop.
 * Prefers narrative beats (conflict/hook) when available, then
 * falls back to vivid detail + human connection.
 */
function buildTeaser(stop: PlannedStop): string {
  // Teasers should be understated, not clickbait. A real guide doesn't
  // promise revelations — they just start walking and let the art speak.
  if (stop.narrativeBeats?.conflict?.text) {
    const conflict = stop.narrativeBeats.conflict;
    switch (conflict.type) {
      case "contradiction":
      case "irony":
        return `There's an interesting contradiction in one of the pieces. I'll point it out.`;
      case "debate":
        return `One of these has a story that people still disagree about.`;
      case "surprise":
        return `There's a detail in one piece that's easy to miss. I'll make sure you see it.`;
      case "unresolved-mystery":
        return `One of these still has an open question. Nobody's sure of the answer.`;
      case "personal-cost":
        return `There's a personal story behind one of these that changes how you see it.`;
      default:
        break;
    }
  }

  // Fallback: hook type
  if (stop.narrativeBeats?.hook) {
    return `There's a good story waiting at the first stop. Let's go see it.`;
  }

  // Last resort: vivid detail
  if (stop.vividDetail) {
    return `There's a tiny detail most people miss. I'll show you exactly where to look.`;
  }

  return `Something ahead is going to surprise you. I'll let it speak for itself.`;
}

// =============================================================================
// MAIN PLANNER
// =============================================================================

// =============================================================================
// TOUR MODES — duration & depth presets
// =============================================================================

/**
 * Tour mode determines the overall duration, stop count, level of detail,
 * and pacing of the tour.
 *
 *  quick     — 20-30 min, 4-5 stops, surface content, brisk pacing
 *  standard  — 60-90 min, 6-8 stops, surface + human layers, normal pacing
 *  deep      — 90-120 min, 8-12 stops, all layers by default, slow pacing
 */
export type TourMode = "quick" | "standard" | "deep";

/**
 * Internal config derived from a TourMode.
 * The planner and scriptwriter read these values to adapt behaviour.
 */
export interface TourModeConfig {
  /** Display label */
  label: string;
  /** Target number of stops */
  targetStops: number;
  /** Target total duration in minutes */
  durationMinutes: number;
  /** Maximum minutes per stop (scripting budget) */
  maxMinutesPerStop: number;
  /** Default meaning-layer recommendation override */
  defaultLayerRecommendation: "surface-only" | "surface-human" | "all-layers";
  /** Maximum curator insights allowed in the tour */
  maxCuratorInsights: number;
  /** Base probability boost/penalty for curator insights */
  curatorInsightChanceDelta: number;
  /** Whether the scriptwriter should include the reflection act */
  includeReflectionAct: boolean;
  /** Whether deeper layers are auto-included (not just offered) */
  autoIncludeDeeperLayers: boolean;
  /** Whether closing loops are enabled (mid-tour summaries) */
  enableClosingLoops: boolean;
}

export const TOUR_MODE_CONFIGS: Record<TourMode, TourModeConfig> = {
  quick: {
    label: "Quick Highlights",
    targetStops: 5,
    durationMinutes: 25,
    maxMinutesPerStop: 5,
    defaultLayerRecommendation: "surface-human",
    maxCuratorInsights: 1,
    curatorInsightChanceDelta: -0.10,
    includeReflectionAct: false,
    autoIncludeDeeperLayers: false,
    enableClosingLoops: false,
  },
  standard: {
    label: "Standard Tour",
    targetStops: 7,
    durationMinutes: 75,
    maxMinutesPerStop: 10,
    defaultLayerRecommendation: "surface-human",
    maxCuratorInsights: 2,
    curatorInsightChanceDelta: 0,
    includeReflectionAct: true,
    autoIncludeDeeperLayers: false,
    enableClosingLoops: true,
  },
  deep: {
    label: "Deep Dive",
    targetStops: 10,
    durationMinutes: 105,
    maxMinutesPerStop: 12,
    defaultLayerRecommendation: "all-layers",
    maxCuratorInsights: 4,
    curatorInsightChanceDelta: 0.15,
    includeReflectionAct: true,
    autoIncludeDeeperLayers: true,
    enableClosingLoops: true,
  },
};

/**
 * Resolve a TourMode (or undefined) into a concrete config.
 * Falls back to "standard" when no mode is specified.
 */
export function resolveModeConfig(mode?: TourMode): TourModeConfig {
  return TOUR_MODE_CONFIGS[mode ?? "standard"];
}

// =============================================================================

export interface PlannerOptions {
  targetStops?: number;
  durationMinutes?: number;
  language?: Language;
  forceTheme?: string;
  /** Tour mode — overrides targetStops and durationMinutes when set */
  tourMode?: TourMode;
}

/**
 * Plan a tour from exhibits
 * 
 * This is Stage 1 of tour generation:
 * - Selects and orders stops
 * - Determines narrative structure
 * - Extracts vivid details and human connections
 * - Does NOT write guideScriptSSML
 */
export function planTour(
  exhibits: ExhibitData[],
  museum: MuseumContext,
  options: PlannerOptions = {}
): PlannedTour {
  const {
    language = "en",
    forceTheme,
    tourMode,
  } = options;

  // Resolve mode → concrete config; explicit targetStops/durationMinutes
  // override the mode defaults so callers keep full control.
  const modeConfig = resolveModeConfig(tourMode);
  const resolvedMode: TourMode = tourMode ?? "standard";
  const targetStops  = options.targetStops  ?? modeConfig.targetStops;
  const durationMinutes = options.durationMinutes ?? modeConfig.durationMinutes;
  
  console.log(`[TourPlanner] Planning tour with ${exhibits.length} exhibits (mode=${resolvedMode})`);
  
  // Select theme
  const theme = forceTheme && TOUR_THEMES[forceTheme]
    ? TOUR_THEMES[forceTheme]
    : selectBestTheme(exhibits);
  
  console.log(`[TourPlanner] Selected theme: ${theme.name}`);

  // Generate emotional arc and narrative question for the theme
  const emotionalArc = generateEmotionalArc(theme);
  const narrativeQuestion = generateNarrativeQuestion(theme, exhibits, targetStops);
  console.log(`[TourPlanner] Narrative question: "${narrativeQuestion.shortForm}"`);
  
  // Score and sort exhibits by theme fit
  const scoredExhibits = exhibits
    .map(e => ({ exhibit: e, score: scoreThemeFit(e, theme) }))
    .sort((a, b) => b.score - a.score);
  
  // Select top exhibits for tour
  const rawSelectedExhibits = scoredExhibits.slice(0, targetStops).map(s => s.exhibit);

  // Dramatically reorder: place the most powerful pieces in the climax
  // zone so the last third builds tension instead of random highlights.
  const selectedExhibits = dramaticReorder(rawSelectedExhibits, theme);
  
  console.log(`[TourPlanner] Selected ${selectedExhibits.length} stops (reordered for climax)`);
  
  // Calculate duration per stop
  const durationPerStop = Math.floor(durationMinutes / selectedExhibits.length);
  
  // Build planned stops
  const plannedStops: PlannedStop[] = [];
  let curatorInsightsAssigned = 0; // Track to enforce rarity (max 2 per tour)
  let lastEngagementIndex = -Infinity; // Track spacing for engagement prompts

  // Pre-compute which stops get a human aside (targeting 20–30%)
  const asideSlots = selectAsideSlots(selectedExhibits.length);

  // Pre-compute which stops are agency moments (≥ 2 per tour)
  const agencySlots = selectAgencySlots(selectedExhibits.length);
  const agencyKindsUsed = new Set<AgencyChoiceKind>();

  // Rhythm profile tracking
  const rhythmHistory: RhythmProfile[] = [];
  let rhythmImmersiveCount = 0;

  // Pre-compute which stops get a presence moment (~25%, max 40%)
  const presenceSlots = selectPresenceSlots(selectedExhibits.length);
  const presenceTriggersUsed = new Map<PresenceTrigger, number>();

  // Pre-compute which stops get a hidden detail moment (≥ 2 per tour)
  const hiddenDetailSlots = selectHiddenDetailSlots(selectedExhibits.length);

  // Identify contrast stop pairs (≥ 1 per tour)
  const contrastPairs = identifyContrastStops(selectedExhibits);
  const contrastIndices = new Set(contrastPairs.map(p => p.contrastIndex));

  // Temporal modulation tracking (for variety enforcement)
  let prevTemporalScale: TemporalScale | undefined;
  let temporalConsecutiveCount = 0;

  // Pre-compute which stops get negative guidance (20–40%, no back-to-back)
  const negativeGuidanceSlots = selectNegativeGuidanceSlots(selectedExhibits.length);

  // Infer visitor context for identity mirroring
  const visitorContext = inferVisitorContext(durationMinutes);
  
  for (let i = 0; i < selectedExhibits.length; i++) {
    const exhibit = selectedExhibits[i];
    const phase = determinePhase(i, selectedExhibits.length);
    const previousStop = i > 0 ? plannedStops[i - 1] : null;
    const nextPhase = i < selectedExhibits.length - 1 
      ? determinePhase(i + 1, selectedExhibits.length)
      : null;
    
    // Generate guide intuition based on context
    const guideIntuition = generateGuideIntuition(
      exhibit,
      phase,
      i,
      selectedExhibits.length,
      plannedStops
    );
    
    // Generate guide thinking (awareness and intentionality)
    const guideThinking = generateGuideThinking(
      exhibit,
      phase,
      i,
      selectedExhibits.length,
      plannedStops,
      language
    );
    
    // Extract vivid detail and human connection first (used in layers)
    const vividDetail = extractVividDetail(exhibit);
    const humanConnection = extractHumanConnection(exhibit);
    
    // Generate meaning layers (adapts to visitor curiosity + tour mode)
    const meaningLayers = generateMeaningLayers(
      exhibit,
      phase,
      vividDetail,
      humanConnection,
      language,
      modeConfig.defaultLayerRecommendation,
    );
    
    // Estimate environment signals (can be updated by sensors at runtime)
    const environment = estimateEnvironment(i, selectedExhibits.length, phase);
    
    // Generate environment adjustments
    const environmentAdjustments = generateEnvironmentAdjustments(
      environment,
      phase,
      language
    );
    
    // Generate curator insight (frequency controlled by mode)
    let curatorInsight: CuratorInsight | undefined;
    if (shouldHaveCuratorInsight(i, selectedExhibits.length, phase, exhibit, curatorInsightsAssigned, modeConfig.maxCuratorInsights, modeConfig.curatorInsightChanceDelta)) {
      curatorInsight = generateCuratorInsight(exhibit, language);
      if (curatorInsight) {
        curatorInsightsAssigned++;
        console.log(`[TourPlanner] Curator insight assigned to stop ${i + 1}: ${curatorInsight.type}`);
      }
    }
    
    // Generate closing loop (every 2-3 stops; disabled in quick mode)
    let closingLoop: ClosingLoop | undefined;
    if (modeConfig.enableClosingLoops && shouldHaveClosingLoop(i, selectedExhibits.length, phase)) {
      closingLoop = generateClosingLoop(plannedStops, theme, language);
      console.log(`[TourPlanner] Closing loop at stop ${i + 1}`);
    }

    // Reflective check-in (every 2-3 stops, interleaved with closing loops)
    let reflectiveCheckIn: ReflectiveCheckIn | undefined;
    if (shouldHaveCheckIn(i, selectedExhibits.length, !!closingLoop)) {
      reflectiveCheckIn = generateReflectiveCheckIn(i);
      console.log(`[TourPlanner] Reflective check-in at stop ${i + 1}`);
    }
    
    // Interactive engagement prompt (periodic, context-aware)
    let engagementPrompt: EngagementPrompt | undefined;
    if (shouldHaveEngagement(i, selectedExhibits.length, phase, lastEngagementIndex, resolvedMode)) {
      const engagementType = pickEngagementType(
        { exhibit, meaningLayers, phase },
        plannedStops,
        modeConfig.autoIncludeDeeperLayers,
      );
      engagementPrompt = buildEngagementPrompt(engagementType, { exhibit, meaningLayers }, plannedStops, language);
      lastEngagementIndex = i;
      console.log(`[TourPlanner] Engagement prompt at stop ${i + 1}: ${engagementType}`);
    }
    
    // Ambient audio layers — select soundscapes/clips based on exhibit context
    const ambientCtx = buildSelectionContext(
      exhibit,
      getPhaseEmotionalTone(phase),
      phase,
      i,
      selectedExhibits.length,
    );
    const ambientAudio = selectAmbientLayers(ambientCtx);
    if (ambientAudio.enabled) {
      console.log(`[TourPlanner] Ambient audio at stop ${i + 1}: ${ambientAudio.layers.map(l => l.label).join(", ")}`);
    }
    
    // ── Narrative beats (hook, conflict, connection, reflection) ─────────
    const prevBeats = plannedStops.length > 0
      ? plannedStops[plannedStops.length - 1].narrativeBeats ?? null
      : null;
    const narrativeBeats = generateNarrativeBeats(
      exhibit,
      phase,
      narrativeQuestion,
      i,
      selectedExhibits.length,
      prevBeats,
    );
    // Fill in the stop thread for this stop
    if (narrativeQuestion.stopThreads[i]) {
      narrativeQuestion.stopThreads[i].facet = narrativeBeats.connection.facet;
      narrativeQuestion.stopThreads[i].partialAnswer = narrativeBeats.connection.text;
      narrativeQuestion.stopThreads[i].buildsOn = i > 0
        ? `Builds on "${narrativeQuestion.stopThreads[i - 1]?.facet || "the previous stop"}"`
        : null;
    }

    // ── Climax context (only for climax-phase stops) ──────────────────
    let climaxContext: ClimaxContext | undefined;
    if (phase === "climax") {
      climaxContext = generateClimaxContext(
        exhibit,
        plannedStops,
        theme,
        narrativeQuestion,
      );
      console.log(`[TourPlanner] Climax context at stop ${i + 1}: builds on stops [${climaxContext.buildsOnStops.join(", ")}]`);
    }

    // ── Walking commentary (for all stops except the first) ────────────
    let walkingCommentary: WalkingCommentary | undefined;
    if (previousStop) {
      walkingCommentary = generateWalkingCommentary(
        previousStop,
        exhibit,
        phase,
        theme,
      );
    }

    // Apply duration adjustment from environment, capped by mode
    const adjustedDuration = Math.min(
      Math.round(durationPerStop * environmentAdjustments.durationMultiplier),
      modeConfig.maxMinutesPerStop,
    );
    
    // ── Assign typed narrative role ──────────────────────────────────
    const { role: assignedRole, explanation: roleExplanation } = assignNarrativeRole(
      phase, exhibit, theme.id, i, selectedExhibits.length,
    );

    // ── Sensory cue (ground narration in physical experience) ──────────
    const sensoryCue = generateSensoryCue(exhibit);

    // ── Emotional intent (deliberate emotional modulation) ────────────
    const prevIntent: EmotionalIntent | null = plannedStops.length > 0
      ? plannedStops[plannedStops.length - 1].emotionalIntent
      : null;
    const emotionalIntent = assignEmotionalIntent(exhibit, assignedRole, prevIntent);

    // ── Guide aside (controlled human interjection, 20–30% of stops) ─
    const guideAside = generateGuideAside(exhibit, emotionalIntent, i, asideSlots[i]);

    // ── Agency moment (visitor choice point, ≥ 2 per tour) ───────────
    const agencyMoment = generateAgencyMoment(
      exhibit, assignedRole, phase, i, agencySlots[i], agencyKindsUsed,
    );

    // ── Rhythm profile (pacing shape) ────────────────────────────────
    const rhythmProfile = assignRhythmProfile(
      assignedRole, rhythmHistory, rhythmImmersiveCount,
    );
    rhythmHistory.push(rhythmProfile);
    if (rhythmProfile === "immersive") rhythmImmersiveCount++;

    // ── Guide presence moment (embodied space awareness) ─────────────
    const guidePresenceMoment = generatePresenceMoment(
      exhibit, i, presenceSlots[i], presenceTriggersUsed,
    );

    // ── Hidden detail moment (things most visitors miss) ─────────────
    const hiddenDetailMoment = generateHiddenDetail(
      exhibit, i, hiddenDetailSlots[i],
    );

    // ── Contrast stop (less-famous paired with famous) ───────────────
    let contrastStop: ContrastStop | undefined;
    if (contrastIndices.has(i)) {
      const pair = contrastPairs.find(p => p.contrastIndex === i)!;
      contrastStop = generateContrastStop(
        exhibit,
        selectedExhibits[pair.famousIndex],
        i,
      );
      console.log(
        `[TourPlanner] Contrast stop ${i + 1}: "${exhibit.title}" ↔ "${selectedExhibits[pair.famousIndex].title}"`,
      );
    }

    // ── Curiosity setup (mystery / question / tension) ────────────────
    let curiositySetup: CuriositySetup | undefined;
    const curiosityCount = plannedStops.filter(s => s.curiositySetup).length;
    if (shouldHaveCuriosity(i, selectedExhibits.length, phase, assignedRole, curiosityCount)) {
      curiositySetup = generateCuriositySetup(exhibit, i, selectedExhibits.length);
    }

    // ── Temporal modulation ───────────────────────────────────────────
    const temporalMod = generateTemporalModulation(
      exhibit, i, selectedExhibits.length,
      prevTemporalScale, temporalConsecutiveCount,
    );
    if (temporalMod.scale === prevTemporalScale) {
      temporalConsecutiveCount++;
    } else {
      temporalConsecutiveCount = 1;
    }
    prevTemporalScale = temporalMod.scale;

    const plannedStop: PlannedStop = {
      order: i + 1,
      phase,
      exhibit,
      narrativeRole: assignedRole,
      narrativeRoleExplanation: roleExplanation,
      transitionFromPrevious: generateTransitionFrom(phase, previousStop, exhibit),
      transitionToNext: generateTransitionTo(phase, nextPhase),
      emotionalTone: getPhaseEmotionalTone(phase),
      vividDetail,
      humanConnection,
      meaningLayers,
      guideIntuition,
      guideThinking,
      environment,
      environmentAdjustments,
      curatorInsight,
      closingLoop,
      reflectiveCheckIn,
      engagementPrompt,
      ambientAudio,
      narrativeBeats,
      climaxContext,
      walkingCommentary,
      storyThreadLinks: [],  // Assigned later by assignStoryThreadLinks()
      curiositySetup,
      sensoryCue,
      emotionalIntent,
      guideAside,
      agencyMoment,
      rhythmProfile,
      guidePresenceMoment,
      hiddenDetailMoment,
      contrastStop,
      memoryAnchor: generateMemoryAnchor(exhibit, i),
      existentialContext: generateExistentialContext(exhibit, i, selectedExhibits.length),
      temporalModulation: temporalMod,
      personalization: generateStopPersonalization(
        assignedRole, rhythmProfile, emotionalIntent,
        i, selectedExhibits.length,
      ),
      negativeGuidance: negativeGuidanceSlots.has(i)
        ? generateNegativeGuidance(exhibit, i)
        : undefined,
      visitorMirroring: generateVisitorMirroring(visitorContext, emotionalIntent, i),
      spatialNarrative: generateSpatialNarrative(
        exhibit, i, selectedExhibits.length, assignedRole, emotionalIntent,
        i > 0 ? selectedExhibits[i - 1] : null,
      ),
      guideConfidence: generateGuideConfidence(exhibit, emotionalIntent, assignedRole, i),
      tourAct: 1 as TourActNumber, // placeholder — reassigned by buildActStructure post-loop
      durationMin: adjustedDuration,
      provenance: {
        type: exhibit.dataSource === "museum-api" ? "museum-verified" 
              : exhibit.dataSource === "iiif" ? "web-sourced"
              : "general-context",
        confidence: exhibit.confidence >= 0.8 ? "high" 
                    : exhibit.confidence >= 0.5 ? "medium" 
                    : "low",
        sources: exhibit.sourceUrl 
          ? [{ type: "museum-api" as const, name: museum.name, url: exhibit.sourceUrl }]
          : [],
      },
    };
    
    plannedStops.push(plannedStop);
  }
  
  // Get personal takeaway for the theme
  const personalTakeaway = getPersonalTakeaway(theme.id);

  // ═══════════════════════════════════════════════════════════════════════
  // CONSTRAINT ENFORCEMENT — smooth geography, logical theme progression,
  // no unjustified backtracking, minimal walking, maximum impact.
  // Tours that violate constraints are reordered; if still failing the
  // enforcement result is logged and the best attempt is used.
  // ═══════════════════════════════════════════════════════════════════════
  const enforcement: EnforcementResult = enforceConstraints(plannedStops, {
    durationMinutes,
    theme,
    maxAttempts: 3,
  });

  const constraintDiag = getConstraintDiagnostic(enforcement.validation);
  console.log(`[TourPlanner] Constraints ${constraintDiag}`);

  // Use the (possibly reordered) stops
  const finalStops = enforcement.stops;

  if (enforcement.wasReordered) {
    console.log(
      `[TourPlanner] Stops reordered for constraint compliance ` +
      `(attempts=${enforcement.attempts}, score=${enforcement.validation.overallScore})`,
    );
  }
  if (!enforcement.passed) {
    console.warn(
      `[TourPlanner] ⚠ Tour did not fully satisfy constraints after ${enforcement.attempts} attempts. ` +
      `Failed: [${enforcement.validation.failedConstraints.join(", ")}]. ` +
      `Using best attempt (score=${enforcement.validation.overallScore}).`,
    );
    for (const c of enforcement.validation.constraints) {
      if (!c.passed && c.violations.length > 0) {
        console.warn(`  [${c.id}] ${c.violations[0]}`);
      }
    }
  }

  // ═══════════════════════════════════════════════════════════════════════
  // NARRATIVE ROLE VALIDATION
  // Ensures ≥ 4 distinct roles, orientation first, cooldown last,
  // emotional-peak in the final third.
  // ═══════════════════════════════════════════════════════════════════════
  const roleValidation = validateNarrativeRoles(
    finalStops.map(s => s.narrativeRole),
  );
  if (!roleValidation.valid) {
    console.warn(
      `[TourPlanner] ⚠ Narrative role validation failed:\n` +
      roleValidation.errors.map(e => `  - ${e}`).join("\n"),
    );
    // Auto-repair: re-assign roles based on position to satisfy constraints
    repairNarrativeRoles(finalStops);
    const recheck = validateNarrativeRoles(finalStops.map(s => s.narrativeRole));
    if (recheck.valid) {
      console.log(`[TourPlanner] Narrative roles repaired successfully.`);
    } else {
      console.warn(
        `[TourPlanner] Narrative roles still invalid after repair:\n` +
        recheck.errors.map(e => `  - ${e}`).join("\n"),
      );
    }
  } else {
    console.log(
      `[TourPlanner] Narrative roles valid — ` +
      `${new Set(finalStops.map(s => s.narrativeRole)).size} distinct roles across ${finalStops.length} stops.`,
    );
  }

  // ═══════════════════════════════════════════════════════════════════════
  // STORY THREADS — Select 2–4 recurring themes and weave them through stops
  // ═══════════════════════════════════════════════════════════════════════
  const storyThreads = selectStoryThreads(
    finalStops.map(s => s.exhibit),
    theme,
  );
  assignStoryThreadLinks(finalStops, storyThreads);

  // Validate thread distribution
  const threadValidation = validateStoryThreads(
    storyThreads,
    finalStops.map(s => s.storyThreadLinks),
  );
  if (!threadValidation.valid) {
    console.warn(
      `[TourPlanner] ⚠ Story thread validation:\n` +
      threadValidation.errors.map(e => `  - ${e}`).join("\n"),
    );
  } else {
    const threadSummary = storyThreads
      .map(t => {
        const count = finalStops.filter(s =>
          s.storyThreadLinks.some(l => l.threadId === t.id),
        ).length;
        return `"${t.label}" (${count} stops)`;
      })
      .join(", ");
    console.log(`[TourPlanner] Story threads assigned: ${threadSummary}`);
  }

  // ═══════════════════════════════════════════════════════════════════════
  // CURIOSITY PAYOFFS — Wire deferred curiosity setups to their target stops
  // ═══════════════════════════════════════════════════════════════════════
  assignCuriosityPayoffs(finalStops);

  const curiosityValidation = validateCuriositySetups(finalStops);
  if (!curiosityValidation.valid) {
    console.warn(
      `[TourPlanner] ⚠ Curiosity setup validation:\n` +
      curiosityValidation.errors.map(e => `  - ${e}`).join("\n"),
    );
  } else {
    const csCount = finalStops.filter(s => s.curiositySetup).length;
    const deferred = finalStops.filter(s => s.curiositySetup?.resolution === "future-stop").length;
    console.log(
      `[TourPlanner] Curiosity setups: ${csCount}/${finalStops.length} stops ` +
      `(${Math.round(csCount / finalStops.length * 100)}%), ${deferred} deferred.`,
    );
  }

  // ═══════════════════════════════════════════════════════════════════════
  // SENSORY CUE VALIDATION — Every stop must have sensory grounding
  // ═══════════════════════════════════════════════════════════════════════
  const sensoryValidation = validateSensoryCues(finalStops);
  if (!sensoryValidation.valid) {
    console.warn(
      `[TourPlanner] ⚠ Sensory cue validation:\n` +
      sensoryValidation.errors.map(e => `  - ${e}`).join("\n"),
    );
  } else {
    const channelCounts: Record<string, number> = {};
    for (const s of finalStops) {
      if (s.sensoryCue) {
        channelCounts[s.sensoryCue.channel] = (channelCounts[s.sensoryCue.channel] || 0) + 1;
      }
    }
    const channelSummary = Object.entries(channelCounts)
      .sort((a, b) => b[1] - a[1])
      .map(([ch, n]) => `${ch}(${n})`)
      .join(", ");
    console.log(
      `[TourPlanner] Sensory cues: all ${finalStops.length} stops grounded. ` +
      `Channels: ${channelSummary}.` +
      (sensoryValidation.abstractStops.length > 0
        ? ` Abstract-rescued: stops [${sensoryValidation.abstractStops.join(", ")}].`
        : ""),
    );
  }

  // ═══════════════════════════════════════════════════════════════════════
  // EMOTIONAL INTENT VALIDATION — No consecutive duplicates
  // ═══════════════════════════════════════════════════════════════════════
  const intentValidation = validateEmotionalIntents(
    finalStops.map(s => s.emotionalIntent),
  );
  if (!intentValidation.valid) {
    console.warn(
      `[TourPlanner] ⚠ Emotional intent validation failed — repairing:\n` +
      intentValidation.errors.map(e => `  - ${e}`).join("\n"),
    );
    repairConsecutiveIntents(finalStops);
    const recheck = validateEmotionalIntents(finalStops.map(s => s.emotionalIntent));
    if (recheck.valid) {
      console.log(`[TourPlanner] Emotional intents repaired successfully.`);
    } else {
      console.warn(
        `[TourPlanner] Emotional intents still have issues after repair:\n` +
        recheck.errors.map(e => `  - ${e}`).join("\n"),
      );
    }
  } else {
    const intentSequence = finalStops.map(s => s.emotionalIntent).join(" → ");
    console.log(`[TourPlanner] Emotional intents: ${intentSequence}`);
  }

  // ═══════════════════════════════════════════════════════════════════════
  // GUIDE ASIDES VALIDATION — 20–30% of stops, ≤ 2 sentences each
  // ═══════════════════════════════════════════════════════════════════════
  const asideValidation = validateGuideAsides(finalStops.map(s => s.guideAside));
  if (!asideValidation.valid) {
    console.warn(
      `[TourPlanner] ⚠ Guide aside validation warnings:\n` +
      asideValidation.errors.map(e => `  - ${e}`).join("\n"),
    );
  } else {
    const asideCount = finalStops.filter(s => s.guideAside).length;
    const typeBreakdown = finalStops
      .filter(s => s.guideAside)
      .reduce((acc, s) => {
        acc[s.guideAside!.type] = (acc[s.guideAside!.type] || 0) + 1;
        return acc;
      }, {} as Record<string, number>);
    const typeSummary = Object.entries(typeBreakdown)
      .map(([t, n]) => `${t}: ${n}`)
      .join(", ");
    console.log(
      `[TourPlanner] Guide asides: ${asideCount}/${finalStops.length} stops ` +
      `(${(asideValidation.asideRate * 100).toFixed(0)}%). Types: ${typeSummary}`,
    );
  }

  // ═══════════════════════════════════════════════════════════════════════
  // WALKING LAYER VALIDATION — Every walking segment must have ≥ 2 layers
  // ═══════════════════════════════════════════════════════════════════════
  const walkingValidation = validateWalkingLayers(finalStops);
  if (!walkingValidation.valid) {
    console.warn(
      `[TourPlanner] ⚠ Walking layer validation failed:\n` +
      walkingValidation.errors.map(e => `  - ${e}`).join("\n"),
    );
  } else {
    const layerSummary = Object.entries(walkingValidation.layerCounts)
      .filter(([, n]) => n > 0)
      .map(([l, n]) => `${l}: ${n}`)
      .join(", ");
    console.log(`[TourPlanner] Walking layers: ${layerSummary}`);
  }

  // ═══════════════════════════════════════════════════════════════════════
  // AGENCY MOMENTS VALIDATION — At least 2 per tour, all kinds represented
  // ═══════════════════════════════════════════════════════════════════════
  const agencyValidation = validateAgencyMoments(finalStops.map(s => s.agencyMoment));
  if (!agencyValidation.valid) {
    console.warn(
      `[TourPlanner] ⚠ Agency moment validation:\n` +
      agencyValidation.errors.map(e => `  - ${e}`).join("\n"),
    );
  } else {
    const momentCount = finalStops.filter(s => s.agencyMoment).length;
    const kindsUsed = [...agencyKindsUsed].join(", ");
    console.log(
      `[TourPlanner] Agency moments: ${momentCount} choice points. Kinds: ${kindsUsed}`,
    );
  }

  // ═══════════════════════════════════════════════════════════════════════
  // RHYTHM PROFILE VALIDATION — immersive cap, role alignment, no triples
  // ═══════════════════════════════════════════════════════════════════════
  const rhythmValidation = validateRhythmProfiles(finalStops);
  if (!rhythmValidation.valid) {
    console.warn(
      `[TourPlanner] ⚠ Rhythm profile validation failed — repairing:\n` +
      rhythmValidation.errors.map(e => `  - ${e}`).join("\n"),
    );
    repairRhythmProfiles(finalStops);
    const recheck = validateRhythmProfiles(finalStops);
    if (recheck.valid) {
      console.log(`[TourPlanner] Rhythm profiles repaired successfully.`);
    } else {
      console.warn(
        `[TourPlanner] Rhythm profiles still have issues after repair:\n` +
        recheck.errors.map(e => `  - ${e}`).join("\n"),
      );
    }
  } else {
    const rhythmSequence = finalStops.map(s => s.rhythmProfile).join(" → ");
    const immCount = finalStops.filter(s => s.rhythmProfile === "immersive").length;
    console.log(
      `[TourPlanner] Rhythm: ${rhythmSequence} (${immCount} immersive)`,
    );
  }

  // ═══════════════════════════════════════════════════════════════════════
  // GUIDE PRESENCE MOMENTS VALIDATION — subtle, varied, not too frequent
  // ═══════════════════════════════════════════════════════════════════════
  const presenceValidation = validatePresenceMoments(
    finalStops.map(s => s.guidePresenceMoment),
  );
  if (!presenceValidation.valid) {
    console.warn(
      `[TourPlanner] ⚠ Presence moment validation:\n` +
      presenceValidation.errors.map(e => `  - ${e}`).join("\n"),
    );
  } else {
    const momentCount = finalStops.filter(s => s.guidePresenceMoment).length;
    const triggerSummary = Object.entries(presenceValidation.triggerCounts)
      .filter(([, n]) => n > 0)
      .map(([t, n]) => `${t}: ${n}`)
      .join(", ");
    console.log(
      `[TourPlanner] Presence moments: ${momentCount}/${finalStops.length} stops. ` +
      `Triggers: ${triggerSummary}`,
    );
  }

  // ═══════════════════════════════════════════════════════════════════════
  // HIDDEN DETAIL VALIDATION — At least 2 per tour, substantive fields
  // ═══════════════════════════════════════════════════════════════════════
  const hiddenDetailValidation = validateHiddenDetails(
    finalStops.map(s => s.hiddenDetailMoment),
  );
  if (!hiddenDetailValidation.valid) {
    console.warn(
      `[TourPlanner] ⚠ Hidden detail validation:\n` +
      hiddenDetailValidation.errors.map(e => `  - ${e}`).join("\n"),
    );
  } else {
    const detailCount = finalStops.filter(s => s.hiddenDetailMoment).length;
    console.log(
      `[TourPlanner] Hidden details: ${detailCount}/${finalStops.length} stops.`,
    );
  }

  // ═══════════════════════════════════════════════════════════════════════
  // CONTRAST STOP VALIDATION — At least 1 per tour
  // ═══════════════════════════════════════════════════════════════════════
  const contrastValidation = validateContrastStops(
    finalStops.map(s => s.contrastStop),
  );
  if (!contrastValidation.valid) {
    console.warn(
      `[TourPlanner] ⚠ Contrast stop validation:\n` +
      contrastValidation.errors.map(e => `  - ${e}`).join("\n"),
    );
  } else {
    const contrastCount = finalStops.filter(s => s.contrastStop).length;
    const counterparts = finalStops
      .filter(s => s.contrastStop)
      .map(s => `"${s.exhibit.title}" ↔ "${s.contrastStop!.famousCounterpart}"`)
      .join("; ");
    console.log(
      `[TourPlanner] Contrast stops: ${contrastCount}. Pairs: ${counterparts}`,
    );
  }

  // ═══════════════════════════════════════════════════════════════════════
  // POST-LOOP VALIDATION: Memory anchors
  // ═══════════════════════════════════════════════════════════════════════
  const memoryAnchorValidation = validateMemoryAnchors(
    finalStops.map(s => s.memoryAnchor),
  );
  if (!memoryAnchorValidation.valid) {
    console.warn(
      `[TourPlanner] ⚠ Memory anchor validation:\n` +
      memoryAnchorValidation.errors.map(e => `  - ${e}`).join("\n"),
    );
  } else {
    console.log(
      `[TourPlanner] Memory anchors: all ${finalStops.length} stops have vivid recall images.`,
    );
  }

  // ═══════════════════════════════════════════════════════════════════════
  // POST-LOOP ASSIGNMENT + VALIDATION: Intentional silence moments
  // ═══════════════════════════════════════════════════════════════════════
  const silenceSlots = selectSilenceSlots(
    finalStops.map(s => ({
      narrativeRole: s.narrativeRole,
      emotionalIntent: s.emotionalIntent,
    })),
  );
  for (const idx of silenceSlots) {
    const stop = finalStops[idx];
    stop.silenceMoment = generateSilenceMoment(
      stop.narrativeRole,
      stop.emotionalIntent,
      idx,
    );
  }

  const silenceValidation = validateSilenceMoments(
    finalStops.map(s => s.silenceMoment),
  );
  if (!silenceValidation.valid) {
    console.warn(
      `[TourPlanner] ⚠ Silence moment validation:\n` +
      silenceValidation.errors.map(e => `  - ${e}`).join("\n"),
    );
  } else {
    const silenceCount = finalStops.filter(s => s.silenceMoment).length;
    const placements = finalStops
      .filter(s => s.silenceMoment)
      .map((s, i) => `stop ${finalStops.indexOf(s) + 1}: ${s.silenceMoment!.placement} (${s.silenceMoment!.durationSec}s)`)
      .join("; ");
    console.log(
      `[TourPlanner] Intentional silences: ${silenceCount}. ${placements}`,
    );
  }

  // ═══════════════════════════════════════════════════════════════════════
  // POST-LOOP REPAIR + VALIDATION: Existential context
  // ═══════════════════════════════════════════════════════════════════════
  repairExistentialCoverage(finalStops);

  const existentialValidation = validateExistentialContext(
    finalStops.map(s => s.existentialContext),
  );
  if (!existentialValidation.valid) {
    console.warn(
      `[TourPlanner] ⚠ Existential context validation:\n` +
      existentialValidation.errors.map(e => `  - ${e}`).join("\n"),
    );
  } else {
    const questionsPerStop = finalStops.map((s, i) => {
      const ctx = s.existentialContext;
      const qs: string[] = [];
      if (ctx.whyMade) qs.push("why-made");
      if (ctx.whyHere) qs.push("why-here");
      if (ctx.whyThen) qs.push("why-then");
      if (ctx.whyStillMatters) qs.push("why-still-matters");
      return `stop ${i + 1}: ${qs.join(",")}`;
    }).join("; ");
    console.log(
      `[TourPlanner] Existential context: all stops framed. ${questionsPerStop}`,
    );
  }

  // ═══════════════════════════════════════════════════════════════════════
  // POST-LOOP VALIDATION: Temporal modulation
  // ═══════════════════════════════════════════════════════════════════════
  const temporalValidation = validateTemporalModulation(
    finalStops.map(s => s.temporalModulation),
  );
  if (!temporalValidation.valid) {
    console.warn(
      `[TourPlanner] ⚠ Temporal modulation validation:\n` +
      temporalValidation.errors.map(e => `  - ${e}`).join("\n"),
    );
  } else {
    const scaleCounts: Record<string, number> = {};
    for (const s of finalStops) {
      const sc = s.temporalModulation.scale;
      scaleCounts[sc] = (scaleCounts[sc] || 0) + 1;
    }
    const breakdown = Object.entries(scaleCounts)
      .map(([k, v]) => `${k}: ${v}`)
      .join(", ");
    console.log(
      `[TourPlanner] Temporal modulation: ${breakdown}.`,
    );
  }

  // ═══════════════════════════════════════════════════════════════════════
  // POST-LOOP VALIDATION: Implicit personalization
  // ═══════════════════════════════════════════════════════════════════════
  const personalizationValidation = validateStopPersonalization(
    finalStops.map(s => s.personalization),
    finalStops.map(s => s.narrativeRole),
  );
  if (!personalizationValidation.valid) {
    console.warn(
      `[TourPlanner] ⚠ Personalization validation:\n` +
      personalizationValidation.errors.map(e => `  - ${e}`).join("\n"),
    );
  } else {
    const totalDirectives = finalStops.reduce(
      (sum, s) => sum + s.personalization.adaptations.length, 0,
    );
    const explicitStops = finalStops.filter(
      s => s.personalization.allowExplicitQuestion,
    ).length;
    console.log(
      `[TourPlanner] Implicit personalization: ${totalDirectives} adaptation directives across ${finalStops.length} stops. ` +
      `Explicit questions allowed at ${explicitStops} reflection moments.`,
    );
  }

  // ═══════════════════════════════════════════════════════════════════════
  // POST-LOOP VALIDATION: Negative guidance
  // ═══════════════════════════════════════════════════════════════════════
  const negGuidanceValidation = validateNegativeGuidance(
    finalStops.map(s => s.negativeGuidance),
  );
  if (!negGuidanceValidation.valid) {
    console.warn(
      `[TourPlanner] ⚠ Negative guidance validation:\n` +
      negGuidanceValidation.errors.map(e => `  - ${e}`).join("\n"),
    );
  } else {
    const ngCount = finalStops.filter(s => s.negativeGuidance).length;
    console.log(
      `[TourPlanner] Negative guidance: ${ngCount}/${finalStops.length} stops have counterintuitive viewing directions.`,
    );
  }

  // ═══════════════════════════════════════════════════════════════════════
  // POST-LOOP VALIDATION: Visitor identity mirroring
  // ═══════════════════════════════════════════════════════════════════════
  const mirroringValidation = validateVisitorMirroring(
    finalStops.map(s => s.visitorMirroring),
  );
  if (!mirroringValidation.valid) {
    console.warn(
      `[TourPlanner] ⚠ Visitor mirroring validation:\n` +
      mirroringValidation.errors.map(e => `  - ${e}`).join("\n"),
    );
  } else {
    console.log(
      `[TourPlanner] Visitor mirroring: all ${finalStops.length} stops adapted for "${visitorContext}" context.`,
    );
  }

  // ═══════════════════════════════════════════════════════════════════════
  // POST-LOOP ASSIGNMENT + VALIDATION: Guide vulnerability (exactly 1)
  // ═══════════════════════════════════════════════════════════════════════
  const vulnerabilityIdx = selectVulnerabilityStop(finalStops);
  finalStops[vulnerabilityIdx].guideVulnerability = generateGuideVulnerability(
    finalStops[vulnerabilityIdx].exhibit,
    vulnerabilityIdx,
  );

  const vulnValidation = validateGuideVulnerability(
    finalStops.map(s => s.guideVulnerability),
  );
  if (!vulnValidation.valid) {
    console.warn(
      `[TourPlanner] ⚠ Guide vulnerability validation:\n` +
      vulnValidation.errors.map(e => `  - ${e}`).join("\n"),
    );
  } else {
    const v = finalStops[vulnerabilityIdx].guideVulnerability!;
    console.log(
      `[TourPlanner] Guide vulnerability: stop ${vulnerabilityIdx + 1} (${v.kind}) — "${v.subject}".`,
    );
  }

  // ═══════════════════════════════════════════════════════════════════════
  // POST-LOOP VALIDATION: Emotional arc consistency
  // ═══════════════════════════════════════════════════════════════════════
  const arcResult = validateEmotionalArc(
    finalStops.map(s => s.emotionalIntent),
  );
  if (!arcResult.valid) {
    console.warn(
      `[TourPlanner] ⚠ Emotional arc validation:\n` +
      arcResult.errors.map(e => `  - ${e}`).join("\n"),
    );
  } else {
    const curveStr = arcResult.curve.join(" → ");
    console.log(
      `[TourPlanner] Emotional arc: intensity curve [${curveStr}]. ` +
      `Arc shape: ${arcResult.hasArcShape ? "✓" : "✗"}. ` +
      `Ending earned: ${arcResult.endingEarned ? "✓" : "✗"}.`,
    );
  }

  // ═══════════════════════════════════════════════════════════════════════
  // THREE-ACT STRUCTURE — Assign every stop to an act, repair alignment
  // ═══════════════════════════════════════════════════════════════════════
  const actStructure = buildActStructure(finalStops);

  // Repair any role/act misalignment caused by act boundaries falling
  // on stops whose role doesn't match the act's allowed set.
  repairActRoleAlignment(finalStops);

  const actValidation = validateTourActs(
    actStructure,
    finalStops.map(s => s.narrativeRole),
    finalStops.map(s => s.emotionalIntent),
  );
  if (!actValidation.valid) {
    console.warn(
      `[TourPlanner] ⚠ Three-act structure validation:\n` +
      actValidation.errors.map(e => `  - ${e}`).join("\n"),
    );
  } else {
    const actSummary = actStructure.acts
      .map(a => `Act ${a.act}: stops ${a.startStopIndex + 1}–${a.endStopIndex + 1} (${a.stopCount})`)
      .join("; ");
    console.log(`[TourPlanner] Three-act structure: ${actSummary}`);
  }
  if (actValidation.warnings.length > 0) {
    console.log(
      `[TourPlanner] Act emotional-intent notes:\n` +
      actValidation.warnings.map(w => `  ℹ ${w}`).join("\n"),
    );
  }

  // ═══════════════════════════════════════════════════════════════════════
  // POST-LOOP ASSIGNMENT + VALIDATION: Intra-tour guide memory (≤ 3)
  // ═══════════════════════════════════════════════════════════════════════
  const memorySlots = selectGuideMemorySlots(finalStops);
  for (const [stopIdx, { trigger, refIndex }] of memorySlots) {
    finalStops[stopIdx].guideMemoryReference = generateGuideMemoryReference(
      trigger, refIndex, stopIdx, finalStops[refIndex],
    );
  }

  const memValidation = validateGuideMemoryReferences(
    finalStops.map(s => s.guideMemoryReference),
  );
  if (!memValidation.valid) {
    console.warn(
      `[TourPlanner] ⚠ Guide memory validation:\n` +
      memValidation.errors.map(e => `  - ${e}`).join("\n"),
    );
  } else {
    const memCount = finalStops.filter(s => s.guideMemoryReference).length;
    if (memCount > 0) {
      const memSummary = finalStops
        .map((s, i) => s.guideMemoryReference
          ? `stop ${i + 1} → stop ${s.guideMemoryReference.referenceStopIndex + 1} (${s.guideMemoryReference.trigger})`
          : null)
        .filter(Boolean)
        .join("; ");
      console.log(
        `[TourPlanner] Guide memory: ${memCount} callbacks. ${memSummary}`,
      );
    } else {
      console.log(`[TourPlanner] Guide memory: no callbacks (tour too short).`);
    }
  }

  // ═══════════════════════════════════════════════════════════════════════
  // POST-LOOP ASSIGNMENT + VALIDATION: Inflection moments (1–2 per tour)
  // ═══════════════════════════════════════════════════════════════════════
  const inflectionSlots = selectInflectionSlots(finalStops);
  for (const [idx, domain] of inflectionSlots) {
    finalStops[idx].inflectionMoment = generateInflectionMoment(
      finalStops[idx].exhibit, domain,
    );
  }

  const inflectionValidation = validateInflectionMoments(
    finalStops.map(s => s.inflectionMoment),
  );
  if (!inflectionValidation.valid) {
    console.warn(
      `[TourPlanner] ⚠ Inflection moment validation:\n` +
      inflectionValidation.errors.map(e => `  - ${e}`).join("\n"),
    );
  } else {
    const infCount = finalStops.filter(s => s.inflectionMoment).length;
    const infSummary = finalStops
      .map((s, i) => s.inflectionMoment
        ? `stop ${i + 1} (${s.inflectionMoment.domain})`
        : null)
      .filter(Boolean)
      .join("; ");
    console.log(
      `[TourPlanner] Inflection moments: ${infCount} turning points. ${infSummary}`,
    );
  }

  // ═══════════════════════════════════════════════════════════════════════
  // POST-LOOP ASSIGNMENT + VALIDATION: Micro stories (2–3 per tour)
  // ═══════════════════════════════════════════════════════════════════════
  const microStorySlots = selectMicroStorySlots(finalStops);
  const microSubjectsUsed = new Set<MicroStorySubject>();
  for (const idx of microStorySlots) {
    finalStops[idx].microStory = generateMicroStory(
      finalStops[idx].exhibit, idx, microSubjectsUsed,
    );
  }

  const microValidation = validateMicroStories(
    finalStops.map(s => s.microStory),
  );
  if (!microValidation.valid) {
    console.warn(
      `[TourPlanner] ⚠ Micro story validation:\n` +
      microValidation.errors.map(e => `  - ${e}`).join("\n"),
    );
  } else {
    const msCount = finalStops.filter(s => s.microStory).length;
    const msSummary = finalStops
      .map((s, i) => s.microStory
        ? `stop ${i + 1} (${s.microStory.subject})`
        : null)
      .filter(Boolean)
      .join("; ");
    console.log(
      `[TourPlanner] Micro stories: ${msCount} assigned. ${msSummary}`,
    );
  }

  // ── Generate the orientation step ────────────────────────────────────
  // This is spoken BEFORE the first object.  It grounds the visitor in
  // the museum and previews the story ahead.
  const orientation = generateOrientation(
    museum,
    theme,
    narrativeQuestion,
    finalStops,
  );
  console.log(`[TourPlanner] Orientation generated — teasers from stops 1-${Math.min(finalStops.length, 3)}`);
  
  // Build the planned tour
  const plannedTour: PlannedTour = {
    theme,
    museum,
    language,
    tourMode: resolvedMode,
    narrativeQuestion,
    emotionalArc,
    orientation,
    
    opening: {
      hook: theme.openingHook,
      themeIntro: `Today's theme: ${theme.name}. ${theme.centralQuestion}`,
      promise: `Over the next ${durationMinutes} minutes, I'll show you ${finalStops.length} remarkable pieces that explore this question. If you want to change direction or skip ahead at any point, just ask — this is your tour.`,
      arcIntro: `${emotionalArc.startingPoint} ${emotionalArc.trajectory}`,
    },
    
    stops: finalStops,
    
    closing: {
      narrativeReturn: generateNarrativeReturn(theme),
      modernConnection: generateModernConnection(theme),
      lingeringThought: generateLingeringThought(theme),
      thankyou: `Thanks for walking with me. Take your time on the way out.`,
    },

    afterYouLeave: generateAfterYouLeave(theme),
    
    // Personal takeaway - leaves the visitor changed, not just informed
    finalReflection: personalTakeaway,
    
    estimatedDurationMin: durationMinutes,
    stopCount: finalStops.length,

    // Story threads woven through the tour
    storyThreads,

    /** Constraint enforcement metadata (for diagnostics / quality gates) */
    constraintEnforcement: {
      passed: enforcement.passed,
      overallScore: enforcement.validation.overallScore,
      wasReordered: enforcement.wasReordered,
      attempts: enforcement.attempts,
      failedConstraints: enforcement.validation.failedConstraints,
      constraintScores: Object.fromEntries(
        enforcement.validation.constraints.map(c => [c.id, c.score]),
      ),
    },

    // Post-visit continuity — one small action after leaving
    postVisitContinuity: generatePostVisitContinuity(theme),

    // Three-act dramatic structure
    actStructure,

    // Unresolved thread — placeholder, assigned below after postVisitContinuity exists
    unresolvedThread: null as unknown as UnresolvedThread,
  };

  // ═══════════════════════════════════════════════════════════════════════
  // PRODUCTIVE AMBIGUITY — Select one thread to leave unresolved
  // ═══════════════════════════════════════════════════════════════════════
  const unresolvedThread = selectUnresolvedThread(
    storyThreads, finalStops, plannedTour.postVisitContinuity,
  );
  if (unresolvedThread) {
    plannedTour.unresolvedThread = unresolvedThread;
  }

  const utValidation = validateUnresolvedThread(
    plannedTour.unresolvedThread || undefined,
    storyThreads.map(t => t.id),
    finalStops.length,
  );
  if (!utValidation.valid) {
    console.warn(
      `[TourPlanner] ⚠ Unresolved thread validation:\n` +
      utValidation.errors.map(e => `  - ${e}`).join("\n"),
    );
  } else if (unresolvedThread) {
    console.log(
      `[TourPlanner] Productive ambiguity: thread "${unresolvedThread.threadLabel}" ` +
      `left unresolved (setup stop ${unresolvedThread.setupStopIndex + 1}, ` +
      `acknowledged stop ${unresolvedThread.acknowledgeStopIndex + 1}).`,
    );
  }
  
  // Validate post-visit continuity
  const pvValidation = validatePostVisitContinuity(plannedTour.postVisitContinuity);
  if (!pvValidation.valid) {
    console.warn(
      `[TourPlanner] ⚠ Post-visit continuity validation:\n` +
      pvValidation.errors.map(e => `  - ${e}`).join("\n"),
    );
  } else {
    const pv = plannedTour.postVisitContinuity;
    console.log(
      `[TourPlanner] Post-visit continuity: ${pv.kind} — "${pv.subject}".`,
    );
  }

  // Validate spatial narratives (every stop must have one)
  const spatialValidation = validateSpatialNarratives(
    finalStops.map(s => s.spatialNarrative),
  );
  if (!spatialValidation.valid) {
    console.warn(
      `[TourPlanner] ⚠ Spatial narrative validation:\n` +
      spatialValidation.errors.map(e => `  - ${e}`).join("\n"),
    );
  } else {
    const cueKinds = new Set(finalStops.flatMap(s => s.spatialNarrative.cues));
    console.log(
      `[TourPlanner] Spatial narratives: ${finalStops.length} stops, ` +
      `${cueKinds.size} distinct cue kinds [${[...cueKinds].join(", ")}].`,
    );
  }

  // ═══════════════════════════════════════════════════════════════════════
  // POST-LOOP ASSIGNMENT + VALIDATION: Attention resets (≥ 2 per tour)
  // ═══════════════════════════════════════════════════════════════════════
  const resetSlots = selectAttentionResetSlots(finalStops);
  for (const { resetIndex, denseIndex } of resetSlots) {
    finalStops[resetIndex].attentionReset = generateAttentionReset(
      finalStops[resetIndex].exhibit, resetIndex, denseIndex,
    );
  }

  const resetValidation = validateAttentionResets(
    finalStops.map(s => s.attentionReset),
  );
  if (!resetValidation.valid) {
    console.warn(
      `[TourPlanner] ⚠ Attention reset validation:\n` +
      resetValidation.errors.map(e => `  - ${e}`).join("\n"),
    );
  } else {
    const resetCount = finalStops.filter(s => s.attentionReset).length;
    const resetSummary = finalStops
      .map((s, i) => s.attentionReset
        ? `stop ${i + 1} (after dense stop ${s.attentionReset.precedingDenseStopIndex + 1})`
        : null)
      .filter(Boolean)
      .join("; ");
    console.log(
      `[TourPlanner] Attention resets: ${resetCount} cognitive breathers. ${resetSummary}`,
    );
  }

  // Validate guide confidence (every stop, ≥ 2 distinct levels)
  const confValidation = validateGuideConfidence(
    finalStops.map(s => s.guideConfidence),
  );
  if (!confValidation.valid) {
    console.warn(
      `[TourPlanner] ⚠ Guide confidence validation:\n` +
      confValidation.errors.map(e => `  - ${e}`).join("\n"),
    );
  } else {
    const levels = new Set(finalStops.map(s => s.guideConfidence.confidenceLevel));
    console.log(
      `[TourPlanner] Guide confidence: ${levels.size} distinct levels ` +
      `[${[...levels].join(", ")}].`,
    );
  }

  // ═══════════════════════════════════════════════════════════════════════
  // POST-LOOP ASSIGNMENT + VALIDATION: Temporal immediacy (≥ 1 per tour)
  // ═══════════════════════════════════════════════════════════════════════
  const immediacySlots = selectTemporalImmediacySlots(finalStops);
  for (const idx of immediacySlots) {
    finalStops[idx].temporalImmediacy = generateTemporalImmediacy(
      finalStops[idx].exhibit, idx,
    );
  }

  const immediacyValidation = validateTemporalImmediacy(
    finalStops.map(s => s.temporalImmediacy),
  );
  if (!immediacyValidation.valid) {
    console.warn(
      `[TourPlanner] ⚠ Temporal immediacy validation:\n` +
      immediacyValidation.errors.map(e => `  - ${e}`).join("\n"),
    );
  } else {
    const imCount = finalStops.filter(s => s.temporalImmediacy).length;
    const imSummary = finalStops
      .map((s, i) => s.temporalImmediacy
        ? `stop ${i + 1} (${s.temporalImmediacy.anchor})`
        : null)
      .filter(Boolean)
      .join("; ");
    console.log(
      `[TourPlanner] Temporal immediacy: ${imCount} present-moment framing(s). ${imSummary}`,
    );
  }

  // ═══════════════════════════════════════════════════════════════════════
  // POST-LOOP ASSIGNMENT + VALIDATION: Imagination prompts (2–3 per tour)
  // ═══════════════════════════════════════════════════════════════════════
  const imagSlots = selectImaginationSlots(finalStops);
  for (const { idx, kind } of imagSlots) {
    finalStops[idx].imaginationPrompt = generateImaginationPrompt(
      finalStops[idx].exhibit, idx, kind,
    );
  }

  const imagValidation = validateImaginationPrompts(
    finalStops.map(s => s.imaginationPrompt),
  );
  if (!imagValidation.valid) {
    console.warn(
      `[TourPlanner] ⚠ Imagination prompt validation:\n` +
      imagValidation.errors.map(e => `  - ${e}`).join("\n"),
    );
  } else {
    const imagCount = finalStops.filter(s => s.imaginationPrompt).length;
    const imagSummary = finalStops
      .map((s, i) => s.imaginationPrompt
        ? `stop ${i + 1} (${s.imaginationPrompt.kind})`
        : null)
      .filter(Boolean)
      .join("; ");
    console.log(
      `[TourPlanner] Imagination prompts: ${imagCount} invitations. ${imagSummary}`,
    );
  }

  // ═══════════════════════════════════════════════════════════════════════
  // POST-LOOP ASSIGNMENT + VALIDATION: Cognitive load profiles (every stop)
  // ═══════════════════════════════════════════════════════════════════════
  for (let i = 0; i < finalStops.length; i++) {
    finalStops[i].cognitiveLoadProfile = generateCognitiveLoadProfile(finalStops[i], i);
  }

  const cogLoadValidation = validateCognitiveLoad(
    finalStops.map(s => s.cognitiveLoadProfile),
  );
  if (!cogLoadValidation.valid) {
    console.warn(
      `[TourPlanner] ⚠ Cognitive load validation:\n` +
      cogLoadValidation.errors.map(e => `  - ${e}`).join("\n"),
    );
  } else {
    const densities = finalStops.map(s => s.cognitiveLoadProfile.conceptDensity);
    const avg = (densities.reduce((a, b) => a + b, 0) / densities.length).toFixed(1);
    const heavy = densities.filter(d => d >= 4).length;
    console.log(
      `[TourPlanner] Cognitive load: avg density ${avg}/5, ` +
      `${heavy} heavy stop(s) with adjustments.`,
    );
  }

  console.log(`[TourPlanner] Tour planned: ${plannedTour.stopCount} stops, ${plannedTour.estimatedDurationMin} min`);
  
  return plannedTour;
}
