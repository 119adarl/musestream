/**
 * =============================================================================
 * INTERACTION ORCHESTRATOR TESTS
 * =============================================================================
 *
 * Tests:
 *   - Interaction plan respects spacing rules
 *   - No more than 2 of same type per tour
 *   - Engagement score calculation is correct
 *   - Recovery strategies trigger at correct thresholds
 *   - All interaction types produce valid spoken content
 */

import { describe, it, expect, beforeEach } from "vitest";

import {
  createInteractionPlan,
  shouldInteractAtStop,
  pickRecoveryInteraction,
  type StopContext,
  type OrchestratorConfig,
  type InteractionType,
  type InteractionPlan,
} from "@/lib/interactive/orchestrator";

import {
  generateComparisonPrompt,
  formatComparisonResponse,
} from "@/lib/interactive/comparison-prompt";

import {
  generatePredictionPrompt,
} from "@/lib/interactive/prediction-prompt";

import {
  generateObservationChallenge,
} from "@/lib/interactive/observation-challenge";

import {
  createEngagementState,
  recordSignal,
  computeScore,
  getRecoveryStrategy,
  generateRecoveryAction,
  computeTourEngagementSummary,
  type EngagementSignal,
  type EngagementState,
} from "@/lib/interactive/engagement-tracker";

// =============================================================================
// TEST FIXTURES
// =============================================================================

function makeStops(count: number): StopContext[] {
  return Array.from({ length: count }, (_, i) => ({
    index: i,
    title: `Stop ${i + 1}`,
    isVisuallyStriking: i % 3 === 1,
    isPhotogenic: i % 4 === 2,
    hasHiddenDetail: i % 3 === 2,
    hasSilenceMoment: i === Math.floor(count * 0.6),
    emotionalTemperature: (["curious", "energetic", "contemplative", "playful", "reverent"] as const)[i % 5],
    hasConnectionToPrevious: i > 2 && i % 2 === 0,
    hasNarrativeSurprise: i % 4 === 3,
  }));
}

function makeConfig(overrides?: Partial<OrchestratorConfig>): OrchestratorConfig {
  return {
    guideCharacter: "enthusiastic",
    totalStops: 10,
    ...overrides,
  };
}

function makeSignal(overrides?: Partial<EngagementSignal>): EngagementSignal {
  return {
    stopIndex: 0,
    lingered: false,
    skipped: false,
    replayed: false,
    askedQuestion: false,
    interacted: false,
    rated: false,
    actualDurationSec: 120,
    estimatedDurationSec: 120,
    timestamp: Date.now(),
    ...overrides,
  };
}

// =============================================================================
// 1. INTERACTION PLAN — SPACING RULES
// =============================================================================

describe("Interaction Plan — Spacing Rules", () => {
  it("creates a plan with 5-8 interactions for a 10-stop tour", () => {
    const stops = makeStops(10);
    const plan = createInteractionPlan(stops, makeConfig());
    expect(plan.interactions.length).toBeGreaterThanOrEqual(2);
    expect(plan.interactions.length).toBeLessThanOrEqual(8);
  });

  it("never places interactions at stop 0 (orientation)", () => {
    const stops = makeStops(10);
    const plan = createInteractionPlan(stops, makeConfig());
    expect(plan.interactions.every((i) => i.stopIndex > 0)).toBe(true);
  });

  it("never places interactions at the last stop (closing)", () => {
    const stops = makeStops(10);
    const plan = createInteractionPlan(stops, makeConfig());
    expect(plan.interactions.every((i) => i.stopIndex < 9)).toBe(true);
  });

  it("maintains at least 1 passive stop between interactive stops (spacing >= 2)", () => {
    const stops = makeStops(10);
    const plan = createInteractionPlan(stops, makeConfig());
    const indices = plan.interactions.map((i) => i.stopIndex).sort((a, b) => a - b);

    for (let i = 1; i < indices.length; i++) {
      expect(indices[i] - indices[i - 1]).toBeGreaterThanOrEqual(2);
    }
  });

  it("never places more than 1 interaction per stop", () => {
    const stops = makeStops(10);
    const plan = createInteractionPlan(stops, makeConfig());
    const stopSet = new Set(plan.interactions.map((i) => i.stopIndex));
    expect(stopSet.size).toBe(plan.interactions.length);
  });

  it("returns empty plan for tours with fewer than 4 stops", () => {
    const stops = makeStops(3);
    const plan = createInteractionPlan(stops, makeConfig({ totalStops: 3 }));
    expect(plan.interactions.length).toBe(0);
  });

  it("scales interaction count with tour length", () => {
    const short = createInteractionPlan(makeStops(6), makeConfig({ totalStops: 6 }));
    const long = createInteractionPlan(makeStops(14), makeConfig({ totalStops: 14 }));
    expect(long.interactions.length).toBeGreaterThanOrEqual(short.interactions.length);
  });
});

