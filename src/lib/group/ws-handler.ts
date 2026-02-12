/**
 * =============================================================================
 * GROUP TOUR — WEBSOCKET MESSAGE HANDLER
 * =============================================================================
 *
 * Central message router for all group tour WebSocket events.
 * Processes ClientEvents and produces ServerEvents for broadcast.
 *
 * Architecture:
 * - Each room has a "channel" (Map of participant → WebSocket-like sink)
 * - Incoming messages are validated, processed, and fan-out to all participants
 * - The handler is transport-agnostic (works with raw WS, Socket.IO, or SSE)
 *
 * In production:
 * - Redis Pub/Sub for cross-instance broadcasting
 * - Redis Streams for event ordering and replay on reconnect
 * - Redis TTL for room expiry
 * =============================================================================
 */

import type {
  ClientEvent,
  ServerEvent,
  Participant,
  GroupRoom,
  PlaybackSync,
} from "./types";
import {
  createRoom,
  joinRoom,
  leaveRoom,
  getRoom,
  getParticipants,
  getParticipant,
  updateParticipant,
  updateRoomStatus,
  updatePlaybackState,
  setProximityPause,
  setActiveSplit,
  addMessage,
  addFavorite,
  generateGroupSummary,
} from "./room-manager";
import { computeSyncAction, createSyncTick, processStopChange } from "./sync-engine";
import { ProximityTracker } from "./proximity-monitor";
import {
  validateMessage,
  createMessage,
  createSystemMessage,
  checkChatRateLimit,
} from "./chat";
import {
  createSplitPlan,
  createSplitTimer,
  processRejoin,
  validateSplitRequest,
} from "./split-manager";

// =============================================================================
// ROOM CHANNELS (in-memory pub/sub)
// =============================================================================

export type MessageSink = (event: ServerEvent) => void;

/** Maps roomId → participantId → sink */
const channels = new Map<string, Map<string, MessageSink>>();

/** Proximity trackers per room */
const proximityTrackers = new Map<string, ProximityTracker>();

/** Split timer cleanup functions */
const splitTimers = new Map<string, () => void>();

/** Register a participant's message sink */
export function subscribe(roomId: string, participantId: string, sink: MessageSink): void {
  if (!channels.has(roomId)) {
    channels.set(roomId, new Map());
  }
  channels.get(roomId)!.set(participantId, sink);
}

/** Unregister a participant's message sink */
export function unsubscribe(roomId: string, participantId: string): void {
  channels.get(roomId)?.delete(participantId);
  if (channels.get(roomId)?.size === 0) {
    channels.delete(roomId);
  }
}

/** Broadcast an event to all participants in a room */
export function broadcast(roomId: string, event: ServerEvent, exclude?: string): void {
  const sinks = channels.get(roomId);
  if (!sinks) return;

  for (const [pid, sink] of sinks) {
    if (pid !== exclude) {
      try {
        sink(event);
      } catch {
        // Sink failed — participant may have disconnected
      }
    }
  }
}

/** Send an event to a specific participant */
export function sendTo(roomId: string, participantId: string, event: ServerEvent): void {
  const sink = channels.get(roomId)?.get(participantId);
  if (sink) {
    try {
      sink(event);
    } catch {
      // Sink failed
    }
  }
}

// =============================================================================
// MESSAGE HANDLER
// =============================================================================

/**
 * Process an incoming client event.
 * Returns events to send back to the sender (if any).
 */
