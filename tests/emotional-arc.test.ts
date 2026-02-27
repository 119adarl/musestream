/**
 * =============================================================================
 * EMOTIONAL ARC VALIDATION TESTS
 * =============================================================================
 *
 * Validates that tour emotional arcs:
 *   1. Rise, dip, and rise again (not flat or descending)
 *   2. Have no flat runs longer than 3 consecutive stops
 *   3. End in a way that feels earned, not abrupt
 *
 * Uses the validateEmotionalArc() function from src/types/tour.ts.
 * =============================================================================
 */

import {
  validateEmotionalArc,
  EMOTIONAL_INTENSITY,
  EMOTIONAL_INTENTS,
  type EmotionalIntent,
  type EmotionalArcResult,
} from "../src/types/tour";
import { describe, it, expect } from "vitest";

describe("Emotional Arc", () => {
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

function curveStr(result: EmotionalArcResult): string {
  return result.curve.join(" → ");
}

// =============================================================================
// TEST: Intensity map is complete
// =============================================================================

section("Intensity map completeness");

assert(
  EMOTIONAL_INTENTS.every(i => typeof EMOTIONAL_INTENSITY[i] === "number"),
  "every EmotionalIntent has a numeric intensity",
);

assert(
  new Set(Object.values(EMOTIONAL_INTENSITY)).size >= 4,
  "at least 4 distinct intensity levels exist",
);

// =============================================================================
// TEST: Well-shaped arc — rises, dips, rises to climax
// =============================================================================

section("Well-shaped arc (rise → dip → rise)");

{
  // Classic narrative arc: curiosity → tension → humor (dip) → awe (peak)
  const intents: EmotionalIntent[] = [
    "curiosity",    // 3
    "tension",      // 7
    "discomfort",   // 6
    "humor",        // 2  ← dip
    "curiosity",    // 3
    "tension",      // 7
    "awe",          // 8  ← peak in final third
    "reflection",   // 4  ← earned ending, not lowest
  ];

  const result = validateEmotionalArc(intents);
  assert(result.valid, "valid arc passes");
  assert(result.hasArcShape, "arc shape detected");
  assert(result.endingEarned, "ending feels earned");
  assert(result.flatRuns.length === 0, "no flat runs");
  assert(result.curve.length === intents.length, "curve has correct length");
}

// =============================================================================
// TEST: Flat arc — all same intensity
// =============================================================================

section("Flat arc — all same intensity");

{
  const intents: EmotionalIntent[] = [
    "curiosity", "curiosity", "curiosity", "curiosity",
    "curiosity", "curiosity", "curiosity",
  ];

  const result = validateEmotionalArc(intents);
  assert(!result.valid, "flat arc fails validation");
  assert(result.flatRuns.length > 0, "flat run detected");
  assert(
    result.flatRuns[0].length === 7,
    `flat run length is 7 (got ${result.flatRuns[0]?.length})`,
  );
  assert(
    result.errors.some(e => e.includes("Flat emotional run")),
    "error message mentions flat run",
  );
}

// =============================================================================
// TEST: Flat run of exactly 4 stops (exceeds default max of 3)
// =============================================================================

section("Flat run of exactly 4 stops");

{
  const intents: EmotionalIntent[] = [
    "curiosity",    // 3
    "tension",      // 7
    "tension",      // 7
    "tension",      // 7
    "tension",      // 7  ← 4 consecutive = flat
    "awe",          // 8
    "reflection",   // 4
  ];

  const result = validateEmotionalArc(intents);
  assert(!result.valid, "4-stop flat run fails");
  assert(result.flatRuns.length === 1, "exactly one flat run found");
  assert(
    result.flatRuns[0].startIndex === 1,
    `flat run starts at index 1 (got ${result.flatRuns[0]?.startIndex})`,
  );
  assert(
    result.flatRuns[0].length === 4,
    `flat run length is 4 (got ${result.flatRuns[0]?.length})`,
  );
}

// =============================================================================
// TEST: Flat run of exactly 3 stops (allowed, not flagged)
// =============================================================================

section("Flat run of exactly 3 stops (allowed)");

{
  const intents: EmotionalIntent[] = [
    "curiosity",    // 3
    "tension",      // 7
    "tension",      // 7
    "tension",      // 7  ← 3 consecutive = allowed
    "awe",          // 8
    "reflection",   // 4
  ];

  const result = validateEmotionalArc(intents);
  assert(result.flatRuns.length === 0, "3-stop run is not flagged");
}

// =============================================================================
// TEST: Descending arc — peak at beginning, fizzles out
// =============================================================================

section("Descending arc — peak at beginning");

{
  const intents: EmotionalIntent[] = [
    "awe",          // 8  ← peak is here, not in final third
    "tension",      // 7
    "discomfort",   // 6
    "curiosity",    // 3
    "humor",        // 2
    "humor",        // 2  ← ends at lowest
  ];

  const result = validateEmotionalArc(intents);
  assert(!result.valid, "descending arc fails");
  assert(!result.endingEarned, "ending not earned");
  assert(
    result.errors.some(e => e.includes("peak intensity") && e.includes("outside the final third")),
    "error mentions peak outside final third",
  );
}

// =============================================================================
// TEST: Ending at minimum intensity — abrupt
// =============================================================================

section("Ending at minimum intensity");

{
  const intents: EmotionalIntent[] = [
    "curiosity",    // 3
    "tension",      // 7
    "awe",          // 8
    "discomfort",   // 6
    "tension",      // 7
    "awe",          // 8  ← peak in final third ✓
    "humor",        // 2  ← but ends at minimum!
  ];

  const result = validateEmotionalArc(intents);
  assert(!result.endingEarned, "ending at minimum is not earned");
  assert(
    result.errors.some(e => e.includes("last stop intensity") && e.includes("minimum")),
    "error mentions last stop is minimum",
  );
}

// =============================================================================
// TEST: Short tours (< 3 stops) — always pass
// =============================================================================

section("Short tours (< 3 stops)");

{
  const single = validateEmotionalArc(["awe"]);
  assert(single.valid, "single-stop tour passes");

  const double = validateEmotionalArc(["curiosity", "awe"]);
  assert(double.valid, "two-stop tour passes");
}

// =============================================================================
// TEST: Multiple flat runs in one tour
// =============================================================================

section("Multiple flat runs");

{
  const intents: EmotionalIntent[] = [
    "humor",     // 2
    "humor",     // 2
    "humor",     // 2
    "humor",     // 2  ← flat run 1 (4 stops)
    "tension",   // 7
    "awe",       // 8
    "awe",       // 8
    "awe",       // 8
    "awe",       // 8  ← flat run 2 (4 stops)
  ];

  const result = validateEmotionalArc(intents);
  assert(result.flatRuns.length === 2, `found 2 flat runs (got ${result.flatRuns.length})`);
  assert(
    result.errors.filter(e => e.includes("Flat emotional run")).length === 2,
    "2 flat-run error messages",
  );
}

// =============================================================================
// TEST: Custom maxFlatRun parameter
// =============================================================================

section("Custom maxFlatRun parameter");

{
  const intents: EmotionalIntent[] = [
    "curiosity",  // 3
    "curiosity",  // 3
    "curiosity",  // 3  ← 3 consecutive
    "awe",        // 8
    "reflection", // 4
  ];

  const strict = validateEmotionalArc(intents, 2);  // max 2
  assert(strict.flatRuns.length === 1, "3-run flagged with maxFlatRun=2");

  const lenient = validateEmotionalArc(intents, 3);  // max 3 (default)
  assert(lenient.flatRuns.length === 0, "3-run allowed with maxFlatRun=3");
}

// =============================================================================
// TEST: Arc shape detection — middle dip with final rise
// =============================================================================

section("Arc shape — middle dip with final rise");

{
  const intents: EmotionalIntent[] = [
    "tension",      // 7  ← starts high
    "discomfort",   // 6
    "humor",        // 2  ← dip
    "curiosity",    // 3
    "intimacy",     // 5
    "tension",      // 7
    "awe",          // 8  ← final rise
    "reflection",   // 4
  ];

  const result = validateEmotionalArc(intents);
  assert(result.hasArcShape, "rise-dip-rise shape detected");
}

// =============================================================================
// TEST: Monotonically declining arc
// =============================================================================

section("Monotonically declining arc");

{
  const intents: EmotionalIntent[] = [
    "awe",          // 8
    "tension",      // 7
    "discomfort",   // 6
    "intimacy",     // 5
    "reflection",   // 4
    "curiosity",    // 3
    "humor",        // 2
  ];

  const result = validateEmotionalArc(intents);
  assert(!result.hasArcShape, "declining arc shape rejected");
  assert(!result.endingEarned, "declining ending not earned");
}

// =============================================================================
// TEST: Earned ending — peak in final third, last stop above minimum
// =============================================================================

section("Earned ending — peak in final third");

{
  const intents: EmotionalIntent[] = [
    "humor",        // 2
    "curiosity",    // 3
    "intimacy",     // 5
    "discomfort",   // 6
    "tension",      // 7
    "awe",          // 8  ← peak in final third
    "reflection",   // 4  ← above minimum (2)
  ];

  const result = validateEmotionalArc(intents);
  assert(result.endingEarned, "earned ending confirmed");
  assert(result.hasArcShape, "rising arc shape confirmed");
  assert(result.valid, "whole arc valid");
}

// =============================================================================
// TEST: Curve values match EMOTIONAL_INTENSITY map
// =============================================================================

section("Curve values match intensity map");

{
  const intents: EmotionalIntent[] = ["awe", "humor", "tension", "reflection"];
  const result = validateEmotionalArc(intents);

  assert(result.curve[0] === EMOTIONAL_INTENSITY["awe"], "awe intensity correct");
  assert(result.curve[1] === EMOTIONAL_INTENSITY["humor"], "humor intensity correct");
  assert(result.curve[2] === EMOTIONAL_INTENSITY["tension"], "tension intensity correct");
  assert(result.curve[3] === EMOTIONAL_INTENSITY["reflection"], "reflection intensity correct");
}

// =============================================================================
// TEST: Real-world-like 8-stop tour
// =============================================================================

section("Real-world 8-stop tour scenario");

{
  // Simulates a well-crafted museum tour arc
  const intents: EmotionalIntent[] = [
    "curiosity",    // 3  — opening: invite interest
    "humor",        // 2  — lighten mood early
    "intimacy",     // 5  — build personal connection
    "curiosity",    // 3  — re-engage with a question
    "discomfort",   // 6  — moral challenge
    "tension",      // 7  — build toward climax
    "awe",          // 8  — emotional peak
    "reflection",   // 4  — earned wind-down
  ];

  const result = validateEmotionalArc(intents);
  assert(result.valid, "real-world tour arc passes all checks");
  assert(result.hasArcShape, "arc shape present");
  assert(result.endingEarned, "ending earned");
  assert(result.flatRuns.length === 0, "no flat runs");
}

// =============================================================================
// SUMMARY
// =============================================================================

console.log(
  `\n\x1b[1m${"═".repeat(72)}\x1b[0m`,
);
console.log(
  `\x1b[1m  EMOTIONAL ARC TESTS: ${passCount} passed, ${failCount} failed\x1b[0m`,
);
console.log(
  `\x1b[1m${"═".repeat(72)}\x1b[0m\n`,
);

if (failCount > 0) {
}


    expect(failCount).toBe(0);
  });
});
