/**
 * =============================================================================
 * PAYWALL TRIGGERS — Behavior-based paywall logic at value moments
 * =============================================================================
 *
 * Instead of showing the paywall only when a hard limit is hit, we identify
 * "value moments" — points of peak engagement where the user has experienced
 * enough value to understand what they'd be paying for.
 *
 * TRIGGER TYPES:
 *   LIMIT_REACHED     Traditional: user hit their free tour/stop/Q&A limit
 *   VALUE_MOMENT      Behavioral: user just experienced a high-value feature
 *   CONTEXTUAL        Situational: user is in a context that signals purchase intent
 *   TIME_BASED        Temporal: specific point in user lifecycle
 *   ENGAGEMENT_PEAK   Engagement: user's session engagement exceeds threshold
 *
 * FATIGUE MANAGEMENT:
 *   - Track paywall views per user
 *   - Reduce frequency for repeat dismissers
 *   - Never show paywall during first tour (let them experience value first)
 *   - Cool-down period between paywall impressions
 *
 * =============================================================================
 */

import type { PlanId } from "../billing/plans";

// =============================================================================
// TYPES
// =============================================================================

export type TriggerType =
  | "limit_reached"
  | "value_moment"
  | "contextual"
  | "time_based"
  | "engagement_peak";

export type PaywallStyle =
  | "full_screen"       // Full takeover — used for hard limits
  | "bottom_sheet"      // Bottom sheet nudge — less intrusive
  | "inline_banner"     // Inline banner within content — least intrusive
  | "toast"             // Temporary toast notification
  | "feature_lock";     // Locked feature indicator (click to upgrade)

export interface PaywallTrigger {
  id: string;
  name: string;
  description: string;
  type: TriggerType;
  /** Condition that must be true to fire this trigger */
  condition: TriggerCondition;
  /** Paywall style when this trigger fires */
  style: PaywallStyle;
  /** Recommended plan to highlight */
  highlightPlan: PlanId;
  /** Copy overrides for this trigger context */
  copy: PaywallCopy;
  /** Priority (1 = highest). Only highest-priority eligible trigger fires. */
  priority: number;
  /** Whether this trigger respects fatigue management */
  respectsFatigue: boolean;
  /** Minimum cool-down between consecutive firings (minutes) */
  cooldownMinutes: number;
  /** Which user plans this trigger applies to */
  eligiblePlans: PlanId[];
}

export interface TriggerCondition {
  /** Event name that fires this trigger */
  eventName: string;
  /** Additional conditions (ANDed together) */
  rules: TriggerRule[];
}

export interface TriggerRule {
  field: string;
  operator: "eq" | "gt" | "gte" | "lt" | "lte" | "in" | "not_in";
  value: number | string | string[];
}

export interface PaywallCopy {
  headline: string;
  subheadline: string;
  ctaText: string;
  dismissText: string;
  /** Optional social proof line */
  socialProof?: string;
  /** Optional urgency line */
  urgency?: string;
}

// =============================================================================
// FATIGUE MANAGEMENT
// =============================================================================

export interface FatigueState {
  userId: string;
  totalPaywallViews: number;
  totalDismissals: number;
  lastPaywallViewAt: string | null;
  viewsLast24h: number;
  viewsLast7d: number;
  consecutiveDismissals: number;
  /** Current fatigue level */
  fatigueLevel: "none" | "mild" | "moderate" | "severe";
}

export interface FatiguePolicy {
  /** Max paywall views per 24h */
  maxViewsPer24h: number;
  /** Max paywall views per 7d */
  maxViewsPer7d: number;
  /** Cool-down after dismissal (minutes) */
  dismissalCooldownMinutes: number;
  /** After N consecutive dismissals, enter severe fatigue */
  severeFatigueAfterDismissals: number;
  /** In severe fatigue, only show paywall on hard limits */
  severeOnlyHardLimits: boolean;
  /** Never show paywall during first N minutes of a session */
  graceSessionMinutes: number;
  /** Never show paywall during user's first tour */
  skipFirstTour: boolean;
}

export const DEFAULT_FATIGUE_POLICY: FatiguePolicy = {
  maxViewsPer24h: 3,
  maxViewsPer7d: 10,
  dismissalCooldownMinutes: 30,
  severeFatigueAfterDismissals: 5,
  severeOnlyHardLimits: true,
  graceSessionMinutes: 5,
  skipFirstTour: true,
};

