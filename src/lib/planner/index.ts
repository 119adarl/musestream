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
export * from "./cross-museum-comparative";
export * from "./expert-depth-mode";
export * from "./return-visit-intelligence";
export * from "./narrative-compression-expansion";
export * from "./cognitive-load-regulator";
export * from "./authority-calibration";
export * from "./edge-artifact-interpreter";
export * from "./museum-scale-adaptation";
export * from "./strategic-differentiation";
export * from "./institutional-partnership-readiness";
export * from "./temporal-framing-guard";
export * from "./multi-tour-diversity-engine";
export * from "./concurrency-performance-stress";
export * from "./interpretive-neutrality-auditor";
export * from "./emotional-overreach-regulator";
export * from "./knowledge-graph-emergence-builder";
export * from "./self-auditing-drift-monitor";
export * from "./cross-session-concept-mastery";
export * from "./interpretive-flexibility-engine";
export * from "./intellectual-challenge-gradient";
export * from "./knowledge-graph-integrity-expansion";
export * from "./long-horizon-emotional-stability";
export * from "./cultural-context-expansion";
export * from "./museum-identity-differentiator";
export * from "./evolutionary-self-improvement";
export * from "./productive-ambiguity-engine";
export * from "./cognitive-engagement-loop";
export * from "./multi-modal-readiness";
export * from "./institutional-negotiation-simulator";
export * from "./competitive-differentiation-stress";
export * from "./learning-transfer-engine";
export * from "./ethical-scenario-simulator";
export * from "./autonomous-governance-engine";
export * from "./visitor-cognitive-modeling-engine";
export * from "./cross-museum-continuity-engine";
export * from "./narrative-emergence-engine";
export * from "./audio-time-sync-engine";
export * from "./spatial-coherence-engine";
export * from "./preference-fidelity-engine";
export * from "./narrative-smoothness-engine";
export * from "./situational-awareness-engine";
export * from "./social-presence-engine";
export * from "./cultural-fluidity-engine";
