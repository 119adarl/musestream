/**
 * =============================================================================
 * GROUP TOUR API — WebSocket-like Event Stream (SSE)
 * =============================================================================
 *
 * GET /api/group/[roomId]/ws — Server-Sent Events stream for real-time updates
 *
 * Note: Next.js App Router doesn't support raw WebSocket.
 * For production, use a dedicated WebSocket server (e.g., Socket.IO on a
 * separate port or Vercel Edge Functions with WebSocket support).
 *
 * This SSE endpoint provides the same real-time experience:
 * - Server pushes events as they happen
 * - Client sends actions via POST to separate endpoints
 * - Reconnection is handled by the EventSource API automatically
 *
 * Reconnect semantics:
 * - Client sends ?lastEventId=xxx to resume from where it left off
 * - Server replays missed events from Redis Stream before streaming live
 *
 * POST /api/group/[roomId]/ws — Send a client event (action endpoint)
 * =============================================================================
 */

import { NextRequest, NextResponse } from "next/server";
import {
  handleConnection,
  handleDisconnection,
  handleReconnection,
  handleClientEvent,
} from "@/lib/group/ws-handler";
import type { ClientEvent, ServerEvent } from "@/lib/group/types";

// =============================================================================
// GET — SSE Event Stream
// =============================================================================

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ roomId: string }> },
): Promise<Response> {
  const { roomId } = await params;
  const participantId = request.nextUrl.searchParams.get("participantId");
  const lastEventId = request.nextUrl.searchParams.get("lastEventId") || undefined;

  if (!participantId) {
    return NextResponse.json(
      { success: false, error: "participantId is required." },
      { status: 400 },
    );
  }

  const encoder = new TextEncoder();
  let eventSeq = 0;

  const stream = new ReadableStream({
    async start(controller) {
      const sink = (event: ServerEvent) => {
        try {
          eventSeq++;
          const data = JSON.stringify(event);
          // Include event ID for reconnect support
          controller.enqueue(encoder.encode(`id: ${eventSeq}\ndata: ${data}\n\n`));
        } catch {
          // Stream closed
        }
      };

      // Use reconnection handler if lastEventId is provided (replay missed events)
      if (lastEventId) {
        await handleReconnection(roomId, participantId, sink, lastEventId);
      } else {
        await handleConnection(roomId, participantId, sink);
      }

      // Keepalive every 15s
      const keepalive = setInterval(() => {
        try {
          controller.enqueue(encoder.encode(`: keepalive\n\n`));
        } catch {
          clearInterval(keepalive);
        }
      }, 15_000);

      // Cleanup on close
      request.signal.addEventListener("abort", () => {
        clearInterval(keepalive);
        handleDisconnection(roomId, participantId);
        try { controller.close(); } catch { /* already closed */ }
      });
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "text/event-stream",
      "Cache-Control": "no-cache, no-transform",
      Connection: "keep-alive",
      "X-Accel-Buffering": "no",
    },
  });
}

// =============================================================================
// POST — Client Event (action endpoint for SSE mode)
// =============================================================================

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ roomId: string }> },
): Promise<NextResponse> {
  const { roomId } = await params;

  try {
    const body = await request.json();
    const { participantId, event } = body as {
      participantId: string;
      event: ClientEvent;
    };

    if (!participantId || !event) {
      return NextResponse.json(
        { success: false, error: "participantId and event are required." },
        { status: 400 },
      );
    }

    const responseEvents = await handleClientEvent(roomId, participantId, event);

    return NextResponse.json({
      success: true,
      events: responseEvents,
    });
  } catch (error) {
    console.error("[Group WS] Error processing event:", error);
    return NextResponse.json(
      { success: false, error: "Failed to process event." },
      { status: 500 },
    );
  }
}
