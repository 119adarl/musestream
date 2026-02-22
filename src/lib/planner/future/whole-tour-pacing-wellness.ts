/**
 * =============================================================================
 * AGENT D30: WHOLE-TOUR PACING & WELLNESS ENGINE
 * =============================================================================
 *
 * Manages the full 60-120 minute tour as a physical AND cognitive experience:
 * energy management, rest breaks, hydration reminders, and pacing intelligence.
 *
 * FOUR SUBSYSTEMS:
 *   1. ENERGY CURVE MODELER       — Visitor energy as depleting resource
 *   2. BREAK INTELLIGENCE         — Rest breaks at natural pause points
 *   3. TOUR LENGTH ADAPTATION     — Engagement detection, exit points, compression
 *   4. GROUP PACING SYNCHRONIZATION — Mixed-pace groups, split-reconvene
 *
 * HARD FAIL:
 *   - Tour exceeding 120 minutes without offering an exit point
 *   - Scheduling the most demanding cognitive stop during the lowest energy period
 *
 * =============================================================================
 */

// =============================================================================
// 1. TYPES
// =============================================================================

/** Physical fitness level of the visitor */
export type FitnessLevel = "low" | "moderate" | "high";

/** Tour stop cognitive demand level (set by the planner) */
export type CognitiveDemand = "light" | "moderate" | "heavy" | "peak";

/** Types of breaks the engine can suggest */
export type BreakType = "rest" | "hydration" | "restroom" | "snack" | "view" | "stretch";

/** Engagement signal from visitor behavior */
export type EngagementSignal =
  | "high_engagement"    // Asking questions, scanning exhibits, lingering
  | "steady"             // Normal pace, following along
  | "declining"          // Fewer interactions, faster pace through stops
  | "low"                // Skipping stops, distracted, checking phone
  | "fatigued";          // Very slow pace, sitting frequently

/** Group member profile */
export type GroupMemberType = "child" | "teen" | "adult" | "elderly" | "mobility_limited";

/** Tour pacing mode */
export type PacingMode = "standard" | "relaxed" | "brisk" | "compressed";

// ── CORE INTERFACES ─────────────────────────────────────────────────────────

export interface TourStop {
  id: string;
  title: string;
  /** Estimated duration at stop in minutes */
  durationMinutes: number;
  /** Walking time from previous stop in minutes */
  walkingMinutes: number;
  /** Walking distance from previous stop in meters */
  walkingDistanceMeters: number;
  /** Cognitive demand of this stop */
  cognitiveDemand: CognitiveDemand;
  /** Is this stop marked as a highlight/must-see? */
  isHighlight: boolean;
  /** Floor/gallery zone for break placement */
  zone?: string;
  /** Is there seating near this stop? */
  hasNearbySeating: boolean;
  /** Is there a cafe/restroom near this stop? */
  hasNearbyAmenities: boolean;
  /** Optional: can this stop be compressed or skipped? */
  isSkippable: boolean;
  /** Compressed duration if visitor is fatigued (minutes) */
  compressedDurationMinutes?: number;
}

export interface EnergyState {
  /** Current energy level 0.0 (depleted) to 1.0 (full) */
  current: number;
  /** Energy at tour start */
  initial: number;
  /** Cumulative walking distance in meters */
  cumulativeWalkingMeters: number;
  /** Cumulative tour time elapsed in minutes */
  elapsedMinutes: number;
  /** Number of stops completed */
  stopsCompleted: number;
  /** Number of breaks taken */
  breaksTaken: number;
  /** Time since last break in minutes */
  minutesSinceLastBreak: number;
}

export interface BreakSuggestion {
  type: BreakType;
  afterStopId: string;
  durationMinutes: number;
  message: string;
  priority: "recommended" | "suggested" | "optional";
  energyRecovery: number; // How much energy this break restores (0-1)
}

export interface ExitPoint {
  afterStopId: string;
  elapsedMinutes: number;
  stopsCompleted: number;
  totalStops: number;
  message: string;
  /** Summary of what they've seen */
  summaryAvailable: boolean;
}

export interface GroupMember {
  id: string;
  type: GroupMemberType;
  fitnessLevel: FitnessLevel;
  /** Walking speed multiplier (1.0 = average adult) */
  walkingSpeedMultiplier: number;
  /** Cognitive stamina multiplier (1.0 = average adult) */
  cognitiveStaminaMultiplier: number;
}

