/**
 * =============================================================================
 * GROUP TOUR API — Room State & Actions
 * =============================================================================
 *
 * GET    /api/group/[roomId] — Get room state + participants
 * PUT    /api/group/[roomId] — Update room state (host only: start tour, etc.)
 * DELETE /api/group/[roomId] — Leave room (participant) or end tour (host)
 * =============================================================================
 */

import { NextRequest, NextResponse } from "next/server";
import {
  getRoom,
  getParticipants,
  updateRoomStatus,
  leaveRoom,
  generateGroupSummary,
  getMessages,
  getFavorites,
} from "@/lib/group/room-manager";
import { getGroupStore } from "@/lib/group/redis-store";

// =============================================================================
// GET — Room State
// =============================================================================

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ roomId: string }> },
): Promise<NextResponse> {
  const { roomId } = await params;
  const room = await getRoom(roomId);

  if (!room) {
    return NextResponse.json(
      { success: false, error: "Room not found." },
      { status: 404 },
    );
  }

  const participants = await getParticipants(roomId);
  const messages = await getMessages(roomId, 50);
  const favorites = await getFavorites(roomId);

  return NextResponse.json({
    success: true,
    room: {
      id: room.id,
      joinCode: room.joinCode,
      joinUrl: room.joinUrl,
      museumName: room.museumName,
      status: room.status,
      hostId: room.hostId,
      maxParticipants: room.maxParticipants,
      groupState: room.groupState,
      expiresAt: room.expiresAt,
    },
    participants: participants.map((p) => ({
      id: p.id,
      displayName: p.displayName,
      avatarColor: p.avatarColor,
      role: p.role,
      connectionStatus: p.connectionStatus,
      currentStopIndex: p.currentStopIndex,
      isPlaying: p.isPlaying,
    })),
    recentMessages: messages,
    favorites,
  });
}

// =============================================================================
// PUT — Update Room State
// =============================================================================

interface UpdateRoomBody {
  participantId: string;
  action: "start_tour" | "pause" | "resume";
}

export async function PUT(
  request: NextRequest,
  { params }: { params: Promise<{ roomId: string }> },
): Promise<NextResponse> {
  const { roomId } = await params;

  try {
    const body = (await request.json()) as UpdateRoomBody;
    const room = await getRoom(roomId);

    if (!room) {
      return NextResponse.json(
        { success: false, error: "Room not found." },
        { status: 404 },
      );
    }

    if (room.hostId !== body.participantId) {
      return NextResponse.json(
        { success: false, error: "Only the host can perform this action." },
        { status: 403 },
      );
    }

    const store = getGroupStore();

    switch (body.action) {
      case "start_tour":
        await updateRoomStatus(roomId, "active");
        room.groupState.playbackState = "playing";
        break;
      case "pause":
        room.groupState.playbackState = "paused";
        break;
      case "resume":
        room.groupState.playbackState = "playing";
        room.groupState.proximityPaused = false;
        break;
    }

    await store.setRoom(room);

    return NextResponse.json({ success: true, room: room.groupState });
  } catch (error) {
    console.error("[Group API] Error updating room:", error);
    return NextResponse.json(
      { success: false, error: "Failed to update room." },
      { status: 500 },
    );
  }
}

// =============================================================================
// DELETE — Leave Room or End Tour
// =============================================================================

export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ roomId: string }> },
): Promise<NextResponse> {
  const { roomId } = await params;
  const participantId = request.nextUrl.searchParams.get("participantId");

  if (!participantId) {
    return NextResponse.json(
      { success: false, error: "participantId is required." },
      { status: 400 },
    );
  }

  const room = await getRoom(roomId);
  if (!room) {
    return NextResponse.json(
      { success: false, error: "Room not found." },
      { status: 404 },
    );
  }

  const isHost = room.hostId === participantId;
  const endTour = request.nextUrl.searchParams.get("endTour") === "true";

  if (isHost && endTour) {
    await updateRoomStatus(roomId, "completed");
    const summary = await generateGroupSummary(roomId);
    return NextResponse.json({ success: true, ended: true, summary });
  }

  const result = await leaveRoom(roomId, participantId);

  if ("error" in result) {
    return NextResponse.json(
      { success: false, error: result.error },
      { status: 400 },
    );
  }

  return NextResponse.json({
    success: true,
    left: true,
    newHostId: result.newHost?.id,
  });
}
