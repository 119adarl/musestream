/**
 * =============================================================================
 * AGENT D30: WHOLE-TOUR PACING & WELLNESS ENGINE — 30-CYCLE TEST SUITE
 * =============================================================================
 *
 * Cycle  1-6:  Energy Curve Modeler
 * Cycle  7-12: Break Intelligence
 * Cycle 13-18: Tour Length Adaptation
 * Cycle 19-24: Group Pacing Synchronization
 * Cycle 25-30: Hard-Fail Validators + End-to-End
 *
 * =============================================================================
 */

import {
  type TourStop,
  type BreakSuggestion,
  type GroupMember,
  type EngagementSignal,
  type PlannedStop,

  calculateStopEnergyDrain,
  modelEnergyCurve,
  findPeakEnergyWindow,
  detectEnergyValleys,
  generateBreakSuggestions,
  generateExitPoints,
  detectEngagementDecline,
  compressRemainingTour,
  buildGroupProfile,
  createGroupMember,
  adjustForGroup,
  generateSplitPoints,
  generatePacingPlan,
  validatePacingPlan,
} from "../src/lib/planner/whole-tour-pacing-wellness";
import { describe, it, expect } from "vitest";

describe("Whole Tour Pacing Wellness", () => {
  it("passes all assertions", () => {

// =============================================================================
// HELPERS
// =============================================================================

let passed = 0;
let failed = 0;

function assert(condition: boolean, msg: string) {
  if (condition) {
    passed++;
  } else {
    failed++;
    console.error(`  ✗ FAIL: ${msg}`);
  }
}

/** Create a standard test tour stop */
function makeStop(
  id: string, title: string, duration: number, walkMin: number, walkDist: number,
  demand: "light" | "moderate" | "heavy" | "peak",
  opts: Partial<TourStop> = {},
): TourStop {
  return {
    id, title, durationMinutes: duration, walkingMinutes: walkMin,
    walkingDistanceMeters: walkDist, cognitiveDemand: demand,
    isHighlight: false, hasNearbySeating: false, hasNearbyAmenities: false,
    isSkippable: false, ...opts,
  };
}

// ── Test Tours ──

/** Standard 10-stop, ~90-minute tour */
function makeStandardTour(): TourStop[] {
  return [
    makeStop("s1", "Welcome Hall", 5, 2, 100, "light", { zone: "A", hasNearbySeating: true }),
    makeStop("s2", "Impressionist Gallery I", 8, 3, 200, "moderate", { zone: "A", isHighlight: true }),
    makeStop("s3", "Monet's Water Lilies", 10, 2, 150, "peak", { zone: "A", isHighlight: true }),
    makeStop("s4", "Sculpture Court", 7, 4, 300, "moderate", { zone: "B", hasNearbySeating: true, hasNearbyAmenities: true }),
    makeStop("s5", "Modern Wing Entrance", 6, 5, 400, "light", { zone: "B", isSkippable: true, compressedDurationMinutes: 3 }),
    makeStop("s6", "Abstract Expressionism", 9, 3, 200, "heavy", { zone: "B", isHighlight: true }),
    makeStop("s7", "Pop Art Gallery", 7, 2, 150, "moderate", { zone: "C", hasNearbySeating: true }),
    makeStop("s8", "Contemporary Installations", 8, 4, 350, "heavy", { zone: "C", hasNearbyAmenities: true }),
    makeStop("s9", "Photography Wing", 6, 3, 250, "light", { zone: "D", isSkippable: true, compressedDurationMinutes: 3 }),
    makeStop("s10", "Grand Reflection Room", 8, 2, 100, "moderate", { zone: "D", hasNearbySeating: true }),
  ];
}

/** Long 14-stop, ~130+ minute tour (tests >120 min exit requirement) */
function makeLongTour(): TourStop[] {
  const base = makeStandardTour();
  return [
    ...base,
    makeStop("s11", "Asian Art Wing", 8, 5, 400, "moderate", { zone: "E" }),
    makeStop("s12", "Ancient Egypt", 10, 4, 300, "heavy", { zone: "E", isHighlight: true }),
    makeStop("s13", "Medieval Hall", 7, 3, 250, "moderate", { zone: "F", hasNearbySeating: true }),
    makeStop("s14", "Gift Shop Approach", 5, 2, 100, "light", { zone: "F", isSkippable: true }),
  ];
}

/** Short 5-stop, ~40 minute tour */
function makeShortTour(): TourStop[] {
  return [
    makeStop("sh1", "Lobby", 4, 1, 50, "light", { zone: "A" }),
    makeStop("sh2", "Highlight Painting", 8, 3, 200, "peak", { zone: "A", isHighlight: true }),
    makeStop("sh3", "Sculpture", 6, 2, 150, "moderate", { zone: "A" }),
    makeStop("sh4", "Modern Art", 7, 3, 200, "moderate", { zone: "B" }),
    makeStop("sh5", "Exit Gallery", 5, 2, 100, "light", { zone: "B" }),
  ];
}

// =============================================================================
// CYCLE 1: ENERGY DRAIN CALCULATION
// =============================================================================
console.log("\n═══ CYCLE 1: Energy Drain Calculation ═══");

(() => {
  const lightStop = makeStop("t1", "Light stop", 5, 2, 100, "light");
  const heavyStop = makeStop("t2", "Heavy stop", 8, 3, 200, "heavy");
  const peakStop = makeStop("t3", "Peak stop", 10, 4, 300, "peak");

  const lightDrain = calculateStopEnergyDrain(lightStop, lightStop.walkingMinutes, "moderate");
  const heavyDrain = calculateStopEnergyDrain(heavyStop, heavyStop.walkingMinutes, "moderate");
  const peakDrain = calculateStopEnergyDrain(peakStop, peakStop.walkingMinutes, "moderate");

  assert(lightDrain > 0, "C1: Light stop has positive energy drain");
  assert(heavyDrain > lightDrain, "C1: Heavy stop drains more than light");
  assert(peakDrain > heavyDrain, "C1: Peak stop drains more than heavy");
  assert(lightDrain < 0.5, "C1: Light stop drain is reasonable (<0.5)");
  assert(peakDrain < 1.0, "C1: Peak stop drain is <1.0 for a single stop");
})();

// =============================================================================
// CYCLE 2: FITNESS LEVEL IMPACT
// =============================================================================
console.log("\n═══ CYCLE 2: Fitness Level Impact ═══");

(() => {
  const stop = makeStop("t1", "Test", 8, 4, 300, "moderate");

  const lowDrain = calculateStopEnergyDrain(stop, stop.walkingMinutes, "low");
  const modDrain = calculateStopEnergyDrain(stop, stop.walkingMinutes, "moderate");
  const highDrain = calculateStopEnergyDrain(stop, stop.walkingMinutes, "high");

  assert(lowDrain > modDrain, "C2: Low fitness drains faster than moderate");
  assert(modDrain > highDrain, "C2: Moderate fitness drains faster than high");
  assert(lowDrain / highDrain >= 1.5, "C2: Low/high drain ratio ≥ 1.5");
})();

// =============================================================================
// CYCLE 3: ENERGY CURVE ACROSS TOUR
// =============================================================================
console.log("\n═══ CYCLE 3: Energy Curve Across Tour ═══");

(() => {
  const stops = makeStandardTour();
  const { stopEnergies, lowestEnergy, lowestEnergyStopId } = modelEnergyCurve(stops, [], "moderate");

  assert(stopEnergies.size === stops.length, `C3: Energy modeled for all ${stops.length} stops`);

  // Energy should generally decline over the tour
  const firstEnergy = stopEnergies.get("s1")!;
  const lastEnergy = stopEnergies.get("s10")!;
  assert(firstEnergy > lastEnergy, "C3: Energy declines over the tour");
  assert(lowestEnergy >= 0, "C3: Lowest energy is non-negative");
  assert(lowestEnergyStopId.length > 0, "C3: Lowest energy stop is identified");
})();

// =============================================================================
// CYCLE 4: ENERGY RECOVERY FROM BREAKS
// =============================================================================
console.log("\n═══ CYCLE 4: Energy Recovery from Breaks ═══");

(() => {
  const stops = makeStandardTour();

  // Tour without breaks
  const { lowestEnergy: noBreakLow } = modelEnergyCurve(stops, [], "moderate");

  // Tour with a rest break midway
  const restBreak: BreakSuggestion = {
    type: "rest", afterStopId: "s5", durationMinutes: 5,
    message: "Take a rest.", priority: "recommended", energyRecovery: 0.15,
  };
  const { lowestEnergy: withBreakLow } = modelEnergyCurve(stops, [restBreak], "moderate");

  assert(withBreakLow > noBreakLow, "C4: Break improves lowest energy level");
})();

// =============================================================================
// CYCLE 5: PEAK ENERGY WINDOW
// =============================================================================
console.log("\n═══ CYCLE 5: Peak Energy Window ═══");

(() => {
  const stops = makeStandardTour();
  const { peakStopId, peakEnergy } = findPeakEnergyWindow(stops, [], "moderate");

  assert(peakStopId.length > 0, "C5: Peak energy stop identified");
  assert(peakEnergy > 0.5, "C5: Peak energy is above 0.5");

  // Peak should be early in the tour (first few stops)
  const stopIndex = stops.findIndex(s => s.id === peakStopId);
  assert(stopIndex >= 0, "C5: Peak stop exists in tour");
  assert(stopIndex <= 3, `C5: Peak energy is in first 4 stops (actual index: ${stopIndex})`);
})();

// =============================================================================
// CYCLE 6: ENERGY VALLEY DETECTION
// =============================================================================
console.log("\n═══ CYCLE 6: Energy Valley Detection ═══");

(() => {
  // Create a long, demanding tour that should have valleys
  const stops = makeLongTour();
  const valleys = detectEnergyValleys(stops, [], "low", 0.30);

  // With low fitness and no breaks, a 14-stop tour should have valleys
  assert(valleys.length >= 1, `C6: At least 1 energy valley detected (actual: ${valleys.length})`);
  for (const v of valleys) {
    assert(v.energy <= 0.30, `C6: Valley energy ≤ 0.30 (actual: ${v.energy.toFixed(2)})`);
  }
})();

// =============================================================================
// CYCLE 7: BREAK SUGGESTIONS — REST
// =============================================================================
console.log("\n═══ CYCLE 7: Break Suggestions — Rest ═══");

(() => {
  const stops = makeStandardTour();
  const breaks = generateBreakSuggestions(stops, "moderate");

  assert(breaks.length >= 1, `C7: At least 1 break suggested (actual: ${breaks.length})`);

  const restBreaks = breaks.filter(b => b.type === "rest");
  // After ~30 min, a rest should be suggested
  if (restBreaks.length > 0) {
    assert(restBreaks[0].message.length > 10, "C7: Rest break has a human-like message");
    assert(restBreaks[0].energyRecovery > 0, "C7: Rest break has positive energy recovery");
    assert(restBreaks[0].durationMinutes > 0, "C7: Rest break has positive duration");
  }
  assert(restBreaks.length >= 1, "C7: At least one rest break suggested");
})();

// =============================================================================
// CYCLE 8: BREAK SUGGESTIONS — HYDRATION
// =============================================================================
console.log("\n═══ CYCLE 8: Break Suggestions — Hydration ═══");

(() => {
  const stops = makeLongTour();
  const breaks = generateBreakSuggestions(stops, "moderate");

  const hydrationBreaks = breaks.filter(b => b.type === "hydration");
  assert(hydrationBreaks.length >= 1, `C8: At least 1 hydration break (actual: ${hydrationBreaks.length})`);
  if (hydrationBreaks.length > 0) {
    assert(hydrationBreaks[0].message.toLowerCase().includes("water") || hydrationBreaks[0].message.toLowerCase().includes("hydrat"),
      "C8: Hydration message mentions water/hydration");
  }
})();

// =============================================================================
// CYCLE 9: BREAK SUGGESTIONS — MESSAGES ARE HUMAN
// =============================================================================
console.log("\n═══ CYCLE 9: Break Messages ═══");

(() => {
  const stops = makeStandardTour();
  const breaks = generateBreakSuggestions(stops, "low");

  for (const b of breaks) {
    assert(b.message.length >= 20, `C9: Break message is substantial (${b.type})`);
    // Messages should NOT be robotic
    assert(!b.message.includes("BREAK_TYPE"), "C9: No template placeholders in message");
    assert(!b.message.includes("undefined"), "C9: No 'undefined' in message");
  }
})();

// =============================================================================
// CYCLE 10: BREAK PLACEMENT — NATURAL PAUSE POINTS
// =============================================================================
console.log("\n═══ CYCLE 10: Break Placement ═══");

(() => {
  const stops = makeStandardTour();
  const breaks = generateBreakSuggestions(stops, "moderate");

  // Breaks should be placed at stops with seating or amenities or zone transitions
  for (const b of breaks) {
    const stop = stops.find(s => s.id === b.afterStopId);
    assert(stop !== undefined, `C10: Break references a valid stop`);
  }
})();

// =============================================================================
// CYCLE 11: BREAK FREQUENCY — GROUP WITH CHILDREN
// =============================================================================
console.log("\n═══ CYCLE 11: Group Breaks — Children ═══");

(() => {
  const stops = makeStandardTour();
  const group = buildGroupProfile([
    createGroupMember("adult1", "adult"),
    createGroupMember("child1", "child"),
  ]);

  const groupBreaks = generateBreakSuggestions(stops, "moderate", group);
  const noGroupBreaks = generateBreakSuggestions(stops, "moderate");

  // Groups with children should get more frequent breaks
  assert(groupBreaks.length >= noGroupBreaks.length,
    `C11: Group with children gets ≥ as many breaks (group: ${groupBreaks.length}, solo: ${noGroupBreaks.length})`);
})();

// =============================================================================
// CYCLE 12: BREAK FREQUENCY — MOBILITY CONSTRAINTS
// =============================================================================
console.log("\n═══ CYCLE 12: Group Breaks — Mobility ═══");

(() => {
  const stops = makeStandardTour();
  const group = buildGroupProfile([
    createGroupMember("adult1", "adult"),
    createGroupMember("elder1", "elderly"),
  ]);

  const groupBreaks = generateBreakSuggestions(stops, "moderate", group);
  const noGroupBreaks = generateBreakSuggestions(stops, "moderate");

  assert(groupBreaks.length >= noGroupBreaks.length,
    `C12: Mobility-constrained group gets ≥ as many breaks (group: ${groupBreaks.length}, solo: ${noGroupBreaks.length})`);
})();

// =============================================================================
// CYCLE 13: EXIT POINTS — STANDARD TOUR
// =============================================================================
console.log("\n═══ CYCLE 13: Exit Points — Standard ═══");

(() => {
  const stops = makeStandardTour();
  const exits = generateExitPoints(stops, "standard");

  assert(exits.length >= 1, `C13: At least 1 exit point (actual: ${exits.length})`);
  for (const ep of exits) {
    assert(ep.message.length > 20, "C13: Exit message is substantial");
    assert(ep.summaryAvailable === true, "C13: Summary available at exit");
    assert(ep.stopsCompleted > 0, "C13: Exit has stops completed count");
    assert(ep.totalStops === stops.length, "C13: Exit has correct total stops");
  }
})();

// =============================================================================
// CYCLE 14: EXIT POINTS — LONG TOUR (>120 min)
// =============================================================================
console.log("\n═══ CYCLE 14: Exit Points — Long Tour ═══");

(() => {
  const stops = makeLongTour();
  const exits = generateExitPoints(stops, "standard");

  // Long tour MUST have exits
  assert(exits.length >= 2, `C14: Long tour has ≥2 exit points (actual: ${exits.length})`);

  // At least one exit before 120 minutes
  const before120 = exits.filter(ep => ep.elapsedMinutes <= 120);
  assert(before120.length >= 1, `C14: At least 1 exit before 120 min (actual: ${before120.length})`);
})();

// =============================================================================
// CYCLE 15: ENGAGEMENT DECLINE DETECTION
// =============================================================================
console.log("\n═══ CYCLE 15: Engagement Decline ═══");

(() => {
  // No decline
  const steady: EngagementSignal[] = ["steady", "steady", "high_engagement", "steady"];
  const result1 = detectEngagementDecline(steady);
  assert(!result1.shouldOfferExit, "C15: Steady engagement → no exit");
  assert(!result1.shouldCompress, "C15: Steady engagement → no compress");

  // Declining
  const declining: EngagementSignal[] = ["steady", "declining", "declining", "declining", "low"];
  const result2 = detectEngagementDecline(declining);
  assert(result2.shouldOfferExit, "C15: 3+ declining signals → offer exit");
  assert(result2.consecutiveDecline >= 3, "C15: Consecutive decline ≥ 3");

  // Fatigued
  const fatigued: EngagementSignal[] = ["steady", "declining", "fatigued"];
  const result3 = detectEngagementDecline(fatigued);
  assert(result3.shouldCompress, "C15: Fatigue → should compress");
})();

// =============================================================================
// CYCLE 16: TOUR COMPRESSION
// =============================================================================
console.log("\n═══ CYCLE 16: Tour Compression ═══");

(() => {
  const stops = makeStandardTour();
  const originalTotal = stops.reduce((sum, s) => sum + s.durationMinutes + s.walkingMinutes, 0);

  const { adjustedStops, minutesSaved } = compressRemainingTour(stops, 5, 20);

  assert(minutesSaved > 0, `C16: Compression saved time (${minutesSaved} min)`);
  const adjustedTotal = adjustedStops.reduce((sum, s) => sum + s.durationMinutes + s.walkingMinutes, 0);
  assert(adjustedTotal < originalTotal, "C16: Adjusted total is shorter than original");

  // Highlights should NOT be skipped
  const skippedHighlights = adjustedStops.filter(s => s.isHighlight && s.durationMinutes === 0);
  assert(skippedHighlights.length === 0, "C16: Highlights are never skipped");
})();

// =============================================================================
// CYCLE 17: GRACEFUL EXIT MESSAGING
// =============================================================================
console.log("\n═══ CYCLE 17: Exit Messages ═══");

(() => {
  const stops = makeStandardTour();
  const exits = generateExitPoints(stops, "standard");

  for (const ep of exits) {
    // Messages should be warm and human
    assert(!ep.message.includes("ERROR"), "C17: No error text in exit message");
    assert(!ep.message.includes("undefined"), "C17: No undefined in exit message");
    assert(ep.message.includes("?") || ep.message.includes("—"),
      "C17: Exit message offers a choice (question mark or dash)");
  }
})();

// =============================================================================
// CYCLE 18: COMPRESSION PRESERVES HIGHLIGHTS
// =============================================================================
console.log("\n═══ CYCLE 18: Compression Preserves Highlights ═══");

(() => {
  const stops = makeStandardTour();
  // Try to save a LOT of time
  const { adjustedStops } = compressRemainingTour(stops, 0, 100);

  // All highlight stops should still have duration > 0
  const highlights = adjustedStops.filter(s => s.isHighlight);
  for (const h of highlights) {
    assert(h.durationMinutes > 0, `C18: Highlight "${h.title}" is not skipped`);
  }
})();

// =============================================================================
// CYCLE 19: GROUP PROFILE BUILDING
// =============================================================================
console.log("\n═══ CYCLE 19: Group Profile ═══");

(() => {
  const members: GroupMember[] = [
    createGroupMember("a1", "adult"),
    createGroupMember("c1", "child"),
    createGroupMember("e1", "elderly"),
  ];
  const profile = buildGroupProfile(members);

  assert(profile.members.length === 3, "C19: Profile has 3 members");
  assert(profile.hasChildren === true, "C19: Profile detects children");
  assert(profile.hasMobilityConstraints === true, "C19: Profile detects mobility constraints");
  assert(profile.slowestWalkerSpeed <= 0.65, `C19: Slowest walker ≤ 0.65 (actual: ${profile.slowestWalkerSpeed})`);
  assert(profile.lowestStamina <= 0.60, `C19: Lowest stamina ≤ 0.60 (actual: ${profile.lowestStamina})`);
})();

// =============================================================================
// CYCLE 20: GROUP WALKING TIME ADJUSTMENT
// =============================================================================
console.log("\n═══ CYCLE 20: Group Walking Adjustment ═══");

(() => {
  const stops = makeStandardTour();
  const group = buildGroupProfile([
    createGroupMember("a1", "adult"),
    createGroupMember("e1", "elderly"),
  ]);

  const adjusted = adjustForGroup(stops, group);

  // Walking times should be longer (slower walkers)
  for (let i = 0; i < stops.length; i++) {
    assert(adjusted[i].walkingMinutes >= stops[i].walkingMinutes,
      `C20: Walking time for "${stops[i].title}" increased or same`);
  }
})();

// =============================================================================
// CYCLE 21: GROUP COGNITIVE STAMINA ADJUSTMENT
// =============================================================================
console.log("\n═══ CYCLE 21: Group Stamina Adjustment ═══");

(() => {
  const stops = makeStandardTour();
  const group = buildGroupProfile([
    createGroupMember("a1", "adult"),
    createGroupMember("c1", "child"),
  ]);

  const adjusted = adjustForGroup(stops, group);

  // Heavy/peak stops should be shorter for groups with low stamina
  const heavyOriginal = stops.find(s => s.cognitiveDemand === "heavy")!;
  const heavyAdjusted = adjusted.find(s => s.id === heavyOriginal.id)!;
  assert(heavyAdjusted.durationMinutes <= heavyOriginal.durationMinutes,
    "C21: Heavy stop shortened for low-stamina group");
})();

// =============================================================================
// CYCLE 22: SPLIT-AND-RECONVENE POINTS
// =============================================================================
console.log("\n═══ CYCLE 22: Split Points ═══");

(() => {
  const stops = makeStandardTour();
  const group = buildGroupProfile([
    createGroupMember("a1", "adult"),
    createGroupMember("c1", "child"),
    createGroupMember("ml1", "mobility_limited"),
  ]);

  const splits = generateSplitPoints(stops, group);

  assert(splits.length >= 1, `C22: At least 1 split point (actual: ${splits.length})`);
  for (const sp of splits) {
    assert(sp.message.length > 20, "C22: Split message is substantial");
    assert(sp.reason.length > 10, "C22: Split has a reason");
    assert(sp.afterStopId.length > 0, "C22: Split has afterStopId");
    assert(sp.reconveneAtStopId.length > 0, "C22: Split has reconveneAtStopId");
  }
})();

// =============================================================================
// CYCLE 23: NO SPLITS FOR UNIFORM GROUPS
// =============================================================================
console.log("\n═══ CYCLE 23: No Splits — Uniform Group ═══");

(() => {
  const stops = makeStandardTour();
  const group = buildGroupProfile([
    createGroupMember("a1", "adult"),
    createGroupMember("a2", "adult"),
    createGroupMember("t1", "teen"),
  ]);

  const splits = generateSplitPoints(stops, group);
  // Adult + teen group has small speed range, should have few or no splits
  assert(splits.length <= 1, `C23: Uniform group has ≤1 split point (actual: ${splits.length})`);
})();

// =============================================================================
// CYCLE 24: AUDIO TIMING — SLOWEST WALKER
// =============================================================================
console.log("\n═══ CYCLE 24: Audio Timing — Slowest Walker ═══");

(() => {
  const stops = makeStandardTour();
  const group = buildGroupProfile([
    createGroupMember("a1", "adult"),
    createGroupMember("ml1", "mobility_limited"),
  ]);

  const adjusted = adjustForGroup(stops, group);

  // Total tour time should increase with slow walkers
  const originalTotal = stops.reduce((sum, s) => sum + s.walkingMinutes + s.durationMinutes, 0);
  const adjustedTotal = adjusted.reduce((sum, s) => sum + s.walkingMinutes + s.durationMinutes, 0);

  assert(adjustedTotal > originalTotal,
    `C24: Group tour is longer (orig: ${originalTotal}, adj: ${adjustedTotal.toFixed(1)})`);
})();

// =============================================================================
// CYCLE 25: FULL PACING PLAN — STANDARD
// =============================================================================
console.log("\n═══ CYCLE 25: Full Pacing Plan — Standard ═══");

(() => {
  const stops = makeStandardTour();
  const plan = generatePacingPlan(stops, "moderate", "standard");

  assert(plan.stops.length === stops.length, "C25: Plan has all stops");
  assert(plan.breaks.length >= 1, "C25: Plan has breaks");
  assert(plan.exitPoints.length >= 1, "C25: Plan has exit points");
  assert(plan.totalEstimatedMinutes > 0, "C25: Total time > 0");
  assert(plan.peakEnergyStopId.length > 0, "C25: Peak energy stop identified");
  assert(plan.pacingMode === "standard", "C25: Pacing mode is standard");
})();

// =============================================================================
// CYCLE 26: PACING PLAN — WITH GROUP
// =============================================================================
console.log("\n═══ CYCLE 26: Pacing Plan — Group ═══");

(() => {
  const stops = makeStandardTour();
  const members = [
    createGroupMember("a1", "adult"),
    createGroupMember("c1", "child"),
    createGroupMember("e1", "elderly"),
  ];
  const plan = generatePacingPlan(stops, "moderate", "standard", members);

  assert(plan.groupProfile !== undefined, "C26: Group profile attached to plan");
  assert(plan.groupProfile!.hasChildren, "C26: Group has children flag");
  assert(plan.groupProfile!.hasMobilityConstraints, "C26: Group has mobility flag");
  assert(plan.splitPoints.length >= 1, "C26: Split points generated for diverse group");
})();

// =============================================================================
// CYCLE 27: HARD FAIL — TOUR >120min WITHOUT EXIT
// =============================================================================
console.log("\n═══ CYCLE 27: Hard Fail — No Exit Over 120min ═══");

(() => {
  // Create a plan manually with >120 min but NO exit points
  const stops = makeLongTour();
  const plan = generatePacingPlan(stops, "moderate", "standard");

  // The plan generator SHOULD provide exit points. Let's check.
  const validation = validatePacingPlan(plan);

  // If total > 120 and exits exist before 120, it should pass
  if (plan.totalEstimatedMinutes > 120) {
    const exitBefore120 = plan.exitPoints.filter(ep => ep.elapsedMinutes <= 120);
    assert(exitBefore120.length >= 1, "C27: Long tour has exit before 120 min mark");
  }

  // Now simulate a BAD plan with NO exits
  const badPlan = { ...plan, exitPoints: [], totalEstimatedMinutes: 130 };
  const badValidation = validatePacingPlan(badPlan);
  assert(!badValidation.valid, "C27: HARD FAIL — Plan >120 min with no exits is invalid");
  const noExitError = badValidation.errors.find(e => e.code === "NO_EXIT_OVER_120");
  assert(noExitError !== undefined, "C27: NO_EXIT_OVER_120 error present");
})();

// =============================================================================
// CYCLE 28: HARD FAIL — PEAK DEMAND AT LOWEST ENERGY
// =============================================================================
console.log("\n═══ CYCLE 28: Hard Fail — Peak at Lowest Energy ═══");

(() => {
  // Create a tour where the peak-demand stop is the LAST stop (lowest energy)
  const badStops: TourStop[] = [
    makeStop("b1", "Intro", 5, 2, 100, "light"),
    makeStop("b2", "Gallery A", 8, 3, 200, "moderate"),
    makeStop("b3", "Gallery B", 8, 3, 200, "moderate"),
    makeStop("b4", "Gallery C", 8, 3, 200, "heavy"),
    makeStop("b5", "Gallery D", 8, 3, 200, "heavy"),
    makeStop("b6", "Gallery E", 8, 3, 200, "heavy"),
    makeStop("b7", "Gallery F", 8, 3, 200, "heavy"),
    makeStop("b8", "Most Demanding", 10, 4, 300, "peak", { isHighlight: true }),
  ];

  const plan = generatePacingPlan(badStops, "low", "standard");
  const validation = validatePacingPlan(plan);

  // The peak-demand stop at the end with "low" fitness should be at lowest energy
  const peakDemandError = validation.errors.find(e => e.code === "PEAK_DEMAND_AT_LOWEST_ENERGY");
  const peakDemandWarning = validation.warnings.find(w => w.code === "PEAK_DEMAND_LOW_ENERGY");

  // It should either be an error or at minimum a warning
  assert(
    peakDemandError !== undefined || peakDemandWarning !== undefined,
    "C28: Peak demand at lowest energy flagged as error or warning",
  );
})();

// =============================================================================
// CYCLE 29: VALIDATION — GOOD PLAN PASSES
// =============================================================================
console.log("\n═══ CYCLE 29: Validation — Good Plan ═══");

(() => {
  // Standard tour with early peak should pass
  const stops = makeStandardTour();
  const plan = generatePacingPlan(stops, "moderate", "standard");
  const validation = validatePacingPlan(plan);

  assert(validation.valid === true, `C29: Standard plan is valid (errors: ${validation.errors.length})`);
  if (!validation.valid) {
    for (const err of validation.errors) {
      console.error(`    ERROR: ${err.code}: ${err.message}`);
    }
  }
})();

// =============================================================================
// CYCLE 30: END-TO-END COMPREHENSIVE
// =============================================================================
console.log("\n═══ CYCLE 30: End-to-End ═══");

(() => {
  // 1. Standard tour
  const stops = makeStandardTour();
  const plan = generatePacingPlan(stops, "moderate", "standard");
  const v1 = validatePacingPlan(plan);
  assert(v1.valid, "C30: Standard tour plan is valid");

  // 2. Long tour
  const longStops = makeLongTour();
  const longPlan = generatePacingPlan(longStops, "moderate", "standard");
  const v2 = validatePacingPlan(longPlan);
  assert(longPlan.exitPoints.length >= 2, "C30: Long tour has ≥2 exit points");

  // 3. Short tour
  const shortStops = makeShortTour();
  const shortPlan = generatePacingPlan(shortStops, "moderate", "standard");
  assert(shortPlan.totalEstimatedMinutes < 60, "C30: Short tour < 60 min");

  // 4. Group tour
  const groupPlan = generatePacingPlan(stops, "moderate", "standard", [
    createGroupMember("a1", "adult"),
    createGroupMember("c1", "child"),
    createGroupMember("e1", "elderly"),
  ]);
  assert(groupPlan.groupProfile !== undefined, "C30: Group plan has profile");
  assert(groupPlan.splitPoints.length >= 1, "C30: Group plan has split points");

  // 5. Energy modeling
  const { stopEnergies } = modelEnergyCurve(stops, plan.breaks, "moderate");
  assert(stopEnergies.size === stops.length, "C30: Energy for all stops");

  // 6. Engagement detection
  const decline = detectEngagementDecline(["steady", "declining", "declining", "declining"]);
  assert(decline.shouldOfferExit, "C30: Engagement decline detected");

  // 7. Compression
  const { minutesSaved } = compressRemainingTour(stops, 5, 15);
  assert(minutesSaved > 0, "C30: Compression saves time");

  console.log(`\n  Standard tour: ${plan.totalEstimatedMinutes.toFixed(0)} min, ${plan.breaks.length} breaks, ${plan.exitPoints.length} exits`);
  console.log(`  Long tour: ${longPlan.totalEstimatedMinutes.toFixed(0)} min, ${longPlan.breaks.length} breaks, ${longPlan.exitPoints.length} exits`);
  console.log(`  Short tour: ${shortPlan.totalEstimatedMinutes.toFixed(0)} min`);
  console.log(`  Group tour: ${groupPlan.totalEstimatedMinutes.toFixed(0)} min, ${groupPlan.splitPoints.length} splits`);
})();

// =============================================================================
// SUMMARY
// =============================================================================

console.log("\n" + "═".repeat(70));
console.log(`  AGENT D30 — WHOLE-TOUR PACING & WELLNESS ENGINE`);
console.log(`  RESULTS: ${passed} PASSED / ${failed} FAILED of ${passed + failed} ASSERTIONS across 30 CYCLES`);
console.log("═".repeat(70));

if (failed > 0) {
  console.log(`\n  ⚠ ${failed} assertions failed. Review output above.`);
} else {
  console.log(`\n  ✓ ALL ${passed} ASSERTIONS PASSED across 30 CYCLES.`);
}


    expect(failed).toBe(0);
  });
});
