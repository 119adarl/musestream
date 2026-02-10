/**
 * =============================================================================
 * TOUR HEARTBEAT - Periodic guide check-ins
 * =============================================================================
 * 
 * The guide periodically:
 * - Acknowledges progress naturally
 * - Makes small adaptive adjustments (slower/faster/deeper/lighter)
 * - Feels present and attentive
 * 
 * NO explicit controls. Just a guide who's paying attention.
 */

// =============================================================================
// TYPES
// =============================================================================

export type HeartbeatType = 
  | "progress"      // "We're about halfway through"
  | "pace_slower"   // "Let's take our time with this next one"
  | "pace_faster"   // "We're making good time"
  | "depth_deeper"  // "You seem curious - let me share more"
  | "depth_lighter" // "I'll keep this one brief"
  | "energy_check"  // "Still with me?"
  | "encouragement" // "You're doing great"
  | "transition";   // "Now for something different"

export interface HeartbeatSignal {
  type: HeartbeatType;
  phrase: string;
  adjustments: {
    paceMultiplier?: number;  // 0.8 = slower, 1.2 = faster
    depthLevel?: "surface" | "normal" | "deep";
  };
}

export interface TourState {
  currentStopIndex: number;
  totalStops: number;
  stopStartTime: number;        // When current stop started
  stopDurations: number[];      // How long spent at each stop (ms)
  expectedDuration: number;     // Expected stop duration (ms)
  questionsAsked: number;       // Total questions this tour
  questionsThisStop: number;    // Questions at current stop
  skippedStops: number;         // Stops skipped early
  replaysThisStop: number;      // How many times replayed current
  lastHeartbeatStop: number;    // Last stop where heartbeat occurred
  lastHeartbeatType: HeartbeatType | null;
}

// =============================================================================
// PROGRESS PHRASES - Natural acknowledgments
// =============================================================================

const PROGRESS_PHRASES = {
  early: [
    "We're just getting started. There's so much ahead.",
    "This is the beginning of our journey together.",
  ],
  quarterWay: [
    "We're about a quarter of the way through.",
    "Good start. We've got a nice rhythm going.",
  ],
  thirdWay: [
    "We're about a third of the way through.",
    "We've covered some ground. More to discover.",
  ],
  halfway: [
    "We're at the halfway point now.",
    "Halfway there. How are you feeling?",
    "We've seen half of what I wanted to show you.",
  ],
  twoThirds: [
    "We're in the home stretch now.",
    "Just a few more stops ahead.",
    "We're getting close to the end.",
  ],
  almostDone: [
    "Just a couple more stops.",
    "We're nearly there.",
    "Almost done, but these last ones are special.",
  ],
};

const PACE_PHRASES = {
  slower: [
    "Let's take our time with this next one.",
    "No rush here. This one rewards a slower look.",
    "Let's linger a moment.",
  ],
  faster: [
    "We're making good time.",
    "Let's keep this one brief.",
    "I'll give you the highlights here.",
  ],
};

const DEPTH_PHRASES = {
  deeper: [
    "You seem curious. Let me share a bit more.",
    "Since you're interested, there's more to this story.",
    "Let me go a little deeper on this one.",
  ],
  lighter: [
    "I'll keep this one simple.",
    "Just the essentials here.",
    "A quick look at this one.",
  ],
};

const ENERGY_PHRASES = [
  "Still with me?",
  "Take a breath if you need.",
  "We can slow down anytime.",
];

const ENCOURAGEMENT_PHRASES = [
  "You're seeing this museum like a local now.",
  "Great questions today.",
  "You've got a good eye.",
];

const TRANSITION_PHRASES = [
  "Now for something completely different.",
  "Let's shift gears.",
  "This next one is a change of pace.",
];

// =============================================================================
// HEARTBEAT LOGIC
// =============================================================================

/**
 * Determine if a heartbeat should occur and what type
 */
