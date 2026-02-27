/**
 * =============================================================================
 * INTERACTION ORCHESTRATOR
 * =============================================================================
 *
 * Distributes interactive moments across a tour so visitors stay ACTIVE
 * participants throughout — looking, thinking, choosing, photographing.
 *
 * Placement rules:
 *   - 5-8 interactive moments per 10-stop tour
 *   - Max 1 interaction per stop (never double up)
 *   - At least 1 passive stop between interactive stops
 *   - No more than 2 of the same type per tour
 *   - First interaction at stop 2-3 (after orientation)
 *   - Last interaction at stop N-1 (before closing)
 *   - Emotional temperature, silence proximity, engagement level, and guide
 *     character all influence placement
 */

// =============================================================================
// TYPES
// =============================================================================

export type InteractionType =
  | "visual_prompt"
  | "micro_quiz"
  | "photo_moment"
  | "choice_moment"
  | "comparison_prompt"
  | "prediction_prompt"
  | "observation_challenge";

export type GuideCharacter = "enthusiastic" | "calm" | "scholarly" | "playful";

export type EmotionalTemperature = "reverent" | "contemplative" | "curious" | "energetic" | "playful";

export interface StopContext {
  index: number;
  title: string;
  isVisuallyStriking: boolean;
  isPhotogenic: boolean;
  hasHiddenDetail: boolean;
  hasSilenceMoment: boolean;
  emotionalTemperature: EmotionalTemperature;
  hasConnectionToPrevious: boolean;
  hasNarrativeSurprise: boolean;
}

export interface PlannedInteraction {
  stopIndex: number;
  type: InteractionType;
  reason: string;
}

export interface InteractionPlan {
  interactions: PlannedInteraction[];
  totalStops: number;
  interactionDensity: number;
  typeDistribution: Record<InteractionType, number>;
}

export interface OrchestratorConfig {
  guideCharacter: GuideCharacter;
  totalStops: number;
  /** Current engagement score (0-100). Higher = visitor is engaged. */
  engagementScore?: number;
  /** Whether the visitor skipped the last interaction */
  lastInteractionSkipped?: boolean;
}

// =============================================================================
// CONSTANTS
// =============================================================================

const MIN_INTERACTIONS_PER_10 = 5;
const MAX_INTERACTIONS_PER_10 = 8;
const MAX_SAME_TYPE = 2;
const MIN_SPACING = 2; // at least 1 passive stop between = gap of 2

const GUIDE_INTERACTION_DENSITY: Record<GuideCharacter, number> = {
  enthusiastic: 0.75,
  playful: 0.7,
  calm: 0.5,
  scholarly: 0.45,
};

/**
 * Which types work best at which emotional temperatures.
 * "never" means the type should NEVER appear at that temperature.
 */
const TYPE_TEMPERATURE_FIT: Record<InteractionType, Record<EmotionalTemperature, "ideal" | "ok" | "avoid" | "never">> = {
  visual_prompt:          { reverent: "ideal", contemplative: "ideal", curious: "ok",    energetic: "ok",    playful: "ok"    },
  micro_quiz:             { reverent: "never", contemplative: "avoid", curious: "ideal", energetic: "ideal", playful: "ideal" },
  photo_moment:           { reverent: "avoid", contemplative: "ok",    curious: "ok",    energetic: "ideal", playful: "ok"    },
  choice_moment:          { reverent: "avoid", contemplative: "ok",    curious: "ideal", energetic: "ok",    playful: "ok"    },
  comparison_prompt:      { reverent: "avoid", contemplative: "ideal", curious: "ideal", energetic: "ok",    playful: "ok"    },
  prediction_prompt:      { reverent: "avoid", contemplative: "ok",    curious: "ideal", energetic: "ideal", playful: "ideal" },
  observation_challenge:  { reverent: "never", contemplative: "ok",    curious: "ideal", energetic: "ideal", playful: "ideal" },
};