export interface GroupProfile {
  members: GroupMember[];
  /** Slowest walker's speed multiplier */
  slowestWalkerSpeed: number;
  /** Lowest cognitive stamina */
  lowestStamina: number;
  /** Does the group have children? */
  hasChildren: boolean;
  /** Does the group have elderly or mobility-limited members? */
  hasMobilityConstraints: boolean;
}

export interface PacingPlan {
  stops: PlannedStop[];
  breaks: BreakSuggestion[];
  exitPoints: ExitPoint[];
  totalEstimatedMinutes: number;
  pacingMode: PacingMode;
  peakEnergyStopId: string; // Which stop is scheduled during peak energy
  groupProfile?: GroupProfile;
  splitPoints: SplitPoint[];
}

export interface PlannedStop {
  stop: TourStop;
  /** Adjusted duration accounting for group/pacing */
  adjustedDurationMinutes: number;
  /** Adjusted walking time accounting for group */
  adjustedWalkingMinutes: number;
  /** Predicted energy level at start of this stop */
  predictedEnergy: number;
  /** Cumulative elapsed time at start of this stop */
  cumulativeMinutes: number;
  /** Is this stop compressed due to time/energy? */
  isCompressed: boolean;
  /** Is this stop skipped? */
  isSkipped: boolean;
}

export interface SplitPoint {
  afterStopId: string;
  reconveneAtStopId: string;
  reason: string;
  message: string;
}

export interface PacingValidation {
  valid: boolean;
  errors: { code: string; message: string }[];
  warnings: { code: string; message: string }[];
}

// =============================================================================
// 2. ENERGY CURVE MODELER
// =============================================================================

/** Energy depletion rates per activity type (per minute) */
const ENERGY_DEPLETION = {
  /** Standing and listening at a stop */
  listening: 0.004,
  /** Walking between stops */
  walking: 0.008,
  /** High cognitive demand stop (additional drain beyond listening) */
  heavyCognitive: 0.006,
  /** Peak cognitive demand (additional drain) */
  peakCognitive: 0.010,
} as const;

/** Energy recovery amounts */
const ENERGY_RECOVERY = {
  rest: 0.15,
  hydration: 0.08,
  restroom: 0.05,
  snack: 0.12,
  view: 0.10,
  stretch: 0.07,
} as const;

/** Fitness level impacts on depletion rate */
const FITNESS_DEPLETION_MULTIPLIER: Record<FitnessLevel, number> = {
  high: 0.7,
  moderate: 1.0,
  low: 1.4,
};

/**
 * Calculate energy depletion for a single stop + walking to it.
 */
export function calculateStopEnergyDrain(
  stop: TourStop,
  walkingMinutes: number,
  fitnessLevel: FitnessLevel = "moderate",
): number {
  const fitMult = FITNESS_DEPLETION_MULTIPLIER[fitnessLevel];

  // Walking drain
  const walkDrain = walkingMinutes * ENERGY_DEPLETION.walking * fitMult;

  // Listening drain
  const listenDrain = stop.durationMinutes * ENERGY_DEPLETION.listening * fitMult;

  // Cognitive demand additional drain
  let cognitiveDrain = 0;
  if (stop.cognitiveDemand === "heavy") {
    cognitiveDrain = stop.durationMinutes * ENERGY_DEPLETION.heavyCognitive;
  } else if (stop.cognitiveDemand === "peak") {
    cognitiveDrain = stop.durationMinutes * ENERGY_DEPLETION.peakCognitive;
  }

  return walkDrain + listenDrain + cognitiveDrain;
}

/**
 * Model energy across the entire tour, returning predicted energy at each stop.
 */
