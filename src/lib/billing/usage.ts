/**
 * =============================================================================
 * USAGE TRACKING — Count tours consumed per billing cycle
 * =============================================================================
 *
 * Tracks tour generation usage against the user's subscription limits.
 *
 * Key design decisions:
 *   - Usage is tracked per billing cycle (not calendar month)
 *   - Billing cycles are defined by Stripe subscription periods
 *   - Free users get a default cycle aligned to their account creation month
 *   - When a user upgrades mid-cycle, the new limit takes effect immediately
 *   - Proration is handled by Stripe; we just update the plan limits
 */

import { prisma } from "../db";
import { getPlan, isLimitReached, type PlanId } from "./plans";

// =============================================================================
// TYPES
// =============================================================================

export interface UsageStatus {
  /** Tours used in current billing cycle */
  toursUsed: number;
  /** Tour limit for current plan (-1 = unlimited) */
  tourLimit: number;
  /** Plan ID */
  planId: PlanId;
  /** Whether the limit has been reached */
  limitReached: boolean;
  /** Tours remaining (-1 = unlimited) */
  toursRemaining: number;
  /** When the current cycle ends */
  cycleEnd: Date;
  /** Usage percentage (0-100, or -1 for unlimited) */
  usagePercent: number;
}

// =============================================================================
// CYCLE MANAGEMENT
// =============================================================================

/**
 * Get or create the current usage cycle for a user.
 * If the user has an active subscription, uses its billing period.
 * Otherwise, creates a monthly cycle from account creation date.
 */
export async function getOrCreateCurrentCycle(userId: string): Promise<{
  cycleId: string;
  toursUsed: number;
  tourLimit: number;
  planId: string;
  cycleStart: Date;
  cycleEnd: Date;
}> {
  const now = new Date();

  // Check for active subscription
  const subscription = await prisma.subscription.findUnique({
    where: { userId },
    select: {
      planId: true,
      tourLimit: true,
      currentPeriodStart: true,
      currentPeriodEnd: true,
      status: true,
    },
  });

  let cycleStart: Date;
  let cycleEnd: Date;
  let tourLimit: number;
  let planId: string;

  if (subscription && ["active", "trialing", "past_due"].includes(subscription.status)) {
    cycleStart = subscription.currentPeriodStart;
    cycleEnd = subscription.currentPeriodEnd;
    tourLimit = subscription.tourLimit;
    planId = subscription.planId;
  } else {
    // Free plan: monthly cycle aligned to 1st of month
    const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);
    const monthEnd = new Date(now.getFullYear(), now.getMonth() + 1, 1);
    cycleStart = monthStart;
    cycleEnd = monthEnd;
    tourLimit = getPlan("free").tourLimit;
    planId = "free";
  }

  // Find or create the cycle record
  const existing = await prisma.usageCycle.findUnique({
    where: { userId_cycleStart: { userId, cycleStart } },
  });

  if (existing) {
    // If plan changed mid-cycle (upgrade), update the limit
    if (existing.tourLimit !== tourLimit || existing.planId !== planId) {
      const updated = await prisma.usageCycle.update({
        where: { id: existing.id },
        data: { tourLimit, planId },
      });
      return {
        cycleId: updated.id,
        toursUsed: updated.toursUsed,
        tourLimit: updated.tourLimit,
        planId: updated.planId,
        cycleStart: updated.cycleStart,
        cycleEnd: updated.cycleEnd,
      };
    }

    return {
      cycleId: existing.id,
      toursUsed: existing.toursUsed,
      tourLimit: existing.tourLimit,
      planId: existing.planId,
      cycleStart: existing.cycleStart,
      cycleEnd: existing.cycleEnd,
    };
  }

  // Create new cycle
  const newCycle = await prisma.usageCycle.create({
    data: {
      userId,
      cycleStart,
      cycleEnd,
      tourLimit,
      planId,
      toursUsed: 0,
    },
  });

  return {
    cycleId: newCycle.id,
    toursUsed: 0,
    tourLimit: newCycle.tourLimit,
    planId: newCycle.planId,
    cycleStart: newCycle.cycleStart,
    cycleEnd: newCycle.cycleEnd,
  };
}

// =============================================================================
// USAGE TRACKING
// =============================================================================

/**
 * Increment tour usage for the current billing cycle.
 * Returns false if the limit has been reached.
 */
export async function recordTourUsage(userId: string): Promise<{
  allowed: boolean;
  toursUsed: number;
  tourLimit: number;
  toursRemaining: number;
}> {
  const cycle = await getOrCreateCurrentCycle(userId);

  // Check limit
  if (isLimitReached(cycle.toursUsed, cycle.tourLimit)) {
    return {
      allowed: false,
      toursUsed: cycle.toursUsed,
      tourLimit: cycle.tourLimit,
      toursRemaining: 0,
    };
  }

  // Increment usage
  const updated = await prisma.usageCycle.update({
    where: { id: cycle.cycleId },
    data: { toursUsed: { increment: 1 } },
  });

  const remaining = cycle.tourLimit === -1
    ? -1
    : Math.max(0, cycle.tourLimit - updated.toursUsed);

  return {
    allowed: true,
    toursUsed: updated.toursUsed,
    tourLimit: cycle.tourLimit,
    toursRemaining: remaining,
  };
}

/**
 * Check current usage status without incrementing.
 */
export async function getUsageStatus(userId: string): Promise<UsageStatus> {
  const cycle = await getOrCreateCurrentCycle(userId);

  const toursRemaining = cycle.tourLimit === -1
    ? -1
    : Math.max(0, cycle.tourLimit - cycle.toursUsed);

  const usagePercent = cycle.tourLimit === -1
    ? -1
    : cycle.tourLimit > 0
      ? Math.round((cycle.toursUsed / cycle.tourLimit) * 100)
      : 100;

  return {
    toursUsed: cycle.toursUsed,
    tourLimit: cycle.tourLimit,
    planId: cycle.planId as PlanId,
    limitReached: isLimitReached(cycle.toursUsed, cycle.tourLimit),
    toursRemaining,
    cycleEnd: cycle.cycleEnd,
    usagePercent,
  };
}

/**
 * Reset usage when a new billing cycle starts (called from webhook).
 */
export async function resetCycleUsage(
  userId: string,
  newPeriodStart: Date,
  newPeriodEnd: Date,
  planId: string,
  tourLimit: number
): Promise<void> {
  await prisma.usageCycle.upsert({
    where: { userId_cycleStart: { userId, cycleStart: newPeriodStart } },
    create: {
      userId,
      cycleStart: newPeriodStart,
      cycleEnd: newPeriodEnd,
      planId,
      tourLimit,
      toursUsed: 0,
    },
    update: {
      cycleEnd: newPeriodEnd,
      planId,
      tourLimit,
    },
  });
}
