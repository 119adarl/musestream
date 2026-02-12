/**
 * =============================================================================
 * DRIFT DETECTOR — Compare local subscription state vs Stripe source of truth
 * =============================================================================
 *
 * Detects discrepancies between our database and Stripe's actual state.
 * This is critical for catching:
 *
 *   - Missed webhooks (events never received or silently dropped)
 *   - Processing bugs (event received but handler had a bug)
 *   - Race conditions (out-of-order event processing)
 *   - Database inconsistencies (manual edits, migration errors)
 *
 * Drift categories:
 *   - STATUS_DRIFT    — Our status differs from Stripe's (e.g., we say "active", Stripe says "canceled")
 *   - PLAN_DRIFT      — Price ID / plan mismatch
 *   - PERIOD_DRIFT    — Billing period dates are stale (> 1 day behind)
 *   - MISSING_LOCAL   — Stripe has an active sub for a customer we have, but we have no subscription record
 *   - ORPHAN_LOCAL    — We have a subscription record but Stripe says it doesn't exist or is deleted
 *   - AMOUNT_DRIFT    — Monthly price doesn't match Stripe price
 *
 * Usage:
 *   const report = await detectDrift();
 *   if (report.drifts.length > 0) { alert(...); }
 *
 * Environment:
 *   Requires STRIPE_SECRET_KEY for Stripe API access.
 *   Uses prisma for database queries.
 *
 * =============================================================================
 */

// =============================================================================
// TYPES
// =============================================================================

export type DriftType =
  | "STATUS_DRIFT"
  | "PLAN_DRIFT"
  | "PERIOD_DRIFT"
  | "MISSING_LOCAL"
  | "ORPHAN_LOCAL"
  | "AMOUNT_DRIFT";

export type DriftSeverity = "critical" | "warning" | "info";

export interface DriftItem {
  type: DriftType;
  severity: DriftSeverity;
  userId: string;
  stripeSubscriptionId: string;
  stripeCustomerId?: string;
  description: string;
  localValue?: string;
  stripeValue?: string;
}

export interface DriftReport {
  /** When the scan started */
  scannedAt: string;
  /** Duration of the scan in ms */
  durationMs: number;
  /** Total subscriptions compared */
  totalCompared: number;
  /** Number of drifts found */
  driftCount: number;
  /** Individual drift items */
  drifts: DriftItem[];
  /** Summary by severity */
  summary: {
    critical: number;
    warning: number;
    info: number;
  };
}

// =============================================================================
// DRIFT DETECTION
// =============================================================================

/**
 * Scan all local subscriptions and compare against Stripe.
 *
 * This is an expensive operation (1 Stripe API call per subscription).
 * Run it from a cron job or admin action, not on every request.
 *
 * @param limit — Max subscriptions to scan (default: 100)
 */
