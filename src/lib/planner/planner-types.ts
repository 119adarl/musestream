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

import type { Language } from "../i18n/languages";
import type { TourConflict, EmotionalTone, NarrativeRole, StoryThread, StopThreadLink, CuriositySetup, CuriosityResolution, SensoryCue, SensoryChannel, EmotionalIntent, GuideAside, AsideType, AgencyMoment, AgencyChoice, AgencyChoiceKind, RhythmProfile, GuidePresenceMoment, PresenceTrigger, HiddenDetailMoment, ContrastStop, MemoryAnchor, SilenceMoment, SilencePlacement, ExistentialContext, ExistentialQuestion, TemporalModulation, TemporalScale, StopPersonalization, AdaptationDirective, AdaptationAction, NegativeGuidance, GuideVulnerability, VulnerabilityKind, VisitorMirroring, VisitorContext, PostVisitContinuity, PostVisitActionKind, TourActNumber, TourAct, TourActStructure, GuideMemoryReference, GuideMemoryTrigger, MicroStory, MicroStorySubject, InflectionMoment, InflectionDomain, UnresolvedThread, SpatialNarrative, SpatialCueKind, AttentionReset, GuideConfidence, TemporalImmediacy, ImmediacyAnchor, ImaginationPrompt, ImaginationKind, CognitiveLoadProfile, CognitiveAdjustment } from "@/types/tour";
import { NARRATIVE_ROLE_LABELS, validateNarrativeRoles, validateStoryThreads, validateCuriositySetups, validateSensoryCues, SENSORY_CHANNELS, validateEmotionalIntents, EMOTIONAL_INTENTS, validateGuideAsides, ASIDE_TYPES, validateAgencyMoments, AGENCY_CHOICE_KINDS, validateRhythmProfiles, RHYTHM_PROFILES, validatePresenceMoments, PRESENCE_TRIGGERS, validateHiddenDetails, validateContrastStops, validateMemoryAnchors, validateSilenceMoments, SILENCE_PLACEMENTS, validateExistentialContext, EXISTENTIAL_QUESTIONS, validateTemporalModulation, TEMPORAL_SCALES, validateStopPersonalization, validateNegativeGuidance, validateEmotionalArc, EMOTIONAL_INTENSITY, validateGuideVulnerability, VULNERABILITY_KINDS, validateVisitorMirroring, VISITOR_CONTEXTS, validatePostVisitContinuity, POST_VISIT_ACTION_KINDS, TOUR_ACT_LABELS, validateTourActs, ACT_ALLOWED_ROLES, validateGuideMemoryReferences, validateMicroStories, validateInflectionMoments, validateUnresolvedThread, validateSpatialNarratives, SPATIAL_CUE_KINDS, validateAttentionResets, validateGuideConfidence, CONFIDENCE_LEVELS, validateTemporalImmediacy, IMMEDIACY_ANCHORS, validateImaginationPrompts, IMAGINATION_KINDS, validateCognitiveLoad, COGNITIVE_ADJUSTMENTS } from "@/types/tour";
import type { DataProvenance, ConfidenceLevel, SourceReference } from "@/types/tour-stop";
import {
  THINKING_ALOUD_PHRASES,
  BACK_REFERENCE_PHRASES,
} from "../tour-memory";
import { selectAmbientLayers, buildSelectionContext } from "../ambient-audio";
import {
  generateEmotionalArc,
  generateNarrativeQuestion,
  generateNarrativeBeats,
  type EmotionalArc,
  type NarrativeQuestion,
  type NarrativeBeats,
} from "../narrative-engine";
import {
  enforceConstraints,
  getConstraintDiagnostic,
  type EnforcementResult,
  type ConstraintValidation,
} from "../tour-constraints";
// Type-only (erased at runtime): TourMode lives next to its config table in planner-main.
import type { TourMode } from "./planner-main";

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

  /** Layer 4: Maker's Perspective — what was it like to physically create this? */
  makersPerspective?: {
    text: string;
    durationSec: number;
    offerPhrase: string;
  };

  /** Layer 5: Modern Parallel — connects to something in the visitor's daily life */
  modernParallel?: {
    text: string;
    durationSec: number;
    offerPhrase: string;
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
  ambientAudio?: import("../ambient-audio").AmbientAudioPlan;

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
   * AGENTS.md rule #9: Full intentional silence (5-10 seconds).
   * When true, the scriptwriter inserts an approved silence prompt
   * ("Let's stop talking for a moment and just look.") followed by
   * [SILENCE: 8 seconds] in the SSML. At most 1-2 per tour.
   * Different from silenceMoment which is a 1-2 second dramatic pause.
   */
  hasFullSilence?: boolean;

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

  /**
   * Pause directives — structured breathing room in the narration plan.
   * Placed by Agent P4 (Silence & Pause Placement) post-loop.
   *
   * Types:
   *   - `micro`       — 0.5–1.0s breath after orientation or between layers
   *   - `structural`  — 1.0–2.0s before climax reveal or before departure
   *   - `reflective`  — 2.0–3.5s after the climax moment
   *   - `overload`    — 1.5–2.5s after cognitively dense segments
   *
   * HARD RULE: no pause may occur mid-sentence.
   * In audio-only mode, each pause is rendered as literal silence.
   */
  pauseDirectives?: import("./pause-placement").PauseDirective[];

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
/**
 * Visitor profile — used by the scriptwriter to adapt language complexity,
 * jargon handling, reassurance level, and orientation detail.
 *
 * A first-timer gets: no jargon, extra orientation, encouragement, progress
 * signposting, simpler vocabulary, and never-assumed context.
 */
export interface VisitorProfile {
  /** Is this their first museum visit (or close to it)? */
  isFirstTimer: boolean;
  /** Should art jargon be replaced with plain language? */
  avoidJargon: boolean;
  /** Include mid-tour reassurance/encouragement? */
  includeReassurance: boolean;
  /** Include progress signposting ("stop 3 of 8")? */
  includeProgressSignposting: boolean;
}

export const DEFAULT_VISITOR_PROFILE: VisitorProfile = {
  isFirstTimer: false,
  avoidJargon: false,
  includeReassurance: false,
  includeProgressSignposting: false,
};

export const FIRST_TIMER_VISITOR_PROFILE: VisitorProfile = {
  isFirstTimer: true,
  avoidJargon: true,
  includeReassurance: true,
  includeProgressSignposting: true,
};

export interface PlannedTour {
  theme: TourTheme;
  museum: MuseumContext;
  language: Language;
  /** The mode that shaped this tour's depth and pacing */
  tourMode: TourMode;

  /** Visitor profile for language adaptation (jargon, reassurance, etc.) */
  visitorProfile?: VisitorProfile;

  /** Social mode — solo, date, kids, friends, scholarly, group, visually_impaired, analytical, decolonial, speed, relaxed, intellectual, etc. */
  socialMode?: "solo" | "kids" | "date" | "friends" | "scholarly" | "field_trip" | "creator" | "group" | "visually_impaired" | "analytical" | "decolonial" | "speed" | "relaxed" | "intellectual";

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

/**
 * Display title of a planned stop.
 *
 * The canonical location is `stop.exhibit.title`. Some callers build stop-like
 * objects outside the planner (persisted tours, test fixtures) that only carry
 * a top-level `title`, so fall back to that when the exhibit is absent.
 */
export function plannedStopTitle(stop: PlannedStop | null | undefined): string {
  if (!stop) return "";
  if (stop.exhibit?.title) return stop.exhibit.title;
  const legacyTitle: unknown = (stop as { title?: unknown }).title;
  return typeof legacyTitle === "string" ? legacyTitle : "";
}