export function modelEnergyCurve(
  stops: TourStop[],
  breaks: BreakSuggestion[],
  fitnessLevel: FitnessLevel = "moderate",
  initialEnergy: number = 1.0,
): { stopEnergies: Map<string, number>; lowestEnergy: number; lowestEnergyStopId: string } {
  let energy = initialEnergy;
  let lowestEnergy = energy;
  let lowestEnergyStopId = stops[0]?.id ?? "";
  const stopEnergies = new Map<string, number>();

  const breakAfterStop = new Map<string, BreakSuggestion[]>();
  for (const b of breaks) {
    const existing = breakAfterStop.get(b.afterStopId) || [];
    existing.push(b);
    breakAfterStop.set(b.afterStopId, existing);
  }

  for (const stop of stops) {
    // Drain from walking + stop
    const drain = calculateStopEnergyDrain(stop, stop.walkingMinutes, fitnessLevel);
    energy = Math.max(0, energy - drain);

    stopEnergies.set(stop.id, energy);

    if (energy < lowestEnergy) {
      lowestEnergy = energy;
      lowestEnergyStopId = stop.id;
    }

    // Apply breaks after this stop
    const postBreaks = breakAfterStop.get(stop.id) || [];
    for (const b of postBreaks) {
      energy = Math.min(1.0, energy + b.energyRecovery);
    }
  }

  return { stopEnergies, lowestEnergy, lowestEnergyStopId };
}

/**
 * Find the optimal stop index for peak cognitive content.
 * Peak energy window is typically stops 2-4 (after warm-up, before fatigue).
 */
export function findPeakEnergyWindow(
  stops: TourStop[],
  breaks: BreakSuggestion[],
  fitnessLevel: FitnessLevel = "moderate",
): { peakStopId: string; peakEnergy: number } {
  const { stopEnergies } = modelEnergyCurve(stops, breaks, fitnessLevel);

  let peakStopId = "";
  let peakEnergy = 0;

  for (const [stopId, energy] of stopEnergies) {
    if (energy > peakEnergy) {
      peakEnergy = energy;
      peakStopId = stopId;
    }
  }

  return { peakStopId, peakEnergy };
}

/**
 * Check if a cognitive valley exists (energy drops below a threshold).
 */
export function detectEnergyValleys(
  stops: TourStop[],
  breaks: BreakSuggestion[],
  fitnessLevel: FitnessLevel = "moderate",
  valleyThreshold: number = 0.30,
): { stopId: string; energy: number }[] {
  const { stopEnergies } = modelEnergyCurve(stops, breaks, fitnessLevel);
  const valleys: { stopId: string; energy: number }[] = [];

  for (const [stopId, energy] of stopEnergies) {
    if (energy <= valleyThreshold) {
      valleys.push({ stopId, energy });
    }
  }

  return valleys;
}

// =============================================================================
// 3. BREAK INTELLIGENCE
// =============================================================================

/** Thresholds that trigger break suggestions */
const BREAK_THRESHOLDS = {
  /** Suggest rest after this many minutes without a break */
  minutesWithoutBreak: 30,
  /** Suggest rest when energy drops below this */
  energyRestThreshold: 0.40,
  /** Suggest hydration after this many minutes */
  hydrationInterval: 45,
  /** Suggest restroom after this many minutes */
  restroomInterval: 60,
  /** Walking distance (meters) that triggers rest suggestion */
  walkingDistanceTrigger: 800,
} as const;

/** Human-like break messages by type */
const BREAK_MESSAGES: Record<BreakType, string[]> = {
  rest: [
    "You've been on your feet for a while — there's a lovely bench just ahead. Take a moment.",
    "Let's pause here. There's a quiet spot with seating where you can rest your feet.",
    "We've covered a lot of ground. How about a quick sit-down? There's a nice spot nearby.",
  ],
  hydration: [
    "Quick reminder — stay hydrated. There's a water fountain just around the corner.",
    "We've been walking for a bit. A sip of water might feel good about now.",
    "Perfect time for a water break. Your body will thank you for the rest of the tour.",
  ],
  restroom: [
    "There are restrooms just ahead if you need a quick stop before we continue.",
    "Good moment for a restroom break — there's one nearby and we have a natural pause in the tour.",
    "Restrooms are right around the corner. No rush — the art isn't going anywhere.",
  ],
  snack: [
    "There's a café nearby if you'd like a quick coffee or snack to recharge.",
    "Feeling peckish? The museum café is just a short walk from here.",
    "A small snack break can do wonders for your energy. The café is right by our next stop.",
  ],
  view: [
    "Let's pause and enjoy this view for a moment. Sometimes the best museum moments are between the art.",
    "Take a moment to look around — the architecture here is worth a pause all on its own.",
    "Before we move on, just breathe and take in this space. There's no rush.",
  ],
  stretch: [
    "Quick stretch break — roll your shoulders, wiggle your toes. Your body's been working hard.",
    "Let's take a moment to stretch. Museum walking uses muscles you don't normally think about.",
    "Time for a micro-break. Stand tall, take a deep breath, and let your eyes rest on something distant.",
  ],
};