/** Compute fatigue level from user state */
export function computeFatigueLevel(state: FatigueState, policy: FatiguePolicy = DEFAULT_FATIGUE_POLICY): FatigueState["fatigueLevel"] {
  if (state.consecutiveDismissals >= policy.severeFatigueAfterDismissals) return "severe";
  if (state.viewsLast24h >= policy.maxViewsPer24h) return "moderate";
  if (state.viewsLast7d >= policy.maxViewsPer7d * 0.7) return "mild";
  return "none";
}

/** Check if a paywall should be suppressed due to fatigue */
export function shouldSuppressPaywall(
  state: FatigueState,
  trigger: PaywallTrigger,
  policy: FatiguePolicy = DEFAULT_FATIGUE_POLICY,
): { suppressed: boolean; reason: string } {
  // Hard limits always show
  if (trigger.type === "limit_reached") {
    return { suppressed: false, reason: "Hard limit — always show" };
  }

  if (!trigger.respectsFatigue) {
    return { suppressed: false, reason: "Trigger ignores fatigue" };
  }

  const fatigueLevel = computeFatigueLevel(state, policy);

  if (fatigueLevel === "severe" && policy.severeOnlyHardLimits) {
    return { suppressed: true, reason: "Severe fatigue — only hard limits shown" };
  }

  if (state.viewsLast24h >= policy.maxViewsPer24h) {
    return { suppressed: true, reason: `Daily limit reached (${state.viewsLast24h}/${policy.maxViewsPer24h})` };
  }

  if (state.lastPaywallViewAt) {
    const minutesSinceLastView = (Date.now() - new Date(state.lastPaywallViewAt).getTime()) / 60000;
    if (minutesSinceLastView < trigger.cooldownMinutes) {
      return { suppressed: true, reason: `Cool-down active (${Math.round(minutesSinceLastView)}m / ${trigger.cooldownMinutes}m)` };
    }
  }

  return { suppressed: false, reason: "Fatigue check passed" };
}

// =============================================================================
// TRIGGER CATALOG
// =============================================================================

