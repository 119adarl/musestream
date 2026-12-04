/**
 * =============================================================================
 * NARRATIVE EVAL — Is the tour a story, not a fact list?
 * =============================================================================
 *
 * Sub-metrics (weights sum to 1.0):
 *   1. Beat Completeness    (0.25) — Every stop has hook/conflict/connection/reflection
 *   2. Arc Coherence        (0.20) — Phases flow orientation→rising→climax→reflection
 *   3. Transition Quality   (0.20) — Transitions are unique, substantive, and bridging
 *   4. Theme Threading      (0.20) — Story threads weave through ≥3 stops each
 *   5. Emotional Range      (0.15) — Emotional intents vary (no 2 consecutive same)
 *
 * Rule IDs: NAR-001 through NAR-012
 *
 * =============================================================================
 */

import type { ScriptedTour, ScriptedStop } from "../tour-scriptwriter";
import type {
  DimensionScore,
  SubMetric,
  EvalFinding,
} from "./tour-eval-types";
import { EVAL_THRESHOLDS } from "./tour-eval-types";

// =============================================================================
// HELPERS
// =============================================================================

function countWords(text: string): number {
  if (!text) return 0;
  return text.replace(/<[^>]+>/g, "").trim().split(/\s+/).filter((w) => w.length > 0).length;
}

// =============================================================================
// MAIN EVAL FUNCTION
// =============================================================================

export function evaluateNarrative(tour: ScriptedTour): DimensionScore {
  const findings: EvalFinding[] = [];
  const stops = tour.stops;

  const beatScore = evaluateBeatCompleteness(stops, findings);
  const arcScore = evaluateArcCoherence(stops, tour, findings);
  const transitionScore = evaluateTransitionQuality(stops, findings);
  const threadScore = evaluateThemeThreading(stops, tour, findings);
  const emotionScore = evaluateEmotionalRange(stops, findings);

  const breakdown: SubMetric[] = [
    { name: "beat_completeness", score: beatScore, weight: 0.25, explanation: "Stops with all 4 narrative beats" },
    { name: "arc_coherence", score: arcScore, weight: 0.20, explanation: "Phase ordering follows dramatic arc" },
    { name: "transition_quality", score: transitionScore, weight: 0.20, explanation: "Unique, substantive transitions between stops" },
    { name: "theme_threading", score: threadScore, weight: 0.20, explanation: "Story threads woven through multiple stops" },
    { name: "emotional_range", score: emotionScore, weight: 0.15, explanation: "Variety of emotional intents across stops" },
  ];

  const score = Math.round(
    breakdown.reduce((sum, m) => sum + m.score * m.weight, 0),
  );

  const threshold = EVAL_THRESHOLDS.narrative;

  return {
    dimension: "narrative",
    score,
    passed: score >= threshold,
    threshold,
    breakdown,
    findings,
  };
}

// =============================================================================
// SUB-METRIC EVALUATORS
// =============================================================================

/**
 * NarrativeBeats stores each beat as `{ text, ... }`; older serialized tours
 * stored the bare string. Accept both.
 */
function beatText(beat: { text: string } | string | undefined): string {
  if (!beat) return "";
  return typeof beat === "string" ? beat : beat.text ?? "";
}

function evaluateBeatCompleteness(
  stops: ScriptedStop[],
  findings: EvalFinding[],
): number {
  let completeCount = 0;

  for (let i = 0; i < stops.length; i++) {
    const beats = stops[i].narrativeBeats;
    const missingBeats: string[] = [];

    if (!beats) {
      findings.push({
        ruleId: "NAR-001",
        dimension: "narrative",
        severity: "major",
        description: `Stop #${i + 1} has no narrative beats defined`,
        affectedStops: [i],
        remediation: "Add narrativeBeats: { hook, conflict, connection, reflection }",
      });
      continue;
    }

    if (countWords(beatText(beats.hook)) < 5) missingBeats.push("hook");
    if (countWords(beatText(beats.conflict)) < 3) missingBeats.push("conflict");
    if (countWords(beatText(beats.connection)) < 3) missingBeats.push("connection");
    if (countWords(beatText(beats.reflection)) < 3) missingBeats.push("reflection");

    if (missingBeats.length === 0) {
      completeCount++;
    } else {
      findings.push({
        ruleId: "NAR-002",
        dimension: "narrative",
        severity: missingBeats.includes("hook") ? "major" : "minor",
        description: `Stop #${i + 1} is missing beats: ${missingBeats.join(", ")}`,
        affectedStops: [i],
        remediation: `Add substantive text for: ${missingBeats.join(", ")}`,
      });
    }
  }

  return stops.length > 0 ? Math.round((completeCount / stops.length) * 100) : 0;
}

