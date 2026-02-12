/**
 * =============================================================================
 * GROUP TOUR — TYPE DEFINITIONS
 * =============================================================================
 *
 * Types for real-time synchronized group tours.
 *
 * Architecture:
 * - WebSocket for low-latency state sync (playback, navigation, chat)
 * - Redis for room persistence & pub/sub across server instances
 * - WebRTC DataChannel fallback for peer-to-peer sync (offline museum WiFi)
 *
 * Roles:
 * - host:  Created the room, controls playback & stop progression
 * - guest: Follows host, can bookmark, chat, and suggest
 *
 * Privacy:
 * - Guests join without accounts (anonymous display name)
 * - No persistent location tracking — proximity is ephemeral
 * - Room data auto-deleted 24h after tour completion
 * =============================================================================
 */

// =============================================================================
// ROOM
// =============================================================================

/** Room lifecycle status */
export type RoomStatus =
  | "waiting"     // Host created, waiting for guests
  | "active"      // Tour in progress
  | "split"       // Group has split at a landmark
  | "completed"   // Tour finished
  | "expired";    // Room expired (24h TTL)

/** A group tour room */
export interface GroupRoom {
  /** Unique room ID (short, shareable: e.g., "MET-7K2X") */
  id: string;
  /** Full join URL */
  joinUrl: string;
  /** Join code (4 chars, case-insensitive) */
  joinCode: string;
  /** Room status */
  status: RoomStatus;
  /** Host participant ID */
  hostId: string;
  /** Museum being toured */
  museumId: string;
  museumName: string;
  /** Tour language */
  language: string;
  /** Maximum participants (default 8) */
  maxParticipants: number;
  /** Creation time */
  createdAt: string;
  /** Expiry time (24h after creation) */
  expiresAt: string;
  /** Current group state */
  groupState: GroupTourState;
}

// =============================================================================
// PARTICIPANTS
// =============================================================================

/** Participant role */
export type ParticipantRole = "host" | "guest";

/** Connection status */
export type ConnectionStatus = "connected" | "disconnected" | "reconnecting";

/** A participant in the group tour */
export interface Participant {
  /** Unique participant ID (random, ephemeral) */
  id: string;
  /** Display name (self-chosen, no account required) */
  displayName: string;
  /** Avatar color (auto-assigned from palette) */
  avatarColor: string;
  /** Role */
  role: ParticipantRole;
  /** Connection status */
  connectionStatus: ConnectionStatus;
  /** Current stop index this participant is viewing */
  currentStopIndex: number;
  /** Whether their audio is playing */
  isPlaying: boolean;
  /** Estimated step count since last sync (for proximity) */
  stepsSinceLastSync: number;
  /** Last heartbeat timestamp (ISO) */
  lastHeartbeat: string;
  /** Joined at */
  joinedAt: string;
  /** Whether currently in a split subgroup */
  splitGroupId?: string;
}

// =============================================================================
// GROUP TOUR STATE (synchronized across all participants)
// =============================================================================

/** The synchronized state of the group tour */
export interface GroupTourState {
  /** Current stop index (host-controlled) */
  currentStopIndex: number;
  /** Playback state (host-controlled) */
  playbackState: "playing" | "paused" | "transitioning" | "waiting";
  /** Playback position in the current narration (seconds) */
  playbackPositionSec: number;
  /** Whether the group is in proximity (all within threshold) */
  isGroupTogether: boolean;
  /** Auto-paused because participants drifted apart */
  proximityPaused: boolean;
  /** Active split plan (if group has split) */
  activeSplit: SplitPlan | null;
  /** Group favorites (bookmarked stops) */
  favorites: GroupFavorite[];
  /** Total participants */
  participantCount: number;
  /** Tour visit plan ID */
  visitPlanId?: string;
}

// =============================================================================
// PLAYBACK SYNC
// =============================================================================

/** A sync tick sent from host to all guests every ~500ms */
export interface PlaybackSync {
  /** Stop index */
  stopIndex: number;
  /** Playback state */
  state: "playing" | "paused";
  /** Position in narration (seconds, float) */
  positionSec: number;
  /** Server timestamp for latency compensation */
  serverTimestamp: number;
  /** Sequence number for ordering */
  seq: number;
}

// =============================================================================
// CHAT
// =============================================================================

/** Chat message types */
export type MessageType =
  | "text"       // Regular text message
  | "emoji"      // Quick emoji reaction
  | "system"     // System message (join/leave/split)
  | "suggestion" // Guest suggests a stop or action
  | "photo";     // Shared photo (URL only, stored client-side)

/** A chat message */
export interface GroupMessage {
  id: string;
  roomId: string;
  senderId: string;
  senderName: string;
  senderColor: string;
  type: MessageType;
  content: string;
  /** Stop index when message was sent (for context) */
  stopIndex?: number;
  /** Timestamp */
  timestamp: string;
}

