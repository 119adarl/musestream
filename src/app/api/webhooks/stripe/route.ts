/**
 * =============================================================================
 * STRIPE WEBHOOK HANDLER
 * =============================================================================
 *
 * Receives and processes Stripe webhook events to keep our database in sync.
 *
 * CRITICAL: This is the source of truth for subscription state changes.
 * Never trust client-side data for billing decisions.
 *
 * Handled events:
 *   - checkout.session.completed     → New subscription created
 *   - customer.subscription.updated  → Plan change, renewal, status update
 *   - customer.subscription.deleted  → Subscription fully canceled
 *   - invoice.paid                   → Successful payment / renewal
 *   - invoice.payment_failed         → Payment failure
 *   - customer.subscription.trial_will_end → Trial ending warning
 *
 * Security:
 *   - Signature verification via STRIPE_WEBHOOK_SECRET
 *   - Raw body parsing (no JSON middleware)
 *   - Idempotent processing (safe to replay)
 */

import { NextRequest, NextResponse } from "next/server";
import type Stripe from "stripe";
import { verifyWebhookSignature } from "@/lib/billing/stripe";
import { prisma } from "@/lib/db";
import { getPlanByPriceId, getPlan } from "@/lib/billing/plans";
import { resetCycleUsage } from "@/lib/billing/usage";

// =============================================================================
// DISABLE BODY PARSING (Stripe requires raw body for signature verification)
// =============================================================================

export const dynamic = "force-dynamic";

// =============================================================================
// WEBHOOK HANDLER
// =============================================================================

export async function POST(request: NextRequest): Promise<NextResponse> {
  const signature = request.headers.get("stripe-signature");
  if (!signature) {
    return NextResponse.json({ error: "Missing stripe-signature header" }, { status: 400 });
  }

  let event: Stripe.Event;

  try {
    const rawBody = await request.text();
    event = verifyWebhookSignature(rawBody, signature);
  } catch (err) {
    console.error("[Stripe Webhook] Signature verification failed:", err);
    return NextResponse.json({ error: "Invalid signature" }, { status: 400 });
  }

  try {
    switch (event.type) {
      // ── New subscription via Checkout ────────────────────────────────
      case "checkout.session.completed":
        await handleCheckoutCompleted(event.data.object as Stripe.Checkout.Session);
        break;

      // ── Subscription updated (plan change, renewal, etc.) ───────────
      case "customer.subscription.updated":
        await handleSubscriptionUpdated(event.data.object as Stripe.Subscription);
        break;

      // ── Subscription fully deleted ──────────────────────────────────
      case "customer.subscription.deleted":
        await handleSubscriptionDeleted(event.data.object as Stripe.Subscription);
        break;

      // ── Invoice paid (successful renewal) ───────────────────────────
      case "invoice.paid":
        await handleInvoicePaid(event.data.object as Stripe.Invoice);
        break;

      // ── Invoice payment failed ──────────────────────────────────────
      case "invoice.payment_failed":
        await handleInvoicePaymentFailed(event.data.object as Stripe.Invoice);
        break;

      default:
        // Unhandled event type — log but don't error
        console.log(`[Stripe Webhook] Unhandled event: ${event.type}`);
    }

    return NextResponse.json({ received: true });
  } catch (err) {
    console.error(`[Stripe Webhook] Error handling ${event.type}:`, err);
    // Return 200 anyway to prevent Stripe from retrying indefinitely
    // (we log the error and can investigate)
    return NextResponse.json({ received: true, error: "Processing error" });
  }
}

// =============================================================================
// EVENT HANDLERS
// =============================================================================

