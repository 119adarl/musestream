/**
 * =============================================================================
 * STRIPE EVENT HANDLERS — Business logic for each webhook event type
 * =============================================================================
 *
 * Extracted from route.ts so they can be:
 *   1. Called by the webhook processor (with idempotency/ledger)
 *   2. Imported by the admin replay endpoint
 *   3. Unit tested independently
 *
 * Each handler:
 *   - Receives the full Stripe.Event
 *   - Performs the database mutation
 *   - Returns a human-readable summary string on success
 *   - THROWS on failure (so the processor can retry / DLQ)
 *
 * =============================================================================
 */

import type Stripe from "stripe";
import { prisma } from "@/lib/db";
import { getPlanByPriceId, getPlan } from "@/lib/billing/plans";
import { resetCycleUsage } from "@/lib/billing/usage";
import type { HandlerRegistry } from "@/lib/billing/webhook-processor";

// =============================================================================
// HANDLER REGISTRY
// =============================================================================

/**
 * Build and return the handler registry.
 * Each entry maps a Stripe event type to its handler function.
 */
export function getEventHandlers(): HandlerRegistry {
  const handlers: HandlerRegistry = new Map();

  handlers.set("checkout.session.completed", handleCheckoutCompleted);
  handlers.set("customer.subscription.updated", handleSubscriptionUpdated);
  handlers.set("customer.subscription.deleted", handleSubscriptionDeleted);
  handlers.set("invoice.paid", handleInvoicePaid);
  handlers.set("invoice.payment_failed", handleInvoicePaymentFailed);

  return handlers;
}

// =============================================================================
// HANDLERS
// =============================================================================

async function handleCheckoutCompleted(event: Stripe.Event): Promise<string> {
  const session = event.data.object as Stripe.Checkout.Session;

  if (session.mode !== "subscription") {
    return `Skipped: checkout mode is "${session.mode}", not "subscription"`;
  }

  const userId = session.metadata?.userId;
  const subscriptionId = session.subscription as string;

  if (!userId || !subscriptionId) {
    return "Skipped: missing userId or subscription in checkout session metadata";
  }

  // Fetch the full subscription from Stripe
  const { stripe } = await import("@/lib/billing/stripe");
  const stripeSub = await stripe.subscriptions.retrieve(subscriptionId);
  const priceId = stripeSub.items.data[0]?.price?.id;
  const plan = priceId ? getPlanByPriceId(priceId) : null;

  if (!plan) {
    throw new Error(`Unknown price ID: ${priceId}. Cannot create subscription.`);
  }

  // Create or update subscription record
  await prisma.subscription.upsert({
    where: { userId },
    create: {
      userId,
      stripeSubscriptionId: subscriptionId,
      stripePriceId: plan.stripePriceId,
      stripeProductId: plan.stripeProductId,
      planId: plan.id,
      planName: plan.name,
      tourLimit: plan.tourLimit,
      priceMonthly: plan.priceMonthly,
      status: stripeSub.status,
      currentPeriodStart: new Date(stripeSub.current_period_start * 1000),
      currentPeriodEnd: new Date(stripeSub.current_period_end * 1000),
      cancelAtPeriodEnd: stripeSub.cancel_at_period_end,
    },
    update: {
      stripeSubscriptionId: subscriptionId,
      stripePriceId: plan.stripePriceId,
      stripeProductId: plan.stripeProductId,
      planId: plan.id,
      planName: plan.name,
      tourLimit: plan.tourLimit,
      priceMonthly: plan.priceMonthly,
      status: stripeSub.status,
      currentPeriodStart: new Date(stripeSub.current_period_start * 1000),
      currentPeriodEnd: new Date(stripeSub.current_period_end * 1000),
      cancelAtPeriodEnd: stripeSub.cancel_at_period_end,
    },
  });

  // Initialize usage cycle
  await resetCycleUsage(
    userId,
    new Date(stripeSub.current_period_start * 1000),
    new Date(stripeSub.current_period_end * 1000),
    plan.id,
    plan.tourLimit,
  );

  // Sync payment method metadata
  const rawPaymentMethod = (session as unknown as Record<string, unknown>).payment_method;
  const paymentMethodId =
    typeof rawPaymentMethod === "string"
      ? rawPaymentMethod
      : (rawPaymentMethod as { id?: string } | null)?.id;
  if (paymentMethodId) {
    await syncPaymentMethod(userId, paymentMethodId);
  }

  return `Subscription created for user ${userId}: ${plan.name} (${stripeSub.status})`;
}

async function handleSubscriptionUpdated(event: Stripe.Event): Promise<string> {
  const sub = event.data.object as Stripe.Subscription;

  let userId = sub.metadata?.userId;

  if (!userId) {
    // Try to find user by Stripe customer ID
    const customerId =
      typeof sub.customer === "string" ? sub.customer : sub.customer.id;
    const user = await prisma.user.findFirst({
      where: { stripeCustomerId: customerId },
      select: { id: true },
    });
    if (!user) {
      throw new Error(
        `No user found for Stripe customer ${customerId}. Cannot update subscription.`,
      );
    }
    userId = user.id;
  }

  return processSubscriptionUpdate(userId, sub);
}