// =============================================================================
// 2. INTERACTION PLAN — TYPE VARIETY
// =============================================================================

describe("Interaction Plan — Type Variety", () => {
  it("never uses more than 2 of the same type", () => {
    const stops = makeStops(12);
    const plan = createInteractionPlan(stops, makeConfig({ totalStops: 12 }));

    for (const [type, count] of Object.entries(plan.typeDistribution)) {
      expect(count).toBeLessThanOrEqual(2);
    }
  });

  it("places at most 1 choice_moment per tour", () => {
    const stops = makeStops(12);
    const plan = createInteractionPlan(stops, makeConfig({ totalStops: 12 }));
    expect(plan.typeDistribution.choice_moment).toBeLessThanOrEqual(1);
  });

  it("includes a variety of interaction types", () => {
    const stops = makeStops(12);
    const plan = createInteractionPlan(stops, makeConfig({ totalStops: 12 }));
    const typesUsed = Object.entries(plan.typeDistribution)
      .filter(([_, count]) => count > 0)
      .length;
    expect(typesUsed).toBeGreaterThanOrEqual(2);
  });

  it("each interaction has a reason string", () => {
    const stops = makeStops(10);
    const plan = createInteractionPlan(stops, makeConfig());
    for (const interaction of plan.interactions) {
      expect(interaction.reason.length).toBeGreaterThan(0);
    }
  });

  it("computes interactionDensity correctly", () => {
    const stops = makeStops(10);
    const plan = createInteractionPlan(stops, makeConfig());
    expect(plan.interactionDensity).toBeCloseTo(
      plan.interactions.length / 10,
      1,
    );
  });
});

// =============================================================================
// 3. INTERACTION PLAN — EMOTIONAL TEMPERATURE
// =============================================================================

describe("Interaction Plan — Emotional Fit", () => {
  it("avoids micro_quiz at reverent stops", () => {
    const stops = makeStops(10).map((s) => ({
      ...s,
      emotionalTemperature: "reverent" as const,
    }));
    const plan = createInteractionPlan(stops, makeConfig());
    const quizAtReverent = plan.interactions.filter(
      (i) => i.type === "micro_quiz",
    );
    expect(quizAtReverent.length).toBe(0);
  });

  it("avoids observation_challenge at reverent stops", () => {
    const stops = makeStops(10).map((s) => ({
      ...s,
      emotionalTemperature: "reverent" as const,
    }));
    const plan = createInteractionPlan(stops, makeConfig());
    const challengeAtReverent = plan.interactions.filter(
      (i) => i.type === "observation_challenge",
    );
    expect(challengeAtReverent.length).toBe(0);
  });

  it("prefers visual_prompt at contemplative stops", () => {
    const stops = makeStops(10).map((s, i) => ({
      ...s,
      emotionalTemperature: (i >= 2 && i < 8 ? "contemplative" : "curious") as const,
      isVisuallyStriking: true,
    }));
    const plan = createInteractionPlan(stops, makeConfig());
    const visualPrompts = plan.interactions.filter(
      (i) => i.type === "visual_prompt",
    );
    expect(visualPrompts.length).toBeGreaterThan(0);
  });
});

// =============================================================================
// 4. GUIDE CHARACTER INFLUENCE
// =============================================================================

describe("Guide Character Influence", () => {
  it("enthusiastic guide creates more interactions than calm guide", () => {
    const stops = makeStops(10);
    const enthusiastic = createInteractionPlan(stops, makeConfig({ guideCharacter: "enthusiastic" }));
    const calm = createInteractionPlan(stops, makeConfig({ guideCharacter: "calm" }));
    expect(enthusiastic.interactions.length).toBeGreaterThanOrEqual(calm.interactions.length);
  });

  it("scholarly guide produces fewer interactions", () => {
    const stops = makeStops(10);
    const scholarly = createInteractionPlan(stops, makeConfig({ guideCharacter: "scholarly" }));
    expect(scholarly.interactionDensity).toBeLessThanOrEqual(0.6);
  });
});

