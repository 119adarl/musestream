/**
 * =============================================================================
 * GROUP TOUR API — Room Creation & Join
 * =============================================================================
 *
 * POST /api/group         — Create a new group tour room
 * POST /api/group/join     — Join an existing room by code
 *
 * No auth required — anonymous participation by design.
 * =============================================================================
 */

import { NextRequest, NextResponse } from "next/server";
import { createRoom, joinRoom, getRoomByCode } from "@/lib/group/room-manager";

// =============================================================================
// POST — Create Room
// =============================================================================

interface CreateRoomBody {
  hostDisplayName: string;
  museumId: string;
  museumName: string;
  language?: string;
  visitPlanId?: string;
}

export async function POST(request: NextRequest): Promise<NextResponse> {
  try {
    const body = (await request.json()) as CreateRoomBody;

    if (!body.hostDisplayName?.trim()) {
      return NextResponse.json(
        { success: false, error: "Display name is required." },
        { status: 400 }
      );
    }

    if (!body.museumId || !body.museumName) {
      return NextResponse.json(
        { success: false, error: "Museum info is required." },
        { status: 400 }
      );
    }

    // Sanitize display name
    const displayName = body.hostDisplayName.trim().slice(0, 30);

    const baseUrl = new URL(request.url).origin;
    const { room, host } = createRoom({
      hostDisplayName: displayName,
      museumId: body.museumId,
      museumName: body.museumName,
      language: body.language,
      visitPlanId: body.visitPlanId,
      baseUrl,
    });

    return NextResponse.json({
      success: true,
      room: {
        id: room.id,
        joinCode: room.joinCode,
        joinUrl: room.joinUrl,
        museumName: room.museumName,
        status: room.status,
        maxParticipants: room.maxParticipants,
        expiresAt: room.expiresAt,
      },
      participant: {
        id: host.id,
        displayName: host.displayName,
        avatarColor: host.avatarColor,
        role: host.role,
      },
    });
  } catch (error) {
    console.error("[Group API] Error creating room:", error);
    return NextResponse.json(
      { success: false, error: "Failed to create room." },
      { status: 500 }
    );
  }
}
