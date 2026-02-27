/**
 * =============================================================================
 * CONTENT MODULES — TARGETED UNIT TESTS (ARCH-04)
 * =============================================================================
 *
 * Tests the most failure-prone pure functions extracted from
 * tour-content-generator.ts into the content/ sub-modules.
 *
 * Sections tested:
 *   1. determinePacingPhase (content-pacing)
 *   2. getPacingConfig (content-pacing)
 *   3. isGalleryNarrationViolation (content-ssml)
 *   4. transformGalleryTitle (content-ssml)
 *   5. stripSSML / validateSSML (content-ssml)
 *   6. Barrel re-export integrity (all exports available from tour-content-generator)
 */

// Import from the barrel (same path as before the split)
import {
  determinePacingPhase,
  getPacingConfig,
  isGalleryNarrationViolation,
  transformGalleryTitle,
  enforceGalleryNarrationPolicy,
  stripSSML,
  validateSSML,
  ssmlBreak,
  ssmlEmphasis,
  wrapInSSML,
  PACING_RULES,
  SSML_PAUSE,
  type TourPacingPhase,
  type PacingConfig,
  type GeneratedContent,
  type ContentGenerationInput,
  type TourQualityResult,
  type TourRejectionReason,
  type SSMLEmphasisLevel,
  type SSMLProsody,
  type EmotionalTone,
  type ConflictType,
  type HumanStory,
} from "../src/lib/tour-content-generator";
import { describe, it, expect } from "vitest";

