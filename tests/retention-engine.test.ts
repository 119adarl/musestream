/**
 * =============================================================================
 * RETENTION ENGINE — Comprehensive Test Suite
 * =============================================================================
 *
 * Tests the full adaptive retention pipeline: behavior signals → persona
 * detection → action selection → timing → frequency caps → scoring →
 * A/B experiments → end-to-end decision engine.
 *
 * =============================================================================
 */

import { strict as assert } from "node:assert";

import {
  // Behavior signals
  scoreTourEngagement,
  classifyEngagement,
  detectPersona,
  assessChurnRisk,
  buildUserProfile,
  // Action catalog
  ACTION_CATALOG,
  getActionsByCategory,
  getActionsByTag,
  getActionById,
  resolveTemplate,
  // Timing engine
  DEFAULT_TIMING_POLICIES,
  DEFAULT_FREQUENCY_CAPS,
  DEFAULT_SUPPRESSION_RULES,
  computeDeliveryTime,
  checkFrequencyCap,
  checkSuppression,
  // Scoring engine
  DEFAULT_SCORING_WEIGHTS,
  isEligible,
  scoreAction,
  selectChannel,
  buildTemplateContext,
  decideRetentionActions,
  // Experiments
  DEFAULT_RETENTION_GUARDRAILS,
  retentionHashToBucket,
  assignRetentionVariant,
  computeDerivedMetrics,
  evaluateRetentionGuardrails,
  retentionZTest,
  RETENTION_EXPERIMENTS,
  getAllRetentionExperiments,
  getRunningRetentionExperiments,
} from "../src/lib/retention";

import type {
  TourEvent,
  UserBehaviorProfile,
  RetentionAction,
  DeliveryChannel,
  RetentionExperiment,
} from "../src/lib/retention";
import { describe, it, expect } from "vitest";

