/**
 * =============================================================================
 * STRIPE WEBHOOK HANDLER — Resilient event processing
 * =============================================================================
 *
 * Receives Stripe webhook events with full production resilience:
 *
 *   1. Signature verification (STRIPE_WEBHOOK_SECRET)
 *   2. Event ledger recording (audit trail for every event)
 *   3. Idempotency guard (skip already-processed events)
 *   4. Handler execution with error propagation
 *   5. Dead-letter queue for permanently failing events
 *
 * HTTP response semantics:
 *   200 — Processed successfully, already processed, DLQ'd, or unhandled type
 *   400 — Missing/invalid signature (Stripe won't retry)
 *   500 — Processing failed, Stripe should retry
 *
 * CRITICAL: On processing failure, we return 500 (not 200).
 * This ensures Stripe retries the event. The old handler returned 200 on
 * error, which meant failed events were silently lost.
 *
 * After MAX_ATTEMPTS (3) failures for the same event, the processor moves
 * it to the dead-letter queue and returns 200 to stop Stripe retries.
 * Admin can replay DLQ events via /api/admin/billing-webhooks.
 *
 * Handled events:
 *   - checkout.session.completed     → New subscription created
 *   - customer.subscription.updated  → Plan change, renewal, status update
 *   - customer.subscription.deleted  → Subscription fully canceled
 *   - invoice.paid                   → Successful payment / renewal
 *   - invoice.payment_failed         → Payment failure
 */

import { NextRequest, NextResponse } from "next/server";
import type Stripe from "stripe";
import { verifyWebhookSignature } from "@/lib/billing/stripe";
import { processWebhookEvent } from "@/lib/billing/webhook-processor";
import { getEventHandlers } from "./handlers";

// =============================================================================
// DISABLE BODY PARSING (Stripe requires raw body for signature verification)
// =============================================================================

export const dynamic = "force-dynamic";

// =============================================================================
// HANDLER REGISTRY (cached at module level)
// =============================================================================

let _handlers: ReturnType<typeof getEventHandlers> | null = null;

function handlers() {
  if (!_handlers) _handlers = getEventHandlers();
  return _handlers;
}

// =============================================================================
// WEBHOOK HANDLER
// =============================================================================

export async function POST(request: NextRequest): Promise<NextResponse> {
  // 1. Verify signature
  const signature = request.headers.get("stripe-signature");
  if (!signature) {
    return NextResponse.json(
      { error: "Missing stripe-signature header" },
      { status: 400 },
    );
  }

  let event: Stripe.Event;

  try {
    const rawBody = await request.text();
    event = verifyWebhookSignature(rawBody, signature);
  } catch (err) {
    console.error("[Stripe Webhook] Signature verification failed:", err);
    return NextResponse.json(
      { error: "Invalid signature" },
      { status: 400 },
    );
  }

  // 2. Process through the resilient processor
  //    This handles: ledger recording, idempotency, handler dispatch,
  //    error propagation, retry counting, and DLQ
  const result = await processWebhookEvent(event, handlers());

  // 3. Return appropriate HTTP status
  return NextResponse.json(result.body, { status: result.httpStatus });
}