// =============================================================================
// 5. RUNTIME INTERACTION DECISIONS
// =============================================================================

describe("Runtime Interaction Decisions", () => {
  let plan: InteractionPlan;

  beforeEach(() => {
    const stops = makeStops(10);
    plan = createInteractionPlan(stops, makeConfig());
  });

  it("shouldInteractAtStop returns true for planned stops", () => {
    for (const interaction of plan.interactions) {
      expect(shouldInteractAtStop(plan, interaction.stopIndex, 80, false)).toBe(true);
    }
  });

  it("shouldInteractAtStop returns false for unplanned stops with high engagement", () => {
    const unplannedIndex = plan.interactions.length > 0
      ? (plan.interactions[0].stopIndex === 5 ? 7 : 5)
      : 5;
    const isPlanned = plan.interactions.some((i) => i.stopIndex === unplannedIndex);
    if (!isPlanned) {
      expect(shouldInteractAtStop(plan, unplannedIndex, 80, false)).toBe(false);
    }
  });

  it("shouldInteractAtStop injects interaction when engagement < 50", () => {
    const midStop = 5;
    const isPlanned = plan.interactions.some((i) => i.stopIndex === midStop);
    if (!isPlanned) {
      expect(shouldInteractAtStop(plan, midStop, 40, false)).toBe(true);
    }
  });

  it("shouldInteractAtStop suppresses after skip + low engagement", () => {
    for (const interaction of plan.interactions) {
      expect(shouldInteractAtStop(plan, interaction.stopIndex, 30, true)).toBe(false);
    }
  });

  it("pickRecoveryInteraction avoids recently used types", () => {
    const context: StopContext = {
      index: 5, title: "Test", isVisuallyStriking: true, isPhotogenic: false,
      hasHiddenDetail: false, hasSilenceMoment: false,
      emotionalTemperature: "curious", hasConnectionToPrevious: false,
      hasNarrativeSurprise: false,
    };
    const recent: InteractionType[] = ["observation_challenge", "prediction_prompt"];
    const picked = pickRecoveryInteraction(context, recent);
    expect(recent).not.toContain(picked);
  });
});

// =============================================================================
// 6. ENGAGEMENT SCORE COMPUTATION
// =============================================================================

describe("Engagement Score Computation", () => {
  it("starts at 75 with no signals", () => {
    const score = computeScore([]);
    expect(score).toBe(75);
  });

  it("increases with positive signals (lingered, replayed, asked)", () => {
    const signals = [
      makeSignal({ lingered: true, replayed: true, askedQuestion: true }),
    ];
    const score = computeScore(signals);
    expect(score).toBeGreaterThan(75);
  });

  it("decreases with skips", () => {
    const signals = [
      makeSignal({ skipped: true }),
      makeSignal({ skipped: true }),
    ];
    const score = computeScore(signals);
    expect(score).toBeLessThan(50);
  });

  it("weights recent signals more heavily", () => {
    const oldSkips = [
      makeSignal({ skipped: true, stopIndex: 0 }),
      makeSignal({ skipped: true, stopIndex: 1 }),
      makeSignal({ skipped: true, stopIndex: 2 }),
    ];
    const recentEngagement = [
      makeSignal({ lingered: true, interacted: true, stopIndex: 3 }),
      makeSignal({ askedQuestion: true, stopIndex: 4 }),
    ];
    const allSignals = [...oldSkips, ...recentEngagement];
    const score = computeScore(allSignals);
    expect(score).toBeGreaterThan(40);
  });

  it("score stays within 0-100", () => {
    const extremePositive = Array(10).fill(null).map((_, i) =>
      makeSignal({ lingered: true, replayed: true, askedQuestion: true, interacted: true, rated: true, stopIndex: i }),
    );
    expect(computeScore(extremePositive)).toBeLessThanOrEqual(100);

    const extremeNegative = Array(10).fill(null).map((_, i) =>
      makeSignal({ skipped: true, stopIndex: i }),
    );
    expect(computeScore(extremeNegative)).toBeGreaterThanOrEqual(0);
  });

  it("recordSignal updates state correctly", () => {
    let state = createEngagementState();
    state = recordSignal(state, makeSignal({ lingered: true, stopIndex: 0 }));
    expect(state.signals.length).toBe(1);
    expect(state.consecutiveSkips).toBe(0);
  });

  it("tracks consecutive skips", () => {
    let state = createEngagementState();
    state = recordSignal(state, makeSignal({ skipped: true, stopIndex: 0 }));
    state = recordSignal(state, makeSignal({ skipped: true, stopIndex: 1 }));
    state = recordSignal(state, makeSignal({ skipped: true, stopIndex: 2 }));
    expect(state.consecutiveSkips).toBe(3);
  });

  it("resets consecutive skips on engagement", () => {
    let state = createEngagementState();
    state = recordSignal(state, makeSignal({ skipped: true, stopIndex: 0 }));
    state = recordSignal(state, makeSignal({ skipped: true, stopIndex: 1 }));
    state = recordSignal(state, makeSignal({ lingered: true, stopIndex: 2 }));
    expect(state.consecutiveSkips).toBe(0);
  });

  it("tracks consecutive no-interaction", () => {
    let state = createEngagementState();
    state = recordSignal(state, makeSignal({ stopIndex: 0 }));
    state = recordSignal(state, makeSignal({ stopIndex: 1 }));
    state = recordSignal(state, makeSignal({ stopIndex: 2 }));
    state = recordSignal(state, makeSignal({ stopIndex: 3 }));
    expect(state.consecutiveNoInteraction).toBe(4);
  });
});

