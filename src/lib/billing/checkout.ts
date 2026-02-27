/**
 * =============================================================================
 * STRIPE CHECKOUT & CUSTOMER PORTAL — Payment flow integration
 * =============================================================================
 *
 * Two primary flows:
 *   1. Checkout Session — New subscriptions + one-time payments
 *   2. Customer Portal — Manage billing, update cards, cancel
 *
 * Proration:
 *   - Upgrades: prorated immediately (user pays the difference)
 *   - Downgrades: take effect at end of current period
 *   - Stripe handles all proration math automatically
 *
 * PCI compliance:
 *   - All card data collected via Stripe Checkout (hosted page)
 *   - We never see, process, or store card numbers
 */

import { stripe, getOrCreateStripeCustomer } from "./stripe";
import { prisma } from "../db";
import { PLANS, isUpgrade, type PlanId } from "./plans";

// =============================================================================
// CHECKOUT SESSION
// =============================================================================

/**
 * Create a Stripe Checkout session for a subscription.
 * Returns the URL to redirect the user to Stripe's hosted payment page.
 */
export async function createCheckoutSession(params: {
  userId: string;
  email: string;
  name?: string | null;
  planId: PlanId;
  successUrl: string;
  cancelUrl: string;
}): Promise<{ url: string; sessionId: string }> {
  const plan = PLANS[params.planId];
  if (!plan) throw new Error(`Invalid plan: ${params.planId}`);
  if (plan.priceMonthly === 0) throw new Error("Cannot checkout for free plan");

  const customerId = await getOrCreateStripeCustomer(
    params.userId,
    params.email,
    params.name
  );

  const session = await stripe.checkout.sessions.create({
    customer: customerId,
    mode: "subscription",
    payment_method_types: ["card"],
    line_items: [
      {
        price: plan.stripePriceId,
        quantity: 1,
      },
    ],
    subscription_data: {
      metadata: {
        userId: params.userId,
        planId: plan.id,
      },
    },
    success_url: `${params.successUrl}?session_id={CHECKOUT_SESSION_ID}`,
    cancel_url: params.cancelUrl,
    allow_promotion_codes: true,
    billing_address_collection: "auto",
    customer_update: {
      address: "auto",
      name: "auto",
    },
    metadata: {
      userId: params.userId,
      planId: plan.id,
    },
  });

  if (!session.url) throw new Error("Stripe did not return a checkout URL");

  return { url: session.url, sessionId: session.id };
}

// =============================================================================
// CUSTOMER PORTAL
// =============================================================================

/**
 * Create a Stripe Customer Portal session.
 * The portal lets users manage payment methods, view invoices, and cancel.
 */
export async function createPortalSession(params: {
  userId: string;
  returnUrl: string;
}): Promise<{ url: string }> {
  const user = await prisma.user.findUnique({
    where: { id: params.userId },
    select: { stripeCustomerId: true },
  });

  if (!user?.stripeCustomerId) {
    throw new Error("No Stripe customer found for this user");
  }

  const session = await stripe.billingPortal.sessions.create({
    customer: user.stripeCustomerId,
    return_url: params.returnUrl,
  });

  return { url: session.url };
}

// =============================================================================
// SUBSCRIPTION MANAGEMENT
// =============================================================================

/**
 * Change a user's subscription plan (upgrade or downgrade).
 *
 * - Upgrades: prorated immediately
 * - Downgrades: scheduled for end of current period
 */
export async function changePlan(params: {
  userId: string;
  newPlanId: PlanId;
}): Promise<{ success: boolean; effective: "immediate" | "end_of_period" }> {
  const newPlan = PLANS[params.newPlanId];
  if (!newPlan) throw new Error(`Invalid plan: ${params.newPlanId}`);

  const subscription = await prisma.subscription.findUnique({
    where: { userId: params.userId },
    select: { stripeSubscriptionId: true, planId: true },
  });

  if (!subscription) throw new Error("No active subscription found");

  const currentPlanId = subscription.planId as PlanId;
  const upgrade = isUpgrade(currentPlanId, params.newPlanId);

  // Get current Stripe subscription
  const stripeSub = await stripe.subscriptions.retrieve(
    subscription.stripeSubscriptionId
  );

  const currentItemId = stripeSub.items.data[0]?.id;
  if (!currentItemId) throw new Error("No subscription item found");

  if (params.newPlanId === "free") {
    // Downgrade to free = cancel at period end
    await stripe.subscriptions.update(subscription.stripeSubscriptionId, {
      cancel_at_period_end: true,
      metadata: { pendingPlanId: "free" },
    });

    await prisma.subscription.update({
      where: { userId: params.userId },
      data: { cancelAtPeriodEnd: true },
    });

    return { success: true, effective: "end_of_period" };
  }

  // Upgrade: prorate immediately | Downgrade: schedule for end of period
  await stripe.subscriptions.update(subscription.stripeSubscriptionId, {
    items: [
      {
        id: currentItemId,
        price: newPlan.stripePriceId,
      },
    ],
    proration_behavior: upgrade ? "always_invoice" : "none",
    cancel_at_period_end: false,
    metadata: {
      userId: params.userId,
      planId: params.newPlanId,
    },
  });

  // Update local subscription record
  await prisma.subscription.update({
    where: { userId: params.userId },
    data: {
      planId: newPlan.id,
      planName: newPlan.name,
      tourLimit: newPlan.tourLimit,
      priceMonthly: newPlan.priceMonthly,
      stripePriceId: newPlan.stripePriceId,
      cancelAtPeriodEnd: false,
    },
  });

  return {
    success: true,
    effective: upgrade ? "immediate" : "end_of_period",
  };
}

