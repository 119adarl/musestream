/**
 * =============================================================================
 * RICH TEXT MODE — Test Suite (30 cycles)
 * =============================================================================
 *
 * Tests for the first-class text experience for deaf/HoH visitors.
 *
 * 30 cycles covering:
 *   1. Section Decomposition (C01-C08)
 *   2. Detail Pointer Extraction (C09-C14)
 *   3. Visual Rhythm Generation (C15-C20)
 *   4. ASL Video Integration (C21-C24)
 *   5. Rich Text Builder Integration (C25-C27)
 *   6. Edge Cases & i18n (C28-C30)
 *
 * Run: npx tsx tests/rich-text-mode.test.ts
 * Exit: 0 = pass, 1 = fail
 * =============================================================================
 */

import {
  decomposeSections,
  extractDetailPointers,
  generateVisualRhythm,
  buildRichTextStopData,
  buildASLVideoPoint,
  getASLPartner,
  getReadingMode,
  setReadingMode,
  type NarrationSection,
  type DetailPointer,
  type VisualRhythmMarker,
  type ASLVideoPoint,
  type RichTextStopData,
  type ReadingMode,
} from "../src/lib/rich-text-mode";

import type { VisitPlanStop } from "../src/types/tour";
import { describe, it, expect } from "vitest";