export function handleClientEvent(
  roomId: string,
  participantId: string,
  event: ClientEvent
): ServerEvent[] {
  const responseEvents: ServerEvent[] = [];

  switch (event.type) {
    // ─── JOIN ─────────────────────────────────────────────────────────
    case "join": {
      const result = joinRoom({
        joinCode: event.joinCode,
        displayName: event.displayName,
      });

      if ("error" in result) {
        return [{ type: "error", message: result.error }];
      }

      // Send full room state to the new participant
      sendTo(roomId, participantId, {
        type: "room_state",
        room: result.room,
        participants: result.participants,
      });

      // Broadcast join to everyone else
      broadcast(roomId, {
        type: "participant_joined",
        participant: result.participant,
      }, participantId);

      break;
    }

    // ─── LEAVE ───────────────────────────────────────────────────────
    case "leave": {
      const participant = getParticipant(roomId, participantId);
      const result = leaveRoom(roomId, participantId);
      unsubscribe(roomId, participantId);

      if ("error" in result) break;

      broadcast(roomId, { type: "participant_left", participantId });

      if (result.newHost) {
        broadcast(roomId, {
          type: "participant_joined",
          participant: result.newHost,
        });
      }

      break;
    }

    // ─── HEARTBEAT ───────────────────────────────────────────────────
    case "heartbeat": {
      updateParticipant(roomId, participantId, {
        stepsSinceLastSync: event.stepsSinceLastSync,
        currentStopIndex: event.currentStopIndex,
        isPlaying: event.isPlaying,
      });

      // Proximity check
      let tracker = proximityTrackers.get(roomId);
      if (!tracker) {
        tracker = new ProximityTracker();
        proximityTrackers.set(roomId, tracker);
      }

      const participants = getParticipants(roomId);
      const proximityEvents = tracker.processHeartbeat(
        participantId,
        event.stepsSinceLastSync,
        participants
      );

      for (const pe of proximityEvents) {
        broadcast(roomId, pe);

        // Auto-pause when participants drift apart
        if (pe.type === "proximity_pause" && pe.paused) {
          setProximityPause(roomId, true);
        } else if (pe.type === "proximity_pause" && !pe.paused) {
          setProximityPause(roomId, false);
        }
      }

      break;
    }

    // ─── PLAYBACK SYNC (host only) ──────────────────────────────────
    case "playback_sync": {
      const room = getRoom(roomId);
      if (!room || room.hostId !== participantId) {
        return [{ type: "error", message: "Only the host can sync playback." }];
      }

      const sync = event.sync;
      updatePlaybackState(roomId, sync.state, sync.positionSec, sync.stopIndex);

      broadcast(roomId, { type: "playback_update", sync }, participantId);
      break;
    }

    // ─── SKIP STOP (host only) ──────────────────────────────────────
    case "skip_stop": {
      const room = getRoom(roomId);
      if (!room || room.hostId !== participantId) {
        return [{ type: "error", message: "Only the host can skip stops." }];
      }

      // Determine total stops (placeholder — in production, look up visit plan)
      const totalStops = 99; // Upper bound, actual bounded by plan

      const { newState, events } = processStopChange(
        room.groupState,
        event.direction,
        totalStops,
        participantId
      );

      room.groupState.currentStopIndex = newState.currentStopIndex;
      room.groupState.playbackState = newState.playbackState;
      room.groupState.playbackPositionSec = newState.playbackPositionSec;

      // Reset proximity baselines on stop change (group is together)
      const tracker = proximityTrackers.get(roomId);
      if (tracker) {
        tracker.resetBaselines(getParticipants(roomId));
      }

      for (const e of events) {
        broadcast(roomId, e);
      }

      break;
    }

    // ─── CHAT ────────────────────────────────────────────────────────
    case "chat_message": {
      if (!checkChatRateLimit(participantId)) {
        return [{ type: "error", message: "Slow down! You're sending messages too fast." }];
      }

      const participant = getParticipant(roomId, participantId);
      if (!participant) break;

      const validation = validateMessage(event.content, event.messageType, participantId);
      if (!validation.valid) {
        return [{ type: "error", message: validation.error || "Invalid message." }];
      }

      const room = getRoom(roomId);
      const message = createMessage({
        roomId,
        senderId: participantId,
        senderName: participant.displayName,
        senderColor: participant.avatarColor,
        type: event.messageType,
        content: validation.sanitized!,
        stopIndex: room?.groupState.currentStopIndex,
      });

      addMessage(roomId, message);
      broadcast(roomId, { type: "chat_message", message });
      break;
    }

    // ─── FAVORITE ────────────────────────────────────────────────────
    case "add_favorite": {
      const participant = getParticipant(roomId, participantId);
      if (!participant) break;

      const favorite = addFavorite(
        roomId,
        participantId,
        participant.displayName,
        event.stopIndex,
        event.stopTitle,
        event.note
      );

      if (favorite) {
        broadcast(roomId, { type: "favorite_added", favorite });
      }
      break;
    }

    // ─── SPLIT ───────────────────────────────────────────────────────
    case "start_split": {
      const room = getRoom(roomId);
      if (!room || room.hostId !== participantId) {
        return [{ type: "error", message: "Only the host can initiate a split." }];
      }

      const validation = validateSplitRequest({
        rejoinStopIndex: event.rejoinStopIndex,
        durationMinutes: event.durationMinutes,
        totalStops: 99,
      });

      if (!validation.valid) {
        return [{ type: "error", message: validation.error! }];
      }

      const split = createSplitPlan({
        rejoinStopIndex: event.rejoinStopIndex,
        rejoinStopTitle: `Stop ${event.rejoinStopIndex + 1}`, // In production, look up title
        durationMinutes: event.durationMinutes,
      });

      setActiveSplit(roomId, split);

      // Start countdown timer
      const cleanup = createSplitTimer(
        split,
        (evt) => broadcast(roomId, evt),
        () => {
          // Timer expired — trigger rejoin
          const participants = getParticipants(roomId);
          const { updatedSplit, events } = processRejoin(split, participants);
          setActiveSplit(roomId, null);
          for (const e of events) {
            broadcast(roomId, e);
          }
        }
      );
      splitTimers.set(roomId, cleanup);

      broadcast(roomId, { type: "split_started", split });

      // System message
      const sysMsg = createSystemMessage(
        roomId,
        `🔀 Group split! Meet back at "${split.rejoinStopTitle}" in ${split.durationMinutes} minutes.`
      );
      addMessage(roomId, sysMsg);
      broadcast(roomId, { type: "chat_message", message: sysMsg });

      break;
    }

    // ─── REJOIN ──────────────────────────────────────────────────────
    case "rejoin": {
      const room = getRoom(roomId);
      if (!room?.groupState.activeSplit) break;

      // Cancel split timer
      const timerCleanup = splitTimers.get(roomId);
      if (timerCleanup) {
        timerCleanup();
        splitTimers.delete(roomId);
      }

      const participants = getParticipants(roomId);
      const { updatedSplit, events } = processRejoin(
        room.groupState.activeSplit,
        participants
      );

      setActiveSplit(roomId, null);

      for (const e of events) {
        broadcast(roomId, e);
      }

      break;
    }

    // ─── END TOUR (host only) ────────────────────────────────────────
    case "end_tour": {
      const room = getRoom(roomId);
      if (!room || room.hostId !== participantId) {
        return [{ type: "error", message: "Only the host can end the tour." }];
      }

      updateRoomStatus(roomId, "completed");

      const summary = generateGroupSummary(roomId);
      if (summary) {
        broadcast(roomId, { type: "tour_ended", summary });
      }

      // Cleanup
      proximityTrackers.delete(roomId);
      const timer = splitTimers.get(roomId);
      if (timer) {
        timer();
        splitTimers.delete(roomId);
      }

      break;
    }
  }

  return responseEvents;
}

