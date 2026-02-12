/**
 * =============================================================================
 * SCORING ENGINE — Rank, filter, and select next-best retention actions
 * =============================================================================
 *
 * Pipeline:
 *   1. ELIGIBILITY      Filter to actions the user qualifies for
 *   2. SUPPRESSION      Remove actions blocked by suppression rules
 *   3. TIMING           Compute delivery times, drop expired actions
 *   4. FREQUENCY        Check channel caps, select best available channel
 *   5. SCORING          Score each remaining action on relevance
 *   6. RANKING          Sort by score, pick top N
 *   7. PERSONALIZATION  Resolve templates with user context
 *
 * SCORING DIMENSIONS (weighted):
 *   - Recency           How recent was the trigger event
 *   - Engagement        User's engagement level
 *   - Persona fit       How well the action matches the persona
 *   - Churn risk        Higher score for at-risk users
 *   - Novelty           Prefer unseen actions
 *   - Museum affinity   Related to visited museums
 *
 * =============================================================================
 */

import type {
  UserBehaviorProfile,
  RetentionAction,
  ScoredAction,
  RetentionDecision,
  ScoringWeights,
  DeliveryChannel,
  RetentionVariantConfig,
  EngagementLevel,
} from "./retention-types";

import { ACTION_CATALOG, resolveTemplate } from "./action-catalog";
import {
  computeDeliveryTime,
  checkFrequencyCap,
  checkSuppression,
} from "./timing-engine";

// =============================================================================
// DEFAULT SCORING WEIGHTS
// =============================================================================

export const DEFAULT_SCORING_WEIGHTS: ScoringWeights = {
  recency: 0.15,
  engagement: 0.20,
  personaFit: 0.25,
  churnRisk: 0.15,
  novelty: 0.10,
  museumAffinity: 0.15,
};

// =============================================================================
// ELIGIBILITY
// =============================================================================

/** Check if a user is eligible for an action */
export function isEligible(profile: UserBehaviorProfile, action: RetentionAction): boolean {
  // Persona check
  if (!action.targetPersonas.includes(profile.persona)) return false;

  // Engagement check
  if (action.minEngagement) {
    const levels: EngagementLevel[] = ["low", "medium", "high", "exceptional"];
    const userIdx = levels.indexOf(profile.recentEngagement);
    const minIdx = levels.indexOf(action.minEngagement);
    if (userIdx < minIdx) return false;
  }

  // Plan check
  if (action.targetPlans && !action.targetPlans.includes(profile.plan)) return false;

  // Min days since signup
  if (action.minDaysSinceSignup && profile.daysSinceSignup < action.minDaysSinceSignup) return false;

  // Max days since last tour
  if (action.maxDaysSinceLastTour && profile.daysSinceLastTour > action.maxDaysSinceLastTour) return false;

  // Min tours completed
  if (action.minToursCompleted && profile.totalToursCompleted < action.minToursCompleted) return false;

  return true;
}

// =============================================================================
// SCORING
// =============================================================================

/** Score a single action for a user */
export function scoreAction(
  profile: UserBehaviorProfile,
  action: RetentionAction,
  weights: ScoringWeights = DEFAULT_SCORING_WEIGHTS,
): number {
  let score = 0;

  // 1. Recency (0-100): recent tours = higher urgency
  const recencyScore = profile.daysSinceLastTour <= 3 ? 100
    : profile.daysSinceLastTour <= 7 ? 80
    : profile.daysSinceLastTour <= 14 ? 60
    : profile.daysSinceLastTour <= 30 ? 40
    : profile.daysSinceLastTour <= 60 ? 20
    : 10;
  score += recencyScore * weights.recency;

  // 2. Engagement (0-100)
  const engagementScore =
    profile.recentEngagement === "exceptional" ? 100
    : profile.recentEngagement === "high" ? 75
    : profile.recentEngagement === "medium" ? 50
    : 25;
  score += engagementScore * weights.engagement;

  // 3. Persona fit (0-100)
  const personaFitScore = action.targetPersonas[0] === profile.persona ? 100
    : action.targetPersonas.includes(profile.persona) ? 70
    : 30;
  score += personaFitScore * weights.personaFit;

  // 4. Churn risk (0-100): higher score for at-risk users
  const churnScore =
    profile.churnRisk === "high" ? 100
    : profile.churnRisk === "medium" ? 60
    : 20;
  score += churnScore * weights.churnRisk;

  // 5. Novelty (0-100): prefer actions user hasn't seen
  const seen = profile.deliveredActionIds.includes(action.id);
  const noveltyScore = seen ? 10 : 100;
  score += noveltyScore * weights.novelty;

  // 6. Museum affinity (0-100)
  const hasMuseumContext = action.tags.includes("cross-sell") || action.tags.includes("return");
  const museumAffinityScore = hasMuseumContext
    ? (profile.uniqueMuseumsVisited.length >= 2 ? 80 : 50)
    : 50;
  score += museumAffinityScore * weights.museumAffinity;

  // Priority boost
  const priorityBoost =
    action.priority === "critical" ? 15
    : action.priority === "high" ? 10
    : action.priority === "medium" ? 5
    : 0;
  score += priorityBoost;

  return Math.min(100, Math.round(score));
}

/** Generate scoring reason */
function scoringReason(profile: UserBehaviorProfile, action: RetentionAction): string {
  const parts: string[] = [];
  if (profile.churnRisk === "high") parts.push("high churn risk");
  if (profile.recentEngagement === "exceptional" || profile.recentEngagement === "high") {
    parts.push("strong engagement");
  }
  if (action.targetPersonas[0] === profile.persona) parts.push("primary persona match");
  if (!profile.deliveredActionIds.includes(action.id)) parts.push("new action");
  if (action.priority === "high" || action.priority === "critical") parts.push(`${action.priority} priority`);
  return parts.join(", ") || "standard eligibility";
}