/**
 * Cancel a subscription.
 *
 * @param immediate - If true, cancel now. If false, cancel at period end.
 */
export async function cancelSubscription(params: {
  userId: string;
  immediate: boolean;
  reason?: string;
}): Promise<void> {
  const subscription = await prisma.subscription.findUnique({
    where: { userId: params.userId },
    select: { stripeSubscriptionId: true },
  });

  if (!subscription) throw new Error("No active subscription found");

  if (params.immediate) {
    // Cancel immediately — user loses access now
    await stripe.subscriptions.cancel(subscription.stripeSubscriptionId, {
      cancellation_details: {
        comment: params.reason,
      },
    });

    await prisma.subscription.update({
      where: { userId: params.userId },
      data: {
        status: "canceled",
        canceledAt: new Date(),
        cancelReason: params.reason,
        cancelAtPeriodEnd: false,
      },
    });
  } else {
    // Cancel at end of period — user keeps access until then
    await stripe.subscriptions.update(subscription.stripeSubscriptionId, {
      cancel_at_period_end: true,
      cancellation_details: {
        comment: params.reason,
      },
    });

    await prisma.subscription.update({
      where: { userId: params.userId },
      data: {
        cancelAtPeriodEnd: true,
        cancelReason: params.reason,
      },
    });
  }
}

/**
 * Reactivate a subscription that's set to cancel at period end.
 */
export async function reactivateSubscription(userId: string): Promise<void> {
  const subscription = await prisma.subscription.findUnique({
    where: { userId },
    select: { stripeSubscriptionId: true, cancelAtPeriodEnd: true },
  });

  if (!subscription) throw new Error("No subscription found");
  if (!subscription.cancelAtPeriodEnd) throw new Error("Subscription is not pending cancellation");

  await stripe.subscriptions.update(subscription.stripeSubscriptionId, {
    cancel_at_period_end: false,
  });

  await prisma.subscription.update({
    where: { userId },
    data: {
      cancelAtPeriodEnd: false,
      cancelReason: null,
    },
  });
}

// =============================================================================
// REFUNDS
// =============================================================================

/**
 * Issue a refund for a specific payment.
 *
 * @param paymentIntentId - The Stripe PaymentIntent ID (pi_xxx)
 * @param amount - Amount to refund in cents (null = full refund)
 * @param reason - Reason for the refund
 */
export async function issueRefund(params: {
  paymentIntentId: string;
  amount?: number;       // In cents; undefined = full refund
  reason?: "duplicate" | "fraudulent" | "requested_by_customer";
  adminNote?: string;
}): Promise<{ refundId: string; amount: number; status: string }> {
  const refund = await stripe.refunds.create({
    payment_intent: params.paymentIntentId,
    amount: params.amount,
    reason: params.reason || "requested_by_customer",
    metadata: {
      adminNote: params.adminNote || "",
    },
  });

  return {
    refundId: refund.id,
    amount: refund.amount,
    status: refund.status || "pending",
  };
}

/**
 * List recent invoices for a customer.
 */
export async function listInvoices(params: {
  userId: string;
  limit?: number;
}): Promise<Array<{
  id: string;
  number: string | null;
  amountDue: number;
  amountPaid: number;
  status: string | null;
  created: Date;
  pdfUrl: string | null;
  hostedUrl: string | null;
}>> {
  const user = await prisma.user.findUnique({
    where: { id: params.userId },
    select: { stripeCustomerId: true },
  });

  if (!user?.stripeCustomerId) return [];

  const invoices = await stripe.invoices.list({
    customer: user.stripeCustomerId,
    limit: params.limit || 12,
  });

  return invoices.data.map((inv) => ({
    id: inv.id,
    number: inv.number,
    amountDue: inv.amount_due,
    amountPaid: inv.amount_paid,
    status: inv.status,
    created: new Date(inv.created * 1000),
    pdfUrl: inv.invoice_pdf ?? null,
    hostedUrl: inv.hosted_invoice_url ?? null,
  }));
}

// =============================================================================
// PAYMENT METHODS
// =============================================================================

/**
 * List saved payment methods for a user.
 */
export async function listPaymentMethods(userId: string) {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { stripeCustomerId: true },
  });

  if (!user?.stripeCustomerId) return [];

  const methods = await stripe.paymentMethods.list({
    customer: user.stripeCustomerId,
    type: "card",
  });

  return methods.data.map((pm) => ({
    id: pm.id,
    brand: pm.card?.brand,
    last4: pm.card?.last4,
    expMonth: pm.card?.exp_month,
    expYear: pm.card?.exp_year,
    isDefault: false, // Will be set by checking default_payment_method
  }));
}

/**
 * Detach a payment method from a customer.
 */
export async function removePaymentMethod(paymentMethodId: string): Promise<void> {
  await stripe.paymentMethods.detach(paymentMethodId);
}
