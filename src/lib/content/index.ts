/**
 * =============================================================================
 * CONTENT MODULE — Barrel re-exports
 * =============================================================================
 *
 * This barrel aggregates all sub-modules extracted from the former
 * tour-content-generator.ts monolith (ARCH-04 resolution).
 *
 * Module map:
 *   content-types.ts      — Types, interfaces, constants, policy docs
 *   content-pacing.ts     — Tour pacing rules, validation, content adjustment
 *   content-closing.ts    — Tour closing generation and validation
 *   content-ssml.ts       — SSML utilities and narration creation
 *   content-narration.ts  — Object anchoring, narrative transitions, human
 *                           stories, conflicts, silence, meaning-first,
 *                           emotional tone, rich content generation
 *   content-quality.ts    — Tour quality check, rejection, regeneration
 *
 * =============================================================================
 */

export * from "./content-types";
export * from "./content-pacing";
export * from "./content-closing";
export * from "./content-ssml";
export * from "./content-narration";
export * from "./content-quality";