// =============================================================================
// CHANNEL SELECTION
// =============================================================================

/** Select the best available channel for an action */
export function selectChannel(
  action: RetentionAction,
  recentDeliveries: { channel: DeliveryChannel; deliveredAt: Date }[],
  now: Date = new Date(),
  variantConfig?: RetentionVariantConfig,
): DeliveryChannel | null {
  for (const channel of action.channels) {
    const capCheck = checkFrequencyCap(channel, recentDeliveries, now, variantConfig);
    if (capCheck.allowed) return channel;
  }
  return null;
}

// =============================================================================
// TEMPLATE CONTEXT BUILDER
// =============================================================================

/** Build template context from a user profile */
export function buildTemplateContext(profile: UserBehaviorProfile): Record<string, string | number> {
  const lastTour = profile.recentTours[0];
  return {
    museumName: lastTour?.museumName ?? "the museum",
    museumId: lastTour?.museumId ?? "",
    tourId: lastTour?.tourId ?? "",
    stopsVisited: lastTour?.stopsVisited ?? 0,
    remainingHighlights: Math.max(0, (lastTour?.totalStops ?? 0) - (lastTour?.stopsVisited ?? 0)),
    preferredCategory: profile.preferredCategories[0] ?? "art",
    uniqueMuseumCount: profile.uniqueMuseumsVisited.length,
    totalToursCompleted: profile.totalToursCompleted,
    totalHours: Math.round(
      profile.recentTours.reduce((s, t) => s + t.listeningTimeSec, 0) / 3600,
    ),
    questionCount: lastTour?.questionsAsked ?? 0,
    // Placeholder values for recommendation context
    lastMuseumName: lastTour?.museumName ?? "your last museum",
    recommendedMuseumName: "a nearby museum",
    recommendedMuseumId: "",
    recommendedCity: "",
    recommendedSize: "medium",
    recommendedHighlightCount: 5,
    sharedCategory: profile.preferredCategories[0] ?? "art",
    topicName: "art history",
    topicSlug: "art-history",
    artworkTitle: "a saved artwork",
    artworkId: "",
    artistName: "the artist",
    ageRange: "5-12",
    newMuseumCount: 3,
  };
}

// =============================================================================
// MAIN DECISION ENGINE
// =============================================================================

/**
 * Run the full retention decision pipeline for a user.
 *
 * Returns the top N actions to deliver (default 1), along with
 * suppressed actions and experiment assignments for debugging.
 */
export function decideRetentionActions(
  profile: UserBehaviorProfile,
  options: {
    maxActions?: number;
    now?: Date;
    triggerTime?: Date;
    recentDeliveries?: { channel: DeliveryChannel; deliveredAt: Date }[];
    variantConfig?: RetentionVariantConfig;
    experimentAssignment?: { id: string; variantId: string };
    actionPool?: RetentionAction[];
  } = {},
): RetentionDecision {
  const {
    maxActions = 1,
    now = new Date(),
    triggerTime = now,
    recentDeliveries = [],
    variantConfig,
    experimentAssignment = null,
    actionPool = ACTION_CATALOG,
  } = options;

  const weights = variantConfig?.scoringWeights
    ? { ...DEFAULT_SCORING_WEIGHTS, ...variantConfig.scoringWeights }
    : DEFAULT_SCORING_WEIGHTS;

  const suppressed: RetentionDecision["suppressed"] = [];
  const candidates: ScoredAction[] = [];

  for (const action of actionPool) {
    // 1. Eligibility
    if (!isEligible(profile, action)) {
      suppressed.push({ action, reason: "Not eligible (persona/plan/engagement mismatch)" });
      continue;
    }

    // 2. Suppression rules
    const suppressionReason = checkSuppression(profile, action, variantConfig);
    if (suppressionReason) {
      suppressed.push({ action, reason: suppressionReason });
      continue;
    }

    // 3. Timing
    const deliveryTime = computeDeliveryTime(action, triggerTime, now, variantConfig);
    if (!deliveryTime) {
      suppressed.push({ action, reason: "No valid delivery window (expired or quiet hours)" });
      continue;
    }

    // 4. Channel selection
    const channel = selectChannel(action, recentDeliveries, now, variantConfig);
    if (!channel) {
      suppressed.push({ action, reason: "All channels at frequency cap" });
      continue;
    }

    // 5. Scoring
    const score = scoreAction(profile, action, weights);

    // 6. Personalize
    const context = buildTemplateContext(profile);

    // Apply copy overrides from experiment variant
    let title = action.title;
    let body = action.body;
    if (variantConfig?.copyOverrides?.[action.id]) {
      title = variantConfig.copyOverrides[action.id].title;
      body = variantConfig.copyOverrides[action.id].body;
    }

    candidates.push({
      action,
      score,
      reason: scoringReason(profile, action),
      selectedChannel: channel,
      personalizedTitle: resolveTemplate(title, context),
      personalizedBody: resolveTemplate(body, context),
      scheduledAt: deliveryTime,
      experimentId: experimentAssignment?.id,
      experimentVariant: experimentAssignment?.variantId,
    });
  }

  // 7. Rank and pick top N
  candidates.sort((a, b) => b.score - a.score);
  const selected = candidates.slice(0, maxActions);

  return {
    userId: profile.userId,
    actions: selected,
    suppressed,
    experiment: experimentAssignment,
    decidedAt: now,
  };
}