export function checkHeartbeat(state: TourState): HeartbeatSignal | null {
  const progress = state.currentStopIndex / state.totalStops;
  const stopsSinceLastHeartbeat = state.currentStopIndex - state.lastHeartbeatStop;
  
  // Don't heartbeat too frequently (minimum 2 stops apart)
  if (stopsSinceLastHeartbeat < 2) {
    return null;
  }
  
  // Calculate behavioral signals
  const avgDuration = state.stopDurations.length > 0
    ? state.stopDurations.reduce((a, b) => a + b, 0) / state.stopDurations.length
    : state.expectedDuration;
  
  const isLingering = avgDuration > state.expectedDuration * 1.3;
  const isRushing = avgDuration < state.expectedDuration * 0.6;
  const isAsking = state.questionsAsked > state.currentStopIndex * 0.3; // 30%+ stops have questions
  const isSkipping = state.skippedStops > state.currentStopIndex * 0.2; // 20%+ stops skipped
  
  // Priority 1: Progress milestones
  const progressHeartbeat = getProgressHeartbeat(progress, state.lastHeartbeatStop, state.totalStops);
  if (progressHeartbeat) {
    return progressHeartbeat;
  }
  
  // Priority 2: Pace adjustments (every 3-4 stops if pattern detected)
  if (stopsSinceLastHeartbeat >= 3) {
    if (isLingering && state.lastHeartbeatType !== "pace_slower") {
      return {
        type: "pace_slower",
        phrase: randomChoice(PACE_PHRASES.slower),
        adjustments: { paceMultiplier: 0.85 },
      };
    }
    
    if (isRushing && state.lastHeartbeatType !== "pace_faster") {
      return {
        type: "pace_faster",
        phrase: randomChoice(PACE_PHRASES.faster),
        adjustments: { paceMultiplier: 1.15 },
      };
    }
  }
  
  // Priority 3: Depth adjustments based on engagement
  if (stopsSinceLastHeartbeat >= 3) {
    if (isAsking && state.lastHeartbeatType !== "depth_deeper") {
      return {
        type: "depth_deeper",
        phrase: randomChoice(DEPTH_PHRASES.deeper),
        adjustments: { depthLevel: "deep" },
      };
    }
    
    if (isSkipping && state.lastHeartbeatType !== "depth_lighter") {
      return {
        type: "depth_lighter",
        phrase: randomChoice(DEPTH_PHRASES.lighter),
        adjustments: { depthLevel: "surface" },
      };
    }
  }
  
  // Priority 4: Occasional encouragement (if doing well)
  if (stopsSinceLastHeartbeat >= 4 && isAsking && !isSkipping) {
    return {
      type: "encouragement",
      phrase: randomChoice(ENCOURAGEMENT_PHRASES),
      adjustments: {},
    };
  }
  
  // Priority 5: Transition moments (genre/era changes would go here)
  // For now, occasional variety
  if (stopsSinceLastHeartbeat >= 5 && progress > 0.3 && progress < 0.8) {
    if (Math.random() < 0.3) { // 30% chance
      return {
        type: "transition",
        phrase: randomChoice(TRANSITION_PHRASES),
        adjustments: {},
      };
    }
  }
  
  return null;
}

/**
 * Get progress-based heartbeat at milestones
 */
function getProgressHeartbeat(
  progress: number, 
  lastHeartbeatStop: number,
  totalStops: number
): HeartbeatSignal | null {
  // Only trigger at specific milestones, and only once.
  // Include concrete remaining-stop counts — a human guide knows the
  // clock; an audio guide never tells you where you are.
  const currentStop = Math.floor(progress * totalStops);
  const remaining = totalStops - currentStop;
  
  // Halfway (45-55%) — the one milestone most visitors want to hear
  if (progress >= 0.45 && progress < 0.55 && lastHeartbeatStop < totalStops * 0.45) {
    return {
      type: "progress",
      phrase: remaining <= 3
        ? `We're about halfway. ${remaining} more stops to go.`
        : `Halfway through. ${remaining} stops left — we're in good shape.`,
      adjustments: {},
    };
  }
  
  // Almost done (85%+)
  if (progress >= 0.85 && lastHeartbeatStop < totalStops * 0.85) {
    return {
      type: "progress",
      phrase: remaining === 1
        ? "One more stop. Then we'll wrap up."
        : `Just ${remaining} more. We're almost there.`,
      adjustments: {},
    };
  }
  
  return null;
}

// =============================================================================
// TOUR HEARTBEAT CLASS
// =============================================================================

export class TourHeartbeat {
  private state: TourState;
  private onHeartbeat: (signal: HeartbeatSignal) => void;
  private externalAdjustments: {
    paceMultiplier?: number;
    depthLevel?: "surface" | "normal" | "deep";
  } = {};
  
  constructor(
    totalStops: number,
    expectedStopDurationMs: number,
    onHeartbeat: (signal: HeartbeatSignal) => void
  ) {
    this.state = {
      currentStopIndex: 0,
      totalStops,
      stopStartTime: Date.now(),
      stopDurations: [],
      expectedDuration: expectedStopDurationMs,
      questionsAsked: 0,
      questionsThisStop: 0,
      skippedStops: 0,
      replaysThisStop: 0,
      lastHeartbeatStop: -1,
      lastHeartbeatType: null,
    };
    this.onHeartbeat = onHeartbeat;
  }
  
  /**
   * Call when moving to a new stop.
   * Guards against duplicate calls for the same stop index (which can
   * happen when React effects re-fire due to dependency changes).
   */
  onStopChange(newStopIndex: number, wasSkipped: boolean = false): void {
    // Guard: ignore if stop hasn't actually changed
    if (newStopIndex === this.state.currentStopIndex && this.state.stopDurations.length > 0) {
      return;
    }

    // Record duration of previous stop
    if (this.state.currentStopIndex > 0 || this.state.stopStartTime > 0) {
      const duration = Date.now() - this.state.stopStartTime;
      this.state.stopDurations.push(duration);
    }
    
    // Update state
    this.state.currentStopIndex = newStopIndex;
    this.state.stopStartTime = Date.now();
    this.state.questionsThisStop = 0;
    this.state.replaysThisStop = 0;
    
    if (wasSkipped) {
      this.state.skippedStops++;
    }
    
    // Check for heartbeat
    const signal = checkHeartbeat(this.state);
    if (signal) {
      this.state.lastHeartbeatStop = newStopIndex;
      this.state.lastHeartbeatType = signal.type;
      this.onHeartbeat(signal);
    }
  }
  
