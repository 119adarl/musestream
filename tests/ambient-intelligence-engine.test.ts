/**
 * =============================================================================
 * AGENT D31: AMBIENT INTELLIGENCE & ENVIRONMENTAL INTEGRATION — 30-CYCLE TESTS
 * =============================================================================
 *
 * Cycle  1-7:  Visual Context Narrator
 * Cycle  8-13: Temporal Context Layer
 * Cycle 14-19: Acoustic Environment Adapter
 * Cycle 20-24: Spatial Awareness Narrator
 * Cycle 25-30: Hard-Fail Validators + End-to-End
 *
 * =============================================================================
 */

import {
  type EnvironmentContext,
  type StopFeatures,
  type AmbientNarrationCue,
  type AcousticAdaptation,
  type SpatialDirection,

  generateVisualCues,
  generateTemporalCues,
  getAcousticAdaptation,
  adaptTextForAcoustics,
  generateSpatialCues,
  generateAmbientNarration,
  validateAmbientNarration,
  validateStopDirections,
  isDirectionValidForSite,
  getTimeOfDay,
  getSeason,
} from "../src/lib/planner/ambient-intelligence-engine";
import { describe, it, expect } from "vitest";

describe("Ambient Intelligence Engine", () => {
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

/** Standard indoor museum stop */
function makeIndoorStop(overrides: Partial<StopFeatures> = {}): StopFeatures {
  return {
    id: "indoor-1",
    title: "Impressionist Gallery",
    siteType: "indoor",
    visualElements: [
      { type: "painting", description: "Monet's Water Lilies stretches across the curved wall", position: "eye_level" },
      { type: "architecture", description: "the dome above you is painted with clouds from the 18th century", position: "above" },
    ],
    spatialFeatures: [
      { type: "dome", direction: "look_at_dome", description: "an ornate gilded dome from 1876" },
      { type: "wall", direction: "turn_around", description: "the work that inspired this composition hangs on the opposite wall" },
      { type: "wall", direction: "step_closer", description: "the brushwork detail in the lower corner" },
    ],
    visibleMaterials: ["gold leaf", "oil on canvas"],
    architecturalFeatures: ["dome", "curved walls", "skylight"],
    historicalDates: [
      { date: "02-12", year: 1826, event: "this gallery was first opened to the public", source: "Museum archives" },
    ],
    ...overrides,
  };
}

/** Standard outdoor archaeological stop */
function makeOutdoorStop(overrides: Partial<StopFeatures> = {}): StopFeatures {
  return {
    id: "outdoor-1",
    title: "Ancient Temple Ruins",
    siteType: "outdoor",
    visualElements: [
      { type: "architecture", description: "the temple columns rise against the sky", position: "above" },
      { type: "landscape", description: "the surrounding olive groves", position: "surrounding" },
    ],
    spatialFeatures: [
      { type: "vista", direction: "look_at_horizon", description: "the valley stretching to the distant mountains" },
      { type: "open_space", direction: "face_the_building", description: "the temple façade with its six remaining columns" },
      { type: "path", direction: "walk_around", description: "you'll see the carvings on the eastern face" },
    ],
    visibleMaterials: ["marble", "limestone"],
    ...overrides,
  };
}

/** Default environment */
function makeEnv(overrides: Partial<EnvironmentContext> = {}): EnvironmentContext {
  return {
    siteType: "indoor",
    lighting: "warm_artificial",
    crowdLevel: "moderate",
    timeOfDay: "afternoon",
    season: "autumn",
    acoustics: "quiet",
    currentDate: new Date(2026, 1, 12, 14, 30), // Feb 12, 2026 at 2:30pm
    ...overrides,
  };
}

// =============================================================================
// CYCLE 1: VISUAL CUES — LIGHTING
// =============================================================================
console.log("\n═══ CYCLE 1: Visual Cues — Lighting ═══");

(() => {
  const env = makeEnv({ lighting: "golden_hour" });
  const stop = makeIndoorStop();
  const cues = generateVisualCues(env, stop);

  const lightCue = cues.find(c => c.type === "visual" && c.text.includes("golden") || c.text.includes("light"));
  assert(lightCue !== undefined, "C1: Golden hour produces a lighting cue");
  assert(cues.length >= 1, "C1: At least 1 visual cue generated");

  // Dramatic lighting
  const env2 = makeEnv({ lighting: "dramatic" });
  const cues2 = generateVisualCues(env2, stop);
  const dramaticCue = cues2.find(c =>
    c.text.toLowerCase().includes("dramatic") ||
    c.text.toLowerCase().includes("spotlight") ||
    c.text.toLowerCase().includes("theatrical") ||
    c.text.toLowerCase().includes("focused") ||
    c.text.toLowerCase().includes("lighting"));
  assert(dramaticCue !== undefined, "C1: Dramatic lighting produces relevant cue");
})();

// =============================================================================
// CYCLE 2: VISUAL CUES — CROWD
// =============================================================================
console.log("\n═══ CYCLE 2: Visual Cues — Crowd ═══");

(() => {
  const env = makeEnv({ crowdLevel: "crowded" });
  const stop = makeIndoorStop();
  const cues = generateVisualCues(env, stop);

  const crowdCue = cues.find(c => c.text.toLowerCase().includes("crowd") || c.text.toLowerCase().includes("busy"));
  assert(crowdCue !== undefined, "C2: Crowded environment produces crowd cue");

  // Empty gallery
  const envEmpty = makeEnv({ crowdLevel: "empty" });
  const cuesEmpty = generateVisualCues(envEmpty, stop);
  const emptyCue = cuesEmpty.find(c => c.text.toLowerCase().includes("yourself") || c.text.toLowerCase().includes("alone"));
  assert(emptyCue !== undefined, "C2: Empty gallery produces solitude cue");
})();

// =============================================================================
// CYCLE 3: VISUAL CUES — MATERIAL LIGHT INTERACTION
// =============================================================================
console.log("\n═══ CYCLE 3: Material Light Interaction ═══");

(() => {
  const env = makeEnv({ lighting: "bright_natural" });
  const stop = makeIndoorStop({ visibleMaterials: ["gold leaf"] });
  const cues = generateVisualCues(env, stop);

  const goldCue = cues.find(c => c.text.toLowerCase().includes("gold"));
  assert(goldCue !== undefined, "C3: Gold leaf + natural light produces gold cue");

  // Marble + natural light
  const stop2 = makeIndoorStop({ visibleMaterials: ["marble"] });
  const cues2 = generateVisualCues(env, stop2);
  const marbleCue = cues2.find(c => c.text.toLowerCase().includes("marble"));
  assert(marbleCue !== undefined, "C3: Marble + natural light produces marble cue");
})();

// =============================================================================
// CYCLE 4: VISUAL CUES — SPATIAL RELATIONSHIPS
// =============================================================================
console.log("\n═══ CYCLE 4: Spatial Relationships ═══");

(() => {
  const stop = makeIndoorStop({
    visualElements: [
      { type: "architecture", description: "the dome is painted with allegorical figures", position: "above" },
      { type: "painting", description: "a contrasting work by the artist's rival", position: "behind" },
    ],
  });
  const cues = generateVisualCues(makeEnv(), stop);

  const aboveCue = cues.find(c => c.text.toLowerCase().includes("look up"));
  assert(aboveCue !== undefined, "C4: 'Above' element generates 'look up' cue");

  const behindCue = cues.find(c => c.text.toLowerCase().includes("turn around"));
  assert(behindCue !== undefined, "C4: 'Behind' element generates 'turn around' cue");
})();

// =============================================================================
// CYCLE 5: VISUAL CUES — PACKED GALLERY
// =============================================================================
console.log("\n═══ CYCLE 5: Packed Gallery ═══");

(() => {
  const env = makeEnv({ crowdLevel: "packed" });
  const stop = makeIndoorStop();
  const cues = generateVisualCues(env, stop);

  const packedCue = cues.find(c => c.text.toLowerCase().includes("packed") || c.text.toLowerCase().includes("phones") || c.text.toLowerCase().includes("crowd"));
  assert(packedCue !== undefined, "C5: Packed crowd generates empathetic cue");
  if (packedCue) {
    assert(packedCue.priority >= 7, "C5: Packed crowd cue has high priority");
  }
})();

// =============================================================================
// CYCLE 6: VISUAL CUES — NIGHT LIGHTING
// =============================================================================
console.log("\n═══ CYCLE 6: Night Lighting ═══");

(() => {
  const env = makeEnv({ lighting: "night" });
  const stop = makeIndoorStop();
  const cues = generateVisualCues(env, stop);

  const nightCue = cues.find(c => c.text.toLowerCase().includes("darkness") || c.text.toLowerCase().includes("night"));
  assert(nightCue !== undefined, "C6: Night lighting produces atmosphere cue");
})();

// =============================================================================
// CYCLE 7: VISUAL CUES — NO MATERIAL CUE WHEN NOT PRESENT
// =============================================================================
console.log("\n═══ CYCLE 7: No False Material Cues ═══");

(() => {
  const env = makeEnv({ lighting: "bright_natural" });
  const stop = makeIndoorStop({ visibleMaterials: ["oil on canvas"] }); // No gold, no marble
  const cues = generateVisualCues(env, stop);

  const goldCue = cues.find(c => c.text.toLowerCase().includes("gold leaf"));
  assert(goldCue === undefined, "C7: No gold leaf cue when gold is not present");

  const marbleCue = cues.find(c => c.text.toLowerCase().includes("marble"));
  assert(marbleCue === undefined, "C7: No marble cue when marble is not present");
})();

// =============================================================================
// CYCLE 8: TEMPORAL — TIME OF DAY
// =============================================================================
console.log("\n═══ CYCLE 8: Temporal — Time of Day ═══");

(() => {
  const earlyEnv = makeEnv({ timeOfDay: "early_morning" });
  const stop = makeIndoorStop();
  const cues = generateTemporalCues(earlyEnv, stop);

  const timeCue = cues.find(c => c.type === "temporal" && (c.text.toLowerCase().includes("morning") || c.text.toLowerCase().includes("early")));
  assert(timeCue !== undefined, "C8: Early morning generates time cue");

  const goldenEnv = makeEnv({ timeOfDay: "golden_hour" });
  const goldenCues = generateTemporalCues(goldenEnv, stop);
  const goldenCue = goldenCues.find(c => c.text.toLowerCase().includes("golden") || c.text.toLowerCase().includes("painter"));
  assert(goldenCue !== undefined, "C8: Golden hour generates relevant cue");
})();

// =============================================================================
// CYCLE 9: TEMPORAL — SEASON
// =============================================================================
console.log("\n═══ CYCLE 9: Temporal — Season ═══");

(() => {
  const winterEnv = makeEnv({ season: "winter" });
  const stop = makeIndoorStop();
  const cues = generateTemporalCues(winterEnv, stop);

  const seasonCue = cues.find(c => c.text.toLowerCase().includes("winter") || c.text.toLowerCase().includes("cold") || c.text.toLowerCase().includes("bare"));
  assert(seasonCue !== undefined, "C9: Winter season generates winter cue");
})();

// =============================================================================
// CYCLE 10: TEMPORAL — HISTORICAL DATE MATCH
// =============================================================================
console.log("\n═══ CYCLE 10: Historical Date Match ═══");

(() => {
  // Feb 12 matches the stop's historical date
  const env = makeEnv({ currentDate: new Date(2026, 1, 12) }); // Feb 12, 2026
  const stop = makeIndoorStop();
  const cues = generateTemporalCues(env, stop);

  const histCue = cues.find(c => c.text.includes("years ago today") || c.text.includes("this very day"));
  assert(histCue !== undefined, "C10: Historical date match produces anniversary cue");
  if (histCue) {
    assert(histCue.text.includes("200"), "C10: Correctly calculates 200 years (1826 to 2026)");
    assert(histCue.priority >= 9, "C10: Historical match has very high priority");
  }
})();

// =============================================================================
// CYCLE 11: TEMPORAL — NO MATCH ON DIFFERENT DATE
// =============================================================================
console.log("\n═══ CYCLE 11: No Historical Match ═══");

(() => {
  const env = makeEnv({ currentDate: new Date(2026, 5, 15) }); // June 15
  const stop = makeIndoorStop();
  const cues = generateTemporalCues(env, stop);

  const histCue = cues.find(c => c.text.includes("years ago today"));
  assert(histCue === undefined, "C11: No anniversary cue when date doesn't match");
})();

// =============================================================================
// CYCLE 12: TEMPORAL — WEATHER OUTDOOR
// =============================================================================
console.log("\n═══ CYCLE 12: Weather — Outdoor ═══");

(() => {
  const env = makeEnv({ weatherCondition: "rain" });
  const stop = makeOutdoorStop();
  const cues = generateTemporalCues(env, stop);

  const weatherCue = cues.find(c => c.text.toLowerCase().includes("rain"));
  assert(weatherCue !== undefined, "C12: Rain at outdoor site produces weather cue");

  // Snow
  const envSnow = makeEnv({ weatherCondition: "snow" });
  const cuesSnow = generateTemporalCues(envSnow, stop);
  const snowCue = cuesSnow.find(c => c.text.toLowerCase().includes("snow"));
  assert(snowCue !== undefined, "C12: Snow produces snow cue");
})();

// =============================================================================
// CYCLE 13: TEMPORAL — UTILITY FUNCTIONS
// =============================================================================
console.log("\n═══ CYCLE 13: Utility Functions ═══");

(() => {
  assert(getTimeOfDay(new Date(2026, 0, 1, 6, 0)) === "early_morning", "C13: 6am = early_morning");
  assert(getTimeOfDay(new Date(2026, 0, 1, 9, 0)) === "morning", "C13: 9am = morning");
  assert(getTimeOfDay(new Date(2026, 0, 1, 12, 0)) === "midday", "C13: noon = midday");
  assert(getTimeOfDay(new Date(2026, 0, 1, 14, 0)) === "afternoon", "C13: 2pm = afternoon");
  assert(getTimeOfDay(new Date(2026, 0, 1, 17, 0)) === "golden_hour", "C13: 5pm = golden_hour");
  assert(getTimeOfDay(new Date(2026, 0, 1, 20, 0)) === "evening", "C13: 8pm = evening");
  assert(getTimeOfDay(new Date(2026, 0, 1, 22, 0)) === "night", "C13: 10pm = night");

  assert(getSeason(new Date(2026, 0, 15)) === "winter", "C13: Jan = winter (north)");
  assert(getSeason(new Date(2026, 3, 15)) === "spring", "C13: Apr = spring (north)");
  assert(getSeason(new Date(2026, 6, 15)) === "summer", "C13: Jul = summer (north)");
  assert(getSeason(new Date(2026, 9, 15)) === "autumn", "C13: Oct = autumn (north)");

  assert(getSeason(new Date(2026, 0, 15), "south") === "summer", "C13: Jan = summer (south)");
  assert(getSeason(new Date(2026, 6, 15), "south") === "winter", "C13: Jul = winter (south)");
})();

// =============================================================================
// CYCLE 14: ACOUSTIC — QUIET GALLERY
// =============================================================================
console.log("\n═══ CYCLE 14: Acoustic — Quiet Gallery ═══");

(() => {
  const profile = getAcousticAdaptation("quiet");
  assert(profile.paceModifier < 1.0, "C14: Quiet gallery → slower pace");
  assert(profile.volumeModifier < 1.0, "C14: Quiet gallery → softer volume");
  assert(profile.extraPauses === true, "C14: Quiet gallery → extra pauses");
  assert(profile.toneDescriptor.includes("soft") || profile.toneDescriptor.includes("reflective"), "C14: Soft/reflective tone");
})();

// =============================================================================
// CYCLE 15: ACOUSTIC — NOISY ATRIUM
// =============================================================================
console.log("\n═══ CYCLE 15: Acoustic — Noisy ═══");

(() => {
  const profile = getAcousticAdaptation("noisy");
  assert(profile.paceModifier >= 1.0, "C15: Noisy → faster pace");
  assert(profile.volumeModifier > 1.0, "C15: Noisy → louder");
  assert(profile.repeatKeyFacts === true, "C15: Noisy → repeat key facts");
  assert(profile.preferredSentenceLength <= 15, "C15: Noisy → shorter sentences");
  assert(profile.maxSegmentSeconds <= 60, "C15: Noisy → shorter segments");
})();

// =============================================================================
// CYCLE 16: ACOUSTIC — LOUD OUTDOOR
// =============================================================================
console.log("\n═══ CYCLE 16: Acoustic — Loud Outdoor ═══");

(() => {
  const profile = getAcousticAdaptation("loud_outdoor");
  assert(profile.volumeModifier >= 1.3, "C16: Outdoor → significantly louder");
  assert(profile.preferredSentenceLength <= 12, "C16: Outdoor → very short sentences");
  assert(profile.repeatKeyFacts === true, "C16: Outdoor → repeat facts");
  assert(profile.extraPauses === true, "C16: Outdoor → pauses for wind gusts");
})();

// =============================================================================
// CYCLE 17: ACOUSTIC — REVERBERANT
// =============================================================================
console.log("\n═══ CYCLE 17: Acoustic — Reverberant ═══");

(() => {
  const profile = getAcousticAdaptation("reverberant");
  assert(profile.paceModifier <= 0.85, "C17: Reverberant → much slower");
  assert(profile.extraPauses === true, "C17: Reverberant → pauses for echo");
  assert(profile.toneDescriptor.includes("slow") || profile.toneDescriptor.includes("measured"), "C17: Measured tone");
})();

// =============================================================================
// CYCLE 18: ACOUSTIC — TEXT ADAPTATION
// =============================================================================
console.log("\n═══ CYCLE 18: Text Adaptation ═══");

(() => {
  const longText = "This is a very long sentence about this piece. It has great significance in European art. The artist worked on it for years.";

  const { adaptedText: noisyText } = adaptTextForAcoustics(longText, "noisy");
  // Noisy should have shorter sentences
  const noisySentences = noisyText.split(/[.!?]/).filter(s => s.trim().length > 0);
  const originalSentences = longText.split(/[.!?]/).filter(s => s.trim().length > 0);
  assert(noisySentences.length >= originalSentences.length, "C18: Noisy adaptation splits into more sentences");

  const { adaptedText: reverbText } = adaptTextForAcoustics(longText, "reverberant");
  assert(reverbText.includes("break"), "C18: Reverberant adds SSML breaks between sentences");
})();

// =============================================================================
// CYCLE 19: ACOUSTIC — SILENT GALLERY
// =============================================================================
console.log("\n═══ CYCLE 19: Silent Gallery ═══");

(() => {
  const profile = getAcousticAdaptation("silent");
  assert(profile.paceModifier <= 0.90, "C19: Silent → slowest pace");
  assert(profile.volumeModifier <= 0.75, "C19: Silent → softest volume");
  assert(profile.toneDescriptor.includes("hushed") || profile.toneDescriptor.includes("intimate"), "C19: Hushed/intimate tone");
  assert(profile.maxSegmentSeconds >= 100, "C19: Silent allows longer segments (contemplation)");
})();

// =============================================================================
// CYCLE 20: SPATIAL — INDOOR DIRECTIONS
// =============================================================================
console.log("\n═══ CYCLE 20: Spatial — Indoor ═══");

(() => {
  const stop = makeIndoorStop();
  const cues = generateSpatialCues(stop);

  assert(cues.length >= 2, `C20: At least 2 spatial cues (actual: ${cues.length})`);

  const domeCue = cues.find(c => c.text.toLowerCase().includes("dome"));
  assert(domeCue !== undefined, "C20: Dome direction generates cue");

  const turnCue = cues.find(c => c.text.toLowerCase().includes("turn around") || c.text.toLowerCase().includes("opposite"));
  assert(turnCue !== undefined, "C20: Turn around direction generates cue");
})();

// =============================================================================
// CYCLE 21: SPATIAL — OUTDOOR DIRECTIONS
// =============================================================================
console.log("\n═══ CYCLE 21: Spatial — Outdoor ═══");

(() => {
  const stop = makeOutdoorStop();
  const cues = generateSpatialCues(stop);

  assert(cues.length >= 2, `C21: At least 2 outdoor cues (actual: ${cues.length})`);

  const horizonCue = cues.find(c => c.text.toLowerCase().includes("horizon") || c.text.toLowerCase().includes("distance"));
  assert(horizonCue !== undefined, "C21: Horizon direction generates cue");

  const buildingCue = cues.find(c => c.text.toLowerCase().includes("façade") || c.text.toLowerCase().includes("building"));
  assert(buildingCue !== undefined, "C21: Face building direction generates cue");
})();

// =============================================================================
// CYCLE 22: SPATIAL — DIRECTION VALIDATION
// =============================================================================
console.log("\n═══ CYCLE 22: Direction Validation ═══");

(() => {
  // Indoor-only directions valid indoors
  assert(isDirectionValidForSite("look_at_dome", "indoor") === true, "C22: Dome valid indoors");
  assert(isDirectionValidForSite("look_at_ceiling", "indoor") === true, "C22: Ceiling valid indoors");

  // Indoor-only directions INVALID outdoors
  assert(isDirectionValidForSite("look_at_dome", "outdoor") === false, "C22: Dome INVALID outdoors");
  assert(isDirectionValidForSite("look_at_ceiling", "outdoor") === false, "C22: Ceiling INVALID outdoors");

  // Outdoor-only directions valid outdoors
  assert(isDirectionValidForSite("look_at_sky", "outdoor") === true, "C22: Sky valid outdoors");
  assert(isDirectionValidForSite("look_at_horizon", "outdoor") === true, "C22: Horizon valid outdoors");

  // Outdoor-only directions INVALID indoors
  assert(isDirectionValidForSite("look_at_sky", "indoor") === false, "C22: Sky INVALID indoors");
  assert(isDirectionValidForSite("look_at_horizon", "indoor") === false, "C22: Horizon INVALID indoors");

  // Universal directions valid everywhere
  assert(isDirectionValidForSite("turn_around", "indoor") === true, "C22: Turn around valid indoors");
  assert(isDirectionValidForSite("turn_around", "outdoor") === true, "C22: Turn around valid outdoors");
  assert(isDirectionValidForSite("step_closer", "indoor") === true, "C22: Step closer valid indoors");
  assert(isDirectionValidForSite("walk_around", "outdoor") === true, "C22: Walk around valid outdoors");

  // Mixed allows all
  assert(isDirectionValidForSite("look_at_dome", "mixed") === true, "C22: Dome valid at mixed site");
  assert(isDirectionValidForSite("look_at_sky", "mixed") === true, "C22: Sky valid at mixed site");
})();

// =============================================================================
// CYCLE 23: SPATIAL — STEP CLOSER / STEP BACK
// =============================================================================
console.log("\n═══ CYCLE 23: Spatial — Proximity ═══");

(() => {
  const stop = makeIndoorStop({
    spatialFeatures: [
      { type: "wall", direction: "step_closer", description: "the tiny signature hidden in the corner" },
      { type: "wall", direction: "step_back", description: "the full composition to reveal itself" },
    ],
  });
  const cues = generateSpatialCues(stop);

  const closerCue = cues.find(c => c.text.toLowerCase().includes("closer") || c.text.toLowerCase().includes("lean in"));
  assert(closerCue !== undefined, "C23: Step closer cue generated");

  const backCue = cues.find(c => c.text.toLowerCase().includes("back") || c.text.toLowerCase().includes("distance"));
  assert(backCue !== undefined, "C23: Step back cue generated");
})();

// =============================================================================
// CYCLE 24: SPATIAL — STOP DIRECTION VALIDATION
// =============================================================================
console.log("\n═══ CYCLE 24: Stop Direction Violations ═══");

(() => {
  // Bad: indoor directions at outdoor site
  const badOutdoor = makeOutdoorStop({
    spatialFeatures: [
      { type: "dome", direction: "look_at_dome", description: "this shouldn't exist outdoors" },
      { type: "vista", direction: "look_at_horizon", description: "the distant mountains" },
    ],
  });
  const violations = validateStopDirections(badOutdoor);
  assert(violations.length >= 1, `C24: Indoor direction at outdoor site flagged (${violations.length} violations)`);
  assert(violations.some(v => v.direction === "look_at_dome"), "C24: look_at_dome flagged");

  // Good: correct outdoor directions
  const goodOutdoor = makeOutdoorStop();
  const goodViolations = validateStopDirections(goodOutdoor);
  assert(goodViolations.length === 0, "C24: Valid outdoor stop has zero violations");
})();

// =============================================================================
// CYCLE 25: FULL AMBIENT NARRATION — INDOOR
// =============================================================================
console.log("\n═══ CYCLE 25: Full Narration — Indoor ═══");

(() => {
  const env = makeEnv();
  const stop = makeIndoorStop();
  const result = generateAmbientNarration(env, stop);

  assert(result.cues.length >= 4, `C25: At least 4 cues generated (actual: ${result.cues.length})`);
  assert(result.acousticAdaptation !== undefined, "C25: Acoustic adaptation present");

  // Cues sorted by priority (descending)
  for (let i = 1; i < result.cues.length; i++) {
    assert(result.cues[i].priority <= result.cues[i - 1].priority,
      "C25: Cues sorted by priority descending");
  }

  // Has visual, temporal, and spatial cues
  const types = new Set(result.cues.map(c => c.type));
  assert(types.has("visual"), "C25: Has visual cues");
  assert(types.has("temporal"), "C25: Has temporal cues");
  assert(types.has("spatial"), "C25: Has spatial cues");
})();

// =============================================================================
// CYCLE 26: FULL AMBIENT NARRATION — OUTDOOR
// =============================================================================
console.log("\n═══ CYCLE 26: Full Narration — Outdoor ═══");

(() => {
  const env = makeEnv({ siteType: "outdoor", lighting: "golden_hour", acoustics: "loud_outdoor", weatherCondition: "clear" });
  const stop = makeOutdoorStop();
  const result = generateAmbientNarration(env, stop);

  assert(result.cues.length >= 3, `C26: At least 3 outdoor cues (actual: ${result.cues.length})`);
  assert(result.acousticAdaptation.volumeModifier >= 1.3, "C26: Loud outdoor → louder volume");
})();

// =============================================================================
// CYCLE 27: HARD FAIL — VISUAL NOT PRESENT
// =============================================================================
console.log("\n═══ CYCLE 27: Hard Fail — Visual Not Present ═══");

(() => {
  // Generate narration that references gold for a stop WITHOUT gold
  const env = makeEnv({ lighting: "bright_natural" });
  const stopWithGold = makeIndoorStop({ id: "with-gold", visibleMaterials: ["gold leaf"] });
  const stopNoGold = makeIndoorStop({ id: "no-gold", visibleMaterials: ["oil on canvas"] });

  const narrationMap = new Map();

  const r1 = generateAmbientNarration(env, stopWithGold);
  narrationMap.set("with-gold", r1);

  const r2 = generateAmbientNarration(env, stopNoGold);
  narrationMap.set("no-gold", r2);

  const validation = validateAmbientNarration([stopWithGold, stopNoGold], narrationMap);

  // With-gold should NOT have errors
  const goldErrors = validation.errors.filter(e => e.stopId === "with-gold" && e.code === "VISUAL_NOT_PRESENT");
  assert(goldErrors.length === 0, "C27: Stop with gold → no VISUAL_NOT_PRESENT error");

  // No-gold should NOT reference gold (generation should prevent it)
  const noGoldGoldCues = r2.cues.filter(c => c.text.toLowerCase().includes("gold leaf"));
  assert(noGoldGoldCues.length === 0, "C27: Stop without gold → no gold leaf cues generated");
})();

// =============================================================================
// CYCLE 28: HARD FAIL — INDOOR DIRECTIONS AT OUTDOOR SITE
// =============================================================================
console.log("\n═══ CYCLE 28: Hard Fail — Indoor @ Outdoor ═══");

(() => {
  // Create an outdoor stop with illegal indoor direction
  const badStop: StopFeatures = {
    id: "bad-outdoor",
    title: "Temple Ruins",
    siteType: "outdoor",
    visualElements: [],
    spatialFeatures: [
      { type: "dome", direction: "look_at_dome", description: "a nonexistent dome" }, // ILLEGAL
      { type: "wall", direction: "look_at_wall", description: "a nonexistent wall" }, // ILLEGAL
    ],
  };

  const goodStop = makeOutdoorStop();
  const env = makeEnv({ siteType: "outdoor" });

  const narrationMap = new Map();
  narrationMap.set("bad-outdoor", generateAmbientNarration(env, badStop));
  narrationMap.set("outdoor-1", generateAmbientNarration(env, goodStop));

  const validation = validateAmbientNarration([badStop, goodStop], narrationMap);

  const indoorErrors = validation.errors.filter(e => e.code === "INDOOR_DIRECTION_OUTDOOR");
  assert(indoorErrors.length >= 2, `C28: HARD FAIL — Indoor directions at outdoor site flagged (${indoorErrors.length})`);
  assert(!validation.valid, "C28: Validation fails with indoor-outdoor violation");

  // Good stop has no errors
  const goodErrors = validation.errors.filter(e => e.stopId === "outdoor-1");
  assert(goodErrors.length === 0, "C28: Valid outdoor stop has no errors");
})();

// =============================================================================
// CYCLE 29: VALIDATION — GOOD STOPS PASS
// =============================================================================
console.log("\n═══ CYCLE 29: Validation — Good Stops ═══");

(() => {
  const env = makeEnv();
  const indoorStop = makeIndoorStop();
  const outdoorStop = makeOutdoorStop();

  const narrationMap = new Map();
  narrationMap.set(indoorStop.id, generateAmbientNarration(env, indoorStop));
  narrationMap.set(outdoorStop.id, generateAmbientNarration(
    { ...env, siteType: "outdoor", acoustics: "loud_outdoor" },
    outdoorStop,
  ));

  const validation = validateAmbientNarration([indoorStop, outdoorStop], narrationMap);
  assert(validation.valid === true, `C29: Both stops pass validation (errors: ${validation.errors.length})`);
  if (!validation.valid) {
    for (const e of validation.errors) {
      console.error(`    ERROR: ${e.code}: ${e.message}`);
    }
  }
})();

// =============================================================================
// CYCLE 30: END-TO-END COMPREHENSIVE
// =============================================================================
console.log("\n═══ CYCLE 30: End-to-End ═══");

(() => {
  // 1. Indoor gallery with golden hour, packed, historical date match
  const env1 = makeEnv({
    lighting: "golden_hour",
    crowdLevel: "packed",
    timeOfDay: "golden_hour",
    season: "winter",
    currentDate: new Date(2026, 1, 12), // Feb 12 = historical match
  });
  const stop1 = makeIndoorStop();
  const result1 = generateAmbientNarration(env1, stop1);

  assert(result1.cues.length >= 5, `C30: Rich indoor narration (${result1.cues.length} cues)`);
  const hasHistorical = result1.cues.some(c => c.text.includes("years ago today"));
  assert(hasHistorical, "C30: Historical date match found");
  const hasCrowd = result1.cues.some(c => c.text.toLowerCase().includes("packed") || c.text.toLowerCase().includes("crowd"));
  assert(hasCrowd, "C30: Crowd cue present");

  // 2. Outdoor temple with rain
  const env2 = makeEnv({
    siteType: "outdoor",
    lighting: "dim_natural",
    acoustics: "loud_outdoor",
    weatherCondition: "rain",
    season: "autumn",
  });
  const stop2 = makeOutdoorStop();
  const result2 = generateAmbientNarration(env2, stop2);

  assert(result2.cues.length >= 3, "C30: Outdoor narration has cues");
  assert(result2.acousticAdaptation.volumeModifier >= 1.3, "C30: Outdoor volume boost");

  // 3. All acoustic profiles exist
  const envTypes: Array<"silent" | "quiet" | "moderate" | "noisy" | "loud_outdoor" | "reverberant"> =
    ["silent", "quiet", "moderate", "noisy", "loud_outdoor", "reverberant"];
  for (const ac of envTypes) {
    const profile = getAcousticAdaptation(ac);
    assert(profile.paceModifier > 0, `C30: ${ac} profile has pace`);
    assert(profile.toneDescriptor.length > 5, `C30: ${ac} profile has tone`);
  }

  // 4. Validation passes for good stops
  const narrationMap = new Map();
  narrationMap.set(stop1.id, result1);
  narrationMap.set(stop2.id, result2);
  const validation = validateAmbientNarration([stop1, stop2], narrationMap);
  assert(validation.valid, "C30: Full validation passes");

  console.log(`\n  Indoor cues: ${result1.cues.length} (types: ${[...new Set(result1.cues.map(c => c.type))].join(", ")})`);
  console.log(`  Outdoor cues: ${result2.cues.length} (types: ${[...new Set(result2.cues.map(c => c.type))].join(", ")})`);
  console.log(`  Acoustic profiles: ${envTypes.length} defined`);
})();

// =============================================================================
// SUMMARY
// =============================================================================

console.log("\n" + "═".repeat(70));
console.log(`  AGENT D31 — AMBIENT INTELLIGENCE & ENVIRONMENTAL INTEGRATION`);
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