/**
 * Generate break suggestions for a tour based on energy, timing, and amenities.
 */
export function generateBreakSuggestions(
  stops: TourStop[],
  fitnessLevel: FitnessLevel = "moderate",
  groupProfile?: GroupProfile,
): BreakSuggestion[] {
  const suggestions: BreakSuggestion[] = [];
  let elapsedMinutes = 0;
  let minutesSinceLastBreak = 0;
  let cumulativeWalkingMeters = 0;
  let minutesSinceHydration = 0;
  let minutesSinceRestroom = 0;
  let energy = 1.0;
  const fitMult = FITNESS_DEPLETION_MULTIPLIER[fitnessLevel];

  // Adjust thresholds for group
  const breakInterval = groupProfile?.hasMobilityConstraints
    ? BREAK_THRESHOLDS.minutesWithoutBreak * 0.7
    : groupProfile?.hasChildren
      ? BREAK_THRESHOLDS.minutesWithoutBreak * 0.8
      : BREAK_THRESHOLDS.minutesWithoutBreak;

  for (let i = 0; i < stops.length; i++) {
    const stop = stops[i];

    // Accumulate time and distance
    elapsedMinutes += stop.walkingMinutes + stop.durationMinutes;
    minutesSinceLastBreak += stop.walkingMinutes + stop.durationMinutes;
    minutesSinceHydration += stop.walkingMinutes + stop.durationMinutes;
    minutesSinceRestroom += stop.walkingMinutes + stop.durationMinutes;
    cumulativeWalkingMeters += stop.walkingDistanceMeters;

    // Drain energy
    const drain = calculateStopEnergyDrain(stop, stop.walkingMinutes, fitnessLevel);
    energy = Math.max(0, energy - drain);

    // Check if we're at a natural pause point (between zones or near amenities)
    const isNaturalPause = i < stops.length - 1 && (
      stops[i].zone !== stops[i + 1]?.zone ||
      stop.hasNearbySeating ||
      stop.hasNearbyAmenities
    );

    // ── REST BREAK ──
    if (minutesSinceLastBreak >= breakInterval && isNaturalPause) {
      const msg = BREAK_MESSAGES.rest[i % BREAK_MESSAGES.rest.length];
      suggestions.push({
        type: "rest",
        afterStopId: stop.id,
        durationMinutes: 5,
        message: msg,
        priority: energy < BREAK_THRESHOLDS.energyRestThreshold ? "recommended" : "suggested",
        energyRecovery: ENERGY_RECOVERY.rest,
      });
      minutesSinceLastBreak = 0;
      energy = Math.min(1.0, energy + ENERGY_RECOVERY.rest);
    }

    // ── ENERGY-TRIGGERED REST ──
    if (energy < BREAK_THRESHOLDS.energyRestThreshold && !suggestions.find(s => s.afterStopId === stop.id && s.type === "rest")) {
      const msg = `You've been walking for ${Math.round(elapsedMinutes)} minutes — there's a bench with a beautiful view ahead.`;
      suggestions.push({
        type: "rest",
        afterStopId: stop.id,
        durationMinutes: 5,
        message: msg,
        priority: "recommended",
        energyRecovery: ENERGY_RECOVERY.rest,
      });
      minutesSinceLastBreak = 0;
      energy = Math.min(1.0, energy + ENERGY_RECOVERY.rest);
    }

    // ── HYDRATION ──
    if (minutesSinceHydration >= BREAK_THRESHOLDS.hydrationInterval) {
      suggestions.push({
        type: "hydration",
        afterStopId: stop.id,
        durationMinutes: 2,
        message: BREAK_MESSAGES.hydration[i % BREAK_MESSAGES.hydration.length],
        priority: "suggested",
        energyRecovery: ENERGY_RECOVERY.hydration,
      });
      minutesSinceHydration = 0;
      energy = Math.min(1.0, energy + ENERGY_RECOVERY.hydration);
    }

    // ── RESTROOM ──
    if (minutesSinceRestroom >= BREAK_THRESHOLDS.restroomInterval && stop.hasNearbyAmenities) {
      suggestions.push({
        type: "restroom",
        afterStopId: stop.id,
        durationMinutes: 5,
        message: BREAK_MESSAGES.restroom[i % BREAK_MESSAGES.restroom.length],
        priority: "optional",
        energyRecovery: ENERGY_RECOVERY.restroom,
      });
      minutesSinceRestroom = 0;
    }

    // ── WALKING DISTANCE REST ──
    if (cumulativeWalkingMeters >= BREAK_THRESHOLDS.walkingDistanceTrigger && !suggestions.find(s => s.afterStopId === stop.id)) {
      suggestions.push({
        type: "stretch",
        afterStopId: stop.id,
        durationMinutes: 3,
        message: BREAK_MESSAGES.stretch[i % BREAK_MESSAGES.stretch.length],
        priority: "suggested",
        energyRecovery: ENERGY_RECOVERY.stretch,
      });
      cumulativeWalkingMeters = 0; // Reset walking accumulator
    }
  }

  return suggestions;
}

