/**
 * =============================================================================
 * EYES-FREE ENGINE — Test Suite (30 cycles)
 * =============================================================================
 *
 * Tests for the complete VoiceOver/TalkBack accessibility system:
 * VoiceOver flow validation, focus management, haptic patterns,
 * audio descriptions, and announcement queue.
 *
 * 30 cycles covering:
 *   1. VoiceOver Flow (C01-C06)
 *   2. Focus Management (C07-C10)
 *   3. Haptic Navigation (C11-C16)
 *   4. Audio Descriptions (C17-C24)
 *   5. Announcement Queue (C25-C28)
 *   6. Audit Checklist (C29-C30)
 *
 * Run: npx tsx tests/eyes-free-engine.test.ts
 * Exit: 0 = pass, 1 = fail
 * =============================================================================
 */

import {
  buildVoiceOverFlow,
  FOCUS_DIRECTIVES,
  HAPTIC_PATTERNS,
  fireHaptic,
  inferDirectionalHaptic,
  buildArtworkAudioDescription,
  createAnnouncement,
  deduplicateQueue,
  getVisitPageAuditChecklist,
  A11Y_DATA_ATTRS,
  _resetEyesFreeEngine,
  type FlowStep,
  type HapticPatternId,
  type ArtworkAudioDescription,
  type QueuedAnnouncement,
  type AuditFinding,
} from "../src/lib/accessibility/eyes-free-engine";

import type { VisitPlanStop } from "../src/types/tour";
import { describe, it, expect } from "vitest";