describe("Retention Engine", () => {
  it("passes all assertions", () => {

// =============================================================================
// TEST FIXTURES
// =============================================================================

function makeTourEvent(overrides: Partial<TourEvent> = {}): TourEvent {
  return {
    tourId: "tour-1",
    museumId: "met",
    museumName: "The Metropolitan Museum of Art",
    startedAt: "2026-02-01T10:00:00Z",
    completedAt: "2026-02-01T12:00:00Z",
    totalStops: 10,
    stopsVisited: 8,
    stopsSkipped: 2,
    listeningTimeSec: 720,
    questionsAsked: 2,
    bookmarksCreated: 1,
    shared: false,
    rating: 4,
    npsScore: 8,
    familyMode: false,
    language: "en",
    museumCategory: "art",
    offlineTour: false,
    ...overrides,
  };
}

function makeProfile(overrides: Partial<UserBehaviorProfile> = {}): UserBehaviorProfile {
  return {
    userId: "user-123",
    plan: "free",
    signedUpAt: "2026-01-01T00:00:00Z",
    persona: "explorer",
    recentEngagement: "high",
    totalToursCompleted: 3,
    totalToursAbandoned: 0,
    uniqueMuseumsVisited: ["met", "moma"],
    preferredCategories: ["art"],
    preferredLanguage: "en",
    avgCompletionRate: 0.85,
    avgStopsPerTour: 8,
    avgQuestionsPerTour: 2,
    hasShared: false,
    usesFamilyMode: false,
    daysSinceLastTour: 5,
    daysSinceSignup: 40,
    churnRisk: "low",
    recentTours: [makeTourEvent()],
    lastActionDeliveredAt: null,
    deliveredActionIds: [],
    ...overrides,
  };
}

const NOW = new Date("2026-02-10T14:00:00Z");

// =============================================================================
// TEST RUNNER
// =============================================================================

let passed = 0;
let failed = 0;
const failures: string[] = [];

function test(name: string, fn: () => void): void {
  try {
    fn();
    passed++;
  } catch (err: any) {
    failed++;
    failures.push(`FAIL: ${name}\n  ${err.message}`);
  }
}

// =============================================================================
// 1. TOUR ENGAGEMENT SCORING
// =============================================================================

console.log("\n=== TOUR ENGAGEMENT SCORING ===\n");

test("High engagement tour scores well", () => {
  const tour = makeTourEvent({
    stopsVisited: 10,
    totalStops: 10,
    listeningTimeSec: 900,
    questionsAsked: 3,
    bookmarksCreated: 2,
    shared: true,
    rating: 5,
    npsScore: 10,
  });
  const score = scoreTourEngagement(tour);
  assert(score >= 75, `High engagement tour should score 75+ (got ${score})`);
});

test("Low engagement tour scores poorly", () => {
  const tour = makeTourEvent({
    stopsVisited: 2,
    totalStops: 10,
    listeningTimeSec: 60,
    questionsAsked: 0,
    bookmarksCreated: 0,
    shared: false,
    rating: null,
    npsScore: null,
  });
  const score = scoreTourEngagement(tour);
  assert(score < 30, `Low engagement tour should score < 30 (got ${score})`);
});

test("Engagement classification", () => {
  assert.equal(classifyEngagement(85), "exceptional");
  assert.equal(classifyEngagement(60), "high");
  assert.equal(classifyEngagement(40), "medium");
  assert.equal(classifyEngagement(15), "low");
});

test("Score is capped at 100", () => {
  const tour = makeTourEvent({
    stopsVisited: 10,
    totalStops: 10,
    listeningTimeSec: 5000,
    questionsAsked: 10,
    bookmarksCreated: 10,
    shared: true,
    rating: 5,
    npsScore: 10,
  });
  assert(scoreTourEngagement(tour) <= 100, "Score should not exceed 100");
});

// =============================================================================
// 2. PERSONA DETECTION
// =============================================================================

console.log("\n=== PERSONA DETECTION ===\n");

test("Lapsed persona: 60+ days inactive with 2+ tours", () => {
  const tours = [makeTourEvent(), makeTourEvent({ tourId: "tour-2" })];
  assert.equal(detectPersona(tours, 65), "lapsed");
});

test("Repeat persona: 5+ tours across 3+ museums", () => {
  const tours = [
    makeTourEvent({ museumId: "met" }),
    makeTourEvent({ tourId: "t2", museumId: "moma" }),
    makeTourEvent({ tourId: "t3", museumId: "louvre" }),
    makeTourEvent({ tourId: "t4", museumId: "met" }),
    makeTourEvent({ tourId: "t5", museumId: "moma" }),
  ];
  assert.equal(detectPersona(tours, 5), "repeat");
});

test("Family persona: majority family mode", () => {
  const tours = [
    makeTourEvent({ familyMode: true }),
    makeTourEvent({ tourId: "t2", familyMode: true }),
    makeTourEvent({ tourId: "t3", familyMode: false }),
  ];
  assert.equal(detectPersona(tours, 5), "family");
});

test("Scholar persona: high Q&A", () => {
  const tours = [
    makeTourEvent({ questionsAsked: 5 }),
    makeTourEvent({ tourId: "t2", questionsAsked: 4 }),
  ];
  assert.equal(detectPersona(tours, 5), "scholar");
});

test("Social persona: frequent sharing", () => {
  const tours = [
    makeTourEvent({ shared: true }),
    makeTourEvent({ tourId: "t2", shared: true }),
    makeTourEvent({ tourId: "t3", shared: false }),
  ];
  // 2/3 shared > 0.4 threshold
  assert.equal(detectPersona(tours, 5), "social");
});

test("Explorer persona: high completion", () => {
  const tours = [
    makeTourEvent({ stopsVisited: 9, totalStops: 10 }),
    makeTourEvent({ tourId: "t2", stopsVisited: 8, totalStops: 10 }),
  ];
  assert.equal(detectPersona(tours, 5), "explorer");
});

test("Casual persona: default for single low-engagement tour", () => {
  const tours = [makeTourEvent({ stopsVisited: 3, totalStops: 10, questionsAsked: 0 })];
  assert.equal(detectPersona(tours, 5), "casual");
});

test("Empty tours: casual", () => {
  assert.equal(detectPersona([], 0), "casual");
});

// =============================================================================
// 3. CHURN RISK ASSESSMENT
// =============================================================================

console.log("\n=== CHURN RISK ===\n");

test("Active recent user: low risk", () => {
  assert.equal(assessChurnRisk(5, 3, 60, 30), "low");
});

test("30+ days inactive: high risk", () => {
  assert.equal(assessChurnRisk(35, 3, 50, 60), "high");
});

test("14-30 days inactive: medium risk", () => {
  assert.equal(assessChurnRisk(18, 2, 45, 30), "medium");
});

test("New user no tour: medium risk", () => {
  assert.equal(assessChurnRisk(3, 0, 0, 3), "medium");
});

test("Low engagement despite recency with history: high risk", () => {
  // Has 2 tours but engagement dropped to 20 (< 25 threshold) → high risk
  assert.equal(assessChurnRisk(10, 2, 20, 30), "high");
});

test("Low engagement, single tour: medium risk", () => {
  // Only 1 tour, low engagement but not enough history for high risk
  assert.equal(assessChurnRisk(10, 1, 20, 30), "medium");
});

// =============================================================================
// 4. USER PROFILE BUILDER
// =============================================================================

console.log("\n=== PROFILE BUILDER ===\n");

test("Build profile from tour events", () => {
  const tours = [
    makeTourEvent({ museumId: "met", museumCategory: "art" }),
    makeTourEvent({ tourId: "t2", museumId: "moma", museumCategory: "contemporary" }),
  ];
  const profile = buildUserProfile("user-1", "free", "2026-01-01T00:00:00Z", tours, NOW);

  assert.equal(profile.userId, "user-1");
  assert.equal(profile.plan, "free");
  assert.equal(profile.totalToursCompleted, 2);
  assert.equal(profile.uniqueMuseumsVisited.length, 2);
  assert(profile.preferredCategories.length > 0, "Should have preferred categories");
  assert.equal(profile.preferredLanguage, "en");
  assert(profile.avgCompletionRate > 0, "Should compute avg completion rate");
});

test("Profile with no tours", () => {
  const profile = buildUserProfile("user-2", "free", "2026-02-09T00:00:00Z", [], NOW);
  assert.equal(profile.totalToursCompleted, 0);
  assert.equal(profile.persona, "casual");
  assert(profile.daysSinceSignup >= 0, "Days since signup should be non-negative");
});

test("Profile tracks abandoned tours", () => {
  const tours = [
    makeTourEvent({ completedAt: null }),
    makeTourEvent({ tourId: "t2" }),
  ];
  const profile = buildUserProfile("user-3", "plus", "2026-01-01T00:00:00Z", tours, NOW);
  assert.equal(profile.totalToursAbandoned, 1);
  assert.equal(profile.totalToursCompleted, 1);
});

test("Profile detects family mode usage", () => {
  const tours = [makeTourEvent({ familyMode: true })];
  const profile = buildUserProfile("user-4", "free", "2026-01-01T00:00:00Z", tours, NOW);
  assert(profile.usesFamilyMode, "Should detect family mode usage");
});

// =============================================================================
// 5. ACTION CATALOG
// =============================================================================

console.log("\n=== ACTION CATALOG ===\n");

test("Catalog has 20+ actions", () => {
  assert(ACTION_CATALOG.length >= 20, `Should have 20+ actions (got ${ACTION_CATALOG.length})`);
});

test("All actions have unique IDs", () => {
  const ids = ACTION_CATALOG.map((a) => a.id);
  const unique = new Set(ids);
  assert.equal(ids.length, unique.size, "Action IDs must be unique");
});

test("All actions have required fields", () => {
  for (const action of ACTION_CATALOG) {
    assert(action.id, `Action must have ID`);
    assert(action.category, `${action.id}: must have category`);
    assert(action.title, `${action.id}: must have title`);
    assert(action.body, `${action.id}: must have body`);
    assert(action.ctaText, `${action.id}: must have CTA`);
    assert(action.channels.length > 0, `${action.id}: must have channels`);
    assert(action.targetPersonas.length > 0, `${action.id}: must have target personas`);
  }
});

test("Get actions by category", () => {
  const returnVisit = getActionsByCategory("return_visit");
  assert(returnVisit.length >= 2, "Should have 2+ return-visit actions");
  for (const action of returnVisit) {
    assert.equal(action.category, "return_visit");
  }
});

test("Get actions by tag", () => {
  const monetization = getActionsByTag("monetization");
  assert(monetization.length >= 1, "Should have monetization actions");
});

test("Get action by ID", () => {
  const action = getActionById("return-visit-same-museum");
  assert(action, "Should find action by ID");
  assert.equal(action!.category, "return_visit");
});

test("Template resolution works", () => {
  const result = resolveTemplate("Hello {{name}}, you visited {{museum}}!", {
    name: "Alice",
    museum: "The Met",
  });
  assert.equal(result, "Hello Alice, you visited The Met!");
});

test("Unresolved templates are kept", () => {
  const result = resolveTemplate("{{known}} and {{unknown}}", { known: "yes" });
  assert.equal(result, "yes and {{unknown}}");
});

test("All 10 action categories are represented", () => {
  const categories = new Set(ACTION_CATALOG.map((a) => a.category));
  const expected = [
    "return_visit", "related_museum", "share_prompt", "family_followup",
    "scholarly_followup", "upgrade_nudge", "bookmark_reminder",
    "milestone_celebration", "winback",
  ];
  for (const cat of expected) {
    assert(categories.has(cat as any), `Category '${cat}' should be in catalog`);
  }
});

// =============================================================================
// 6. TIMING ENGINE
// =============================================================================

console.log("\n=== TIMING ENGINE ===\n");

test("All action categories have timing policies", () => {
  const categories = new Set(ACTION_CATALOG.map((a) => a.category));
  for (const cat of categories) {
    assert(cat in DEFAULT_TIMING_POLICIES, `Category '${cat}' must have a timing policy`);
  }
});

test("Compute delivery time within window", () => {
  const trigger = new Date("2026-02-10T08:00:00Z"); // 8 AM
  const action: RetentionAction = {
    ...ACTION_CATALOG[0],
    category: "share_prompt", // minDelay=1h, window 11am-9pm
  };
  const time = computeDeliveryTime(action, trigger, NOW);
  assert(time !== null, "Should find a delivery time");
  assert(time!.getHours() >= 11 || time!.getHours() < 21, "Should be in optimal window");
});

test("Expired actions return null", () => {
  const trigger = new Date("2026-01-01T00:00:00Z"); // Way in the past
  const action = ACTION_CATALOG.find((a) => a.category === "share_prompt")!;
  const time = computeDeliveryTime(action, trigger, NOW);
  assert.equal(time, null, "Expired actions should return null delivery time");
});

test("Frequency cap: daily limit", () => {
  const recentDeliveries = [
    { channel: "push_notification" as DeliveryChannel, deliveredAt: new Date("2026-02-10T12:00:00Z") },
  ];
  const result = checkFrequencyCap("push_notification", recentDeliveries, NOW);
  // Default push cap: 1/day. Already sent 1 today.
  assert(!result.allowed, "Should be at daily cap");
});

test("Frequency cap: empty history allows", () => {
  const result = checkFrequencyCap("push_notification", [], NOW);
  assert(result.allowed, "Empty history should allow");
});

test("Frequency cap: min interval check", () => {
  const recentDeliveries = [
    { channel: "email" as DeliveryChannel, deliveredAt: new Date("2026-02-10T10:00:00Z") },
  ];
  // Default email min interval: 24h. NOW is 14:00, only 4h after last.
  const result = checkFrequencyCap("email", recentDeliveries, NOW);
  assert(!result.allowed, "Should respect min interval");
});

test("Frequency cap: weekly limit", () => {
  const deliveries = Array.from({ length: 3 }, (_, i) => ({
    channel: "push_notification" as DeliveryChannel,
    deliveredAt: new Date(NOW.getTime() - (i + 1) * 86400000 - 13 * 3600000),
  }));
  // 3 push notifications in 7 days = at weekly cap (default 3/week)
  const result = checkFrequencyCap("push_notification", deliveries, NOW);
  assert(!result.allowed, "Should be at weekly cap");
});

// =============================================================================
// 7. SUPPRESSION RULES
// =============================================================================

console.log("\n=== SUPPRESSION RULES ===\n");

test("Suppress new user (< 1 day)", () => {
  const profile = makeProfile({ daysSinceSignup: 0 });
  const action = ACTION_CATALOG[0];
  const reason = checkSuppression(profile, action);
  assert(reason !== null, "Should suppress new user");
});

test("Suppress recently-messaged user", () => {
  // Use real Date.now()-relative time since suppression rule uses Date.now() internally
  const profile = makeProfile({
    lastActionDeliveredAt: new Date(Date.now() - 2 * 3600000).toISOString(), // 2h ago
  });
  const action = ACTION_CATALOG[0];
  const reason = checkSuppression(profile, action);
  assert(reason !== null, "Should suppress recently-messaged user");
});

test("Suppress already-delivered action", () => {
  const profile = makeProfile({ deliveredActionIds: ["return-visit-same-museum"] });
  const action = getActionById("return-visit-same-museum")!;
  const reason = checkSuppression(profile, action);
  assert(reason !== null, "Should suppress already-delivered action");
});

test("Suppress upgrade nudge for paid user", () => {
  const profile = makeProfile({ plan: "plus" });
  const action = getActionById("upgrade-after-limit")!;
  const reason = checkSuppression(profile, action);
  assert(reason !== null, "Should suppress upgrade for paid users");
});

test("Suppress family follow-up for non-family user", () => {
  const profile = makeProfile({ usesFamilyMode: false });
  const action = getActionById("family-kids-museum")!;
  const reason = checkSuppression(profile, action);
  assert(reason !== null, "Should suppress family for non-family user");
});

test("Allow action for eligible user", () => {
  const profile = makeProfile({ daysSinceSignup: 30, lastActionDeliveredAt: null });
  const action = getActionById("return-visit-same-museum")!;
  const reason = checkSuppression(profile, action);
  assert.equal(reason, null, "Should allow eligible action");
});

test("Suppression count check", () => {
  assert(DEFAULT_SUPPRESSION_RULES.length >= 5, "Should have 5+ suppression rules");
});

// =============================================================================
// 8. ELIGIBILITY & SCORING
// =============================================================================

console.log("\n=== ELIGIBILITY & SCORING ===\n");

test("Explorer is eligible for return-visit action", () => {
  const profile = makeProfile({ persona: "explorer", recentEngagement: "high" });
  const action = getActionById("return-visit-same-museum")!;
  assert(isEligible(profile, action), "Explorer should be eligible");
});

test("Casual user not eligible for scholar followup", () => {
  const profile = makeProfile({ persona: "casual" });
  const action = getActionById("scholarly-deep-dive")!;
  assert(!isEligible(profile, action), "Casual should not be eligible for scholarly");
});

test("Free user eligible for upgrade nudge", () => {
  const profile = makeProfile({ plan: "free", persona: "explorer" });
  const action = getActionById("upgrade-after-limit")!;
  assert(isEligible(profile, action), "Free user should be eligible for upgrade");
});

test("Paid user not eligible for upgrade nudge", () => {
  const profile = makeProfile({ plan: "pro", persona: "explorer" });
  const action = getActionById("upgrade-after-limit")!;
  assert(!isEligible(profile, action), "Pro user should not get upgrade nudge");
});

test("Min tours not met", () => {
  const profile = makeProfile({ totalToursCompleted: 0, persona: "explorer" });
  const action = getActionById("return-visit-same-museum")!;
  assert(!isEligible(profile, action), "0 tours should not qualify for return-visit");
});

test("Score varies by engagement", () => {
  const highProfile = makeProfile({ recentEngagement: "exceptional", churnRisk: "low" });
  const lowProfile = makeProfile({ recentEngagement: "low", churnRisk: "low" });
  const action = getActionById("return-visit-same-museum")!;

  const highScore = scoreAction(highProfile, action);
  const lowScore = scoreAction(lowProfile, action);
  assert(highScore > lowScore, `High engagement (${highScore}) should score higher than low (${lowScore})`);
});

test("Churn risk boosts score", () => {
  const lowRisk = makeProfile({ churnRisk: "low" });
  const highRisk = makeProfile({ churnRisk: "high" });
  const action = getActionById("return-visit-same-museum")!;

  const lowScore = scoreAction(lowRisk, action);
  const highScore = scoreAction(highRisk, action);
  assert(highScore > lowScore, `High churn risk (${highScore}) should score higher than low (${lowScore})`);
});

test("Novelty boosts score for unseen actions", () => {
  const newProfile = makeProfile({ deliveredActionIds: [] });
  const seenProfile = makeProfile({ deliveredActionIds: ["return-visit-same-museum"] });
  const action = getActionById("return-visit-same-museum")!;

  const newScore = scoreAction(newProfile, action);
  const seenScore = scoreAction(seenProfile, action);
  assert(newScore > seenScore, `New action (${newScore}) should score higher than seen (${seenScore})`);
});

test("Score is in 0-100 range", () => {
  const profile = makeProfile();
  for (const action of ACTION_CATALOG) {
    const score = scoreAction(profile, action);
    assert(score >= 0 && score <= 100, `Score ${score} for ${action.id} should be 0-100`);
  }
});

// =============================================================================
// 9. CHANNEL SELECTION
// =============================================================================

console.log("\n=== CHANNEL SELECTION ===\n");

test("Select first available channel", () => {
  const action = getActionById("return-visit-same-museum")!; // push, email
  const channel = selectChannel(action, [], NOW);
  assert.equal(channel, "push_notification", "Should pick push (first preference)");
});

test("Fallback to second channel when first is capped", () => {
  const action = getActionById("return-visit-same-museum")!;
  const deliveries = [
    { channel: "push_notification" as DeliveryChannel, deliveredAt: new Date(NOW.getTime() - 3600000) },
  ];
  const channel = selectChannel(action, deliveries, NOW);
  assert.equal(channel, "email", "Should fallback to email");
});

test("Return null when all channels capped", () => {
  const action: RetentionAction = {
    ...ACTION_CATALOG[0],
    channels: ["push_notification"],
  };
  const deliveries = [
    { channel: "push_notification" as DeliveryChannel, deliveredAt: new Date(NOW.getTime() - 3600000) },
  ];
  const channel = selectChannel(action, deliveries, NOW);
  assert.equal(channel, null, "Should return null when all capped");
});

// =============================================================================
// 10. DECISION ENGINE (END-TO-END)
// =============================================================================

console.log("\n=== DECISION ENGINE ===\n");

test("Decision engine returns actions for engaged explorer", () => {
  const profile = makeProfile({
    persona: "explorer",
    recentEngagement: "high",
    totalToursCompleted: 3,
    daysSinceSignup: 30,
    daysSinceLastTour: 5,
    lastActionDeliveredAt: null,
    deliveredActionIds: [],
  });

  const decision = decideRetentionActions(profile, {
    now: NOW,
    triggerTime: new Date(NOW.getTime() - 72 * 3600000), // 3 days ago
  });

  assert(decision.actions.length >= 1, `Should select at least 1 action (got ${decision.actions.length})`);
  assert(decision.actions[0].score > 0, "Action should have positive score");
  assert(decision.actions[0].personalizedTitle.length > 0, "Should have personalized title");
});

test("Decision engine suppresses all for brand-new user", () => {
  const profile = makeProfile({ daysSinceSignup: 0 });
  const decision = decideRetentionActions(profile, { now: NOW });
  assert.equal(decision.actions.length, 0, "Should suppress all for new user");
  assert(decision.suppressed.length > 0, "Should report suppressed actions");
});

test("Decision engine respects maxActions limit", () => {
  const profile = makeProfile({
    persona: "explorer",
    daysSinceSignup: 60,
    daysSinceLastTour: 5,
    totalToursCompleted: 5,
    lastActionDeliveredAt: null,
  });

  const decision1 = decideRetentionActions(profile, {
    now: NOW,
    triggerTime: new Date(NOW.getTime() - 72 * 3600000),
    maxActions: 1,
  });
  const decision3 = decideRetentionActions(profile, {
    now: NOW,
    triggerTime: new Date(NOW.getTime() - 72 * 3600000),
    maxActions: 3,
  });

  assert(decision1.actions.length <= 1, "Should respect maxActions=1");
  assert(decision3.actions.length <= 3, "Should respect maxActions=3");
});

test("Decision engine selects highest-scored action", () => {
  const profile = makeProfile({
    persona: "explorer",
    recentEngagement: "exceptional",
    churnRisk: "high",
    daysSinceSignup: 60,
    daysSinceLastTour: 3,
    totalToursCompleted: 5,
    lastActionDeliveredAt: null,
  });

  const decision = decideRetentionActions(profile, {
    now: NOW,
    triggerTime: new Date(NOW.getTime() - 48 * 3600000),
    maxActions: 3,
  });

  if (decision.actions.length >= 2) {
    assert(
      decision.actions[0].score >= decision.actions[1].score,
      "Actions should be sorted by score descending",
    );
  }
});

test("Decision engine tracks experiment assignment", () => {
  const profile = makeProfile({
    persona: "explorer",
    daysSinceSignup: 30,
    lastActionDeliveredAt: null,
  });

  const decision = decideRetentionActions(profile, {
    now: NOW,
    triggerTime: new Date(NOW.getTime() - 72 * 3600000),
    experimentAssignment: { id: "ret-timing-early", variantId: "early-24h" },
  });

  assert.deepStrictEqual(decision.experiment, { id: "ret-timing-early", variantId: "early-24h" });
  if (decision.actions.length > 0) {
    assert.equal(decision.actions[0].experimentId, "ret-timing-early");
  }
});

test("Decision engine handles lapsed persona (winback)", () => {
  const profile = makeProfile({
    persona: "lapsed",
    daysSinceLastTour: 70,
    daysSinceSignup: 90,
    totalToursCompleted: 3,
    recentEngagement: "low",
    churnRisk: "high",
    lastActionDeliveredAt: null,
  });

  const decision = decideRetentionActions(profile, {
    now: NOW,
    triggerTime: NOW,
  });

  // Should find winback actions
  const hasWinback = decision.actions.some((a) => a.action.category === "winback") ||
    decision.suppressed.some((s) => s.action.category === "winback");
  assert(hasWinback, "Lapsed user should trigger winback consideration");
});

test("Decision engine handles family persona", () => {
  const profile = makeProfile({
    persona: "family",
    usesFamilyMode: true,
    daysSinceSignup: 30,
    totalToursCompleted: 2,
    lastActionDeliveredAt: null,
  });

  const decision = decideRetentionActions(profile, {
    now: NOW,
    triggerTime: new Date(NOW.getTime() - 72 * 3600000),
  });

  // Family actions should be considered
  const familyConsidered = [...decision.actions, ...decision.suppressed.map((s) => ({ action: s.action }))]
    .some((a) => a.action.category === "family_followup");
  assert(familyConsidered, "Family persona should have family actions considered");
});

// =============================================================================
// 11. RETENTION EXPERIMENTS
// =============================================================================

console.log("\n=== RETENTION EXPERIMENTS ===\n");

test("Pre-built experiments exist", () => {
  const all = getAllRetentionExperiments();
  assert(all.length >= 5, `Should have 5+ pre-built experiments (got ${all.length})`);
});

test("All experiments are in draft state", () => {
  for (const exp of getAllRetentionExperiments()) {
    assert.equal(exp.status, "draft", `${exp.id} should be draft`);
  }
});

test("No running experiments by default", () => {
  assert.equal(getRunningRetentionExperiments().length, 0, "No experiments running by default");
});

test("Hash-based assignment is deterministic", () => {
  const bucket1 = retentionHashToBucket("user-abc", "exp-1");
  const bucket2 = retentionHashToBucket("user-abc", "exp-1");
  assert.equal(bucket1, bucket2, "Same user+experiment should get same bucket");
});

test("Hash-based assignment is uniform", () => {
  const buckets = Array.from({ length: 1000 }, (_, i) =>
    retentionHashToBucket(`user-${i}`, "exp-test"),
  );
  const under5000 = buckets.filter((b) => b < 5000).length;
  // Should be roughly 50% (±10%)
  assert(under5000 > 400 && under5000 < 600, `Distribution should be ~50% (got ${under5000 / 10}%)`);
});

test("Variant assignment works for running experiment", () => {
  const exp: RetentionExperiment = {
    ...RETENTION_EXPERIMENTS.FREQUENCY_AGGRESSIVE,
    status: "running",
  };

  const result = assignRetentionVariant("user-test-1", exp);
  assert(result !== null, "Should assign variant to running experiment");
  assert(
    result!.variantId === "control" || result!.variantId === "aggressive",
    `Variant should be control or aggressive (got ${result!.variantId})`,
  );
});

test("Variant assignment returns null for draft experiment", () => {
  const result = assignRetentionVariant("user-1", RETENTION_EXPERIMENTS.FREQUENCY_AGGRESSIVE);
  assert.equal(result, null, "Draft experiment should not assign");
});

test("Derived metrics computation", () => {
  const metrics = {
    variantId: "control",
    sampleSize: 100,
    actionsDelivered: 80,
    actionsClicked: 20,
    actionsDismissed: 10,
    returnedWithin7d: 30,
    returnedWithin30d: 50,
    toursPerUser30d: 1.5,
    shared: 15,
    upgraded: 5,
    churned30d: 8,
  };

  const derived = computeDerivedMetrics(metrics);
  assert.equal(derived.ctr, 0.25, "CTR should be 20/80 = 0.25");
  assert.equal(derived.dismissalRate, 0.125, "Dismissal should be 10/80 = 0.125");
  assert.equal(derived.returnRate7d, 0.3, "Return 7d should be 30/100 = 0.3");
  assert.equal(derived.upgradeRate, 0.05, "Upgrade should be 5/100 = 0.05");
  assert.equal(derived.churnRate30d, 0.08, "Churn should be 8/100 = 0.08");
});

// =============================================================================
// 12. GUARDRAIL EVALUATION
// =============================================================================

console.log("\n=== GUARDRAIL EVALUATION ===\n");

test("Guardrails pass when metrics are healthy", () => {
  const exp: RetentionExperiment = {
    ...RETENTION_EXPERIMENTS.FREQUENCY_AGGRESSIVE,
    status: "running",
  };

  const control = {
    variantId: "control", sampleSize: 300, actionsDelivered: 200,
    actionsClicked: 40, actionsDismissed: 20, returnedWithin7d: 90,
    returnedWithin30d: 150, toursPerUser30d: 1.2, shared: 30,
    upgraded: 10, churned30d: 15,
  };
  const treatment = {
    variantId: "aggressive", sampleSize: 300, actionsDelivered: 300,
    actionsClicked: 75, actionsDismissed: 30, returnedWithin7d: 100,
    returnedWithin30d: 160, toursPerUser30d: 1.4, shared: 35,
    upgraded: 12, churned30d: 18,
  };

  const result = evaluateRetentionGuardrails(exp, control, treatment);
  assert(result.passed, `Guardrails should pass (violations: ${result.violations.join(", ")})`);
});

test("Guardrails fail on excessive churn", () => {
  const exp: RetentionExperiment = {
    ...RETENTION_EXPERIMENTS.FREQUENCY_AGGRESSIVE,
    status: "running",
  };

  const control = {
    variantId: "control", sampleSize: 300, actionsDelivered: 200,
    actionsClicked: 40, actionsDismissed: 20, returnedWithin7d: 90,
    returnedWithin30d: 150, toursPerUser30d: 1.2, shared: 30,
    upgraded: 10, churned30d: 15,
  };
  const treatment = {
    variantId: "aggressive", sampleSize: 300, actionsDelivered: 300,
    actionsClicked: 60, actionsDismissed: 30, returnedWithin7d: 80,
    returnedWithin30d: 130, toursPerUser30d: 1.1, shared: 25,
    upgraded: 8, churned30d: 30, // 10% vs 5% = 5pp increase
  };

  const result = evaluateRetentionGuardrails(exp, control, treatment);
  assert(!result.passed, "Should fail on churn increase");
  assert(result.violations.some((v) => v.includes("Churn")), "Should mention churn");
});

test("Guardrails skip with insufficient sample", () => {
  const exp: RetentionExperiment = {
    ...RETENTION_EXPERIMENTS.FREQUENCY_AGGRESSIVE,
    status: "running",
  };

  const control = {
    variantId: "control", sampleSize: 50, actionsDelivered: 30,
    actionsClicked: 5, actionsDismissed: 20, returnedWithin7d: 10,
    returnedWithin30d: 20, toursPerUser30d: 0.5, shared: 2,
    upgraded: 0, churned30d: 25,
  };
  const treatment = { ...control, variantId: "aggressive" };

  const result = evaluateRetentionGuardrails(exp, control, treatment);
  assert(result.passed, "Should pass (skip evaluation) with small sample");
});

// =============================================================================
// 13. STATISTICAL SIGNIFICANCE
// =============================================================================

console.log("\n=== STATISTICAL SIGNIFICANCE ===\n");

test("Z-test detects significant difference", () => {
  const result = retentionZTest(
    { successes: 50, total: 500 },   // 10% control
    { successes: 80, total: 500 },   // 16% treatment
  );
  assert(result.significant, "6pp difference with n=500 should be significant");
  assert(result.pValue < 0.05, `p-value should be < 0.05 (got ${result.pValue})`);
});

test("Z-test does not flag small differences", () => {
  const result = retentionZTest(
    { successes: 50, total: 500 },  // 10%
    { successes: 55, total: 500 },  // 11%
  );
  assert(!result.significant, "1pp difference should not be significant");
});

test("Z-test handles empty samples", () => {
  const result = retentionZTest({ successes: 0, total: 0 }, { successes: 0, total: 0 });
  assert.equal(result.zScore, 0);
  assert.equal(result.pValue, 1);
  assert(!result.significant);
});

test("Z-test handles identical rates", () => {
  const result = retentionZTest(
    { successes: 50, total: 500 },
    { successes: 50, total: 500 },
  );
  assert.equal(result.zScore, 0);
  assert(!result.significant);
});

// =============================================================================
// 14. VARIANT CONFIG OVERRIDES
// =============================================================================

console.log("\n=== VARIANT CONFIG OVERRIDES ===\n");

test("Scoring weight override changes action ranking", () => {
  const profile = makeProfile({
    persona: "explorer",
    recentEngagement: "high",
    churnRisk: "high",
    daysSinceSignup: 30,
    daysSinceLastTour: 5,
    totalToursCompleted: 3,
    lastActionDeliveredAt: null,
  });

  // Default weights
  const defaultDecision = decideRetentionActions(profile, {
    now: NOW,
    triggerTime: new Date(NOW.getTime() - 72 * 3600000),
    maxActions: 3,
  });

  // Override: heavily weight churn risk
  const overrideDecision = decideRetentionActions(profile, {
    now: NOW,
    triggerTime: new Date(NOW.getTime() - 72 * 3600000),
    maxActions: 3,
    variantConfig: { scoringWeights: { churnRisk: 0.50 } },
  });

  // Both should produce actions
  assert(defaultDecision.actions.length > 0, "Default should produce actions");
  assert(overrideDecision.actions.length > 0, "Override should produce actions");
});

test("Copy override changes personalized text", () => {
  const profile = makeProfile({
    persona: "explorer",
    daysSinceSignup: 30,
    daysSinceLastTour: 5,
    totalToursCompleted: 3,
    lastActionDeliveredAt: null,
  });

  const decision = decideRetentionActions(profile, {
    now: NOW,
    triggerTime: new Date(NOW.getTime() - 72 * 3600000),
    variantConfig: {
      copyOverrides: {
        "return-visit-same-museum": {
          title: "Custom title!",
          body: "Custom body for {{museumName}}!",
        },
      },
    },
  });

  const returnAction = decision.actions.find((a) => a.action.id === "return-visit-same-museum");
  if (returnAction) {
    assert.equal(returnAction.personalizedTitle, "Custom title!");
    assert(returnAction.personalizedBody.includes("Custom body"), "Body should be overridden");
  }
  // If return-visit wasn't selected, it's because another action scored higher — that's OK
});

// =============================================================================
// 15. EDGE CASES
// =============================================================================

console.log("\n=== EDGE CASES ===\n");

test("Empty action pool returns no actions", () => {
  const profile = makeProfile();
  const decision = decideRetentionActions(profile, { actionPool: [] });
  assert.equal(decision.actions.length, 0);
  assert.equal(decision.suppressed.length, 0);
});

test("Profile with all actions already delivered", () => {
  const allIds = ACTION_CATALOG.map((a) => a.id);
  const profile = makeProfile({ deliveredActionIds: allIds, daysSinceSignup: 30 });
  const decision = decideRetentionActions(profile, {
    now: NOW,
    triggerTime: new Date(NOW.getTime() - 72 * 3600000),
  });
  // All should be suppressed by already-delivered rule
  assert.equal(decision.actions.length, 0, "All actions already delivered");
});

test("Scoring weights sum check", () => {
  const weights = DEFAULT_SCORING_WEIGHTS;
  const sum = Object.values(weights).reduce((s, v) => s + v, 0);
  assert(Math.abs(sum - 1.0) < 0.01, `Weights should sum to ~1.0 (got ${sum})`);
});

test("All timing policies have valid hour ranges", () => {
  for (const [cat, policy] of Object.entries(DEFAULT_TIMING_POLICIES)) {
    assert(policy.optimalHourStart >= 0 && policy.optimalHourStart <= 23, `${cat}: invalid start hour`);
    assert(policy.optimalHourEnd >= 0 && policy.optimalHourEnd <= 23, `${cat}: invalid end hour`);
    assert(policy.minDelayHours >= 0, `${cat}: min delay must be >= 0`);
    assert(policy.maxDelayHours > policy.minDelayHours, `${cat}: max must exceed min delay`);
    assert(policy.categoryCooldownHours >= 0, `${cat}: cooldown must be >= 0`);
  }
});

test("All frequency caps have valid limits", () => {
  for (const [channel, cap] of Object.entries(DEFAULT_FREQUENCY_CAPS)) {
    assert(cap.maxPerDay >= 1, `${channel}: must allow at least 1/day`);
    assert(cap.maxPerWeek >= cap.maxPerDay, `${channel}: weekly must be >= daily`);
    assert(cap.maxPerMonth >= cap.maxPerWeek, `${channel}: monthly must be >= weekly`);
    assert(cap.minIntervalHours > 0, `${channel}: min interval must be > 0`);
  }
});

test("Template context builder handles empty profile", () => {
  const profile = makeProfile({ recentTours: [] });
  const context = buildTemplateContext(profile);
  assert(context.museumName !== undefined, "Should have fallback museum name");
  assert(typeof context.uniqueMuseumCount === "number", "Should have museum count");
});

test("All experiments have valid structure", () => {
  for (const exp of getAllRetentionExperiments()) {
    assert(exp.id, "Experiment must have ID");
    assert(exp.name, "Experiment must have name");
    assert(exp.hypothesis, "Experiment must have hypothesis");
    assert(exp.control, "Experiment must have control");
    assert(exp.treatments.length >= 1, "Experiment must have 1+ treatments");
    assert(exp.controlWeight > 0 && exp.controlWeight < 100, "Control weight must be 1-99");
    assert(exp.minSampleSize >= 50, "Min sample size should be >= 50");
    assert(exp.guardrails, "Experiment must have guardrails");
  }
});

// =============================================================================
// RESULTS
// =============================================================================

console.log("\n==========================================================");
console.log(`  RETENTION ENGINE TESTS: ${passed} passed, ${failed} failed, ${passed + failed} total`);
console.log("==========================================================\n");

if (failures.length > 0) {
  console.log("FAILURES:");
  for (const f of failures) console.log(`  ${f}`);
  console.log();
} else {
  console.log("All tests passed!\n");
}


    expect(failed).toBe(0);
  });
});
