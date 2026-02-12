/**
 * =============================================================================
 * GROUP TOUR — SYNC ENGINE
 * =============================================================================
 *
 * Keeps all participants' playback in lock-step with the host.
 *
 * Synchronization model:
 * 1. Host is the single source of truth for playback position
 * 2. Host emits PlaybackSync ticks every 500ms via WebSocket
 * 3. Guests adjust their local playback to match:
 *    - If drift < 0.5s → do nothing (acceptable jitter)
 *    - If drift 0.5-2s → gradually speed up/slow down playback rate
 *    - If drift > 2s → hard-seek to host position
 * 4. Stop transitions are discrete events (not continuous sync)
 *
 * Latency compensation:
 * - Each sync tick includes a server timestamp
 * - Guests measure their own clock offset on first handshake
 * - Position is adjusted by (serverNow - tickServerTimestamp) / 1000
 *
 * Offline resilience:
 * - If WebSocket drops, guests continue playing locally
 * - On reconnect, they receive the current state and re-sync
 * =============================================================================
 */

import type { PlaybackSync, GroupTourState, Participant, ServerEvent } from "./types";
import { GROUP_DEFAULTS } from "./types";

// =============================================================================
// SYNC TICK GENERATION (Host-side)
// =============================================================================

/** Sequence counter for ordering ticks */
let syncSeq = 0;

/** Create a sync tick from current host state */
export function createSyncTick(
  stopIndex: number,
  state: "playing" | "paused",
  positionSec: number
): PlaybackSync {
  return {
    stopIndex,
    state,
    positionSec,
    serverTimestamp: Date.now(),
    seq: ++syncSeq,
  };
}

// =============================================================================
// CLIENT-SIDE SYNC LOGIC
// =============================================================================

/** Drift thresholds (seconds) */
const DRIFT_IGNORE = 0.5;
const DRIFT_GRADUAL = 2.0;

/** Playback rate adjustments */
const RATE_CATCHUP = 1.05;     // 5% faster to catch up
const RATE_SLOWDOWN = 0.95;    // 5% slower to slow down
const RATE_NORMAL = 1.0;

/** Compute the required sync action for a guest */
export function computeSyncAction(
  localPositionSec: number,
  hostSync: PlaybackSync,
  clockOffsetMs: number
): SyncAction {
  // Adjust host position for network latency
  const latencyCompensation = (Date.now() - hostSync.serverTimestamp - clockOffsetMs) / 1000;
  const adjustedHostPosition = hostSync.positionSec + Math.max(0, latencyCompensation);

  const drift = adjustedHostPosition - localPositionSec;

  if (hostSync.state === "paused") {
    return { action: "pause", seekTo: adjustedHostPosition };
  }

  const absDrift = Math.abs(drift);

  if (absDrift < DRIFT_IGNORE) {
    return { action: "none", playbackRate: RATE_NORMAL };
  }

  if (absDrift < DRIFT_GRADUAL) {
    // Gradually adjust playback rate
    return {
      action: "adjust_rate",
      playbackRate: drift > 0 ? RATE_CATCHUP : RATE_SLOWDOWN,
    };
  }

  // Hard seek for large drift
  return { action: "seek", seekTo: adjustedHostPosition };
}

export type SyncAction =
  | { action: "none"; playbackRate: number }
  | { action: "adjust_rate"; playbackRate: number }
  | { action: "seek"; seekTo: number }
  | { action: "pause"; seekTo: number };

// =============================================================================
// CLOCK OFFSET ESTIMATION
// =============================================================================

/** Estimate clock offset between client and server using ping-pong */
export function estimateClockOffset(
  clientSendTime: number,
  serverTime: number,
  clientReceiveTime: number
): number {
  // Standard NTP-style offset calculation
  const rtt = clientReceiveTime - clientSendTime;
  const offset = serverTime - clientSendTime - rtt / 2;
  return offset;
}

/** Running average of clock offset samples */
export class ClockSync {
  private samples: number[] = [];
  private maxSamples = 10;

  addSample(clientSend: number, serverTime: number, clientReceive: number): void {
    const offset = estimateClockOffset(clientSend, serverTime, clientReceive);
    this.samples.push(offset);
    if (this.samples.length > this.maxSamples) this.samples.shift();
  }

  getOffset(): number {
    if (this.samples.length === 0) return 0;
    // Median is more robust than mean for network jitter
    const sorted = [...this.samples].sort((a, b) => a - b);
    return sorted[Math.floor(sorted.length / 2)];
  }
}

// =============================================================================
// STOP TRANSITION SYNC
// =============================================================================

/** 
 * Server-side: when host skips a stop, determine the new state
 * and generate events for all participants.
 */
export function processStopChange(
  currentState: GroupTourState,
  direction: "next" | "prev",
  totalStops: number,
  triggeredBy: string
): { newState: GroupTourState; events: ServerEvent[] } {
  const newIndex =
    direction === "next"
      ? Math.min(currentState.currentStopIndex + 1, totalStops - 1)
      : Math.max(currentState.currentStopIndex - 1, 0);

  if (newIndex === currentState.currentStopIndex) {
    return { newState: currentState, events: [] };
  }

  const newState: GroupTourState = {
    ...currentState,
    currentStopIndex: newIndex,
    playbackState: "transitioning",
    playbackPositionSec: 0,
  };

  const events: ServerEvent[] = [
    { type: "stop_changed", stopIndex: newIndex, triggeredBy },
    {
      type: "playback_update",
      sync: createSyncTick(newIndex, "paused", 0),
    },
  ];

  return { newState, events };
}

// =============================================================================
// FULL STATE SNAPSHOT (for reconnection)
// =============================================================================

/** Generate a full state snapshot for a reconnecting participant */
export function createStateSnapshot(
  state: GroupTourState,
  participants: Participant[]
): PlaybackSync {
  return createSyncTick(
    state.currentStopIndex,
    state.playbackState === "playing" ? "playing" : "paused",
    state.playbackPositionSec
  );
}

// =============================================================================
// HOST SYNC LOOP (server-side timer)
// =============================================================================

/**
 * Creates a sync broadcast interval that sends host state to all guests.
 * Returns a cleanup function.
 */
export function createSyncBroadcaster(
  getRoomState: () => GroupTourState | undefined,
  broadcast: (event: ServerEvent) => void,
  intervalMs = GROUP_DEFAULTS.syncIntervalMs
): () => void {
  const timer = setInterval(() => {
    const state = getRoomState();
    if (!state || state.playbackState !== "playing") return;

    const tick = createSyncTick(
      state.currentStopIndex,
      "playing",
      state.playbackPositionSec
    );

    broadcast({ type: "playback_update", sync: tick });
  }, intervalMs);

  return () => clearInterval(timer);
}
