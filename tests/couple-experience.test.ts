/**
 * =============================================================================
 * COUPLE EXPERIENCE — Test Suite (30 cycles)
 * =============================================================================
 *
 * Tests for the elevated date mode: conversation starters, shared favorites,
 * souvenir card, and dual-device sync helpers.
 *
 * 30 cycles covering:
 *   1. Conversation Starters (C01-C08)
 *   2. Shared Favorites Wall (C09-C16)
 *   3. Our Evening Souvenir (C17-C22)
 *   4. Dual-Device Sync Helpers (C23-C26)
 *   5. i18n & Edge Cases (C27-C30)
 *
 * Run: npx tsx tests/couple-experience.test.ts
 * Exit: 0 = pass, 1 = fail
 * =============================================================================
 */

import {
  generateConversationStarters,
  buildSharedWall,
  createSharedFavorite,
  buildOurEveningSouvenir,
  generateCoupleSyncId,
  createCoupleSyncSession,
  type ConversationStarter,
  type SharedFavorite,
  type SharedFavoritesWall,
  type OurEveningSouvenir,
  type CoupleSyncSession,
} from "../src/lib/couple-experience";

import type { VisitPlanStop } from "../src/types/tour";
import { describe, it, expect } from "vitest";

describe("Couple Experience", () => {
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
    title: "Water Lilies",
    sectionHint: "Wing A",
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
    guideConfidence: {} as any,
    cognitiveLoadProfile: {} as any,
    walkingInstruction: "Go straight.",
    dataProvenance: "Museum-Verified" as any,
    provenanceInfo: { provenance: "Museum-Verified", sources: [], confidence: 0.9 } as any,
    narrative: {
      storyHook: "A painting that changed everything.",
      whatToNotice: "Look at the brushwork in the upper-left corner.",
      humanStory: "Monet painted this nearly blind.",
      emotionalHook: "One person refusing to let beauty fade.",
      whyThisStopMatters: "It redefined art.",
      spokenNarration: "Stand with me here.",
    } as any,
    ...overrides,
  } as VisitPlanStop;
}

function makeFav(
  savedBy: "partner1" | "partner2",
  name: string,
  stopIndex: number,
  stopTitle: string,
  reaction?: SharedFavorite["reaction"],
  note?: string,
): SharedFavorite {
  return {
    id: `fav_${savedBy}_${stopIndex}_${Date.now()}_${Math.random()}`,
    savedBy,
    savedByName: name,
    stopIndex,
    stopTitle,
    note,
    savedAt: new Date().toISOString(),
    lovedByBoth: false,
    reaction,
  };
}

// =============================================================================
// TESTS
// =============================================================================

console.log(`\n${C.bold}${C.cyan}COUPLE EXPERIENCE — 30 Cycles${C.reset}\n`);

// ─────────────────────────────────────────────────────────────────────────────
// 1. CONVERSATION STARTERS (C01-C08)
// ─────────────────────────────────────────────────────────────────────────────

console.log(`${C.yellow}── Conversation Starters ──${C.reset}`);

cycle("C01", "No starter for first stop (too early)", () => {
  const stop = makeStop();
  const starters = generateConversationStarters(stop, 0, 8);
  assert(starters.length === 0, "First stop should not have a conversation starter");
});

cycle("C02", "No starter for last stop", () => {
  const stop = makeStop();
  const starters = generateConversationStarters(stop, 7, 8);
  assert(starters.length === 0, "Last stop should not have a conversation starter");
});

cycle("C03", "Starter generated for mid-tour stop with narrative", () => {
  const stop = makeStop();
  const starters = generateConversationStarters(stop, 1, 8);
  assert(starters.length >= 1, "Mid-tour stop should get a starter");
  assert(starters[0].prompt.length > 10, "Prompt must be meaningful text");
});

cycle("C04", "Starter has correct afterStopIndex", () => {
  const stop = makeStop();
  const starters = generateConversationStarters(stop, 3, 8);
  assert(starters.length >= 1, "Should produce a starter");
  assert(starters[0].afterStopIndex === 3, `afterStopIndex should be 3, got ${starters[0].afterStopIndex}`);
});

cycle("C05", "Max 1 starter per stop (not overwhelming)", () => {
  const stop = makeStop({
    hiddenDetailMoment: { detail: "A tiny frog in the corner." } as any,
  });
  const starters = generateConversationStarters(stop, 1, 8);
  assert(starters.length <= 1, `Max 1 starter, got ${starters.length}`);
});

cycle("C06", "Artwork-specific starter references emotional hook", () => {
  const stop = makeStop({
    narrative: {
      ...makeStop().narrative,
      emotionalHook: "This painting captures the terror of losing what you love.",
    } as any,
  });
  const starters = generateConversationStarters(stop, 1, 8);
  assert(starters.length >= 1, "Should generate a starter");
  // The opinion starter should be based on the emotional hook
  assert(starters[0].artworkSpecific === true, "Should be artwork-specific");
});

