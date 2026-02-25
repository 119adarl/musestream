/**
 * =============================================================================
 * AUTOPLAY RECOVERY ANALYTICS
 * =============================================================================
 *
 * Tracks:
 *   - autoplay_blocked: Browser prevented audio.play() (NotAllowedError)
 *   - autoplay_recovered: User interacted and audio resumed
 *   - autoplay_recovery_method: How recovery happened (cta_tap | interaction_listener)
 *   - autoplay_recovery_ms: Time from block to recovery
 *
 * All events are anonymous (visitor ID is an opaque hash).
 * =============================================================================
 */

export interface AutoplayBlockedEvent {
  type: "autoplay_blocked";
  timestamp: number;
  museumId: string;
  stopIndex: number;
  userAgent: string;
}

export interface AutoplayRecoveredEvent {
  type: "autoplay_recovered";
  timestamp: number;
  museumId: string;
  stopIndex: number;
  recoveryMethod: "cta_tap" | "interaction_listener";
  recoveryMs: number;
}

export type AutoplayEvent = AutoplayBlockedEvent | AutoplayRecoveredEvent;

const EVENT_LOG: AutoplayEvent[] = [];

export function recordAutoplayBlocked(museumId: string, stopIndex: number): AutoplayBlockedEvent {
  const event: AutoplayBlockedEvent = {
    type: "autoplay_blocked",
    timestamp: Date.now(),
    museumId,
    stopIndex,
    userAgent: typeof navigator !== "undefined" ? navigator.userAgent : "unknown",
  };
  EVENT_LOG.push(event);
  if (typeof window !== "undefined" && process.env.NODE_ENV === "development") {
    console.log("[Analytics] autoplay_blocked", event);
  }
  return event;
}

export function recordAutoplayRecovered(
  museumId: string,
  stopIndex: number,
  recoveryMethod: "cta_tap" | "interaction_listener",
  blockedAt: number,
): AutoplayRecoveredEvent {
  const event: AutoplayRecoveredEvent = {
    type: "autoplay_recovered",
    timestamp: Date.now(),
    museumId,
    stopIndex,
    recoveryMethod,
    recoveryMs: Date.now() - blockedAt,
  };
  EVENT_LOG.push(event);
  if (typeof window !== "undefined" && process.env.NODE_ENV === "development") {
    console.log("[Analytics] autoplay_recovered", event);
  }
  return event;
}

export function getAutoplayEvents(): readonly AutoplayEvent[] {
  return EVENT_LOG;
}

export function getAutoplayStats(): {
  totalBlocked: number;
  totalRecovered: number;
  recoveryRate: number;
  avgRecoveryMs: number;
  byMethod: Record<string, number>;
} {
  const blocked = EVENT_LOG.filter(e => e.type === "autoplay_blocked").length;
  const recovered = EVENT_LOG.filter(e => e.type === "autoplay_recovered") as AutoplayRecoveredEvent[];
  const byMethod: Record<string, number> = {};
  let totalMs = 0;
  for (const r of recovered) {
    byMethod[r.recoveryMethod] = (byMethod[r.recoveryMethod] || 0) + 1;
    totalMs += r.recoveryMs;
  }
  return {
    totalBlocked: blocked,
    totalRecovered: recovered.length,
    recoveryRate: blocked > 0 ? recovered.length / blocked : 0,
    avgRecoveryMs: recovered.length > 0 ? Math.round(totalMs / recovered.length) : 0,
    byMethod,
  };
}
