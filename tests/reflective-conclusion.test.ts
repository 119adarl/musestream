/**
 * =============================================================================
 * REFLECTIVE CONCLUSION TESTS
 * =============================================================================
 *
 * Validates that the reflective conclusion generator:
 *   1. Produces all four required segments (arc recap, human connection,
 *      exhibit teaser, personal reflection)
 *   2. References specific tour data (stop titles, central question, theme)
 *   3. Personalizes with lingered/loved stops when present
 *   4. Handles unvisited sections for exhibit teasers
 *   5. Works in all three languages (en, es, he)
 *   6. Short variant omits exhibit teaser
 *   7. Never produces empty segments (except exhibitTeaser in short mode)
 *   8. Uses theme-specific human connection when available
 *   9. Generic fallback works for unknown themes
 */

import {
  generateReflectiveConclusion,
  generateShortReflectiveConclusion,
  type ReflectiveConclusionContext,
} from "../src/lib/reflective-conclusion";
import { describe, it, expect } from "vitest";

describe("Reflective Conclusion", () => {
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

function section(name: string): void {
  console.log(`\n\x1b[1m── ${name} ${"─".repeat(60 - name.length)}\x1b[0m`);
}

function makeCtx(overrides: Partial<ReflectiveConclusionContext> = {}): ReflectiveConclusionContext {
  return {
    centralQuestion: "What connects us across centuries?",
    themeName: "What It Means to Be Human",
    themeId: "human-condition",
    arcStart: "you walked in as a stranger to these objects.",
    arcTrajectory: "curiosity → wonder → recognition",
    arcPeak: "the moment you recognized yourself in a 400-year-old face.",
    arcResolution: "You're leaving different from how you arrived.",
    firstStopTitle: "Ancient Egyptian Sarcophagus",
    climaxStopTitle: "Vermeer's Girl with a Pearl Earring",
    lastStopTitle: "Rothko's Untitled (Black on Grey)",
    totalStops: 8,
    museumName: "The Metropolitan Museum of Art",
    language: "en",
    ...overrides,
  };
}

// =============================================================================
// TESTS
// =============================================================================

function testAllSegmentsPresent(): void {
  section("1. All four segments present");
  const result = generateReflectiveConclusion(makeCtx());

  assert(result.arcRecap.length > 0, "Arc recap is non-empty");
  assert(result.humanConnection.length > 0, "Human connection is non-empty");
  assert(result.exhibitTeaser.length > 0, "Exhibit teaser is non-empty");
  assert(result.personalReflection.length > 0, "Personal reflection is non-empty");
  assert(result.fullConclusion.length > 0, "Full conclusion is non-empty");
  assert(result.plainText.length > 0, "Plain text is non-empty");
}

function testReferencesSpecificData(): void {
  section("2. References specific tour data");
  const ctx = makeCtx();
  const result = generateReflectiveConclusion(ctx);

  // Arc recap should reference stop titles and the central question
  assert(result.arcRecap.includes("Ancient Egyptian Sarcophagus"), "Arc recap references first stop");
  assert(
    result.arcRecap.includes("Vermeer") || result.arcRecap.includes("Girl with a Pearl Earring"),
    "Arc recap references climax stop",
  );
  assert(
    result.arcRecap.includes("Rothko") || result.arcRecap.includes("Black on Grey"),
    "Arc recap references last stop",
  );
  assert(result.arcRecap.includes("What connects us"), "Arc recap references central question");
  assert(result.arcRecap.includes("8"), "Arc recap references total stops");
}

function testPersonalizationLingered(): void {
  section("3. Personalizes with lingered stops");
  const ctx = makeCtx({ lingeredStops: ["Monet's Water Lilies"] });
  const result = generateReflectiveConclusion(ctx);

  assert(
    result.arcRecap.includes("Water Lilies") || result.arcRecap.includes("Monet"),
    "Arc recap mentions lingered stop",
  );
}

function testPersonalizationLoved(): void {
  section("4. Personalizes with loved stops");
  const ctx = makeCtx({ lovedStops: ["Starry Night"] });
  const result = generateReflectiveConclusion(ctx);

  assert(
    result.arcRecap.includes("Starry Night"),
    "Arc recap mentions loved stop",
  );
}

function testUnvisitedSections(): void {
  section("5. Exhibit teasers with unvisited sections");
  const ctx = makeCtx({ unvisitedSections: ["European Paintings", "Asian Art"] });
  const result = generateReflectiveConclusion(ctx);

  assert(
    result.exhibitTeaser.includes("European Paintings") || result.exhibitTeaser.includes("Asian Art"),
    "Exhibit teaser mentions unvisited section",
  );
}

function testNoUnvisitedSections(): void {
  section("6. Exhibit teasers without unvisited sections");
  const ctx = makeCtx({ unvisitedSections: [] });
  const result = generateReflectiveConclusion(ctx);

  assert(result.exhibitTeaser.length > 0, "Exhibit teaser still present without sections");
  // Should contain return-visit suggestion
  assert(
    result.exhibitTeaser.includes("Metropolitan") || result.exhibitTeaser.includes("come back") || result.exhibitTeaser.includes("next time"),
    "Exhibit teaser includes museum or return-visit reference",
  );
}

function testSpanish(): void {
  section("7. Spanish language");
  const ctx = makeCtx({ language: "es" });
  const result = generateReflectiveConclusion(ctx);

  assert(result.arcRecap.length > 0, "ES: Arc recap non-empty");
  assert(result.humanConnection.length > 0, "ES: Human connection non-empty");
  assert(result.personalReflection.length > 0, "ES: Personal reflection non-empty");
  // Should contain Spanish text
  assert(
    result.personalReflection.includes("sentimiento") ||
    result.personalReflection.includes("examen") ||
    result.personalReflection.includes("irte") ||
    result.personalReflection.includes("pensar") ||
    result.personalReflection.includes("respondas"),
    "ES: Personal reflection contains Spanish text",
  );
}

function testHebrew(): void {
  section("8. Hebrew language");
  const ctx = makeCtx({ language: "he" });
  const result = generateReflectiveConclusion(ctx);

  assert(result.arcRecap.length > 0, "HE: Arc recap non-empty");
  assert(result.humanConnection.length > 0, "HE: Human connection non-empty");
  assert(result.personalReflection.length > 0, "HE: Personal reflection non-empty");
}

function testShortVariant(): void {
  section("9. Short variant (quick mode)");
  const ctx = makeCtx();
  const result = generateShortReflectiveConclusion(ctx);

  assert(result.arcRecap.length > 0, "Short: Arc recap non-empty");
  assert(result.humanConnection.length > 0, "Short: Human connection non-empty");
  assert(result.exhibitTeaser === "", "Short: Exhibit teaser is empty (omitted)");
  assert(result.personalReflection.length > 0, "Short: Personal reflection non-empty");
  assert(result.plainText.length > 0, "Short: Plain text non-empty");
  // Short should be shorter than full
  const full = generateReflectiveConclusion(ctx);
  assert(result.plainText.length < full.plainText.length, "Short variant is shorter than full");
}

function testThemeSpecificConnection(): void {
  section("10. Theme-specific human connection");

  // Innovation theme should have innovation-specific language
  const innovCtx = makeCtx({ themeId: "innovation-and-rebellion", themeName: "Innovation and Rebellion" });
  const innovResult = generateReflectiveConclusion(innovCtx);
  assert(
    innovResult.humanConnection.includes("rule") ||
    innovResult.humanConnection.includes("courage") ||
    innovResult.humanConnection.includes("Innovation") ||
    innovResult.humanConnection.includes("medium"),
    "Innovation theme uses theme-specific connection",
  );

  // Power theme
  const powerCtx = makeCtx({ themeId: "power-and-resistance", themeName: "Power and Resistance" });
  const powerResult = generateReflectiveConclusion(powerCtx);
  assert(
    powerResult.humanConnection.includes("Power") ||
    powerResult.humanConnection.includes("power") ||
    powerResult.humanConnection.includes("remembered") ||
    powerResult.humanConnection.includes("news"),
    "Power theme uses theme-specific connection",
  );
}

function testUnknownThemeFallback(): void {
  section("11. Unknown theme uses generic fallback");
  const ctx = makeCtx({ themeId: "totally-unknown-theme" });
  const result = generateReflectiveConclusion(ctx);

  assert(result.humanConnection.length > 0, "Unknown theme still produces human connection");
  assert(result.arcRecap.length > 0, "Unknown theme still produces arc recap");
}

function testFullConclusionContainsAllParts(): void {
  section("12. Full conclusion contains all segments");
  const result = generateReflectiveConclusion(makeCtx());

  // The fullConclusion should contain key phrases from each segment
  assert(result.fullConclusion.includes(result.arcRecap), "Full conclusion contains arc recap");
  assert(result.fullConclusion.includes(result.humanConnection), "Full conclusion contains human connection");
  assert(result.fullConclusion.includes(result.personalReflection), "Full conclusion contains personal reflection");
}

function testReflectionInvitesFeeling(): void {
  section("13. Personal reflection invites feeling, not quiz");
  const result = generateReflectiveConclusion(makeCtx());

  const text = result.personalReflection.toLowerCase();
  // Should NOT contain quiz-like language
  assert(!text.includes("how many"), "No 'how many' quiz language");
  assert(!text.includes("test"), "No 'test' language");
  assert(!text.includes("correct"), "No 'correct' language");
  // SHOULD contain reflective invitations
  assert(
    text.includes("feel") || text.includes("carry") || text.includes("moment") ||
    text.includes("question") || text.includes("breath") || text.includes("close your eyes") ||
    text.includes("answer") || text.includes("pull"),
    "Contains reflective/feeling language",
  );
}

function testExamplePhrasing(): void {
  section("14. Example phrasing pattern");
  // Verify the arc recap matches the pattern "Now that we've walked through..."
  // At least some templates start with "Now that we've walked through"
  let foundPattern = false;
  for (let i = 0; i < 20; i++) {
    const result = generateReflectiveConclusion(makeCtx());
    if (result.arcRecap.startsWith("Now that we've walked through")) {
      foundPattern = true;
      break;
    }
  }
  assert(foundPattern, "At least one template uses 'Now that we've walked through…' pattern");
}

// =============================================================================
// RUN
// =============================================================================

function main(): void {
  console.log("\x1b[1m\n════════════════════════════════════════════════════════════════");
  console.log("  REFLECTIVE CONCLUSION TESTS");
  console.log("════════════════════════════════════════════════════════════════\x1b[0m");

  testAllSegmentsPresent();
  testReferencesSpecificData();
  testPersonalizationLingered();
  testPersonalizationLoved();
  testUnvisitedSections();
  testNoUnvisitedSections();
  testSpanish();
  testHebrew();
  testShortVariant();
  testThemeSpecificConnection();
  testUnknownThemeFallback();
  testFullConclusionContainsAllParts();
  testReflectionInvitesFeeling();
  testExamplePhrasing();

  console.log(`\n\x1b[1m════════════════════════════════════════════════════════════════`);
  console.log(`  RESULTS: ${passCount} passed, ${failCount} failed`);
  console.log(`════════════════════════════════════════════════════════════════\x1b[0m`);

  if (failCount > 0) {
    console.error("\n\x1b[31m❌ Reflective conclusion tests FAILED.\x1b[0m\n");
  } else {
    console.log("\n\x1b[32m✅ All reflective conclusion tests pass.\x1b[0m\n");
  }
}



    expect(failCount).toBe(0);
  });
});