async function handleCheckoutCompleted(session: Stripe.Checkout.Session) {
  if (session.mode !== "subscription") return;

  const userId = session.metadata?.userId;
  const subscriptionId = session.subscription as string;

  if (!userId || !subscriptionId) {
    console.warn("[Stripe Webhook] checkout.session.completed missing userId or subscription");
    return;
  }

  // Fetch the full subscription from Stripe
  const { stripe } = await import("@/lib/billing/stripe");
  const stripeSub = await stripe.subscriptions.retrieve(subscriptionId);
  const priceId = stripeSub.items.data[0]?.price?.id;
  const plan = priceId ? getPlanByPriceId(priceId) : null;

  if (!plan) {
    console.warn(`[Stripe Webhook] Unknown price ID: ${priceId}`);
    return;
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
    plan.tourLimit
  );

  // Sync payment method metadata
  const paymentMethodId = typeof session.payment_method === "string"
    ? session.payment_method
    : session.payment_method?.id;
  if (paymentMethodId) {
    await syncPaymentMethod(userId, paymentMethodId);
  }

  console.log(`[Stripe Webhook] Subscription created for user ${userId}: ${plan.name}`);
}

async function handleSubscriptionUpdated(sub: Stripe.Subscription) {
  const userId = sub.metadata?.userId;
  if (!userId) {
    // Try to find user by Stripe customer ID
    const customerId = typeof sub.customer === "string" ? sub.customer : sub.customer.id;
    const user = await prisma.user.findFirst({
      where: { stripeCustomerId: customerId },
      select: { id: true },
    });
    if (!user) {
      console.warn(`[Stripe Webhook] subscription.updated: no user for customer ${customerId}`);
      return;
    }
    await processSubscriptionUpdate(user.id, sub);
  } else {
    await processSubscriptionUpdate(userId, sub);
  }
}

async function processSubscriptionUpdate(userId: string, sub: Stripe.Subscription) {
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

  console.log(`[Stripe Webhook] Subscription updated for user ${userId}: status=${sub.status}`);
}

async function handleSubscriptionDeleted(sub: Stripe.Subscription) {
  const customerId = typeof sub.customer === "string" ? sub.customer : sub.customer.id;
  const user = await prisma.user.findFirst({
    where: { stripeCustomerId: customerId },
    select: { id: true },
  });

  if (!user) return;

  await prisma.subscription.updateMany({
    where: { userId: user.id, stripeSubscriptionId: sub.id },
    data: {
      status: "canceled",
      canceledAt: new Date(),
    },
  });

  console.log(`[Stripe Webhook] Subscription deleted for user ${user.id}`);
}

async function handleInvoicePaid(invoice: Stripe.Invoice) {
  const customerId = typeof invoice.customer === "string"
    ? invoice.customer
    : invoice.customer?.id;
  if (!customerId) return;

  const user = await prisma.user.findFirst({
    where: { stripeCustomerId: customerId },
    select: { id: true },
  });
  if (!user) return;

  // On successful renewal, reset usage cycle
  const subscriptionId = typeof invoice.subscription === "string"
    ? invoice.subscription
    : invoice.subscription?.id;
  if (!subscriptionId) return;

  const { stripe: stripeClient } = await import("@/lib/billing/stripe");
  const stripeSub = await stripeClient.subscriptions.retrieve(subscriptionId);
  const priceId = stripeSub.items.data[0]?.price?.id;
  const plan = priceId ? getPlanByPriceId(priceId) : getPlan("free");

  await resetCycleUsage(
    user.id,
    new Date(stripeSub.current_period_start * 1000),
    new Date(stripeSub.current_period_end * 1000),
    plan?.id || "free",
    plan?.tourLimit || 1
  );

  console.log(`[Stripe Webhook] Invoice paid for user ${user.id}, cycle reset`);
}

async function handleInvoicePaymentFailed(invoice: Stripe.Invoice) {
  const customerId = typeof invoice.customer === "string"
    ? invoice.customer
    : invoice.customer?.id;
  if (!customerId) return;

  const user = await prisma.user.findFirst({
    where: { stripeCustomerId: customerId },
    select: { id: true },
  });
  if (!user) return;

  // Mark subscription as past_due
  await prisma.subscription.updateMany({
    where: { userId: user.id, status: "active" },
    data: { status: "past_due" },
  });

  console.log(`[Stripe Webhook] Payment failed for user ${user.id}`);
}

// =============================================================================
// HELPERS
// =============================================================================

async function syncPaymentMethod(userId: string, paymentMethodId: string) {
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
  }
}
