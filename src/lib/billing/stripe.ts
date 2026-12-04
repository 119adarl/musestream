/**
 * =============================================================================
 * STRIPE CLIENT — Server-side Stripe SDK initialization
 * =============================================================================
 *
 * PCI DSS Level 1 compliance:
 *   - Card data NEVER touches our servers
 *   - All payment form interactions use Stripe.js / Stripe Elements
 *   - We only store Stripe customer/subscription/payment method IDs
 *   - Webhook signatures are verified with STRIPE_WEBHOOK_SECRET
 *
 * Environment variables:
 *   STRIPE_SECRET_KEY       — Stripe secret key (sk_xxx)
 *   STRIPE_WEBHOOK_SECRET   — Webhook endpoint signing secret (whsec_xxx)
 *   NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY — Client-side publishable key (pk_xxx)
 */

import Stripe from "stripe";
import { env } from "@/lib/env";

// =============================================================================
// SINGLETON CLIENT
// =============================================================================

const globalForStripe = globalThis as unknown as { stripe: Stripe | undefined };

function createStripeClient(): Stripe {
  const secretKey = env.STRIPE_SECRET_KEY;
  if (!secretKey) {
    throw new Error(
      "STRIPE_SECRET_KEY is not set. Add it to your .env file."
    );
  }

  return new Stripe(secretKey, {
    apiVersion: "2025-02-24.acacia",
    typescript: true,
    appInfo: {
      name: "MuseStream",
      version: "0.1.0",
      url: "https://musestream.app",
    },
  });
}

function getStripeClient(): Stripe {
  globalForStripe.stripe ??= createStripeClient();
  return globalForStripe.stripe;
}

/**
 * The Stripe client, created on first use rather than at import time.
 *
 * STRIPE_SECRET_KEY is optional (billing is an opt-in feature), so importing
 * this module must not throw when it is unset — otherwise `next build` fails
 * while collecting page data for any route that imports billing code. The
 * "STRIPE_SECRET_KEY is not set" error is still raised, on the first actual
 * Stripe call.
 */
export const stripe: Stripe = new Proxy({} as Stripe, {
  get(_target, prop) {
    const client = getStripeClient();
    const value: unknown = Reflect.get(client, prop, client);
    return typeof value === "function" ? value.bind(client) : value;
  },
});

// =============================================================================
// CUSTOMER MANAGEMENT
// =============================================================================

/**
 * Get or create a Stripe customer for a user.
 * Stores the Stripe customer ID on the User record.
 */
export async function getOrCreateStripeCustomer(
  userId: string,
  email: string,
  name?: string | null
): Promise<string> {
  const { prisma } = await import("../db");

  // Check if user already has a Stripe customer ID
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { stripeCustomerId: true },
  });

  if (user?.stripeCustomerId) {
    return user.stripeCustomerId;
  }

  // Create new Stripe customer
  const customer = await stripe.customers.create({
    email,
    name: name || undefined,
    metadata: {
      userId,
      platform: "musestream",
    },
  });

  // Store on user record
  await prisma.user.update({
    where: { id: userId },
    data: { stripeCustomerId: customer.id },
  });

  return customer.id;
}

/**
 * Verify a Stripe webhook signature.
 * Returns the parsed event or throws on invalid signature.
 */
export function verifyWebhookSignature(
  payload: string | Buffer,
  signature: string
): Stripe.Event {
  const webhookSecret = env.STRIPE_WEBHOOK_SECRET;
  if (!webhookSecret) {
    throw new Error("STRIPE_WEBHOOK_SECRET is not set");
  }

  return stripe.webhooks.constructEvent(payload, signature, webhookSecret);
}