export const PAYWALL_TRIGGERS: PaywallTrigger[] = [
  // ── Hard Limit Triggers ─────────────────────────────────────────

  {
    id: "tour_limit_reached",
    name: "Tour Limit Reached",
    description: "User has used all free tours this billing period",
    type: "limit_reached",
    condition: { eventName: "tour.start.blocked", rules: [{ field: "reason", operator: "eq", value: "tour_limit" }] },
    style: "full_screen",
    highlightPlan: "plus",
    copy: {
      headline: "You've used your free tour this month",
      subheadline: "Upgrade to Plus for 10 tours/month, or Pro for unlimited",
      ctaText: "Unlock More Tours",
      dismissText: "I'll wait until next month",
    },
    priority: 1,
    respectsFatigue: false,
    cooldownMinutes: 0,
    eligiblePlans: ["free"],
  },

  {
    id: "stop_limit_reached",
    name: "Stop Limit Reached",
    description: "User has reached the free stop limit within a tour",
    type: "limit_reached",
    condition: { eventName: "stop.view.blocked", rules: [{ field: "reason", operator: "eq", value: "stop_limit" }] },
    style: "bottom_sheet",
    highlightPlan: "plus",
    copy: {
      headline: "Continue this tour with Plus",
      subheadline: "You've previewed this tour — unlock all stops and premium features",
      ctaText: "Continue Tour",
      dismissText: "End tour here",
    },
    priority: 1,
    respectsFatigue: false,
    cooldownMinutes: 0,
    eligiblePlans: ["free"],
  },

  {
    id: "qa_limit_reached",
    name: "Q&A Limit Reached",
    description: "User has used all free Q&A questions",
    type: "limit_reached",
    condition: { eventName: "qa.ask.blocked", rules: [{ field: "reason", operator: "eq", value: "qa_limit" }] },
    style: "feature_lock",
    highlightPlan: "plus",
    copy: {
      headline: "Ask unlimited questions with Plus",
      subheadline: "You've asked your free questions. Upgrade for unlimited Q&A about any artwork.",
      ctaText: "Unlock Q&A",
      dismissText: "Maybe later",
    },
    priority: 2,
    respectsFatigue: false,
    cooldownMinutes: 0,
    eligiblePlans: ["free"],
  },

  // ── Value Moment Triggers ───────────────────────────────────────

  {
    id: "third_stop_audio_play",
    name: "3rd Stop Audio Play",
    description: "User played audio on their 3rd stop — peak engagement signal",
    type: "value_moment",
    condition: {
      eventName: "stop.audio.play",
      rules: [
        { field: "stops_with_audio_played", operator: "gte", value: 3 },
        { field: "is_first_tour", operator: "eq", value: "false" },
      ],
    },
    style: "bottom_sheet",
    highlightPlan: "plus",
    copy: {
      headline: "Enjoying the tour? There's more to discover",
      subheadline: "Plus members get 10 tours/month with premium features",
      ctaText: "Try Plus Free",
      dismissText: "Not now",
      socialProof: "Join 5,000+ museum lovers",
    },
    priority: 3,
    respectsFatigue: true,
    cooldownMinutes: 60,
    eligiblePlans: ["free"],
  },

  {
    id: "tour_completion_celebration",
    name: "Tour Completion Celebration",
    description: "User completed a full tour — emotional high point",
    type: "value_moment",
    condition: {
      eventName: "tour.completed",
      rules: [
        { field: "completion_pct", operator: "gte", value: 80 },
        { field: "total_tours_completed", operator: "gte", value: 1 },
      ],
    },
    style: "bottom_sheet",
    highlightPlan: "plus",
    copy: {
      headline: "Amazing tour! Ready for your next one?",
      subheadline: "Plus members explore 10 museums/month with priority access",
      ctaText: "Start Free Trial",
      dismissText: "Maybe next time",
    },
    priority: 4,
    respectsFatigue: true,
    cooldownMinutes: 120,
    eligiblePlans: ["free"],
  },

  {
    id: "premium_voice_tease",
    name: "Premium Voice Tease",
    description: "User heard standard TTS — offer premium voice preview",
    type: "value_moment",
    condition: {
      eventName: "tts.playback.complete",
      rules: [
        { field: "tts_tier", operator: "eq", value: "free" },
        { field: "stops_listened", operator: "gte", value: 2 },
      ],
    },
    style: "inline_banner",
    highlightPlan: "pro",
    copy: {
      headline: "Hear the difference",
      subheadline: "Pro members get ElevenLabs premium voices — like having a personal curator",
      ctaText: "Preview Pro Voice",
      dismissText: "Continue with current voice",
    },
    priority: 5,
    respectsFatigue: true,
    cooldownMinutes: 120,
    eligiblePlans: ["free", "plus"],
  },

  // ── Contextual Triggers ─────────────────────────────────────────

  {
    id: "second_museum_visit",
    name: "Second Museum Visit",
    description: "User starts a tour at a 2nd different museum — multi-museum signal",
    type: "contextual",
    condition: {
      eventName: "tour.start",
      rules: [
        { field: "unique_museums_visited", operator: "gte", value: 2 },
      ],
    },
    style: "toast",
    highlightPlan: "plus",
    copy: {
      headline: "Museum explorer! 🏛️",
      subheadline: "You're visiting multiple museums — Plus gives you 10 tours/month across all museums",
      ctaText: "Explore More",
      dismissText: "Dismiss",
    },
    priority: 6,
    respectsFatigue: true,
    cooldownMinutes: 240,
    eligiblePlans: ["free"],
  },

  {
    id: "offline_attempt",
    name: "Offline Download Attempt",
    description: "User tried to download a tour for offline use (premium feature)",
    type: "contextual",
    condition: {
      eventName: "tour.download.attempted",
      rules: [{ field: "has_offline_access", operator: "eq", value: "false" }],
    },
    style: "feature_lock",
    highlightPlan: "pro",
    copy: {
      headline: "Offline tours are a Pro feature",
      subheadline: "Download tours to enjoy without WiFi — perfect for international travel",
      ctaText: "Upgrade to Pro",
      dismissText: "I'll use WiFi",
    },
    priority: 3,
    respectsFatigue: true,
    cooldownMinutes: 60,
    eligiblePlans: ["free", "plus"],
  },

  // ── Time-Based Triggers ─────────────────────────────────────────

  {
    id: "trial_ending_reminder",
    name: "Trial Ending Reminder",
    description: "User's trial ends in 48 hours",
    type: "time_based",
    condition: {
      eventName: "trial.expiring_soon",
      rules: [{ field: "hours_remaining", operator: "lte", value: 48 }],
    },
    style: "bottom_sheet",
    highlightPlan: "plus",
    copy: {
      headline: "Your trial ends in 2 days",
      subheadline: "Keep your premium features — plans start at $4.99/month",
      ctaText: "Subscribe Now",
      dismissText: "Remind me later",
      urgency: "Trial expires soon",
    },
    priority: 2,
    respectsFatigue: false,
    cooldownMinutes: 720,
    eligiblePlans: ["free"],
  },

  // ── Engagement Peak Triggers ────────────────────────────────────

  {
    id: "high_engagement_session",
    name: "High Engagement Session",
    description: "User has been on a tour for 20+ minutes — highly engaged",
    type: "engagement_peak",
    condition: {
      eventName: "session.engagement.high",
      rules: [
        { field: "session_duration_minutes", operator: "gte", value: 20 },
        { field: "stops_visited", operator: "gte", value: 5 },
      ],
    },
    style: "toast",
    highlightPlan: "plus",
    copy: {
      headline: "You're really into this tour!",
      subheadline: "Upgrade to explore unlimited tours with premium features",
      ctaText: "See Plans",
      dismissText: "Dismiss",
    },
    priority: 7,
    respectsFatigue: true,
    cooldownMinutes: 180,
    eligiblePlans: ["free"],
  },
];

