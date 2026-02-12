/**
 * =============================================================================
 * WEBHOOK PROCESSOR — Resilient Stripe event processing with ledger
 * =============================================================================
 *
 * Wraps the existing event handlers with:
 *
 *   1. **Idempotency** — Skip events already processed (via ledger)
 *   2. **Audit trail** — Record every event, its status, and processing time
 *   3. **Error propagation** — Return non-2xx on failure so Stripe retries
 *   4. **Dead-letter queue** — After MAX_ATTEMPTS failures, park the event
 *   5. **Replay** — Re-process events from the ledger or DLQ
 *
 * HTTP semantics (returned to Stripe):
 *   200 — Event processed successfully (or already completed / intentionally skipped)
 *   500 — Processing failed; Stripe should retry
 *   400 — Invalid signature / malformed request (Stripe won't retry)
 *
 * =============================================================================
 */

import type Stripe from "stripe";
import {
  getLedgerStore,
  deriveIdempotencyKey,
  MAX_ATTEMPTS,
} from "./webhook-ledger";
import type { LedgerEntry, EventStatus } from "./webhook-ledger";

// =============================================================================
// TYPES
// =============================================================================

export interface ProcessingResult {
  /** HTTP status to return to Stripe */
  httpStatus: number;
  /** Response body */
  body: Record<string, unknown>;
  /** Whether the event was actually processed (vs skipped) */
  processed: boolean;
  /** Whether the event was moved to DLQ */
  deadLettered: boolean;
}

/**
 * Handler function type for a specific Stripe event.
 * Must throw on failure (to trigger retry / DLQ).
 * Returns a string summary on success.
 */
export type EventHandler = (
  event: Stripe.Event,
) => Promise<string>;

/** Registry of event type → handler */
export type HandlerRegistry = Map<string, EventHandler>;

// =============================================================================
// PROCESS WEBHOOK EVENT
// =============================================================================

/**
 * Process a single Stripe webhook event with full resilience.
 *
 * Flow:
 *   1. Record in ledger (idempotency check)
 *   2. If already completed → return 200 (skip)
 *   3. If in DLQ → return 200 (skip, needs manual replay)
 *   4. Mark as processing
 *   5. Look up handler
 *   6. Execute handler
 *   7. On success → mark completed, return 200
 *   8. On failure:
 *      a. If attempts < MAX_ATTEMPTS → mark failed, return 500 (Stripe retries)
 *      b. If attempts >= MAX_ATTEMPTS → move to DLQ, return 200 (stop retries)
 */