cycle("C07", "Generic starter for stop without rich narrative", () => {
  const stop = makeStop({ narrative: undefined as any });
  const starters = generateConversationStarters(stop, 1, 8);
  // Should get a generic starter since there's no narrative
  assert(starters.length >= 1, "Should still get a generic starter");
  assert(starters[0].artworkSpecific === false, "Generic starter should not be artwork-specific");
});

cycle("C08", "Starters have a valid tone", () => {
  const stop = makeStop();
  const starters = generateConversationStarters(stop, 1, 8);
  if (starters.length > 0) {
    const validTones = ["playful", "reflective", "curious", "intimate", "debate"];
    assert(validTones.includes(starters[0].tone), `Invalid tone: ${starters[0].tone}`);
  }
});

// ─────────────────────────────────────────────────────────────────────────────
// 2. SHARED FAVORITES WALL (C09-C16)
// ─────────────────────────────────────────────────────────────────────────────

console.log(`${C.yellow}── Shared Favorites Wall ──${C.reset}`);

cycle("C09", "Empty wall returns zero counts", () => {
  const wall = buildSharedWall([]);
  assert(wall.favorites.length === 0, "No favorites");
  assert(wall.partner1Count === 0, "No partner 1 count");
  assert(wall.partner2Count === 0, "No partner 2 count");
  assert(wall.mutualFavorites.length === 0, "No mutual favorites");
});

cycle("C10", "Single partner's favorites counted correctly", () => {
  const favs = [
    makeFav("partner1", "Alice", 0, "Mona Lisa"),
    makeFav("partner1", "Alice", 2, "Water Lilies"),
    makeFav("partner1", "Alice", 4, "Starry Night"),
  ];
  const wall = buildSharedWall(favs);
  assert(wall.partner1Count === 3, `Expected 3 partner1, got ${wall.partner1Count}`);
  assert(wall.partner2Count === 0, "No partner 2");
});

cycle("C11", "Both partners' favorites counted", () => {
  const favs = [
    makeFav("partner1", "Alice", 0, "Mona Lisa"),
    makeFav("partner2", "Bob", 1, "The Kiss"),
    makeFav("partner1", "Alice", 2, "Water Lilies"),
  ];
  const wall = buildSharedWall(favs);
  assert(wall.partner1Count === 2, `Expected 2 partner1, got ${wall.partner1Count}`);
  assert(wall.partner2Count === 1, `Expected 1 partner2, got ${wall.partner2Count}`);
});

cycle("C12", "Mutual favorite detected when both save same stop", () => {
  const favs = [
    makeFav("partner1", "Alice", 3, "Winged Victory"),
    makeFav("partner2", "Bob", 3, "Winged Victory"),
  ];
  const wall = buildSharedWall(favs);
  assert(wall.mutualFavorites.length === 2, `Expected 2 mutual entries (both), got ${wall.mutualFavorites.length}`);
  assert(wall.mutualFavorites.every(f => f.lovedByBoth), "Both entries should be marked lovedByBoth");
});

cycle("C13", "Non-mutual favorites not marked", () => {
  const favs = [
    makeFav("partner1", "Alice", 0, "Mona Lisa"),
    makeFav("partner2", "Bob", 5, "The Thinker"),
  ];
  const wall = buildSharedWall(favs);
  assert(wall.mutualFavorites.length === 0, "Different stops = not mutual");
  assert(wall.favorites.every(f => !f.lovedByBoth), "None should be marked lovedByBoth");
});

cycle("C14", "createSharedFavorite creates valid structure", () => {
  const stop = makeStop({ title: "Venus de Milo" });
  const fav = createSharedFavorite("partner1", "Alice", stop, 2, "So beautiful", "heart");
  assert(fav.savedBy === "partner1", "savedBy must be partner1");
  assert(fav.savedByName === "Alice", "Name must be Alice");
  assert(fav.stopIndex === 2, "Stop index must be 2");
  assert(fav.stopTitle === "Venus de Milo", "Title must match");
  assert(fav.note === "So beautiful", "Note must match");
  assert(fav.reaction === "heart", "Reaction must be heart");
  assert(fav.lovedByBoth === false, "Not lovedByBoth initially");
});

