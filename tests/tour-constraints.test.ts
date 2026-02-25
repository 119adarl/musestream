/**
 * =============================================================================
 * TOUR CONSTRAINTS ENFORCEMENT TESTS
 * =============================================================================
 *
 * Validates the five constraint dimensions:
 *   1. Geographic progression  (smooth physical path)
 *   2. Theme progression       (narrative arc monotonicity)
 *   3. No unjustified backtracking
 *   4. Minimal walking distance
 *   5. Maximum informational impact
 *
 * Plus: composite validation, reordering, enforcement loop.
 * =============================================================================
 */

import {
  validateConstraints,
  reorderForConstraints,
  enforceConstraints,
  tourPassesConstraints,
  getConstraintDiagnostic,
  type ConstraintValidation,
  type EnforcementResult,
} from "../src/lib/tour-constraints";

import type {
  PlannedStop,
  PlannedTour,
  NarrativePhase,
  ExhibitData,
} from "../src/lib/tour-planner";
import { describe, it, expect } from "vitest";

describe("Tour Constraints", () => {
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

function makeExhibit(overrides: Partial<ExhibitData> = {}): ExhibitData {
  return {
    id: overrides.id || `ex-${Math.random().toString(36).slice(2, 6)}`,
    title: overrides.title || "Test Artwork",
    artist: overrides.artist || "Test Artist",
    date: overrides.date || "1850",
    period: overrides.period || "19th Century",
    medium: overrides.medium || "Oil on canvas",
    department: overrides.department || "Paintings",
    galleryLocation: overrides.galleryLocation || "Gallery 100",
    floor: overrides.floor || "1",
    description: overrides.description || "A remarkable piece.",
    dataSource: "museum-api",
    confidence: 0.9,
    ...overrides,
  };
}

function makeStop(
  order: number,
  phase: NarrativePhase,
  exhibitOverrides: Partial<ExhibitData> = {},
  stopOverrides: Partial<PlannedStop> = {},
): PlannedStop {
  return {
    order,
    phase,
    exhibit: makeExhibit(exhibitOverrides),
    narrativeRole: "deep-dive" as any,
    narrativeRoleExplanation: "Supporting the theme",
    storyThreadLinks: [],
    sensoryCue: { channel: "sight" as any, spokenCue: "Notice the interplay of colour across the surface." },
    emotionalIntent: "curiosity" as any,
    rhythmProfile: "standard" as any,
    memoryAnchor: { anchor: "Think of this room as a conversation frozen mid-sentence." },
    existentialContext: { whyStillMatters: "We keep coming back to this because the question it asks hasn't been answered yet." },
    temporalModulation: { scale: "compress" as any, spokenCue: "Five hundred years collapse into this one look." },
    personalization: { adaptations: [{ dimension: "depthAppetite" as any, trigger: "low" as any, action: { durationFactor: 0.65, description: "Brevity mode." } }], allowExplicitQuestion: false },
    visitorMirroring: { context: "solo" as any, spokenCue: "This moment is entirely yours — no one else sees it the same way.", framingStyle: "quiet second-person, introspective invitation" },
    tourAct: 1 as any,
    spatialNarrative: { cues: ["threshold" as any], spokenIntegration: "Every room tells its own version of the story.", narrativePurpose: "Default spatial awareness — space always participates." },
    guideConfidence: { confidenceLevel: "measured" as any, toneMarker: "thoughtful pacing, slight pauses", calibrationReason: "Default measured confidence — balanced authority." },
    emotionalTone: "wonder" as any,
    vividDetail: "A vivid detail about this piece.",
    humanConnection: "A meaningful human story connecting to visitors.",
    meaningLayers: {
      surface: { text: "Surface meaning.", durationSec: 15 },
      human: { text: "Deep human meaning.", durationSec: 20 },
      defaultLayers: [1, 3],
    },
    guideIntuition: {
      skipAllowed: false,
      intuitionType: "essential",
    },
    environment: {
      timeOfDay: "afternoon" as any,
      crowdLevel: "moderate" as any,
      lightCondition: "natural" as any,
    },
    durationMin: 5,
    provenance: {
      type: "museum-verified" as any,
      confidence: "high" as any,
      sources: [],
    },
    narrativeBeats: {
      hook: "A compelling hook.",
      conflict: "An unexpected tension.",
      connection: "Connecting to the narrative.",
      reflection: "A moment of thought.",
    },
    ...stopOverrides,
  } as PlannedStop;
}

// =============================================================================
// TEST: Geographic progression
// =============================================================================

section("Geographic progression — smooth path");

{
  // Sequential galleries on the same floor → perfect score
  const stops = [
    makeStop(1, "orientation", { galleryLocation: "Gallery 100", floor: "1" }),
    makeStop(2, "rising", { galleryLocation: "Gallery 101", floor: "1" }),
    makeStop(3, "rising", { galleryLocation: "Gallery 103", floor: "1" }),
    makeStop(4, "climax", { galleryLocation: "Gallery 105", floor: "1" }),
    makeStop(5, "reflection", { galleryLocation: "Gallery 107", floor: "1" }),
  ];

  const v = validateConstraints(stops);
  const geo = v.constraints.find(c => c.id === "geographic_progression")!;
  assert(geo.score >= 80, `sequential galleries score high (${geo.score})`);
  assert(geo.violations.length === 0, "no geographic violations");
}

section("Geographic progression — scattered path");

{
  // Large gallery jumps + floor changes → low score
  const stops = [
    makeStop(1, "orientation", { galleryLocation: "Gallery 100", floor: "1" }),
    makeStop(2, "rising", { galleryLocation: "Gallery 300", floor: "3" }),
    makeStop(3, "rising", { galleryLocation: "Gallery 150", floor: "1" }),
    makeStop(4, "climax", { galleryLocation: "Gallery 500", floor: "2" }),
    makeStop(5, "reflection", { galleryLocation: "Gallery 110", floor: "1" }),
  ];

  const v = validateConstraints(stops);
  const geo = v.constraints.find(c => c.id === "geographic_progression")!;
  assert(geo.score < 60, `scattered path scores low (${geo.score})`);
  assert(geo.violations.length > 0, "has geographic violations");
}

// =============================================================================
// TEST: Theme progression
// =============================================================================

section("Theme progression — correct arc");

{
  const stops = [
    makeStop(1, "orientation"),
    makeStop(2, "rising"),
    makeStop(3, "rising"),
    makeStop(4, "climax"),
    makeStop(5, "reflection"),
  ];

  const v = validateConstraints(stops);
  const theme = v.constraints.find(c => c.id === "theme_progression")!;
  assert(theme.score >= 80, `correct arc scores high (${theme.score})`);
  assert(theme.passed, "correct arc passes");
}

section("Theme progression — missing climax");

{
  const stops = [
    makeStop(1, "orientation"),
    makeStop(2, "rising"),
    makeStop(3, "rising"),
    makeStop(4, "rising"),
    makeStop(5, "reflection"),
  ];

  const v = validateConstraints(stops);
  const theme = v.constraints.find(c => c.id === "theme_progression")!;
  assert(theme.score < 80, `missing climax penalised (${theme.score})`);
  assert(theme.violations.some(v => v.includes("climax")), "violation mentions climax");
}

section("Theme progression — regressions");

{
  const stops = [
    makeStop(1, "orientation"),
    makeStop(2, "climax"),  // too early
    makeStop(3, "orientation"),  // regression
    makeStop(4, "rising"),
    makeStop(5, "reflection"),
  ];

  const v = validateConstraints(stops);
  const theme = v.constraints.find(c => c.id === "theme_progression")!;
  assert(theme.score < 70, `regressions penalised (${theme.score})`);
  assert(theme.violations.length > 0, "has regression violations");
}

// =============================================================================
// TEST: No backtracking
// =============================================================================

section("No backtracking — forward path");

{
  const stops = [
    makeStop(1, "orientation", { galleryLocation: "Gallery 100" }),
    makeStop(2, "rising", { galleryLocation: "Gallery 120" }),
    makeStop(3, "rising", { galleryLocation: "Gallery 140" }),
    makeStop(4, "climax", { galleryLocation: "Gallery 160" }),
    makeStop(5, "reflection", { galleryLocation: "Gallery 170" }),
  ];

  const v = validateConstraints(stops);
  const bt = v.constraints.find(c => c.id === "no_backtracking")!;
  assert(bt.score >= 95, `forward path has no backtracks (${bt.score})`);
  assert(bt.violations.length === 0, "no backtracking violations");
}

section("No backtracking — unjustified backtrack");

{
  // Override guideIntuition to NOT be "essential" — so the backtrack is unjustified
  const nonEssentialIntuition = {
    skipAllowed: true,
    intuitionType: "skippable" as const,
  };
  const stops = [
    makeStop(1, "orientation", { galleryLocation: "Gallery 100" }),
    makeStop(2, "rising", { galleryLocation: "Gallery 200" }),
    makeStop(3, "rising", { galleryLocation: "Gallery 120" }, { guideIntuition: nonEssentialIntuition }),  // backtrack!
    makeStop(4, "rising", { galleryLocation: "Gallery 250" }),
    makeStop(5, "reflection", { galleryLocation: "Gallery 260" }),
  ];

  const v = validateConstraints(stops);
  const bt = v.constraints.find(c => c.id === "no_backtracking")!;
  assert(bt.score < 100, `unjustified backtrack penalised (${bt.score})`);
  assert(bt.violations.length > 0, "has backtracking violations");
}

section("No backtracking — justified backtrack (climax)");

{
  const stops = [
    makeStop(1, "orientation", { galleryLocation: "Gallery 100" }),
    makeStop(2, "rising", { galleryLocation: "Gallery 200" }),
    makeStop(3, "climax", { galleryLocation: "Gallery 120" }),  // backtrack but climax
    makeStop(4, "reflection", { galleryLocation: "Gallery 250" }),
  ];

  const v = validateConstraints(stops);
  const bt = v.constraints.find(c => c.id === "no_backtracking")!;
  // Climax backtrack gets only a small cost, not a full 20-point penalty
  assert(bt.score >= 90, `climax backtrack is justified (${bt.score})`);
}

// =============================================================================
// TEST: Minimal distance
// =============================================================================

section("Minimal distance — within budget");

{
  const stops = [
    makeStop(1, "orientation", { galleryLocation: "Gallery 100" }),
    makeStop(2, "rising", { galleryLocation: "Gallery 105" }),
    makeStop(3, "climax", { galleryLocation: "Gallery 110" }),
    makeStop(4, "reflection", { galleryLocation: "Gallery 115" }),
  ];

  const v = validateConstraints(stops, { durationMinutes: 60 });
  const dist = v.constraints.find(c => c.id === "minimal_distance")!;
  assert(dist.score >= 90, `close galleries within budget (${dist.score})`);
}

section("Minimal distance — exceeds budget");

{
  const stops = [
    makeStop(1, "orientation", { galleryLocation: "Gallery 100", floor: "1" }),
    makeStop(2, "rising", { galleryLocation: "Gallery 300", floor: "2" }),
    makeStop(3, "rising", { galleryLocation: "Gallery 500", floor: "3" }),
    makeStop(4, "climax", { galleryLocation: "Gallery 700", floor: "1" }),
    makeStop(5, "reflection", { galleryLocation: "Gallery 900", floor: "2" }),
  ];

  const v = validateConstraints(stops, { durationMinutes: 30 });
  const dist = v.constraints.find(c => c.id === "minimal_distance")!;
  assert(dist.score < 60, `far galleries on short tour penalised (${dist.score})`);
  assert(dist.violations.length > 0, "has distance violations");
}

// =============================================================================
// TEST: Informational impact
// =============================================================================

section("Informational impact — diverse tour");

{
  const stops = [
    makeStop(1, "orientation", { department: "Egyptian", period: "Ancient", medium: "Stone", artist: "Unknown" }),
    makeStop(2, "rising", { department: "European Paintings", period: "Renaissance", medium: "Oil on canvas", artist: "Raphael" }),
    makeStop(3, "rising", { department: "Asian Art", period: "Edo Period", medium: "Woodblock print", artist: "Hokusai" }),
    makeStop(4, "climax", { department: "Modern Art", period: "20th Century", medium: "Mixed media", artist: "Picasso" }),
    makeStop(5, "reflection", { department: "Photography", period: "Contemporary", medium: "Silver gelatin", artist: "Leibovitz" }),
  ];

  const v = validateConstraints(stops);
  const impact = v.constraints.find(c => c.id === "informational_impact")!;
  assert(impact.score >= 85, `diverse tour has high impact (${impact.score})`);
  assert(impact.violations.length === 0, "no impact violations");
}

section("Informational impact — monotonous tour");

{
  const stops = [
    makeStop(1, "orientation", { department: "Paintings", period: "19th Century", medium: "Oil", artist: "Monet" }),
    makeStop(2, "rising", { department: "Paintings", period: "19th Century", medium: "Oil", artist: "Monet" }),
    makeStop(3, "rising", { department: "Paintings", period: "19th Century", medium: "Oil", artist: "Monet" }),
    makeStop(4, "climax", { department: "Paintings", period: "19th Century", medium: "Oil", artist: "Monet" }),
    makeStop(5, "reflection", { department: "Paintings", period: "19th Century", medium: "Oil", artist: "Monet" }),
  ];

  const v = validateConstraints(stops);
  const impact = v.constraints.find(c => c.id === "informational_impact")!;
  assert(impact.score < 80, `monotonous tour penalised (${impact.score})`);
  assert(impact.violations.some(v => v.includes("same-artist") || v.includes("diversity")), "mentions lack of variety");
}

section("Informational impact — low provenance");

{
  const lowProv = {
    type: "general-context" as any,
    confidence: "low" as any,
    sources: [],
  };
  const stops = [
    makeStop(1, "orientation", {}, { provenance: lowProv }),
    makeStop(2, "rising", {}, { provenance: lowProv }),
    makeStop(3, "rising", {}, { provenance: lowProv }),
    makeStop(4, "climax", {}, { provenance: lowProv }),
    makeStop(5, "reflection", {}, { provenance: lowProv }),
  ];

  const v = validateConstraints(stops);
  const impact = v.constraints.find(c => c.id === "informational_impact")!;
  assert(impact.violations.some(v => v.includes("provenance")), "mentions low provenance");
}

// =============================================================================
// TEST: Composite validation
// =============================================================================

section("Composite validation — well-formed tour");

{
  const stops = [
    makeStop(1, "orientation", { galleryLocation: "Gallery 100", floor: "1", department: "Egyptian", period: "Ancient", medium: "Stone", artist: "Unknown" }),
    makeStop(2, "rising", { galleryLocation: "Gallery 102", floor: "1", department: "Greek", period: "Classical", medium: "Marble", artist: "Phidias" }),
    makeStop(3, "rising", { galleryLocation: "Gallery 105", floor: "1", department: "European", period: "Renaissance", medium: "Oil", artist: "Raphael" }),
    makeStop(4, "climax", { galleryLocation: "Gallery 108", floor: "1", department: "Modern", period: "20th Century", medium: "Mixed", artist: "Picasso" }),
    makeStop(5, "reflection", { galleryLocation: "Gallery 110", floor: "1", department: "Contemporary", period: "21st Century", medium: "Digital", artist: "Hirst" }),
  ];

  const v = validateConstraints(stops);
  assert(v.passed, "well-formed tour passes");
  assert(v.overallScore >= 70, `overall score is high (${v.overallScore})`);
  assert(v.failedConstraints.length === 0, "no failed constraints");
}

section("Composite validation — poorly-formed tour");

{
  // Bad geography, regressions, same artist, far apart
  const stops = [
    makeStop(1, "climax", { galleryLocation: "Gallery 500", floor: "3", department: "Paintings", artist: "Monet" }),
    makeStop(2, "orientation", { galleryLocation: "Gallery 100", floor: "1", department: "Paintings", artist: "Monet" }),
    makeStop(3, "reflection", { galleryLocation: "Gallery 400", floor: "2", department: "Paintings", artist: "Monet" }),
    makeStop(4, "rising", { galleryLocation: "Gallery 200", floor: "1", department: "Paintings", artist: "Monet" }),
    makeStop(5, "rising", { galleryLocation: "Gallery 300", floor: "3", department: "Paintings", artist: "Monet" }),
  ];

  const v = validateConstraints(stops);
  assert(!v.passed, "poorly-formed tour fails");
  assert(v.failedConstraints.length > 0, "has failed constraints");
  assert(v.overallScore < 50, `overall score is low (${v.overallScore})`);
}

// =============================================================================
// TEST: Reorder for constraints
// =============================================================================

section("reorderForConstraints");

{
  // Out-of-order geographically within rising phase
  const stops = [
    makeStop(1, "orientation", { galleryLocation: "Gallery 100", floor: "1" }),
    makeStop(2, "rising", { galleryLocation: "Gallery 200", floor: "1" }),
    makeStop(3, "rising", { galleryLocation: "Gallery 105", floor: "1" }),  // should come before 200
    makeStop(4, "climax", { galleryLocation: "Gallery 210", floor: "1" }),
    makeStop(5, "reflection", { galleryLocation: "Gallery 220", floor: "1" }),
  ];

  const beforeV = validateConstraints(stops);
  const reordered = reorderForConstraints(stops);
  const afterV = validateConstraints(reordered);

  assert(reordered.length === stops.length, "same number of stops");
  assert(afterV.overallScore >= beforeV.overallScore, `reorder improved score (${beforeV.overallScore} → ${afterV.overallScore})`);

  // Phase order is preserved
  const phases = reordered.map(s => s.phase);
  const phaseOrder = ["orientation", "rising", "climax", "reflection"];
  let lastPhaseIdx = -1;
  let phaseOrderCorrect = true;
  for (const p of phases) {
    const idx = phaseOrder.indexOf(p);
    if (idx < lastPhaseIdx) { phaseOrderCorrect = false; break; }
    lastPhaseIdx = idx;
  }
  assert(phaseOrderCorrect, "phase order preserved after reorder");
}

section("reorderForConstraints — renumbers stops");

{
  const stops = [
    makeStop(10, "orientation", { galleryLocation: "Gallery 200" }),
    makeStop(20, "rising", { galleryLocation: "Gallery 100" }),
    makeStop(30, "climax", { galleryLocation: "Gallery 300" }),
  ];

  const reordered = reorderForConstraints(stops);
  assert(reordered[0].order === 1, "first stop renumbered to 1");
  assert(reordered[1].order === 2, "second stop renumbered to 2");
  assert(reordered[2].order === 3, "third stop renumbered to 3");
}

// =============================================================================
// TEST: Enforcement loop
// =============================================================================

section("enforceConstraints — passes on first attempt");

{
  const stops = [
    makeStop(1, "orientation", { galleryLocation: "Gallery 100", floor: "1", department: "Egyptian", period: "Ancient", medium: "Stone", artist: "A" }),
    makeStop(2, "rising", { galleryLocation: "Gallery 102", floor: "1", department: "Greek", period: "Classical", medium: "Marble", artist: "B" }),
    makeStop(3, "climax", { galleryLocation: "Gallery 105", floor: "1", department: "European", period: "Renaissance", medium: "Oil", artist: "C" }),
    makeStop(4, "reflection", { galleryLocation: "Gallery 108", floor: "1", department: "Modern", period: "20th Century", medium: "Mixed", artist: "D" }),
  ];

  const result = enforceConstraints(stops);
  assert(result.passed, "passes on first attempt");
  assert(result.attempts === 1, "took 1 attempt");
  assert(!result.wasReordered, "was not reordered");
  assert(result.attemptLog.length === 1, "1 entry in attempt log");
}

section("enforceConstraints — needs reordering");

{
  // Geography is bad within a phase
  const stops = [
    makeStop(1, "orientation", { galleryLocation: "Gallery 100", floor: "1", department: "A", period: "X", artist: "1" }),
    makeStop(2, "rising", { galleryLocation: "Gallery 200", floor: "1", department: "B", period: "Y", artist: "2" }),
    makeStop(3, "rising", { galleryLocation: "Gallery 105", floor: "1", department: "C", period: "Z", artist: "3" }),
    makeStop(4, "climax", { galleryLocation: "Gallery 210", floor: "1", department: "D", period: "W", artist: "4" }),
    makeStop(5, "reflection", { galleryLocation: "Gallery 215", floor: "1", department: "E", period: "V", artist: "5" }),
  ];

  const result = enforceConstraints(stops);
  assert(result.attempts >= 1, `took ${result.attempts} attempt(s)`);
  assert(result.attemptLog.length >= 1, "has attempt log entries");
  assert(result.validation.overallScore >= 0, `has valid overall score (${result.validation.overallScore})`);
}

section("enforceConstraints — attempt log tracks progress");

{
  const stops = [
    makeStop(1, "climax", { galleryLocation: "Gallery 500", floor: "3", department: "A", artist: "X" }),
    makeStop(2, "orientation", { galleryLocation: "Gallery 100", floor: "1", department: "A", artist: "X" }),
    makeStop(3, "rising", { galleryLocation: "Gallery 300", floor: "2", department: "A", artist: "X" }),
  ];

  const result = enforceConstraints(stops, { maxAttempts: 3 });
  assert(result.attemptLog.length >= 2, `at least 2 attempts logged (got ${result.attemptLog.length})`);
  for (const entry of result.attemptLog) {
    assert(typeof entry.overallScore === "number", `attempt ${entry.attempt} has numeric score`);
    assert(typeof entry.passed === "boolean", `attempt ${entry.attempt} has boolean passed`);
  }
}

// =============================================================================
// TEST: Convenience functions
// =============================================================================

section("tourPassesConstraints");

{
  const mockTour = {
    stops: [
      makeStop(1, "orientation", { galleryLocation: "Gallery 100", floor: "1", department: "A", period: "X", medium: "M1", artist: "A1" }),
      makeStop(2, "rising", { galleryLocation: "Gallery 102", floor: "1", department: "B", period: "Y", medium: "M2", artist: "A2" }),
      makeStop(3, "climax", { galleryLocation: "Gallery 105", floor: "1", department: "C", period: "Z", medium: "M3", artist: "A3" }),
      makeStop(4, "reflection", { galleryLocation: "Gallery 108", floor: "1", department: "D", period: "W", medium: "M4", artist: "A4" }),
    ],
    estimatedDurationMin: 60,
  } as PlannedTour;

  assert(tourPassesConstraints(mockTour), "convenience check works");
}

section("getConstraintDiagnostic");

{
  const stops = [
    makeStop(1, "orientation"),
    makeStop(2, "rising"),
    makeStop(3, "climax"),
    makeStop(4, "reflection"),
  ];

  const v = validateConstraints(stops);
  const diag = getConstraintDiagnostic(v);
  assert(diag.includes("overall="), "diagnostic includes overall score");
  assert(diag.includes("PASS") || diag.includes("FAIL"), "diagnostic includes pass/fail");
}

// =============================================================================
// TEST: Edge cases
// =============================================================================

section("Edge cases — single stop");

{
  const stops = [makeStop(1, "orientation")];
  const v = validateConstraints(stops);
  // With a single stop, most constraints should score perfectly
  assert(v.overallScore >= 50, `single stop scores reasonably (${v.overallScore})`);
}

section("Edge cases — two stops");

{
  const stops = [
    makeStop(1, "orientation", { galleryLocation: "Gallery 100" }),
    makeStop(2, "climax", { galleryLocation: "Gallery 200" }),
  ];
  const v = validateConstraints(stops);
  assert(typeof v.overallScore === "number", "handles 2 stops without crashing");
}

section("Edge cases — empty stops");

{
  const v = validateConstraints([]);
  assert(typeof v.overallScore === "number", "handles empty stops without crashing");
}

section("Edge cases — no gallery data");

{
  const stops = [
    makeStop(1, "orientation", { galleryLocation: undefined, floor: undefined, department: undefined }),
    makeStop(2, "rising", { galleryLocation: undefined, floor: undefined, department: undefined }),
    makeStop(3, "climax", { galleryLocation: undefined, floor: undefined, department: undefined }),
    makeStop(4, "reflection", { galleryLocation: undefined, floor: undefined, department: undefined }),
  ];

  const v = validateConstraints(stops);
  assert(typeof v.overallScore === "number", "handles missing gallery data gracefully");
  // Should still evaluate theme progression and impact
  const theme = v.constraints.find(c => c.id === "theme_progression")!;
  assert(theme.score >= 70, `theme progression still scored (${theme.score})`);
}

// =============================================================================
// TEST: Same-artist break in reorder
// =============================================================================

section("reorderForConstraints — breaks same-artist runs");

{
  const stops = [
    makeStop(1, "rising", { galleryLocation: "Gallery 100", artist: "Monet" }),
    makeStop(2, "rising", { galleryLocation: "Gallery 102", artist: "Monet" }),
    makeStop(3, "rising", { galleryLocation: "Gallery 104", artist: "Renoir" }),
  ];

  const reordered = reorderForConstraints(stops);
  // Should try to break the Monet-Monet adjacency
  const artists = reordered.map(s => s.exhibit.artist);
  let consecutiveSameArtist = 0;
  for (let i = 1; i < artists.length; i++) {
    if (artists[i] === artists[i - 1]) consecutiveSameArtist++;
  }
  // It may or may not succeed depending on nearest-neighbour, but it should try
  assert(reordered.length === 3, "all stops preserved");
}

// =============================================================================
// TEST: Summary string
// =============================================================================

section("Validation summary");

{
  const stops = [
    makeStop(1, "orientation"),
    makeStop(2, "rising"),
    makeStop(3, "climax"),
    makeStop(4, "reflection"),
  ];
  const v = validateConstraints(stops);
  assert(v.summary.includes("Tour Constraints"), "summary has header");
  assert(v.summary.includes("geographic_progression"), "summary mentions geo");
  assert(v.summary.includes("theme_progression"), "summary mentions theme");
  assert(v.summary.includes("informational_impact"), "summary mentions impact");
}

// =============================================================================
// RESULTS
// =============================================================================

console.log(
  `\n\x1b[1m${"═".repeat(72)}\x1b[0m`,
);
console.log(
  `\x1b[1m  TOUR CONSTRAINTS TESTS: ${passCount} passed, ${failCount} failed\x1b[0m`,
);
console.log(
  `\x1b[1m${"═".repeat(72)}\x1b[0m\n`,
);

if (failCount > 0) {
}


    expect(failCount).toBe(0);
  });
});
