/**
 * =============================================================================
 * /api/after-dark — Special events, evening atmosphere, social pulse
 * =============================================================================
 *
 * GET  /api/after-dark?action=detect&museumId=met        → Active event detection
 * GET  /api/after-dark?action=events&museumId=met        → Today's events
 * GET  /api/after-dark?action=session&museumId=met       → Full after-dark session
 * GET  /api/after-dark?action=atmosphere                 → Current atmosphere
 * GET  /api/after-dark?action=pulse&eventId=xxx          → Social pulse state
 * POST /api/after-dark  { action: "react", eventId, stopId, type }
 * POST /api/after-dark  { action: "quote", eventId, stopId, quote }
 * POST /api/after-dark  { action: "join", eventId }
 * POST /api/after-dark  { action: "leave", eventId }
 *
 * =============================================================================
 */

import { NextRequest, NextResponse } from "next/server";
import {
  detectActiveEvent,
  getEventsForDate,
  getAtmosphere,
  createAfterDarkSession,
  getSocialPulse,
  recordReaction,
  submitAttendeeQuote,
  joinEvent,
  leaveEvent,
  MUSEUM_EVENTS,
} from "@/lib/after-dark-engine";

// =============================================================================
// GET
// =============================================================================

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const action = searchParams.get("action");

  if (!action) {
    return NextResponse.json({ error: "action parameter is required" }, { status: 400 });
  }

  switch (action) {
    case "detect": {
      const museumId = searchParams.get("museumId") || "";
      if (!museumId) {
        return NextResponse.json({ error: "museumId is required" }, { status: 400 });
      }
      const event = detectActiveEvent(museumId);
      return NextResponse.json({ event }, {
        headers: { "Cache-Control": "no-cache, no-store, must-revalidate" },
      });
    }

    case "events": {
      const museumId = searchParams.get("museumId") || "";
      if (!museumId) {
        return NextResponse.json({ error: "museumId is required" }, { status: 400 });
      }
      const events = getEventsForDate(museumId, new Date());
      return NextResponse.json({ events, count: events.length });
    }

    case "session": {
      const museumId = searchParams.get("museumId") || "";
      if (!museumId) {
        return NextResponse.json({ error: "museumId is required" }, { status: 400 });
      }
      const session = createAfterDarkSession(museumId);
      return NextResponse.json(session, {
        headers: { "Cache-Control": "no-cache, no-store, must-revalidate" },
      });
    }

    case "atmosphere": {
      const atmosphere = getAtmosphere();
      return NextResponse.json(atmosphere, {
        headers: { "Cache-Control": "no-cache, no-store, must-revalidate" },
      });
    }

    case "pulse": {
      const eventId = searchParams.get("eventId") || "";
      if (!eventId) {
        return NextResponse.json({ error: "eventId is required" }, { status: 400 });
      }
      const pulse = getSocialPulse(eventId);
      // Convert Map to plain object for JSON serialization
      const stopsObj: Record<string, unknown> = {};
      pulse.stops.forEach((v, k) => { stopsObj[k] = v; });
      return NextResponse.json({
        ...pulse,
        stops: stopsObj,
      }, {
        headers: { "Cache-Control": "no-cache, no-store, must-revalidate" },
      });
    }

    default:
      return NextResponse.json(
        { error: "Unknown action. Use: detect, events, session, atmosphere, pulse" },
        { status: 400 },
      );
  }
}

// =============================================================================
// POST — Social interactions
// =============================================================================

export async function POST(request: NextRequest) {
  let body: Record<string, unknown>;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  const { action } = body;

  switch (action) {
    case "react": {
      const { eventId, stopId, type } = body as {
        eventId: string; stopId: string; type: string;
      };
      if (!eventId || !stopId || !type) {
        return NextResponse.json(
          { error: "eventId, stopId, and type are required" },
          { status: 400 },
        );
      }
      const validTypes = ["love", "moved", "surprised", "inspired"];
      if (!validTypes.includes(type)) {
        return NextResponse.json(
          { error: `type must be one of: ${validTypes.join(", ")}` },
          { status: 400 },
        );
      }
      const entry = recordReaction(eventId, stopId, type as "love" | "moved" | "surprised" | "inspired");
      return NextResponse.json(entry);
    }

    case "quote": {
      const { eventId, stopId, quote } = body as {
        eventId: string; stopId: string; quote: string;
      };
      if (!eventId || !stopId || !quote) {
        return NextResponse.json(
          { error: "eventId, stopId, and quote are required" },
          { status: 400 },
        );
      }
      submitAttendeeQuote(eventId, stopId, quote);
      return NextResponse.json({ success: true });
    }

    case "join": {
      const { eventId } = body as { eventId: string };
      if (!eventId) {
        return NextResponse.json({ error: "eventId is required" }, { status: 400 });
      }
      const count = joinEvent(eventId);
      return NextResponse.json({ activeAttendees: count });
    }

    case "leave": {
      const { eventId } = body as { eventId: string };
      if (!eventId) {
        return NextResponse.json({ error: "eventId is required" }, { status: 400 });
      }
      const count = leaveEvent(eventId);
      return NextResponse.json({ activeAttendees: count });
    }

    default:
      return NextResponse.json(
        { error: "Unknown action. Use: react, quote, join, leave" },
        { status: 400 },
      );
  }
}
