/**
 * =============================================================================
 * useGroupTour — React Hook for Real-Time Group Tour Sync
 * =============================================================================
 *
 * Connects to a group tour room via SSE (Server-Sent Events) and provides:
 * - Room state (participants, status, favorites, split plan)
 * - Playback sync (guests auto-follow host's position)
 * - Chat (send/receive messages)
 * - Proximity alerts (notification when group drifts apart)
 * - Host controls (skip, pause, split, end tour)
 *
 * Usage:
 *   const group = useGroupTour({ roomId, participantId });
 *   // group.isHost, group.participants, group.sendMessage(), etc.
 *
 * The hook is designed to work alongside useTour():
 * - useTour handles individual playback & TTS
 * - useGroupTour overlays sync, chat, and group state
 * - When group is active, useTour listens for stopIndex changes from the hook
 * =============================================================================
 */

"use client";

import { useState, useEffect, useRef, useCallback, useMemo } from "react";
import type {
  GroupRoom,
  Participant,
  GroupMessage,
  GroupFavorite,
  GroupTourState,
  GroupTourSummary,
  SplitPlan,
  ServerEvent,
  ClientEvent,
  MessageType,
  PlaybackSync,
} from "@/lib/group/types";
import { GROUP_DEFAULTS } from "@/lib/group/types";
import { computeSyncAction, ClockSync } from "@/lib/group/sync-engine";

// =============================================================================
// TYPES
// =============================================================================

export interface UseGroupTourOptions {
  /** Room ID to connect to */
  roomId: string;
  /** This participant's ID (from join/create response) */
  participantId: string;
  /** Callback when host changes the stop index */
  onStopChanged?: (stopIndex: number) => void;
  /** Callback when playback should sync to a position */
  onPlaybackSync?: (action: { seek?: number; rate?: number; pause?: boolean }) => void;
  /** Callback when proximity pause triggers */
  onProximityPause?: (paused: boolean) => void;
  /** Callback when tour ends */
  onTourEnded?: (summary: GroupTourSummary) => void;
  /** Callback when rejoin signal is received */
  onRejoinSignal?: (rejoinStopIndex: number) => void;
}

export interface UseGroupTourReturn {
  /** Whether connected to the room */
  isConnected: boolean;
  /** Whether this participant is the host */
  isHost: boolean;
  /** Current room data */
  room: GroupRoom | null;
  /** All participants */
  participants: Participant[];
  /** Chat messages */
  messages: GroupMessage[];
  /** Group favorites */
  favorites: GroupFavorite[];
  /** Current group state */
  groupState: GroupTourState | null;
  /** Active split plan */
  activeSplit: SplitPlan | null;
  /** Split timer remaining seconds */
  splitTimerSeconds: number | null;
  /** Whether playback is proximity-paused */
  isProximityPaused: boolean;
  /** Error message (if any) */
  error: string | null;
  /** Post-tour summary (when tour ends) */
  summary: GroupTourSummary | null;

  // ─── Actions ─────────────────────────────────────────────────────────

  /** Send a chat message */
  sendMessage: (content: string, type?: MessageType) => void;
  /** Add a group favorite */
  addFavorite: (stopIndex: number, stopTitle: string, note?: string) => void;
  /** Send heartbeat with current state */
  sendHeartbeat: (stepsSinceLastSync: number, currentStopIndex: number, isPlaying: boolean) => void;
  /** Host: skip to next/prev stop */
  skipStop: (direction: "next" | "prev") => void;
  /** Host: sync playback state */
  syncPlayback: (stopIndex: number, state: "playing" | "paused", positionSec: number) => void;
  /** Host: start a split */
  startSplit: (rejoinStopIndex: number, durationMinutes: number) => void;
  /** Rejoin from split */
  rejoin: () => void;
  /** Host: end the tour */
  endTour: () => void;
  /** Leave the room */
  leave: () => void;
  /** Disconnect and cleanup */
  disconnect: () => void;
}

// =============================================================================
// HOOK IMPLEMENTATION
// =============================================================================

