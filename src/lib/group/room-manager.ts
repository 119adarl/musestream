/**
 * =============================================================================
 * GROUP TOUR — ROOM MANAGER
 * =============================================================================
 *
 * Server-side room lifecycle: create, join, leave, expire.
 * Persists to Prisma (Postgres) with Redis caching for hot state.
 *
 * Join flow:
 * 1. Host calls createRoom() → gets shareable link with 4-char code
 * 2. Guests open link → joinRoom(code, displayName) → get participant ID
 * 3. All participants connect via WebSocket → receive room_state event
 * 4. Host starts tour → room transitions to "active"
 *
 * Security:
 * - Join codes are case-insensitive, expire with the room
 * - No accounts required — participants are anonymous
 * - Host-only actions (skip, end tour) validated server-side
 * - Rooms auto-expire 24h after creation (cron or Redis TTL)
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
  // Take first 3 chars of museum name, uppercased
  const prefix = museumName
    .replace(/[^a-zA-Z]/g, "")
    .slice(0, 3)
    .toUpperCase() || "GRP";
  const suffix = Math.random().toString(36).slice(2, 6).toUpperCase();
  return `${prefix}-${suffix}`;
}

// =============================================================================
// AVATAR COLOR ASSIGNMENT
// =============================================================================

/** Assign next available avatar color */
function assignAvatarColor(existingColors: string[]): string {
  const palette = GROUP_DEFAULTS.avatarColors;
  for (const color of palette) {
    if (!existingColors.includes(color)) return color;
  }
  // Fallback: wrap around
  return palette[existingColors.length % palette.length];
}

// =============================================================================
// ROOM LIFECYCLE (In-memory store for development, Redis-backed in production)
// =============================================================================

/** In-memory room store (replaced by Redis in production) */
const roomStore = new Map<string, GroupRoom>();
const participantStore = new Map<string, Map<string, Participant>>();
const messageStore = new Map<string, GroupMessage[]>();
const favoriteStore = new Map<string, GroupFavorite[]>();

/**
 * Create a new group tour room.
 * Returns the room with a shareable join URL.
 */
export function createRoom(params: {
  hostDisplayName: string;
  museumId: string;
  museumName: string;
  language?: string;
  visitPlanId?: string;
  baseUrl?: string;
}): { room: GroupRoom; host: Participant } {
  const { hostDisplayName, museumId, museumName, language = "en", visitPlanId, baseUrl = "" } = params;

  const roomId = generateRoomId(museumName);
  const joinCode = generateJoinCode();
  const hostId = generateParticipantId();
  const now = new Date().toISOString();
  const expiresAt = new Date(Date.now() + GROUP_DEFAULTS.roomTtlHours * 60 * 60 * 1000).toISOString();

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

  // Persist
  roomStore.set(roomId, room);
  participantStore.set(roomId, new Map([[hostId, host]]));
  messageStore.set(roomId, []);
  favoriteStore.set(roomId, []);

  // System message
  addSystemMessage(roomId, `${hostDisplayName} created the group tour`);

  return { room, host };
}

/**
 * Join an existing room by code.
 * Returns the room and the new participant, or an error.
 */
export function joinRoom(params: {
  joinCode: string;
  displayName: string;
}): { room: GroupRoom; participant: Participant; participants: Participant[] } | { error: string } {
  const { joinCode, displayName } = params;
  const normalized = joinCode.toUpperCase().trim();

  // Find room by join code
  let room: GroupRoom | undefined;
  for (const r of roomStore.values()) {
    if (r.joinCode === normalized && r.status !== "expired" && r.status !== "completed") {
      room = r;
      break;
    }
  }

  if (!room) {
    return { error: "Room not found. Check the code and try again." };
  }

  const participants = participantStore.get(room.id);
  if (!participants) {
    return { error: "Room state corrupted." };
  }

  const activeCount = Array.from(participants.values()).filter(
    (p) => p.connectionStatus !== "disconnected"
  ).length;

  if (activeCount >= room.maxParticipants) {
    return { error: `Room is full (max ${room.maxParticipants} participants).` };
  }

  // Check for duplicate display name
  const existingNames = Array.from(participants.values()).map((p) => p.displayName.toLowerCase());
  let finalName = displayName;
  if (existingNames.includes(displayName.toLowerCase())) {
    finalName = `${displayName} (2)`;
  }

  const existingColors = Array.from(participants.values()).map((p) => p.avatarColor);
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

  participants.set(participantId, participant);

  // Update room participant count
  room.groupState.participantCount = participants.size;

  // System message
  addSystemMessage(room.id, `${finalName} joined the tour`);

  return {
    room,
    participant,
    participants: Array.from(participants.values()),
  };
}

