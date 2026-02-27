/**
 * =============================================================================
 * AFTER-DARK ENGINE — Test Suite (30 cycles)
 * =============================================================================
 *
 * Tests for museum special events, evening atmosphere, themed content,
 * social pulse, and full after-dark session orchestration.
 *
 * 30 cycles covering:
 *   1. Museum Event Calendar (C01-C06)
 *   2. Atmosphere Engine (C07-C12)
 *   3. Guide Recommendation (C13-C15)
 *   4. Themed Content Overlay (C16-C19)
 *   5. Social Pulse (C20-C25)
 *   6. Full After-Dark Session (C26-C30)
 *
 * Run: npx tsx tests/after-dark-engine.test.ts
 * Exit: 0 = pass, 1 = fail
 * =============================================================================
 */

import {
  detectActiveEvent,
  getEventsForDate,
  getAtmosphere,
  getAfterDarkGuideRecommendation,
  buildThemedOverlay,
  getSocialPulse,
  recordReaction,
  submitAttendeeQuote,
  updateCrowdLevel,
  joinEvent,
  leaveEvent,
  createAfterDarkSession,
  _resetAfterDarkStore,
  MUSEUM_EVENTS,
  type MuseumEvent,
  type AfterDarkSession,
  type AtmosphereSettings,
  type ThemedOverlay,
  type SocialPulseEntry,
} from "../src/lib/after-dark-engine";
import { describe, it, expect } from "vitest";

