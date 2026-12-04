/**
 * =============================================================================
 * TIMING ENGINE — When to fire retention actions
 * =============================================================================
 *
 * Controls WHEN actions are delivered:
 *
 *   DELAY POLICIES       Min/max delay after trigger event
 *   QUIET HOURS          No messages outside 9am-9pm local time
 *   FREQUENCY CAPS       Per-channel daily/weekly/monthly limits
 *   COOLDOWNS            Category-level cooldowns between actions
 *   SUPPRESSION RULES    Don't bother users in specific situations
 *
 * DESIGN PRINCIPLES:
 *   - Default to NOT sending. Every action must earn its delivery.
 *   - Respect user time. Quiet hours are non-negotiable.
 *   - One message at a time. Never stack multiple actions.
 *   - Cool down aggressively. Better to under-message than over-message.
 *
 * =============================================================================
 */

import type {
  TimingPolicy,
  FrequencyCap,
  SuppressionRule,
  ActionCategory,
  DeliveryChannel,
  RetentionAction,
  UserBehaviorProfile,
  RetentionVariantConfig,
} from "./retention-types";

// =============================================================================
// DEFAULT TIMING POLICIES
// =============================================================================

export const DEFAULT_TIMING_POLICIES: Record<ActionCategory, TimingPolicy> = {
  return_visit: {
    category: "return_visit",
    minDelayHours: 48,         // Wait at least 2 days after tour
    maxDelayHours: 336,        // Expire after 14 days
    optimalHourStart: 10,
    optimalHourEnd: 19,
    allowedDays: null,
    categoryCooldownHours: 168, // 7 days between return-visit nudges
  },
  related_museum: {
    category: "related_museum",
    minDelayHours: 72,         // Wait 3 days
    maxDelayHours: 504,        // Expire after 21 days
    optimalHourStart: 10,
    optimalHourEnd: 20,
    allowedDays: null,
    categoryCooldownHours: 336, // 14 days
  },
  share_prompt: {
    category: "share_prompt",
    minDelayHours: 1,          // Shortly after tour
    maxDelayHours: 72,         // Expire after 3 days (time-sensitive)
    optimalHourStart: 11,
    optimalHourEnd: 21,
    allowedDays: null,
    categoryCooldownHours: 168, // 7 days
  },
  family_followup: {
    category: "family_followup",
    minDelayHours: 72,         // Wait 3 days
    maxDelayHours: 504,        // Expire after 21 days
    optimalHourStart: 9,
    optimalHourEnd: 18,
    allowedDays: [0, 6],       // Weekends (family planning time)
    categoryCooldownHours: 336, // 14 days
  },
  scholarly_followup: {
    category: "scholarly_followup",
    minDelayHours: 24,         // Wait 1 day
    maxDelayHours: 336,        // Expire after 14 days
    optimalHourStart: 9,
    optimalHourEnd: 21,
    allowedDays: null,
    categoryCooldownHours: 168, // 7 days
  },
  upgrade_nudge: {
    category: "upgrade_nudge",
    minDelayHours: 24,         // Wait 1 day after trigger
    maxDelayHours: 168,        // Expire after 7 days
    optimalHourStart: 10,
    optimalHourEnd: 20,
    allowedDays: null,
    categoryCooldownHours: 336, // 14 days (don't spam upgrade)
  },
  bookmark_reminder: {
    category: "bookmark_reminder",
    minDelayHours: 120,        // Wait 5 days
    maxDelayHours: 720,        // Expire after 30 days
    optimalHourStart: 10,
    optimalHourEnd: 20,
    allowedDays: null,
    categoryCooldownHours: 336, // 14 days
  },
  seasonal_highlight: {
    category: "seasonal_highlight",
    minDelayHours: 0,          // Send when available
    maxDelayHours: 168,        // Expire after 7 days
    optimalHourStart: 10,
    optimalHourEnd: 19,
    allowedDays: null,
    categoryCooldownHours: 168, // 7 days
  },
  milestone_celebration: {
    category: "milestone_celebration",
    minDelayHours: 0,          // Send immediately after milestone
    maxDelayHours: 48,         // Expire after 2 days
    optimalHourStart: 9,
    optimalHourEnd: 21,
    allowedDays: null,
    categoryCooldownHours: 168, // 7 days (unlikely to hit two milestones)
  },
  winback: {
    category: "winback",
    minDelayHours: 0,          // Send when eligible
    maxDelayHours: 720,        // Expire after 30 days
    optimalHourStart: 10,
    optimalHourEnd: 19,
    allowedDays: [1, 2, 3, 4], // Weekdays
    categoryCooldownHours: 672, // 28 days (once a month max)
  },
};