  /**
   * Call when user asks a question.
   * Questions are the strongest engagement signal — a human guide would
   * immediately offer more depth. We signal this via a heartbeat adjustment.
   */
  onQuestion(): void {
    this.state.questionsAsked++;
    this.state.questionsThisStop++;

    // 2+ questions in the tour → switch to deep mode immediately
    // (don't wait for the next evaluate() cycle)
    if (this.state.questionsAsked >= 2) {
      this.externalAdjustments.depthLevel = "deep";
    }
  }
  
  /**
   * Call when user replays current stop
   */
  onReplay(): void {
    this.state.replaysThisStop++;
  }
  
  /**
   * Call when user skips to next without listening.
   * Human guides notice skips: "Not your thing? No worries."
   * Audio guides don't know. We acknowledge occasionally.
   */
  onSkip(): void {
    this.state.skippedStops++;
    // Acknowledge every 2nd skip (not every time — that would be nagging)
    if (this.state.skippedStops >= 2 && this.state.skippedStops % 2 === 0) {
      const phrases = [
        "No worries — I'll pick up the pace.",
        "That one not for you? Totally fine. Let's keep going.",
        "Noted. I'll keep the next ones tighter.",
      ];
      const phrase = phrases[this.state.skippedStops % phrases.length];
      this.onHeartbeat({
        type: "pace_faster",
        phrase,
        adjustments: { paceMultiplier: 1.1, depthLevel: "surface" },
      });
    }
  }
  
  /**
   * Apply external adjustment overrides (e.g. from the feedback engine).
   * These are blended with the heartbeat's own behavioural signals.
   */
  applyExternalAdjustments(ext: {
    paceMultiplier?: number;
    depthLevel?: "surface" | "normal" | "deep";
  }): void {
    this.externalAdjustments = { ...ext };
  }

  /**
   * Get current adjustments (for next stop's content).
   * Merges the heartbeat's behavioural inference with any external
   * adjustments (e.g. from the feedback engine).
   */
  getAdjustments(): { paceMultiplier: number; depthLevel: "surface" | "normal" | "deep" } {
    // Calculate based on recent behavior
    const recentDurations = this.state.stopDurations.slice(-3);
    const avgRecent = recentDurations.length > 0
      ? recentDurations.reduce((a, b) => a + b, 0) / recentDurations.length
      : this.state.expectedDuration;
    
    let paceMultiplier = 1.0;
    if (avgRecent > this.state.expectedDuration * 1.3) {
      paceMultiplier = 0.85; // Slower
    } else if (avgRecent < this.state.expectedDuration * 0.6) {
      paceMultiplier = 1.15; // Faster
    }
    
    let depthLevel: "surface" | "normal" | "deep" = "normal";
    const questionRate = this.state.questionsAsked / Math.max(1, this.state.currentStopIndex);
    if (questionRate > 0.4) {
      depthLevel = "deep";
    } else if (this.state.skippedStops > this.state.currentStopIndex * 0.25) {
      depthLevel = "surface";
    }

    // Blend with external feedback adjustments (feedback wins on conflict
    // because it's explicit user intent, heartbeat is inferred)
    if (this.externalAdjustments.paceMultiplier != null) {
      // Average the two signals so neither dominates completely
      paceMultiplier = (paceMultiplier + this.externalAdjustments.paceMultiplier) / 2;
    }
    if (this.externalAdjustments.depthLevel != null) {
      // Explicit feedback overrides inferred depth
      depthLevel = this.externalAdjustments.depthLevel;
    }

    return { paceMultiplier, depthLevel };
  }
  
  /**
   * Process a visitor's response to a reflective check-in.
   *
   * Applies the corresponding adaptation (pace + depth) and returns
   * the guide's spoken acknowledgment so the UI can play it.
   */
  processCheckInResponse(
    response: CheckInResponseType,
    adaptations: Record<CheckInResponseType, CheckInAdaptation>,
  ): { guideAck: string } {
    const adaptation = adaptations[response];
    if (!adaptation) {
      return { guideAck: "" };
    }

    // Apply the adaptation as an external adjustment
    this.applyExternalAdjustments({
      paceMultiplier: adaptation.paceMultiplier,
      depthLevel: adaptation.depthLevel,
    });

    return { guideAck: adaptation.guideAck };
  }

  /**
   * Get current state for debugging
   */
  getState(): TourState {
    return { ...this.state };
  }
}

// =============================================================================
// TYPES RE-EXPORTED FOR CHECK-IN INTEGRATION
// =============================================================================

export type { CheckInResponseType, CheckInAdaptation, ReflectiveCheckIn } from "./tour-planner";

// =============================================================================
// HELPERS
// =============================================================================

function randomChoice<T>(arr: T[]): T {
  return arr[Math.floor(Math.random() * arr.length)];
}

// =============================================================================
// REACT HOOK
// =============================================================================

export function createHeartbeatHook() {
  return {
    TourHeartbeat,
    checkHeartbeat,
  };
}