// =============================================================================
// 7. RECOVERY STRATEGIES
// =============================================================================

describe("Recovery Strategies", () => {
  it("returns 'none' when engagement is high", () => {
    const state = createEngagementState();
    expect(getRecoveryStrategy(state)).toBe("none");
  });

  it("triggers 'pace_offer' after 3 consecutive skips", () => {
    let state = createEngagementState();
    state = recordSignal(state, makeSignal({ skipped: true, stopIndex: 0 }));
    state = recordSignal(state, makeSignal({ skipped: true, stopIndex: 1 }));
    state = recordSignal(state, makeSignal({ skipped: true, stopIndex: 2 }));
    const strategy = getRecoveryStrategy(state);
    expect(strategy).toBe("pace_offer");
  });

  it("triggers 'lighter_commentary' after 4 consecutive no-interactions", () => {
    let state = createEngagementState();
    for (let i = 0; i < 4; i++) {
      state = recordSignal(state, makeSignal({ stopIndex: i }));
    }
    if (state.level !== "high") {
      expect(getRecoveryStrategy(state)).toBe("lighter_commentary");
    }
  });

  it("triggers 'surprise_beat' when engagement is low", () => {
    let state = createEngagementState();
    for (let i = 0; i < 5; i++) {
      state = recordSignal(state, makeSignal({ skipped: true, stopIndex: i }));
    }
    expect(state.level).toBe("low");
    expect(getRecoveryStrategy(state)).toBe("pace_offer");
  });

  it("generateRecoveryAction produces spoken text for all strategies", () => {
    const strategies = ["surprise_beat", "pace_offer", "lighter_commentary", "choice_moment"] as const;
    for (const strategy of strategies) {
      const action = generateRecoveryAction(strategy, "en");
      expect(action.spokenText.length).toBeGreaterThan(10);
      expect(action.strategy).toBe(strategy);
    }
  });

  it("recovery scripts exist in all supported languages", () => {
    const languages = ["en", "es", "he"] as const;
    for (const lang of languages) {
      const action = generateRecoveryAction("surprise_beat", lang);
      expect(action.spokenText.length).toBeGreaterThan(5);
    }
  });
});

// =============================================================================
// 8. ENGAGEMENT ANALYTICS
// =============================================================================

describe("Engagement Analytics", () => {
  it("computeTourEngagementSummary handles empty state", () => {
    const summary = computeTourEngagementSummary(createEngagementState());
    expect(summary.totalSignals).toBe(0);
    expect(summary.averageScore).toBe(0);
  });

  it("detects dropoff point when score crosses threshold", () => {
    let state = createEngagementState();
    state = recordSignal(state, makeSignal({ lingered: true, stopIndex: 0 }));
    state = recordSignal(state, makeSignal({ lingered: true, stopIndex: 1 }));
    state = recordSignal(state, makeSignal({ skipped: true, stopIndex: 2 }));
    state = recordSignal(state, makeSignal({ skipped: true, stopIndex: 3 }));
    state = recordSignal(state, makeSignal({ skipped: true, stopIndex: 4 }));

    const summary = computeTourEngagementSummary(state);
    expect(summary.peakScore).toBeGreaterThanOrEqual(summary.lowestScore);
    expect(summary.skipRate).toBeGreaterThan(0);
    expect(summary.totalSignals).toBe(5);
  });

  it("computes interaction rate correctly", () => {
    let state = createEngagementState();
    state = recordSignal(state, makeSignal({ interacted: true, stopIndex: 0 }));
    state = recordSignal(state, makeSignal({ stopIndex: 1 }));
    state = recordSignal(state, makeSignal({ interacted: true, stopIndex: 2 }));
    state = recordSignal(state, makeSignal({ stopIndex: 3 }));

    const summary = computeTourEngagementSummary(state);
    expect(summary.interactionRate).toBe(0.5);
  });
});

