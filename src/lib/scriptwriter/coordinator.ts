/**
 * =============================================================================
 * SCRIPT COORDINATOR — Tour-Level Narration Blueprint
 * =============================================================================
 *
 * Before writing ANY stop script, this coordinator builds a "script blueprint"
 * for the ENTIRE tour that assigns every structural decision up-front:
 *   - Hook type per stop (no consecutive same types)
 *   - Emotional temperature per stop (varied arc)
 *   - Depth level per stop (light → deep → reflective)
 *   - Opening scaffold per stop (each unique)
 *   - Transition type between each pair of stops
 *   - Which stops get special moments (silence, quiz, photo, etc.)
 *
 * Downstream generators MUST follow the blueprint. If a generator violates
 * a blueprint constraint, the coordinator flags it for regeneration.
 *
 * =============================================================================
 */

import type { EmotionalTemperature } from "./emotional-calibrator";

// =============================================================================
// TYPES
// =============================================================================

export type HookType =
  | "timeTravel"
  | "question"
  | "tension"
  | "sensory"
  | "humanMoment"
  | "stakes"
  | "twist"
  | "personalRevelation"
  | "visitorConspiracy"
  | "physicalPrompt";

export type DepthLevel = "light" | "medium" | "deep" | "reflective";

export type TransitionStrategy =
  | "thematic"
  | "chronological"
  | "visual"
  | "emotional"
  | "contrast"
  | "artist"
  | "medium";

export type SpecialMoment =
  | "silence"
  | "micro_quiz"
  | "photo_moment"
  | "visual_prompt"
  | "choice_moment"
  | "surprise_beat";

export type OpeningScaffold =
  | "so_heres_the_thing"
  | "what_i_love"
  | "okay_ready"
  | "silence_then_softly"
  | "right_so"
  | "dont_read_label"
  | "confession"
  | "direct_look"
  | "between_you_and_me"
  | "close_your_eyes";

export interface StopBlueprint {
  stopIndex: number;
  hookType: HookType;
  emotionalTemperature: EmotionalTemperature;
  depthLevel: DepthLevel;
  openingScaffold: OpeningScaffold;
  /** Special moment assigned to this stop (if any) */
  specialMoment?: SpecialMoment;
  /** Index of the surprise beat template to use (if specialMoment === "surprise_beat") */
  surpriseBeatIndex?: number;
}

export interface TransitionBlueprint {
  fromIndex: number;
  toIndex: number;
  strategy: TransitionStrategy;
}

export interface ScriptBlueprint {
  stopCount: number;
  stops: StopBlueprint[];
  transitions: TransitionBlueprint[];
  /** Indices of stops that should have surprise beats */
  surpriseBeatIndices: number[];
  /** Index of the stop with intentional silence */
  silenceStopIndex: number;
  /** Tour emotional arc summary */
  emotionalArc: EmotionalTemperature[];
}

// =============================================================================
// AVAILABLE POOLS
// =============================================================================

const ALL_HOOK_TYPES: HookType[] = [
  "timeTravel", "question", "tension", "sensory", "humanMoment",
  "stakes", "twist", "personalRevelation", "visitorConspiracy", "physicalPrompt",
];

const ALL_OPENING_SCAFFOLDS: OpeningScaffold[] = [
  "so_heres_the_thing", "what_i_love", "okay_ready", "silence_then_softly",
  "right_so", "dont_read_label", "confession", "direct_look",
  "between_you_and_me", "close_your_eyes",
];

const ALL_TRANSITION_STRATEGIES: TransitionStrategy[] = [
  "thematic", "chronological", "visual", "emotional", "contrast", "artist", "medium",
];

const SPECIAL_MOMENTS: SpecialMoment[] = [
  "silence", "micro_quiz", "photo_moment", "visual_prompt", "choice_moment",
];

// =============================================================================
// BLUEPRINT GENERATION
// =============================================================================

/**
 * Build a complete ScriptBlueprint for a tour of N stops.
 * Every assignment is deterministic given the stop count and a seed.
 */
