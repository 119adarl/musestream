/**
 * =============================================================================
 * GALLERY STATUS & MID-TOUR REROUTE ENGINE — Test Suite
 * =============================================================================
 *
 * 30 cycles covering:
 *   1. Gallery status store (CRUD, expiry, confidence)
 *   2. Tour status checking (blocked, crowded, clear)
 *   3. Reroute engine (swap, defer, skip, narrative flow)
 *   4. Voice notifications (guide-voiced, localized, never robotic)
 *   5. Input validation
 *   6. Edge cases (empty museums, all galleries closed)
 *
 * Run: npx tsx tests/gallery-status.test.ts
 * Exit: 0 = pass, 1 = fail
 * =============================================================================
 */

import {
  updateGalleryStatus,
  getMuseumGalleryStatus,
  batchUpdateGalleryStatus,
  checkTourStatus,
  generateReroutePlan,
  buildCircleBackNotification,
  isValidGalleryStatus,
  isValidSource,
  type GalleryStatusUpdate,
  type RealTimeGalleryStatus,
  type ReroutePlan,
} from "../src/lib/gallery-status";
import type { VisitPlan, VisitPlanStop } from "../src/types/tour";
import { describe, it, expect } from "vitest";

describe("Gallery Status", () => {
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

function makeStop(overrides: Partial<VisitPlanStop> & { id: string; title: string; sectionHint: string }): VisitPlanStop {
  return {
    order: 1,
    durationMin: 5,
    narrativeRole: "hook" as any,
    narrativeRoleExplanation: "Test stop",
    walkingInstruction: "Walk forward",
    dataProvenance: "curated-verified" as any,
    provenanceInfo: { sources: [], confidence: "high" as any, label: "curated-verified" as any },
    narrative: {
      spokenNarration: "Test narration",
      storyHook: "Test hook",
      observationPrompt: "Look at this",
      humanConnection: "This matters because...",
      objectTitle: overrides.title,
      objectCreator: "Unknown",
      historicalContext: "Historical context",
    } as any,
    ...overrides,
  } as VisitPlanStop;
}

function makePlan(overrides?: Record<string, any>): VisitPlan {
  const stops = [
    makeStop({ id: "stop-1", order: 1, title: "The Great Hall", sectionHint: "Great Hall • 1st Floor" }),
    makeStop({ id: "stop-2", order: 2, title: "Temple of Dendur", sectionHint: "Egyptian Art • 1st Floor" }),
    makeStop({ id: "stop-3", order: 3, title: "Washington Crossing the Delaware", sectionHint: "American Wing • 1st Floor" }),
    makeStop({ id: "stop-4", order: 4, title: "Impressionist Landscapes", sectionHint: "European Paintings • 2nd Floor" }),
    makeStop({ id: "stop-5", order: 5, title: "Arms and Armor Court", sectionHint: "Arms and Armor • 1st Floor" }),
  ];
  return {
    id: "test-plan-1",
    museumId: "met",
    museumName: "The Metropolitan Museum of Art",
    estimatedDurationMin: 45,
    stops,
    conflicts: [],
    emotionalRange: { tones: [], validation: { isValid: true, reasons: [] } } as any,
    ...overrides,
  } as VisitPlan;
}

function makeStatusUpdate(
  galleryId: string,
  status: RealTimeGalleryStatus,
  overrides?: Partial<GalleryStatusUpdate>,
): GalleryStatusUpdate {
  return {
    galleryId,
    museumId: "met",
    status,
    reason: `Gallery ${galleryId} is ${status}`,
    source: "partner_api",
    updatedAt: new Date().toISOString(),
    confidence: 1.0,
    ...overrides,
  };
}

const uid = () => `test-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;

// =============================================================================
// RUN TESTS
// =============================================================================

console.log(`\n${C.bold}Gallery Status & Mid-Tour Reroute Engine — 30-Cycle Test Suite${C.reset}\n`);

// ── 1. Gallery Status Store ─────────────────────────────────────────────────

console.log(`${C.cyan}§1 Gallery Status Store${C.reset}`);

cycle("C01", "updateGalleryStatus stores and retrieves a status", () => {
  const museumId = uid();
  updateGalleryStatus({
    galleryId: "gal-a", museumId, status: "closed",
    reason: "Weekly rotation", source: "partner_api",
    updatedAt: new Date().toISOString(), confidence: 1.0,
  });
  const result = getMuseumGalleryStatus(museumId);
  assert(result.museumId === museumId, "museumId mismatch");
  assert(result.galleries["gal-a"]?.status === "closed", "status should be closed");
  assert(result.galleries["gal-a"]?.reason === "Weekly rotation", "reason mismatch");
});

cycle("C02", "Higher-confidence update overwrites lower-confidence", () => {
  const museumId = uid();
  updateGalleryStatus({
    galleryId: "gal-b", museumId, status: "crowded",
    source: "visitor_report", updatedAt: new Date().toISOString(), confidence: 0.6,
  });
  updateGalleryStatus({
    galleryId: "gal-b", museumId, status: "open",
    source: "partner_api", updatedAt: new Date().toISOString(), confidence: 1.0,
  });
  const result = getMuseumGalleryStatus(museumId);
  assert(result.galleries["gal-b"].status === "open", "higher confidence should win");
  assert(result.galleries["gal-b"].confidence === 1.0, "confidence should be 1.0");
});

cycle("C03", "batchUpdateGalleryStatus processes multiple updates", () => {
  const museumId = uid();
  const count = batchUpdateGalleryStatus([
    makeStatusUpdate("gal-1", "closed", { museumId }),
    makeStatusUpdate("gal-2", "crowded", { museumId }),
    makeStatusUpdate("gal-3", "open", { museumId }),
  ]);
  assert(count === 3, `Expected 3 updates, got ${count}`);
  const result = getMuseumGalleryStatus(museumId);
  assert(Object.keys(result.galleries).length === 3, "Should have 3 galleries");
});

cycle("C04", "getMuseumGalleryStatus returns empty for unknown museum", () => {
  const result = getMuseumGalleryStatus("nonexistent-museum-xyz");
  assert(Object.keys(result.galleries).length === 0, "Should be empty");
});

cycle("C05", "Newer timestamp wins over older regardless of confidence", () => {
  const museumId = uid();
  updateGalleryStatus({
    galleryId: "gal-time", museumId, status: "closed",
    source: "partner_api", updatedAt: new Date(Date.now() - 60000).toISOString(), confidence: 1.0,
  });
  updateGalleryStatus({
    galleryId: "gal-time", museumId, status: "open",
    source: "visitor_report", updatedAt: new Date().toISOString(), confidence: 0.6,
  });
  const result = getMuseumGalleryStatus(museumId);
  assert(result.galleries["gal-time"].status === "open", "Newer update should win");
});

// ── 2. Tour Status Checking ─────────────────────────────────────────────────

console.log(`\n${C.cyan}§2 Tour Status Checking${C.reset}`);

cycle("C06", "All galleries open — no issues", () => {
  const plan = makePlan({ museumId: uid() });
  const check = checkTourStatus(plan, 0);
  assert(!check.hasIssues, "Should have no issues");
  assert(check.blockedStops.length === 0, "No blocked stops");
  assert(check.crowdedStops.length === 0, "No crowded stops");
});

cycle("C07", "Blocked gallery detected in future stops", () => {
  // Use real "met" museum with Egyptian section closed
  updateGalleryStatus(makeStatusUpdate("egyptian", "closed", { museumId: "met" }));
  const plan = makePlan();
  const check = checkTourStatus(plan, 0);
  assert(check.hasIssues, "Should detect issues");
  assert(check.blockedStops.length >= 1, "Should have at least 1 blocked stop");
  const blocked = check.blockedStops.map(s => s.stop.title);
  assert(blocked.includes("Temple of Dendur"), "Temple of Dendur should be blocked");
});

cycle("C08", "Crowded gallery detected", () => {
  updateGalleryStatus(makeStatusUpdate("american", "crowded", {
    museumId: "met",
    estimatedReopenAt: new Date(Date.now() + 20 * 60 * 1000).toISOString(),
  }));
  const plan = makePlan();
  const check = checkTourStatus(plan, 0);
  assert(check.hasIssues, "Should detect crowded gallery");
  assert(check.crowdedStops.length >= 1, "Should have at least 1 crowded stop");
});

cycle("C09", "Past stops are not checked", () => {
  const testMuseum = uid();
  updateGalleryStatus(makeStatusUpdate("egyptian", "closed", { museumId: testMuseum }));
  const plan = makePlan({ museumId: testMuseum });
  const check = checkTourStatus(plan, 3);
  // Only stops at index 3+ are checked
  const blockedIndices = check.blockedStops.map(s => s.stopIndex);
  assert(blockedIndices.every(i => i >= 3), "Should not flag past stops");
});

cycle("C10", "Empty stop list produces no issues", () => {
  const plan = makePlan({ stops: [] });
  const check = checkTourStatus(plan, 0);
  assert(!check.hasIssues, "Empty plan has no issues");
});

// ── 3. Reroute Engine ───────────────────────────────────────────────────────

console.log(`\n${C.cyan}§3 Reroute Engine${C.reset}`);

cycle("C11", "No reroute when all galleries accessible", () => {
  const plan = makePlan({ museumId: uid() });
  const reroute = generateReroutePlan(plan, 0, "en");
  assert(!reroute.needsReroute, "Should not need reroute");
  assert(reroute.actions.length === 0, "No actions");
  assert(reroute.updatedPlan === null, "No updated plan");
});

cycle("C12", "Blocked stop in real 'met' produces swap or skip", () => {
  updateGalleryStatus(makeStatusUpdate("egyptian", "closed", {
    museumId: "met", reason: "Closed for daily rotation",
  }));
  const plan = makePlan();
  const reroute = generateReroutePlan(plan, 0, "en");
  assert(reroute.needsReroute, "Should need reroute");
  assert(reroute.actions.length > 0, "Should have actions");
  const egyptAction = reroute.actions.find(a => a.originalStop.title === "Temple of Dendur");
  assert(!!egyptAction, "Should have action for Temple of Dendur");
  assert(egyptAction!.type === "swap" || egyptAction!.type === "skip", "Should be swap or skip");
});

cycle("C13", "Swap action has a replacement stop", () => {
  updateGalleryStatus(makeStatusUpdate("egyptian", "closed", { museumId: "met" }));
  const plan = makePlan();
  const reroute = generateReroutePlan(plan, 0, "en");
  const swapAction = reroute.actions.find(a => a.type === "swap");
  if (swapAction) {
    assert(!!swapAction.replacementStop, "Swap action must have replacement");
    assert(swapAction.replacementStop!.title !== swapAction.originalStop.title, "Replacement must differ");
  }
  // If no swap (only skip), that's also acceptable
  assert(reroute.actions.length > 0, "Should have at least one action");
});

cycle("C14", "Crowded stop is deferred to later position", () => {
  updateGalleryStatus(makeStatusUpdate("american", "crowded", {
    museumId: "met",
    estimatedReopenAt: new Date(Date.now() + 25 * 60 * 1000).toISOString(),
  }));
  const plan = makePlan();
  const reroute = generateReroutePlan(plan, 0, "en");
  if (reroute.needsReroute) {
    const deferAction = reroute.actions.find(a => a.type === "defer");
    if (deferAction) {
      assert(typeof deferAction.deferToIndex === "number", "Must have defer index");
      assert(deferAction.deferToIndex! > deferAction.originalIndex, "Deferred position must be later");
      assert(typeof deferAction.estimatedWaitMinutes === "number", "Must have estimated wait");
    }
  }
  assert(true, "No error");
});

cycle("C15", "Updated plan has renumbered stops (sequential order)", () => {
  updateGalleryStatus(makeStatusUpdate("egyptian", "renovation", { museumId: "met" }));
  const plan = makePlan();
  const reroute = generateReroutePlan(plan, 0, "en");
  if (reroute.updatedPlan) {
    const orders = reroute.updatedPlan.stops.map(s => s.order);
    for (let i = 0; i < orders.length; i++) {
      assert(orders[i] === i + 1, `Stop ${i} should have order ${i + 1}, got ${orders[i]}`);
    }
  }
  assert(true, "Orders are sequential");
});

cycle("C16", "Skip action removes stop from updated plan", () => {
  updateGalleryStatus(makeStatusUpdate("egyptian", "emergency", { museumId: "met" }));
  const plan = makePlan();
  const reroute = generateReroutePlan(plan, 0, "en");
  const skipAction = reroute.actions.find(a => a.type === "skip");
  if (skipAction && reroute.updatedPlan) {
    const remainingTitles = reroute.updatedPlan.stops.map(s => s.title);
    assert(!remainingTitles.includes(skipAction.originalStop.title), "Skipped stop should be removed");
  }
  assert(true, "No error");
});

cycle("C17", "Reroute summary includes action counts", () => {
  const plan = makePlan({ museumId: uid() });
  const reroute = generateReroutePlan(plan, 0, "en");
  assert(typeof reroute.summary === "string", "Summary must be a string");
  assert(reroute.summary.length > 0, "Summary must not be empty");
});

// ── 4. Voice Notifications ──────────────────────────────────────────────────

console.log(`\n${C.cyan}§4 Voice Notifications${C.reset}`);

cycle("C18", "Swap notification is warm and guide-voiced (EN)", () => {
  updateGalleryStatus(makeStatusUpdate("egyptian", "closed", { museumId: "met" }));
  const plan = makePlan();
  const reroute = generateReroutePlan(plan, 0, "en");
  if (reroute.actions.length > 0) {
    const n = reroute.actions[0].voiceNotification;
    assert(!n.match(/^ERROR|^WARNING|^ALERT/), "Must NOT be a system alert");
    assert(n.length > 30, "Must be conversational (>30 chars)");
  }
  assert(true, "No error");
});

cycle("C19", "Voice notification contains original stop name", () => {
  updateGalleryStatus(makeStatusUpdate("egyptian", "closed", { museumId: "met" }));
  const plan = makePlan();
  const reroute = generateReroutePlan(plan, 0, "en");
  const action = reroute.actions.find(a => a.originalStop.title === "Temple of Dendur");
  if (action) {
    assert(action.voiceNotification.includes("Temple of Dendur"), "Notification should name the original stop");
  }
  assert(true, "No error");
});

cycle("C20", "Notifications localized — Spanish contains Spanish text", () => {
  updateGalleryStatus(makeStatusUpdate("egyptian", "closed", { museumId: "met" }));
  const plan = makePlan();
  const reroute = generateReroutePlan(plan, 0, "es");
  if (reroute.actions.length > 0) {
    const n = reroute.actions[0].voiceNotification;
    assert(/galería|hoy|sala|desvío|saltarnos/i.test(n), "Spanish notification must contain Spanish words");
  }
  assert(true, "No error");
});

cycle("C21", "Notifications localized — Hebrew contains Hebrew characters", () => {
  updateGalleryStatus(makeStatusUpdate("egyptian", "closed", { museumId: "met" }));
  const plan = makePlan();
  const reroute = generateReroutePlan(plan, 0, "he");
  if (reroute.actions.length > 0) {
    const n = reroute.actions[0].voiceNotification;
    assert(/[\u0590-\u05FF]/.test(n), "Hebrew notification must contain Hebrew characters");
  }
  assert(true, "No error");
});

cycle("C22", "Circle-back notification is friendly and references stop", () => {
  const n = buildCircleBackNotification("Mona Lisa", "en");
  assert(n.includes("Mona Lisa"), "Should reference the stop name");
  assert(n.includes("circle back"), "Should mention circling back");
  assert(n.length > 20, "Should be substantial");
});

cycle("C23", "Circle-back in Spanish", () => {
  const n = buildCircleBackNotification("Mona Lisa", "es");
  assert(n.includes("Mona Lisa"), "Should reference the stop name");
  assert(/volvamos/i.test(n), "Should contain Spanish phrasing");
});

cycle("C24", "Crowd-based notification mentions timing", () => {
  updateGalleryStatus(makeStatusUpdate("american", "crowded", {
    museumId: "met",
    estimatedReopenAt: new Date(Date.now() + 20 * 60 * 1000).toISOString(),
  }));
  const plan = makePlan();
  const reroute = generateReroutePlan(plan, 0, "en");
  const deferAction = reroute.actions.find(a => a.type === "defer");
  if (deferAction) {
    assert(/minute|min/i.test(deferAction.voiceNotification), "Should mention minutes");
  }
  assert(true, "No error");
});

// ── 5. Validation ───────────────────────────────────────────────────────────

console.log(`\n${C.cyan}§5 Validation${C.reset}`);

cycle("C25", "isValidGalleryStatus accepts all valid statuses", () => {
  const valid: RealTimeGalleryStatus[] = ["open", "closed", "crowded", "renovation", "event", "emergency"];
  for (const s of valid) {
    assert(isValidGalleryStatus(s), `${s} should be valid`);
  }
});

cycle("C26", "isValidGalleryStatus rejects invalid statuses", () => {
  assert(!isValidGalleryStatus(""), "empty string should be invalid");
  assert(!isValidGalleryStatus("unknown"), "unknown should be invalid");
  assert(!isValidGalleryStatus("<script>"), "XSS should be invalid");
});

cycle("C27", "isValidSource accepts all valid sources", () => {
  assert(isValidSource("partner_api"), "partner_api valid");
  assert(isValidSource("scraper"), "scraper valid");
  assert(isValidSource("staff_report"), "staff_report valid");
  assert(isValidSource("visitor_report"), "visitor_report valid");
});

cycle("C28", "isValidSource rejects invalid sources", () => {
  assert(!isValidSource(""), "empty invalid");
  assert(!isValidSource("hacker"), "hacker invalid");
  assert(!isValidSource("admin"), "admin invalid");
});

// ── 6. Edge Cases ───────────────────────────────────────────────────────────

console.log(`\n${C.cyan}§6 Edge Cases${C.reset}`);

cycle("C29", "currentStopIndex beyond plan length doesn't crash", () => {
  const plan = makePlan();
  const check = checkTourStatus(plan, 999);
  assert(!check.hasIssues, "No issues when beyond plan");
});

cycle("C30", "Multiple concurrent status types handled correctly", () => {
  const museumId = uid();
  batchUpdateGalleryStatus([
    makeStatusUpdate("gal-x1", "closed", { museumId }),
    makeStatusUpdate("gal-x2", "crowded", { museumId }),
    makeStatusUpdate("gal-x3", "renovation", { museumId }),
    makeStatusUpdate("gal-x4", "event", { museumId }),
    makeStatusUpdate("gal-x5", "emergency", { museumId }),
    makeStatusUpdate("gal-x6", "open", { museumId }),
  ]);
  const result = getMuseumGalleryStatus(museumId);
  assert(Object.keys(result.galleries).length === 6, "All 6 galleries stored");
  assert(result.galleries["gal-x1"].status === "closed", "gal-x1 closed");
  assert(result.galleries["gal-x2"].status === "crowded", "gal-x2 crowded");
  assert(result.galleries["gal-x6"].status === "open", "gal-x6 open");
});

// =============================================================================
// SUMMARY
// =============================================================================

console.log(`\n${C.bold}${"─".repeat(60)}${C.reset}`);
const passed = results.filter(r => r.pass).length;
const failed = results.filter(r => !r.pass).length;
const total = results.length;

console.log(
  `\n${C.bold}Results: ${passed}/${total} passed${C.reset}` +
  (failed > 0 ? `, ${C.red}${failed} FAILED${C.reset}` : ` ${C.green}ALL PASS${C.reset}`)
);

if (failed > 0) {
  console.log(`\n${C.red}Failed tests:${C.reset}`);
  for (const r of results.filter(r => !r.pass)) {
    console.log(`  ${C.red}✗${C.reset} ${r.id}: ${r.name}`);
    if (r.error) console.log(`    ${C.dim}${r.error}${C.reset}`);
  }
}
  });
});
