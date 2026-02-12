/**
 * =============================================================================
 * RETENTION ENGINE TYPES — Adaptive post-tour growth system
 * =============================================================================
 *
 * Drives personalized next-best actions after a tour completes:
 *
 *   BEHAVIOR SIGNALS     Extract engagement, preferences, and persona from events
 *   ACTION CATALOG       Return-visit, related museum, share, family/scholarly
 *   TIMING POLICIES      When to deliver: delays, quiet hours, cooldowns
 *   FREQUENCY CAPS       Per-channel, per-action, daily/weekly/monthly limits
 *   SCORING ENGINE       Rank candidate actions, resolve conflicts, pick best
 *   A/B TESTING          Experiment with retention strategies & measure impact
 *
 * =============================================================================
 */

import type { PlanId } from "../billing/plans";

// =============================================================================
// USER BEHAVIOR PROFILE
// =============================================================================

/** Visitor persona derived from tour behavior */
export type VisitorPersona =
  | "casual"          // Short visits, few stops, skip-heavy
  | "explorer"        // Full tours, many stops, high engagement
  | "scholar"         // Deep engagement, Q&A heavy, bookmarks
  | "family"          // Family mode, kid-friendly, shorter attention
  | "social"          // Shares, group tours, social features
  | "repeat"          // Regular return visitor
  | "lapsed";         // Was active, now inactive

/** Engagement level from a single tour */
export type EngagementLevel = "low" | "medium" | "high" | "exceptional";

/** A single tour event from the user's history */
export interface TourEvent {
  tourId: string;
  museumId: string;
  museumName: string;
  /** ISO timestamp when tour started */
  startedAt: string;
  /** ISO timestamp when tour ended (null = abandoned) */
  completedAt: string | null;
  /** Total stops in the tour */
  totalStops: number;
  /** Stops the user actually visited */
  stopsVisited: number;
  /** Stops skipped */
  stopsSkipped: number;
  /** Total listening time (seconds) */
  listeningTimeSec: number;
  /** Q&A questions asked */
  questionsAsked: number;
  /** Bookmarks created */
  bookmarksCreated: number;
  /** Whether the tour was shared */
  shared: boolean;
  /** Tour rating (1-5, null if not rated) */
  rating: number | null;
  /** NPS score (0-10, null if not submitted) */
  npsScore: number | null;
  /** Whether family/kids mode was active */
  familyMode: boolean;
  /** Tour language */
  language: string;
  /** Museum category */
  museumCategory?: string;
  /** Whether this was an offline tour */
  offlineTour: boolean;
}

/** Complete behavior profile for a user */
export interface UserBehaviorProfile {
  userId: string;
  /** Current subscription plan */
  plan: PlanId;
  /** When the user signed up */
  signedUpAt: string;
  /** Derived visitor persona */
  persona: VisitorPersona;
  /** Engagement level from most recent tour */
  recentEngagement: EngagementLevel;
  /** Total tours completed */
  totalToursCompleted: number;
  /** Total tours abandoned */
  totalToursAbandoned: number;
  /** Unique museums visited */
  uniqueMuseumsVisited: string[];
  /** Preferred museum categories */
  preferredCategories: string[];
  /** Preferred language */
  preferredLanguage: string;
  /** Average tour completion rate (0-1) */
  avgCompletionRate: number;
  /** Average stops per tour */
  avgStopsPerTour: number;
  /** Average Q&A questions per tour */
  avgQuestionsPerTour: number;
  /** Has ever shared a tour */
  hasShared: boolean;
  /** Has used family/kids mode */
  usesFamilyMode: boolean;
  /** Days since last tour */
  daysSinceLastTour: number;
  /** Days since signup */
  daysSinceSignup: number;
  /** Whether user is at risk of churning */
  churnRisk: "low" | "medium" | "high";
  /** Recent tour events (last N) */
  recentTours: TourEvent[];
  /** Last action we delivered (for cooldown tracking) */
  lastActionDeliveredAt: string | null;
  /** Actions already delivered (for dedup) */
  deliveredActionIds: string[];
}