function evaluateArcCoherence(
  stops: ScriptedStop[],
  tour: ScriptedTour,
  findings: EvalFinding[],
): number {
  if (stops.length === 0) return 0;

  // Expected phase order: orientation → rising → climax → reflection
  const phaseOrder: Record<string, number> = {
    orientation: 0,
    rising: 1,
    climax: 2,
    reflection: 3,
  };

  let orderViolations = 0;
  let hasOrientation = false;
  let hasClimax = false;
  let hasReflection = false;

  for (let i = 0; i < stops.length; i++) {
    const phase = stops[i].phase;

    if (phase === "orientation") hasOrientation = true;
    if (phase === "climax") hasClimax = true;
    if (phase === "reflection") hasReflection = true;

    // Check that phase doesn't go backward
    if (i > 0) {
      const prevPhaseIdx = phaseOrder[stops[i - 1].phase] ?? 0;
      const currPhaseIdx = phaseOrder[phase] ?? 0;

      // Allow same phase (multiple rising stops, etc.), but not backward
      if (currPhaseIdx < prevPhaseIdx) {
        orderViolations++;
        findings.push({
          ruleId: "NAR-003",
          dimension: "narrative",
          severity: "major",
          description: `Stop #${i + 1} phase "${phase}" goes backward from "${stops[i - 1].phase}"`,
          affectedStops: [i],
          remediation: "Reorder stops to follow orientation → rising → climax → reflection",
        });
      }
    }
  }

  // First stop should be orientation
  if (stops.length > 0 && stops[0].phase !== "orientation") {
    findings.push({
      ruleId: "NAR-004",
      dimension: "narrative",
      severity: "minor",
      description: `First stop is "${stops[0].phase}" instead of "orientation"`,
      affectedStops: [0],
    });
  }

  // Must have all phases present
  const missingPhases: string[] = [];
  if (!hasOrientation) missingPhases.push("orientation");
  if (!hasClimax) missingPhases.push("climax");
  if (!hasReflection) missingPhases.push("reflection");

  if (missingPhases.length > 0) {
    findings.push({
      ruleId: "NAR-005",
      dimension: "narrative",
      severity: "major",
      description: `Tour is missing narrative phases: ${missingPhases.join(", ")}`,
      remediation: "Ensure the tour has at least one stop in each phase",
    });
  }

  // Check that tour has opening/closing structure
  let structureScore = 100;

  if (!tour.opening?.hook || countWords(tour.opening.hook) < 5) {
    structureScore -= 10;
    findings.push({
      ruleId: "NAR-006",
      dimension: "narrative",
      severity: "minor",
      description: "Tour opening hook is missing or too short",
    });
  }

  if (!tour.closing?.narrativeReturn || countWords(tour.closing.narrativeReturn) < 5) {
    structureScore -= 10;
    findings.push({
      ruleId: "NAR-007",
      dimension: "narrative",
      severity: "minor",
      description: "Tour closing narrative return is missing or too short",
    });
  }

  // Compute score
  const maxViolations = Math.max(stops.length - 1, 1);
  const orderScore = Math.round((1 - orderViolations / maxViolations) * 100);
  const phasePresenceScore = Math.round((1 - missingPhases.length / 3) * 100);

  return Math.round((orderScore * 0.4 + phasePresenceScore * 0.4 + structureScore * 0.2));
}