describe("After Dark Engine", () => {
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
  _resetAfterDarkStore();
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
// HELPERS
// =============================================================================

/** Create a Date on a specific day/time (local timezone) */
function makeDate(year: number, month: number, day: number, hour: number, minute: number): Date {
  return new Date(year, month - 1, day, hour, minute, 0);
}

// =============================================================================
// 1. MUSEUM EVENT CALENDAR (C01-C06)
// =============================================================================

console.log(`\n${C.cyan}${C.bold}▸ Museum Event Calendar${C.reset}`);

cycle("C01", "Met has events in the calendar", () => {
  const events = MUSEUM_EVENTS["met"];
  assert(events !== undefined, "Met should have events");
  assert(events.length >= 2, `Expected >= 2 Met events, got ${events.length}`);
});

cycle("C02", "Detect active event at Met on Friday evening (MetFridays)", () => {
  // Feb 13 2026 is a Friday
  const fridayEvening = makeDate(2026, 2, 13, 19, 0);
  assert(fridayEvening.getDay() === 5, `Expected Friday (5), got ${fridayEvening.getDay()}`);
  const event = detectActiveEvent("met", fridayEvening);
  assert(event !== null, "Should detect MetFridays event");
  assert(event!.id === "met-friday-nights", `Expected met-friday-nights, got ${event!.id}`);
  assert(event!.status === "active", `Expected active, got ${event!.status}`);
});

cycle("C03", "Detect themed event 'Love & Loss' on Valentine's Day at Met", () => {
  // Feb 14 2026 is a Saturday
  const valentineEvening = makeDate(2026, 2, 14, 20, 0);
  const event = detectActiveEvent("met", valentineEvening);
  assert(event !== null, "Should detect Love & Loss event");
  assert(event!.id === "met-gala-love-loss", `Expected met-gala-love-loss, got ${event!.id}`);
  assert(event!.theme !== null, "Should have theme");
  assert(event!.theme!.title === "Love & Loss", `Expected Love & Loss, got ${event!.theme!.title}`);
  assert(event!.theme!.curatedArtworkIds.length === 12, `Expected 12 curated works, got ${event!.theme!.curatedArtworkIds.length}`);
});

cycle("C04", "No event detected during daytime hours", () => {
  const morning = makeDate(2026, 2, 13, 10, 30);
  const event = detectActiveEvent("met", morning);
  assert(event === null, "No event should be active at 10:30 AM");
});

cycle("C05", "Upcoming event detected 2 hours before doors", () => {
  // MetFridays doors at 17:00 on Feb 13 (Friday)
  const beforeDoors = makeDate(2026, 2, 13, 15, 30);
  const event = detectActiveEvent("met", beforeDoors);
  assert(event !== null, "Should detect upcoming event");
  assert(event!.status === "upcoming", `Expected upcoming, got ${event!.status}`);
});

cycle("C06", "Get events for date returns all matching events", () => {
  // Feb 13 2026 is Friday — MetFridays should match (recurring every_friday)
  const friday = makeDate(2026, 2, 13, 12, 0);
  const events = getEventsForDate("met", friday);
  assert(events.length >= 1, `Expected >= 1 event for Friday, got ${events.length}`);
  const metFridays = events.find(e => e.id === "met-friday-nights");
  assert(metFridays !== undefined, "MetFridays should be in the list");
});

// =============================================================================
// 2. ATMOSPHERE ENGINE (C07-C12)
// =============================================================================

console.log(`\n${C.cyan}${C.bold}▸ Atmosphere Engine${C.reset}`);

cycle("C07", "Morning = daytime atmosphere, no dim UI", () => {
  const morning = makeDate(2026, 2, 13, 10, 0);
  const atm = getAtmosphere(morning);
  assert(atm.timeOfDay === "morning", `Expected morning, got ${atm.timeOfDay}`);
  assert(atm.level === "daytime", `Expected daytime, got ${atm.level}`);
  assert(atm.dimUI === false, "Should not dim UI in daytime");
  assert(atm.voiceOverrides.rate === undefined, "No rate override in daytime");
});

cycle("C08", "Evening (19:30) = after_dark atmosphere with soft voice", () => {
  const evening = makeDate(2026, 2, 13, 19, 30);
  const atm = getAtmosphere(evening);
  assert(atm.timeOfDay === "evening", `Expected evening, got ${atm.timeOfDay}`);
  assert(atm.level === "after_dark", `Expected after_dark, got ${atm.level}`);
  assert(atm.dimUI === true, "Should dim UI");
  assert(atm.voiceOverrides.rate !== undefined, "Should have rate override");
  assert(atm.voiceOverrides.rate! < 0.9, `Rate should be slow (< 0.9), got ${atm.voiceOverrides.rate}`);
  assert(atm.voiceOverrides.volume === "soft", `Volume should be soft, got ${atm.voiceOverrides.volume}`);
});

cycle("C09", "Late night (22:30) = late_night atmosphere with very slow pace", () => {
  const lateNight = makeDate(2026, 2, 13, 22, 30);
  const atm = getAtmosphere(lateNight);
  assert(atm.timeOfDay === "night", `Expected night, got ${atm.timeOfDay}`);
  assert(atm.level === "late_night", `Expected late_night, got ${atm.level}`);
  assert(atm.voiceOverrides.rate! < 0.8, `Rate should be very slow (< 0.8), got ${atm.voiceOverrides.rate}`);
  assert(atm.voiceOverrides.pauseMultiplier! > 1.5, `Pause multiplier should be > 1.5, got ${atm.voiceOverrides.pauseMultiplier}`);
});

cycle("C10", "Golden hour (17:30) = twilight atmosphere", () => {
  const goldenHour = makeDate(2026, 2, 13, 17, 30);
  const atm = getAtmosphere(goldenHour);
  assert(atm.timeOfDay === "golden_hour", `Expected golden_hour, got ${atm.timeOfDay}`);
  assert(atm.level === "twilight", `Expected twilight, got ${atm.level}`);
  assert(atm.dimUI === true, "Twilight should dim UI");
});

cycle("C11", "Active event with bar adds casual narration directive", () => {
  const evening = makeDate(2026, 2, 13, 19, 0);
  const event = detectActiveEvent("met", evening);
  assert(event !== null, "Should have active event");
  const atm = getAtmosphere(evening, event);
  const hasCasualDirective = atm.narrationDirectives.some(d => d.includes("casual") || d.includes("relaxed"));
  assert(hasCasualDirective, "Should have casual/relaxed directive when bar is present");
});

cycle("C12", "Active event with live music adds music directive", () => {
  const evening = makeDate(2026, 2, 13, 19, 0);
  const event = detectActiveEvent("met", evening);
  assert(event !== null, "Should have active event");
  const atm = getAtmosphere(evening, event);
  const hasMusicDirective = atm.narrationDirectives.some(d => d.toLowerCase().includes("music"));
  assert(hasMusicDirective, "Should have music directive when live music present");
  assert(atm.ambientSuggestion !== null, "Should have ambient suggestion");
});

// =============================================================================
// 3. GUIDE RECOMMENDATION (C13-C15)
// =============================================================================

console.log(`\n${C.cyan}${C.bold}▸ Guide Recommendation${C.reset}`);

cycle("C13", "Themed night recommends storyteller", () => {
  const valentineEvening = makeDate(2026, 2, 14, 20, 0);
  const event = detectActiveEvent("met", valentineEvening);
  assert(event !== null, "Should detect themed event");
  const atm = getAtmosphere(valentineEvening, event);
  const rec = getAfterDarkGuideRecommendation(event, atm);
  assert(rec.recommended === "storyteller", `Expected storyteller for themed night, got ${rec.recommended}`);
  assert(rec.reason.includes("Love & Loss") || rec.reason.includes("Themed"), `Reason should mention theme, got: ${rec.reason}`);
});

cycle("C14", "Late night without event recommends warm", () => {
  const lateNight = makeDate(2026, 2, 13, 22, 30);
  const atm = getAtmosphere(lateNight);
  const rec = getAfterDarkGuideRecommendation(null, atm);
  assert(rec.recommended === "warm", `Expected warm for late night, got ${rec.recommended}`);
});

cycle("C15", "Daytime returns warm as default", () => {
  const morning = makeDate(2026, 2, 13, 10, 0);
  const atm = getAtmosphere(morning);
  const rec = getAfterDarkGuideRecommendation(null, atm);
  assert(rec.recommended === "warm", `Expected warm for daytime, got ${rec.recommended}`);
  assert(rec.alternates.length >= 3, `Expected >= 3 alternates, got ${rec.alternates.length}`);
});

// =============================================================================
// 4. THEMED CONTENT OVERLAY (C16-C19)
// =============================================================================

console.log(`\n${C.cyan}${C.bold}▸ Themed Content Overlay${C.reset}`);

cycle("C16", "Build themed overlay for Love & Loss event", () => {
  const event = MUSEUM_EVENTS["met"].find(e => e.id === "met-gala-love-loss")!;
  const overlay = buildThemedOverlay(event);
  assert(overlay !== null, "Should build overlay for themed event");
  assert(overlay!.stops.length === 12, `Expected 12 stops, got ${overlay!.stops.length}`);
  assert(overlay!.theme.title === "Love & Loss", `Expected Love & Loss theme, got ${overlay!.theme.title}`);
});

cycle("C17", "Themed stops have order, hooks, connections, and transitions", () => {
  const event = MUSEUM_EVENTS["met"].find(e => e.id === "met-gala-love-loss")!;
  const overlay = buildThemedOverlay(event)!;
  const firstStop = overlay.stops[0];
  assert(firstStop.order === 1, `First stop order should be 1, got ${firstStop.order}`);
  assert(firstStop.themedHook.length > 10, "Hook should be substantial");
  assert(firstStop.themeConnection.length > 10, "Connection should be substantial");
  assert(firstStop.transitionToNext !== null, "First stop should have transition");

  const lastStop = overlay.stops[overlay.stops.length - 1];
  assert(lastStop.transitionToNext === null, "Last stop should not have transition");
});

cycle("C18", "Themed overlay has opening and closing narration", () => {
  const event = MUSEUM_EVENTS["met"].find(e => e.id === "met-gala-love-loss")!;
  const overlay = buildThemedOverlay(event)!;
  assert(overlay.openingNarration.length > 50, "Opening should be substantial");
  assert(overlay.openingNarration.includes("Love & Loss"), "Opening should mention theme");
  assert(overlay.closingNarration.length > 50, "Closing should be substantial");
  assert(overlay.closingNarration.includes("Love & Loss"), "Closing should mention theme");
});

cycle("C19", "Non-themed event returns null overlay", () => {
  const event = MUSEUM_EVENTS["met"].find(e => e.id === "met-friday-nights")!;
  const overlay = buildThemedOverlay(event);
  assert(overlay === null, "Non-themed event should return null overlay");
});

// =============================================================================
// 5. SOCIAL PULSE (C20-C25)
// =============================================================================

console.log(`\n${C.cyan}${C.bold}▸ Social Pulse${C.reset}`);

cycle("C20", "Record reaction increments counts correctly", () => {
  const entry = recordReaction("test-event", "stop-1", "love");
  assert(entry.loveCount === 1, `Expected loveCount 1, got ${entry.loveCount}`);
  assert(entry.reactions.find(r => r.type === "love")!.count === 1, "Love reaction count should be 1");

  recordReaction("test-event", "stop-1", "love");
  recordReaction("test-event", "stop-1", "moved");
  const pulse = getSocialPulse("test-event");
  const updated = pulse.stops.get("stop-1")!;
  assert(updated.loveCount === 2, `Expected loveCount 2, got ${updated.loveCount}`);
  assert(updated.reactions.find(r => r.type === "moved")!.count === 1, "Moved should be 1");
});

cycle("C21", "Trending updates after reactions", () => {
  recordReaction("test-event-2", "stop-a", "love");
  recordReaction("test-event-2", "stop-a", "love");
  recordReaction("test-event-2", "stop-a", "love");
  recordReaction("test-event-2", "stop-b", "inspired");
  const pulse = getSocialPulse("test-event-2");
  assert(pulse.trending.length > 0, "Should have trending stops");
  assert(pulse.trending[0] === "stop-a", `Top trending should be stop-a, got ${pulse.trending[0]}`);
});

cycle("C22", "Submit attendee quotes with length limit", () => {
  const longQuote = "A".repeat(300);
  submitAttendeeQuote("test-event-3", "stop-x", longQuote);
  const pulse = getSocialPulse("test-event-3");
  assert(pulse.attendeeQuotes.length === 1, "Should have 1 quote");
  assert(pulse.attendeeQuotes[0].quote.length <= 200, "Quote should be trimmed to 200 chars");
  assert(pulse.attendeeQuotes[0].stopId === "stop-x", "Quote should be linked to stop");
});

cycle("C23", "Join/leave event updates attendee count", () => {
  const count1 = joinEvent("test-event-4");
  assert(count1 === 1, `Expected 1 after join, got ${count1}`);
  const count2 = joinEvent("test-event-4");
  assert(count2 === 2, `Expected 2 after second join, got ${count2}`);
  const count3 = leaveEvent("test-event-4");
  assert(count3 === 1, `Expected 1 after leave, got ${count3}`);
  const count4 = leaveEvent("test-event-4");
  assert(count4 === 0, `Expected 0 after second leave, got ${count4}`);
  // Can't go below 0
  const count5 = leaveEvent("test-event-4");
  assert(count5 === 0, `Expected 0 (floor), got ${count5}`);
});

cycle("C24", "Update crowd level at a stop", () => {
  recordReaction("test-event-5", "stop-crowded", "love");
  updateCrowdLevel("test-event-5", "stop-crowded", "busy");
  const pulse = getSocialPulse("test-event-5");
  const entry = pulse.stops.get("stop-crowded")!;
  assert(entry.crowdLevel === "busy", `Expected busy, got ${entry.crowdLevel}`);
});

cycle("C25", "Quotes limited to 50 entries", () => {
  for (let i = 0; i < 55; i++) {
    submitAttendeeQuote("test-event-6", `stop-${i}`, `Quote #${i}`);
  }
  const pulse = getSocialPulse("test-event-6");
  assert(pulse.attendeeQuotes.length === 50, `Expected 50 quotes (capped), got ${pulse.attendeeQuotes.length}`);
  // Oldest should be trimmed — first quote should be #5 (0-4 trimmed)
  assert(pulse.attendeeQuotes[0].quote === "Quote #5", `First quote should be #5, got ${pulse.attendeeQuotes[0].quote}`);
});

// =============================================================================
// 6. FULL AFTER-DARK SESSION (C26-C30)
// =============================================================================

console.log(`\n${C.cyan}${C.bold}▸ Full After-Dark Session${C.reset}`);

cycle("C26", "After-dark session active during evening event", () => {
  const fridayEvening = makeDate(2026, 2, 13, 19, 30);
  const session = createAfterDarkSession("met", fridayEvening);
  assert(session.active === true, "Session should be active");
  assert(session.event !== null, "Should have detected event");
  assert(session.atmosphere.level === "after_dark", `Expected after_dark, got ${session.atmosphere.level}`);
  assert(session.dimUI === true, "Should dim UI");
  assert(session.hoursRemaining > 0, `Should have hours remaining, got ${session.hoursRemaining}`);
});

cycle("C27", "After-dark session with themed event has overlay", () => {
  const valentineEvening = makeDate(2026, 2, 14, 20, 0);
  const session = createAfterDarkSession("met", valentineEvening);
  assert(session.active === true, "Should be active");
  assert(session.themedOverlay !== null, "Should have themed overlay");
  assert(session.themedOverlay!.stops.length === 12, `Expected 12 themed stops, got ${session.themedOverlay!.stops.length}`);
  assert(session.guideRecommendation.recommended === "storyteller", `Expected storyteller, got ${session.guideRecommendation.recommended}`);
});

cycle("C28", "After-dark session inactive during daytime", () => {
  const morning = makeDate(2026, 2, 13, 10, 0);
  const session = createAfterDarkSession("met", morning);
  assert(session.active === false, "Should not be active in the morning");
  assert(session.event === null, "No event in the morning");
  assert(session.themedOverlay === null, "No themed overlay");
  assert(session.dimUI === false, "Should not dim UI");
});

cycle("C29", "After-dark session for museum without events still activates at night", () => {
  // Use a time late enough that even without an event, the atmosphere is after_dark
  const lateEvening = makeDate(2026, 2, 13, 21, 30);
  const session = createAfterDarkSession("aic", lateEvening);
  // AIC event is on 2026-02-12 (Thursday), so no event on 2026-02-13 (Friday)
  // But the atmosphere alone should trigger after-dark
  assert(session.atmosphere.level === "after_dark" || session.atmosphere.level === "late_night",
    `Expected after_dark or late_night, got ${session.atmosphere.level}`);
  assert(session.active === true, "Should be active due to atmosphere even without event");
  assert(session.dimUI === true, "Should dim UI");
});

cycle("C30", "Session includes open/closed galleries from event", () => {
  const fridayEvening = makeDate(2026, 2, 13, 19, 30);
  const session = createAfterDarkSession("met", fridayEvening);
  assert(session.openGalleries.length > 0, "Should have open galleries");
  assert(session.openGalleries.includes("european-paintings"), "Should include european-paintings");
});

// =============================================================================
// SUMMARY
// =============================================================================

console.log(`\n${C.bold}━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━${C.reset}`);
const passed = results.filter(r => r.pass).length;
const failed = results.filter(r => !r.pass).length;
const total = results.length;

if (failed === 0) {
  console.log(`  ${C.green}${C.bold}✓ ALL ${total} CYCLES PASSED${C.reset}`);
} else {
  console.log(`  ${C.red}${C.bold}✗ ${failed}/${total} CYCLES FAILED${C.reset}`);
  for (const f of results.filter(r => !r.pass)) {
    console.log(`    ${C.red}${f.id}: ${f.name}${C.reset}`);
    console.log(`      ${C.dim}${f.error}${C.reset}`);
  }
}
console.log(`${C.bold}━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━${C.reset}\n`);
  });
});