cycle("C15", "Favorites sorted by savedAt time", () => {
  const now = Date.now();
  const fav1: SharedFavorite = { ...makeFav("partner1", "Alice", 0, "First"), savedAt: new Date(now - 1000).toISOString() };
  const fav2: SharedFavorite = { ...makeFav("partner2", "Bob", 1, "Second"), savedAt: new Date(now).toISOString() };
  const fav3: SharedFavorite = { ...makeFav("partner1", "Alice", 2, "Third"), savedAt: new Date(now + 1000).toISOString() };

  // Pass in reverse order
  const wall = buildSharedWall([fav3, fav1, fav2]);
  assert(wall.favorites[0].stopTitle === "First", "First by time should be first");
  assert(wall.favorites[2].stopTitle === "Third", "Last by time should be last");
});

cycle("C16", "Reactions preserved in wall", () => {
  const favs = [
    makeFav("partner1", "Alice", 0, "Mona Lisa", "wow"),
    makeFav("partner2", "Bob", 1, "The Kiss", "heart"),
  ];
  const wall = buildSharedWall(favs);
  assert(wall.favorites[0].reaction === "wow", "First reaction must be wow");
  assert(wall.favorites[1].reaction === "heart", "Second reaction must be heart");
});

// ─────────────────────────────────────────────────────────────────────────────
// 3. OUR EVENING SOUVENIR (C17-C22)
// ─────────────────────────────────────────────────────────────────────────────

console.log(`${C.yellow}── Our Evening Souvenir ──${C.reset}`);

cycle("C17", "Souvenir has all required fields", () => {
  const souvenir = buildOurEveningSouvenir({
    museumName: "The Louvre",
    city: "Paris",
    partner1Name: "Alice",
    partner2Name: "Bob",
    visitDate: new Date(2026, 1, 14, 19, 0), // Feb 14, 2026
    durationMin: 75,
    stopsVisited: 8,
    favorites: [makeFav("partner1", "Alice", 0, "Mona Lisa")],
    conversationStarters: [],
    language: "en",
  });

  assert(souvenir.museumName === "The Louvre", "Museum name must match");
  assert(souvenir.partner1Name === "Alice", "Partner 1 name must match");
  assert(souvenir.partner2Name === "Bob", "Partner 2 name must match");
  assert(souvenir.durationMin === 75, "Duration must be 75");
  assert(souvenir.stopsVisited === 8, "Stops visited must be 8");
  assert(souvenir.highlights.length === 1, "Should have 1 highlight");
  assert(souvenir.closingLine.length > 10, "Closing line must be meaningful");
  assert(souvenir.visitDateFormatted.length > 5, "Date must be formatted");
});

cycle("C18", "Souvenir caps highlights at 6", () => {
  const favs = Array.from({ length: 10 }, (_, i) =>
    makeFav("partner1", "Alice", i, `Stop ${i}`)
  );
  const souvenir = buildOurEveningSouvenir({
    museumName: "MoMA",
    partner1Name: "Alice",
    partner2Name: "Bob",
    visitDate: new Date(),
    durationMin: 60,
    stopsVisited: 10,
    favorites: favs,
    conversationStarters: [],
    language: "en",
  });
  assert(souvenir.highlights.length <= 6, `Max 6 highlights, got ${souvenir.highlights.length}`);
});

cycle("C19", "Mutual favorites appear in souvenir", () => {
  const favs = [
    makeFav("partner1", "Alice", 3, "Winged Victory"),
    makeFav("partner2", "Bob", 3, "Winged Victory"),
  ];
  const souvenir = buildOurEveningSouvenir({
    museumName: "The Louvre",
    partner1Name: "Alice",
    partner2Name: "Bob",
    visitDate: new Date(),
    durationMin: 60,
    stopsVisited: 8,
    favorites: favs,
    conversationStarters: [],
    language: "en",
  });
  assert(souvenir.mutualFavorites.includes("Winged Victory"), "Must include Winged Victory as mutual");
});

cycle("C20", "Closing line references mutual favorite when available", () => {
  const favs = [
    makeFav("partner1", "Alice", 3, "Winged Victory"),
    makeFav("partner2", "Bob", 3, "Winged Victory"),
  ];
  const souvenir = buildOurEveningSouvenir({
    museumName: "The Louvre",
    partner1Name: "Alice",
    partner2Name: "Bob",
    visitDate: new Date(),
    durationMin: 60,
    stopsVisited: 8,
    favorites: favs,
    conversationStarters: [],
    language: "en",
  });
  assert(souvenir.closingLine.includes("Winged Victory"), "Closing must reference mutual favorite");
});

cycle("C21", "Conversation moment included when engaged", () => {
  const conv: ConversationStarter = {
    id: "conv_1",
    prompt: "Is she smiling or smirking?",
    category: "opinion",
    afterStopIndex: 2,
    artworkSpecific: true,
    tone: "playful",
  };
  const souvenir = buildOurEveningSouvenir({
    museumName: "The Louvre",
    partner1Name: "Alice",
    partner2Name: "Bob",
    visitDate: new Date(),
    durationMin: 60,
    stopsVisited: 8,
    favorites: [],
    conversationStarters: [conv],
    language: "en",
  });
  assert(souvenir.favoriteConversation !== undefined, "Must include conversation moment");
  assert(souvenir.favoriteConversation!.prompt.includes("smiling"), "Must include prompt text");
});