export async function processWebhookEvent(
  event: Stripe.Event,
  handlers: HandlerRegistry,
): Promise<ProcessingResult> {
  const store = getLedgerStore();
  const now = new Date().toISOString();

  // 1. Record in ledger
  const entry: LedgerEntry = {
    eventId: event.id,
    eventType: event.type,
    status: "received",
    attempts: 0,
    stripeCreatedAt: new Date(event.created * 1000).toISOString(),
    receivedAt: now,
    rawPayload: JSON.stringify(event),
    idempotencyKey: deriveIdempotencyKey(event.id),
  };

  const { isNew, existing } = await store.record(entry);

  // 2. Idempotency: already completed
  if (!isNew && existing?.status === "completed") {
    console.log(
      `[Stripe Webhook] Skipping ${event.type} (${event.id}) — already completed`,
    );
    return {
      httpStatus: 200,
      body: { received: true, skipped: true, reason: "already_processed" },
      processed: false,
      deadLettered: false,
    };
  }

  // 3. Already in DLQ — don't process, but accept (200) to stop Stripe retries
  if (!isNew && existing?.status === "dead_letter") {
    console.log(
      `[Stripe Webhook] Skipping ${event.type} (${event.id}) — in dead-letter queue`,
    );
    return {
      httpStatus: 200,
      body: { received: true, skipped: true, reason: "dead_lettered" },
      processed: false,
      deadLettered: true,
    };
  }

  // Get current attempt count
  const currentAttempts = existing?.attempts ?? 0;

  // 4. Mark as processing
  await store.update(event.id, {
    status: "processing" as EventStatus,
    processingAt: now,
    attempts: currentAttempts + 1,
  });

  // 5. Look up handler
  const handler = handlers.get(event.type);
  if (!handler) {
    // No handler for this event type — accept but mark as completed
    await store.update(event.id, {
      status: "completed" as EventStatus,
      completedAt: now,
      result: `No handler registered for ${event.type}`,
    });

    console.log(
      `[Stripe Webhook] No handler for ${event.type} — acknowledged`,
    );
    return {
      httpStatus: 200,
      body: { received: true, unhandled: true, type: event.type },
      processed: false,
      deadLettered: false,
    };
  }

  // 6. Execute handler
  try {
    const result = await handler(event);

    // 7. Success
    await store.update(event.id, {
      status: "completed" as EventStatus,
      completedAt: new Date().toISOString(),
      result,
    });

    console.log(
      `[Stripe Webhook] ✓ ${event.type} (${event.id}) processed: ${result}`,
    );
    return {
      httpStatus: 200,
      body: { received: true, processed: true, result },
      processed: true,
      deadLettered: false,
    };
  } catch (error) {
    const errorMessage =
      error instanceof Error ? error.message : String(error);
    const newAttempts = currentAttempts + 1;

    console.error(
      `[Stripe Webhook] ✗ ${event.type} (${event.id}) attempt ${newAttempts}/${MAX_ATTEMPTS}: ${errorMessage}`,
    );

    // 8a. Under max attempts — fail and let Stripe retry
    if (newAttempts < MAX_ATTEMPTS) {
      await store.update(event.id, {
        status: "failed" as EventStatus,
        attempts: newAttempts,
        lastError: errorMessage,
      });

      return {
        httpStatus: 500,
        body: {
          error: "Processing failed",
          type: event.type,
          attempt: newAttempts,
          maxAttempts: MAX_ATTEMPTS,
          willRetry: true,
        },
        processed: false,
        deadLettered: false,
      };
    }

    // 8b. Max attempts reached — move to DLQ, return 200 to stop retries
    await store.update(event.id, {
      attempts: newAttempts,
      lastError: errorMessage,
    });
    await store.moveToDLQ(event.id);

    console.error(
      `[Stripe Webhook] ☠ ${event.type} (${event.id}) moved to DLQ after ${newAttempts} attempts`,
    );

    return {
      httpStatus: 200,
      body: {
        received: true,
        deadLettered: true,
        error: errorMessage,
        attempts: newAttempts,
      },
      processed: false,
      deadLettered: true,
    };
  }
}

// =============================================================================
// REPLAY
// =============================================================================

/**
 * Replay a specific event from the ledger.
 *
 * Re-parses the stored raw payload and processes it again.
 * Resets the attempt counter so it can be retried fresh.
 */
export async function replayEvent(
  eventId: string,
  handlers: HandlerRegistry,
): Promise<ProcessingResult> {
  const store = getLedgerStore();
  const entry = await store.get(eventId);

  if (!entry) {
    return {
      httpStatus: 404,
      body: { error: "Event not found in ledger" },
      processed: false,
      deadLettered: false,
    };
  }

  // Re-parse stored event
  let event: Stripe.Event;
  try {
    event = JSON.parse(entry.rawPayload) as Stripe.Event;
  } catch {
    return {
      httpStatus: 400,
      body: { error: "Corrupted event payload in ledger" },
      processed: false,
      deadLettered: false,
    };
  }

  // Reset state for replay
  await store.update(eventId, {
    status: "received" as EventStatus,
    attempts: 0,
    lastError: undefined,
    completedAt: undefined,
    processingAt: undefined,
  });

  // If it was in DLQ, remove it
  if (entry.status === "dead_letter") {
    await store.removeDLQEntry(eventId);
    // Re-record since removeDLQEntry marks as completed
    await store.update(eventId, {
      status: "received" as EventStatus,
      attempts: 0,
    });
  }

  return processWebhookEvent(event, handlers);
}

/**
 * Replay all events in the dead-letter queue.
 * Returns results for each event.
 */
export async function drainDLQ(
  handlers: HandlerRegistry,
): Promise<Array<{ eventId: string; result: ProcessingResult }>> {
  const store = getLedgerStore();
  const dlqEntries = await store.getDLQ();
  const results: Array<{ eventId: string; result: ProcessingResult }> = [];

  for (const entry of dlqEntries) {
    const result = await replayEvent(entry.eventId, handlers);
    results.push({ eventId: entry.eventId, result });
  }

  return results;
}