// =============================================================================
// DEFAULT FREQUENCY CAPS
// =============================================================================

export const DEFAULT_FREQUENCY_CAPS: Record<DeliveryChannel, FrequencyCap> = {
  push_notification: {
    channel: "push_notification",
    maxPerDay: 1,
    maxPerWeek: 3,
    maxPerMonth: 8,
    minIntervalHours: 12,
  },
  in_app: {
    channel: "in_app",
    maxPerDay: 2,
    maxPerWeek: 5,
    maxPerMonth: 15,
    minIntervalHours: 4,
  },
  email: {
    channel: "email",
    maxPerDay: 1,
    maxPerWeek: 2,
    maxPerMonth: 6,
    minIntervalHours: 24,
  },
  sms: {
    channel: "sms",
    maxPerDay: 1,
    maxPerWeek: 1,
    maxPerMonth: 2,
    minIntervalHours: 72,
  },
};

// =============================================================================
// SUPPRESSION RULES
// =============================================================================

export const DEFAULT_SUPPRESSION_RULES: SuppressionRule[] = [
  {
    id: "suppress-new-user",
    description: "Don't send retention actions to users who signed up less than 24 hours ago",
    shouldSuppress: (profile) => profile.daysSinceSignup < 1,
  },
  {
    id: "suppress-recent-action",
    description: "Don't send if we delivered any action in the last 12 hours",
    shouldSuppress: (profile) => {
      if (!profile.lastActionDeliveredAt) return false;
      const hoursSince = (Date.now() - new Date(profile.lastActionDeliveredAt).getTime()) / 3600000;
      return hoursSince < 12;
    },
  },
  {
    id: "suppress-high-frequency-user",
    description: "Reduce messaging for users who've received 5+ actions this month",
    shouldSuppress: (profile) => profile.deliveredActionIds.length >= 5,
  },
  {
    id: "suppress-already-delivered",
    description: "Don't deliver the same action ID twice",
    shouldSuppress: (profile, action) => profile.deliveredActionIds.includes(action.id),
  },
  {
    id: "suppress-wrong-plan-upgrade",
    description: "Don't send upgrade nudges to paid users",
    shouldSuppress: (profile, action) =>
      action.category === "upgrade_nudge" && profile.plan !== "free",
  },
  {
    id: "suppress-no-family-mode",
    description: "Don't send family follow-ups to users who haven't used family mode",
    shouldSuppress: (profile, action) =>
      action.category === "family_followup" && !profile.usesFamilyMode,
  },
  {
    id: "suppress-low-engagement-share",
    description: "Don't ask low-engagement users to share",
    shouldSuppress: (profile, action) =>
      action.category === "share_prompt" && profile.recentEngagement === "low",
  },
];

// =============================================================================
// TIMING ENGINE
// =============================================================================

/**
 * Compute the scheduled delivery time for an action.
 * Returns null if the action should not be delivered (expired, quiet hours conflict).
 */
export function computeDeliveryTime(
  action: RetentionAction,
  triggerTime: Date,
  now: Date = new Date(),
  variantConfig?: RetentionVariantConfig,
): Date | null {
  const policy = getEffectivePolicy(action.category, variantConfig);

  // Compute earliest delivery
  const earliestMs = triggerTime.getTime() + policy.minDelayHours * 3600000;
  const latestMs = triggerTime.getTime() + policy.maxDelayHours * 3600000;

  // Already expired?
  if (now.getTime() > latestMs) return null;

  // Start from now or earliest, whichever is later
  const candidateMs = Math.max(now.getTime(), earliestMs);
  let candidate = new Date(candidateMs);

  // Find the next valid delivery window (max 7 days of searching)
  for (let attempts = 0; attempts < 168; attempts++) { // 168 hours = 7 days
    const hour = candidate.getHours();
    const day = candidate.getDay();

    const inWindow = hour >= policy.optimalHourStart && hour < policy.optimalHourEnd;
    const dayAllowed = policy.allowedDays === null || policy.allowedDays.includes(day);

    if (inWindow && dayAllowed && candidate.getTime() <= latestMs) {
      return candidate;
    }

    // Advance by 1 hour
    candidate = new Date(candidate.getTime() + 3600000);
    if (candidate.getTime() > latestMs) return null;
  }

  return null; // No valid window found
}

