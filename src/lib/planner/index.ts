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
export * from "./qa-intent-classifier";
export * from "./known-facts-router";
export * from "./wayfinding-honesty";
export * from "./guide-mode-enhancer";
export * from "./cold-start-pipeline";
export * from "./source-quality-scoring";
export * from "./freshness-language-gate";
export * from "./multi-language-narrative-parity";
export * from "./localized-feedback-post-tour";
export * from "./post-tour-engagement-wiring";
export * from "./tour-history-productization";
export * from "./error-states-recovery";
export * from "./rate-limit-fairness";
export * from "./observability-quality-telemetry";
export * from "./night-runner-orchestrator";