// =============================================================================
// 4. TOUR LENGTH ADAPTATION
// =============================================================================

/** Engagement level thresholds */
const ENGAGEMENT_THRESHOLDS = {
  /** Offer exit after this many consecutive declining signals */
  decliningSignals: 3,
  /** Offer exit when engagement is "low" and we're past this % of stops */
  lowEngagementExitPct: 0.40,
  /** Auto-compress when engagement is "fatigued" */
  fatigueCompressPct: 0.50,
} as const;

/** Exit point messages */
const EXIT_MESSAGES = {
  highlights_seen: "You've seen the highlights — would you like to continue exploring or wrap up with a summary of what we've seen?",
  energy_low: "You've had a wonderful tour so far — would you like to continue at a slower pace, or shall I give you a beautiful summary to close?",
  time_pressure: "I sense we might be running short on time. Shall I highlight the one must-see piece left, or would you prefer a reflective close?",
  halfway: "We're about halfway through. How are you feeling? We can keep going, take a shorter path, or wrap up here.",
  group_fatigue: "Some of us might be getting tired. This is a natural stopping point — shall we wrap up or take a break and continue?",
} as const;

/**
 * Generate exit points throughout the tour.
 * HARD FAIL: A tour >120min MUST have at least one exit point.
 */
export function generateExitPoints(
  stops: TourStop[],
  pacingMode: PacingMode = "standard",
): ExitPoint[] {
  const exitPoints: ExitPoint[] = [];
  let elapsedMinutes = 0;

  // Determine exit intervals based on pacing mode
  const exitIntervalMinutes = pacingMode === "brisk" ? 25 : pacingMode === "relaxed" ? 40 : 30;

  let lastExitMinutes = 0;

  for (let i = 0; i < stops.length; i++) {
    const stop = stops[i];
    elapsedMinutes += stop.walkingMinutes + stop.durationMinutes;

    const stopsCompleted = i + 1;
    const progressPct = stopsCompleted / stops.length;

    // Offer exit point at regular intervals
    const timeSinceLastExit = elapsedMinutes - lastExitMinutes;

    if (timeSinceLastExit >= exitIntervalMinutes && progressPct >= 0.25) {
      let message: string;
      if (progressPct >= 0.75) {
        message = EXIT_MESSAGES.highlights_seen;
      } else if (progressPct >= 0.45) {
        message = EXIT_MESSAGES.halfway;
      } else {
        message = EXIT_MESSAGES.energy_low;
      }

      exitPoints.push({
        afterStopId: stop.id,
        elapsedMinutes,
        stopsCompleted,
        totalStops: stops.length,
        message,
        summaryAvailable: true,
      });
      lastExitMinutes = elapsedMinutes;
    }
  }

  return exitPoints;
}

/**
 * Detect declining engagement and suggest adaptations.
 */
export function detectEngagementDecline(
  signals: EngagementSignal[],
): { shouldOfferExit: boolean; shouldCompress: boolean; consecutiveDecline: number } {
  let consecutiveDecline = 0;
  let maxConsecutiveDecline = 0;
  let hasFatigue = false;

  for (const signal of signals) {
    if (signal === "declining" || signal === "low" || signal === "fatigued") {
      consecutiveDecline++;
      maxConsecutiveDecline = Math.max(maxConsecutiveDecline, consecutiveDecline);
      if (signal === "fatigued") hasFatigue = true;
    } else {
      consecutiveDecline = 0;
    }
  }

  return {
    shouldOfferExit: maxConsecutiveDecline >= ENGAGEMENT_THRESHOLDS.decliningSignals,
    shouldCompress: hasFatigue || maxConsecutiveDecline >= ENGAGEMENT_THRESHOLDS.decliningSignals + 1,
    consecutiveDecline: maxConsecutiveDecline,
  };
}