export function buildScriptBlueprint(
  stopCount: number,
  seed: number = 0,
): ScriptBlueprint {
  const hookTypes = assignHookTypes(stopCount, seed);
  const temperatures = assignEmotionalArc(stopCount);
  const depths = assignDepthLevels(stopCount);
  const scaffolds = assignOpeningScaffolds(stopCount, seed);
  const transitions = assignTransitionStrategies(stopCount, seed);

  const silenceStopIndex = pickSilenceStop(stopCount);
  const surpriseBeatIndices = pickSurpriseBeats(stopCount, silenceStopIndex);

  const specialMoments = assignSpecialMoments(
    stopCount, silenceStopIndex, surpriseBeatIndices, seed,
  );

  const stops: StopBlueprint[] = [];
  for (let i = 0; i < stopCount; i++) {
    stops.push({
      stopIndex: i,
      hookType: hookTypes[i],
      emotionalTemperature: temperatures[i],
      depthLevel: depths[i],
      openingScaffold: scaffolds[i],
      specialMoment: specialMoments[i],
      surpriseBeatIndex: surpriseBeatIndices.includes(i)
        ? surpriseBeatIndices.indexOf(i)
        : undefined,
    });
  }

  return {
    stopCount,
    stops,
    transitions,
    surpriseBeatIndices,
    silenceStopIndex,
    emotionalArc: temperatures,
  };
}

// =============================================================================
// HOOK TYPE ASSIGNMENT (no consecutive duplicates)
// =============================================================================

function assignHookTypes(count: number, seed: number): HookType[] {
  const result: HookType[] = [];
  const pool = [...ALL_HOOK_TYPES];

  for (let i = 0; i < count; i++) {
    const forbidden = i > 0 ? result[i - 1] : null;
    const candidates = pool.filter((h) => h !== forbidden);
    const idx = seededIndex(seed + i * 7, candidates.length);
    result.push(candidates[idx]);
  }

  return result;
}

// =============================================================================
// EMOTIONAL ARC ASSIGNMENT
// =============================================================================

function assignEmotionalArc(count: number): EmotionalTemperature[] {
  // Base arc pattern: warm → cool → hot → cold → warm → cool → warm
  const arcTemplate: EmotionalTemperature[] = [
    "warm", "cool", "hot", "cold", "warm", "cool", "warm", "hot", "cool", "warm",
  ];

  const result: EmotionalTemperature[] = [];
  for (let i = 0; i < count; i++) {
    const base = arcTemplate[i % arcTemplate.length];

    // Enforce rules:
    // - Never two consecutive "hot"
    // - Never three consecutive "cool"
    // - After "cold", always "warm"
    if (i > 0) {
      const prev = result[i - 1];

      if (base === "hot" && prev === "hot") {
        result.push("warm");
        continue;
      }
      if (
        base === "cool" &&
        i >= 2 &&
        result[i - 1] === "cool" &&
        result[i - 2] === "cool"
      ) {
        result.push("warm");
        continue;
      }
      if (prev === "cold") {
        result.push("warm");
        continue;
      }
    }

    result.push(base);
  }

  return result;
}

// =============================================================================
// DEPTH LEVEL ASSIGNMENT
// =============================================================================

function assignDepthLevels(count: number): DepthLevel[] {
  const result: DepthLevel[] = [];
  for (let i = 0; i < count; i++) {
    const position = i / Math.max(count - 1, 1);
    if (position < 0.25) {
      result.push("light");
    } else if (position < 0.5) {
      result.push("medium");
    } else if (position < 0.8) {
      result.push("deep");
    } else {
      result.push("reflective");
    }
  }
  return result;
}

// =============================================================================
// OPENING SCAFFOLD ASSIGNMENT (all unique within tour)
// =============================================================================

function assignOpeningScaffolds(count: number, seed: number): OpeningScaffold[] {
  const result: OpeningScaffold[] = [];
  const available = [...ALL_OPENING_SCAFFOLDS];

  for (let i = 0; i < count; i++) {
    if (available.length === 0) {
      // Reset pool if tour is longer than scaffold count, but skip last used
      available.push(
        ...ALL_OPENING_SCAFFOLDS.filter((s) => s !== result[result.length - 1]),
      );
    }
    const idx = seededIndex(seed + i * 13, available.length);
    const chosen = available.splice(idx, 1)[0];
    result.push(chosen);
  }

  return result;
}

// =============================================================================
// TRANSITION STRATEGIES (no consecutive duplicates)
// =============================================================================