// =============================================================================
// PUBLIC API
// =============================================================================

/**
 * Create an interaction plan for an entire tour.
 */
export function createInteractionPlan(
  stops: StopContext[],
  config: OrchestratorConfig,
): InteractionPlan {
  const { totalStops, guideCharacter } = config;
  if (totalStops < 4) {
    return emptyPlan(totalStops);
  }

  const density = GUIDE_INTERACTION_DENSITY[guideCharacter];
  const targetCount = Math.round(
    clamp(totalStops * density, scaleMin(totalStops), scaleMax(totalStops)),
  );

  const candidates = rankCandidates(stops, config);
  const selected = selectWithConstraints(candidates, targetCount, totalStops);

  const typeDistribution: Record<InteractionType, number> = {
    visual_prompt: 0, micro_quiz: 0, photo_moment: 0, choice_moment: 0,
    comparison_prompt: 0, prediction_prompt: 0, observation_challenge: 0,
  };
  for (const s of selected) {
    typeDistribution[s.type]++;
  }

  return {
    interactions: selected,
    totalStops,
    interactionDensity: selected.length / totalStops,
    typeDistribution,
  };
}

/**
 * Decide if a specific stop should have an interaction at runtime,
 * factoring in the visitor's current engagement level.
 */
export function shouldInteractAtStop(
  plan: InteractionPlan,
  stopIndex: number,
  engagementScore: number,
  lastSkipped: boolean,
): boolean {
  const planned = plan.interactions.find((i) => i.stopIndex === stopIndex);
  if (!planned) {
    if (engagementScore < 50 && stopIndex > 1 && stopIndex < plan.totalStops - 1) {
      return true;
    }
    return false;
  }

  if (lastSkipped && engagementScore < 40) {
    return false;
  }

  return true;
}

/**
 * Pick the best interaction type for an unplanned "engagement recovery" stop.
 */
export function pickRecoveryInteraction(
  stopContext: StopContext,
  recentTypes: InteractionType[],
): InteractionType {
  const avoid = new Set(recentTypes.slice(-2));

  const candidates: InteractionType[] = [
    "observation_challenge",
    "prediction_prompt",
    "comparison_prompt",
    "visual_prompt",
  ];

  for (const c of candidates) {
    if (!avoid.has(c) && fitScore(c, stopContext.emotionalTemperature) !== "never") {
      return c;
    }
  }

  return "visual_prompt";
}

// =============================================================================
// CANDIDATE RANKING
// =============================================================================

interface ScoredCandidate {
  stopIndex: number;
  type: InteractionType;
  score: number;
  reason: string;
}

function rankCandidates(stops: StopContext[], config: OrchestratorConfig): ScoredCandidate[] {
  const candidates: ScoredCandidate[] = [];

  for (const stop of stops) {
    if (stop.index === 0) continue;
    if (stop.index >= config.totalStops - 1) continue;
    if (stop.index < 1) continue;

    const types = bestTypesForStop(stop, config);
    for (const { type, score, reason } of types) {
      candidates.push({ stopIndex: stop.index, type, score, reason });
    }
  }

  candidates.sort((a, b) => b.score - a.score);
  return candidates;
}