/**
 * Remove a participant from the room.
 * If the host leaves, promote the oldest guest to host.
 */
export function leaveRoom(
  roomId: string,
  participantId: string
): { room: GroupRoom; newHost?: Participant } | { error: string } {
  const room = roomStore.get(roomId);
  if (!room) return { error: "Room not found." };

  const participants = participantStore.get(roomId);
  if (!participants) return { error: "Room state corrupted." };

  const leaving = participants.get(participantId);
  if (!leaving) return { error: "Participant not found." };

  participants.delete(participantId);

  // System message
  addSystemMessage(roomId, `${leaving.displayName} left the tour`);

  // Host promotion
  let newHost: Participant | undefined;
  if (leaving.role === "host" && participants.size > 0) {
    // Promote the oldest remaining guest
    const sorted = Array.from(participants.values()).sort(
      (a, b) => new Date(a.joinedAt).getTime() - new Date(b.joinedAt).getTime()
    );
    newHost = sorted[0];
    newHost.role = "host";
    room.hostId = newHost.id;
    addSystemMessage(roomId, `${newHost.displayName} is now the host`);
  }

  // If no participants left, complete the room
  if (participants.size === 0) {
    room.status = "completed";
  }

  room.groupState.participantCount = participants.size;

  return { room, newHost };
}

// =============================================================================
// ROOM STATE QUERIES
// =============================================================================

/** Get room by ID */
export function getRoom(roomId: string): GroupRoom | undefined {
  return roomStore.get(roomId);
}

/** Get room by join code */
export function getRoomByCode(joinCode: string): GroupRoom | undefined {
  const normalized = joinCode.toUpperCase().trim();
  for (const room of roomStore.values()) {
    if (room.joinCode === normalized) return room;
  }
  return undefined;
}

/** Get all participants in a room */
export function getParticipants(roomId: string): Participant[] {
  const participants = participantStore.get(roomId);
  return participants ? Array.from(participants.values()) : [];
}

/** Get a specific participant */
export function getParticipant(roomId: string, participantId: string): Participant | undefined {
  return participantStore.get(roomId)?.get(participantId);
}

/** Update participant state (heartbeat, step count, stop index) */
export function updateParticipant(
  roomId: string,
  participantId: string,
  updates: Partial<Pick<Participant, "stepsSinceLastSync" | "currentStopIndex" | "isPlaying" | "connectionStatus">>
): Participant | undefined {
  const participant = participantStore.get(roomId)?.get(participantId);
  if (!participant) return undefined;

  if (updates.stepsSinceLastSync !== undefined) participant.stepsSinceLastSync = updates.stepsSinceLastSync;
  if (updates.currentStopIndex !== undefined) participant.currentStopIndex = updates.currentStopIndex;
  if (updates.isPlaying !== undefined) participant.isPlaying = updates.isPlaying;
  if (updates.connectionStatus !== undefined) participant.connectionStatus = updates.connectionStatus;
  participant.lastHeartbeat = new Date().toISOString();

  return participant;
}

// =============================================================================
// ROOM STATE MUTATIONS (host-only in production)
// =============================================================================

/** Update room status */
export function updateRoomStatus(roomId: string, status: RoomStatus): GroupRoom | undefined {
  const room = roomStore.get(roomId);
  if (!room) return undefined;
  room.status = status;
  return room;
}

