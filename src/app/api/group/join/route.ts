/**
 * =============================================================================
 * GROUP TOUR API — Room Join
 * =============================================================================
 *
 * POST /api/group/join — Join an existing room by code
 * GET  /api/group/join?code=XXXX — Check if room exists (for preflight)
 * =============================================================================
 */

import { NextRequest, NextResponse } from "next/server";
import { joinRoom, getRoomByCode } from "@/lib/group/room-manager";

// =============================================================================
// GET — Check Room Availability
// =============================================================================

export async function GET(request: NextRequest): Promise<NextResponse> {
  const code = request.nextUrl.searchParams.get("code");

  if (!code) {
    return NextResponse.json(
      { success: false, error: "Join code is required." },
      { status: 400 },
    );
  }

  const room = await getRoomByCode(code);
  if (!room) {
    return NextResponse.json(
      { success: false, error: "Room not found." },
      { status: 404 },
    );
  }

  if (room.status === "completed" || room.status === "expired") {
    return NextResponse.json(
      { success: false, error: "This tour has ended." },
      { status: 410 },
    );
  }

  return NextResponse.json({
    success: true,
    room: {
      id: room.id,
      museumName: room.museumName,
      status: room.status,
      participantCount: room.groupState.participantCount,
      maxParticipants: room.maxParticipants,
    },
  });
}

// =============================================================================
// POST — Join Room
// =============================================================================

interface JoinRoomBody {
  joinCode: string;
  displayName: string;
}

export async function POST(request: NextRequest): Promise<NextResponse> {
  try {
    const body = (await request.json()) as JoinRoomBody;

    if (!body.joinCode?.trim()) {
      return NextResponse.json(
        { success: false, error: "Join code is required." },
        { status: 400 },
      );
    }

    if (!body.displayName?.trim()) {
      return NextResponse.json(
        { success: false, error: "Display name is required." },
        { status: 400 },
      );
    }

    const displayName = body.displayName.trim().slice(0, 30);

    const result = await joinRoom({
      joinCode: body.joinCode,
      displayName,
    });

    if ("error" in result) {
      return NextResponse.json(
        { success: false, error: result.error },
        { status: 400 },
      );
    }

    return NextResponse.json({
      success: true,
      room: {
        id: result.room.id,
        joinCode: result.room.joinCode,
        joinUrl: result.room.joinUrl,
        museumName: result.room.museumName,
        status: result.room.status,
      },
      participant: {
        id: result.participant.id,
        displayName: result.participant.displayName,
        avatarColor: result.participant.avatarColor,
        role: result.participant.role,
      },
      participants: result.participants.map((p) => ({
        id: p.id,
        displayName: p.displayName,
        avatarColor: p.avatarColor,
        role: p.role,
        connectionStatus: p.connectionStatus,
      })),
    });
  } catch (error) {
    console.error("[Group API] Error joining room:", error);
    return NextResponse.json(
      { success: false, error: "Failed to join room." },
      { status: 500 },
    );
  }
}