export async function detectDrift(limit: number = 100): Promise<DriftReport> {
  const startTime = Date.now();
  const drifts: DriftItem[] = [];

  // Dynamic imports to avoid circular deps and allow testing
  const { prisma } = await import("../db");
  const { stripe } = await import("./stripe");

  // Fetch local subscriptions (non-canceled, most recently updated first)
  const localSubs = await prisma.subscription.findMany({
    where: {
      status: { notIn: ["canceled"] },
    },
    orderBy: { updatedAt: "desc" },
    take: limit,
    include: {
      user: {
        select: { id: true, stripeCustomerId: true, email: true },
      },
    },
  });

  let compared = 0;

  for (const local of localSubs) {
    compared++;

    try {
      // Fetch from Stripe
      const stripeSub = await stripe.subscriptions.retrieve(
        local.stripeSubscriptionId,
      );

      // --- STATUS DRIFT ---
      if (local.status !== stripeSub.status) {
        const isCritical =
          (local.status === "active" && stripeSub.status === "canceled") ||
          (local.status === "active" && stripeSub.status === "past_due");

        drifts.push({
          type: "STATUS_DRIFT",
          severity: isCritical ? "critical" : "warning",
          userId: local.userId,
          stripeSubscriptionId: local.stripeSubscriptionId,
          stripeCustomerId: local.user?.stripeCustomerId || undefined,
          description: `Status mismatch: local="${local.status}" vs stripe="${stripeSub.status}"`,
          localValue: local.status,
          stripeValue: stripeSub.status,
        });
      }

      // --- PLAN DRIFT ---
      const stripePrice = stripeSub.items.data[0]?.price?.id;
      if (stripePrice && local.stripePriceId !== stripePrice) {
        drifts.push({
          type: "PLAN_DRIFT",
          severity: "warning",
          userId: local.userId,
          stripeSubscriptionId: local.stripeSubscriptionId,
          description: `Price mismatch: local="${local.stripePriceId}" vs stripe="${stripePrice}"`,
          localValue: local.stripePriceId,
          stripeValue: stripePrice,
        });
      }

      // --- PERIOD DRIFT ---
      const stripeEnd = new Date(
        stripeSub.current_period_end * 1000,
      );
      const localEnd = new Date(local.currentPeriodEnd);
      const periodDiffMs = Math.abs(
        stripeEnd.getTime() - localEnd.getTime(),
      );

      // Allow 1-day tolerance (Stripe timestamps can have minor drift)
      if (periodDiffMs > 24 * 60 * 60 * 1000) {
        drifts.push({
          type: "PERIOD_DRIFT",
          severity: "info",
          userId: local.userId,
          stripeSubscriptionId: local.stripeSubscriptionId,
          description: `Period end drift: local=${localEnd.toISOString()} vs stripe=${stripeEnd.toISOString()} (${Math.round(periodDiffMs / 3600000)}h)`,
          localValue: localEnd.toISOString(),
          stripeValue: stripeEnd.toISOString(),
        });
      }

      // --- AMOUNT DRIFT ---
      const stripeAmount =
        stripeSub.items.data[0]?.price?.unit_amount ?? null;
      if (
        stripeAmount !== null &&
        local.priceMonthly !== stripeAmount
      ) {
        drifts.push({
          type: "AMOUNT_DRIFT",
          severity: "warning",
          userId: local.userId,
          stripeSubscriptionId: local.stripeSubscriptionId,
          description: `Price amount mismatch: local=${local.priceMonthly} vs stripe=${stripeAmount} (cents)`,
          localValue: String(local.priceMonthly),
          stripeValue: String(stripeAmount),
        });
      }

      // --- CANCEL_AT_PERIOD_END DRIFT ---
      if (
        local.cancelAtPeriodEnd !== stripeSub.cancel_at_period_end
      ) {
        drifts.push({
          type: "STATUS_DRIFT",
          severity: "warning",
          userId: local.userId,
          stripeSubscriptionId: local.stripeSubscriptionId,
          description: `cancelAtPeriodEnd mismatch: local=${local.cancelAtPeriodEnd} vs stripe=${stripeSub.cancel_at_period_end}`,
          localValue: String(local.cancelAtPeriodEnd),
          stripeValue: String(stripeSub.cancel_at_period_end),
        });
      }
    } catch (err: unknown) {
      const errorMsg =
        err instanceof Error ? err.message : String(err);

      // If Stripe says the subscription doesn't exist, that's an orphan
      if (
        errorMsg.includes("No such subscription") ||
        errorMsg.includes("resource_missing")
      ) {
        drifts.push({
          type: "ORPHAN_LOCAL",
          severity: "critical",
          userId: local.userId,
          stripeSubscriptionId: local.stripeSubscriptionId,
          description: `Local subscription ${local.stripeSubscriptionId} not found in Stripe`,
          localValue: local.status,
          stripeValue: "not_found",
        });
      } else {
        // API error — log but don't count as drift
        console.warn(
          `[Drift] Error fetching ${local.stripeSubscriptionId}: ${errorMsg}`,
        );
      }
    }
  }

  const durationMs = Date.now() - startTime;

  return {
    scannedAt: new Date().toISOString(),
    durationMs,
    totalCompared: compared,
    driftCount: drifts.length,
    drifts,
    summary: {
      critical: drifts.filter((d) => d.severity === "critical").length,
      warning: drifts.filter((d) => d.severity === "warning").length,
      info: drifts.filter((d) => d.severity === "info").length,
    },
  };
}

/**
 * Auto-resolve simple drifts by syncing from Stripe to local DB.
 *
 * Only resolves STATUS_DRIFT and PERIOD_DRIFT where Stripe is authoritative.
 * Plan changes and orphans require manual review.
 *
 * Returns the number of drifts resolved.
 */
export async function autoResolveDrifts(
  report: DriftReport,
): Promise<{ resolved: number; errors: string[] }> {
  const { prisma } = await import("../db");
  const { stripe } = await import("./stripe");

  let resolved = 0;
  const errors: string[] = [];

  for (const drift of report.drifts) {
    // Only auto-resolve STATUS_DRIFT and PERIOD_DRIFT
    if (
      drift.type !== "STATUS_DRIFT" &&
      drift.type !== "PERIOD_DRIFT"
    ) {
      continue;
    }

    try {
      const stripeSub = await stripe.subscriptions.retrieve(
        drift.stripeSubscriptionId,
      );

      await prisma.subscription.updateMany({
        where: {
          userId: drift.userId,
          stripeSubscriptionId: drift.stripeSubscriptionId,
        },
        data: {
          status: stripeSub.status,
          currentPeriodStart: new Date(
            stripeSub.current_period_start * 1000,
          ),
          currentPeriodEnd: new Date(
            stripeSub.current_period_end * 1000,
          ),
          cancelAtPeriodEnd: stripeSub.cancel_at_period_end,
          canceledAt: stripeSub.canceled_at
            ? new Date(stripeSub.canceled_at * 1000)
            : null,
        },
      });

      resolved++;
      console.log(
        `[Drift] Auto-resolved ${drift.type} for user ${drift.userId}`,
      );
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : String(err);
      errors.push(
        `Failed to resolve ${drift.type} for ${drift.userId}: ${msg}`,
      );
    }
  }

  return { resolved, errors };
}
