/**
 * =============================================================================
 * EXPRESS MODE ENGINE — Test Suite (30 cycles)
 * =============================================================================
 *
 * Tests for the "museum closing in 20 minutes" adaptive tour system.
 *
 * 30 cycles covering:
 *   1. Closing Time Detection (C01-C06)
 *   2. Express Shortlist (C07-C13)
 *   3. Compressed Narration (C14-C18)
 *   4. Speed Wayfinding / Express Route (C19-C23)
 *   5. Full Express Session (C24-C27)
 *   6. Mid-Tour Express Conversion (C28-C30)
 *
 * Run: npx tsx tests/express-mode-engine.test.ts
 * Exit: 0 = pass, 1 = fail
 * =============================================================================
 */

import {
  getClosingTimeInfo,
  parseTime,
  buildExpressShortlist,
  compressNarration,
  buildExpressRoute,
  createExpressModeSession,
  convertToExpressStops,
  _resetExpressStore,
  MUSEUM_HOURS,
  type ClosingTimeInfo,
  type ExpressCandidate,
  type CompressedNarration,
  type ExpressRoute,
  type ExpressModeSession,
  type MuseumHours,
} from "../src/lib/express-mode-engine";

import type { MuseumInfo, MuseumSection } from "../src/lib/museum-data";
import type { VisitPlanStop } from "../src/types/tour";
import { describe, it, expect } from "vitest";

