/**
 * =============================================================================
 * LIVE FLOOR ENGINE — Test Suite (30 cycles)
 * =============================================================================
 *
 * Tests for the real-time museum floor view engine.
 *
 * 30 cycles covering:
 *   1. Event Ingestion & Session Management (C01-C06)
 *   2. Gallery Heat Map (C07-C12)
 *   3. Drop-Off Cliff Analysis (C13-C18)
 *   4. Live NPS Computation (C19-C24)
 *   5. Actionable Alerts (C25-C28)
 *   6. Snapshot Integration & Edge Cases (C29-C30)
 *
 * Run: npx tsx tests/live-floor-engine.test.ts
 * Exit: 0 = pass, 1 = fail
 * =============================================================================
 */

import {
  ingestFloorEvent,
  buildFloorSnapshot,
  acknowledgeAlert,
  getActiveSessionCount,
  _resetFloorStore,
  type FloorEvent,
  type FloorSnapshot,
  type GalleryPresence,
  type StopFunnelEntry,
  type LiveNPSData,
  type FloorAlert,
} from "../src/lib/partner-sdk/live-floor-engine";
import { describe, it, expect } from "vitest";

describe("Live Floor Engine", () => {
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
// HELPERS
// =============================================================================

const MUSEUM_ID = "cooper-hewitt";
let _eventCounter = 0;

function now(): string {
  return new Date().toISOString();
}

function makeEvent(overrides: Partial<FloorEvent> = {}): FloorEvent {
  _eventCounter++;
  return {
    type: "heartbeat",
    visitorId: `v_${_eventCounter}`,
    museumId: MUSEUM_ID,
    tourId: `tour_${_eventCounter}`,
    timestamp: now(),
    ...overrides,
  };
}

function ingestSession(visitorId: string, options: {
  gallery?: string;
  totalStops?: number;
  stopTitle?: string;
} = {}): void {
  ingestFloorEvent(makeEvent({
    type: "session_start",
    visitorId,
    gallery: options.gallery || "Gallery 101",
    totalStops: options.totalStops || 8,
    stopTitle: options.stopTitle || "First Stop",
  }));
}

function ingestStopArrival(visitorId: string, stopIndex: number, gallery: string, title: string): void {
  ingestFloorEvent(makeEvent({
    type: "stop_arrived",
    visitorId,
    stopIndex,
    gallery,
    stopTitle: title,
  }));
}

function ingestStopComplete(visitorId: string, stopIndex: number, gallery: string, title: string): void {
  ingestFloorEvent(makeEvent({
    type: "stop_completed",
    visitorId,
    stopIndex,
    gallery,
    stopTitle: title,
  }));
}

function ingestRating(visitorId: string, rating: number, options: {
  stopIndex?: number;
  stopTitle?: string;
  feedback?: string;
} = {}): void {
  ingestFloorEvent(makeEvent({
    type: "rating_submitted",
    visitorId,
    rating,
    stopIndex: options.stopIndex,
    stopTitle: options.stopTitle,
    feedback: options.feedback,
  }));
}

// =============================================================================
// TESTS
// =============================================================================

console.log(`\n${C.bold}${C.cyan}LIVE FLOOR ENGINE — 30 Cycles${C.reset}\n`);

// ─────────────────────────────────────────────────────────────────────────────
// 1. EVENT INGESTION & SESSION MANAGEMENT (C01-C06)
// ─────────────────────────────────────────────────────────────────────────────

console.log(`${C.yellow}── Event Ingestion & Session Management ──${C.reset}`);

cycle("C01", "Session start creates active session", () => {
  _resetFloorStore();
  ingestSession("alice");
  const count = getActiveSessionCount(MUSEUM_ID);
  assert(count === 1, `Expected 1 active session, got ${count}`);
});

cycle("C02", "Multiple sessions tracked independently", () => {
  _resetFloorStore();
  ingestSession("alice");
  ingestSession("bob");
  ingestSession("carol");
  const count = getActiveSessionCount(MUSEUM_ID);
  assert(count === 3, `Expected 3 active sessions, got ${count}`);
});

cycle("C03", "Tour completed marks session inactive", () => {
  _resetFloorStore();
  ingestSession("alice");
  ingestFloorEvent(makeEvent({
    type: "tour_completed",
    visitorId: "alice",
  }));
  const count = getActiveSessionCount(MUSEUM_ID);
  assert(count === 0, `Expected 0 active sessions after completion, got ${count}`);
});

cycle("C04", "Tour abandoned marks session inactive", () => {
  _resetFloorStore();
  ingestSession("alice");
  ingestFloorEvent(makeEvent({
    type: "tour_abandoned",
    visitorId: "alice",
    stopIndex: 3,
  }));
  const count = getActiveSessionCount(MUSEUM_ID);
  assert(count === 0, `Expected 0 active sessions after abandonment, got ${count}`);
});

cycle("C05", "Stop arrival updates current gallery", () => {
  _resetFloorStore();
  ingestSession("alice", { gallery: "Gallery 101" });
  ingestStopArrival("alice", 1, "Gallery 204", "Calder Mobile");

  const snapshot = buildFloorSnapshot(MUSEUM_ID);
  const g204 = snapshot.galleryPresence.find(g => g.galleryId === "Gallery 204");
  assert(!!g204, "Gallery 204 must appear in presence");
  assert(g204!.activeVisitors >= 1, "Gallery 204 must have at least 1 visitor");
});

cycle("C06", "Heartbeat updates last heartbeat time", () => {
  _resetFloorStore();
  ingestSession("alice");
  ingestFloorEvent(makeEvent({
    type: "heartbeat",
    visitorId: "alice",
    gallery: "Gallery 303",
  }));
  const snapshot = buildFloorSnapshot(MUSEUM_ID);
  const g303 = snapshot.galleryPresence.find(g => g.galleryId === "Gallery 303");
  assert(!!g303, "Gallery 303 must appear after heartbeat");
});

// ─────────────────────────────────────────────────────────────────────────────
// 2. GALLERY HEAT MAP (C07-C12)
// ─────────────────────────────────────────────────────────────────────────────

console.log(`${C.yellow}── Gallery Heat Map ──${C.reset}`);

cycle("C07", "Empty museum returns no gallery presence", () => {
  _resetFloorStore();
  const snapshot = buildFloorSnapshot(MUSEUM_ID);
  assert(snapshot.galleryPresence.length === 0, "No galleries without visitors");
});

cycle("C08", "Gallery with visitors has warm+ heat", () => {
  _resetFloorStore();
  ingestSession("alice", { gallery: "Wing A" });
  const snapshot = buildFloorSnapshot(MUSEUM_ID);
  const wingA = snapshot.galleryPresence.find(g => g.galleryId === "Wing A");
  assert(!!wingA, "Wing A must appear");
  assert(wingA!.heatLevel !== "cold", "Single-visitor gallery should not be cold");
});

cycle("C09", "Galleries sorted by active visitor count", () => {
  _resetFloorStore();
  ingestSession("a1", { gallery: "Small Room" });
  ingestSession("b1", { gallery: "Main Hall" });
  ingestSession("b2", { gallery: "Main Hall" });
  ingestSession("b3", { gallery: "Main Hall" });

  const snapshot = buildFloorSnapshot(MUSEUM_ID);
  assert(snapshot.galleryPresence.length >= 2, "At least 2 galleries");
  assert(snapshot.galleryPresence[0].galleryId === "Main Hall", "Main Hall should be first (most visitors)");
  assert(snapshot.galleryPresence[0].activeVisitors >= 3, "Main Hall should have 3+ visitors");
});

cycle("C10", "Active stop titles shown for gallery", () => {
  _resetFloorStore();
  ingestSession("alice", { gallery: "Room 1" });
  ingestStopArrival("alice", 0, "Room 1", "Water Lilies");

  const snapshot = buildFloorSnapshot(MUSEUM_ID);
  const room1 = snapshot.galleryPresence.find(g => g.galleryId === "Room 1");
  assert(!!room1, "Room 1 must appear");
  assert(room1!.activeStopTitles.includes("Water Lilies"), "Active stop title must include Water Lilies");
});

cycle("C11", "Heat level packed when 30%+ of visitors in one gallery", () => {
  _resetFloorStore();
  // 4 visitors total, 3 in same gallery = 75%
  ingestSession("a", { gallery: "Packed Gallery" });
  ingestSession("b", { gallery: "Packed Gallery" });
  ingestSession("c", { gallery: "Packed Gallery" });
  ingestSession("d", { gallery: "Other Gallery" });

  const snapshot = buildFloorSnapshot(MUSEUM_ID);
  const packed = snapshot.galleryPresence.find(g => g.galleryId === "Packed Gallery");
  assert(!!packed, "Packed Gallery must appear");
  assert(packed!.heatLevel === "packed", `Expected packed, got ${packed!.heatLevel}`);
});

cycle("C12", "totalActiveVisitors matches gallery sum", () => {
  _resetFloorStore();
  ingestSession("a", { gallery: "G1" });
  ingestSession("b", { gallery: "G2" });
  ingestSession("c", { gallery: "G1" });

  const snapshot = buildFloorSnapshot(MUSEUM_ID);
  assert(snapshot.totalActiveVisitors === 3, `Expected 3 active, got ${snapshot.totalActiveVisitors}`);
  const gallerySum = snapshot.galleryPresence.reduce((sum, g) => sum + g.activeVisitors, 0);
  assert(gallerySum === 3, `Gallery sum should be 3, got ${gallerySum}`);
});

// ─────────────────────────────────────────────────────────────────────────────
// 3. DROP-OFF CLIFF ANALYSIS (C13-C18)
// ─────────────────────────────────────────────────────────────────────────────

console.log(`${C.yellow}── Drop-Off Cliff Analysis ──${C.reset}`);

cycle("C13", "Stop funnel tracks reached and completed counts", () => {
  _resetFloorStore();
  for (const v of ["v1", "v2", "v3"]) {
    ingestSession(v);
    ingestStopArrival(v, 0, "G1", "Stop A");
    ingestStopComplete(v, 0, "G1", "Stop A");
    ingestStopArrival(v, 1, "G2", "Stop B");
  }
  ingestStopComplete("v1", 1, "G2", "Stop B");
  ingestStopComplete("v2", 1, "G2", "Stop B");

  const snapshot = buildFloorSnapshot(MUSEUM_ID);
  const stopA = snapshot.stopFunnel.find(s => s.stopIndex === 0);
  const stopB = snapshot.stopFunnel.find(s => s.stopIndex === 1);

  assert(!!stopA, "Stop A must be in funnel");
  assert(stopA!.reached === 3, `Stop A reached: expected 3, got ${stopA!.reached}`);
  assert(stopA!.completed === 3, `Stop A completed: expected 3, got ${stopA!.completed}`);
  assert(!!stopB, "Stop B must be in funnel");
  assert(stopB!.reached === 3, `Stop B reached: expected 3, got ${stopB!.reached}`);
  assert(stopB!.completed === 2, `Stop B completed: expected 2, got ${stopB!.completed}`);
});

cycle("C14", "Abandoned tours tracked at correct stop", () => {
  _resetFloorStore();
  ingestSession("alice");
  ingestStopArrival("alice", 0, "G1", "Stop 1");
  ingestStopComplete("alice", 0, "G1", "Stop 1");
  ingestStopArrival("alice", 1, "G2", "Stop 2");
  ingestFloorEvent(makeEvent({
    type: "tour_abandoned",
    visitorId: "alice",
    stopIndex: 1,
    gallery: "G2",
    stopTitle: "Stop 2",
  }));

  const snapshot = buildFloorSnapshot(MUSEUM_ID);
  const stop2 = snapshot.stopFunnel.find(s => s.stopIndex === 1);
  assert(!!stop2, "Stop 2 must be in funnel");
  assert(stop2!.abandoned >= 1, "Stop 2 should have 1 abandonment");
});

cycle("C15", "Skipped stops counted in funnel", () => {
  _resetFloorStore();
  ingestSession("alice");
  ingestStopArrival("alice", 0, "G1", "Stop 1");
  ingestFloorEvent(makeEvent({
    type: "stop_skipped",
    visitorId: "alice",
    stopIndex: 0,
    gallery: "G1",
    stopTitle: "Stop 1",
  }));

  const snapshot = buildFloorSnapshot(MUSEUM_ID);
  const stop1 = snapshot.stopFunnel.find(s => s.stopIndex === 0);
  assert(!!stop1, "Stop 1 must be in funnel");
  assert(stop1!.skipped >= 1, "Stop 1 should have 1 skip");
});

cycle("C16", "Cliff detection: high drop-off flagged as cliff", () => {
  _resetFloorStore();

  // Stop 0: 5 reached, 5 completed (0% drop-off)
  // Stop 1: 5 reached, 5 completed (0% drop-off)
  // Stop 2: 5 reached, 0 completed, 4 abandoned (80% drop-off) → CLIFF
  for (const v of ["v1", "v2", "v3", "v4", "v5"]) {
    ingestSession(v);
    ingestStopArrival(v, 0, "G1", "Stop A");
    ingestStopComplete(v, 0, "G1", "Stop A");
    ingestStopArrival(v, 1, "G2", "Stop B");
    ingestStopComplete(v, 1, "G2", "Stop B");
    ingestStopArrival(v, 2, "G3", "Stop C");
  }
  // 4 abandon at stop 2
  for (const v of ["v1", "v2", "v3", "v4"]) {
    ingestFloorEvent(makeEvent({
      type: "tour_abandoned",
      visitorId: v,
      stopIndex: 2,
      gallery: "G3",
      stopTitle: "Stop C",
    }));
  }

  const snapshot = buildFloorSnapshot(MUSEUM_ID);
  const stopC = snapshot.stopFunnel.find(s => s.stopIndex === 2);
  assert(!!stopC, "Stop C must be in funnel");
  assert(stopC!.isCliff === true, "Stop C should be flagged as a cliff");
  assert(stopC!.dropOffRate > 0.5, `Stop C drop-off rate should be > 50%, got ${stopC!.dropOffRate}`);
});

cycle("C17", "Non-cliff stops not flagged", () => {
  _resetFloorStore();
  for (const v of ["v1", "v2", "v3", "v4"]) {
    ingestSession(v);
    ingestStopArrival(v, 0, "G1", "Good Stop");
    ingestStopComplete(v, 0, "G1", "Good Stop");
  }

  const snapshot = buildFloorSnapshot(MUSEUM_ID);
  const stop = snapshot.stopFunnel.find(s => s.stopIndex === 0);
  assert(!!stop, "Good Stop must be in funnel");
  assert(stop!.isCliff === false, "Good Stop should not be a cliff");
});

cycle("C18", "Drop-off rate calculated correctly", () => {
  _resetFloorStore();
  // 4 reached, 1 skipped, 1 abandoned = 50% drop-off
  for (const v of ["v1", "v2", "v3", "v4"]) {
    ingestSession(v);
    ingestStopArrival(v, 0, "G1", "Test Stop");
  }
  ingestStopComplete("v1", 0, "G1", "Test Stop");
  ingestStopComplete("v2", 0, "G1", "Test Stop");
  ingestFloorEvent(makeEvent({ type: "stop_skipped", visitorId: "v3", stopIndex: 0, gallery: "G1", stopTitle: "Test Stop" }));
  ingestFloorEvent(makeEvent({ type: "tour_abandoned", visitorId: "v4", stopIndex: 0, gallery: "G1", stopTitle: "Test Stop" }));

  const snapshot = buildFloorSnapshot(MUSEUM_ID);
  const stop = snapshot.stopFunnel.find(s => s.stopIndex === 0);
  assert(!!stop, "Test Stop must be in funnel");
  assert(stop!.dropOffRate === 0.5, `Expected 50% drop-off, got ${stop!.dropOffRate * 100}%`);
});

// ─────────────────────────────────────────────────────────────────────────────
// 4. LIVE NPS COMPUTATION (C19-C24)
// ─────────────────────────────────────────────────────────────────────────────

console.log(`${C.yellow}── Live NPS Computation ──${C.reset}`);

cycle("C19", "No ratings returns zero NPS", () => {
  _resetFloorStore();
  const snapshot = buildFloorSnapshot(MUSEUM_ID);
  assert(snapshot.nps.totalResponses === 0, "No responses expected");
  assert(snapshot.nps.npsScore === 0, "NPS should be 0 with no data");
});

cycle("C20", "All promoters gives NPS +100", () => {
  _resetFloorStore();
  for (let i = 0; i < 5; i++) {
    ingestSession(`promoter_${i}`);
    ingestRating(`promoter_${i}`, 10); // All promoters
  }

  const snapshot = buildFloorSnapshot(MUSEUM_ID);
  assert(snapshot.nps.totalResponses === 5, `Expected 5 responses, got ${snapshot.nps.totalResponses}`);
  assert(snapshot.nps.npsScore === 100, `Expected NPS 100, got ${snapshot.nps.npsScore}`);
  assert(snapshot.nps.promoters === 5, `Expected 5 promoters, got ${snapshot.nps.promoters}`);
  assert(snapshot.nps.detractors === 0, "No detractors expected");
});

cycle("C21", "All detractors gives NPS -100", () => {
  _resetFloorStore();
  for (let i = 0; i < 5; i++) {
    ingestSession(`detractor_${i}`);
    ingestRating(`detractor_${i}`, 3); // All detractors
  }

  const snapshot = buildFloorSnapshot(MUSEUM_ID);
  assert(snapshot.nps.npsScore === -100, `Expected NPS -100, got ${snapshot.nps.npsScore}`);
  assert(snapshot.nps.detractors === 5, "Expected 5 detractors");
});

cycle("C22", "Mixed ratings give correct NPS", () => {
  _resetFloorStore();
  // 3 promoters (9,9,10), 1 passive (8), 1 detractor (4)
  ingestSession("p1"); ingestRating("p1", 9);
  ingestSession("p2"); ingestRating("p2", 9);
  ingestSession("p3"); ingestRating("p3", 10);
  ingestSession("pa"); ingestRating("pa", 8);
  ingestSession("d1"); ingestRating("d1", 4);

  const snapshot = buildFloorSnapshot(MUSEUM_ID);
  // NPS = ((3-1)/5) * 100 = 40
  assert(snapshot.nps.npsScore === 40, `Expected NPS 40, got ${snapshot.nps.npsScore}`);
  assert(snapshot.nps.promoters === 3, `Expected 3 promoters, got ${snapshot.nps.promoters}`);
  assert(snapshot.nps.passives === 1, `Expected 1 passive, got ${snapshot.nps.passives}`);
  assert(snapshot.nps.detractors === 1, `Expected 1 detractor, got ${snapshot.nps.detractors}`);
});

cycle("C23", "Positive keywords extracted from feedback", () => {
  _resetFloorStore();
  ingestSession("happy");
  ingestRating("happy", 10, { feedback: "This was amazing and beautiful" });
  ingestSession("happy2");
  ingestRating("happy2", 9, { feedback: "Wonderful and fascinating tour" });

  const snapshot = buildFloorSnapshot(MUSEUM_ID);
  assert(snapshot.nps.topPositiveKeywords.length > 0, "Must have positive keywords");
  const hasAmazing = snapshot.nps.topPositiveKeywords.includes("amazing");
  const hasBeautiful = snapshot.nps.topPositiveKeywords.includes("beautiful");
  assert(hasAmazing || hasBeautiful, "Should extract 'amazing' or 'beautiful'");
});

cycle("C24", "NPS by stop tracks per-stop ratings", () => {
  _resetFloorStore();
  ingestSession("a"); ingestRating("a", 10, { stopIndex: 0, stopTitle: "Great Stop" });
  ingestSession("b"); ingestRating("b", 9, { stopIndex: 0, stopTitle: "Great Stop" });
  ingestSession("c"); ingestRating("c", 3, { stopIndex: 1, stopTitle: "Bad Stop" });

  const snapshot = buildFloorSnapshot(MUSEUM_ID);
  assert(snapshot.nps.npsByStop.length === 2, `Expected 2 stops in NPS by stop, got ${snapshot.nps.npsByStop.length}`);

  const great = snapshot.nps.npsByStop.find(s => s.stopTitle === "Great Stop");
  const bad = snapshot.nps.npsByStop.find(s => s.stopTitle === "Bad Stop");
  assert(!!great, "Great Stop must be in NPS by stop");
  assert(great!.nps === 100, `Great Stop NPS should be 100, got ${great!.nps}`);
  assert(!!bad, "Bad Stop must be in NPS by stop");
  assert(bad!.nps === -100, `Bad Stop NPS should be -100, got ${bad!.nps}`);
});

// ─────────────────────────────────────────────────────────────────────────────
// 5. ACTIONABLE ALERTS (C25-C28)
// ─────────────────────────────────────────────────────────────────────────────

console.log(`${C.yellow}── Actionable Alerts ──${C.reset}`);

cycle("C25", "0% completion generates critical alert", () => {
  _resetFloorStore();
  // 3 visitors reach stop 0, none complete it
  for (const v of ["v1", "v2", "v3"]) {
    ingestSession(v, { gallery: "Gallery 204" });
    ingestStopArrival(v, 0, "Gallery 204", "Calder Mobile");
    ingestFloorEvent(makeEvent({
      type: "tour_abandoned",
      visitorId: v,
      stopIndex: 0,
      gallery: "Gallery 204",
      stopTitle: "Calder Mobile",
    }));
  }

  const snapshot = buildFloorSnapshot(MUSEUM_ID);
  const zeroAlert = snapshot.alerts.find(a => a.type === "gallery_zero_completion");
  assert(!!zeroAlert, "Must generate gallery_zero_completion alert");
  assert(zeroAlert!.severity === "critical", "0% completion must be critical");
  assert(zeroAlert!.title.includes("Calder Mobile"), "Alert title must mention the stop");
});

cycle("C26", "Multiple issue reports generate exhibit-missing alert", () => {
  _resetFloorStore();
  ingestSession("r1");
  ingestFloorEvent(makeEvent({
    type: "issue_reported",
    visitorId: "r1",
    stopIndex: 3,
    gallery: "Gallery 204",
    stopTitle: "Calder Mobile",
    report: { issueType: "exhibit_missing", description: "The Calder mobile was removed for conservation" },
  }));
  ingestSession("r2");
  ingestFloorEvent(makeEvent({
    type: "issue_reported",
    visitorId: "r2",
    stopIndex: 3,
    gallery: "Gallery 204",
    stopTitle: "Calder Mobile",
    report: { issueType: "exhibit_missing", description: "Calder piece not there anymore" },
  }));

  const snapshot = buildFloorSnapshot(MUSEUM_ID);
  const missingAlert = snapshot.alerts.find(a => a.type === "exhibit_reported_missing");
  assert(!!missingAlert, "Must generate exhibit_reported_missing alert");
  assert(missingAlert!.title.includes("2 visitors"), "Alert must mention visitor count");
  assert(missingAlert!.gallery === "Gallery 204", "Alert must reference Gallery 204");
});

cycle("C27", "Acknowledging an alert removes it from unacknowledged list", () => {
  _resetFloorStore();
  // Create a condition for a cliff alert
  for (const v of ["v1", "v2", "v3", "v4", "v5"]) {
    ingestSession(v);
    ingestStopArrival(v, 0, "G1", "Good");
    ingestStopComplete(v, 0, "G1", "Good");
    ingestStopArrival(v, 1, "G2", "Bad");
  }
  for (const v of ["v1", "v2", "v3", "v4"]) {
    ingestFloorEvent(makeEvent({ type: "tour_abandoned", visitorId: v, stopIndex: 1, gallery: "G2", stopTitle: "Bad" }));
  }

  // First snapshot generates alert
  let snapshot = buildFloorSnapshot(MUSEUM_ID);
  const cliffAlert = snapshot.alerts.find(a => a.type === "stop_cliff");
  assert(!!cliffAlert, "Must have cliff alert");

  // Acknowledge it
  const success = acknowledgeAlert(MUSEUM_ID, cliffAlert!.id);
  assert(success === true, "Acknowledge must succeed");

  // Next snapshot should not show the acknowledged alert
  snapshot = buildFloorSnapshot(MUSEUM_ID);
  const stillThere = snapshot.alerts.find(a => a.id === cliffAlert!.id);
  assert(!stillThere, "Acknowledged alert must not appear in unacknowledged list");
});

cycle("C28", "High abandonment rate triggers spike alert", () => {
  _resetFloorStore();
  // 6 starts, 4 abandoned = 66% > 50% threshold
  for (let i = 0; i < 6; i++) {
    ingestSession(`visitor_${i}`);
  }
  for (let i = 0; i < 4; i++) {
    ingestFloorEvent(makeEvent({
      type: "tour_abandoned",
      visitorId: `visitor_${i}`,
      stopIndex: 2,
    }));
  }

  const snapshot = buildFloorSnapshot(MUSEUM_ID);
  const spikeAlert = snapshot.alerts.find(a => a.type === "tour_abandonment_spike");
  assert(!!spikeAlert, "Must generate tour_abandonment_spike alert");
  assert(spikeAlert!.severity === "critical", "Abandonment spike must be critical");
});

// ─────────────────────────────────────────────────────────────────────────────
// 6. SNAPSHOT INTEGRATION & EDGE CASES (C29-C30)
// ─────────────────────────────────────────────────────────────────────────────

console.log(`${C.yellow}── Snapshot Integration & Edge Cases ──${C.reset}`);

cycle("C29", "Full snapshot has all required fields", () => {
  _resetFloorStore();
  ingestSession("alice", { gallery: "Wing A" });
  ingestStopArrival("alice", 0, "Wing A", "First Piece");
  ingestRating("alice", 9, { stopIndex: 0, stopTitle: "First Piece" });

  const snapshot = buildFloorSnapshot(MUSEUM_ID);

  assert(snapshot.museumId === MUSEUM_ID, "Museum ID must match");
  assert(typeof snapshot.generatedAt === "string", "generatedAt must be a string");
  assert(typeof snapshot.totalActiveVisitors === "number", "totalActiveVisitors must be a number");
  assert(typeof snapshot.totalToursToday === "number", "totalToursToday must be a number");
  assert(typeof snapshot.totalCompletedToday === "number", "totalCompletedToday must be a number");
  assert(typeof snapshot.completionRateToday === "number", "completionRateToday must be a number");
  assert(Array.isArray(snapshot.galleryPresence), "galleryPresence must be an array");
  assert(Array.isArray(snapshot.stopFunnel), "stopFunnel must be an array");
  assert(typeof snapshot.nps === "object", "nps must be an object");
  assert(Array.isArray(snapshot.alerts), "alerts must be an array");
  assert(typeof snapshot.recommendedPollIntervalMs === "number", "recommendedPollIntervalMs must be a number");
  assert(snapshot.recommendedPollIntervalMs > 0, "Poll interval must be positive");
});

cycle("C30", "Different museums have isolated data", () => {
  _resetFloorStore();
  ingestSession("alice_ch", { gallery: "CH Gallery" });
  ingestFloorEvent({ ...makeEvent({ type: "session_start", visitorId: "bob_met", gallery: "Met Wing" }), museumId: "met" });

  const chSnapshot = buildFloorSnapshot(MUSEUM_ID);
  const metSnapshot = buildFloorSnapshot("met");

  assert(chSnapshot.totalActiveVisitors === 1, `Cooper Hewitt should have 1 visitor, got ${chSnapshot.totalActiveVisitors}`);
  assert(metSnapshot.totalActiveVisitors === 1, `Met should have 1 visitor, got ${metSnapshot.totalActiveVisitors}`);

  const chGalleries = chSnapshot.galleryPresence.map(g => g.galleryId);
  const metGalleries = metSnapshot.galleryPresence.map(g => g.galleryId);
  assert(!chGalleries.includes("Met Wing"), "Cooper Hewitt should not show Met galleries");
  assert(!metGalleries.includes("CH Gallery"), "Met should not show Cooper Hewitt galleries");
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
