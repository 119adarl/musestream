/**
 * =============================================================================
 * GROUP TOUR — PROXIMITY MONITOR
 * =============================================================================
 *
 * Detects when participants drift apart and auto-pauses playback.
 *
 * How it works:
 * 1. Each participant reports their step count every heartbeat (3s)
 * 2. Server computes step delta between each pair of participants
 * 3. If any participant's step delta exceeds the threshold, emit alert
 * 4. If step delta exceeds the pause threshold, auto-pause all playback
 * 5. When group reconvenes (deltas drop below threshold), resume
 *
 * Why step count and not GPS?
 * - Museums often have poor GPS reception (thick walls, underground)
 * - Step counting works indoors via accelerometer (already implemented)
 * - We compare relative drift, not absolute position
 * - Privacy: no location data is stored or transmitted
 *
 * Limitations:
 * - Can't detect if someone stays still while others walk (they diverge)
 * - Works best when all participants are walking together
 * - Not meant to be a GPS substitute — it's a soft hint
 * =============================================================================
 */

import type { Participant, ServerEvent } from "./types";
import { GROUP_DEFAULTS } from "./types";

// =============================================================================
// PROXIMITY STATE
// =============================================================================

export interface ProximityState {
  /** Whether all participants are considered together */
  isGroupTogether: boolean;
  /** Participant IDs that have drifted from the main group */
  driftedParticipants: string[];
  /** Whether playback has been auto-paused due to drift */
  isPaused: boolean;
  /** Step drift matrix (participant pairs) */
  driftMatrix: Map<string, number>;
  /** Timestamp of last proximity check */
  lastCheckAt: number;
}

/** Create initial proximity state */
export function createProximityState(): ProximityState {
  return {
    isGroupTogether: true,
    driftedParticipants: [],
    isPaused: false,
    driftMatrix: new Map(),
    lastCheckAt: Date.now(),
  };
}

// =============================================================================
// STEP BASELINE TRACKING
// =============================================================================

/**
 * Maintains a rolling baseline of step counts per participant.
 * When the group is confirmed together (e.g., at a stop transition),
 * baselines are reset so drift starts fresh.
 */
export class ProximityTracker {
  private baselines = new Map<string, number>();
  private state: ProximityState;
  private alertThreshold: number;
  private pauseThreshold: number;

  constructor(
    alertThreshold = GROUP_DEFAULTS.proximityThresholdSteps,
    pauseThreshold = GROUP_DEFAULTS.proximityPauseThresholdSteps
  ) {
    this.alertThreshold = alertThreshold;
    this.pauseThreshold = pauseThreshold;
    this.state = createProximityState();
  }

  /** Reset all baselines (e.g., when group arrives at a stop together) */
  resetBaselines(participants: Participant[]): void {
    this.baselines.clear();
    for (const p of participants) {
      this.baselines.set(p.id, p.stepsSinceLastSync);
    }
    this.state.isGroupTogether = true;
    this.state.driftedParticipants = [];
    this.state.isPaused = false;
    this.state.driftMatrix.clear();
  }

  /**
   * Process a heartbeat from a participant.
   * Returns events to broadcast (proximity_alert, proximity_pause).
   */
  processHeartbeat(
    participantId: string,
    stepsSinceLastSync: number,
    allParticipants: Participant[]
  ): ServerEvent[] {
    // Update baseline if not set
    if (!this.baselines.has(participantId)) {
      this.baselines.set(participantId, stepsSinceLastSync);
    }

    const events: ServerEvent[] = [];
    const activeParticipants = allParticipants.filter(
      (p) => p.connectionStatus === "connected"
    );

    // Need at least 2 connected participants for proximity checks
    if (activeParticipants.length < 2) {
      if (!this.state.isGroupTogether) {
        this.state.isGroupTogether = true;
        this.state.driftedParticipants = [];
        events.push({
          type: "proximity_alert",
          isGroupTogether: true,
          driftedParticipants: [],
        });
      }
      return events;
    }

    // Compute drift from the median step count
    const stepDeltas = activeParticipants.map((p) => {
      const baseline = this.baselines.get(p.id) ?? 0;
      return {
        id: p.id,
        delta: Math.abs(p.stepsSinceLastSync - baseline),
      };
    });

    // Median delta represents the "main group" pace
    const sortedDeltas = stepDeltas.map((d) => d.delta).sort((a, b) => a - b);
    const medianDelta = sortedDeltas[Math.floor(sortedDeltas.length / 2)];

    // Find participants who have drifted significantly from the median
    const drifted: string[] = [];
    let maxDrift = 0;

    for (const sd of stepDeltas) {
      const driftFromMedian = Math.abs(sd.delta - medianDelta);
      this.state.driftMatrix.set(sd.id, driftFromMedian);

      if (driftFromMedian > this.alertThreshold) {
        drifted.push(sd.id);
      }
      maxDrift = Math.max(maxDrift, driftFromMedian);
    }

    // State transitions
    const wasTogethered = this.state.isGroupTogether;
    const wasPaused = this.state.isPaused;

    this.state.driftedParticipants = drifted;
    this.state.isGroupTogether = drifted.length === 0;
    this.state.lastCheckAt = Date.now();

    // Emit proximity alert on state change
    if (wasTogethered !== this.state.isGroupTogether) {
      events.push({
        type: "proximity_alert",
        isGroupTogether: this.state.isGroupTogether,
        driftedParticipants: drifted,
      });
    }

    // Auto-pause when drift exceeds pause threshold
    const shouldPause = maxDrift > this.pauseThreshold && !this.state.isPaused;
    const shouldResume = this.state.isPaused && maxDrift < this.alertThreshold;

    if (shouldPause) {
      this.state.isPaused = true;
      events.push({ type: "proximity_pause", paused: true });
    } else if (shouldResume) {
      this.state.isPaused = false;
      events.push({ type: "proximity_pause", paused: false });
    }

    return events;
  }

  /** Get current proximity state */
  getState(): ProximityState {
    return { ...this.state };
  }

  /** Check if playback should be paused */
  isPaused(): boolean {
    return this.state.isPaused;
  }
}

// =============================================================================
// STOP-INDEX PROXIMITY (fallback when step counts unavailable)
// =============================================================================

/**
 * Simpler proximity check based on stop indices.
 * If participants are on different stops, they're "apart".
 * Used as a fallback when accelerometer is unavailable.
 */
export function checkStopIndexProximity(
  participants: Participant[]
): { isGroupTogether: boolean; driftedParticipants: string[] } {
  const active = participants.filter((p) => p.connectionStatus === "connected");
  if (active.length < 2) return { isGroupTogether: true, driftedParticipants: [] };

  // Find the mode (most common) stop index
  const indexCounts = new Map<number, number>();
  for (const p of active) {
    indexCounts.set(p.currentStopIndex, (indexCounts.get(p.currentStopIndex) ?? 0) + 1);
  }

  let modeIndex = 0;
  let modeCount = 0;
  for (const [idx, count] of indexCounts) {
    if (count > modeCount) {
      modeIndex = idx;
      modeCount = count;
    }
  }

  const drifted = active
    .filter((p) => p.currentStopIndex !== modeIndex)
    .map((p) => p.id);

  return {
    isGroupTogether: drifted.length === 0,
    driftedParticipants: drifted,
  };
}