// =============================================================================
// CONNECTION LIFECYCLE
// =============================================================================

/** Handle a new WebSocket connection */
export function handleConnection(
  roomId: string,
  participantId: string,
  sink: MessageSink
): void {
  subscribe(roomId, participantId, sink);

  // Mark as connected
  updateParticipant(roomId, participantId, { connectionStatus: "connected" });

  // Send current room state
  const room = getRoom(roomId);
  const participants = getParticipants(roomId);

  if (room) {
    sink({
      type: "room_state",
      room,
      participants,
    });
  }
}

/** Handle a WebSocket disconnection */
export function handleDisconnection(roomId: string, participantId: string): void {
  unsubscribe(roomId, participantId);

  // Mark as disconnected (don't remove yet — allow reconnect)
  updateParticipant(roomId, participantId, { connectionStatus: "disconnected" });

  const participant = getParticipant(roomId, participantId);
  if (participant) {
    broadcast(roomId, {
      type: "chat_message",
      message: createSystemMessage(roomId, `${participant.displayName} disconnected`),
    });
  }
}

/** Handle a WebSocket reconnection */
export function handleReconnection(
  roomId: string,
  participantId: string,
  sink: MessageSink
): void {
  subscribe(roomId, participantId, sink);
  updateParticipant(roomId, participantId, { connectionStatus: "connected" });

  // Send full state for resync
  const room = getRoom(roomId);
  const participants = getParticipants(roomId);

  if (room) {
    sink({
      type: "room_state",
      room,
      participants,
    });
  }

  const participant = getParticipant(roomId, participantId);
  if (participant) {
    broadcast(roomId, {
      type: "chat_message",
      message: createSystemMessage(roomId, `${participant.displayName} reconnected`),
    }, participantId);
  }
}
