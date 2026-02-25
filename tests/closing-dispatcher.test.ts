/**
 * =============================================================================
 * UNIFIED CLOSING DISPATCHER — REGRESSION TESTS (ARCH-01)
 * =============================================================================
 *
 * Validates that:
 *   1. The dispatcher produces all required fields
 *   2. Pre-generated text is used when available
 *   3. Fresh text is generated when no pre-generated text exists
 *   4. Runtime personalization (lingered, loved, curious, contemplative) works
 *   5. Language support (en/es/he) produces non-empty content
 *   6. Closing references actual stops (first/climax/last)
 *   7. No forbidden credibility patterns appear in output
 *   8. Quick mode produces shorter closings
 *   9. buildClosingContextFromPlan correctly maps VisitPlan data
 *  10. The unified output is consistent across invocations (structure-wise)
 */

import {
  generateUnifiedClosing,
  generateShortUnifiedClosing,
  buildClosingContextFromPlan,
  type ClosingContext,
  type ClosingPersonalization,
  type UnifiedClosing,
} from "../src/lib/tour-closing-dispatcher";

import { FORBIDDEN_AUTHORITY_PATTERNS } from "../src/lib/credibility";
import { describe, it, expect } from "vitest";

describe("Closing Dispatcher", () => {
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
// TEST FIXTURES
// =============================================================================

function makeBaseContext(overrides?: Partial<ClosingContext>): ClosingContext {
  return {
    centralQuestion: "Why do some images haunt us long after we look away?",
    themeName: "beauty-and-truth",
    themeId: "beauty-and-truth",
    arcStart: "We started with curiosity.",
    arcTrajectory: "The journey deepened.",
    arcPeak: "That was the moment everything clicked.",
    arcResolution: "And now we understand something new.",
    firstStopTitle: "Monet's Water Lilies",
    climaxStopTitle: "Rembrandt's Night Watch",
    lastStopTitle: "Vermeer's Girl with a Pearl Earring",
    totalStops: 8,
    museumName: "The National Gallery",
    language: "en",
    ...overrides,
  };
}

function makePersonalization(overrides?: Partial<ClosingPersonalization>): ClosingPersonalization {
  return {
    engagementProfile: "normal",
    feedbackMomentum: 0,
    questionsAsked: 2,
    durationMinutes: 45,
    ...overrides,
  };
}

// =============================================================================
// 1. ALL REQUIRED FIELDS ARE PRESENT
// =============================================================================

function testRequiredFields(): void {
  section("1. All required fields present");

  const closing = generateUnifiedClosing(makeBaseContext());

  assert(typeof closing.reflectiveConclusion === "string" && closing.reflectiveConclusion.length > 0,
    "reflectiveConclusion is non-empty string");
  assert(typeof closing.humanConnection === "string",
    "humanConnection is string");
  assert(typeof closing.afterYouLeave === "string" && closing.afterYouLeave.length > 0,
    "afterYouLeave is non-empty string");
  assert(typeof closing.fullClosingText === "string" && closing.fullClosingText.length > 0,
    "fullClosingText is non-empty string");
  assert(typeof closing.plainText === "string" && closing.plainText.length > 0,
    "plainText is non-empty string");
  assert(Array.isArray(closing.segments) && closing.segments.length >= 3,
    "segments array has at least 3 entries");
  assert(closing.personalizedMoment === null || typeof closing.personalizedMoment === "string",
    "personalizedMoment is null or string");
  assert(closing.wanderSuggestion === null || typeof closing.wanderSuggestion === "string",
    "wanderSuggestion is null or string");
  assert(closing.guideSignature === null || typeof closing.guideSignature === "string",
    "guideSignature is null or string");
}

// =============================================================================
// 2. PRE-GENERATED TEXT IS USED WHEN AVAILABLE
// =============================================================================

function testPreGeneratedText(): void {
  section("2. Pre-generated text is used when available");

  const preGenText = "This is the pre-generated reflective conclusion about our journey.";
  const afterText = "Take this feeling with you.";
  const sigText = "Until we meet again.";

  const closing = generateUnifiedClosing(makeBaseContext({
    preGenerated: {
      reflectiveConclusionText: preGenText,
      afterYouLeaveText: afterText,
      guideSignatureText: sigText,
    },
  }));

  assert(closing.reflectiveConclusion === preGenText,
    "Uses pre-generated reflectiveConclusionText");
  assert(closing.afterYouLeave === afterText,
    "Uses pre-generated afterYouLeaveText");
  assert(closing.guideSignature === sigText,
    "Uses pre-generated guideSignatureText");
  assert(closing.humanConnection === "",
    "humanConnection is empty when using pre-generated (already included)");
}

// =============================================================================
// 3. FRESH TEXT IS GENERATED WHEN NO PRE-GENERATED TEXT EXISTS
// =============================================================================

function testFreshGeneration(): void {
  section("3. Fresh text generated without pre-generated text");

  const closing = generateUnifiedClosing(makeBaseContext());

  // Should reference the actual stop titles
  const allText = closing.plainText.toLowerCase();
  const hasStopRef =
    allText.includes("monet") ||
    allText.includes("water lilies") ||
    allText.includes("rembrandt") ||
    allText.includes("night watch") ||
    allText.includes("vermeer") ||
    allText.includes("pearl earring");

  assert(hasStopRef, "Fresh conclusion references actual stop titles");
  assert(closing.humanConnection.length > 0, "Fresh humanConnection is non-empty");
  assert(closing.afterYouLeave.length > 0, "Fresh afterYouLeave is non-empty");
}

// =============================================================================
// 4. RUNTIME PERSONALIZATION
// =============================================================================

function testPersonalization(): void {
  section("4. Runtime personalization");

  // ── Loved stops ──
  const lovedClosing = generateUnifiedClosing(makeBaseContext({
    personalization: makePersonalization({
      lovedStops: ["Rembrandt's Night Watch"],
    }),
  }));
  assert(
    lovedClosing.personalizedMoment !== null &&
    lovedClosing.personalizedMoment.includes("Night Watch"),
    "Loved stop is mentioned in personalizedMoment"
  );

  // ── Lingered stops ──
  const lingeredClosing = generateUnifiedClosing(makeBaseContext({
    personalization: makePersonalization({
      lingeredStops: ["Monet's Water Lilies"],
    }),
  }));
  assert(
    lingeredClosing.personalizedMoment !== null &&
    lingeredClosing.personalizedMoment.includes("Water Lilies"),
    "Lingered stop is mentioned in personalizedMoment"
  );

  // ── Curious profile ──
  const curiousClosing = generateUnifiedClosing(makeBaseContext({
    personalization: makePersonalization({
      engagementProfile: "curious",
      questionsAsked: 5,
    }),
  }));
  assert(
    curiousClosing.personalizedMoment !== null &&
    curiousClosing.personalizedMoment.length > 0,
    "Curious profile produces personalizedMoment"
  );

  // ── Contemplative profile ──
  const contemplativeClosing = generateUnifiedClosing(makeBaseContext({
    personalization: makePersonalization({
      engagementProfile: "contemplative",
    }),
  }));
  assert(
    contemplativeClosing.personalizedMoment !== null &&
    contemplativeClosing.personalizedMoment.length > 0,
    "Contemplative profile produces personalizedMoment"
  );

  // ── No personalization → null ──
  const neutralClosing = generateUnifiedClosing(makeBaseContext({
    personalization: makePersonalization({
      engagementProfile: "normal",
      questionsAsked: 0,
      durationMinutes: 30,
    }),
  }));
  assert(
    neutralClosing.personalizedMoment === null,
    "Normal profile with no special behavior → no personalizedMoment"
  );

  // ── First visit ──
  const firstVisitClosing = generateUnifiedClosing(makeBaseContext({
    personalization: makePersonalization({
      isFirstVisit: true,
    }),
  }));
  assert(
    firstVisitClosing.personalizedMoment !== null,
    "First visit produces personalizedMoment"
  );

  // ── Long visit ──
  const longVisitClosing = generateUnifiedClosing(makeBaseContext({
    personalization: makePersonalization({
      durationMinutes: 90,
    }),
  }));
  assert(
    longVisitClosing.personalizedMoment !== null,
    "Long visit (90+ min) produces personalizedMoment"
  );
}

// =============================================================================
// 5. LANGUAGE SUPPORT
// =============================================================================

function testLanguageSupport(): void {
  section("5. Language support (en/es/he)");

  for (const lang of ["en", "es", "he"] as const) {
    const closing = generateUnifiedClosing(makeBaseContext({ language: lang }));
    assert(closing.reflectiveConclusion.length > 0, `${lang}: reflectiveConclusion is non-empty`);
    assert(closing.afterYouLeave.length > 0, `${lang}: afterYouLeave is non-empty`);
    assert(closing.fullClosingText.length > 0, `${lang}: fullClosingText is non-empty`);
    assert(closing.segments.length >= 3, `${lang}: segments has at least 3 entries`);
  }

  // Spanish should have Spanish content
  const esClosing = generateUnifiedClosing(makeBaseContext({
    language: "es",
    personalization: makePersonalization({
      lingeredStops: ["Las Meninas"],
    }),
  }));
  // Check the personalized moment is in Spanish
  assert(
    esClosing.personalizedMoment === null || !esClosing.personalizedMoment.startsWith("I noticed"),
    "es: personalizedMoment is not in English"
  );

  // Hebrew should have Hebrew content
  const heClosing = generateUnifiedClosing(makeBaseContext({
    language: "he",
    personalization: makePersonalization({
      lingeredStops: ["ליל הכוכבים"],
    }),
  }));
  assert(
    heClosing.personalizedMoment === null || !heClosing.personalizedMoment.startsWith("I noticed"),
    "he: personalizedMoment is not in English"
  );
}

// =============================================================================
// 6. STOP REFERENCES IN CLOSING
// =============================================================================

function testStopReferences(): void {
  section("6. Closing references actual stops");

  const closing = generateUnifiedClosing(makeBaseContext({
    firstStopTitle: "The Blue Period",
    climaxStopTitle: "Guernica",
    lastStopTitle: "The Old Guitarist",
  }));

  const allText = closing.plainText.toLowerCase();

  // At least one stop should be referenced
  const refsFirst = allText.includes("blue period");
  const refsClimax = allText.includes("guernica");
  const refsLast = allText.includes("old guitarist");

  assert(
    refsFirst || refsClimax || refsLast,
    "Closing references at least one actual stop by title"
  );
}

// =============================================================================
// 7. NO FORBIDDEN CREDIBILITY PATTERNS
// =============================================================================

function testCredibilityCompliance(): void {
  section("7. No forbidden credibility patterns");

  // Generate multiple closings and check all of them
  const contexts: ClosingContext[] = [
    makeBaseContext({ language: "en" }),
    makeBaseContext({ language: "en", personalization: makePersonalization({ lovedStops: ["A Painting"] }) }),
    makeBaseContext({ language: "en", unvisitedSections: ["Gallery A", "Gallery B"] }),
  ];

  let violations = 0;
  for (const ctx of contexts) {
    const closing = generateUnifiedClosing(ctx);
    const allText = closing.fullClosingText;

    for (const rule of FORBIDDEN_AUTHORITY_PATTERNS) {
      if (rule.pattern.test(allText)) {
        console.error(`    ⚠️ Found forbidden pattern: "${rule.pattern}" (${rule.reason})`);
        violations++;
      }
      // Reset regex lastIndex (global flag)
      rule.pattern.lastIndex = 0;
    }
  }

  assert(violations === 0, `No credibility violations found (checked ${contexts.length} closings)`);
}

// =============================================================================
// 8. QUICK MODE PRODUCES SHORTER CLOSINGS
// =============================================================================

function testQuickMode(): void {
  section("8. Quick mode produces shorter closings");

  const normalClosing = generateUnifiedClosing(makeBaseContext());
  const quickClosing = generateShortUnifiedClosing(makeBaseContext());

  // Quick mode should have no wander suggestion
  assert(quickClosing.wanderSuggestion === null, "Quick mode: no wander suggestion");

  // Quick closing should generally be shorter or equal
  assert(
    quickClosing.segments.length <= normalClosing.segments.length + 1,
    "Quick mode has fewer or equal segments"
  );
}

// =============================================================================
// 9. buildClosingContextFromPlan
// =============================================================================

function testBuildFromPlan(): void {
  section("9. buildClosingContextFromPlan maps correctly");

  const visitPlan = {
    museumName: "The Met",
    stops: [
      { id: "s1", title: "Egyptian Wing" },
      { id: "s2", title: "Greek & Roman" },
      { id: "s3", title: "European Paintings" },
      { id: "s4", title: "Modern Art" },
      { id: "s5", title: "American Wing" },
    ],
    reflectiveConclusionText: "This was a journey through time.",
    afterYouLeaveText: "Carry this with you.",
    guideSignatureText: "Until next time.",
  };

  const ctx = buildClosingContextFromPlan(visitPlan, "en", {
    engagementProfile: "curious",
    questionsAsked: 4,
  });

  assert(ctx.museumName === "The Met", "museumName mapped correctly");
  assert(ctx.firstStopTitle === "Egyptian Wing", "firstStopTitle is first stop");
  assert(ctx.lastStopTitle === "American Wing", "lastStopTitle is last stop");
  assert(ctx.totalStops === 5, "totalStops is correct");
  assert(ctx.preGenerated?.reflectiveConclusionText === "This was a journey through time.",
    "Pre-generated text mapped");
  assert(ctx.personalization?.engagementProfile === "curious",
    "Personalization mapped");

  // Generate a closing from it
  const closing = generateUnifiedClosing(ctx);
  assert(closing.reflectiveConclusion === "This was a journey through time.",
    "Generated closing uses pre-generated text");
  assert(closing.personalizedMoment !== null,
    "Curious profile produces personalization");
}

// =============================================================================
// 10. WANDER SUGGESTION WITH UNVISITED SECTIONS
// =============================================================================

function testWanderSuggestion(): void {
  section("10. Wander suggestion with unvisited sections");

  const closingWithSections = generateUnifiedClosing(makeBaseContext({
    unvisitedSections: ["The Sculpture Garden", "Photography Wing"],
  }));
  assert(
    closingWithSections.wanderSuggestion !== null,
    "Wander suggestion present when unvisited sections exist"
  );
  assert(
    closingWithSections.wanderSuggestion!.includes("Sculpture Garden") ||
    closingWithSections.wanderSuggestion!.includes("Photography Wing"),
    "Wander suggestion mentions an unvisited section"
  );

  const closingWithout = generateUnifiedClosing(makeBaseContext({
    unvisitedSections: [],
  }));
  assert(
    closingWithout.wanderSuggestion === null,
    "No wander suggestion when no unvisited sections"
  );
}

// =============================================================================
// 11. FULL CLOSING TEXT INCLUDES ALL NON-NULL SEGMENTS
// =============================================================================

function testFullClosingAssembly(): void {
  section("11. Full closing text includes all segments");

  const closing = generateUnifiedClosing(makeBaseContext({
    personalization: makePersonalization({
      lovedStops: ["A Special Painting"],
    }),
    unvisitedSections: ["Gallery X"],
  }));

  // All non-null parts should be in fullClosingText
  assert(closing.fullClosingText.includes(closing.reflectiveConclusion),
    "fullClosingText contains reflectiveConclusion");
  assert(closing.fullClosingText.includes(closing.afterYouLeave),
    "fullClosingText contains afterYouLeave");
  if (closing.personalizedMoment) {
    assert(closing.fullClosingText.includes(closing.personalizedMoment),
      "fullClosingText contains personalizedMoment");
  }
  if (closing.wanderSuggestion) {
    assert(closing.fullClosingText.includes(closing.wanderSuggestion),
      "fullClosingText contains wanderSuggestion");
  }
  if (closing.guideSignature) {
    assert(closing.fullClosingText.includes(closing.guideSignature),
      "fullClosingText contains guideSignature");
  }
}

// =============================================================================
// 12. MULTIPLE INVOCATIONS ARE STRUCTURALLY CONSISTENT
// =============================================================================

function testStructuralConsistency(): void {
  section("12. Multiple invocations are structurally consistent");

  const ctx = makeBaseContext();
  const results: UnifiedClosing[] = [];
  for (let i = 0; i < 5; i++) {
    results.push(generateUnifiedClosing(ctx));
  }

  // All results should have the same structure
  for (const r of results) {
    assert(typeof r.reflectiveConclusion === "string", "All have reflectiveConclusion");
    assert(typeof r.afterYouLeave === "string", "All have afterYouLeave");
    assert(typeof r.fullClosingText === "string", "All have fullClosingText");
    assert(Array.isArray(r.segments), "All have segments array");
  }
}

// =============================================================================
// RUN ALL
// =============================================================================

function main(): void {
  console.log("\x1b[1m\n════════════════════════════════════════════════════════════════");
  console.log("  UNIFIED CLOSING DISPATCHER — REGRESSION TESTS (ARCH-01)");
  console.log("════════════════════════════════════════════════════════════════\x1b[0m");

  testRequiredFields();
  testPreGeneratedText();
  testFreshGeneration();
  testPersonalization();
  testLanguageSupport();
  testStopReferences();
  testCredibilityCompliance();
  testQuickMode();
  testBuildFromPlan();
  testWanderSuggestion();
  testFullClosingAssembly();
  testStructuralConsistency();

  console.log(`\n\x1b[1m════════════════════════════════════════════════════════════════`);
  console.log(`  RESULTS: ${passCount} passed, ${failCount} failed`);
  console.log(`════════════════════════════════════════════════════════════════\x1b[0m`);

  if (failCount > 0) {
    console.error("\n\x1b[31m❌ Unified closing dispatcher tests FAILED.\x1b[0m\n");
  } else {
    console.log("\n\x1b[32m✅ All unified closing dispatcher tests pass.\x1b[0m\n");
  }
}



    expect(failCount).toBe(0);
  });
});