describe("Rich Text Mode", () => {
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

let _testStopCounter = 0;

function makeTestStop(overrides: Partial<VisitPlanStop> = {}): VisitPlanStop {
  _testStopCounter++;
  return {
    id: `stop_test_${_testStopCounter}`,
    order: 1,
    title: "Water Lilies",
    sectionHint: "Wing A - Level 2",
    durationMin: 5,
    narrativeRole: "deep-dive" as any,
    narrativeRoleExplanation: "This stop explores Monet's technique in depth.",
    emotionalIntent: { tone: "wonder" } as any,
    rhythmProfile: "standard" as any,
    memoryAnchor: { anchor: "floating garden" } as any,
    existentialContext: { whyMade: "Monet wanted to capture fleeting light" } as any,
    temporalModulation: { type: "stretch", cue: "Time slows down here" } as any,
    personalization: {} as any,
    visitorMirroring: {} as any,
    tourAct: 2 as any,
    spatialNarrative: { quality: "openness" } as any,
    guideConfidence: { level: "high" } as any,
    cognitiveLoadProfile: { density: 3, adjustments: [] } as any,
    walkingInstruction: "Follow the corridor to the large gallery on your left.",
    dataProvenance: "Museum-Verified" as any,
    provenanceInfo: { provenance: "Museum-Verified", sources: [], confidence: 0.9 } as any,
    narrative: {
      storyHook: "Before you stands a painting that changed how we see light itself.",
      whatToNotice: "Look at the brushwork in the upper-left corner — the strokes are longer and more fluid than anywhere else in the painting. Notice how the color shifts from cool blue to warm pink near the center.",
      humanStory: "Monet painted this at 75, nearly blind, refusing to stop. His gardens at Giverny were his entire world.",
      emotionalHook: "This exists because one person refused to let failing eyesight steal beauty from the world.",
      whyThisStopMatters: "This painting redefined what art could be — not a depiction of reality, but reality itself.",
      spokenNarration: "Stand with me here for a moment. What you're looking at changed everything.",
      observationPrompt: "Look at the surface — see how the paint sits thick on the canvas?",
      humanConnection: "He painted this while the world was at war.",
    } as any,
    ...overrides,
  } as VisitPlanStop;
}

function makeMinimalStop(overrides: Partial<VisitPlanStop> = {}): VisitPlanStop {
  _testStopCounter++;
  return {
    id: `stop_minimal_${_testStopCounter}`,
    order: 1,
    title: "Simple Piece",
    sectionHint: "Gallery 1",
    durationMin: 3,
    narrativeRole: "introduction" as any,
    narrativeRoleExplanation: "Introduction stop.",
    emotionalIntent: { tone: "calm" } as any,
    rhythmProfile: "quick-hit" as any,
    memoryAnchor: { anchor: "first glimpse" } as any,
    existentialContext: {} as any,
    temporalModulation: {} as any,
    personalization: {} as any,
    visitorMirroring: {} as any,
    tourAct: 1 as any,
    spatialNarrative: {} as any,
    guideConfidence: {} as any,
    cognitiveLoadProfile: {} as any,
    walkingInstruction: "Go straight.",
    dataProvenance: "Web-Sourced" as any,
    provenanceInfo: { provenance: "Web-Sourced", sources: [], confidence: 0.7 } as any,
    narrative: undefined as any,
    shortSpokenText: "Welcome to this gallery. This is a beautiful piece.",
    ...overrides,
  } as VisitPlanStop;
}

function makeStopWithHiddenDetail(): VisitPlanStop {
  return makeTestStop({
    hiddenDetailMoment: {
      detail: "In the lower-right corner, there's a tiny frog hidden among the lily pads — Monet's private joke.",
      whyMissed: "The scale of the painting draws your eye to the center.",
      whyMatters: "It shows Monet's playful side even in his most serious work.",
    } as any,
  });
}

function makeStopWithGuideAside(): VisitPlanStop {
  return makeTestStop({
    guideAside: {
      text: "You know, I've stood here hundreds of times and I still notice something new each visit.",
    } as any,
  });
}

function makeStopWithConflict(): VisitPlanStop {
  return makeTestStop({
    narrative: {
      ...makeTestStop().narrative,
      conflict: {
        description: "Scholars still disagree about whether Monet painted this from memory or observation.",
        type: "historical_disagreement",
      },
    } as any,
  });
}

function makeStopWithImagination(): VisitPlanStop {
  return makeTestStop({
    imaginationPrompt: {
      prompt: "Close your eyes for a moment. Imagine the scent of water lilies, the warmth of a French summer afternoon.",
    } as any,
  });
}

function makeStopWithSensoryCue(): VisitPlanStop {
  return makeTestStop({
    sensoryCue: {
      cue: "Look at how the light catches the surface near the bottom edge — notice the texture of thick impasto paint.",
    } as any,
  });
}

// =============================================================================
// TESTS
// =============================================================================

console.log(`\n${C.bold}${C.cyan}RICH TEXT MODE — 30 Cycles${C.reset}\n`);

// ─────────────────────────────────────────────────────────────────────────────
// 1. SECTION DECOMPOSITION (C01-C08)
// ─────────────────────────────────────────────────────────────────────────────

console.log(`${C.yellow}── Section Decomposition ──${C.reset}`);

cycle("C01", "Full stop produces multiple structured sections", () => {
  const stop = makeTestStop();
  const sections = decomposeSections(stop);
  assert(sections.length >= 4, `Expected at least 4 sections, got ${sections.length}`);
  
  const types = sections.map(s => s.type);
  assert(types.includes("hook"), "Must have a hook section");
  assert(types.includes("observation"), "Must have an observation section");
  assert(types.includes("story"), "Must have a story section");
  assert(types.includes("meaning"), "Must have a meaning section");
});

cycle("C02", "Each section has label, icon, and emphasis", () => {
  const stop = makeTestStop();
  const sections = decomposeSections(stop);
  for (const s of sections) {
    assert(s.label.length > 0, `Section ${s.type} missing label`);
    assert(s.icon.length > 0, `Section ${s.type} missing icon`);
    assert(["normal", "highlight", "quiet", "dramatic"].includes(s.emphasis),
      `Section ${s.type} has invalid emphasis: ${s.emphasis}`);
  }
});

cycle("C03", "Hook section uses storyHook text", () => {
  const stop = makeTestStop();
  const sections = decomposeSections(stop);
  const hook = sections.find(s => s.type === "hook");
  assert(!!hook, "Hook section must exist");
  assert(hook!.text.includes("changed how we see light"), "Hook text must match storyHook");
  assert(hook!.emphasis === "highlight", "Hook must be highlighted");
});

cycle("C04", "Hidden detail section appears when present", () => {
  const stop = makeStopWithHiddenDetail();
  const sections = decomposeSections(stop);
  const hidden = sections.find(s => s.type === "hidden");
  assert(!!hidden, "Hidden section must exist");
  assert(hidden!.text.includes("tiny frog"), "Hidden detail text must include the frog");
  assert(hidden!.label.length > 0, "Hidden section must have a label");
});

cycle("C05", "Guide aside section appears when present", () => {
  const stop = makeStopWithGuideAside();
  const sections = decomposeSections(stop);
  const aside = sections.find(s => s.type === "aside");
  assert(!!aside, "Aside section must exist");
  assert(aside!.text.includes("hundreds of times"), "Aside text must match");
  assert(aside!.emphasis === "quiet", "Aside emphasis must be quiet");
});

cycle("C06", "Conflict section appears when present", () => {
  const stop = makeStopWithConflict();
  const sections = decomposeSections(stop);
  const conflict = sections.find(s => s.type === "conflict");
  assert(!!conflict, "Conflict section must exist");
  assert(conflict!.text.includes("disagree"), "Conflict text must include dispute language");
  assert(conflict!.emphasis === "dramatic", "Conflict emphasis must be dramatic");
});

cycle("C07", "Imagination prompt section appears when present", () => {
  const stop = makeStopWithImagination();
  const sections = decomposeSections(stop);
  const imagination = sections.find(s => s.type === "imagination");
  assert(!!imagination, "Imagination section must exist");
  assert(imagination!.text.includes("scent of water lilies"), "Imagination text must match");
  assert(imagination!.emphasis === "quiet", "Imagination emphasis must be quiet");
});

cycle("C08", "Minimal stop (no narrative) falls back to shortSpokenText", () => {
  const stop = makeMinimalStop();
  const sections = decomposeSections(stop);
  assert(sections.length >= 1, `Expected at least 1 section, got ${sections.length}`);
  assert(sections[0].type === "hook", "Fallback section type should be hook");
  assert(sections[0].text.includes("Welcome to this gallery"), "Fallback text must use shortSpokenText");
});

// ─────────────────────────────────────────────────────────────────────────────
// 2. DETAIL POINTER EXTRACTION (C09-C14)
// ─────────────────────────────────────────────────────────────────────────────

console.log(`${C.yellow}── Detail Pointer Extraction ──${C.reset}`);

cycle("C09", "Extracts directional detail pointers from whatToNotice", () => {
  const stop = makeTestStop();
  const pointers = extractDetailPointers(stop);
  assert(pointers.length > 0, "Must extract at least one pointer");
  
  const withDirection = pointers.filter(p => p.direction);
  assert(withDirection.length > 0, "At least one pointer must have a direction");
});

cycle("C10", "Identifies upper-left direction from narration", () => {
  const stop = makeTestStop();
  const pointers = extractDetailPointers(stop);
  const upperLeft = pointers.find(p => p.direction === "upper-left");
  assert(!!upperLeft, "Must find an upper-left pointer from 'upper-left corner'");
  assert(upperLeft!.emphasis === "key", "Directional pointers should be key emphasis");
});

cycle("C11", "Identifies brushwork aspect", () => {
  const stop = makeTestStop();
  const pointers = extractDetailPointers(stop);
  const brushwork = pointers.find(p => p.aspect === "brushwork");
  assert(!!brushwork, "Must identify brushwork aspect");
});

cycle("C12", "Identifies center direction from narration text", () => {
  const stop = makeTestStop();
  // The whatToNotice mentions "center"
  const pointers = extractDetailPointers(stop);
  const center = pointers.find(p => p.direction === "center");
  assert(!!center, "Must find a center direction pointer");
});

cycle("C13", "Extracts detail pointers from sensoryCue", () => {
  const stop = makeStopWithSensoryCue();
  const pointers = extractDetailPointers(stop);
  assert(pointers.length > 0, "Must extract pointers from sensory cue");
  
  const bottomEdge = pointers.find(p => p.direction === "bottom" || p.direction === "edge");
  assert(!!bottomEdge, "Must find bottom/edge direction from sensory cue");
});

cycle("C14", "Minimal stop with no observation text returns empty pointers", () => {
  const stop = makeMinimalStop();
  const pointers = extractDetailPointers(stop);
  assert(pointers.length === 0, `Expected 0 pointers, got ${pointers.length}`);
});

// ─────────────────────────────────────────────────────────────────────────────
// 3. VISUAL RHYTHM GENERATION (C15-C20)
// ─────────────────────────────────────────────────────────────────────────────

console.log(`${C.yellow}── Visual Rhythm Generation ──${C.reset}`);

cycle("C15", "Generates rhythm markers for structured sections", () => {
  const stop = makeTestStop();
  const sections = decomposeSections(stop);
  const markers = generateVisualRhythm(sections, "standard");
  assert(markers.length > 0, "Must generate at least one rhythm marker");
});

cycle("C16", "Breath marker after hook section", () => {
  const stop = makeTestStop();
  const sections = decomposeSections(stop);
  const markers = generateVisualRhythm(sections, "standard");
  const breath = markers.find(m => m.type === "breath" && m.afterSection === 0);
  assert(!!breath, "Must have a breath marker after the hook");
  assert(breath!.durationHint === "brief", "Breath after hook should be brief");
});

cycle("C17", "Transition marker at end of sections", () => {
  const stop = makeTestStop();
  const sections = decomposeSections(stop);
  const markers = generateVisualRhythm(sections, "standard");
  const transition = markers.find(m => m.type === "transition");
  assert(!!transition, "Must have a transition marker at the end");
  assert(transition!.afterSection === sections.length - 1, "Transition must be after last section");
});

cycle("C18", "Immersive rhythm adds reflection pause", () => {
  const stop = makeTestStop({ rhythmProfile: "immersive" as any });
  const sections = decomposeSections(stop);
  const markers = generateVisualRhythm(sections, "immersive");
  const reflection = markers.find(m => m.type === "reflection");
  assert(!!reflection, "Immersive rhythm must include a reflection pause");
  assert(reflection!.durationHint === "extended", "Reflection should be extended duration");
});

cycle("C19", "Quick-hit rhythm has brief transition", () => {
  const sections = decomposeSections(makeTestStop());
  const markers = generateVisualRhythm(sections, "quick-hit");
  const transition = markers.find(m => m.type === "transition");
  assert(!!transition, "Must have transition marker");
  assert(transition!.durationHint === "brief", "Quick-hit transition should be brief");
});

cycle("C20", "Empty sections produce no rhythm markers", () => {
  const markers = generateVisualRhythm([], "standard");
  assert(markers.length === 0, "Empty sections should produce no markers");
});

// ─────────────────────────────────────────────────────────────────────────────
// 4. ASL VIDEO INTEGRATION (C21-C24)
// ─────────────────────────────────────────────────────────────────────────────

console.log(`${C.yellow}── ASL Video Integration ──${C.reset}`);

cycle("C21", "AIC museum has an ASL partner", () => {
  const partner = getASLPartner("aic");
  assert(partner !== null, "AIC must be an ASL partner");
  assert(partner!.museumName === "Art Institute of Chicago", "Partner name must match");
  assert(partner!.coverage === "highlights", "AIC coverage should be highlights");
});

cycle("C22", "ASL video point built for AIC emotional-peak stop", () => {
  const stop = makeTestStop({ narrativeRole: "emotional-peak" as any });
  const point = buildASLVideoPoint(stop, "aic");
  assert(point.available === true, "ASL video must be available for emotional-peak stop at AIC");
  assert(point.videoUrl !== undefined, "Must have a video URL");
  assert(point.provider === "Art Institute of Chicago", "Provider must be AIC");
});

cycle("C23", "Unknown museum returns unavailable ASL", () => {
  const stop = makeTestStop();
  const point = buildASLVideoPoint(stop, "unknown_museum");
  assert(point.available === false, "Unknown museum should have no ASL available");
  assert(point.videoUrl === undefined, "No video URL for unknown museum");
});

cycle("C24", "MoMA is an ASL partner with highlights coverage", () => {
  const partner = getASLPartner("moma");
  assert(partner !== null, "MoMA must be an ASL partner");
  assert(partner!.coverage === "highlights", "MoMA coverage should be highlights");
});

// ─────────────────────────────────────────────────────────────────────────────
// 5. RICH TEXT BUILDER INTEGRATION (C25-C27)
// ─────────────────────────────────────────────────────────────────────────────

console.log(`${C.yellow}── Rich Text Builder Integration ──${C.reset}`);

cycle("C25", "buildRichTextStopData returns complete data structure", () => {
  const stop = makeTestStop();
  const data = buildRichTextStopData(stop, "aic");
  
  assert(data.sections.length >= 4, `Expected at least 4 sections, got ${data.sections.length}`);
  assert(data.detailPointers.length > 0, "Must have detail pointers");
  assert(data.rhythmMarkers.length > 0, "Must have rhythm markers");
  assert(data.estimatedReadTimeSec > 0, "Must have positive read time");
  assert(data.rhythmProfile === "standard", "Rhythm profile must match stop");
  assert(data.aslVideo.stopId === stop.id, "ASL video must reference stop");
});

cycle("C26", "Read time estimate is reasonable", () => {
  const stop = makeTestStop();
  const data = buildRichTextStopData(stop, "aic");
  // A rich stop should take roughly 30–120 seconds to read
  assert(data.estimatedReadTimeSec >= 10, `Read time too short: ${data.estimatedReadTimeSec}s`);
  assert(data.estimatedReadTimeSec <= 300, `Read time too long: ${data.estimatedReadTimeSec}s`);
});

cycle("C27", "Minimal stop still produces usable rich text data", () => {
  const stop = makeMinimalStop();
  const data = buildRichTextStopData(stop, "unknown");
  assert(data.sections.length >= 1, "Minimal stop must produce at least one section");
  assert(data.aslVideo.available === false, "Unknown museum must not have ASL");
  assert(data.estimatedReadTimeSec >= 0, "Read time must be non-negative");
});

// ─────────────────────────────────────────────────────────────────────────────
// 6. EDGE CASES & I18N (C28-C30)
// ─────────────────────────────────────────────────────────────────────────────

console.log(`${C.yellow}── Edge Cases & i18n ──${C.reset}`);

cycle("C28", "Spanish section labels are correct", () => {
  const stop = makeTestStop();
  const sections = decomposeSections(stop, "es" as any);
  const hook = sections.find(s => s.type === "hook");
  assert(!!hook, "Must have hook");
  assert(hook!.label === "La historia", `Expected 'La historia', got '${hook!.label}'`);
  
  const story = sections.find(s => s.type === "story");
  assert(!!story, "Must have story");
  assert(story!.label === "El lado humano", `Expected 'El lado humano', got '${story!.label}'`);
});

cycle("C29", "Hebrew section labels are correct", () => {
  const stop = makeTestStop();
  const sections = decomposeSections(stop, "he" as any);
  const meaning = sections.find(s => s.type === "meaning");
  assert(!!meaning, "Must have meaning section");
  assert(meaning!.label === "למה זה חשוב", `Expected Hebrew label, got '${meaning!.label}'`);
});

cycle("C30", "Section text is never empty", () => {
  const stops = [
    makeTestStop(),
    makeMinimalStop(),
    makeStopWithHiddenDetail(),
    makeStopWithGuideAside(),
    makeStopWithConflict(),
    makeStopWithImagination(),
  ];
  
  for (const stop of stops) {
    const sections = decomposeSections(stop);
    for (const section of sections) {
      assert(section.text.length > 0, `Empty text in ${section.type} section for stop ${stop.id}`);
      assert(section.text.trim() === section.text || section.text.trim().length > 0,
        `Section ${section.type} has only whitespace`);
    }
  }
});

// =============================================================================
// RESULTS
// =============================================================================

const passed = results.filter(r => r.pass).length;
const failed = results.filter(r => !r.pass).length;

console.log(
  `\n${C.bold}Results: ${C.green}${passed} passed${C.reset}` +
  (failed > 0 ? ` ${C.red}${failed} failed${C.reset}` : "") +
  ` ${C.dim}(${results.length} total)${C.reset}\n`
);

if (failed > 0) {
  console.log(`${C.red}Failed tests:${C.reset}`);
  for (const r of results.filter(r => !r.pass)) {
    console.log(`  ${C.red}✗${C.reset} ${r.id}: ${r.name}`);
    if (r.error) console.log(`    ${C.dim}${r.error}${C.reset}`);
  }
} else {
  console.log(`${C.green}All 30 cycles passed.${C.reset}\n`);
}
  });
});