/**
 * Compress remaining stops when time/energy pressure is detected.
 * Returns adjusted durations.
 */
export function compressRemainingTour(
  stops: TourStop[],
  startFromIndex: number,
  targetMinutesSaved: number,
): { adjustedStops: TourStop[]; minutesSaved: number } {
  const adjustedStops = stops.map(s => ({ ...s }));
  let minutesSaved = 0;

  for (let i = startFromIndex; i < adjustedStops.length && minutesSaved < targetMinutesSaved; i++) {
    const stop = adjustedStops[i];

    if (stop.isSkippable && !stop.isHighlight) {
      // Skip non-highlight skippable stops
      minutesSaved += stop.durationMinutes + stop.walkingMinutes;
      // Mark as zero duration (skipped)
      stop.durationMinutes = 0;
      stop.walkingMinutes = 0;
    } else if (stop.compressedDurationMinutes !== undefined && stop.compressedDurationMinutes < stop.durationMinutes) {
      // Compress stop to shorter version
      const saved = stop.durationMinutes - stop.compressedDurationMinutes;
      minutesSaved += saved;
      stop.durationMinutes = stop.compressedDurationMinutes;
    }
  }

  return { adjustedStops, minutesSaved };
}

// =============================================================================
// 5. GROUP PACING SYNCHRONIZATION
// =============================================================================

/** Walking speed multipliers by member type */
const WALKING_SPEED_DEFAULTS: Record<GroupMemberType, number> = {
  child: 0.75,
  teen: 1.0,
  adult: 1.0,
  elderly: 0.65,
  mobility_limited: 0.50,
};

/** Cognitive stamina multipliers by member type */
const COGNITIVE_STAMINA_DEFAULTS: Record<GroupMemberType, number> = {
  child: 0.60,
  teen: 0.80,
  adult: 1.0,
  elderly: 0.75,
  mobility_limited: 0.85,
};

/**
 * Build a group profile from a list of members.
 */
export function buildGroupProfile(members: GroupMember[]): GroupProfile {
  const slowestWalkerSpeed = Math.min(...members.map(m => m.walkingSpeedMultiplier));
  const lowestStamina = Math.min(...members.map(m => m.cognitiveStaminaMultiplier));
  const hasChildren = members.some(m => m.type === "child");
  const hasMobilityConstraints = members.some(m => m.type === "elderly" || m.type === "mobility_limited");

  return { members, slowestWalkerSpeed, lowestStamina, hasChildren, hasMobilityConstraints };
}

/**
 * Create a default group member with standard values for their type.
 */
export function createGroupMember(id: string, type: GroupMemberType, fitnessLevel: FitnessLevel = "moderate"): GroupMember {
  return {
    id,
    type,
    fitnessLevel,
    walkingSpeedMultiplier: WALKING_SPEED_DEFAULTS[type],
    cognitiveStaminaMultiplier: COGNITIVE_STAMINA_DEFAULTS[type],
  };
}

/**
 * Adjust stop durations and walking times for a group.
 * Audio timing adapts to slowest walker.
 */
export function adjustForGroup(
  stops: TourStop[],
  groupProfile: GroupProfile,
): TourStop[] {
  return stops.map(stop => {
    // Walking time adjusted to slowest walker
    const adjustedWalking = groupProfile.slowestWalkerSpeed > 0
      ? stop.walkingMinutes / groupProfile.slowestWalkerSpeed
      : stop.walkingMinutes * 2;

    // Duration adjusted for lowest stamina (shorter stops for lower stamina)
    const staminaFactor = groupProfile.lowestStamina;
    let adjustedDuration = stop.durationMinutes;

    // If group has low stamina, reduce heavy/peak stops but not light ones
    if (staminaFactor < 0.8 && (stop.cognitiveDemand === "heavy" || stop.cognitiveDemand === "peak")) {
      adjustedDuration = Math.max(
        stop.compressedDurationMinutes || stop.durationMinutes * 0.6,
        stop.durationMinutes * staminaFactor,
      );
    }

    return {
      ...stop,
      walkingMinutes: Math.round(adjustedWalking * 10) / 10,
      durationMinutes: Math.round(adjustedDuration * 10) / 10,
    };
  });
}

