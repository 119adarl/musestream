/**
 * =============================================================================
 * GROUP TOUR — SPLIT & REJOIN MANAGER
 * =============================================================================
 *
 * Enables "meet back here in 15 min" flows.
 *
 * Use cases:
 * - Family: "Kids go to the dinosaur exhibit, adults stay at Impressionists"
 * - Friends: "Split up for 30 min, meet at the café"
 * - Couples: "Browse at your own pace, rejoin at the gift shop"
 *
 * How it works:
 * 1. Host initiates a split, choosing:
 *    - Rejoin landmark (stop index)
 *    - Timer duration (5–30 min)
 *    - Optional subgroups (otherwise everyone is independent)
 * 2. All participants receive split_started event
 * 3. Timer counts down, broadcasting split_timer every 30s
 * 4. At 2-min warning, all participants get a notification
 * 5. At timer end, rejoin_signal is broadcast
 * 6. Host confirms rejoin → tour resumes as one group
 *
 * During a split:
 * - Playback sync is paused (everyone is independent)
 * - Chat remains active for the whole group
 * - Proximity monitoring is paused
 * - Each subgroup can independently navigate stops
 * =============================================================================
 */

import type { SplitPlan, SplitSubgroup, ServerEvent, Participant } from "./types";
import { GROUP_DEFAULTS } from "./types";

// =============================================================================
// SPLIT PLAN CREATION
// =============================================================================

let splitSeq = 0;
let subgroupSeq = 0;

/** Create a new split plan */
export function createSplitPlan(params: {
  rejoinStopIndex: number;
  rejoinStopTitle: string;
  durationMinutes: number;
  subgroups?: Array<{ name: string; participantIds: string[] }>;
}): SplitPlan {
  const { rejoinStopIndex, rejoinStopTitle, durationMinutes, subgroups } = params;

  // Clamp duration
  const clampedDuration = Math.max(5, Math.min(durationMinutes, GROUP_DEFAULTS.maxSplitDurationMinutes));

  const now = new Date();
  const rejoinAt = new Date(now.getTime() + clampedDuration * 60 * 1000);

  return {
    id: `split_${Date.now().toString(36)}_${++splitSeq}`,
    rejoinStopIndex,
    rejoinStopTitle,
    durationMinutes: clampedDuration,
    startedAt: now.toISOString(),
    rejoinAt: rejoinAt.toISOString(),
    subgroups: (subgroups ?? []).map((sg) => ({
      id: `sg_${++subgroupSeq}`,
      name: sg.name,
      participantIds: sg.participantIds,
    })),
    status: "active",
  };
}

// =============================================================================
// SPLIT TIMER
// =============================================================================

/**
 * Creates a split timer that broadcasts countdown events.
 * Returns a cleanup function.
 */
export function createSplitTimer(
  split: SplitPlan,
  broadcast: (event: ServerEvent) => void,
  onExpire: () => void
): () => void {
  const TICK_INTERVAL_MS = 30_000; // Broadcast every 30s
  const WARNING_THRESHOLD_SEC = 120; // 2-minute warning
  let warningSent = false;

  const timer = setInterval(() => {
    const now = Date.now();
    const rejoinTime = new Date(split.rejoinAt).getTime();
    const remainingMs = rejoinTime - now;
    const remainingSec = Math.max(0, Math.round(remainingMs / 1000));

    // Broadcast remaining time
    broadcast({ type: "split_timer", remainingSeconds: remainingSec });

    // 2-minute warning
    if (remainingSec <= WARNING_THRESHOLD_SEC && !warningSent) {
      warningSent = true;
      broadcast({
        type: "chat_message",
        message: {
          id: `sys_${Date.now().toString(36)}`,
          roomId: "",
          senderId: "system",
          senderName: "System",
          senderColor: "#888888",
          type: "system",
          content: `⏰ 2 minutes until rejoin at "${split.rejoinStopTitle}"!`,
          timestamp: new Date().toISOString(),
        },
      });
    }

    // Timer expired
    if (remainingSec <= 0) {
      clearInterval(timer);
      onExpire();
    }
  }, TICK_INTERVAL_MS);

  return () => clearInterval(timer);
}

// =============================================================================
// REJOIN FLOW
// =============================================================================

/** Process a rejoin signal (host or timer-triggered) */
export function processRejoin(
  split: SplitPlan,
  participants: Participant[]
): { updatedSplit: SplitPlan; events: ServerEvent[] } {
  const updatedSplit: SplitPlan = {
    ...split,
    status: "completed",
  };

  // Clear subgroup assignments from all participants
  for (const p of participants) {
    p.splitGroupId = undefined;
  }

  const events: ServerEvent[] = [
    {
      type: "rejoin_signal",
      rejoinStopIndex: split.rejoinStopIndex,
    },
    {
      type: "chat_message",
      message: {
        id: `sys_${Date.now().toString(36)}`,
        roomId: "",
        senderId: "system",
        senderName: "System",
        senderColor: "#888888",
        type: "system",
        content: `🔄 Time to rejoin! Head to "${split.rejoinStopTitle}"`,
        timestamp: new Date().toISOString(),
      },
    },
  ];

  return { updatedSplit, events };
}

// =============================================================================
// SUBGROUP MANAGEMENT
// =============================================================================

/** Assign a participant to a subgroup */
export function assignToSubgroup(
  split: SplitPlan,
  participantId: string,
  subgroupId: string
): boolean {
  const subgroup = split.subgroups.find((sg) => sg.id === subgroupId);
  if (!subgroup) return false;

  // Remove from any existing subgroup
  for (const sg of split.subgroups) {
    sg.participantIds = sg.participantIds.filter((id) => id !== participantId);
  }

  subgroup.participantIds.push(participantId);
  return true;
}

/** Get the subgroup a participant belongs to */
export function getParticipantSubgroup(
  split: SplitPlan,
  participantId: string
): SplitSubgroup | undefined {
  return split.subgroups.find((sg) => sg.participantIds.includes(participantId));
}

/** Check if all participants have rejoined (everyone at the rejoin stop) */
export function isGroupRejoined(
  split: SplitPlan,
  participants: Participant[]
): boolean {
  const active = participants.filter((p) => p.connectionStatus === "connected");
  return active.every((p) => p.currentStopIndex === split.rejoinStopIndex);
}

// =============================================================================
// SPLIT VALIDATION
// =============================================================================

/** Validate split parameters */
export function validateSplitRequest(params: {
  rejoinStopIndex: number;
  durationMinutes: number;
  totalStops: number;
}): { valid: boolean; error?: string } {
  const { rejoinStopIndex, durationMinutes, totalStops } = params;

  if (rejoinStopIndex < 0 || rejoinStopIndex >= totalStops) {
    return { valid: false, error: "Invalid rejoin stop index." };
  }

  if (durationMinutes < 5) {
    return { valid: false, error: "Split duration must be at least 5 minutes." };
  }

  if (durationMinutes > GROUP_DEFAULTS.maxSplitDurationMinutes) {
    return { valid: false, error: `Split duration cannot exceed ${GROUP_DEFAULTS.maxSplitDurationMinutes} minutes.` };
  }

  return { valid: true };
}
