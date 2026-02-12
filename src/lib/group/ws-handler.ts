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
 *   on the LOCAL instance
 * - Redis Pub/Sub bridges events across server instances:
 *   broadcast() → publish to Redis channel → all instances deliver to
 *   their local sinks
 * - Redis Streams store the last 1000 events per room for reconnect replay
 *
 * Reconnect semantics:
 * - When a participant reconnects, they send their lastEventId
 * - The handler replays all events since that ID from the Redis Stream
 * - This ensures no events are lost during brief disconnections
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
import { getGroupStore } from "./redis-store";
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
// LOCAL CHANNELS (per-instance message sinks)
// =============================================================================
// These remain in-memory because they hold WebSocket/SSE callbacks that are
// bound to the current process. Redis Pub/Sub bridges across instances.

export type MessageSink = (event: ServerEvent) => void;

/** Maps roomId → participantId → sink (local instance only) */
const channels = new Map<string, Map<string, MessageSink>>();

/** Proximity trackers per room (local instance) */
const proximityTrackers = new Map<string, ProximityTracker>();

/** Split timer cleanup functions (local instance — only host's instance runs timer) */
const splitTimers = new Map<string, () => void>();

/** Track which rooms this instance has subscribed to via Redis Pub/Sub */
const subscribedRooms = new Set<string>();

// =============================================================================
// LOCAL CHANNEL OPERATIONS
// =============================================================================

/** Register a participant's message sink on this instance */
export function subscribeLocal(roomId: string, participantId: string, sink: MessageSink): void {
  if (!channels.has(roomId)) {
    channels.set(roomId, new Map());
  }
  channels.get(roomId)!.set(participantId, sink);
}

/** Unregister a participant's message sink */
export function unsubscribeLocal(roomId: string, participantId: string): void {
  channels.get(roomId)?.delete(participantId);
  if (channels.get(roomId)?.size === 0) {
    channels.delete(roomId);
  }
}

/** Deliver an event to all LOCAL sinks in a room */
function deliverLocally(roomId: string, event: ServerEvent, exclude?: string): void {
  const sinks = channels.get(roomId);
  if (!sinks) return;

  for (const [pid, sink] of sinks) {
    if (pid !== exclude) {
      try { sink(event); } catch { /* sink closed */ }
    }
  }
}

/** Send an event to a specific local participant */
function sendToLocal(roomId: string, participantId: string, event: ServerEvent): void {
  const sink = channels.get(roomId)?.get(participantId);
  if (sink) {
    try { sink(event); } catch { /* sink closed */ }
  }
}

// =============================================================================
// CROSS-INSTANCE BROADCAST (via Redis Pub/Sub)
// =============================================================================

/**
 * Broadcast an event to ALL participants in a room across ALL server instances.
 *
 * Flow:
 * 1. Deliver to local sinks immediately (zero latency)
 * 2. Publish to Redis Pub/Sub channel (other instances pick it up)
 * 3. Append to Redis Stream (for reconnect replay)
 */
export async function broadcast(roomId: string, event: ServerEvent, exclude?: string): Promise<void> {
  const store = getGroupStore();

  // 1. Local delivery (immediate)
  deliverLocally(roomId, event, exclude);

  // 2. Publish to Redis for other instances (if Redis-backed)
  if (store.isRedis()) {
    await store.publish(roomId, event);
  }

  // 3. Append to event stream for reconnect replay
  await store.appendEvent(roomId, event);
}

/** Send an event to a specific participant (local only — targeted delivery) */
export async function sendTo(roomId: string, participantId: string, event: ServerEvent): Promise<void> {
  sendToLocal(roomId, participantId, event);
}

/**
 * Ensure this instance is subscribed to Redis Pub/Sub for a room.
 * When a message arrives via Pub/Sub, deliver to all local sinks.
 */
async function ensureRoomSubscribed(roomId: string): Promise<void> {
  const store = getGroupStore();
  if (!store.isRedis() || subscribedRooms.has(roomId)) return;

  subscribedRooms.add(roomId);
  await store.subscribe(roomId, (event: ServerEvent) => {
    // Deliver to local sinks (from another instance via Pub/Sub)
    deliverLocally(roomId, event);
  });
}

/** Unsubscribe from Redis Pub/Sub for a room when no local sinks remain */
async function maybeUnsubscribeRoom(roomId: string): Promise<void> {
  if (!subscribedRooms.has(roomId)) return;
  if (channels.has(roomId) && channels.get(roomId)!.size > 0) return;

  subscribedRooms.delete(roomId);
  await getGroupStore().unsubscribe(roomId);
}

// =============================================================================
// SUBSCRIBE / UNSUBSCRIBE (public API combines local + Redis)
// =============================================================================

/** Register a participant and subscribe to cross-instance events */
export async function subscribe(roomId: string, participantId: string, sink: MessageSink): Promise<void> {
  subscribeLocal(roomId, participantId, sink);
  await ensureRoomSubscribed(roomId);
}