/**
 * Generate split-and-reconvene points for diverse groups.
 */
export function generateSplitPoints(
  stops: TourStop[],
  groupProfile: GroupProfile,
): SplitPoint[] {
  const splitPoints: SplitPoint[] = [];

  // Only suggest splits if group has significant pace differences
  const speedRange = Math.max(...groupProfile.members.map(m => m.walkingSpeedMultiplier))
    - Math.min(...groupProfile.members.map(m => m.walkingSpeedMultiplier));

  if (speedRange < 0.3) return []; // Group is relatively uniform

  for (let i = 1; i < stops.length - 2; i++) {
    const stop = stops[i];
    const nextStop = stops[i + 1];

    // Zone transitions are natural split/reconvene points
    if (stop.zone && nextStop.zone && stop.zone !== nextStop.zone) {
      let reason: string;
      let message: string;

      if (groupProfile.hasChildren && groupProfile.members.some(m => m.type === "adult" || m.type === "elderly")) {
        reason = "Children may want to explore freely while adults take a slower pace";
        message = `This is a good spot to split up. Kids can explore the next area at their pace, and we'll all meet up at "${stops[Math.min(i + 3, stops.length - 1)].title}."`;
      } else if (groupProfile.hasMobilityConstraints) {
        reason = "Members with mobility constraints may want to rest while others continue";
        message = `There's comfortable seating here. Some of you can rest while others explore ahead. We'll reconvene at "${stops[Math.min(i + 2, stops.length - 1)].title}."`;
      } else {
        reason = "Pace differences in the group suggest a split would be beneficial";
        message = `Feel free to split up here and explore at your own pace. Let's meet back at "${stops[Math.min(i + 2, stops.length - 1)].title}."`;
      }

      splitPoints.push({
        afterStopId: stop.id,
        reconveneAtStopId: stops[Math.min(i + 2, stops.length - 1)].id,
        reason,
        message,
      });
    }
  }

  return splitPoints;
}

// =============================================================================
// 6. FULL PACING PLAN GENERATOR
// =============================================================================

/**
 * Generate a complete pacing plan for the tour.
 */
export function generatePacingPlan(
  stops: TourStop[],
  fitnessLevel: FitnessLevel = "moderate",
  pacingMode: PacingMode = "standard",
  groupMembers?: GroupMember[],
): PacingPlan {
  // Build group profile if members provided
  const groupProfile = groupMembers && groupMembers.length > 0
    ? buildGroupProfile(groupMembers)
    : undefined;

  // Adjust stops for group if applicable
  const adjustedStops = groupProfile ? adjustForGroup(stops, groupProfile) : stops;

  // Generate breaks
  const breaks = generateBreakSuggestions(adjustedStops, fitnessLevel, groupProfile);

  // Model energy curve
  const { stopEnergies } = modelEnergyCurve(adjustedStops, breaks, fitnessLevel);

  // Find peak energy window
  const { peakStopId } = findPeakEnergyWindow(adjustedStops, breaks, fitnessLevel);

  // Generate exit points
  const exitPoints = generateExitPoints(adjustedStops, pacingMode);

  // Generate split points
  const splitPoints = groupProfile ? generateSplitPoints(adjustedStops, groupProfile) : [];

  // Build planned stops
  let cumulativeMinutes = 0;
  const plannedStops: PlannedStop[] = adjustedStops.map((stop) => {
    cumulativeMinutes += stop.walkingMinutes + stop.durationMinutes;
    const energy = stopEnergies.get(stop.id) ?? 0.5;

    // Add break time if there's a break after this stop
    const postBreaks = breaks.filter(b => b.afterStopId === stop.id);
    for (const b of postBreaks) {
      cumulativeMinutes += b.durationMinutes;
    }

    return {
      stop,
      adjustedDurationMinutes: stop.durationMinutes,
      adjustedWalkingMinutes: stop.walkingMinutes,
      predictedEnergy: energy,
      cumulativeMinutes,
      isCompressed: stop.compressedDurationMinutes !== undefined && stop.durationMinutes <= stop.compressedDurationMinutes,
      isSkipped: stop.durationMinutes === 0,
    };
  });

  const totalEstimatedMinutes = cumulativeMinutes;

  return {
    stops: plannedStops,
    breaks,
    exitPoints,
    totalEstimatedMinutes,
    pacingMode,
    peakEnergyStopId: peakStopId,
    groupProfile,
    splitPoints,
  };
}