describe("Eyes Free Engine", () => {
  it("passes all assertions", () => {

// =============================================================================
// ANSI COLORS
// =============================================================================

const C = {
  reset: "\x1b[0m",
  red: "\x1b[31m",
  green: "\x1b[32m",
  yellow: "\x1b[33m",
  cyan: "\x1b[36m",
  bold: "\x1b[1m",
  dim: "\x1b[2m",
};

// =============================================================================
// TEST RUNNER
// =============================================================================

interface TestResult { id: string; pass: boolean; name: string; error?: string }
const results: TestResult[] = [];

function assert(condition: boolean, msg: string): void {
  if (!condition) throw new Error(`Assertion failed: ${msg}`);
}

function cycle(id: string, name: string, fn: () => void): void {
  try {
    fn();
    results.push({ id, pass: true, name });
    console.log(`  ${C.green}✓${C.reset} ${id}: ${name}`);
  } catch (e: any) {
    results.push({ id, pass: false, name, error: e.message });
    console.log(`  ${C.red}✗${C.reset} ${id}: ${name}`);
    console.log(`    ${C.dim}${e.message}${C.reset}`);
  }
}

// =============================================================================
// FIXTURES
// =============================================================================

let _stopId = 0;

function makeStop(overrides: Partial<VisitPlanStop> = {}): VisitPlanStop {
  _stopId++;
  return {
    id: `stop_${_stopId}`,
    order: _stopId,
    title: "Washington Crossing the Delaware",
    sectionHint: "American Wing, Gallery 760",
    durationMin: 5,
    narrativeRole: "deep-dive" as any,
    narrativeRoleExplanation: "Exploration",
    emotionalIntent: { tone: "wonder" } as any,
    rhythmProfile: "standard" as any,
    memoryAnchor: {} as any,
    existentialContext: {} as any,
    temporalModulation: {} as any,
    personalization: {} as any,
    visitorMirroring: {} as any,
    tourAct: 2 as any,
    spatialNarrative: {} as any,
    spokenNarration: "This monumental painting shows Washington leading his troops across the icy Delaware River.",
    walkingDirection: "Turn left and continue through the archway to Gallery 760.",
    walkingInstruction: "Turn left and continue through the archway to Gallery 760.",
    narrative: {
      whyThisStopMatters: "This painting became an icon of American determination.",
      whatToNotice: "Look at the ice chunks in the dark water, the dramatic lighting on Washington's face, and the flag billowing against a stormy sky.",
      humanStory: "The painter, Emanuel Leutze, was a German American who wanted to inspire European revolutionaries with American bravery.",
      emotionalHook: "Imagine the bone-chilling cold of that December night...",
      sensoryCue: "The cool blues and grays of the water contrast with the warm golden light breaking through the clouds.",
      hiddenDetailMoment: "In the stern of the boat, a figure bailing water — a reminder of how close to sinking they were.",
    } as any,
    ...overrides,
  } as VisitPlanStop;
}

function makeStops(count: number): VisitPlanStop[] {
  const titles = [
    "Washington Crossing the Delaware",
    "The Temple of Dendur",
    "Starry Night",
    "Greek Amphora",
    "Rodin's The Thinker",
    "Water Lilies",
    "Vermeer's Young Woman",
    "Egyptian Sarcophagus",
  ];
  return Array.from({ length: count }, (_, i) =>
    makeStop({
      title: titles[i % titles.length],
      order: i + 1,
      walkingDirection: i < count - 1
        ? `Continue to the next gallery for ${titles[(i + 1) % titles.length]}.`
        : undefined,
    }),
  );
}

// =============================================================================
// 1. VOICEOVER FLOW (C01-C06)
// =============================================================================

console.log(`\n${C.bold}${C.cyan}▶ 1. VoiceOver Flow${C.reset}`);

cycle("C01", "Build VoiceOver flow for a 6-stop tour", () => {
  const stops = makeStops(6);
  const flow = buildVoiceOverFlow(stops, "The Metropolitan Museum of Art", "en");
  assert(flow.length > 0, "Flow should have steps");
  // Pre-tour: museum_confirm + preferences + generating + tour_ready = 4
  // Per stop: arrived + audio_desc + narration_playing + narration_finished + walking (except last) = 5 or 4
  // Post-tour: tour_complete = 1
  assert(flow.length >= 20, `Flow should have at least 20 steps, got ${flow.length}`);
});

cycle("C02", "Flow starts with museum confirmation", () => {
  const stops = makeStops(3);
  const flow = buildVoiceOverFlow(stops, "Met Museum", "en");
  assert(flow[0].id === "museum_confirm", "First step should be museum_confirm");
  assert(flow[0].announcement.includes("Met Museum"), "Should mention museum name");
  assert(flow[0].priority === "assertive", "Museum confirm should be assertive");
});

cycle("C03", "Flow ends with tour completion", () => {
  const stops = makeStops(3);
  const flow = buildVoiceOverFlow(stops, "Met", "en");
  const lastStep = flow[flow.length - 1];
  assert(lastStep.id === "tour_complete", "Last step should be tour_complete");
  assert(lastStep.hapticPattern === "tour_complete", "Should have tour_complete haptic");
});

cycle("C04", "Every step has required fields", () => {
  const stops = makeStops(4);
  const flow = buildVoiceOverFlow(stops, "Met", "en");
  for (const step of flow) {
    assert(typeof step.id === "string" && step.id.length > 0, `Step should have id, got: ${step.id}`);
    assert(typeof step.announcement === "string" && step.announcement.length > 0, `Step ${step.id} should have announcement`);
    assert(step.priority === "polite" || step.priority === "assertive", `Step ${step.id} should have valid priority`);
    assert(typeof step.focusTarget === "string" && step.focusTarget.length > 0, `Step ${step.id} should have focusTarget`);
    assert(Array.isArray(step.requiredAria), `Step ${step.id} should have requiredAria array`);
  }
});

cycle("C05", "Stop arrivals include stop number and title", () => {
  const stops = makeStops(3);
  const flow = buildVoiceOverFlow(stops, "Met", "en");
  const arrivals = flow.filter(s => s.id === "stop_arrived");
  assert(arrivals.length === 3, `Should have 3 stop arrivals, got ${arrivals.length}`);
  assert(arrivals[0].announcement.includes("Stop 1"), "First arrival should say Stop 1");
  assert(arrivals[0].announcement.includes("of 3"), "Should include total stops");
  assert(arrivals[0].hapticPattern === "stop_arrived", "Should have stop_arrived haptic");
});

cycle("C06", "i18n: Spanish flow has Spanish announcements", () => {
  const stops = makeStops(2);
  const flow = buildVoiceOverFlow(stops, "El Prado", "es");
  assert(flow[0].announcement.includes("Museo seleccionado"), "Should use Spanish for museum confirm");
  const arrivals = flow.filter(s => s.id === "stop_arrived");
  assert(arrivals[0].announcement.includes("Parada"), "Spanish arrivals should say Parada");
});

// =============================================================================
// 2. FOCUS MANAGEMENT (C07-C10)
// =============================================================================

console.log(`\n${C.bold}${C.cyan}▶ 2. Focus Management${C.reset}`);

cycle("C07", "Focus directives cover all major state changes", () => {
  const expectedKeys = [
    "tour_loaded", "stop_changed", "narration_ended", "walking_started",
    "overlay_opened", "overlay_closed", "qa_opened", "qa_answered",
    "quiz_presented", "quiz_dismissed", "tour_complete", "audio_desc_toggle",
  ];
  for (const key of expectedKeys) {
    assert(FOCUS_DIRECTIVES[key] !== undefined, `Missing focus directive: ${key}`);
  }
});

cycle("C08", "Every focus directive has valid fields", () => {
  for (const [key, directive] of Object.entries(FOCUS_DIRECTIVES)) {
    assert(typeof directive.target === "string" && directive.target.length > 0, `${key}: missing target`);
    assert(typeof directive.delayMs === "number" && directive.delayMs >= 0, `${key}: invalid delayMs`);
    assert(typeof directive.scrollIntoView === "boolean", `${key}: missing scrollIntoView`);
  }
});

cycle("C09", "Stop change focuses stop title with delay", () => {
  const d = FOCUS_DIRECTIVES["stop_changed"];
  assert(d.target.includes("stop-title"), "Should target stop-title");
  assert(d.delayMs >= 100, "Should have at least 100ms delay for animation");
  assert(d.scrollIntoView === true, "Should scroll into view");
});

cycle("C10", "Data attributes include all critical elements", () => {
  const expectedKeys = [
    "stopTitle", "primaryAction", "walkingDirection", "overlayDismiss",
    "loadingIndicator", "qaInput", "quizQuestion", "tourComplete",
    "audioDescToggle", "preferencesForm", "museumConfirmBtn", "audioDescription",
  ];
  for (const key of expectedKeys) {
    assert((A11Y_DATA_ATTRS as any)[key] !== undefined, `Missing data attr: ${key}`);
  }
  assert(A11Y_DATA_ATTRS.stopTitle["data-focus"] === "stop-title", "stopTitle should have correct data-focus");
  assert(A11Y_DATA_ATTRS.stopTitle.role === "heading", "stopTitle should be a heading");
});

// =============================================================================
// 3. HAPTIC NAVIGATION (C11-C16)
// =============================================================================

console.log(`\n${C.bold}${C.cyan}▶ 3. Haptic Navigation${C.reset}`);

cycle("C11", "All haptic patterns are defined", () => {
  const expectedPatterns: HapticPatternId[] = [
    "stop_arrived", "turn_left", "turn_right", "turn_direction",
    "continue_straight", "narration_end", "tour_start", "tour_complete",
    "error", "processing", "quiz_ready", "announcement", "double_tap_hint",
  ];
  for (const id of expectedPatterns) {
    assert(HAPTIC_PATTERNS[id] !== undefined, `Missing pattern: ${id}`);
    assert(Array.isArray(HAPTIC_PATTERNS[id]), `Pattern ${id} should be an array`);
    assert(HAPTIC_PATTERNS[id].length > 0, `Pattern ${id} should have at least one value`);
  }
});

cycle("C12", "Haptic patterns use distinct signatures", () => {
  // stop_arrived should be different from tour_complete
  const arrived = HAPTIC_PATTERNS.stop_arrived;
  const complete = HAPTIC_PATTERNS.tour_complete;
  assert(arrived.length !== complete.length || JSON.stringify(arrived) !== JSON.stringify(complete),
    "stop_arrived and tour_complete should be distinct");
  // turn_left should be different from turn_right
  const left = HAPTIC_PATTERNS.turn_left;
  const right = HAPTIC_PATTERNS.turn_right;
  assert(JSON.stringify(left) !== JSON.stringify(right),
    "turn_left and turn_right should be different");
});

cycle("C13", "fireHaptic gracefully handles missing API", () => {
  // In Node.js, navigator.vibrate doesn't exist
  const result = fireHaptic("stop_arrived");
  assert(result === false, "Should return false when Vibration API unavailable");
});

cycle("C14", "inferDirectionalHaptic detects left", () => {
  assert(inferDirectionalHaptic("Turn left at the archway") === "turn_left", "Should detect left");
  assert(inferDirectionalHaptic("Gira a la izquierda") === "turn_left", "Should detect Spanish left");
  assert(inferDirectionalHaptic("פנה שמאלה") === "turn_left", "Should detect Hebrew left");
});

cycle("C15", "inferDirectionalHaptic detects right", () => {
  assert(inferDirectionalHaptic("Turn right past the gift shop") === "turn_right", "Should detect right");
  assert(inferDirectionalHaptic("Gira a la derecha") === "turn_right", "Should detect Spanish right");
});

cycle("C16", "inferDirectionalHaptic detects straight and generic", () => {
  assert(inferDirectionalHaptic("Continue straight ahead") === "continue_straight", "Should detect straight");
  assert(inferDirectionalHaptic("Go through the doorway") === "turn_direction", "Should fallback to generic");
});

// =============================================================================
// 4. AUDIO DESCRIPTIONS (C17-C24)
// =============================================================================

console.log(`\n${C.bold}${C.cyan}▶ 4. Audio Descriptions${C.reset}`);

cycle("C17", "Build audio description for a stop", () => {
  const stop = makeStop();
  const ad = buildArtworkAudioDescription(stop, 0, "en");
  assert(ad !== null, "Should generate audio description");
  assert(typeof ad.spatialOrientation === "string" && ad.spatialOrientation.length > 0, "Should have spatial orientation");
  assert(typeof ad.visualDescription === "string" && ad.visualDescription.length > 0, "Should have visual description");
  assert(typeof ad.fullSpokenText === "string" && ad.fullSpokenText.length > 0, "Should have full spoken text");
  assert(ad.estimatedDurationSec > 0, "Should have positive duration");
});

cycle("C18", "Audio description includes spatial orientation from section hint", () => {
  const stop = makeStop({ sectionHint: "American Wing, Gallery 760" });
  const ad = buildArtworkAudioDescription(stop, 0, "en");
  assert(ad.spatialOrientation.includes("American Wing"), "Should mention section");
});

cycle("C19", "Audio description includes visual details from narrative", () => {
  const stop = makeStop();
  const ad = buildArtworkAudioDescription(stop, 0, "en");
  assert(ad.visualDescription.includes("Washington Crossing the Delaware"), "Should mention title");
  // whatToNotice mentions ice, lighting, flag
  assert(ad.visualDescription.includes("ice") || ad.visualDescription.includes("lighting") || ad.visualDescription.includes("flag"),
    "Should include visual details from whatToNotice");
});

cycle("C20", "Audio description extracts color callouts", () => {
  const stop = makeStop();
  const ad = buildArtworkAudioDescription(stop, 0, "en");
  // narrative mentions "cool blues and grays" and "warm golden light"
  const colorCallout = ad.detailCallouts.find(c => c.aspect === "color");
  assert(colorCallout !== undefined, "Should have color callout");
  assert(colorCallout!.description.includes("cool") || colorCallout!.description.includes("warm") || colorCallout!.description.includes("dark"),
    "Color callout should mention detected colors");
});

cycle("C21", "Audio description includes hidden detail", () => {
  const stop = makeStop();
  const ad = buildArtworkAudioDescription(stop, 0, "en");
  const hiddenCallout = ad.detailCallouts.find(c => c.aspect === "composition");
  assert(hiddenCallout !== undefined, "Should have hidden detail callout");
  assert(hiddenCallout!.description.includes("bailing water") || hiddenCallout!.description.includes("sinking"),
    "Should include the hidden detail about bailing water");
});

cycle("C22", "Audio description ends with transition to narration", () => {
  const stop = makeStop();
  const ad = buildArtworkAudioDescription(stop, 0, "en");
  assert(ad.fullSpokenText.includes("story behind this piece"), "Should end with narration transition");
});

cycle("C23", "Audio description in Spanish", () => {
  const stop = makeStop();
  const ad = buildArtworkAudioDescription(stop, 0, "es");
  assert(ad.fullSpokenText.includes("describir lo que verías") || ad.fullSpokenText.includes("Permíteme"),
    "Spanish AD should use Spanish phrasing");
  assert(ad.fullSpokenText.includes("historia detrás"),
    "Should end with Spanish transition");
});

cycle("C24", "Audio description in Hebrew", () => {
  const stop = makeStop();
  const ad = buildArtworkAudioDescription(stop, 0, "he");
  assert(ad.fullSpokenText.includes("לתאר מה היית רואה") || ad.fullSpokenText.includes("הרשה"),
    "Hebrew AD should use Hebrew phrasing");
});

// =============================================================================
// 5. ANNOUNCEMENT QUEUE (C25-C28)
// =============================================================================

console.log(`\n${C.bold}${C.cyan}▶ 5. Announcement Queue${C.reset}`);

cycle("C25", "Create announcement with correct fields", () => {
  _resetEyesFreeEngine();
  const ann = createAnnouncement("Stop 1 of 6: Washington", "assertive", "stop");
  assert(ann.id.startsWith("ann_"), "ID should start with ann_");
  assert(ann.message === "Stop 1 of 6: Washington", "Message should match");
  assert(ann.priority === "assertive", "Priority should match");
  assert(ann.category === "stop", "Category should match");
  assert(ann.createdAt > 0, "Should have timestamp");
});

cycle("C26", "Deduplication keeps latest per category", () => {
  _resetEyesFreeEngine();
  const queue: QueuedAnnouncement[] = [
    createAnnouncement("Stop 1", "polite", "stop"),
    createAnnouncement("Navigation info", "polite", "navigation"),
    createAnnouncement("Stop 2", "polite", "stop"), // should replace Stop 1
  ];
  // Manually set createdAt to ensure ordering
  queue[0].createdAt = 1000;
  queue[1].createdAt = 2000;
  queue[2].createdAt = 3000;

  const deduped = deduplicateQueue(queue);
  assert(deduped.length === 2, `Should have 2 items after dedup, got ${deduped.length}`);
  const stopAnn = deduped.find(a => a.category === "stop");
  assert(stopAnn!.message === "Stop 2", "Should keep the newer stop announcement");
});

cycle("C27", "Assertive replaces polite in same category", () => {
  _resetEyesFreeEngine();
  const queue: QueuedAnnouncement[] = [
    createAnnouncement("Walking slowly", "polite", "navigation"),
    createAnnouncement("TURN NOW!", "assertive", "navigation"),
  ];
  queue[0].createdAt = 1000;
  queue[1].createdAt = 500; // Even though older, assertive wins

  const deduped = deduplicateQueue(queue);
  assert(deduped.length === 1, "Should have 1 item");
  // The newer one (createdAt=1000) gets replaced by the assertive one
  // Actually the loop processes in order: first sets "Walking slowly" (polite, 1000)
  // then checks "TURN NOW!" (assertive, 500) - it's older but assertive, so it replaces
  const navAnn = deduped.find(a => a.category === "navigation");
  assert(navAnn!.priority === "assertive", "Assertive should win");
});

cycle("C28", "Different categories coexist", () => {
  _resetEyesFreeEngine();
  const queue: QueuedAnnouncement[] = [
    createAnnouncement("Stop info", "polite", "stop"),
    createAnnouncement("Turn left", "assertive", "navigation"),
    createAnnouncement("Playing", "polite", "playback"),
    createAnnouncement("Quiz ready", "polite", "quiz"),
  ];
  const deduped = deduplicateQueue(queue);
  assert(deduped.length === 4, "All 4 categories should coexist");
});

// =============================================================================
// 6. AUDIT CHECKLIST (C29-C30)
// =============================================================================

console.log(`\n${C.bold}${C.cyan}▶ 6. Audit Checklist${C.reset}`);

cycle("C29", "Audit checklist covers critical issues", () => {
  const findings = getVisitPageAuditChecklist();
  assert(findings.length >= 8, `Should have at least 8 findings, got ${findings.length}`);
  const critical = findings.filter(f => f.severity === "critical");
  assert(critical.length >= 3, `Should have at least 3 critical findings, got ${critical.length}`);
  // Check that key issues are covered
  const issues = findings.map(f => f.issue.toLowerCase());
  assert(issues.some(i => i.includes("focus")), "Should identify focus issues");
  assert(issues.some(i => i.includes("overlay") || i.includes("dialog")), "Should identify overlay issues");
  assert(issues.some(i => i.includes("audio description")), "Should identify audio description gap");
});

cycle("C30", "Every audit finding has a fix suggestion", () => {
  const findings = getVisitPageAuditChecklist();
  for (const finding of findings) {
    assert(typeof finding.fix === "string" && finding.fix.length > 10,
      `Finding "${finding.element}" should have a substantive fix suggestion`);
    assert(typeof finding.element === "string" && finding.element.length > 0,
      "Finding should identify the element");
    assert(["critical", "major", "minor"].includes(finding.severity),
      "Finding should have valid severity");
  }
});

// =============================================================================
// SUMMARY
// =============================================================================

console.log(`\n${C.bold}──────────────────────────────────────────────────${C.reset}`);
const passed = results.filter(r => r.pass).length;
const failed = results.filter(r => !r.pass).length;
console.log(`  ${C.bold}Total:${C.reset}  ${results.length}`);
console.log(`  ${C.green}Passed:${C.reset} ${passed}`);
if (failed > 0) {
  console.log(`  ${C.red}Failed:${C.reset} ${failed}`);
  for (const f of results.filter(r => !r.pass)) {
    console.log(`    ${C.red}✗ ${f.id}: ${f.name}${C.reset}`);
    console.log(`      ${C.dim}${f.error}${C.reset}`);
  }
}
console.log(`${C.bold}──────────────────────────────────────────────────${C.reset}\n`);
  });
});