/** Unregister a participant and maybe unsub from Redis */
export async function unsubscribe(roomId: string, participantId: string): Promise<void> {
  unsubscribeLocal(roomId, participantId);
  await maybeUnsubscribeRoom(roomId);
}

// =============================================================================
// MESSAGE HANDLER (async)
// =============================================================================

/**
 * Process an incoming client event.
 * Returns events to send back to the sender (if any).
 */
export async function handleClientEvent(
  roomId: string,
  participantId: string,
  event: ClientEvent,
): Promise<ServerEvent[]> {
  const responseEvents: ServerEvent[] = [];

  switch (event.type) {
    // ─── JOIN ─────────────────────────────────────────────────────────
    case "join": {
      const result = await joinRoom({
        joinCode: event.joinCode,
        displayName: event.displayName,
      });

      if ("error" in result) {
        return [{ type: "error", message: result.error }];
      }

      await sendTo(roomId, participantId, {
        type: "room_state",
        room: result.room,
        participants: result.participants,
      });

      await broadcast(roomId, {
        type: "participant_joined",
        participant: result.participant,
      }, participantId);

      break;
    }

    // ─── LEAVE ───────────────────────────────────────────────────────
    case "leave": {
      const result = await leaveRoom(roomId, participantId);
      await unsubscribe(roomId, participantId);

      if ("error" in result) break;

      await broadcast(roomId, { type: "participant_left", participantId });

      if (result.newHost) {
        await broadcast(roomId, {
          type: "participant_joined",
          participant: result.newHost,
        });
      }

      break;
    }

    // ─── HEARTBEAT ───────────────────────────────────────────────────
    case "heartbeat": {
      await updateParticipant(roomId, participantId, {
        stepsSinceLastSync: event.stepsSinceLastSync,
        currentStopIndex: event.currentStopIndex,
        isPlaying: event.isPlaying,
      });

      // Proximity check (local instance only — one instance manages per room)
      let tracker = proximityTrackers.get(roomId);
      if (!tracker) {
        tracker = new ProximityTracker();
        proximityTrackers.set(roomId, tracker);
      }

      const participants = await getParticipants(roomId);
      const proximityEvents = tracker.processHeartbeat(
        participantId,
        event.stepsSinceLastSync,
        participants,
      );

      for (const pe of proximityEvents) {
        await broadcast(roomId, pe);

        if (pe.type === "proximity_pause" && pe.paused) {
          await setProximityPause(roomId, true);
        } else if (pe.type === "proximity_pause" && !pe.paused) {
          await setProximityPause(roomId, false);
        }
      }

      break;
    }

    // ─── PLAYBACK SYNC (host only) ──────────────────────────────────
    case "playback_sync": {
      const room = await getRoom(roomId);
      if (!room || room.hostId !== participantId) {
        return [{ type: "error", message: "Only the host can sync playback." }];
      }

      const sync = event.sync;
      await updatePlaybackState(roomId, sync.state, sync.positionSec, sync.stopIndex);

      await broadcast(roomId, { type: "playback_update", sync }, participantId);
      break;
    }

    // ─── SKIP STOP (host only) ──────────────────────────────────────
    case "skip_stop": {
      const room = await getRoom(roomId);
      if (!room || room.hostId !== participantId) {
        return [{ type: "error", message: "Only the host can skip stops." }];
      }

      const totalStops = 99;
      const { newState, events } = processStopChange(
        room.groupState,
        event.direction,
        totalStops,
        participantId,
      );

      room.groupState.currentStopIndex = newState.currentStopIndex;
      room.groupState.playbackState = newState.playbackState;
      room.groupState.playbackPositionSec = newState.playbackPositionSec;

      const tracker = proximityTrackers.get(roomId);
      if (tracker) {
        const participants = await getParticipants(roomId);
        tracker.resetBaselines(participants);
      }

      for (const e of events) {
        await broadcast(roomId, e);
      }

      break;
    }

    // ─── CHAT ────────────────────────────────────────────────────────
    case "chat_message": {
      const allowed = await checkChatRateLimit(participantId);
      if (!allowed) {
        return [{ type: "error", message: "Slow down! You're sending messages too fast." }];
      }

      const participant = await getParticipant(roomId, participantId);
      if (!participant) break;

      const validation = validateMessage(event.content, event.messageType, participantId);
      if (!validation.valid) {
        return [{ type: "error", message: validation.error || "Invalid message." }];
      }

      const room = await getRoom(roomId);
      const message = createMessage({
        roomId,
        senderId: participantId,
        senderName: participant.displayName,
        senderColor: participant.avatarColor,
        type: event.messageType,
        content: validation.sanitized!,
        stopIndex: room?.groupState.currentStopIndex,
      });

      await addMessage(roomId, message);
      await broadcast(roomId, { type: "chat_message", message });
      break;
    }

    // ─── FAVORITE ────────────────────────────────────────────────────
    case "add_favorite": {
      const participant = await getParticipant(roomId, participantId);
      if (!participant) break;

      const favorite = await addFavorite(
        roomId,
        participantId,
        participant.displayName,
        event.stopIndex,
        event.stopTitle,
        event.note,
      );

      if (favorite) {
        await broadcast(roomId, { type: "favorite_added", favorite });
      }
      break;
    }

    // ─── SPLIT ───────────────────────────────────────────────────────
    case "start_split": {
      const room = await getRoom(roomId);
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
        rejoinStopTitle: `Stop ${event.rejoinStopIndex + 1}`,
        durationMinutes: event.durationMinutes,
      });

      await setActiveSplit(roomId, split);

      const cleanup = createSplitTimer(
        split,
        (evt) => { broadcast(roomId, evt); },
        async () => {
          const participants = await getParticipants(roomId);
          const { events: rejoinEvents } = processRejoin(split, participants);
          await setActiveSplit(roomId, null);
          for (const e of rejoinEvents) {
            await broadcast(roomId, e);
          }
        },
      );
      splitTimers.set(roomId, cleanup);

      await broadcast(roomId, { type: "split_started", split });

      const sysMsg = createSystemMessage(
        roomId,
        `🔀 Group split! Meet back at "${split.rejoinStopTitle}" in ${split.durationMinutes} minutes.`,
      );
      await addMessage(roomId, sysMsg);
      await broadcast(roomId, { type: "chat_message", message: sysMsg });

      break;
    }

    // ─── REJOIN ──────────────────────────────────────────────────────
    case "rejoin": {
      const room = await getRoom(roomId);
      if (!room?.groupState.activeSplit) break;

      const timerCleanup = splitTimers.get(roomId);
      if (timerCleanup) {
        timerCleanup();
        splitTimers.delete(roomId);
      }

      const participants = await getParticipants(roomId);
      const { events: rejoinEvents } = processRejoin(
        room.groupState.activeSplit,
        participants,
      );

      await setActiveSplit(roomId, null);

      for (const e of rejoinEvents) {
        await broadcast(roomId, e);
      }

      break;
    }

    // ─── END TOUR (host only) ────────────────────────────────────────
    case "end_tour": {
      const room = await getRoom(roomId);
      if (!room || room.hostId !== participantId) {
        return [{ type: "error", message: "Only the host can end the tour." }];
      }

      await updateRoomStatus(roomId, "completed");

      const summary = await generateGroupSummary(roomId);
      if (summary) {
        await broadcast(roomId, { type: "tour_ended", summary });
      }

      // Cleanup local state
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

/** Handle a new WebSocket/SSE connection */
export async function handleConnection(
  roomId: string,
  participantId: string,
  sink: MessageSink,
): Promise<void> {
  await subscribe(roomId, participantId, sink);

  await updateParticipant(roomId, participantId, { connectionStatus: "connected" });

  const room = await getRoom(roomId);
  const participants = await getParticipants(roomId);

  if (room) {
    sink({
      type: "room_state",
      room,
      participants,
    });
  }
}

/** Handle a WebSocket/SSE disconnection */
export async function handleDisconnection(roomId: string, participantId: string): Promise<void> {
  await unsubscribe(roomId, participantId);
  await updateParticipant(roomId, participantId, { connectionStatus: "disconnected" });

  const participant = await getParticipant(roomId, participantId);
  if (participant) {
    await broadcast(roomId, {
      type: "chat_message",
      message: createSystemMessage(roomId, `${participant.displayName} disconnected`),
    });
  }
}

/**
 * Handle a WebSocket/SSE reconnection.
 *
 * Reconnect semantics:
 * 1. Re-subscribe the participant to local channels + Redis Pub/Sub
 * 2. Mark as connected
 * 3. Replay missed events from Redis Stream since lastEventId
 * 4. Send full room state for complete re-sync
 * 5. Broadcast reconnection notice
 */
export async function handleReconnection(
  roomId: string,
  participantId: string,
  sink: MessageSink,
  lastEventId?: string,
): Promise<void> {
  await subscribe(roomId, participantId, sink);
  await updateParticipant(roomId, participantId, { connectionStatus: "connected" });

  // Replay missed events from Redis Stream
  if (lastEventId) {
    const store = getGroupStore();
    const missed = await store.getEventsSince(roomId, lastEventId);
    for (const { event } of missed) {
      try { sink(event); } catch { break; /* sink closed */ }
    }
  }

  // Send full state for resync
  const room = await getRoom(roomId);
  const participants = await getParticipants(roomId);

  if (room) {
    sink({
      type: "room_state",
      room,
      participants,
    });
  }

  const participant = await getParticipant(roomId, participantId);
  if (participant) {
    await broadcast(roomId, {
      type: "chat_message",
      message: createSystemMessage(roomId, `${participant.displayName} reconnected`),
    }, participantId);
  }
}
