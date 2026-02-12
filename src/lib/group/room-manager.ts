/**
 * =============================================================================
 * GROUP TOUR — ROOM MANAGER
 * =============================================================================
 *
 * Server-side room lifecycle: create, join, leave, expire.
 *
 * All state is backed by the GroupStore (Redis in production, in-memory in dev).
 * Every function is async to support Redis I/O without blocking.
 *
 * Join flow:
 * 1. Host calls createRoom() → gets shareable link with 4-char code
 * 2. Guests open link → joinRoom(code, displayName) → get participant ID
 * 3. All participants connect via WebSocket → receive room_state event
 * 4. Host starts tour → room transitions to "active"
 *
 * Security:
 * - Join codes are case-insensitive, expire with the room (Redis TTL)
 * - No accounts required — participants are anonymous
 * - Host-only actions (skip, end tour) validated server-side
 * - Rooms auto-expire 24h after creation (Redis TTL)
 * =============================================================================
 */

import type {
  GroupRoom,
  Participant,
  ParticipantRole,
  RoomStatus,
  GroupTourState,
  GroupFavorite,
  SplitPlan,
  GroupTourSummary,
  GroupMessage,
} from "./types";
import { GROUP_DEFAULTS } from "./types";
import { getGroupStore } from "./redis-store";

// =============================================================================
// JOIN CODE GENERATION
// =============================================================================

/** Characters for join codes (no ambiguous chars: 0/O, 1/I/L) */
const CODE_CHARS = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";

/** Generate a random 4-char join code */
export function generateJoinCode(): string {
  let code = "";
  for (let i = 0; i < 4; i++) {
    code += CODE_CHARS[Math.floor(Math.random() * CODE_CHARS.length)];
  }
  return code;
}

/** Generate a short room ID (museum prefix + random) */
export function generateRoomId(museumName: string): string {
  const prefix = museumName
    .replace(/[^a-zA-Z]/g, "")
    .slice(0, 3)
    .toUpperCase() || "GRP";
  const suffix = Math.random().toString(36).slice(2, 6).toUpperCase();
  return `${prefix}-${suffix}`;
}

