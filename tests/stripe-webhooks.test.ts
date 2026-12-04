/**
 * =============================================================================
 * STRIPE WEBHOOK RESILIENCE — Comprehensive regression test suite
 * =============================================================================
 *
 * Tests:
 *   1. Webhook ledger (record, get, update, stats)
 *   2. Idempotency (duplicate events are skipped)
 *   3. Error propagation (return 500 on handler failure)
 *   4. Dead-letter queue (DLQ after MAX_ATTEMPTS)
 *   5. Replay (individual event + drain DLQ)
 *   6. Handler registry structure
 *   7. Drift detector types and structure
 *   8. Route integration (static analysis)
 *   9. Admin endpoint structure
 *
 * Run: npx vitest run tests/stripe-webhooks.test.ts
 * =============================================================================
 */

import { readFileSync } from "fs";
import { join } from "path";
import { describe, it, expect } from "vitest";

describe("Stripe Webhooks", () => {
  it("passes all assertions", async () => {

// =============================================================================
// MINI TEST FRAMEWORK
// =============================================================================

let passed = 0;
let failed = 0;
let totalAssertions = 0;

function assert(condition: boolean, message: string): void {
  totalAssertions++;
  if (condition) {
    passed++;
  } else {
    failed++;
    console.error(`  ❌ ${message}`);
  }
}

function section(name: string): void {
  const pad = Math.max(0, 60 - name.length);
  console.log(`\n${"─".repeat(4)} ${name} ${"─".repeat(pad)}`);
}

// =============================================================================
// FAKE STRIPE EVENT BUILDER
// =============================================================================

function fakeStripeEvent(
  overrides: Partial<{
    id: string;
    type: string;
    created: number;
    data: Record<string, unknown>;
  }> = {},
): Record<string, unknown> {
  return {
    id: overrides.id ?? `evt_test_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    type: overrides.type ?? "checkout.session.completed",
    created: overrides.created ?? Math.floor(Date.now() / 1000),
    object: "event",
    api_version: "2025-01-27.acacia",
    data: {
      object: overrides.data ?? { id: "cs_test_123", mode: "subscription" },
    },
    livemode: false,
    pending_webhooks: 1,
    request: { id: "req_test", idempotency_key: null },
  };
}

// =============================================================================
// MAIN
// =============================================================================

  console.log("╔══════════════════════════════════════════════════════════╗");
  console.log("║     STRIPE WEBHOOK RESILIENCE — Regression Tests       ║");
  console.log("╚══════════════════════════════════════════════════════════╝");

  // =========================================================================
  // 1. WEBHOOK LEDGER
  // =========================================================================

  section("Ledger — record and retrieve events");
  {
    const {
      getLedgerStore,
      resetLedgerStore,
      deriveIdempotencyKey,
    } = await import("../src/lib/billing/webhook-ledger");

    resetLedgerStore();
    const store = getLedgerStore();

    const entry = {
      eventId: "evt_test_001",
      eventType: "checkout.session.completed",
      status: "received" as const,
      attempts: 0,
      stripeCreatedAt: new Date().toISOString(),
      receivedAt: new Date().toISOString(),
      rawPayload: '{"test":true}',
      idempotencyKey: deriveIdempotencyKey("evt_test_001"),
    };

    const { isNew } = await store.record(entry);
    assert(isNew === true, "First record is new");

    const retrieved = await store.get("evt_test_001");
    assert(retrieved !== null, "Can retrieve recorded event");
    assert(retrieved!.eventId === "evt_test_001", "Event ID matches");
    assert(retrieved!.eventType === "checkout.session.completed", "Event type matches");
    assert(retrieved!.status === "received", "Status is received");
    assert(retrieved!.attempts === 0, "Attempts is 0");

    // Duplicate
    const { isNew: isNew2, existing } = await store.record(entry);
    assert(isNew2 === false, "Duplicate record returns isNew=false");
    assert(existing?.eventId === "evt_test_001", "Returns existing entry");

    resetLedgerStore();
  }

  section("Ledger — update entry");
  {
    const { getLedgerStore, resetLedgerStore, deriveIdempotencyKey } = await import(
      "../src/lib/billing/webhook-ledger"
    );

    resetLedgerStore();
    const store = getLedgerStore();

    await store.record({
      eventId: "evt_test_002",
      eventType: "invoice.paid",
      status: "received",
      attempts: 0,
      stripeCreatedAt: new Date().toISOString(),
      receivedAt: new Date().toISOString(),
      rawPayload: "{}",
      idempotencyKey: deriveIdempotencyKey("evt_test_002"),
    });

    await store.update("evt_test_002", {
      status: "processing",
      processingAt: new Date().toISOString(),
      attempts: 1,
    });

    const updated = await store.get("evt_test_002");
    assert(updated!.status === "processing", "Status updated to processing");
    assert(updated!.attempts === 1, "Attempts updated to 1");
    assert(typeof updated!.processingAt === "string", "processingAt is set");

    resetLedgerStore();
  }

  section("Ledger — DLQ operations");
  {
    const { getLedgerStore, resetLedgerStore, deriveIdempotencyKey } = await import(
      "../src/lib/billing/webhook-ledger"
    );

    resetLedgerStore();
    const store = getLedgerStore();

    await store.record({
      eventId: "evt_dlq_001",
      eventType: "invoice.payment_failed",
      status: "failed",
      attempts: 3,
      stripeCreatedAt: new Date().toISOString(),
      receivedAt: new Date().toISOString(),
      rawPayload: '{"dlq":true}',
      idempotencyKey: deriveIdempotencyKey("evt_dlq_001"),
      lastError: "DB connection timeout",
    });

    await store.moveToDLQ("evt_dlq_001");

    const entry = await store.get("evt_dlq_001");
    assert(entry!.status === "dead_letter", "Status is dead_letter after moveToDLQ");
    assert(typeof entry!.deadLetteredAt === "string", "deadLetteredAt is set");

    const dlq = await store.getDLQ();
    assert(dlq.length === 1, `DLQ has 1 entry (got: ${dlq.length})`);
    assert(dlq[0].eventId === "evt_dlq_001", "DLQ entry matches");

    await store.removeDLQEntry("evt_dlq_001");
    const dlqAfter = await store.getDLQ();
    assert(dlqAfter.length === 0, "DLQ is empty after removeDLQEntry");

    const entryAfter = await store.get("evt_dlq_001");
    assert(entryAfter!.status === "completed", "Entry status is completed after DLQ removal");

    resetLedgerStore();
  }

  section("Ledger — recent and stats");
  {
    const { getLedgerStore, resetLedgerStore, deriveIdempotencyKey } = await import(
      "../src/lib/billing/webhook-ledger"
    );

    resetLedgerStore();
    const store = getLedgerStore();

    // Record 5 events with different statuses
    for (let i = 0; i < 5; i++) {
      await store.record({
        eventId: `evt_stat_${i}`,
        eventType: "invoice.paid",
        status: i < 3 ? "completed" : "failed",
        attempts: i < 3 ? 1 : 2,
        stripeCreatedAt: new Date().toISOString(),
        receivedAt: new Date().toISOString(),
        rawPayload: "{}",
        idempotencyKey: deriveIdempotencyKey(`evt_stat_${i}`),
        processingAt: new Date(Date.now() - 100).toISOString(),
        completedAt: i < 3 ? new Date().toISOString() : undefined,
      });
    }

    const recent = await store.getRecent(10);
    assert(recent.length === 5, `Recent has 5 entries (got: ${recent.length})`);

    const stats = await store.getStats();
    assert(stats.total === 5, `Total is 5 (got: ${stats.total})`);
    assert(stats.completed === 3, `Completed is 3 (got: ${stats.completed})`);
    assert(stats.failed === 2, `Failed is 2 (got: ${stats.failed})`);
    assert(stats.recentCount === 5, `Recent count is 5 (got: ${stats.recentCount})`);

    resetLedgerStore();
  }

  section("Ledger — getByStatus");
  {
    const { getLedgerStore, resetLedgerStore, deriveIdempotencyKey } = await import(
      "../src/lib/billing/webhook-ledger"
    );

    resetLedgerStore();
    const store = getLedgerStore();

    await store.record({
      eventId: "evt_s1",
      eventType: "checkout.session.completed",
      status: "completed",
      attempts: 1,
      stripeCreatedAt: new Date().toISOString(),
      receivedAt: new Date().toISOString(),
      rawPayload: "{}",
      idempotencyKey: deriveIdempotencyKey("evt_s1"),
    });
    await store.record({
      eventId: "evt_s2",
      eventType: "invoice.paid",
      status: "failed",
      attempts: 2,
      stripeCreatedAt: new Date().toISOString(),
      receivedAt: new Date().toISOString(),
      rawPayload: "{}",
      idempotencyKey: deriveIdempotencyKey("evt_s2"),
    });

    const completed = await store.getByStatus("completed", 10);
    assert(completed.length === 1, "1 completed event");
    assert(completed[0].eventId === "evt_s1", "Correct completed event");

    const failedEntries = await store.getByStatus("failed", 10);
    assert(failedEntries.length === 1, "1 failed event");

    resetLedgerStore();
  }

  // =========================================================================
  // 2. IDEMPOTENCY
  // =========================================================================

  section("Processor — idempotency (skip already completed)");
  {
    const { processWebhookEvent } = await import(
      "../src/lib/billing/webhook-processor"
    );
    const { getLedgerStore, resetLedgerStore, deriveIdempotencyKey } = await import(
      "../src/lib/billing/webhook-ledger"
    );

    resetLedgerStore();
    const store = getLedgerStore();

    // Pre-record as completed
    await store.record({
      eventId: "evt_idem_001",
      eventType: "invoice.paid",
      status: "completed",
      attempts: 1,
      stripeCreatedAt: new Date().toISOString(),
      receivedAt: new Date().toISOString(),
      completedAt: new Date().toISOString(),
      rawPayload: "{}",
      idempotencyKey: deriveIdempotencyKey("evt_idem_001"),
      result: "Already done",
    });

    let handlerCalled = false;
    const handlers = new Map([
      [
        "invoice.paid",
        async () => {
          handlerCalled = true;
          return "Should not execute";
        },
      ],
    ]);

    const event = fakeStripeEvent({
      id: "evt_idem_001",
      type: "invoice.paid",
    });

    const result = await processWebhookEvent(event as any, handlers);

    assert(result.httpStatus === 200, "Returns 200 for idempotent skip");
    assert(result.processed === false, "Not processed (skipped)");
    assert(handlerCalled === false, "Handler was NOT called");
    assert(
      (result.body as any).reason === "already_processed",
      "Reason is already_processed",
    );

    resetLedgerStore();
  }

  section("Processor — skip dead-lettered events");
  {
    const { processWebhookEvent } = await import(
      "../src/lib/billing/webhook-processor"
    );
    const { getLedgerStore, resetLedgerStore, deriveIdempotencyKey } = await import(
      "../src/lib/billing/webhook-ledger"
    );

    resetLedgerStore();
    const store = getLedgerStore();

    await store.record({
      eventId: "evt_dl_skip",
      eventType: "invoice.paid",
      status: "received",
      attempts: 3,
      stripeCreatedAt: new Date().toISOString(),
      receivedAt: new Date().toISOString(),
      rawPayload: "{}",
      idempotencyKey: deriveIdempotencyKey("evt_dl_skip"),
    });
    await store.moveToDLQ("evt_dl_skip");

    const handlers = new Map([
      ["invoice.paid", async () => "nope"],
    ]);

    const event = fakeStripeEvent({ id: "evt_dl_skip", type: "invoice.paid" });
    const result = await processWebhookEvent(event as any, handlers);

    assert(result.httpStatus === 200, "Returns 200 for DLQ'd event");
    assert(result.processed === false, "Not processed");
    assert(result.deadLettered === true, "Reports dead-lettered");

    resetLedgerStore();
  }

  // =========================================================================
  // 3. ERROR PROPAGATION
  // =========================================================================

  section("Processor — return 500 on handler failure (first attempt)");
  {
    const { processWebhookEvent } = await import(
      "../src/lib/billing/webhook-processor"
    );
    const { resetLedgerStore, getLedgerStore } = await import(
      "../src/lib/billing/webhook-ledger"
    );

    resetLedgerStore();

    const handlers = new Map([
      [
        "checkout.session.completed",
        async () => {
          throw new Error("Database write failed");
        },
      ],
    ]);

    const event = fakeStripeEvent({
      id: "evt_fail_001",
      type: "checkout.session.completed",
    });

    const result = await processWebhookEvent(event as any, handlers);

    assert(result.httpStatus === 500, "Returns 500 on failure");
    assert(result.processed === false, "Not processed");
    assert(result.deadLettered === false, "Not yet dead-lettered");
    assert(
      (result.body as any).willRetry === true,
      "Indicates Stripe should retry",
    );

    // Verify ledger state
    const store = getLedgerStore();
    const entry = await store.get("evt_fail_001");
    assert(entry!.status === "failed", "Ledger status is failed");
    assert(entry!.attempts === 1, "Attempts is 1");
    assert(entry!.lastError === "Database write failed", "Error message stored");

    resetLedgerStore();
  }

  // =========================================================================
  // 4. DEAD-LETTER QUEUE
  // =========================================================================

  section("Processor — move to DLQ after MAX_ATTEMPTS");
  {
    const { processWebhookEvent } = await import(
      "../src/lib/billing/webhook-processor"
    );
    const { resetLedgerStore, getLedgerStore, MAX_ATTEMPTS } = await import(
      "../src/lib/billing/webhook-ledger"
    );

    resetLedgerStore();

    let callCount = 0;
    const handlers = new Map([
      [
        "invoice.payment_failed",
        async () => {
          callCount++;
          throw new Error(`Attempt ${callCount} failed`);
        },
      ],
    ]);

    const eventId = "evt_dlq_multi";
    const event = fakeStripeEvent({
      id: eventId,
      type: "invoice.payment_failed",
    });

    // Simulate MAX_ATTEMPTS retries
    let lastResult;
    for (let i = 0; i < MAX_ATTEMPTS; i++) {
      lastResult = await processWebhookEvent(event as any, handlers);
    }

    assert(callCount === MAX_ATTEMPTS, `Handler called ${MAX_ATTEMPTS} times (got: ${callCount})`);
    assert(lastResult!.httpStatus === 200, "Returns 200 when DLQ'd (stop retries)");
    assert(lastResult!.deadLettered === true, "Reports dead-lettered");

    const store = getLedgerStore();
    const entry = await store.get(eventId);
    assert(entry!.status === "dead_letter", "Ledger status is dead_letter");
    assert(entry!.attempts === MAX_ATTEMPTS, `Attempts equals MAX_ATTEMPTS (${MAX_ATTEMPTS})`);

    const dlq = await store.getDLQ();
    assert(dlq.length === 1, "DLQ has 1 entry");
    assert(dlq[0].eventId === eventId, "DLQ entry matches");

    resetLedgerStore();
  }

  // =========================================================================
  // 5. REPLAY
  // =========================================================================

  section("Processor — replay specific event from ledger");
  {
    const { processWebhookEvent, replayEvent } = await import(
      "../src/lib/billing/webhook-processor"
    );
    const { resetLedgerStore, getLedgerStore, deriveIdempotencyKey } = await import(
      "../src/lib/billing/webhook-ledger"
    );

    resetLedgerStore();
    const store = getLedgerStore();

    // First, process and fail
    let shouldFail = true;
    const handlers = new Map([
      [
        "invoice.paid",
        async () => {
          if (shouldFail) throw new Error("Transient error");
          return "Replayed successfully";
        },
      ],
    ]);

    const event = fakeStripeEvent({
      id: "evt_replay_001",
      type: "invoice.paid",
    });
    await processWebhookEvent(event as any, handlers);

    const failed = await store.get("evt_replay_001");
    assert(failed!.status === "failed", "Initially failed");

    // Now fix the issue and replay
    shouldFail = false;
    const replayResult = await replayEvent("evt_replay_001", handlers);

    assert(replayResult.httpStatus === 200, "Replay returns 200");
    assert(replayResult.processed === true, "Replay processes event");
    assert(
      (replayResult.body as any).result === "Replayed successfully",
      "Replay result matches handler output",
    );

    const replayed = await store.get("evt_replay_001");
    assert(replayed!.status === "completed", "Entry marked completed after replay");

    resetLedgerStore();
  }

  section("Processor — replay non-existent event");
  {
    const { replayEvent } = await import("../src/lib/billing/webhook-processor");
    const { resetLedgerStore } = await import("../src/lib/billing/webhook-ledger");

    resetLedgerStore();

    const result = await replayEvent("evt_nonexistent", new Map());
    assert(result.httpStatus === 404, "Returns 404 for missing event");

    resetLedgerStore();
  }

  section("Processor — drain DLQ");
  {
    const { processWebhookEvent, drainDLQ } = await import(
      "../src/lib/billing/webhook-processor"
    );
    const { resetLedgerStore, getLedgerStore, MAX_ATTEMPTS } = await import(
      "../src/lib/billing/webhook-ledger"
    );

    resetLedgerStore();

    // Fail events into DLQ
    const failHandler = new Map([
      ["invoice.paid", async () => { throw new Error("fail"); }],
    ]);

    for (let i = 0; i < 2; i++) {
      const event = fakeStripeEvent({
        id: `evt_drain_${i}`,
        type: "invoice.paid",
      });
      for (let a = 0; a < MAX_ATTEMPTS; a++) {
        await processWebhookEvent(event as any, failHandler);
      }
    }

    const store = getLedgerStore();
    const dlqBefore = await store.getDLQ();
    assert(dlqBefore.length === 2, `DLQ has 2 entries (got: ${dlqBefore.length})`);

    // Now drain with a working handler
    const successHandler = new Map([
      ["invoice.paid", async () => "Fixed!"],
    ]);
    const results = await drainDLQ(successHandler);

    assert(results.length === 2, `Drain processes 2 events (got: ${results.length})`);
    assert(
      results.every((r) => r.result.processed),
      "All drain results are processed",
    );

    resetLedgerStore();
  }

  // =========================================================================
  // 6. SUCCESSFUL PROCESSING
  // =========================================================================

  section("Processor — successful handler execution");
  {
    const { processWebhookEvent } = await import(
      "../src/lib/billing/webhook-processor"
    );
    const { resetLedgerStore, getLedgerStore } = await import(
      "../src/lib/billing/webhook-ledger"
    );

    resetLedgerStore();

    const handlers = new Map([
      [
        "customer.subscription.updated",
        async () => "Subscription updated for user_123",
      ],
    ]);

    const event = fakeStripeEvent({
      id: "evt_success_001",
      type: "customer.subscription.updated",
    });

    const result = await processWebhookEvent(event as any, handlers);

    assert(result.httpStatus === 200, "Returns 200 on success");
    assert(result.processed === true, "Processed is true");
    assert(
      (result.body as any).result === "Subscription updated for user_123",
      "Result message from handler",
    );

    const store = getLedgerStore();
    const entry = await store.get("evt_success_001");
    assert(entry!.status === "completed", "Ledger status is completed");
    assert(entry!.attempts === 1, "1 attempt");
    assert(typeof entry!.completedAt === "string", "completedAt is set");
    assert(
      entry!.result === "Subscription updated for user_123",
      "Result stored in ledger",
    );

    resetLedgerStore();
  }

  section("Processor — unhandled event type");
  {
    const { processWebhookEvent } = await import(
      "../src/lib/billing/webhook-processor"
    );
    const { resetLedgerStore, getLedgerStore } = await import(
      "../src/lib/billing/webhook-ledger"
    );

    resetLedgerStore();

    const handlers = new Map(); // Empty — no handlers

    const event = fakeStripeEvent({
      id: "evt_unhandled_001",
      type: "payment_intent.succeeded",
    });

    const result = await processWebhookEvent(event as any, handlers);

    assert(result.httpStatus === 200, "Returns 200 for unhandled type");
    assert(result.processed === false, "Not processed");
    assert((result.body as any).unhandled === true, "Reports unhandled");

    const store = getLedgerStore();
    const entry = await store.get("evt_unhandled_001");
    assert(entry!.status === "completed", "Unhandled events are completed");

    resetLedgerStore();
  }

  // =========================================================================
  // 7. HANDLER REGISTRY
  // =========================================================================

  section("Handler registry — correct event types registered");
  {
    // Static analysis only — cannot import handlers.ts because it
    // transitively imports prisma, which fails outside a DB context.
    const handlersSrc = readFileSync(
      join(__dirname, "../src/app/api/webhooks/stripe/handlers.ts"),
      "utf-8",
    );

    const expectedEvents = [
      "checkout.session.completed",
      "customer.subscription.updated",
      "customer.subscription.deleted",
      "invoice.paid",
      "invoice.payment_failed",
    ];

    for (const eventType of expectedEvents) {
      assert(
        handlersSrc.includes(`"${eventType}"`),
        `Handler registered for ${eventType}`,
      );
    }

    assert(
      handlersSrc.includes("export function getEventHandlers"),
      "getEventHandlers is exported",
    );
    assert(
      handlersSrc.includes("HandlerRegistry"),
      "Uses HandlerRegistry type",
    );
  }

  section("Handler registry — handlers throw on failure (not swallow)");
  {
    const handlersSrc = readFileSync(
      join(__dirname, "../src/app/api/webhooks/stripe/handlers.ts"),
      "utf-8",
    );

    // Handlers should throw errors, not return them
    assert(
      handlersSrc.includes("throw new Error"),
      "Handlers throw errors for failure cases",
    );

    // Handlers return string summaries on success
    assert(
      handlersSrc.includes("return `Subscription"),
      "Handlers return descriptive strings on success",
    );
  }

  // =========================================================================
  // 8. ROUTE INTEGRATION (static analysis)
  // =========================================================================

  section("Route — webhook route uses processor");
  {
    const routeSrc = readFileSync(
      join(__dirname, "../src/app/api/webhooks/stripe/route.ts"),
      "utf-8",
    );

    assert(
      routeSrc.includes("processWebhookEvent"),
      "Route uses processWebhookEvent",
    );
    assert(
      routeSrc.includes("getEventHandlers"),
      "Route imports getEventHandlers",
    );
    assert(
      routeSrc.includes("result.httpStatus"),
      "Route uses result.httpStatus for response status",
    );

    // CRITICAL: Must NOT swallow errors with 200
    assert(
      !routeSrc.includes('{ received: true, error: "Processing error" }'),
      "Old error-swallowing pattern is REMOVED",
    );
    assert(
      !routeSrc.includes("Return 200 anyway to prevent"),
      "Old comment about returning 200 on error is REMOVED",
    );
  }

  section("Route — webhook route verifies signature");
  {
    const routeSrc = readFileSync(
      join(__dirname, "../src/app/api/webhooks/stripe/route.ts"),
      "utf-8",
    );

    assert(
      routeSrc.includes("verifyWebhookSignature"),
      "Route verifies webhook signature",
    );
    assert(
      routeSrc.includes("stripe-signature"),
      "Route checks for stripe-signature header",
    );
    assert(
      routeSrc.includes("status: 400"),
      "Route returns 400 for invalid signature",
    );
  }

  section("Route — admin billing-webhooks endpoint exists");
  {
    const adminSrc = readFileSync(
      join(__dirname, "../src/app/api/admin/billing-webhooks/route.ts"),
      "utf-8",
    );

    assert(
      adminSrc.includes("requireAdmin"),
      "Admin route requires admin auth",
    );
    assert(adminSrc.includes("replay"), "Admin route supports replay");
    assert(adminSrc.includes("drain-dlq"), "Admin route supports DLQ drain");
    assert(adminSrc.includes("detect-drift"), "Admin route supports drift detection");
    assert(adminSrc.includes("resolve-drift"), "Admin route supports drift resolution");
    assert(adminSrc.includes("getLedgerStore"), "Admin route uses ledger store");
    assert(adminSrc.includes("replayEvent"), "Admin route imports replayEvent");
    assert(adminSrc.includes("drainDLQ"), "Admin route imports drainDLQ");
    assert(adminSrc.includes("detectDrift"), "Admin route imports detectDrift");
    assert(adminSrc.includes("autoResolveDrifts"), "Admin route imports autoResolveDrifts");
  }

  section("Route — admin GET views");
  {
    const adminSrc = readFileSync(
      join(__dirname, "../src/app/api/admin/billing-webhooks/route.ts"),
      "utf-8",
    );

    assert(adminSrc.includes('"stats"'), "GET supports stats view");
    assert(adminSrc.includes('"recent"'), "GET supports recent view");
    assert(adminSrc.includes('"dlq"'), "GET supports dlq view");
    assert(adminSrc.includes('"event"'), "GET supports single event view");
  }

  // =========================================================================
  // 9. DRIFT DETECTOR (structure and types)
  // =========================================================================

  section("Drift detector — module structure");
  {
    const driftSrc = readFileSync(
      join(__dirname, "../src/lib/billing/drift-detector.ts"),
      "utf-8",
    );

    assert(
      driftSrc.includes("export async function detectDrift"),
      "detectDrift is exported",
    );
    assert(
      driftSrc.includes("export async function autoResolveDrifts"),
      "autoResolveDrifts is exported",
    );
    assert(
      driftSrc.includes("STATUS_DRIFT"),
      "Detects status drift",
    );
    assert(
      driftSrc.includes("PLAN_DRIFT"),
      "Detects plan drift",
    );
    assert(
      driftSrc.includes("PERIOD_DRIFT"),
      "Detects period drift",
    );
    assert(
      driftSrc.includes("ORPHAN_LOCAL"),
      "Detects orphan local records",
    );
    assert(
      driftSrc.includes("AMOUNT_DRIFT"),
      "Detects amount drift",
    );
    assert(
      driftSrc.includes("cancel_at_period_end"),
      "Checks cancelAtPeriodEnd drift",
    );
    assert(
      driftSrc.includes("DriftReport"),
      "Returns typed DriftReport",
    );
    assert(
      driftSrc.includes("severity"),
      "Drift items have severity levels",
    );
    assert(
      driftSrc.includes('"critical"'),
      "Has critical severity",
    );
    assert(
      driftSrc.includes('"warning"'),
      "Has warning severity",
    );
  }

  section("Drift detector — auto-resolve only safe drifts");
  {
    const driftSrc = readFileSync(
      join(__dirname, "../src/lib/billing/drift-detector.ts"),
      "utf-8",
    );

    // autoResolveDrifts should only resolve STATUS_DRIFT and PERIOD_DRIFT
    assert(
      driftSrc.includes('drift.type !== "STATUS_DRIFT"') &&
        driftSrc.includes('drift.type !== "PERIOD_DRIFT"'),
      "Auto-resolve only resolves STATUS_DRIFT and PERIOD_DRIFT",
    );
  }

  // =========================================================================
  // 10. BILLING INDEX EXPORTS
  // =========================================================================

  section("Billing index — exports new modules");
  {
    const indexSrc = readFileSync(
      join(__dirname, "../src/lib/billing/index.ts"),
      "utf-8",
    );

    assert(
      indexSrc.includes("webhook-ledger"),
      "Index exports from webhook-ledger",
    );
    assert(
      indexSrc.includes("webhook-processor"),
      "Index exports from webhook-processor",
    );
    assert(
      indexSrc.includes("drift-detector"),
      "Index exports from drift-detector",
    );
    assert(
      indexSrc.includes("LedgerEntry"),
      "Index exports LedgerEntry type",
    );
    assert(
      indexSrc.includes("DriftReport"),
      "Index exports DriftReport type",
    );
    assert(
      indexSrc.includes("processWebhookEvent"),
      "Index exports processWebhookEvent",
    );
    assert(
      indexSrc.includes("replayEvent"),
      "Index exports replayEvent",
    );
    assert(
      indexSrc.includes("drainDLQ"),
      "Index exports drainDLQ",
    );
  }

  // =========================================================================
  // 11. IDEMPOTENCY KEY
  // =========================================================================

  section("Idempotency — key derivation");
  {
    const { deriveIdempotencyKey, isAlreadyProcessed, isDeadLettered, resetLedgerStore } =
      await import("../src/lib/billing/webhook-ledger");

    resetLedgerStore();

    const key = deriveIdempotencyKey("evt_abc_123");
    assert(key === "evt_abc_123", "Idempotency key equals event ID");

    const processed = await isAlreadyProcessed("evt_nonexistent");
    assert(processed === false, "Non-existent event is not processed");

    const dlq = await isDeadLettered("evt_nonexistent");
    assert(dlq === false, "Non-existent event is not dead-lettered");

    resetLedgerStore();
  }

  // =========================================================================
  // 12. MAX_ATTEMPTS CONFIG
  // =========================================================================

  section("Configuration — MAX_ATTEMPTS");
  {
    const { MAX_ATTEMPTS } = await import("../src/lib/billing/webhook-ledger");

    assert(MAX_ATTEMPTS === 3, `MAX_ATTEMPTS is 3 (got: ${MAX_ATTEMPTS})`);
    assert(typeof MAX_ATTEMPTS === "number", "MAX_ATTEMPTS is a number");
  }

  // =========================================================================
  // 13. PROCESSOR — HANDLER RESULT PROPAGATION
  // =========================================================================

  section("Processor — handler result stored in ledger");
  {
    const { processWebhookEvent } = await import(
      "../src/lib/billing/webhook-processor"
    );
    const { resetLedgerStore, getLedgerStore } = await import(
      "../src/lib/billing/webhook-ledger"
    );

    resetLedgerStore();

    const handlers = new Map([
      [
        "invoice.paid",
        async () => "Invoice #INV-001 processed for user_456, cycle reset",
      ],
    ]);

    const event = fakeStripeEvent({
      id: "evt_result_001",
      type: "invoice.paid",
    });

    await processWebhookEvent(event as any, handlers);

    const store = getLedgerStore();
    const entry = await store.get("evt_result_001");
    assert(
      entry!.result === "Invoice #INV-001 processed for user_456, cycle reset",
      "Handler result stored verbatim in ledger",
    );

    resetLedgerStore();
  }

  // =========================================================================
  // 14. EDGE CASES
  // =========================================================================

  section("Edge case — rawPayload preserved for replay");
  {
    const { processWebhookEvent } = await import(
      "../src/lib/billing/webhook-processor"
    );
    const { resetLedgerStore, getLedgerStore } = await import(
      "../src/lib/billing/webhook-ledger"
    );

    resetLedgerStore();

    const handlers = new Map([
      ["invoice.paid", async () => "OK"],
    ]);

    const event = fakeStripeEvent({
      id: "evt_payload_001",
      type: "invoice.paid",
      data: { id: "in_test_789", customer: "cus_test" },
    });

    await processWebhookEvent(event as any, handlers);

    const store = getLedgerStore();
    const entry = await store.get("evt_payload_001");
    const parsed = JSON.parse(entry!.rawPayload);
    assert(parsed.id === "evt_payload_001", "Raw payload has event ID");
    assert(parsed.type === "invoice.paid", "Raw payload has event type");

    resetLedgerStore();
  }

  section("Edge case — concurrent duplicate events");
  {
    const { processWebhookEvent } = await import(
      "../src/lib/billing/webhook-processor"
    );
    const { resetLedgerStore } = await import(
      "../src/lib/billing/webhook-ledger"
    );

    resetLedgerStore();

    let handlerCalls = 0;
    const handlers = new Map([
      [
        "invoice.paid",
        async () => {
          handlerCalls++;
          // Simulate slow handler
          await new Promise((r) => setTimeout(r, 10));
          return "Done";
        },
      ],
    ]);

    const event = fakeStripeEvent({
      id: "evt_concurrent_001",
      type: "invoice.paid",
    });

    // Fire two concurrent processes for the same event
    const [r1, r2] = await Promise.all([
      processWebhookEvent(event as any, handlers),
      processWebhookEvent(event as any, handlers),
    ]);

    // At least one should succeed, and at least one should be idempotent-skipped or succeed
    const oneProcessed = r1.processed || r2.processed;
    assert(oneProcessed, "At least one concurrent call processes the event");

    // Both should return 200
    assert(r1.httpStatus === 200, "First concurrent call returns 200");
    assert(r2.httpStatus === 200, "Second concurrent call returns 200");

    resetLedgerStore();
  }

  // =========================================================================
  // 15. OLD WEBHOOK HANDLER REMOVED
  // =========================================================================

  section("Regression — old error-swallowing pattern is gone");
  {
    const routeSrc = readFileSync(
      join(__dirname, "../src/app/api/webhooks/stripe/route.ts"),
      "utf-8",
    );

    // The old handler had this pattern:
    //   catch (err) { return NextResponse.json({ received: true, error: "Processing error" }); }
    assert(
      !routeSrc.includes("Processing error"),
      "Old 'Processing error' catch-all is removed",
    );
    assert(
      !routeSrc.includes("handleCheckoutCompleted"),
      "Old inline handlers are removed (now in handlers.ts)",
    );
    assert(
      !routeSrc.includes("switch (event.type)"),
      "Old switch statement is removed (now in processor)",
    );
  }

  // =========================================================================
  // SUMMARY
  // =========================================================================

  console.log(`\n${"═".repeat(60)}`);
  console.log(
    `  RESULTS: ${passed} passed, ${failed} failed (${totalAssertions} assertions)`,
  );
  console.log(`${"═".repeat(60)}`);

  if (failed > 0) {
    console.error(`\n❌ ${failed} test(s) FAILED\n`);
  } else {
    console.log(`\n✅ All ${passed} tests passed\n`);
  }



    expect(failed).toBe(0);
  });
});
