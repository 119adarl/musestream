/**
 * =============================================================================
 * /api/partner/floor — Real-time museum floor view for partner directors
 * =============================================================================
 *
 * GET  /api/partner/floor?museumId=xxx         → Live floor snapshot
 * POST /api/partner/floor                       → Ingest floor event
 * POST /api/partner/floor (action=acknowledge)  → Acknowledge alert
 *
 * Polled by the partner dashboard every 10-30 seconds for live data.
 * =============================================================================
 */

import { NextRequest, NextResponse } from "next/server";
import {
  buildFloorSnapshot,
  ingestFloorEvent,
  acknowledgeAlert,
  type FloorEvent,
  type FloorEventType,
} from "@/lib/partner-sdk/live-floor-engine";
import { requireCurator, isGuardError } from "@/lib/auth/route-guards";

// =============================================================================
// GET — Live floor snapshot
// =============================================================================

export async function GET(request: NextRequest) {
  const guard = await requireCurator();
  if (isGuardError(guard)) return guard;
  const { searchParams } = new URL(request.url);
  const museumId = searchParams.get("museumId");

  if (!museumId) {
    return NextResponse.json(
      { error: "museumId is required" },
      { status: 400 },
    );
  }

  // Validate museum ID format
  if (museumId.length > 100 || /[<>"']/.test(museumId)) {
    return NextResponse.json(
      { error: "Invalid museumId format" },
      { status: 400 },
    );
  }

  const snapshot = buildFloorSnapshot(museumId);

  return NextResponse.json(snapshot, {
    headers: {
      "Cache-Control": "no-cache, no-store, must-revalidate",
      "X-Poll-Interval-Ms": String(snapshot.recommendedPollIntervalMs),
    },
  });
}

// =============================================================================
// POST — Ingest floor event or acknowledge alert
// =============================================================================

const VALID_EVENT_TYPES: FloorEventType[] = [
  "session_start",
  "stop_arrived",
  "stop_completed",
  "stop_skipped",
  "tour_completed",
  "tour_abandoned",
  "rating_submitted",
  "issue_reported",
  "heartbeat",
];

export async function POST(request: NextRequest) {
  const postGuard = await requireCurator();
  if (isGuardError(postGuard)) return postGuard;

  let body: Record<string, unknown>;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { error: "Invalid JSON body" },
      { status: 400 },
    );
  }

  const action = body.action as string | undefined;

  // ── Acknowledge alert ──
  if (action === "acknowledge") {
    const museumId = body.museumId as string;
    const alertId = body.alertId as string;

    if (!museumId || !alertId) {
      return NextResponse.json(
        { error: "museumId and alertId are required" },
        { status: 400 },
      );
    }

    const success = acknowledgeAlert(museumId, alertId);
    return NextResponse.json({ success });
  }

  // ── Ingest floor event ──
  const event = body as unknown as FloorEvent;

  // Validate required fields
  if (!event.type || !event.visitorId || !event.museumId || !event.tourId || !event.timestamp) {
    return NextResponse.json(
      { error: "Missing required fields: type, visitorId, museumId, tourId, timestamp" },
      { status: 400 },
    );
  }

  // Validate event type
  if (!VALID_EVENT_TYPES.includes(event.type)) {
    return NextResponse.json(
      { error: `Invalid event type. Must be one of: ${VALID_EVENT_TYPES.join(", ")}` },
      { status: 400 },
    );
  }

  // Validate string lengths (basic SSRF/injection prevention)
  const maxLen = 200;
  if (
    event.visitorId.length > maxLen ||
    event.museumId.length > maxLen ||
    event.tourId.length > maxLen
  ) {
    return NextResponse.json(
      { error: "Field values exceed maximum length" },
      { status: 400 },
    );
  }

  // Validate timestamp is ISO 8601
  if (isNaN(Date.parse(event.timestamp))) {
    return NextResponse.json(
      { error: "Invalid timestamp format" },
      { status: 400 },
    );
  }

  // Validate rating range if present
  if (event.rating !== undefined && (event.rating < 0 || event.rating > 10)) {
    return NextResponse.json(
      { error: "Rating must be between 0 and 10" },
      { status: 400 },
    );
  }

  ingestFloorEvent(event);

  return NextResponse.json({ success: true });
}