async function processSubscriptionUpdate(
  userId: string,
  sub: Stripe.Subscription,
): Promise<string> {
  const priceId = sub.items.data[0]?.price?.id;
  const plan = priceId ? getPlanByPriceId(priceId) : null;

  const updateData: Record<string, unknown> = {
    status: sub.status,
    currentPeriodStart: new Date(sub.current_period_start * 1000),
    currentPeriodEnd: new Date(sub.current_period_end * 1000),
    cancelAtPeriodEnd: sub.cancel_at_period_end,
    canceledAt: sub.canceled_at ? new Date(sub.canceled_at * 1000) : null,
  };

  if (plan) {
    updateData.stripePriceId = plan.stripePriceId;
    updateData.planId = plan.id;
    updateData.planName = plan.name;
    updateData.tourLimit = plan.tourLimit;
    updateData.priceMonthly = plan.priceMonthly;
  }

  if (sub.trial_start) updateData.trialStart = new Date(sub.trial_start * 1000);
  if (sub.trial_end) updateData.trialEnd = new Date(sub.trial_end * 1000);

  await prisma.subscription.upsert({
    where: { userId },
    update: updateData,
    create: {
      userId,
      stripeSubscriptionId: sub.id,
      stripePriceId: plan?.stripePriceId || priceId || "",
      planId: plan?.id || "free",
      planName: plan?.name || "Unknown",
      tourLimit: plan?.tourLimit || 1,
      priceMonthly: plan?.priceMonthly || 0,
      status: sub.status,
      currentPeriodStart: new Date(sub.current_period_start * 1000),
      currentPeriodEnd: new Date(sub.current_period_end * 1000),
      cancelAtPeriodEnd: sub.cancel_at_period_end,
      ...(updateData as Record<string, unknown>),
    },
  });

  return `Subscription updated for user ${userId}: status=${sub.status}, plan=${plan?.id || "unknown"}`;
}

async function handleSubscriptionDeleted(event: Stripe.Event): Promise<string> {
  const sub = event.data.object as Stripe.Subscription;
  const customerId =
    typeof sub.customer === "string" ? sub.customer : sub.customer.id;

  const user = await prisma.user.findFirst({
    where: { stripeCustomerId: customerId },
    select: { id: true },
  });

  if (!user) {
    return `Skipped: no user found for customer ${customerId}`;
  }

  await prisma.subscription.updateMany({
    where: { userId: user.id, stripeSubscriptionId: sub.id },
    data: {
      status: "canceled",
      canceledAt: new Date(),
    },
  });

  return `Subscription deleted for user ${user.id}`;
}

async function handleInvoicePaid(event: Stripe.Event): Promise<string> {
  const invoice = event.data.object as Stripe.Invoice;
  const customerId =
    typeof invoice.customer === "string"
      ? invoice.customer
      : invoice.customer?.id;

  if (!customerId) {
    return "Skipped: no customer on invoice";
  }

  const user = await prisma.user.findFirst({
    where: { stripeCustomerId: customerId },
    select: { id: true },
  });

  if (!user) {
    return `Skipped: no user found for customer ${customerId}`;
  }

  // On successful renewal, reset usage cycle
  const subscriptionId =
    typeof invoice.subscription === "string"
      ? invoice.subscription
      : invoice.subscription?.id;

  if (!subscriptionId) {
    return `Invoice paid for user ${user.id} (no subscription — one-time payment?)`;
  }

  const { stripe: stripeClient } = await import("@/lib/billing/stripe");
  const stripeSub = await stripeClient.subscriptions.retrieve(subscriptionId);
  const priceId = stripeSub.items.data[0]?.price?.id;
  const plan = priceId ? getPlanByPriceId(priceId) : getPlan("free");

  await resetCycleUsage(
    user.id,
    new Date(stripeSub.current_period_start * 1000),
    new Date(stripeSub.current_period_end * 1000),
    plan?.id || "free",
    plan?.tourLimit || 1,
  );

  return `Invoice paid for user ${user.id}, cycle reset (plan=${plan?.id || "free"})`;
}

async function handleInvoicePaymentFailed(event: Stripe.Event): Promise<string> {
  const invoice = event.data.object as Stripe.Invoice;
  const customerId =
    typeof invoice.customer === "string"
      ? invoice.customer
      : invoice.customer?.id;

  if (!customerId) {
    return "Skipped: no customer on invoice";
  }

  const user = await prisma.user.findFirst({
    where: { stripeCustomerId: customerId },
    select: { id: true },
  });

  if (!user) {
    return `Skipped: no user found for customer ${customerId}`;
  }

  // Mark subscription as past_due
  const result = await prisma.subscription.updateMany({
    where: { userId: user.id, status: "active" },
    data: { status: "past_due" },
  });

  return `Payment failed for user ${user.id}, ${result.count} subscription(s) marked past_due`;
}

// =============================================================================
// HELPERS
// =============================================================================

async function syncPaymentMethod(
  userId: string,
  paymentMethodId: string,
): Promise<void> {
  try {
    const { stripe: stripeClient } = await import("@/lib/billing/stripe");
    const pm = await stripeClient.paymentMethods.retrieve(paymentMethodId);

    await prisma.userPaymentMethod.upsert({
      where: { stripePaymentMethodId: paymentMethodId },
      create: {
        userId,
        stripePaymentMethodId: paymentMethodId,
        type: pm.type,
        cardBrand: pm.card?.brand,
        cardLast4: pm.card?.last4,
        cardExpMonth: pm.card?.exp_month,
        cardExpYear: pm.card?.exp_year,
        isDefault: true,
      },
      update: {
        cardBrand: pm.card?.brand,
        cardLast4: pm.card?.last4,
        cardExpMonth: pm.card?.exp_month,
        cardExpYear: pm.card?.exp_year,
      },
    });
  } catch (err) {
    console.warn("[Stripe Webhook] Failed to sync payment method:", err);
    // Non-critical — don't throw
  }
}