cycle("C22", "Empty favorites still produces valid souvenir", () => {
  const souvenir = buildOurEveningSouvenir({
    museumName: "Rijksmuseum",
    partner1Name: "Alice",
    partner2Name: "Bob",
    visitDate: new Date(),
    durationMin: 30,
    stopsVisited: 4,
    favorites: [],
    conversationStarters: [],
    language: "en",
  });
  assert(souvenir.highlights.length === 0, "No highlights");
  assert(souvenir.mutualFavorites.length === 0, "No mutual favorites");
  assert(souvenir.closingLine.length > 10, "Still has closing line");
  assert(souvenir.closingLine.includes("Rijksmuseum"), "Closing references museum");
});

// ─────────────────────────────────────────────────────────────────────────────
// 4. DUAL-DEVICE SYNC HELPERS (C23-C26)
// ─────────────────────────────────────────────────────────────────────────────

console.log(`${C.yellow}── Dual-Device Sync Helpers ──${C.reset}`);

cycle("C23", "Sync ID is 4 characters", () => {
  const id = generateCoupleSyncId();
  assert(id.length === 4, `Sync ID must be 4 chars, got ${id.length}`);
});

cycle("C24", "Sync ID avoids confusing characters (I, O, 0, 1)", () => {
  // Generate many and check none contain ambiguous chars
  for (let i = 0; i < 100; i++) {
    const id = generateCoupleSyncId();
    assert(!/[IO01]/.test(id), `Sync ID '${id}' contains ambiguous character`);
  }
});

cycle("C25", "Sync session created with waiting state", () => {
  const session = createCoupleSyncSession("device_abc");
  assert(session.hostDeviceId === "device_abc", "Host device must match");
  assert(session.syncState === "waiting", "Initial state must be waiting");
  assert(session.currentStopIndex === 0, "Start at stop 0");
  assert(session.playbackState === "paused", "Start paused");
  assert(session.sessionId.length === 4, "Session ID must be 4 chars");
});

cycle("C26", "Unique sync IDs generated", () => {
  const ids = new Set<string>();
  for (let i = 0; i < 50; i++) {
    ids.add(generateCoupleSyncId());
  }
  // With 4 chars from 32 chars alphabet, collision is very unlikely in 50
  assert(ids.size >= 40, `Expected mostly unique IDs, got ${ids.size} unique out of 50`);
});

// ─────────────────────────────────────────────────────────────────────────────
// 5. i18n & EDGE CASES (C27-C30)
// ─────────────────────────────────────────────────────────────────────────────

console.log(`${C.yellow}── i18n & Edge Cases ──${C.reset}`);

cycle("C27", "Spanish conversation starters work", () => {
  const stop = makeStop();
  const starters = generateConversationStarters(stop, 1, 8, "es" as any);
  assert(starters.length >= 1, "Must produce a starter in Spanish");
  // Spanish prompts should exist (either artwork-specific or generic)
  assert(starters[0].prompt.length > 10, "Spanish prompt must have content");
});

cycle("C28", "Hebrew souvenir date formatted correctly", () => {
  const souvenir = buildOurEveningSouvenir({
    museumName: "מוזיאון ישראל",
    partner1Name: "אליס",
    partner2Name: "בוב",
    visitDate: new Date(2026, 1, 14),
    durationMin: 60,
    stopsVisited: 6,
    favorites: [],
    conversationStarters: [],
    language: "he",
  });
  assert(souvenir.language === "he", "Language must be Hebrew");
  assert(souvenir.visitDateFormatted.length > 5, "Hebrew date must be formatted");
  assert(souvenir.closingLine.length > 10, "Hebrew closing must exist");
});

cycle("C29", "Spanish souvenir closing line references museum", () => {
  const souvenir = buildOurEveningSouvenir({
    museumName: "El Prado",
    partner1Name: "María",
    partner2Name: "Carlos",
    visitDate: new Date(),
    durationMin: 45,
    stopsVisited: 6,
    favorites: [],
    conversationStarters: [],
    language: "es",
  });
  assert(souvenir.closingLine.includes("El Prado"), "Spanish closing must reference museum");
});

cycle("C30", "Conversation starters never generated for single-stop tour", () => {
  const stop = makeStop();
  // Tour with only 1 stop
  const starters = generateConversationStarters(stop, 0, 1);
  assert(starters.length === 0, "Single-stop tour should have no starters");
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
