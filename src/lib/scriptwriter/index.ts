/**
 * Scriptwriter Module — Tour Script Generation (Stage 2 of 2)
 *
 * This barrel re-exports the public API of the scriptwriter module.
 * The module was decomposed from a single 6,791-line god file into
 * focused domain modules.
 *
 * Architecture:
 *   silence.ts           — Intentional silence prompts (AGENTS.md rule #9)
 *   pacing.ts            — Pacing enforcement (AGENTS.md rule #8)
 *   types.ts             — ScriptedStop, ScriptedTour, SpokenLayers
 *   ssml.ts              — SSML helpers, enrichment, dynamic composition
 *   text-naturalization.ts — Text processing, textbook detection, cognitive load
 *   reflections.ts       — Per-stop reflections, narrative act builder
 *   templates.ts         — Spatial phrases for embodied guiding
 *   story-hooks.ts       — Story hook templates, guide intuition, time anchors
 *   variation-tracker.ts — Variation-aware phrase selectors
 *   guide-thinking.ts    — Guide metacognitive narration
 *   artwork-details.ts   — Visual detail extraction from exhibit data
 *   layered-content.ts   — Surface / deeper / human story layers
 *   engagement-ssml.ts   — Engagement prompt SSML generation
 *   stop-script-generator.ts — Per-stop script generation
 *   tour-sections.ts     — Opening, closing, walking, orientation generators
 *   curatorial.ts        — Curatorial intent storytelling, revisit hooks
 *   validation.ts        — Script quality validation
 *   write-scripts.ts     — Main writeScripts orchestrator
 */

// ── Main Entry Point ─────────────────────────────────────────────────────────
export { writeScripts } from "./write-scripts";

// ── Types ────────────────────────────────────────────────────────────────────
export type { SpokenLayers, ScriptedStop, ScriptedTour } from "./types";

// ── Silence ──────────────────────────────────────────────────────────────────
export { APPROVED_SILENCE_PROMPTS, FULL_SILENCE_DURATION_SEC, pickSilencePrompt } from "./silence";

// ── Pacing ───────────────────────────────────────────────────────────────────
export {
  PACING_WORD_LIMITS, OPENING_MAX_FK_GRADE,
  determinePacingPhase, estimateFleschKincaidGrade,
  findBackReferences, computePacingScore, trimToWordLimit,
} from "./pacing";

// ── Text Naturalization ──────────────────────────────────────────────────────
export {
  naturalizeText, detectTextbookStyle, applyCognitiveLoadAdjustments,
  type TextbookDetection,
} from "./text-naturalization";

// ── SSML ─────────────────────────────────────────────────────────────────────
export {
  wrapSSML, pause, emphasis, slow, soft, contemplative, lively, measured,
  enrichSSML, setActiveLanguage,
  emotionProsody, phasePause, breathPause, dramaticBeat,
} from "./ssml";

// ── Story Hooks ──────────────────────────────────────────────────────────────
export { getRelatableTimeAnchor } from "./story-hooks";

// ── Artwork Details ──────────────────────────────────────────────────────────
export {
  VISUAL_DETAIL_PATTERNS,
  extractVisualDetails, generateMediumStory,
  buildDimensionObservation, scriptReferencesArtworkMetadata,
  checkStopGrounding,
  type GroundingAttribute, type GroundingResult,
} from "./artwork-details";

// ── Narration Compliance ─────────────────────────────────────────────────────
export {
  ensureSilenceInNarration, ensureConflictInNarration,
  type ComplianceResult,
} from "./narration-compliance";

// ── Validation ───────────────────────────────────────────────────────────────
export {
  validateStopScript, validateTourScripts,
  type ScriptValidation,
} from "./validation";

// ── Tour Sections ────────────────────────────────────────────────────────────
export { generateWalkingCommentaryScript } from "./tour-sections";