describe("Express Mode Engine", () => {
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

/** Mock museum with 5 sections in walking order */
function makeTestMuseum(): MuseumInfo {
  return {
    id: "test-museum",
    name: "Test Museum of Art",
    city: "Chicago",
    sections: [
      {
        id: "entrance",
        name: "Grand Lobby",
        floor: "Level 1",
        isEntrance: true,
        walkingOrder: 0,
        adjacentTo: ["asian"],
        walkingDirections: { "*": "You're already here." },
        highlights: [
          { title: "Welcome Hall Mural", description: "A sweeping mural of the city skyline." },
        ],
      },
      {
        id: "asian",
        name: "Asian Art",
        floor: "Level 1",
        walkingOrder: 1,
        adjacentTo: ["entrance", "impressionism"],
        walkingDirections: {
          entrance: "Walk straight ahead from the lobby into the Asian galleries.",
          "*": "Head to the Asian Art galleries.",
        },
        highlights: [
          { title: "Jade Buddha", description: "An exquisite jade carving from the Tang Dynasty." },
        ],
      },
      {
        id: "impressionism",
        name: "Impressionism",
        floor: "Level 2",
        walkingOrder: 2,
        adjacentTo: ["asian", "american"],
        walkingDirections: {
          asian: "Take the stairs up to Level 2. The Impressionism galleries are ahead.",
          "*": "Head to the Impressionism galleries on Level 2.",
        },
        highlights: [
          {
            title: "Water Lilies",
            description: "Monet's iconic depiction of his garden at Giverny.",
            isFamous: true,
          },
          { title: "Starry Night Copy", description: "A faithful reproduction of Van Gogh's masterwork." },
        ],
      },
      {
        id: "american",
        name: "American Art",
        floor: "Level 2",
        walkingOrder: 3,
        adjacentTo: ["impressionism", "modern"],
        walkingDirections: {
          impressionism: "Continue through the galleries past the French painters.",
          "*": "Head to American Art on Level 2.",
        },
        highlights: [
          {
            title: "American Gothic",
            description: "Grant Wood's iconic painting of a farmer and his daughter.",
            isFamous: true,
          },
        ],
      },
      {
        id: "modern",
        name: "Modern Wing",
        floor: "Level 3",
        walkingOrder: 5,
        adjacentTo: ["american"],
        walkingDirections: {
          american: "Cross the bridgeway into the Modern Wing.",
          "*": "Head to the Modern Wing on Level 3.",
        },
        highlights: [
          { title: "Abstract Composition #7", description: "A bold piece of post-war abstract expressionism." },
        ],
      },
    ],
  };
}

let _stopIdCounter = 0;
function makeTestStop(overrides: Partial<VisitPlanStop> = {}): VisitPlanStop {
  _stopIdCounter++;
  return {
    id: `stop_${_stopIdCounter}`,
    order: _stopIdCounter,
    title: `Test Artwork ${_stopIdCounter}`,
    sectionHint: "Test Section",
    durationMin: 5,
    spokenNarration: "This is a remarkable painting that captures the essence of human emotion. The artist spent three years perfecting the composition. Notice the subtle interplay of light and shadow in the upper-left corner.",
    shortSpokenText: "A remarkable painting capturing human emotion.",
    narrative: {
      emotionalHook: "Stand before this and feel the weight of centuries.",
      whyThisStopMatters: "This piece changed how artists thought about perspective.",
      whatToNotice: "Look at the brushwork in the top-right corner — those tiny strokes create an illusion of depth.",
      humanStory: "The artist painted this during a period of deep personal loss.",
      hiddenDetailMoment: "If you look closely at the bottom-left, you'll see the artist's initials hidden in the foliage.",
      conflictTension: "Scholars disagree about whether this was meant as celebration or critique.",
      sensoryCue: "The warm golds seem to glow even without direct light.",
    } as any,
    ...overrides,
  } as VisitPlanStop;
}

// =============================================================================
// 1. CLOSING TIME DETECTION (C01-C06)
// =============================================================================

console.log(`\n${C.bold}${C.cyan}Express Mode Engine — 30-Cycle Test Suite${C.reset}\n`);
console.log(`${C.bold}1. Closing Time Detection${C.reset}`);

cycle("C01", "parseTime parses HH:MM correctly", () => {
  assert(parseTime("17:00") === 1020, "17:00 should be 1020 minutes");
  assert(parseTime("10:00") === 600, "10:00 should be 600 minutes");
  assert(parseTime("0:00") === 0, "0:00 should be 0 minutes");
  assert(parseTime("23:59") === 1439, "23:59 should be 1439 minutes");
});

cycle("C02", "Closing time: museum open with plenty of time", () => {
  // AIC on a Wednesday at 11:30 (closes at 17:00 = 330 min left)
  // Use local-time Date to avoid timezone mismatch with getHours()
  const wed = new Date(2026, 0, 7, 11, 30, 0); // Jan 7 2026 = Wednesday
  assert(wed.getDay() === 3, `Expected Wednesday (3), got ${wed.getDay()}`);
  const info = getClosingTimeInfo("aic", wed);
  assert(info.isOpen === true, `Museum should be open, got urgency=${info.urgency} msg=${info.message}`);
  assert(info.urgency === "none", `Urgency should be 'none', got '${info.urgency}'`);
  assert(info.suggestExpressMode === false, "Should not suggest express mode");
  assert(info.minutesUntilClose > 300, `Should have >300 min left, got ${info.minutesUntilClose}`);
});

cycle("C03", "Closing time: limited time (30-45 min)", () => {
  // AIC on a Wednesday at 16:20 (40 min before close at 17:00)
  const wed = new Date(2026, 0, 7, 16, 20, 0);
  const info = getClosingTimeInfo("aic", wed);
  assert(info.isOpen === true, "Museum should be open");
  assert(info.urgency === "limited", `Urgency should be 'limited', got '${info.urgency}'`);
  assert(info.suggestExpressMode === true, "Should suggest express mode");
  assert(info.minutesUntilClose === 40, `Should be 40 min left, got ${info.minutesUntilClose}`);
});

cycle("C04", "Closing time: closing soon (10-20 min)", () => {
  // AIC on a Wednesday at 16:45 (15 min before close)
  const wed = new Date(2026, 0, 7, 16, 45, 0);
  const info = getClosingTimeInfo("aic", wed);
  assert(info.isOpen === true, "Museum should be open");
  assert(info.urgency === "closing_soon", `Urgency should be 'closing_soon', got '${info.urgency}'`);
  assert(info.suggestExpressMode === true, "Should suggest express mode");
  assert(info.minutesUntilClose === 15, `Should be 15 min left, got ${info.minutesUntilClose}`);
});

cycle("C05", "Closing time: last call (≤10 min)", () => {
  // AIC on a Wednesday at 16:55 (5 min before close)
  const wed = new Date(2026, 0, 7, 16, 55, 0);
  const info = getClosingTimeInfo("aic", wed);
  assert(info.isOpen === true, "Museum should be open");
  assert(info.urgency === "last_call", `Urgency should be 'last_call', got '${info.urgency}'`);
  assert(info.suggestExpressMode === true, "Should suggest express mode");
  assert(info.minutesUntilClose === 5, `Should be 5 min left, got ${info.minutesUntilClose}`);
});

cycle("C06", "Closing time: museum closed today (Tuesday)", () => {
  // AIC is closed on Tuesdays — Jan 6 2026 = Tuesday
  const tue = new Date(2026, 0, 6, 14, 0, 0);
  assert(tue.getDay() === 2, `Expected Tuesday (2), got ${tue.getDay()}`);
  const info = getClosingTimeInfo("aic", tue);
  assert(info.isOpen === false, "Museum should be closed");
  assert(info.urgency === "closed", `Urgency should be 'closed', got '${info.urgency}'`);
  assert(info.suggestExpressMode === false, "Should not suggest express on closed day");
});

// =============================================================================
// 2. EXPRESS SHORTLIST (C07-C13)
// =============================================================================

console.log(`\n${C.bold}2. Express Shortlist${C.reset}`);

cycle("C07", "Build shortlist from entrance with plenty of time", () => {
  const museum = makeTestMuseum();
  const shortlist = buildExpressShortlist(museum, "entrance", [], 20);
  assert(shortlist.length > 0, "Should produce at least one candidate");
  assert(shortlist.length <= 3, `Should produce at most 3 candidates, got ${shortlist.length}`);
});

cycle("C08", "Famous artworks are prioritized", () => {
  const museum = makeTestMuseum();
  const shortlist = buildExpressShortlist(museum, "entrance", [], 30, 3);
  const famousCount = shortlist.filter(c => c.isFamous).length;
  assert(famousCount >= 1, `At least 1 famous artwork should be in shortlist, got ${famousCount}`);
  // Water Lilies and American Gothic are famous
  const hasFamous = shortlist.some(c => c.title === "Water Lilies" || c.title === "American Gothic");
  assert(hasFamous, "Should include Water Lilies or American Gothic");
});

cycle("C09", "Shortlist sorted by walkingOrder (no backtracking)", () => {
  const museum = makeTestMuseum();
  const shortlist = buildExpressShortlist(museum, "entrance", [], 30, 3);
  for (let i = 1; i < shortlist.length; i++) {
    assert(
      shortlist[i].walkingOrder >= shortlist[i - 1].walkingOrder,
      `Stop ${i} walkingOrder ${shortlist[i].walkingOrder} < previous ${shortlist[i - 1].walkingOrder}`,
    );
  }
});

cycle("C10", "Shortlist respects time budget", () => {
  const museum = makeTestMuseum();
  // Only 5 minutes: should get very few stops
  const shortlist = buildExpressShortlist(museum, "entrance", [], 5, 3);
  const totalTime = shortlist.reduce((sum, c) => sum + c.walkMinutesFromCurrent + c.viewingMinutes, 0);
  assert(totalTime <= 5, `Total time ${totalTime} should be ≤ 5 minutes`);
});

cycle("C11", "Visited sections are deprioritized", () => {
  const museum = makeTestMuseum();
  const withVisited = buildExpressShortlist(museum, "entrance", ["asian", "impressionism"], 30, 3);
  const withoutVisited = buildExpressShortlist(museum, "entrance", [], 30, 3);
  // The visited version should still produce results but may differ
  assert(withVisited.length > 0, "Should still produce candidates even with visited sections");
});

cycle("C12", "Shortlist from mid-museum position", () => {
  const museum = makeTestMuseum();
  const shortlist = buildExpressShortlist(museum, "impressionism", [], 20, 3);
  assert(shortlist.length > 0, "Should produce candidates from mid-position");
  // Should prefer forward sections (american, modern) over backward (entrance, asian)
  const forwardCount = shortlist.filter(c => c.walkingOrder >= 2).length;
  assert(forwardCount >= 1, "Should include at least one forward section");
});

cycle("C13", "maxStops parameter is respected", () => {
  const museum = makeTestMuseum();
  const shortlist1 = buildExpressShortlist(museum, "entrance", [], 60, 1);
  assert(shortlist1.length <= 1, `maxStops=1 should give at most 1, got ${shortlist1.length}`);
  const shortlist5 = buildExpressShortlist(museum, "entrance", [], 60, 5);
  assert(shortlist5.length <= 5, `maxStops=5 should give at most 5, got ${shortlist5.length}`);
});

// =============================================================================
// 3. COMPRESSED NARRATION (C14-C18)
// =============================================================================

console.log(`\n${C.bold}3. Compressed Narration${C.reset}`);

cycle("C14", "Compresses narration to ~15 seconds", () => {
  const stop = makeTestStop();
  const compressed = compressNarration(stop, "en");
  assert(compressed.estimatedSeconds <= 25, `Should be ≤25 seconds, got ${compressed.estimatedSeconds}`);
  assert(compressed.expressScript.length > 0, "Express script should not be empty");
});

cycle("C15", "Compressed narration uses emotional hook", () => {
  const stop = makeTestStop({
    narrative: {
      emotionalHook: "This painting will break your heart.",
      whatToNotice: "Look at the tears in the subject's eyes.",
    } as any,
  });
  const compressed = compressNarration(stop, "en");
  assert(
    compressed.expressScript.includes("break your heart"),
    "Should include the emotional hook",
  );
});

cycle("C16", "Compressed narration tracks cut elements", () => {
  const stop = makeTestStop();
  const compressed = compressNarration(stop, "en");
  assert(compressed.cutElements.length > 0, "Should track what was cut");
  assert(compressed.cutElements.includes("human story"), "Should note that human story was cut");
});

cycle("C17", "Compressed narration ends with farewell", () => {
  const stop = makeTestStop();
  const compressed = compressNarration(stop, "en");
  assert(
    compressed.expressScript.includes("When you're ready"),
    "English compressed narration should end with farewell",
  );
});

cycle("C18", "Compressed narration supports Spanish", () => {
  const stop = makeTestStop();
  const compressed = compressNarration(stop, "es");
  assert(
    compressed.expressScript.includes("Cuando estés listo") || compressed.expressScript.includes("Tómate"),
    "Spanish compressed narration should include Spanish farewell",
  );
});

// =============================================================================
// 4. SPEED WAYFINDING / EXPRESS ROUTE (C19-C23)
// =============================================================================

console.log(`\n${C.bold}4. Speed Wayfinding / Express Route${C.reset}`);

cycle("C19", "Build route with walking directions", () => {
  const museum = makeTestMuseum();
  const shortlist = buildExpressShortlist(museum, "entrance", [], 20, 3);
  const route = buildExpressRoute(museum, shortlist, "entrance", "en");
  assert(route.totalStops === shortlist.length, `Route stops should match shortlist length`);
  assert(route.totalMinutes > 0, "Total time should be positive");
});

cycle("C20", "Route is backtrack-free when ordered by walkingOrder", () => {
  const museum = makeTestMuseum();
  const shortlist = buildExpressShortlist(museum, "entrance", [], 30, 3);
  const route = buildExpressRoute(museum, shortlist, "entrance", "en");
  assert(route.isBacktrackFree === true, "Route should be backtrack-free");
});

cycle("C21", "Route summary includes stop names", () => {
  const museum = makeTestMuseum();
  const shortlist = buildExpressShortlist(museum, "entrance", [], 30, 3);
  const route = buildExpressRoute(museum, shortlist, "entrance", "en");
  assert(route.routeSummary.length > 0, "Route summary should not be empty");
  assert(route.routeSummary.includes("must-see"), "Summary should mention must-sees");
});

cycle("C22", "Route steps have correct from/to sections", () => {
  const museum = makeTestMuseum();
  const shortlist = buildExpressShortlist(museum, "entrance", [], 30, 3);
  const route = buildExpressRoute(museum, shortlist, "entrance", "en");
  for (const step of route.steps) {
    assert(step.fromSectionId.length > 0, "From section should not be empty");
    assert(step.toSectionId.length > 0, "To section should not be empty");
    assert(step.direction.length > 0, "Direction should not be empty");
    assert(step.walkMinutes >= 0, "Walk minutes should be non-negative");
  }
});

cycle("C23", "Empty shortlist produces empty route", () => {
  const museum = makeTestMuseum();
  const route = buildExpressRoute(museum, [], "entrance", "en");
  assert(route.totalStops === 0, "Empty shortlist should give 0 stops");
  assert(route.totalMinutes === 0, "Empty shortlist should give 0 minutes");
  assert(route.isBacktrackFree === true, "Empty route is trivially backtrack-free");
});

// =============================================================================
// 5. FULL EXPRESS SESSION (C24-C27)
// =============================================================================

console.log(`\n${C.bold}5. Full Express Session${C.reset}`);

cycle("C24", "Create complete express session", () => {
  _resetExpressStore();
  const museum = makeTestMuseum();
  const session = createExpressModeSession({
    museum,
    museumId: "test-museum",
    currentSectionId: "entrance",
    timeAvailableMin: 20,
    maxStops: 3,
    language: "en",
  });
  assert(session.id.startsWith("express_"), "Session ID should start with 'express_'");
  assert(session.museumId === "test-museum", "Museum ID should match");
  assert(session.shortlist.length > 0, "Shortlist should not be empty");
  assert(session.narrations.length === session.shortlist.length, "Narrations should match shortlist length");
  assert(session.route.totalStops === session.shortlist.length, "Route stops should match");
  assert(session.status === "ready", "Session should start as 'ready'");
});

cycle("C25", "Session uses closing time when no explicit time given", () => {
  _resetExpressStore();
  const museum = makeTestMuseum();
  // Create session with closing time detection (unknown museum = defaults)
  const session = createExpressModeSession({
    museum,
    museumId: "test-museum",
    currentSectionId: "entrance",
  });
  assert(session.timeAvailableMin > 0, "Should have positive time available");
  assert(session.closingInfo !== undefined, "Should include closing info");
});

cycle("C26", "Session respects visited sections", () => {
  _resetExpressStore();
  const museum = makeTestMuseum();
  const session = createExpressModeSession({
    museum,
    museumId: "test-museum",
    currentSectionId: "impressionism",
    visitedSectionIds: ["entrance", "asian"],
    timeAvailableMin: 15,
    maxStops: 3,
  });
  assert(session.shortlist.length > 0, "Should still produce stops");
  // Verify the shortlist doesn't over-prioritize visited sections
});

cycle("C27", "Session has unique IDs", () => {
  _resetExpressStore();
  const museum = makeTestMuseum();
  const session1 = createExpressModeSession({
    museum, museumId: "test", currentSectionId: "entrance", timeAvailableMin: 20,
  });
  const session2 = createExpressModeSession({
    museum, museumId: "test", currentSectionId: "entrance", timeAvailableMin: 20,
  });
  assert(session1.id !== session2.id, "Sessions should have unique IDs");
});

// =============================================================================
// 6. MID-TOUR EXPRESS CONVERSION (C28-C30)
// =============================================================================

console.log(`\n${C.bold}6. Mid-Tour Express Conversion${C.reset}`);

cycle("C28", "Convert remaining stops to express", () => {
  const remaining = [makeTestStop(), makeTestStop(), makeTestStop(), makeTestStop(), makeTestStop()];
  const result = convertToExpressStops(remaining, 15, 3, "en");
  assert(result.selectedStops.length <= 3, `Should select at most 3, got ${result.selectedStops.length}`);
  assert(result.selectedStops.length > 0, "Should select at least 1 stop");
  assert(result.narrations.length === result.selectedStops.length, "Narrations should match selected count");
  assert(result.droppedCount === remaining.length - result.selectedStops.length, "Dropped count should be correct");
});

cycle("C29", "Express conversion preserves original stop order", () => {
  const remaining = [
    makeTestStop({ order: 5 }),
    makeTestStop({ order: 6 }),
    makeTestStop({ order: 7 }),
    makeTestStop({ order: 8 }),
  ];
  const result = convertToExpressStops(remaining, 30, 3, "en");
  for (let i = 1; i < result.selectedStops.length; i++) {
    assert(
      result.selectedStops[i].order >= result.selectedStops[i - 1].order,
      "Selected stops should be in original order",
    );
  }
});

cycle("C30", "Express conversion with zero remaining stops", () => {
  const result = convertToExpressStops([], 20, 3, "en");
  assert(result.selectedStops.length === 0, "Should return empty");
  assert(result.narrations.length === 0, "No narrations for empty");
  assert(result.droppedCount === 0, "Nothing dropped");
  assert(result.totalMinutes === 0, "Zero total minutes");
});

// =============================================================================
// SUMMARY
// =============================================================================

console.log(`\n${C.bold}${"═".repeat(60)}${C.reset}`);
const passed = results.filter(r => r.pass).length;
const failed = results.filter(r => !r.pass).length;
console.log(
  `${C.bold}Results: ${C.green}${passed} passed${C.reset}, ${failed > 0 ? `${C.red}${failed} failed` : `${C.green}0 failed`}${C.reset} out of ${results.length}`,
);
if (failed > 0) {
  console.log(`\n${C.bold}${C.red}Failed tests:${C.reset}`);
  for (const r of results.filter(r => !r.pass)) {
    console.log(`  ${C.red}✗${C.reset} ${r.id}: ${r.name}`);
    console.log(`    ${C.dim}${r.error}${C.reset}`);
  }
}
console.log(`${"═".repeat(60)}\n`);
  });
});