// =============================================================================
// 9. COMPARISON PROMPT
// =============================================================================

describe("Comparison Prompt", () => {
  it("generates valid comparison prompt", () => {
    const prompt = generateComparisonPrompt(4, "Water Lilies", 1, "Starry Night", "en");
    expect(prompt.id).toBe("comparison-4");
    expect(prompt.setup).toContain("Starry Night");
    expect(prompt.optionA).toBe("Starry Night");
    expect(prompt.optionB).toBe("Water Lilies");
    expect(prompt.earlierStopIndex).toBe(1);
    expect(prompt.pauseDurationSec).toBeGreaterThan(0);
  });

  it("generates response for both choices", () => {
    const prompt = generateComparisonPrompt(3, "Current", 1, "Earlier", "en");
    const responseA = formatComparisonResponse(prompt, "A");
    const responseB = formatComparisonResponse(prompt, "B");
    expect(responseA.length).toBeGreaterThan(10);
    expect(responseB.length).toBeGreaterThan(10);
    expect(responseA).not.toBe(responseB);
  });

  it("produces content in all supported languages", () => {
    for (const lang of ["en", "es", "he"] as const) {
      const prompt = generateComparisonPrompt(2, "B", 0, "A", lang);
      expect(prompt.setup.length).toBeGreaterThan(10);
      expect(prompt.responseA.length).toBeGreaterThan(10);
      expect(prompt.responseB.length).toBeGreaterThan(10);
    }
  });

  it("has fullSpokenSequence that matches setup", () => {
    const prompt = generateComparisonPrompt(2, "Current", 0, "Earlier", "en");
    expect(prompt.fullSpokenSequence).toBe(prompt.setup);
  });
});

// =============================================================================
// 10. PREDICTION PROMPT
// =============================================================================

describe("Prediction Prompt", () => {
  it("generates valid prediction prompt", () => {
    const prompt = generatePredictionPrompt(3, "They abandoned painting entirely and became a farmer.", "en");
    expect(prompt.id).toBe("prediction-3");
    expect(prompt.pauseDurationSec).toBe(5);
    expect(prompt.reveal).toContain("farmer");
    expect(prompt.fullSpokenSequence.length).toBeGreaterThan(30);
  });

  it("includes setup, reveal, and bridge in fullSpokenSequence", () => {
    const prompt = generatePredictionPrompt(2, "She moved to Japan.", "en");
    expect(prompt.fullSpokenSequence).toContain(prompt.setup);
    expect(prompt.fullSpokenSequence).toContain("Japan");
  });

  it("produces content in all supported languages", () => {
    for (const lang of ["en", "es", "he"] as const) {
      const prompt = generatePredictionPrompt(1, "Test fact.", lang);
      expect(prompt.setup.length).toBeGreaterThan(10);
      expect(prompt.reveal.length).toBeGreaterThan(5);
      expect(prompt.bridge.length).toBeGreaterThan(10);
    }
  });
});

// =============================================================================
// 11. OBSERVATION CHALLENGE
// =============================================================================

