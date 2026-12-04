/**
 * =============================================================================
 * PLANNER MODULE — Barrel re-exports
 * =============================================================================
 *
 * This barrel aggregates all sub-modules extracted from the former
 * tour-planner.ts monolith (ARCH-05 resolution).
 *
 * Module map:
 *   planner-types.ts       — All types, interfaces, and constants
 *   planner-themes.ts      — Theme library, closings, takeaways, phases, roles
 *   planner-narrative.ts   — Story threads, guide asides, rhythm, memory anchors,
 *                            silence, existential context, temporal modulation,
 *                            personalization, negative guidance, vulnerability,
 *                            visitor mirroring
 *   planner-structure.ts   — Post-visit continuity, three-act structure, guide
 *                            memory, inflection, cognitive load, imagination,
 *                            temporal immediacy, confidence, attention reset
 *   planner-enrichment.ts  — Unresolved threads, micro stories, contrast stops,
 *                            hidden detail, guide presence, agency, emotional
 *                            intent, sensory, curiosity, vivid detail
 *   planner-generation.ts  — Guide intuition/thinking, meaning layers,
 *                            environment, curator insights, closing loops,
 *                            engagement, check-ins
 *   planner-main.ts        — Theme scoring, climax, reorder, walking commentary,
 *                            orientation, tour modes, planTour()
 *
 * Agents (post-processing pipeline):
 *   stop-ranking.ts        — Agent P1: Multi-dimensional stop selection
 *   transition-engine.ts   — Agent P2: Transition smoothness
 *   phrase-diversity.ts    — Agent P3: N-gram repetition detection
 *   pause-placement.ts     — Agent P4: Arc-aware silence directives
 *   meaning-wrapper.ts     — Agent P5: Detail-dump elimination
 *
 * Observability (external consumers):
 *   observability-quality-telemetry.ts — PII scanning, event emission
 *
 * NOTE: 67 aspirational engine files have been moved to ./future/
 * as of 2026-02-13. They are not wired into the planTour() pipeline.
 * See future/ for the full list.
 *
 * =============================================================================
 */

export * from "./planner-types";
export * from "./planner-themes";
export * from "./planner-narrative";
export * from "./planner-structure";
export * from "./planner-enrichment";
export * from "./planner-generation";
export * from "./planner-main";
export * from "./stop-ranking";
export * from "./transition-engine";
export * from "./phrase-diversity";
export * from "./pause-placement";
export * from "./meaning-wrapper";
export * from "./observability-quality-telemetry";
export * from "./conflict-engine";

// Three names are exported by more than one sub-module, which makes them
// ambiguous under `export *`. Pin the barrel to the first module that defines
// each; import the other variants from their own module
// (transition-engine.configForCycle, phrase-diversity.SelectionResult,
// phrase-diversity.selectTemplate).
export { configForCycle } from "./stop-ranking";
export type { SelectionResult } from "./stop-ranking";
export { selectTemplate } from "./transition-engine";