// =============================================================================
// RETENTION ACTIONS
// =============================================================================

/** Categories of retention actions */
export type ActionCategory =
  | "return_visit"          // "Come back for more at [museum]"
  | "related_museum"        // "You'd love [other museum]"
  | "share_prompt"          // "Share your experience with friends"
  | "family_followup"       // "Your kids would love [museum/exhibit]"
  | "scholarly_followup"    // "Deep dive into [topic]"
  | "upgrade_nudge"         // "Unlock premium features"
  | "bookmark_reminder"     // "Remember that artwork you bookmarked?"
  | "seasonal_highlight"    // "New exhibition at [museum]"
  | "milestone_celebration" // "You've completed 10 tours!"
  | "winback";              // "We miss you — here's what's new"

/** Delivery channel for the action */
export type DeliveryChannel =
  | "push_notification"
  | "in_app"
  | "email"
  | "sms";

/** Priority of a retention action */
export type ActionPriority = "critical" | "high" | "medium" | "low";

/** A candidate retention action before scoring */
export interface RetentionAction {
  /** Unique action ID */
  id: string;
  /** Action category */
  category: ActionCategory;
  /** Human-readable title */
  title: string;
  /** Message body (supports {{variable}} templates) */
  body: string;
  /** Call-to-action text */
  ctaText: string;
  /** Deep link or navigation target */
  ctaLink: string;
  /** Delivery channels (in preference order) */
  channels: DeliveryChannel[];
  /** Minimum priority needed to deliver */
  priority: ActionPriority;
  /** Which personas this action applies to */
  targetPersonas: VisitorPersona[];
  /** Minimum engagement level required */
  minEngagement?: EngagementLevel;
  /** Plan requirements (null = any) */
  targetPlans?: PlanId[];
  /** Minimum days since signup */
  minDaysSinceSignup?: number;
  /** Maximum days since last tour (for recency-sensitive actions) */
  maxDaysSinceLastTour?: number;
  /** Minimum tours completed */
  minToursCompleted?: number;
  /** Tags for A/B test targeting */
  tags: string[];
}

/** A scored action ready for delivery */
export interface ScoredAction {
  action: RetentionAction;
  /** Relevance score (0-100) */
  score: number;
  /** Why this action was selected */
  reason: string;
  /** Channel to use for delivery */
  selectedChannel: DeliveryChannel;
  /** Personalized content (templates resolved) */
  personalizedTitle: string;
  personalizedBody: string;
  /** Scheduled delivery time */
  scheduledAt: Date;
  /** Whether this was part of an A/B test */
  experimentId?: string;
  experimentVariant?: string;
}

// =============================================================================
// TIMING & FREQUENCY POLICIES
// =============================================================================

/** Timing policy for an action category */
export interface TimingPolicy {
  /** Action category */
  category: ActionCategory;
  /** Minimum delay after trigger event (hours) */
  minDelayHours: number;
  /** Maximum delay (hours) — action expires after this */
  maxDelayHours: number;
  /** Optimal delivery window (hour of day, 0-23) */
  optimalHourStart: number;
  optimalHourEnd: number;
  /** Days of week to deliver (0=Sun, 6=Sat). null = any day. */
  allowedDays: number[] | null;
  /** Cooldown after delivering any action in same category (hours) */
  categoryCooldownHours: number;
}

/** Frequency cap configuration */
export interface FrequencyCap {
  /** Channel */
  channel: DeliveryChannel;
  /** Max actions per day */
  maxPerDay: number;
  /** Max actions per week */
  maxPerWeek: number;
  /** Max actions per month */
  maxPerMonth: number;
  /** Global cooldown between any two messages on this channel (hours) */
  minIntervalHours: number;
}