function bestTypesForStop(
  stop: StopContext,
  config: OrchestratorConfig,
): Array<{ type: InteractionType; score: number; reason: string }> {
  const results: Array<{ type: InteractionType; score: number; reason: string }> = [];
  const allTypes: InteractionType[] = [
    "visual_prompt", "micro_quiz", "photo_moment", "choice_moment",
    "comparison_prompt", "prediction_prompt", "observation_challenge",
  ];

  for (const type of allTypes) {
    const fit = fitScore(type, stop.emotionalTemperature);
    if (fit === "never") continue;

    let score = fit === "ideal" ? 10 : fit === "ok" ? 5 : 2;
    let reason = `${type} fits ${stop.emotionalTemperature} mood`;

    if (stop.hasSilenceMoment) {
      score -= 3;
      reason += "; near silence moment";
    }

    if (type === "visual_prompt" && stop.isVisuallyStriking) {
      score += 4;
      reason = "visually striking stop → visual prompt";
    }
    if (type === "photo_moment" && stop.isPhotogenic) {
      score += 4;
      reason = "photogenic stop → photo moment";
    }
    if (type === "observation_challenge" && stop.hasHiddenDetail) {
      score += 5;
      reason = "hidden detail available → observation challenge";
    }
    if (type === "comparison_prompt" && stop.hasConnectionToPrevious) {
      score += 4;
      reason = "connects to previous stop → comparison prompt";
    }
    if (type === "prediction_prompt" && stop.hasNarrativeSurprise) {
      score += 4;
      reason = "narrative surprise → prediction prompt";
    }
    if (type === "micro_quiz" && stop.index >= 3 && stop.index <= config.totalStops - 3) {
      score += 2;
      reason += "; good quiz position (mid-tour)";
    }
    if (type === "choice_moment") {
      const midPoint = Math.floor(config.totalStops / 2);
      if (Math.abs(stop.index - midPoint) <= 1) {
        score += 3;
        reason = "mid-tour position → choice moment";
      }
    }

    if (config.engagementScore !== undefined && config.engagementScore < 50) {
      if (type === "observation_challenge" || type === "prediction_prompt") {
        score += 3;
      }
    }

    results.push({ type, score, reason });
  }

  results.sort((a, b) => b.score - a.score);
  return results.slice(0, 2);
}

function fitScore(
  type: InteractionType,
  temp: EmotionalTemperature,
): "ideal" | "ok" | "avoid" | "never" {
  return TYPE_TEMPERATURE_FIT[type][temp];
}

// =============================================================================
// CONSTRAINT SOLVER
// =============================================================================

function selectWithConstraints(
  candidates: ScoredCandidate[],
  targetCount: number,
  totalStops: number,
): PlannedInteraction[] {
  const selected: PlannedInteraction[] = [];
  const usedStops = new Set<number>();
  const typeCounts: Record<string, number> = {};
  let choiceMomentUsed = false;

  for (const candidate of candidates) {
    if (selected.length >= targetCount) break;

    if (usedStops.has(candidate.stopIndex)) continue;

    if ((typeCounts[candidate.type] ?? 0) >= MAX_SAME_TYPE) continue;

    if (candidate.type === "choice_moment" && choiceMomentUsed) continue;

    const tooClose = selected.some(
      (s) => Math.abs(s.stopIndex - candidate.stopIndex) < MIN_SPACING,
    );
    if (tooClose) continue;

    if (candidate.stopIndex < 1 || candidate.stopIndex >= totalStops - 1) continue;

    selected.push({
      stopIndex: candidate.stopIndex,
      type: candidate.type,
      reason: candidate.reason,
    });
    usedStops.add(candidate.stopIndex);
    typeCounts[candidate.type] = (typeCounts[candidate.type] ?? 0) + 1;
    if (candidate.type === "choice_moment") choiceMomentUsed = true;
  }

  selected.sort((a, b) => a.stopIndex - b.stopIndex);
  return selected;
}

// =============================================================================
// HELPERS
// =============================================================================

function scaleMin(totalStops: number): number {
  return Math.max(2, Math.round((totalStops / 10) * MIN_INTERACTIONS_PER_10));
}

function scaleMax(totalStops: number): number {
  return Math.max(3, Math.round((totalStops / 10) * MAX_INTERACTIONS_PER_10));
}

function clamp(val: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, val));
}

function emptyPlan(totalStops: number): InteractionPlan {
  return {
    interactions: [],
    totalStops,
    interactionDensity: 0,
    typeDistribution: {
      visual_prompt: 0, micro_quiz: 0, photo_moment: 0, choice_moment: 0,
      comparison_prompt: 0, prediction_prompt: 0, observation_challenge: 0,
    },
  };
}