// =============================================================================
// 7. HARD-FAIL VALIDATORS
// =============================================================================

/**
 * Validate the pacing plan against hard-fail conditions:
 *   1. Tour exceeding 120 minutes without offering an exit point
 *   2. Scheduling most demanding cognitive stop during lowest energy period
 */
export function validatePacingPlan(plan: PacingPlan): PacingValidation {
  const errors: PacingValidation["errors"] = [];
  const warnings: PacingValidation["warnings"] = [];

  // ── HARD FAIL 1: Tour > 120min without exit point ──
  if (plan.totalEstimatedMinutes > 120) {
    if (plan.exitPoints.length === 0) {
      errors.push({
        code: "NO_EXIT_OVER_120",
        message: `Tour is ${plan.totalEstimatedMinutes.toFixed(0)} minutes but has NO exit points. Hard fail.`,
      });
    }

    // Also check that at least one exit is offered before 120 minutes
    const exitBefore120 = plan.exitPoints.filter(ep => ep.elapsedMinutes <= 120);
    if (exitBefore120.length === 0) {
      errors.push({
        code: "NO_EXIT_BEFORE_120",
        message: `Tour is ${plan.totalEstimatedMinutes.toFixed(0)} minutes but no exit is offered before the 120-minute mark.`,
      });
    }
  }

  // ── HARD FAIL 2: Peak cognitive demand during lowest energy ──
  const peakDemandStops = plan.stops.filter(
    ps => ps.stop.cognitiveDemand === "peak" && !ps.isSkipped,
  );
  if (peakDemandStops.length > 0) {
    // Find the lowest-energy non-skipped stop
    const nonSkippedStops = plan.stops.filter(ps => !ps.isSkipped);
    let lowestEnergyStop: PlannedStop | null = null;
    for (const ps of nonSkippedStops) {
      if (!lowestEnergyStop || ps.predictedEnergy < lowestEnergyStop.predictedEnergy) {
        lowestEnergyStop = ps;
      }
    }

    if (lowestEnergyStop) {
      for (const peakStop of peakDemandStops) {
        // Hard fail if a peak-demand stop IS the lowest-energy stop
        if (peakStop.stop.id === lowestEnergyStop.stop.id) {
          errors.push({
            code: "PEAK_DEMAND_AT_LOWEST_ENERGY",
            message: `Peak cognitive stop "${peakStop.stop.title}" (demand: peak) is scheduled at the lowest energy point (energy: ${peakStop.predictedEnergy.toFixed(2)}). Hard fail.`,
          });
        }

        // Also warn if peak demand is below 0.35 energy
        if (peakStop.predictedEnergy < 0.35) {
          warnings.push({
            code: "PEAK_DEMAND_LOW_ENERGY",
            message: `Peak cognitive stop "${peakStop.stop.title}" at low energy (${peakStop.predictedEnergy.toFixed(2)}).`,
          });
        }
      }
    }
  }

  // ── WARNINGS ──

  // Warn if total time is very long
  if (plan.totalEstimatedMinutes > 100 && plan.breaks.length < 2) {
    warnings.push({
      code: "FEW_BREAKS_LONG_TOUR",
      message: `Tour is ${plan.totalEstimatedMinutes.toFixed(0)} minutes with only ${plan.breaks.length} breaks.`,
    });
  }

  // Warn if any stop has very low energy
  for (const ps of plan.stops) {
    if (ps.predictedEnergy < 0.20 && !ps.isSkipped) {
      warnings.push({
        code: "VERY_LOW_ENERGY",
        message: `Stop "${ps.stop.title}" predicted at very low energy (${ps.predictedEnergy.toFixed(2)}).`,
      });
    }
  }

  // Warn if no breaks on a long tour
  if (plan.totalEstimatedMinutes > 60 && plan.breaks.length === 0) {
    warnings.push({
      code: "NO_BREAKS_LONG_TOUR",
      message: `Tour is ${plan.totalEstimatedMinutes.toFixed(0)} minutes with zero breaks.`,
    });
  }

  return {
    valid: errors.length === 0,
    errors,
    warnings,
  };
}
