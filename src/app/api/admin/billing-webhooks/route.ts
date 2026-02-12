/**
 * =============================================================================
 * ADMIN: BILLING WEBHOOKS — Dashboard, replay, drift detection
 * =============================================================================
 *
 * GET  /api/admin/billing-webhooks?view=stats      → Ledger statistics
 * GET  /api/admin/billing-webhooks?view=recent      → Recent events (last 50)
 * GET  /api/admin/billing-webhooks?view=dlq         → Dead-letter queue contents
 * GET  /api/admin/billing-webhooks?view=event&id=X  → Single event detail
 * GET  /api/admin/billing-webhooks?view=drift       → Run drift detection
 *
 * POST /api/admin/billing-webhooks { action: "replay", eventId }   → Replay event
 * POST /api/admin/billing-webhooks { action: "drain-dlq" }         → Replay all DLQ
 * POST /api/admin/billing-webhooks { action: "detect-drift" }      → Run drift scan
 * POST /api/admin/billing-webhooks { action: "resolve-drift" }     → Auto-resolve drifts
 *
 * Security: Requires super_admin role (via route guards).
 */

import { NextRequest, NextResponse } from "next/server";
import { requireAdmin, isGuardError } from "@/lib/auth/route-guards";
import { getLedgerStore } from "@/lib/billing/webhook-ledger";
import { replayEvent, drainDLQ } from "@/lib/billing/webhook-processor";
import type { HandlerRegistry } from "@/lib/billing/webhook-processor";
import { detectDrift, autoResolveDrifts } from "@/lib/billing/drift-detector";

// Import the handler registry builder (we'll create this in the webhook route refactor)
// For now, dynamically import it
async function getHandlerRegistry(): Promise<HandlerRegistry> {
  const { getEventHandlers } = await import(
    "@/app/api/webhooks/stripe/handlers"
  );
  return getEventHandlers();
}

// =============================================================================
// GET — Dashboard views
// =============================================================================

export async function GET(request: NextRequest): Promise<NextResponse> {
  const guard = await requireAdmin();
  if (isGuardError(guard)) return guard;

  const { searchParams } = new URL(request.url);
  const view = searchParams.get("view") || "stats";

  try {
    const store = getLedgerStore();

    switch (view) {
      case "stats": {
        const stats = await store.getStats();
        return NextResponse.json({ success: true, stats });
      }

      case "recent": {
        const limit = parseInt(searchParams.get("limit") || "50", 10);
        const events = await store.getRecent(Math.min(limit, 200));
        // Strip raw payloads for list view (too large)
        const summary = events.map((e) => ({
          eventId: e.eventId,
          eventType: e.eventType,
          status: e.status,
          attempts: e.attempts,
          receivedAt: e.receivedAt,
          completedAt: e.completedAt,
          lastError: e.lastError,
          result: e.result,
        }));
        return NextResponse.json({ success: true, events: summary, count: summary.length });
      }

      case "dlq": {
        const dlq = await store.getDLQ();
        const summary = dlq.map((e) => ({
          eventId: e.eventId,
          eventType: e.eventType,
          attempts: e.attempts,
          receivedAt: e.receivedAt,
          deadLetteredAt: e.deadLetteredAt,
          lastError: e.lastError,
        }));
        return NextResponse.json({ success: true, dlq: summary, count: summary.length });
      }

      case "event": {
        const eventId = searchParams.get("id");
        if (!eventId) {
          return NextResponse.json({ error: "id parameter required" }, { status: 400 });
        }
        const entry = await store.get(eventId);
        if (!entry) {
          return NextResponse.json({ error: "Event not found" }, { status: 404 });
        }
        // Parse raw payload for readability
        let parsedPayload: unknown;
        try {
          parsedPayload = JSON.parse(entry.rawPayload);
        } catch {
          parsedPayload = entry.rawPayload;
        }
        return NextResponse.json({
          success: true,
          event: { ...entry, rawPayload: parsedPayload },
        });
      }

      default:
        return NextResponse.json({ error: `Unknown view: ${view}` }, { status: 400 });
    }
  } catch (error) {
    console.error("[Admin/BillingWebhooks] GET error:", error);
    return NextResponse.json(
      { error: "Failed to fetch webhook data" },
      { status: 500 },
    );
  }
}

// =============================================================================
// POST — Actions (replay, drain DLQ, drift detection)
// =============================================================================

export async function POST(request: NextRequest): Promise<NextResponse> {
  const guard = await requireAdmin();
  if (isGuardError(guard)) return guard;

  try {
    const body = await request.json();
    const { action } = body;

    switch (action) {
      // ── Replay a specific event ──────────────────────────────────────
      case "replay": {
        const { eventId } = body;
        if (!eventId) {
          return NextResponse.json(
            { error: "eventId required" },
            { status: 400 },
          );
        }

        const handlers = await getHandlerRegistry();
        const result = await replayEvent(eventId, handlers);

        return NextResponse.json({
          success: result.processed,
          result,
        });
      }

      // ── Drain the dead-letter queue ──────────────────────────────────
      case "drain-dlq": {
        const handlers = await getHandlerRegistry();
        const results = await drainDLQ(handlers);

        const succeeded = results.filter((r) => r.result.processed).length;
        const failed = results.length - succeeded;

        return NextResponse.json({
          success: true,
          total: results.length,
          succeeded,
          failed,
          results: results.map((r) => ({
            eventId: r.eventId,
            processed: r.result.processed,
            httpStatus: r.result.httpStatus,
            deadLettered: r.result.deadLettered,
          })),
        });
      }

      // ── Run drift detection ──────────────────────────────────────────
      case "detect-drift": {
        const limit = body.limit || 100;
        const report = await detectDrift(limit);

        return NextResponse.json({
          success: true,
          report,
        });
      }

      // ── Auto-resolve detected drifts ─────────────────────────────────
      case "resolve-drift": {
        const limit = body.limit || 100;
        const report = await detectDrift(limit);

        if (report.driftCount === 0) {
          return NextResponse.json({
            success: true,
            message: "No drifts detected",
            report,
          });
        }

        const resolution = await autoResolveDrifts(report);

        return NextResponse.json({
          success: true,
          report,
          resolution,
        });
      }

      default:
        return NextResponse.json(
          { error: `Unknown action: ${action}` },
          { status: 400 },
        );
    }
  } catch (error) {
    console.error("[Admin/BillingWebhooks] POST error:", error);
    return NextResponse.json(
      { error: "Operation failed" },
      { status: 500 },
    );
  }
}
