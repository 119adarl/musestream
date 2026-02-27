/**
 * =============================================================================
 * TOUR SCRIPTWRITER (Stage 2 of 2) - STORY-FIRST NARRATION
 * =============================================================================
 *
 * This file is now a thin barrel that re-exports from the decomposed
 * scriptwriter modules under ./scriptwriter/.
 *
 * For the implementation, see:
 *   src/lib/scriptwriter/write-scripts.ts  — Main orchestrator
 *   src/lib/scriptwriter/types.ts          — ScriptedStop, ScriptedTour
 *   src/lib/scriptwriter/ssml.ts           — SSML helpers & composition
 *   src/lib/scriptwriter/text-naturalization.ts — Text processing
 *   src/lib/scriptwriter/validation.ts     — Script quality validation
 *   ... and other focused modules
 *
 * All public exports are preserved for backward compatibility.
 * =============================================================================
 */

export {
  // Main entry point
  writeScripts,

  // Types
  type SpokenLayers,
  type ScriptedStop,
  type ScriptedTour,

  // Silence (AGENTS.md rule #9)
  APPROVED_SILENCE_PROMPTS,
  FULL_SILENCE_DURATION_SEC,
  pickSilencePrompt,

  // Pacing (AGENTS.md rule #8)
  PACING_WORD_LIMITS,
  OPENING_MAX_FK_GRADE,
  determinePacingPhase,
  estimateFleschKincaidGrade,
  findBackReferences,
  computePacingScore,
  trimToWordLimit,

  // Text naturalization
  naturalizeText,
  detectTextbookStyle,
  applyCognitiveLoadAdjustments,
  type TextbookDetection,

  // Story hooks
  getRelatableTimeAnchor,

  // Artwork details
  VISUAL_DETAIL_PATTERNS,
  extractVisualDetails,
  generateMediumStory,
  buildDimensionObservation,
  scriptReferencesArtworkMetadata,
  checkStopGrounding,
  type GroundingAttribute,
  type GroundingResult,

  // Tour sections (walking commentary, gallery navigation)
  generateWalkingCommentaryScript,

  // Validation
  validateStopScript,
  validateTourScripts,
  type ScriptValidation,
} from "./scriptwriter";