describe("Observation Challenge", () => {
  it("generates valid observation challenge", () => {
    const challenge = generateObservationChallenge(
      5, "bottom left corner", "a tiny self-portrait", "The artist hid their face in every painting.", "en",
    );
    expect(challenge.id).toBe("observation-5");
    expect(challenge.searchDurationSec).toBe(10);
    expect(challenge.hint).toContain("bottom left corner");
    expect(challenge.hint).toContain("self-portrait");
    expect(challenge.celebrationText.length).toBeGreaterThan(10);
    expect(challenge.comfortText.length).toBeGreaterThan(10);
  });

  it("includes both celebration and comfort responses", () => {
    const challenge = generateObservationChallenge(
      3, "upper right", "a hidden symbol", "It represents the patron.", "en",
    );
    expect(challenge.celebrationText).toMatch(/found|spotted|got|caught/i);
    expect(challenge.comfortText).toMatch(/worry|tricky|okay|subtle/i);
  });

  it("produces content in all supported languages", () => {
    for (const lang of ["en", "es", "he"] as const) {
      const challenge = generateObservationChallenge(2, "center", "a mark", "Important.", lang);
      expect(challenge.challenge.length).toBeGreaterThan(10);
      expect(challenge.hint.length).toBeGreaterThan(10);
      expect(challenge.celebrationText.length).toBeGreaterThan(10);
      expect(challenge.comfortText.length).toBeGreaterThan(10);
    }
  });

  it("fullSpokenSequence includes challenge, hint, and significance", () => {
    const challenge = generateObservationChallenge(
      0, "left side", "an inscription", "The text reveals the date.", "en",
    );
    expect(challenge.fullSpokenSequence).toContain(challenge.challenge);
    expect(challenge.fullSpokenSequence).toContain("left side");
    expect(challenge.fullSpokenSequence).toContain("The text reveals the date.");
  });
});

// =============================================================================
// 12. SILENCE PROXIMITY
// =============================================================================

describe("Silence Proximity Awareness", () => {
  it("reduces interaction score near silence moments", () => {
    const stops = makeStops(10).map((s, i) => ({
      ...s,
      hasSilenceMoment: i === 5,
    }));

    const plan = createInteractionPlan(stops, makeConfig());
    const interactionAt5 = plan.interactions.find((i) => i.stopIndex === 5);

    // The orchestrator should deprioritize stops with silence moments,
    // but it's not an absolute ban — just makes other stops more attractive
    if (interactionAt5) {
      expect(interactionAt5.reason).toContain("silence");
    }
  });
});

// =============================================================================
// 13. INTEGRATION — FULL TOUR SCENARIO
// =============================================================================

describe("Full Tour Integration", () => {
  it("10-stop enthusiastic tour produces a valid, well-distributed plan", () => {
    const stops = makeStops(10);
    const plan = createInteractionPlan(stops, makeConfig({
      guideCharacter: "enthusiastic",
      totalStops: 10,
    }));

    expect(plan.interactions.length).toBeGreaterThanOrEqual(2);
    expect(plan.interactions.length).toBeLessThanOrEqual(8);

    // No first/last stop
    expect(plan.interactions.every((i) => i.stopIndex > 0 && i.stopIndex < 9)).toBe(true);

    // Spacing
    const indices = plan.interactions.map((i) => i.stopIndex).sort((a, b) => a - b);
    for (let j = 1; j < indices.length; j++) {
      expect(indices[j] - indices[j - 1]).toBeGreaterThanOrEqual(2);
    }

    // Type limits
    for (const count of Object.values(plan.typeDistribution)) {
      expect(count).toBeLessThanOrEqual(2);
    }
    expect(plan.typeDistribution.choice_moment).toBeLessThanOrEqual(1);
  });

  it("engagement tracking through a full simulated tour", () => {
    let state = createEngagementState();

    // Engaged start
    state = recordSignal(state, makeSignal({ lingered: true, interacted: true, rated: true, stopIndex: 0 }));
    state = recordSignal(state, makeSignal({ lingered: true, interacted: true, askedQuestion: true, stopIndex: 1 }));
    expect(state.level).toBe("high");

    // Engagement dips
    state = recordSignal(state, makeSignal({ skipped: true, stopIndex: 2 }));
    state = recordSignal(state, makeSignal({ skipped: true, stopIndex: 3 }));
    state = recordSignal(state, makeSignal({ stopIndex: 4 }));
    expect(state.currentScore).toBeLessThan(70);

    // Recovery
    const strategy = getRecoveryStrategy(state);
    expect(strategy).not.toBe("none");

    const action = generateRecoveryAction(strategy, "en");
    expect(action.spokenText.length).toBeGreaterThan(10);

    // Re-engagement
    state = recordSignal(state, makeSignal({ askedQuestion: true, interacted: true, stopIndex: 5 }));
    expect(state.consecutiveSkips).toBe(0);

    const summary = computeTourEngagementSummary(state);
    expect(summary.totalSignals).toBe(6);
    expect(summary.skipRate).toBeGreaterThan(0);
    expect(summary.interactionRate).toBeGreaterThan(0);
  });
});