export function useGroupTour(options: UseGroupTourOptions): UseGroupTourReturn {
  const {
    roomId,
    participantId,
    onStopChanged,
    onPlaybackSync,
    onProximityPause,
    onTourEnded,
    onRejoinSignal,
  } = options;

  // ─── State ──────────────────────────────────────────────────────────
  const [isConnected, setIsConnected] = useState(false);
  const [room, setRoom] = useState<GroupRoom | null>(null);
  const [participants, setParticipants] = useState<Participant[]>([]);
  const [messages, setMessages] = useState<GroupMessage[]>([]);
  const [favorites, setFavorites] = useState<GroupFavorite[]>([]);
  const [groupState, setGroupState] = useState<GroupTourState | null>(null);
  const [activeSplit, setActiveSplit] = useState<SplitPlan | null>(null);
  const [splitTimerSeconds, setSplitTimerSeconds] = useState<number | null>(null);
  const [isProximityPaused, setIsProximityPaused] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [summary, setSummary] = useState<GroupTourSummary | null>(null);

  // ─── Refs ───────────────────────────────────────────────────────────
  const eventSourceRef = useRef<EventSource | null>(null);
  const heartbeatTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const clockSyncRef = useRef(new ClockSync());
  const lastSyncSeqRef = useRef(0);
  const callbackRefs = useRef({ onStopChanged, onPlaybackSync, onProximityPause, onTourEnded, onRejoinSignal });

  // Keep callback refs up to date
  useEffect(() => {
    callbackRefs.current = { onStopChanged, onPlaybackSync, onProximityPause, onTourEnded, onRejoinSignal };
  });

  // ─── Derived ────────────────────────────────────────────────────────
  const isHost = useMemo(
    () => room?.hostId === participantId,
    [room?.hostId, participantId]
  );

  // ─── Send action to server ─────────────────────────────────────────
  const sendEvent = useCallback(
    async (event: ClientEvent) => {
      try {
        const response = await fetch(`/api/group/${roomId}/ws`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ participantId, event }),
        });

        if (!response.ok) {
          const data = await response.json();
          if (data.error) setError(data.error);
        }
      } catch (err) {
        console.error("[GroupTour] Failed to send event:", err);
      }
    },
    [roomId, participantId]
  );

  // ─── Process incoming server events ─────────────────────────────────
  const processEvent = useCallback(
    (event: ServerEvent) => {
      switch (event.type) {
        case "room_state": {
          setRoom(event.room);
          setParticipants(event.participants);
          setGroupState(event.room.groupState);
          setFavorites(event.room.groupState.favorites);
          if (event.room.groupState.activeSplit) {
            setActiveSplit(event.room.groupState.activeSplit);
          }
          setIsConnected(true);
          break;
        }

        case "participant_joined": {
          setParticipants((prev) => {
            const exists = prev.find((p) => p.id === event.participant.id);
            if (exists) return prev.map((p) => (p.id === event.participant.id ? event.participant : p));
            return [...prev, event.participant];
          });
          break;
        }

        case "participant_left": {
          setParticipants((prev) => prev.filter((p) => p.id !== event.participantId));
          break;
        }

        case "playback_update": {
          const sync = event.sync;

          // Skip out-of-order messages
          if (sync.seq <= lastSyncSeqRef.current) break;
          lastSyncSeqRef.current = sync.seq;

          // Clock sync sample
          clockSyncRef.current.addSample(
            Date.now() - 50, // Estimated send time
            sync.serverTimestamp,
            Date.now()
          );

          // Only guests need to sync playback (host is the source)
          if (!isHost) {
            // The actual sync is handled by the calling component via callback
            // We provide the recommended action
            const offset = clockSyncRef.current.getOffset();
            const action = computeSyncAction(
              sync.positionSec, // Guest's position would come from audio player
              sync,
              offset
            );

            if (action.action === "seek" || action.action === "pause") {
              callbackRefs.current.onPlaybackSync?.({
                seek: action.seekTo,
                pause: action.action === "pause",
              });
            } else if (action.action === "adjust_rate") {
              callbackRefs.current.onPlaybackSync?.({
                rate: action.playbackRate,
              });
            }
          }
          break;
        }

        case "stop_changed": {
          setGroupState((prev) =>
            prev ? { ...prev, currentStopIndex: event.stopIndex } : prev
          );
          callbackRefs.current.onStopChanged?.(event.stopIndex);
          break;
        }

        case "proximity_alert": {
          setGroupState((prev) =>
            prev ? { ...prev, isGroupTogether: event.isGroupTogether } : prev
          );
          break;
        }

        case "proximity_pause": {
          setIsProximityPaused(event.paused);
          setGroupState((prev) =>
            prev ? { ...prev, proximityPaused: event.paused } : prev
          );
          callbackRefs.current.onProximityPause?.(event.paused);
          break;
        }

        case "chat_message": {
          setMessages((prev) => [...prev.slice(-499), event.message]);
          break;
        }

        case "favorite_added": {
          setFavorites((prev) => [...prev, event.favorite]);
          break;
        }

        case "split_started": {
          setActiveSplit(event.split);
          break;
        }

        case "split_timer": {
          setSplitTimerSeconds(event.remainingSeconds);
          break;
        }

        case "rejoin_signal": {
          setActiveSplit(null);
          setSplitTimerSeconds(null);
          callbackRefs.current.onRejoinSignal?.(event.rejoinStopIndex);
          break;
        }

        case "tour_ended": {
          setSummary(event.summary);
          callbackRefs.current.onTourEnded?.(event.summary);
          break;
        }

        case "error": {
          setError(event.message);
          // Auto-clear error after 5s
          setTimeout(() => setError(null), 5000);
          break;
        }
      }
    },
    [isHost]
  );

  // ─── SSE Connection ─────────────────────────────────────────────────
  useEffect(() => {
    if (!roomId || !participantId) return;

    const url = `/api/group/${roomId}/ws?participantId=${encodeURIComponent(participantId)}`;
    const es = new EventSource(url);
    eventSourceRef.current = es;

    es.onmessage = (ev) => {
      try {
        const event = JSON.parse(ev.data) as ServerEvent;
        processEvent(event);
      } catch {
        // Invalid JSON
      }
    };

    es.onerror = () => {
      setIsConnected(false);
      // EventSource auto-reconnects
    };

    es.onopen = () => {
      setIsConnected(true);
      setError(null);
    };

    // Start heartbeat
    heartbeatTimerRef.current = setInterval(() => {
      // Send minimal heartbeat — the actual step count comes from the caller
      sendEvent({
        type: "heartbeat",
        stepsSinceLastSync: 0,
        currentStopIndex: 0,
        isPlaying: false,
      });
    }, GROUP_DEFAULTS.heartbeatIntervalMs);

    return () => {
      es.close();
      eventSourceRef.current = null;
      if (heartbeatTimerRef.current) {
        clearInterval(heartbeatTimerRef.current);
        heartbeatTimerRef.current = null;
      }
    };
  }, [roomId, participantId, processEvent, sendEvent]);

  // ─── Actions ────────────────────────────────────────────────────────

  const sendMessage = useCallback(
    (content: string, type: MessageType = "text") => {
      sendEvent({ type: "chat_message", content, messageType: type });
    },
    [sendEvent]
  );

  const addFavoriteAction = useCallback(
    (stopIndex: number, stopTitle: string, note?: string) => {
      sendEvent({ type: "add_favorite", stopIndex, stopTitle, note });
    },
    [sendEvent]
  );

  const sendHeartbeat = useCallback(
    (stepsSinceLastSync: number, currentStopIndex: number, isPlaying: boolean) => {
      sendEvent({ type: "heartbeat", stepsSinceLastSync, currentStopIndex, isPlaying });
    },
    [sendEvent]
  );

  const skipStop = useCallback(
    (direction: "next" | "prev") => {
      sendEvent({ type: "skip_stop", direction });
    },
    [sendEvent]
  );

  const syncPlayback = useCallback(
    (stopIndex: number, state: "playing" | "paused", positionSec: number) => {
      sendEvent({
        type: "playback_sync",
        sync: {
          stopIndex,
          state,
          positionSec,
          serverTimestamp: Date.now(),
          seq: ++lastSyncSeqRef.current,
        },
      });
    },
    [sendEvent]
  );

  const startSplit = useCallback(
    (rejoinStopIndex: number, durationMinutes: number) => {
      sendEvent({ type: "start_split", rejoinStopIndex, durationMinutes });
    },
    [sendEvent]
  );

  const rejoinAction = useCallback(() => {
    sendEvent({ type: "rejoin" });
  }, [sendEvent]);

  const endTour = useCallback(() => {
    sendEvent({ type: "end_tour" });
  }, [sendEvent]);

  const leave = useCallback(() => {
    sendEvent({ type: "leave", roomId });
  }, [sendEvent, roomId]);

  const disconnect = useCallback(() => {
    eventSourceRef.current?.close();
    if (heartbeatTimerRef.current) {
      clearInterval(heartbeatTimerRef.current);
    }
    setIsConnected(false);
  }, []);

  return {
    isConnected,
    isHost,
    room,
    participants,
    messages,
    favorites,
    groupState,
    activeSplit,
    splitTimerSeconds,
    isProximityPaused,
    error,
    summary,
    sendMessage,
    addFavorite: addFavoriteAction,
    sendHeartbeat,
    skipStop,
    syncPlayback,
    startSplit,
    rejoin: rejoinAction,
    endTour,
    leave,
    disconnect,
  };
}
