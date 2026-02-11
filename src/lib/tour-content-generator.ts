/**
 * =============================================================================
 * TOUR CONTENT GENERATOR — BARREL RE-EXPORT
 * =============================================================================
 *
 * This file was a 6,400+ line monolith. It has been split into cohesive
 * modules under src/lib/content/ for maintainability (ARCH-04 resolution).
 *
 * All exports are preserved — existing import paths continue to work.
 *
 * Module map:
 *   content/content-types.ts      — Types, interfaces, constants
 *   content/content-pacing.ts     — Tour pacing rules & validation
 *   content/content-closing.ts    — Tour closing generation & validation
 *   content/content-ssml.ts       — SSML utilities & narration creation
 *   content/content-narration.ts  — Object anchoring, narrative transitions,
 *                                   human stories, conflicts, silence,
 *                                   meaning-first, emotional tone, rich content
 *   content/content-quality.ts    — Tour quality check & rejection
 *
 * To import from a specific sub-module:
 *   import { convertToSSML } from "@/lib/content/content-ssml";
 *
 * Or continue importing from this file (unchanged):
 *   import { convertToSSML } from "@/lib/tour-content-generator";
 *
 * =============================================================================
 */

export * from "./content";