function assignTransitionStrategies(
  count: number,
  seed: number,
): TransitionBlueprint[] {
  const result: TransitionBlueprint[] = [];
  let lastType: TransitionStrategy | null = null;

  for (let i = 0; i < count - 1; i++) {
    const candidates = ALL_TRANSITION_STRATEGIES.filter((t) => t !== lastType);
    const idx = seededIndex(seed + i * 11, candidates.length);
    const strategy = candidates[idx];
    lastType = strategy;
    result.push({ fromIndex: i, toIndex: i + 1, strategy });
  }

  return result;
}

// =============================================================================
// SPECIAL MOMENT PLACEMENT
// =============================================================================

function pickSilenceStop(count: number): number {
  // Place silence in the middle third (not first or last stop)
  const start = Math.max(1, Math.floor(count * 0.3));
  const end = Math.min(count - 2, Math.floor(count * 0.7));
  return Math.floor((start + end) / 2);
}

function pickSurpriseBeats(
  count: number,
  silenceIndex: number,
): number[] {
  if (count < 4) return [Math.min(1, count - 1)];

  const beats: number[] = [];
  // Place 2-3 surprise beats after information-dense sequences
  const firstBeat = Math.max(2, Math.floor(count * 0.3));
  beats.push(firstBeat);

  if (count >= 6) {
    let secondBeat = Math.floor(count * 0.6);
    if (secondBeat === silenceIndex) secondBeat++;
    if (secondBeat < count - 1 && !beats.includes(secondBeat)) {
      beats.push(secondBeat);
    }
  }

  if (count >= 9) {
    let thirdBeat = Math.floor(count * 0.85);
    if (thirdBeat === silenceIndex) thirdBeat--;
    if (thirdBeat > 0 && thirdBeat < count - 1 && !beats.includes(thirdBeat)) {
      beats.push(thirdBeat);
    }
  }

  return beats;
}

function assignSpecialMoments(
  count: number,
  silenceIndex: number,
  surpriseBeats: number[],
  seed: number,
): (SpecialMoment | undefined)[] {
  const result: (SpecialMoment | undefined)[] = new Array(count).fill(undefined);

  result[silenceIndex] = "silence";

  for (const idx of surpriseBeats) {
    if (!result[idx]) {
      result[idx] = "surprise_beat";
    }
  }

  // Distribute remaining special moments across unassigned stops
  const remaining: SpecialMoment[] = ["micro_quiz", "photo_moment", "visual_prompt", "choice_moment"];
  let remainIdx = 0;
  for (let i = 1; i < count - 1; i++) {
    if (!result[i] && remainIdx < remaining.length) {
      const spacing = Math.max(2, Math.floor(count / (remaining.length + 2)));
      if (i % spacing === 0 || (i > count * 0.5 && remainIdx < remaining.length)) {
        result[i] = remaining[remainIdx++];
      }
    }
  }

  return result;
}

// =============================================================================
// COHERENCE VALIDATION
// =============================================================================

export interface CoherenceViolation {
  type: string;
  stopIndex: number;
  message: string;
}

export function validateBlueprint(blueprint: ScriptBlueprint): CoherenceViolation[] {
  const violations: CoherenceViolation[] = [];

  for (let i = 1; i < blueprint.stops.length; i++) {
    const prev = blueprint.stops[i - 1];
    const curr = blueprint.stops[i];

    if (curr.hookType === prev.hookType) {
      violations.push({
        type: "consecutive_hook",
        stopIndex: i,
        message: `Stops ${i - 1} and ${i} both use hook type "${curr.hookType}"`,
      });
    }

    if (curr.openingScaffold === prev.openingScaffold) {
      violations.push({
        type: "consecutive_scaffold",
        stopIndex: i,
        message: `Stops ${i - 1} and ${i} both use scaffold "${curr.openingScaffold}"`,
      });
    }
  }

  // No two consecutive "hot"
  for (let i = 1; i < blueprint.stops.length; i++) {
    if (
      blueprint.stops[i].emotionalTemperature === "hot" &&
      blueprint.stops[i - 1].emotionalTemperature === "hot"
    ) {
      violations.push({
        type: "consecutive_hot",
        stopIndex: i,
        message: `Stops ${i - 1} and ${i} are both "hot" (exhausting)`,
      });
    }
  }

  // No three consecutive "cool"
  for (let i = 2; i < blueprint.stops.length; i++) {
    if (
      blueprint.stops[i].emotionalTemperature === "cool" &&
      blueprint.stops[i - 1].emotionalTemperature === "cool" &&
      blueprint.stops[i - 2].emotionalTemperature === "cool"
    ) {
      violations.push({
        type: "three_consecutive_cool",
        stopIndex: i,
        message: `Stops ${i - 2}, ${i - 1}, ${i} are all "cool" (boring)`,
      });
    }
  }

  // After "cold", next must be "warm"
  for (let i = 0; i < blueprint.stops.length - 1; i++) {
    if (
      blueprint.stops[i].emotionalTemperature === "cold" &&
      blueprint.stops[i + 1].emotionalTemperature !== "warm"
    ) {
      violations.push({
        type: "cold_without_warm_follow",
        stopIndex: i + 1,
        message: `Stop ${i} is "cold" but stop ${i + 1} is "${blueprint.stops[i + 1].emotionalTemperature}" instead of "warm"`,
      });
    }
  }

  // Must have surprise beats
  if (blueprint.surpriseBeatIndices.length === 0 && blueprint.stopCount >= 4) {
    violations.push({
      type: "no_surprise_beats",
      stopIndex: 0,
      message: "Tour has no surprise beats — every tour needs pattern-breakers",
    });
  }

  return violations;
}