/** Update playback state and sync position */
export function updatePlaybackState(
  roomId: string,
  state: "playing" | "paused" | "transitioning" | "waiting",
  positionSec?: number,
  stopIndex?: number
): GroupTourState | undefined {
  const room = roomStore.get(roomId);
  if (!room) return undefined;

  room.groupState.playbackState = state;
  if (positionSec !== undefined) room.groupState.playbackPositionSec = positionSec;
  if (stopIndex !== undefined) room.groupState.currentStopIndex = stopIndex;

  return room.groupState;
}

/** Set proximity pause */
export function setProximityPause(roomId: string, paused: boolean): void {
  const room = roomStore.get(roomId);
  if (!room) return;
  room.groupState.proximityPaused = paused;
  if (paused) {
    room.groupState.playbackState = "paused";
  }
}

/** Set active split plan */
export function setActiveSplit(roomId: string, split: SplitPlan | null): void {
  const room = roomStore.get(roomId);
  if (!room) return;
  room.groupState.activeSplit = split;
  if (split) {
    room.status = "split";
  } else if (room.status === "split") {
    room.status = "active";
  }
}

// =============================================================================
// CHAT MESSAGES
// =============================================================================

/** Add a chat message */
export function addMessage(roomId: string, message: GroupMessage): void {
  const messages = messageStore.get(roomId);
  if (messages) {
    messages.push(message);
    // Keep last 500 messages in memory
    if (messages.length > 500) messages.shift();
  }
}

/** Add a system message */
function addSystemMessage(roomId: string, content: string): void {
  addMessage(roomId, {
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
export function getMessages(roomId: string, limit = 50): GroupMessage[] {
  const messages = messageStore.get(roomId) || [];
  return messages.slice(-limit);
}

// =============================================================================
// FAVORITES
// =============================================================================

/** Add a group favorite */
export function addFavorite(
  roomId: string,
  participantId: string,
  participantName: string,
  stopIndex: number,
  stopTitle: string,
  note?: string
): GroupFavorite | undefined {
  const favorites = favoriteStore.get(roomId);
  if (!favorites) return undefined;

  // Check for duplicate
  const existing = favorites.find(
    (f) => f.stopIndex === stopIndex && f.addedBy === participantId
  );
  if (existing) return existing;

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

  favorites.push(favorite);

  // Update room state
  const room = roomStore.get(roomId);
  if (room) room.groupState.favorites = favorites;

  return favorite;
}

/** Get group favorites */
export function getFavorites(roomId: string): GroupFavorite[] {
  return favoriteStore.get(roomId) || [];
}

// =============================================================================
// POST-TOUR SUMMARY
// =============================================================================

/** Generate the group tour summary for all participants */
export function generateGroupSummary(roomId: string, baseUrl = ""): GroupTourSummary | undefined {
  const room = roomStore.get(roomId);
  if (!room) return undefined;

  const participants = getParticipants(roomId);
  const favorites = getFavorites(roomId);
  const messages = getMessages(roomId, 500);

  // Calculate duration
  const startTime = new Date(room.createdAt).getTime();
  const endTime = Date.now();
  const totalDurationMin = Math.round((endTime - startTime) / 60000);

  // Find chat highlights (system messages excluded)
  const chatHighlights = messages
    .filter((m) => m.type !== "system")
    .slice(-10);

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
    totalStops: 0, // Filled in by caller from visit plan
    summaryUrl: `${baseUrl}/group/${room.joinCode}/summary`,
  };
}

// =============================================================================
// ROOM CLEANUP
// =============================================================================

/** Expire rooms older than TTL */
export function expireStaleRooms(): number {
  const now = Date.now();
  let expired = 0;

  for (const [id, room] of roomStore.entries()) {
    if (new Date(room.expiresAt).getTime() < now && room.status !== "expired") {
      room.status = "expired";
      expired++;
    }
  }

  return expired;
}

// =============================================================================
// HELPERS
// =============================================================================

function generateParticipantId(): string {
  return `p_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
}