// =============================================================================
// FAVORITES
// =============================================================================

/** A group-shared favorite/bookmark */
export interface GroupFavorite {
  id: string;
  roomId: string;
  /** Who bookmarked it */
  addedBy: string;
  addedByName: string;
  /** What was bookmarked */
  stopIndex: number;
  stopTitle: string;
  /** Optional note */
  note?: string;
  /** When */
  addedAt: string;
}

// =============================================================================
// SPLIT / REJOIN
// =============================================================================

/** A plan for the group to split and rejoin */
export interface SplitPlan {
  id: string;
  /** The landmark/stop where the group will rejoin */
  rejoinStopIndex: number;
  rejoinStopTitle: string;
  /** Timer: minutes until rejoin */
  durationMinutes: number;
  /** When the split started */
  startedAt: string;
  /** When the group should rejoin */
  rejoinAt: string;
  /** Subgroups (if any — otherwise everyone is independent) */
  subgroups: SplitSubgroup[];
  /** Status */
  status: "active" | "rejoining" | "completed";
}

/** A subgroup during a split */
export interface SplitSubgroup {
  id: string;
  name: string;
  participantIds: string[];
  /** Optional custom route for this subgroup */
  customStopIndices?: number[];
}

// =============================================================================
// POST-TOUR GROUP SUMMARY
// =============================================================================

/** Shared post-tour summary for the group */
export interface GroupTourSummary {
  roomId: string;
  museumName: string;
  tourDate: string;
  totalDurationMin: number;
  participantCount: number;
  participants: Array<{
    displayName: string;
    avatarColor: string;
    stopsVisited: number;
    favoriteCount: number;
  }>;
  /** Group favorites (all stops bookmarked by anyone) */
  groupFavorites: GroupFavorite[];
  /** Chat highlights (most-reacted messages) */
  chatHighlights: GroupMessage[];
  /** Stops visited by the whole group */
  stopsCompleted: number;
  totalStops: number;
  /** Share URL for the summary page */
  summaryUrl: string;
}

// =============================================================================
// WEBSOCKET EVENTS
// =============================================================================

/** Client → Server events */
export type ClientEvent =
  | { type: "join"; roomId: string; displayName: string; joinCode: string }
  | { type: "leave"; roomId: string }
  | { type: "heartbeat"; stepsSinceLastSync: number; currentStopIndex: number; isPlaying: boolean }
  | { type: "playback_sync"; sync: PlaybackSync }  // host only
  | { type: "skip_stop"; direction: "next" | "prev" }  // host only
  | { type: "chat_message"; content: string; messageType: MessageType }
  | { type: "add_favorite"; stopIndex: number; stopTitle: string; note?: string }
  | { type: "start_split"; rejoinStopIndex: number; durationMinutes: number }
  | { type: "rejoin" }
  | { type: "end_tour" };  // host only

/** Server → Client events */
export type ServerEvent =
  | { type: "room_state"; room: GroupRoom; participants: Participant[] }
  | { type: "participant_joined"; participant: Participant }
  | { type: "participant_left"; participantId: string }
  | { type: "playback_update"; sync: PlaybackSync }
  | { type: "stop_changed"; stopIndex: number; triggeredBy: string }
  | { type: "proximity_alert"; isGroupTogether: boolean; driftedParticipants: string[] }
  | { type: "proximity_pause"; paused: boolean }
  | { type: "chat_message"; message: GroupMessage }
  | { type: "favorite_added"; favorite: GroupFavorite }
  | { type: "split_started"; split: SplitPlan }
  | { type: "split_timer"; remainingSeconds: number }
  | { type: "rejoin_signal"; rejoinStopIndex: number }
  | { type: "tour_ended"; summary: GroupTourSummary }
  | { type: "error"; message: string };

// =============================================================================
// CONFIGURATION
// =============================================================================

/** Default room configuration */
export const GROUP_DEFAULTS = {
  maxParticipants: 8,
  roomTtlHours: 24,
  heartbeatIntervalMs: 3_000,
  syncIntervalMs: 500,
  proximityThresholdSteps: 50, // Steps of drift before proximity alert
  proximityPauseThresholdSteps: 100, // Steps before auto-pause
  maxChatMessageLength: 200,
  maxSplitDurationMinutes: 30,
  avatarColors: [
    "#488B76", // sage
    "#C17A4A", // terracotta
    "#5B8DBE", // blue
    "#9B6B9E", // purple
    "#D4A843", // gold
    "#6B9E8A", // teal
    "#C46B6B", // coral
    "#7B8E6B", // olive
  ],
} as const;