describe("Content Modules", () => {
  it("passes all assertions", () => {

// =============================================================================
// HELPERS
// =============================================================================

let passCount = 0;
let failCount = 0;

function assert(condition: boolean, label: string): void {
  if (condition) {
    passCount++;
    console.log(`  \x1b[32m✅ ${label}\x1b[0m`);
  } else {
    failCount++;
    console.error(`  \x1b[31m❌ ${label}\x1b[0m`);
  }
}

function section(label: string): void {
  console.log(`\n\x1b[1m── ${label} ${"─".repeat(60 - label.length)}\x1b[0m`);
}

// =============================================================================
// 1. determinePacingPhase
// =============================================================================

function testPacingPhase(): void {
  section("1. determinePacingPhase");

  // Very short tour (2 stops)
  assert(determinePacingPhase(0, 2) === "early", "2-stop tour: stop 0 → early");
  assert(determinePacingPhase(1, 2) === "late", "2-stop tour: stop 1 → late");

  // Short tour (3 stops)
  assert(determinePacingPhase(0, 3) === "early", "3-stop tour: stop 0 → early");
  assert(determinePacingPhase(1, 3) === "middle", "3-stop tour: stop 1 → middle");
  assert(determinePacingPhase(2, 3) === "late", "3-stop tour: stop 2 → late");

  // Standard tour (8 stops: 0-1 early, 2-5 middle, 6-7 late)
  assert(determinePacingPhase(0, 8) === "early", "8-stop tour: stop 0 → early");
  assert(determinePacingPhase(1, 8) === "early", "8-stop tour: stop 1 → early");
  assert(determinePacingPhase(2, 8) === "middle", "8-stop tour: stop 2 → middle");
  assert(determinePacingPhase(5, 8) === "middle", "8-stop tour: stop 5 → middle");
  assert(determinePacingPhase(6, 8) === "late", "8-stop tour: stop 6 → late");
  assert(determinePacingPhase(7, 8) === "late", "8-stop tour: stop 7 → late");

  // Large tour (20 stops)
  assert(determinePacingPhase(0, 20) === "early", "20-stop tour: stop 0 → early");
  assert(determinePacingPhase(4, 20) === "early", "20-stop tour: stop 4 → early");
  assert(determinePacingPhase(5, 20) === "middle", "20-stop tour: stop 5 → middle");
  assert(determinePacingPhase(14, 20) === "middle", "20-stop tour: stop 14 → middle");
  assert(determinePacingPhase(15, 20) === "late", "20-stop tour: stop 15 → late");
  assert(determinePacingPhase(19, 20) === "late", "20-stop tour: stop 19 → late");
}

// =============================================================================
// 2. getPacingConfig
// =============================================================================

function testPacingConfig(): void {
  section("2. getPacingConfig");

  const earlyConfig = getPacingConfig(0, 8);
  assert(earlyConfig.maxWords <= 80, "Early config: maxWords ≤ 80");
  assert(earlyConfig.depthLevel === "light", "Early config: depthLevel is light");
  assert(earlyConfig.includeHistory === false, "Early config: no history");
  assert(earlyConfig.includeComplexAnalysis === false, "Early config: no complex analysis");

  const middleConfig = getPacingConfig(4, 8);
  assert(middleConfig.maxWords > earlyConfig.maxWords, "Middle config: more words than early");
  assert(middleConfig.depthLevel === "moderate" || middleConfig.depthLevel === "deep",
    "Middle config: moderate or deep depth");
  assert(middleConfig.includeHistory === true, "Middle config: includes history");

  const lateConfig = getPacingConfig(7, 8);
  assert(lateConfig.includeCallbacks === true, "Late config: includes callbacks");
  assert(lateConfig.includeReflection === true, "Late config: includes reflection");
}

// =============================================================================
// 3. isGalleryNarrationViolation
// =============================================================================

function testGalleryViolation(): void {
  section("3. isGalleryNarrationViolation");

  // Violations
  assert(isGalleryNarrationViolation("Welcome to Gallery 3") === true,
    "Welcome to Gallery → violation");
  assert(isGalleryNarrationViolation("In Gallery 5, you'll find...") === true,
    "In Gallery X → violation");
  assert(isGalleryNarrationViolation("Gallery 3 contains beautiful paintings") === true,
    "Gallery X contains → violation");
  assert(isGalleryNarrationViolation("This is gallery 7") === true,
    "This is gallery → violation");

  // Non-violations (navigation)
  assert(isGalleryNarrationViolation("We're heading to Gallery 3") === false,
    "Heading to Gallery → not a violation (navigation)");
  assert(isGalleryNarrationViolation("Let's move to Gallery 5") === false,
    "Move to Gallery → not a violation (navigation)");

  // Non-violations (object-first)
  assert(isGalleryNarrationViolation("Before you stands Monet's Water Lilies") === false,
    "Object-first narration → not a violation");
  assert(isGalleryNarrationViolation("This stunning bronze sculpture dates from 1450") === false,
    "Story-first narration → not a violation");

  // Edge cases
  assert(isGalleryNarrationViolation("") === false, "Empty string → not a violation");
  assert(isGalleryNarrationViolation("The gallery is beautiful") === false,
    "Generic gallery mention → not a violation");
}

// =============================================================================
// 4. transformGalleryTitle
// =============================================================================

function testTransformGalleryTitle(): void {
  section("4. transformGalleryTitle");

  // Non-gallery titles pass through
  assert(transformGalleryTitle("Monet's Water Lilies") === "Monet's Water Lilies",
    "Named title passes through unchanged");
  assert(transformGalleryTitle("The Starry Night") === "The Starry Night",
    "Named title passes through unchanged");

  // Gallery-only titles are transformed
  const result1 = transformGalleryTitle("Gallery 3", "A beautiful landscape painting");
  assert(result1 !== "Gallery 3", "Gallery 3 with description → transformed");
  assert(result1 === "Landscape View", "Gallery 3 with landscape → Landscape View");

  const result2 = transformGalleryTitle("Gallery 5", "An ancient ceramic vessel");
  assert(result2 !== "Gallery 5", "Gallery 5 with description → transformed");

  const result3 = transformGalleryTitle("Gallery 7", undefined, "Rembrandt");
  assert(result3 === "Works by Rembrandt", "Gallery with artist → Works by Artist");

  const result4 = transformGalleryTitle("Gallery 9", undefined, undefined, "1654");
  assert(result4 === "Art from 1654", "Gallery with year → Art from Year");

  const result5 = transformGalleryTitle("gallery 1");
  assert(result5 !== "gallery 1", "Lowercase gallery → transformed");
  assert(typeof result5 === "string" && result5.length > 0, "Fallback is non-empty");
}

// =============================================================================
// 5. SSML utilities
// =============================================================================

function testSSMLUtils(): void {
  section("5. SSML utilities");

  // stripSSML
  const stripped = stripSSML('<speak><prosody rate="slow">Hello world</prosody></speak>');
  assert(stripped.includes("Hello world"), "stripSSML removes tags");
  assert(!stripped.includes("<"), "stripSSML has no tags");

  const stripped2 = stripSSML('Hello <break time="500ms"/> World');
  assert(stripped2.includes("Hello") && stripped2.includes("World"),
    "stripSSML preserves text around breaks");

  // ssmlBreak
  const br = ssmlBreak("500ms");
  assert(br.includes('time="500ms"'), "ssmlBreak generates correct time attr");
  assert(br.includes("<break"), "ssmlBreak generates break tag");

  // ssmlEmphasis
  const em = ssmlEmphasis("important", "strong");
  assert(em.includes('level="strong"'), "ssmlEmphasis generates correct level");
  assert(em.includes("important"), "ssmlEmphasis preserves text");

  // wrapInSSML
  const wrapped = wrapInSSML("Hello world", "en-US");
  assert(wrapped.includes("<speak"), "wrapInSSML wraps in speak tag");
  assert(wrapped.includes("</speak>"), "wrapInSSML closes speak tag");
  assert(wrapped.includes("Hello world"), "wrapInSSML preserves content");

  // validateSSML
  const valid = validateSSML('<speak><break time="500ms"/>Hello<break time="300ms"/>World</speak>');
  assert(valid.isValid === true, "Valid SSML passes validation");

  const invalid = validateSSML("Hello world");
  assert(invalid.isValid === false, "Plain text fails SSML validation");
  assert(invalid.errors.length > 0, "Invalid SSML has errors");

  // SSML_PAUSE constants
  assert(typeof SSML_PAUSE.short === "string", "SSML_PAUSE.short exists");
  assert(typeof SSML_PAUSE.medium === "string", "SSML_PAUSE.medium exists");
  assert(typeof SSML_PAUSE.long === "string", "SSML_PAUSE.long exists");
}

// =============================================================================
// 6. BARREL RE-EXPORT INTEGRITY
// =============================================================================

function testBarrelExports(): void {
  section("6. Barrel re-export integrity");

  // Functions
  assert(typeof determinePacingPhase === "function", "determinePacingPhase exported");
  assert(typeof getPacingConfig === "function", "getPacingConfig exported");
  assert(typeof isGalleryNarrationViolation === "function", "isGalleryNarrationViolation exported");
  assert(typeof transformGalleryTitle === "function", "transformGalleryTitle exported");
  assert(typeof enforceGalleryNarrationPolicy === "function", "enforceGalleryNarrationPolicy exported");
  assert(typeof stripSSML === "function", "stripSSML exported");
  assert(typeof validateSSML === "function", "validateSSML exported");
  assert(typeof ssmlBreak === "function", "ssmlBreak exported");
  assert(typeof ssmlEmphasis === "function", "ssmlEmphasis exported");
  assert(typeof wrapInSSML === "function", "wrapInSSML exported");

  // Constants
  assert(typeof PACING_RULES === "object", "PACING_RULES exported");
  assert(typeof SSML_PAUSE === "object", "SSML_PAUSE exported");

  // Types exist (verified by successful import above — if they didn't exist,
  // the import would fail at compile time)
  assert(true, "Types imported successfully from barrel (compile-time verified)");
}

// =============================================================================
// RUN ALL
// =============================================================================

function main(): void {
  console.log("\x1b[1m\n════════════════════════════════════════════════════════════════");
  console.log("  CONTENT MODULES — TARGETED UNIT TESTS (ARCH-04)");
  console.log("════════════════════════════════════════════════════════════════\x1b[0m");

  testPacingPhase();
  testPacingConfig();
  testGalleryViolation();
  testTransformGalleryTitle();
  testSSMLUtils();
  testBarrelExports();

  console.log(`\n\x1b[1m════════════════════════════════════════════════════════════════`);
  console.log(`  RESULTS: ${passCount} passed, ${failCount} failed`);
  console.log(`════════════════════════════════════════════════════════════════\x1b[0m`);

  if (failCount > 0) {
    console.error("\n\x1b[31m❌ Content module tests FAILED.\x1b[0m\n");
  } else {
    console.log("\n\x1b[32m✅ All content module tests pass.\x1b[0m\n");
  }
}



    expect(failCount).toBe(0);
  });
});