/** Generate a unique participant ID */
export function generateParticipantId(): string {
  return `p_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
}

// =============================================================================
// AVATAR COLOR ASSIGNMENT
// =============================================================================

function assignAvatarColor(existingColors: string[]): string {
  const palette = GROUP_DEFAULTS.avatarColors;
  for (const color of palette) {
    if (!existingColors.includes(color)) return color;
  }
  return palette[existingColors.length % palette.length];
}

// =============================================================================
// ROOM LIFECYCLE
// =============================================================================

/**
 * Create a new group tour room.
 * Returns the room with a shareable join URL.
 */
export async function createRoom(params: {
  hostDisplayName: string;
  museumId: string;
  museumName: string;
  language?: string;
  visitPlanId?: string;
  baseUrl?: string;
}): Promise<{ room: GroupRoom; host: Participant }> {
  const { hostDisplayName, museumId, museumName, language = "en", visitPlanId, baseUrl = "" } = params;
  const store = getGroupStore();

  const roomId = generateRoomId(museumName);
  const joinCode = generateJoinCode();
  const hostId = generateParticipantId();
  const now = new Date().toISOString();
  const ttlMs = GROUP_DEFAULTS.roomTtlHours * 60 * 60 * 1000;
  const expiresAt = new Date(Date.now() + ttlMs).toISOString();

  const groupState: GroupTourState = {
    currentStopIndex: 0,
    playbackState: "waiting",
    playbackPositionSec: 0,
    isGroupTogether: true,
    proximityPaused: false,
    activeSplit: null,
    favorites: [],
    participantCount: 1,
    visitPlanId,
  };

  const room: GroupRoom = {
    id: roomId,
    joinUrl: `${baseUrl}/group/${joinCode}`,
    joinCode,
    status: "waiting",
    hostId,
    museumId,
    museumName,
    language,
    maxParticipants: GROUP_DEFAULTS.maxParticipants,
    createdAt: now,
    expiresAt,
    groupState,
  };

  const host: Participant = {
    id: hostId,
    displayName: hostDisplayName,
    avatarColor: GROUP_DEFAULTS.avatarColors[0],
    role: "host",
    connectionStatus: "connected",
    currentStopIndex: 0,
    isPlaying: false,
    stepsSinceLastSync: 0,
    lastHeartbeat: now,
    joinedAt: now,
  };

  // Persist to store
  await store.setRoom(room);
  await store.setParticipant(roomId, host);
  await store.setJoinCode(joinCode, roomId, GROUP_DEFAULTS.roomTtlHours * 60 * 60);

  // System message
  await addSystemMessage(roomId, `${hostDisplayName} created the group tour`);

  return { room, host };
}

/**
 * Join an existing room by code.
 * Returns the room and the new participant, or an error.
 */
export async function joinRoom(params: {
  joinCode: string;
  displayName: string;
}): Promise<{ room: GroupRoom; participant: Participant; participants: Participant[] } | { error: string }> {
  const { joinCode, displayName } = params;
  const store = getGroupStore();

  const room = await store.getRoomByCode(joinCode);
  if (!room || room.status === "expired" || room.status === "completed") {
    return { error: "Room not found. Check the code and try again." };
  }

  const participants = await store.getParticipants(room.id);
  const activeCount = participants.filter((p) => p.connectionStatus !== "disconnected").length;

  if (activeCount >= room.maxParticipants) {
    return { error: `Room is full (max ${room.maxParticipants} participants).` };
  }

  // Deduplicate display name
  const existingNames = participants.map((p) => p.displayName.toLowerCase());
  let finalName = displayName;
  if (existingNames.includes(displayName.toLowerCase())) {
    finalName = `${displayName} (2)`;
  }

  const existingColors = participants.map((p) => p.avatarColor);
  const participantId = generateParticipantId();
  const now = new Date().toISOString();

  const participant: Participant = {
    id: participantId,
    displayName: finalName,
    avatarColor: assignAvatarColor(existingColors),
    role: "guest",
    connectionStatus: "connected",
    currentStopIndex: room.groupState.currentStopIndex,
    isPlaying: false,
    stepsSinceLastSync: 0,
    lastHeartbeat: now,
    joinedAt: now,
  };

  await store.setParticipant(room.id, participant);

  // Update room participant count
  room.groupState.participantCount = participants.length + 1;
  await store.setRoom(room);

  await addSystemMessage(room.id, `${finalName} joined the tour`);

  const allParticipants = await store.getParticipants(room.id);
  return { room, participant, participants: allParticipants };
}

/**
 * Remove a participant from the room.
 * If the host leaves, promote the oldest guest to host.
 */
export async function leaveRoom(
  roomId: string,
  participantId: string,
): Promise<{ room: GroupRoom; newHost?: Participant } | { error: string }> {
  const store = getGroupStore();

  const room = await store.getRoom(roomId);
  if (!room) return { error: "Room not found." };

  const leaving = await store.getParticipant(roomId, participantId);
  if (!leaving) return { error: "Participant not found." };

  await store.deleteParticipant(roomId, participantId);
  await addSystemMessage(roomId, `${leaving.displayName} left the tour`);

  // Host promotion
  let newHost: Participant | undefined;
  const remaining = await store.getParticipants(roomId);

  if (leaving.role === "host" && remaining.length > 0) {
    const sorted = remaining.sort(
      (a, b) => new Date(a.joinedAt).getTime() - new Date(b.joinedAt).getTime(),
    );
    newHost = { ...sorted[0], role: "host" as ParticipantRole };
    await store.setParticipant(roomId, newHost);
    room.hostId = newHost.id;
    await addSystemMessage(roomId, `${newHost.displayName} is now the host`);
  }

  // If no participants left, complete the room
  if (remaining.length === 0) {
    room.status = "completed";
  }

  room.groupState.participantCount = remaining.length;
  await store.setRoom(room);

  return { room, newHost };
}

// =============================================================================
// ROOM STATE QUERIES
// =============================================================================

/** Get room by ID */
export async function getRoom(roomId: string): Promise<GroupRoom | undefined> {
  const room = await getGroupStore().getRoom(roomId);
  return room ?? undefined;
}

/** Get room by join code */
export async function getRoomByCode(joinCode: string): Promise<GroupRoom | undefined> {
  const room = await getGroupStore().getRoomByCode(joinCode);
  return room ?? undefined;
}

/** Get all participants in a room */
export async function getParticipants(roomId: string): Promise<Participant[]> {
  return getGroupStore().getParticipants(roomId);
}

/** Get a specific participant */
export async function getParticipant(roomId: string, participantId: string): Promise<Participant | undefined> {
  const p = await getGroupStore().getParticipant(roomId, participantId);
  return p ?? undefined;
}

/** Update participant state (heartbeat, step count, stop index) */
export async function updateParticipant(
  roomId: string,
  participantId: string,
  updates: Partial<Pick<Participant, "stepsSinceLastSync" | "currentStopIndex" | "isPlaying" | "connectionStatus">>,
): Promise<Participant | undefined> {
  const store = getGroupStore();
  const participant = await store.getParticipant(roomId, participantId);
  if (!participant) return undefined;

  if (updates.stepsSinceLastSync !== undefined) participant.stepsSinceLastSync = updates.stepsSinceLastSync;
  if (updates.currentStopIndex !== undefined) participant.currentStopIndex = updates.currentStopIndex;
  if (updates.isPlaying !== undefined) participant.isPlaying = updates.isPlaying;
  if (updates.connectionStatus !== undefined) participant.connectionStatus = updates.connectionStatus;
  participant.lastHeartbeat = new Date().toISOString();

  await store.setParticipant(roomId, participant);
  return participant;
}

// =============================================================================
// ROOM STATE MUTATIONS (host-only in production)
// =============================================================================

/** Update room status */
export async function updateRoomStatus(roomId: string, status: RoomStatus): Promise<GroupRoom | undefined> {
  const store = getGroupStore();
  const room = await store.getRoom(roomId);
  if (!room) return undefined;
  room.status = status;
  await store.setRoom(room);
  return room;
}

/** Update playback state and sync position */
export async function updatePlaybackState(
  roomId: string,
  state: "playing" | "paused" | "transitioning" | "waiting",
  positionSec?: number,
  stopIndex?: number,
): Promise<GroupTourState | undefined> {
  const store = getGroupStore();
  const room = await store.getRoom(roomId);
  if (!room) return undefined;

  room.groupState.playbackState = state;
  if (positionSec !== undefined) room.groupState.playbackPositionSec = positionSec;
  if (stopIndex !== undefined) room.groupState.currentStopIndex = stopIndex;

  await store.setRoom(room);
  return room.groupState;
}

/** Set proximity pause */
export async function setProximityPause(roomId: string, paused: boolean): Promise<void> {
  const store = getGroupStore();
  const room = await store.getRoom(roomId);
  if (!room) return;
  room.groupState.proximityPaused = paused;
  if (paused) room.groupState.playbackState = "paused";
  await store.setRoom(room);
}

/** Set active split plan */
export async function setActiveSplit(roomId: string, split: SplitPlan | null): Promise<void> {
  const store = getGroupStore();
  const room = await store.getRoom(roomId);
  if (!room) return;
  room.groupState.activeSplit = split;
  if (split) {
    room.status = "split";
  } else if (room.status === "split") {
    room.status = "active";
  }
  await store.setRoom(room);
}

// =============================================================================
// CHAT MESSAGES
// =============================================================================

/** Add a chat message */
export async function addMessage(roomId: string, message: GroupMessage): Promise<void> {
  await getGroupStore().addMessage(roomId, message);
}

/** Add a system message */
async function addSystemMessage(roomId: string, content: string): Promise<void> {
  await addMessage(roomId, {
    id: generateParticipantId(),
    roomId,
    senderId: "system",
    senderName: "System",
    senderColor: "#888888",
    type: "system",
    content,
    timestamp: new Date().toISOString(),
  });
}

/** Get recent messages */
export async function getMessages(roomId: string, limit = 50): Promise<GroupMessage[]> {
  return getGroupStore().getMessages(roomId, limit);
}

// =============================================================================
// FAVORITES
// =============================================================================

/** Add a group favorite */
export async function addFavorite(
  roomId: string,
  participantId: string,
  participantName: string,
  stopIndex: number,
  stopTitle: string,
  note?: string,
): Promise<GroupFavorite | undefined> {
  const store = getGroupStore();

  // Check for duplicate
  const existing = await store.getFavorites(roomId);
  const dup = existing.find((f) => f.stopIndex === stopIndex && f.addedBy === participantId);
  if (dup) return dup;

  const favorite: GroupFavorite = {
    id: generateParticipantId(),
    roomId,
    addedBy: participantId,
    addedByName: participantName,
    stopIndex,
    stopTitle,
    note,
    addedAt: new Date().toISOString(),
  };

  await store.addFavorite(roomId, favorite);

  // Update room state
  const room = await store.getRoom(roomId);
  if (room) {
    room.groupState.favorites = [...existing, favorite];
    await store.setRoom(room);
  }

  return favorite;
}

/** Get group favorites */
export async function getFavorites(roomId: string): Promise<GroupFavorite[]> {
  return getGroupStore().getFavorites(roomId);
}

// =============================================================================
// POST-TOUR SUMMARY
// =============================================================================

/** Generate the group tour summary for all participants */
export async function generateGroupSummary(roomId: string, baseUrl = ""): Promise<GroupTourSummary | undefined> {
  const store = getGroupStore();
  const room = await store.getRoom(roomId);
  if (!room) return undefined;

  const participants = await store.getParticipants(roomId);
  const favorites = await store.getFavorites(roomId);
  const messages = await store.getMessages(roomId, 500);

  const startTime = new Date(room.createdAt).getTime();
  const endTime = Date.now();
  const totalDurationMin = Math.round((endTime - startTime) / 60000);

  const chatHighlights = messages.filter((m) => m.type !== "system").slice(-10);

  return {
    roomId: room.id,
    museumName: room.museumName,
    tourDate: room.createdAt,
    totalDurationMin,
    participantCount: participants.length,
    participants: participants.map((p) => ({
      displayName: p.displayName,
      avatarColor: p.avatarColor,
      stopsVisited: p.currentStopIndex + 1,
      favoriteCount: favorites.filter((f) => f.addedBy === p.id).length,
    })),
    groupFavorites: favorites,
    chatHighlights,
    stopsCompleted: room.groupState.currentStopIndex + 1,
    totalStops: 0,
    summaryUrl: `${baseUrl}/group/${room.joinCode}/summary`,
  };
}

// =============================================================================
// ROOM CLEANUP
// =============================================================================

/** Expire rooms older than TTL */
export async function expireStaleRooms(): Promise<number> {
  return getGroupStore().expireStaleRooms();
}