// =============================================================================
// SCRIPT COMPLIANCE CHECK
// =============================================================================

export interface ScriptComplianceResult {
  stopIndex: number;
  compliant: boolean;
  violations: string[];
}

export function checkScriptCompliance(
  blueprint: StopBlueprint,
  scriptText: string,
): ScriptComplianceResult {
  const violations: string[] = [];
  const words = scriptText.split(/\s+/).length;

  if (words > 250) {
    violations.push(`Script is ${words} words (max 250 for spoken narration)`);
  }
  if (words < 80) {
    violations.push(`Script is only ${words} words (min 80 for substance)`);
  }

  // Check that opening scaffold matches expectation
  const openingCheck = scriptText.slice(0, 100).toLowerCase();
  if (
    blueprint.openingScaffold === "silence_then_softly" &&
    !openingCheck.includes("...") &&
    !openingCheck.includes("look") &&
    !openingCheck.includes("just")
  ) {
    violations.push("Scaffold was 'silence_then_softly' but script doesn't start softly");
  }

  return {
    stopIndex: blueprint.stopIndex,
    compliant: violations.length === 0,
    violations,
  };
}

// =============================================================================
// OPENING SCAFFOLD TEXT MAPPING
// =============================================================================

export const SCAFFOLD_OPENERS: Record<OpeningScaffold, string[]> = {
  so_heres_the_thing: [
    "So here's the thing...",
    "Here's the thing about this one...",
    "So. Here's what I want to tell you about this...",
  ],
  what_i_love: [
    "What I love about this...",
    "Here's what gets me about this piece...",
    "The thing I keep coming back to here...",
  ],
  okay_ready: [
    "Okay. Ready? Because this one...",
    "Alright. Ready for this one?",
    "Okay, brace yourself...",
  ],
  silence_then_softly: [
    "... Just look.",
    "... Take it in first.",
    "...",
  ],
  right_so: [
    "Right. So. There's a story behind this...",
    "Right. So this one has a history...",
    "So. Let me tell you something about this...",
  ],
  dont_read_label: [
    "Don't read the label yet. Just look.",
    "Ignore the label for a second. What do you see?",
    "Before you read anything — what do you notice?",
  ],
  confession: [
    "Okay, confession — I've been wanting to show you this one since we started.",
    "I have to be honest with you about this one...",
    "Let me confess something...",
  ],
  direct_look: [
    "Look.",
    "Just... look at this.",
    "See this?",
  ],
  between_you_and_me: [
    "Between you and me...",
    "This is just between us, but...",
    "Can I tell you something the label won't?",
  ],
  close_your_eyes: [
    "Close your eyes for a second. Now open them. What did you see first?",
    "Close your eyes. Take a breath. Now look.",
    "Eyes closed. One breath. Now — open.",
  ],
};

export function getScaffoldOpener(
  scaffold: OpeningScaffold,
  seed: number = 0,
): string {
  const pool = SCAFFOLD_OPENERS[scaffold];
  return pool[seededIndex(seed, pool.length)];
}

// =============================================================================
// UTILITY
// =============================================================================

function seededIndex(seed: number, length: number): number {
  if (length <= 0) return 0;
  const hash = Math.abs(((seed * 2654435761) >>> 0) % 2147483647);
  return hash % length;
}