function evaluateTransitionQuality(
  stops: ScriptedStop[],
  findings: EvalFinding[],
): number {
  if (stops.length <= 1) return 100;

  let goodTransitions = 0;
  const seenPhrases = new Set<string>();
  const totalTransitions = stops.length - 1;

  for (let i = 1; i < stops.length; i++) {
    const incomingText = stops[i].transitionFromPrevious || "";
    const outgoingText = stops[i - 1].transitionToNext || "";
    const transText = incomingText || outgoingText;

    const words = countWords(transText);

    if (words < 5) {
      findings.push({
        ruleId: "NAR-008",
        dimension: "narrative",
        severity: "major",
        description: `No substantive transition between stop #${i} and #${i + 1}`,
        affectedStops: [i],
        remediation: "Add a transition that bridges narrative threads",
      });
      continue;
    }

    // Check for duplicates
    const normalized = transText.toLowerCase().trim();
    if (seenPhrases.has(normalized)) {
      findings.push({
        ruleId: "NAR-009",
        dimension: "narrative",
        severity: "minor",
        description: `Duplicate transition at stop #${i + 1}: "${normalized.slice(0, 50)}..."`,
        affectedStops: [i],
        evidence: normalized.slice(0, 80),
        remediation: "Each transition should be unique",
      });
      continue;
    }

    seenPhrases.add(normalized);
    goodTransitions++;
  }

  return totalTransitions > 0
    ? Math.round((goodTransitions / totalTransitions) * 100)
    : 100;
}

function evaluateThemeThreading(
  stops: ScriptedStop[],
  tour: ScriptedTour,
  findings: EvalFinding[],
): number {
  // Check story thread links
  const threads = tour.storyThreads || [];

  if (threads.length === 0) {
    findings.push({
      ruleId: "NAR-010",
      dimension: "narrative",
      severity: "major",
      description: "Tour has no story threads defined",
      remediation: "Add at least 2 recurring story threads that weave through the tour",
    });
    return 30; // Partial credit — tour can still work without explicit threads
  }

  let adequateThreads = 0;

  for (const thread of threads) {
    // Count how many stops reference this thread
    const linkedStops = stops.filter(
      (s) => s.storyThreadLinks?.some((l) => l.threadId === thread.id),
    ).length;

    if (linkedStops >= 3) {
      adequateThreads++;
    } else if (linkedStops > 0) {
      findings.push({
        ruleId: "NAR-011",
        dimension: "narrative",
        severity: "minor",
        description: `Story thread "${thread.label || thread.id}" only appears in ${linkedStops} stops (need ≥3)`,
        remediation: "Weave this thread through at least 3 stops",
      });
    }
  }

  // Score based on ratio of adequate threads
  const threadScore = threads.length > 0
    ? Math.round((adequateThreads / threads.length) * 100)
    : 30;

  // Also check: do stops have thread links at all?
  const stopsWithLinks = stops.filter((s) => s.storyThreadLinks?.length > 0).length;
  const linkCoverage = stops.length > 0
    ? Math.round((stopsWithLinks / stops.length) * 100)
    : 0;

  return Math.round(threadScore * 0.6 + linkCoverage * 0.4);
}

function evaluateEmotionalRange(
  stops: ScriptedStop[],
  findings: EvalFinding[],
): number {
  if (stops.length === 0) return 0;

  const emotionalIntents = stops.map((s) => s.emotionalIntent || "unknown");
  const uniqueIntents = new Set(emotionalIntents);

  // Check for consecutive same intent (bad)
  let consecutiveSameCount = 0;
  for (let i = 1; i < emotionalIntents.length; i++) {
    if (emotionalIntents[i] === emotionalIntents[i - 1]) {
      consecutiveSameCount++;
      findings.push({
        ruleId: "NAR-012",
        dimension: "narrative",
        severity: "minor",
        description: `Stops #${i} and #${i + 1} share emotional intent "${emotionalIntents[i]}"`,
        affectedStops: [i - 1, i],
        remediation: "Vary emotional intent between consecutive stops for better pacing",
      });
    }
  }

  // Diversity score: unique intents / total stops
  const diversityRatio = stops.length > 0
    ? uniqueIntents.size / Math.min(stops.length, 8) // Cap denominator at 8 for fairness
    : 0;
  const diversityScore = Math.min(100, Math.round(diversityRatio * 100));

  // Consecutive penalty
  const maxConsecutive = Math.max(stops.length - 1, 1);
  const consecutiveScore = Math.round((1 - consecutiveSameCount / maxConsecutive) * 100);

  return Math.round(diversityScore * 0.5 + consecutiveScore * 0.5);
}
