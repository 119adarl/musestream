/**
 * =============================================================================
 * TOUR PLANNER — BARREL RE-EXPORT
 * =============================================================================
 *
 * This file was a 10,800+ line monolith. It has been split into cohesive
 * modules under src/lib/planner/ for maintainability (ARCH-05 resolution).
 *
 * All exports are preserved — existing import paths continue to work.
 *
 * Module map:
 *   planner/planner-types.ts       — All types, interfaces, constants
 *   planner/planner-themes.ts      — Theme library, closings, takeaways, phases
 *   planner/planner-narrative.ts   — Story threads, rhythm, memory, silence,
 *                                    temporal, personalization, vulnerability
 *   planner/planner-structure.ts   — Three-act, post-visit, cognitive load,
 *                                    imagination, confidence, attention reset
 *   planner/planner-enrichment.ts  — Unresolved threads, micro stories, contrast,
 *                                    hidden detail, agency, sensory, curiosity
 *   planner/planner-generation.ts  — Guide intuition/thinking, meaning layers,
 *                                    environment, curator insights, engagement
 *   planner/planner-main.ts        — Theme scoring, climax, walking commentary,
 *                                    orientation, tour modes, planTour()
 *
 * To import from a specific sub-module:
 *   import { selectBestTheme } from "@/lib/planner/planner-main";
 *
 * Or continue importing from this file (unchanged):
 *   import { planTour } from "@/lib/tour-planner";
 *
 * =============================================================================
 */

export * from "./planner";
