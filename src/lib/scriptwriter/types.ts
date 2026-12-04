/**
 * Scriptwriter Types — ScriptedStop, ScriptedTour, SpokenLayers
 *
 * These are the output types produced by the scriptwriter.
 * They extend the planner types with SSML scripts, audio metadata,
 * engagement prompts, and validation scores.
 */

import type { PlannedStop, PlannedTour } from "../tour-planner";
import type { PacingScore } from "@/types/tour";

/**
 * Which layers were spoken at this stop
 */
export interface SpokenLayers {
  surface: boolean;
  deeper: boolean;
  human: boolean;
  /** If deeper was offered but not spoken yet */
  deeperOffered: boolean;
  /** Maker's perspective layer — unlocked by tapping "tell me more" */
  makersPerspective?: boolean;
  makersPerspectiveOffered?: boolean;
  /** Modern parallel layer — unlocked by tapping "tell me more" */
  modernParallel?: boolean;
  modernParallelOffered?: boolean;
}

/**
 * A scripted stop with complete guide script
 */
export interface ScriptedStop extends PlannedStop {
  guideScriptSSML: string;
  guideScriptPlainText: string;
  guideScriptDurationSec: number;
  
  /** Which layers were included in this script */
  spokenLayers: SpokenLayers;
  
  /** Optional deeper layer script (spoken only if user is curious) */
  deeperLayerScriptSSML?: string;
  deeperLayerPlainText?: string;
  
  /**
   * First-timer-friendly label for the "go deeper" button.
   * Instead of "Want to go deeper?" (which sounds intimidating),
   * uses "Want to hear more about this?" or similar plain language.
   */
  deeperLayerLabel?: string;
  
  /** Maker's perspective layer script (spoken only if user asks "tell me more") */
  makersLayerScriptSSML?: string;
  makersLayerPlainText?: string;

  /** Modern parallel layer script (spoken only if user asks "tell me more") */
  modernParallelScriptSSML?: string;
  modernParallelPlainText?: string;

  /** Interactive engagement prompt SSML (spoken at end of stop) */
  engagementPromptSSML?: string;
  engagementPromptPlainText?: string;
  
  /** Related-story script (played when visitor accepts a related-story prompt) */
  relatedStorySSML?: string;
  relatedStoryPlainText?: string;

  /**
   * Walking commentary — spoken WHILE the visitor walks toward this stop.
   * Played between the previous stop's script and this stop's script.
   * Undefined for the first stop (orientation covers that walk).
   */
  walkingCommentarySSML?: string;
  walkingCommentaryPlainText?: string;

  /**
   * Reflective check-in — an interactive dialogue moment after this stop.
   * The guide asks a question, the visitor responds (voice/button), and
   * the guide adapts.  Played after the stop script finishes.
   */
  checkInScriptSSML?: string;
  checkInPlainText?: string;

  /**
   * Imagination prompt — brief, optional invitation to imagine a sound,
   * past scene, or human moment.  Delivered softly as part of the stop.
   * 2–3 stops per tour may include one.
   */
  imaginationPromptSSML?: string;
  imaginationPromptPlainText?: string;

  /**
   * Pacing compliance score (AGENTS.md rule #8).
   * Measures whether the stop's content matches its position in the
   * narrative arc.
   */
  pacingScore?: PacingScore;

  /**
   * AGENTS.md rule #9: Full intentional silence (5-10 seconds).
   * When true, this stop includes a spoken silence prompt followed by
   * actual silence in the audio. The visit page shows a special dimmed UI.
   */
  hasFullSilence?: boolean;

  /** Duration of the full silence in seconds (5-10) */
  fullSilenceDurationSec?: number;

  /** The spoken prompt text before the silence */
  fullSilencePrompt?: string;

  /**
   * Short arrival line and walking transition for this stop. Normally derived
   * downstream (tour generate route) from the planner's transition fields;
   * mode passes in writeScripts (speed, relaxed, visually-impaired, …) may
   * set or rewrite them here, in which case downstream uses these values.
   */
  arrivalSpoken?: string;
  transitionSpoken?: string;
}

/**
 * A complete scripted tour
 */
export interface ScriptedTour extends Omit<PlannedTour, "stops"> {
  stops: ScriptedStop[];

  /**
   * Orientation script — MUST be played BEFORE the opening and the first
   * object stop.  Grounds the visitor in the museum and previews the story.
   * No tour may begin with object commentary — orientation comes first.
   */
  orientationScriptSSML: string;
  orientationPlainText: string;

  openingScriptSSML: string;
  closingScriptSSML: string;
  
  /**
   * Final reflection script - the personal takeaway that leaves visitors changed.
   * 
   * SPOKEN VERY SLOWLY. Focus on:
   * - Universal human themes
   * - Meaning, not facts
   * - Invitation to feel, not quiz
   */
  finalReflectionScriptSSML: string;
  finalReflectionPlainText: string;

  /**
   * Reflective conclusion — the tour's final movement that:
   *   1. Revisits the full narrative arc (start → climax → resolution)
   *   2. Connects the theme to today's human experience
   *   3. Suggests future exhibits / related galleries / return visits
   *   4. Invites personal reflection (a feeling, not a quiz)
   */
  reflectiveConclusionSSML: string;
  reflectiveConclusionPlainText: string;
  /** Structured segments for UI rendering (optional) */
  reflectiveConclusionSegments?: import("../reflective-conclusion").ReflectiveConclusion;

  /**
   * "After you leave" — a soft, almost whispered parting thought.
   * Spoken as the very last thing, after all other closing segments.
   */
  afterYouLeaveSSML: string;
  afterYouLeavePlainText: string;

  /**
   * Access policy: declares which features are free and which are premium.
   * Core narrative and guidance are always free.
   */
  accessPolicy: import("@/types/tour").TourAccessPolicy;

  /**
   * Narrative continuity score — how well the tour tells a coherent story.
   * A score < 60 means the tour was flagged as a "fact list" and should be
   * replanned or rejected.
   */
  narrativeContinuityScore?: import("../narrative-engine").NarrativeContinuityScore;

  /**
   * Guide signature ending — a personal closing cadence unique to the
   * guide personality.  Includes a subtle recurring phrase that becomes
   * the guide's verbal fingerprint across tours.
   */
  guideSignatureSSML?: string;
  guideSignaturePlainText?: string;
  guideSignatureRecurringPhrase?: string;

  /**
   * Revisit hooks — 1–2 gentle references to uncovered areas, future
   * visits, or alternate tour paths.  Never framed as upsell.
   */
  revisitHooksSSML?: string;
  revisitHooksPlainText?: string;
}