// =============================================================================
// TRIGGER ENGINE
// =============================================================================

export interface UserContext {
  userId: string;
  plan: PlanId;
  isFirstTour: boolean;
  sessionStartedAt: string;
  toursCompleted: number;
  museumsVisited: number;
  trialEndsAt: string | null;
}

/** Evaluate which trigger to show (if any) for a given event */
export function evaluateTriggers(
  eventName: string,
  eventProperties: Record<string, unknown>,
  userContext: UserContext,
  fatigueState: FatigueState,
  policy: FatiguePolicy = DEFAULT_FATIGUE_POLICY,
): PaywallTrigger | null {
  // Never show paywall during first tour if policy says so
  if (policy.skipFirstTour && userContext.isFirstTour) {
    return null;
  }

  // Session grace period
  const sessionMinutes = (Date.now() - new Date(userContext.sessionStartedAt).getTime()) / 60000;
  if (sessionMinutes < policy.graceSessionMinutes) {
    return null;
  }

  // Find eligible triggers sorted by priority
  const eligible = PAYWALL_TRIGGERS
    .filter((t) => t.condition.eventName === eventName)
    .filter((t) => t.eligiblePlans.includes(userContext.plan))
    .filter((t) => matchesRules(t.condition.rules, eventProperties))
    .sort((a, b) => a.priority - b.priority);

  // Check fatigue for each trigger, return first non-suppressed
  for (const trigger of eligible) {
    const { suppressed } = shouldSuppressPaywall(fatigueState, trigger, policy);
    if (!suppressed) {
      return trigger;
    }
  }

  return null;
}

/** Check if event properties match all trigger rules */
export function matchesRules(
  rules: TriggerRule[],
  properties: Record<string, unknown>,
): boolean {
  for (const rule of rules) {
    const value = properties[rule.field];
    if (value === undefined) return false;

    switch (rule.operator) {
      case "eq": if (String(value) !== String(rule.value)) return false; break;
      case "gt": if (Number(value) <= Number(rule.value)) return false; break;
      case "gte": if (Number(value) < Number(rule.value)) return false; break;
      case "lt": if (Number(value) >= Number(rule.value)) return false; break;
      case "lte": if (Number(value) > Number(rule.value)) return false; break;
      case "in": if (!Array.isArray(rule.value) || !rule.value.includes(String(value))) return false; break;
      case "not_in": if (Array.isArray(rule.value) && rule.value.includes(String(value))) return false; break;
    }
  }
  return true;
}