/** Suppression rules */
export interface SuppressionRule {
  id: string;
  description: string;
  /** Condition check — returns true if the action should be suppressed */
  shouldSuppress: (profile: UserBehaviorProfile, action: RetentionAction) => boolean;
}

// =============================================================================
// A/B TESTING FOR RETENTION
// =============================================================================

/** A retention experiment definition */
export interface RetentionExperiment {
  id: string;
  name: string;
  hypothesis: string;
  status: "draft" | "running" | "paused" | "completed";
  /** What dimension is being tested */
  testDimension: RetentionTestDimension;
  /** Control: the default behavior */
  control: RetentionVariant;
  /** Treatment(s) */
  treatments: RetentionVariant[];
  /** Traffic split (control weight, treatments auto-split remainder) */
  controlWeight: number;
  /** Minimum sample size per variant */
  minSampleSize: number;
  /** Primary metric to optimize */
  primaryMetric: RetentionMetric;
  /** Guardrails */
  guardrails: RetentionGuardrails;
  /** Start/stop dates */
  startedAt: Date | null;
  stoppedAt: Date | null;
}

export type RetentionTestDimension =
  | "timing"           // Test different delay/window
  | "channel"          // Test push vs. email vs. in-app
  | "copy"             // Test different messaging
  | "action_selection" // Test different action ranking
  | "frequency"        // Test different frequency caps
  | "persona_targeting"; // Test different persona rules

export interface RetentionVariant {
  id: string;
  name: string;
  description: string;
  weight: number;
  /** Override config for this variant */
  config: RetentionVariantConfig;
}

export interface RetentionVariantConfig {
  /** Override timing for specific categories */
  timingOverrides?: Partial<Record<ActionCategory, Partial<TimingPolicy>>>;
  /** Override frequency caps */
  frequencyOverrides?: Partial<Record<DeliveryChannel, Partial<FrequencyCap>>>;
  /** Override action scoring weights */
  scoringWeights?: Partial<ScoringWeights>;
  /** Override suppression rules (add/remove by ID) */
  enabledSuppressions?: string[];
  disabledSuppressions?: string[];
  /** Custom copy variants */
  copyOverrides?: Record<string, { title: string; body: string }>;
}

export interface ScoringWeights {
  recency: number;       // How recent the trigger was
  engagement: number;    // User's engagement level
  personaFit: number;    // How well the action fits the persona
  churnRisk: number;     // Higher score for at-risk users
  novelty: number;       // Prefer actions user hasn't seen
  museumAffinity: number; // Related to visited museums
}

export type RetentionMetric =
  | "return_rate_7d"     // % users who return within 7 days
  | "return_rate_30d"    // % users who return within 30 days
  | "tours_per_user_30d" // Avg tours per user in 30 days
  | "share_rate"         // % users who share
  | "upgrade_rate"       // % free users who upgrade
  | "action_ctr"         // Click-through rate on actions
  | "action_dismissal"   // Dismissal rate on actions
  | "churn_rate_30d";    // 30-day churn rate (lower is better)

export interface RetentionGuardrails {
  /** Max acceptable churn increase (pp) */
  maxChurnIncreasePct: number;
  /** Min acceptable action CTR */
  minActionCTR: number;
  /** Max acceptable dismissal rate */
  maxDismissalRate: number;
  /** Min sample size before evaluation */
  minSampleSize: number;
  /** Auto-stop after N days */
  maxDurationDays: number;
}

// =============================================================================
// ENGINE OUTPUT
// =============================================================================

/** Result from the retention engine for a single user */
export interface RetentionDecision {
  userId: string;
  /** Actions selected for delivery (0 = suppress all) */
  actions: ScoredAction[];
  /** Actions that were considered but not selected (for debugging) */
  suppressed: Array<{ action: RetentionAction; reason: string }>;
  /** Active experiment assignment (if any) */
  experiment: { id: string; variantId: string } | null;
  /** When this decision was made */
  decidedAt: Date;
}