/**
 * Check if a channel has capacity under frequency caps.
 */
export function checkFrequencyCap(
  channel: DeliveryChannel,
  recentDeliveries: { channel: DeliveryChannel; deliveredAt: Date }[],
  now: Date = new Date(),
  variantConfig?: RetentionVariantConfig,
): { allowed: boolean; reason?: string; nextAllowedAt?: Date } {
  const cap = getEffectiveCap(channel, variantConfig);
  const channelDeliveries = recentDeliveries
    .filter((d) => d.channel === channel)
    .sort((a, b) => b.deliveredAt.getTime() - a.deliveredAt.getTime());

  // Check minimum interval
  if (channelDeliveries.length > 0) {
    const lastDelivery = channelDeliveries[0];
    const hoursSince = (now.getTime() - lastDelivery.deliveredAt.getTime()) / 3600000;
    if (hoursSince < cap.minIntervalHours) {
      return {
        allowed: false,
        reason: `Min interval: ${cap.minIntervalHours}h (last was ${Math.round(hoursSince)}h ago)`,
        nextAllowedAt: new Date(lastDelivery.deliveredAt.getTime() + cap.minIntervalHours * 3600000),
      };
    }
  }

  // Check daily cap
  const dayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const todayCount = channelDeliveries.filter(
    (d) => d.deliveredAt.getTime() >= dayStart.getTime(),
  ).length;
  if (todayCount >= cap.maxPerDay) {
    return { allowed: false, reason: `Daily cap reached (${cap.maxPerDay}/day)` };
  }

  // Check weekly cap
  const weekStart = new Date(now.getTime() - 7 * 86400000);
  const weekCount = channelDeliveries.filter(
    (d) => d.deliveredAt.getTime() >= weekStart.getTime(),
  ).length;
  if (weekCount >= cap.maxPerWeek) {
    return { allowed: false, reason: `Weekly cap reached (${cap.maxPerWeek}/week)` };
  }

  // Check monthly cap
  const monthStart = new Date(now.getTime() - 30 * 86400000);
  const monthCount = channelDeliveries.filter(
    (d) => d.deliveredAt.getTime() >= monthStart.getTime(),
  ).length;
  if (monthCount >= cap.maxPerMonth) {
    return { allowed: false, reason: `Monthly cap reached (${cap.maxPerMonth}/month)` };
  }

  return { allowed: true };
}

/**
 * Check all suppression rules for a user + action pair.
 * Returns the first suppression reason, or null if action is allowed.
 */
export function checkSuppression(
  profile: UserBehaviorProfile,
  action: RetentionAction,
  variantConfig?: RetentionVariantConfig,
): string | null {
  const rules = getEffectiveSuppressionRules(variantConfig);

  for (const rule of rules) {
    if (rule.shouldSuppress(profile, action)) {
      return rule.description;
    }
  }
  return null;
}

// =============================================================================
// POLICY RESOLUTION (with experiment overrides)
// =============================================================================

function getEffectivePolicy(
  category: ActionCategory,
  variantConfig?: RetentionVariantConfig,
): TimingPolicy {
  const base = DEFAULT_TIMING_POLICIES[category];
  const override = variantConfig?.timingOverrides?.[category];
  if (!override) return base;
  return { ...base, ...override };
}

function getEffectiveCap(
  channel: DeliveryChannel,
  variantConfig?: RetentionVariantConfig,
): FrequencyCap {
  const base = DEFAULT_FREQUENCY_CAPS[channel];
  const override = variantConfig?.frequencyOverrides?.[channel];
  if (!override) return base;
  return { ...base, ...override };
}

function getEffectiveSuppressionRules(
  variantConfig?: RetentionVariantConfig,
): SuppressionRule[] {
  let rules = [...DEFAULT_SUPPRESSION_RULES];

  if (variantConfig?.disabledSuppressions) {
    rules = rules.filter((r) => !variantConfig.disabledSuppressions!.includes(r.id));
  }

  return rules;
}
