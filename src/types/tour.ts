import type { VoiceStyle, VoicePacing } from "@/lib/voice-config";

// Re-export the new rich tour stop types
export * from "./tour-stop";

/**
 * Data provenance types for grounding exhibit facts
 */
export type DataProvenance = "museum-verified" | "curated-verified" | "web-sourced" | "general-context";

// ========== PACING SCORE ==========
// Every stop gets a pacing compliance assessment per AGENTS.md rule #8.

/**
 * Pacing phase derived from stop position in the tour.
 * - "opening" (first 25%): short, accessible, inviting
 * - "middle" (25%-75%): deeper, richer, domain terms allowed
 * - "closing" (final 25%): reflective, connective, references earlier stops
 */
export type PacingPhase = "opening" | "middle" | "closing";

/**
 * Pacing compliance score for a single stop.
 * The scriptwriter computes this after generating the script.
 */
export interface PacingScore {
  /** Which pacing phase this stop falls into */
  phase: PacingPhase;
  /** Word count of the guide script plain text */
  wordCount: number;
  /** Whether the word count is within the expected range for this phase */
  shortEnough: boolean;
  /** Whether the content depth is appropriate for this phase */
  deepEnough: boolean;
  /** Whether closing stops reference earlier stops (only relevant for closing phase) */
  reflectiveEnough: boolean;
  /** Estimated Flesch-Kincaid grade level */
  readingGradeLevel: number;
  /** Names of earlier stops referenced in this script (for closing stops) */
  backReferences: string[];
}

// ========== CONFLICT SYSTEM ==========
// Every tour MUST include at least one conflict to create engagement
// A tour without conflict is not acceptable

/**
 * Types of conflict that can appear in a tour
 */
export type ConflictType = "moral" | "cultural" | "historical" | "technological";

/**
 * A conflict or tension point in a tour stop
 * The guide MUST acknowledge uncertainty or present multiple perspectives
 */
export interface TourConflict {
  /** Type of conflict */
  type: ConflictType;
  
  /** A brief label for the conflict (e.g., "Colonial Acquisition Debate") */
  label: string;
  
  /** 
   * The conflict narration - how the guide presents this tension
   * Should acknowledge multiple perspectives, not take sides
   */
  narration: string;
  
  /**
   * How the guide acknowledges uncertainty
   * MUST include hedging phrases like "scholars disagree", "the evidence is unclear"
   */
  uncertaintyAcknowledgment: string;
  
  /** The stop ID where this conflict is presented (optional) */
  stopId?: string;
}

// ========== EMOTIONAL RANGE SYSTEM ==========
// Every tour MUST have emotional variety
// A flat emotional tone = failed tour

/**
 * Emotional tones the guide can express
 * A tour must include variety - not all stops should have the same tone
 */
export type EmotionalTone = 
  | "curiosity"      // "I wonder...", "What if...", "Have you ever noticed..."
  | "wonder"         // "Isn't it remarkable...", "Just imagine...", "This still amazes me..."
  | "discomfort"     // "This is uncomfortable to discuss...", "We have to acknowledge..."
  | "admiration"     // "What incredible skill...", "I'm in awe of...", "This is masterful..."
  | "critique"       // "But we should question...", "There's a problem here...", "Not everyone agrees..."
  | "melancholy"     // "There's something sad about...", "This captures loss...", "The grief here..."
  | "playfulness"    // "Here's something fun...", "Can you spot...", "I love this detail..."
  | "reverence";     // "Stand quietly here...", "This is sacred...", "Take a moment to feel..."

/**
 * Emotional marker for a tour stop
 */
export interface StopEmotionalTone {
  /** Primary emotional tone for this stop */
  primaryTone: EmotionalTone;
  /** Optional secondary tone for emotional depth */
  secondaryTone?: EmotionalTone;
  /** The spoken phrase that expresses this emotion */
  expressionPhrase: string;
}

/**
 * Validation result for emotional range across a tour
 */
export interface EmotionalRangeValidation {
  isValid: boolean;
  tonesPresent: EmotionalTone[];
  tonesMissing: EmotionalTone[];
  hasVariety: boolean;
  reasons: string[];
}

/**
 * Minimum required emotional tones for a valid tour
 * A tour must include AT LEAST 3 different emotional tones
 */
export const MINIMUM_EMOTIONAL_TONES = 3;

/**
 * Required core emotions - at least ONE of these must appear
 */
export const REQUIRED_CORE_EMOTIONS: EmotionalTone[] = ["curiosity", "wonder"];

/**
 * Emotions that add depth - at least ONE of these should appear
 */
export const DEPTH_EMOTIONS: EmotionalTone[] = ["discomfort", "critique", "melancholy"];

/**
 * Validates emotional range across a tour
 * A tour with flat emotional tone is NOT valid
 */
export function validateEmotionalRange(stops: VisitPlanStop[]): EmotionalRangeValidation {
  const reasons: string[] = [];
  const tonesPresent: EmotionalTone[] = [];
  
  // Collect all emotional tones from stops
  for (const stop of stops) {
    if (stop.narrative?.emotionalTone) {
      const { primaryTone, secondaryTone } = stop.narrative.emotionalTone;
      if (primaryTone && !tonesPresent.includes(primaryTone)) {
        tonesPresent.push(primaryTone);
      }
      if (secondaryTone && !tonesPresent.includes(secondaryTone)) {
        tonesPresent.push(secondaryTone);
      }
    }
  }
  
  // Check for minimum variety
  const hasEnoughVariety = tonesPresent.length >= MINIMUM_EMOTIONAL_TONES;
  if (!hasEnoughVariety) {
    reasons.push(
      `FLAT EMOTIONAL TONE: Tour only has ${tonesPresent.length} emotional tones. ` +
      `Minimum required is ${MINIMUM_EMOTIONAL_TONES}. ` +
      `A flat emotional tone = failed tour.`
    );
  }
  
  // Check for core emotions (curiosity or wonder)
  const hasCoreEmotion = REQUIRED_CORE_EMOTIONS.some(e => tonesPresent.includes(e));
  if (!hasCoreEmotion) {
    reasons.push(
      `Missing core emotion: Tour must include either 'curiosity' or 'wonder'. ` +
      `These are fundamental to engaging tour experiences.`
    );
  }
  
  // Check for depth emotions (discomfort, critique, or melancholy)
  const hasDepthEmotion = DEPTH_EMOTIONS.some(e => tonesPresent.includes(e));
  if (!hasDepthEmotion) {
    reasons.push(
      `Missing emotional depth: Tour should include at least one of 'discomfort', 'critique', or 'melancholy'. ` +
      `Tours that only express positive emotions feel superficial.`
    );
  }
  
  // Identify missing tones for feedback
  const allTones: EmotionalTone[] = ["curiosity", "wonder", "discomfort", "admiration", "critique", "melancholy", "playfulness", "reverence"];
  const tonesMissing = allTones.filter(t => !tonesPresent.includes(t));
  
  return {
    isValid: hasEnoughVariety && hasCoreEmotion && hasDepthEmotion,
    tonesPresent,
    tonesMissing,
    hasVariety: hasEnoughVariety,
    reasons,
  };
}

/**
 * Source reference for provenance tracking
 */
export interface SourceReference {
  /** URL of the source */
  url: string;
  /** Display title of the source */
  title?: string;
  /** When the source was accessed */
  accessedAt?: string;
}

/**
 * Provenance metadata for grounded facts
 */
export interface ProvenanceInfo {
  /** Data provenance classification */
  provenance: DataProvenance;
  /** Source URLs for verification */
  sources: SourceReference[];
  /** Confidence score (0.0 - 1.0) */
  confidence: number;
  /** Optional note about the data quality */
  note?: string;
}

/**
 * Rich narrative content for a tour stop - makes visitors CARE
 * Every field is REQUIRED and must be specific (not generic)
 */
export interface TourStopNarrative {
  /**
   * Why this stop matters in the context of the tour/museum
   * 2-3 sentences explaining significance, not just "this is important"
   * Must answer: Why should someone stop here instead of walking past?
   */
  whyThisStopMatters: string;
  
  /**
   * Specific visual details to notice
   * Not generic "notice the brushwork" but specific: "Look at the figure's left hand - 
   * the fingers are curled inward, a gesture the artist used to show grief"
   */
  whatToNotice: string;
  
  /**
   * A human story - a person, moment, or conflict
   * Every great stop has a HUMAN element: the artist's struggle, a historical moment,
   * a person depicted, or a controversy. Must be specific and true.
   */
  humanStory: string;
  
  /**
   * The emotional hook - why a human should care
   * Connect to universal emotions: love, loss, ambition, fear, hope, rebellion
   * Must answer: How does this relate to human experience?
   */
  emotionalHook: string;
  
  /**
   * Natural spoken narration for the guide (30-60 seconds when read aloud)
   * ~75-150 words. Should sound like a knowledgeable friend, not a textbook.
   * Weaves together the above elements into compelling speech.
   */
  spokenNarration: string;
  
  /**
   * Optional: Conflict or tension at this specific stop
   * At least ONE stop in the tour MUST have a conflict
   * The tour-level validation ensures this requirement is met
   */
  conflict?: TourConflict;
  
  /**
   * REQUIRED: Emotional tone for this stop
   * The guide must express genuine emotion, not deliver facts flatly
   * A tour with flat emotional tone = failed tour
   */
  emotionalTone: StopEmotionalTone;
}

/**
 * Validation result for a tour stop narrative
 */
export interface TourStopValidation {
  isValid: boolean;
  invalidFields: string[];
  reasons: string[];
}

// =============================================================================
// NARRATIVE ROLES — Each stop's explicit purpose in the tour arc
// =============================================================================

/**
 * The explicit narrative purpose of each tour stop.
 *
 * Every stop must declare WHY it exists in the tour. This prevents
 * aimless "here's another painting" tours and forces narrative
 * intentionality.
 *
 * Rules:
 *   - A tour must include ≥ 4 distinct narrative roles
 *   - "orientation" must appear exactly once, as the FIRST stop
 *   - "cooldown" must appear exactly once, as the LAST stop
 *   - "emotional-peak" must appear in the final third of the tour
 */
export type NarrativeRole =
  | "orientation"      // Grounding: introduces the setting, theme, and what to expect
  | "foreshadowing"    // Plants a seed: hints at a theme, question, or surprise to come
  | "deep-dive"        // Immersion: spends time unpacking detail, technique, or history
  | "contrast"         // Juxtaposition: shows a different perspective, era, or style
  | "emotional-peak"   // Climax: the most powerful moment in the tour arc
  | "synthesis"        // Connection: ties earlier threads together, builds understanding
  | "cooldown";        // Landing: reflective close, carries meaning out of the museum

/** All allowed narrative role values (for iteration / validation). */
export const NARRATIVE_ROLES: readonly NarrativeRole[] = [
  "orientation",
  "foreshadowing",
  "deep-dive",
  "contrast",
  "emotional-peak",
  "synthesis",
  "cooldown",
] as const;

/**
 * Human-readable labels for each narrative role.
 * Used in the guide's internal reasoning ("Why am I here?") and in the
 * TourQA report.
 */
export const NARRATIVE_ROLE_LABELS: Record<NarrativeRole, string> = {
  "orientation":    "Tour opening — grounding the visitor in place and theme",
  "foreshadowing":  "Planting a seed — hinting at what the tour will explore",
  "deep-dive":      "Going deep — spending time with detail and meaning",
  "contrast":       "Showing contrast — a shift in perspective or style",
  "emotional-peak": "Emotional peak — the most powerful moment of the arc",
  "synthesis":      "Tying threads — connecting earlier stops into new understanding",
  "cooldown":       "Gentle landing — reflective close before the visitor leaves",
};

/**
 * Validate that narrative roles across all stops satisfy the structural rules.
 *
 * Returns `{ valid, errors }` where errors is empty when valid.
 */
export function validateNarrativeRoles(
  roles: NarrativeRole[],
): { valid: boolean; errors: string[] } {
  const errors: string[] = [];

  // Rule 1: ≥ 4 distinct roles
  const distinct = new Set(roles);
  if (distinct.size < 4) {
    errors.push(
      `Tour has only ${distinct.size} distinct narrative role(s) (need ≥ 4). ` +
      `Present: ${[...distinct].join(", ")}.`
    );
  }

  // Rule 2: orientation must appear exactly once, at position 0
  const orientationIndices = roles
    .map((r, i) => (r === "orientation" ? i : -1))
    .filter((i) => i >= 0);
  if (orientationIndices.length === 0) {
    errors.push('Missing "orientation" role. The first stop must be orientation.');
  } else if (orientationIndices.length > 1) {
    errors.push(
      `"orientation" appears ${orientationIndices.length} times (must be exactly once, at the beginning).`
    );
  } else if (orientationIndices[0] !== 0) {
    errors.push(
      `"orientation" is at position ${orientationIndices[0] + 1} but must be the first stop.`
    );
  }

  // Rule 3: cooldown must appear exactly once, at the last position
  const cooldownIndices = roles
    .map((r, i) => (r === "cooldown" ? i : -1))
    .filter((i) => i >= 0);
  if (cooldownIndices.length === 0) {
    errors.push('Missing "cooldown" role. The last stop must be cooldown.');
  } else if (cooldownIndices.length > 1) {
    errors.push(
      `"cooldown" appears ${cooldownIndices.length} times (must be exactly once, at the end).`
    );
  } else if (cooldownIndices[0] !== roles.length - 1) {
    errors.push(
      `"cooldown" is at position ${cooldownIndices[0] + 1} but must be the last stop (position ${roles.length}).`
    );
  }

  // Rule 4: emotional-peak must appear in the final third
  const finalThirdStart = Math.floor(roles.length * (2 / 3));
  const peakIndices = roles
    .map((r, i) => (r === "emotional-peak" ? i : -1))
    .filter((i) => i >= 0);
  if (peakIndices.length === 0) {
    errors.push('Missing "emotional-peak" role. At least one stop must be the emotional peak.');
  } else {
    for (const idx of peakIndices) {
      if (idx < finalThirdStart) {
        errors.push(
          `"emotional-peak" at position ${idx + 1} is outside the final third ` +
          `(final third starts at position ${finalThirdStart + 1}).`
        );
      }
    }
  }

  return { valid: errors.length === 0, errors };
}

// =============================================================================
// STORY THREADS — Recurring thematic threads woven through the tour
// =============================================================================

/**
 * A story thread is a recurring thematic idea that appears in multiple stops,
 * creating a sense of narrative weaving. Each tour has 2–4 threads.
 *
 * Rules:
 *   - A tour must have 2–4 story threads
 *   - Each thread must appear in ≥ 3 different stops
 *   - Later mentions MUST reference an earlier moment explicitly
 *     (a "callback"), creating narrative continuity
 *
 * Example threads: "power", "innovation", "symbolism", "identity"
 */
export interface StoryThread {
  /** Unique thread identifier (slug, e.g. "power-and-authority") */
  id: string;
  /** Human-readable label (e.g. "Power & Authority") */
  label: string;
  /** One-sentence description of what this thread explores */
  description: string;
  /**
   * Keywords used to detect whether an exhibit resonates with this thread.
   * Matched against exhibit description, significance, title, etc.
   */
  keywords: string[];
}

/**
 * A stop's connection to a specific story thread.
 *
 * The FIRST occurrence of a thread at a stop is an "introduction".
 * Every SUBSEQUENT occurrence is a "callback" that MUST reference
 * an earlier stop where this thread was introduced.
 */
export interface StopThreadLink {
  /** Which thread this links to */
  threadId: string;
  /** Is this the first mention (intro) or a later reference (callback)? */
  type: "introduction" | "callback";
  /**
   * For callbacks: the spoken phrase that references the earlier stop.
   * E.g. "As we saw earlier in Gallery 2, power here takes a different form…"
   * MUST be non-empty for callbacks.
   */
  callbackText?: string;
  /**
   * For callbacks: which stop (order, 1-indexed) is being referenced.
   */
  callbackToStopOrder?: number;
  /**
   * Brief note on how this stop connects to the thread.
   */
  connectionNote: string;
}

/**
 * Validate story threads across a tour.
 *
 * Returns `{ valid, errors }`.
 */
export function validateStoryThreads(
  threads: StoryThread[],
  stopThreadLinks: StopThreadLink[][],  // outer = stops, inner = links for that stop
): { valid: boolean; errors: string[] } {
  const errors: string[] = [];

  // Rule 1: 2–4 threads
  if (threads.length < 2) {
    errors.push(`Tour has ${threads.length} story thread(s) (need 2–4).`);
  } else if (threads.length > 4) {
    errors.push(`Tour has ${threads.length} story threads (max 4).`);
  }

  // Rule 2: each thread must appear in ≥ 3 different stops
  for (const thread of threads) {
    const stopsWithThread = stopThreadLinks.filter(links =>
      links.some(l => l.threadId === thread.id),
    ).length;
    if (stopsWithThread < 3) {
      errors.push(
        `Thread "${thread.label}" (${thread.id}) appears in only ${stopsWithThread} stop(s) (need ≥ 3).`
      );
    }
  }

  // Rule 3: callbacks must have callbackText
  for (let stopIdx = 0; stopIdx < stopThreadLinks.length; stopIdx++) {
    for (const link of stopThreadLinks[stopIdx]) {
      if (link.type === "callback") {
        if (!link.callbackText || link.callbackText.trim().length < 10) {
          errors.push(
            `Stop ${stopIdx + 1}: callback for thread "${link.threadId}" has no/short callbackText.`
          );
        }
        if (link.callbackToStopOrder == null) {
          errors.push(
            `Stop ${stopIdx + 1}: callback for thread "${link.threadId}" missing callbackToStopOrder.`
          );
        } else if (link.callbackToStopOrder > stopIdx + 1) {
          errors.push(
            `Stop ${stopIdx + 1}: callback references future stop ${link.callbackToStopOrder} (must be earlier).`
          );
        }
      }
    }
  }

  // Rule 4: every thread must have at least one callback (i.e., appear more than once)
  for (const thread of threads) {
    const callbackCount = stopThreadLinks.flat().filter(
      l => l.threadId === thread.id && l.type === "callback",
    ).length;
    if (callbackCount === 0) {
      errors.push(
        `Thread "${thread.label}" (${thread.id}) has introductions but no callbacks. ` +
        `Later mentions must explicitly reference earlier stops.`
      );
    }
  }

  return { valid: errors.length === 0, errors };
}

// =============================================================================
// CURIOSITY SETUP — Mystery / question / tension planted at a stop
// =============================================================================

/**
 * Where the curiosity is resolved.
 *   - "same-stop"   — the guide reveals the answer later in this stop's narration
 *   - "future-stop" — the payoff comes at a later stop (deferred tension)
 *   - "open"        — left as an open question for the visitor to ponder
 */
export type CuriosityResolution = "same-stop" | "future-stop" | "open";

/**
 * A curiosity setup introduces a mystery, question, or tension that
 * hooks the visitor's attention and avoids immediate resolution.
 *
 * At least 40% of stops must have a curiositySetup.
 *
 * Examples:
 *   - "There's something strange about this figure — but we'll come back to that."
 *   - "Why would a wealthy patron commission a painting of a beggar?"
 *   - "Look closely at the left hand. Something's off."
 */
export interface CuriositySetup {
  /**
   * The spoken hook — a mystery, question, or tension.
   * Must NOT immediately resolve.  Language should tease, not explain.
   */
  hook: string;

  /**
   * Where/when the resolution happens.
   */
  resolution: CuriosityResolution;

  /**
   * For "future-stop": which stop order (1-indexed) will provide the payoff.
   * Undefined for "same-stop" and "open".
   */
  payoffAtStopOrder?: number;

  /**
   * For "future-stop": the callback phrase spoken at the payoff stop.
   * E.g. "Remember that strange hand position? Here's why…"
   */
  payoffText?: string;
}

/**
 * Validate that curiosity setups meet the 40% minimum and structural rules.
 */
export function validateCuriositySetups(
  stops: { curiositySetup?: CuriositySetup }[],
): { valid: boolean; errors: string[] } {
  const errors: string[] = [];
  const totalStops = stops.length;
  const stopsWithSetup = stops.filter(s => s.curiositySetup).length;
  const minRequired = Math.ceil(totalStops * 0.4);

  if (stopsWithSetup < minRequired) {
    errors.push(
      `Only ${stopsWithSetup}/${totalStops} stops have a curiosity setup ` +
      `(need ≥ 40% = ${minRequired}).`
    );
  }

  for (let i = 0; i < stops.length; i++) {
    const cs = stops[i].curiositySetup;
    if (!cs) continue;

    // Hook must be substantial
    if (!cs.hook || cs.hook.trim().length < 15) {
      errors.push(
        `Stop ${i + 1}: curiosity hook is too short (${cs.hook?.length ?? 0} chars, need ≥ 15).`
      );
    }

    // Future-stop payoffs must reference a later stop
    if (cs.resolution === "future-stop") {
      if (cs.payoffAtStopOrder == null) {
        errors.push(
          `Stop ${i + 1}: resolution is "future-stop" but payoffAtStopOrder is missing.`
        );
      } else if (cs.payoffAtStopOrder <= i + 1) {
        errors.push(
          `Stop ${i + 1}: payoffAtStopOrder (${cs.payoffAtStopOrder}) must be a later stop.`
        );
      }
    }
  }

  return { valid: errors.length === 0, errors };
}

// =============================================================================
// SENSORY CUES — Grounding narration in physical experience
// =============================================================================

/**
 * The sensory channel a cue targets.
 */
export type SensoryChannel =
  | "sight"      // Colour, pattern, visual detail
  | "sound"      // Ambient noise, silence, acoustics
  | "scale"      // Size, height, monumentality, intimacy
  | "texture"    // Surface quality, material feel
  | "light"      // Illumination, shadow, glow, reflection
  | "movement"   // Implied motion, gesture, flow, stillness
  | "space";     // Gallery volume, proximity, openness, enclosure

/** All sensory channels for iteration. */
export const SENSORY_CHANNELS: readonly SensoryChannel[] = [
  "sight", "sound", "scale", "texture", "light", "movement", "space",
] as const;

/**
 * A sensory cue anchors narration in physical, embodied experience.
 * Every stop MUST have at least one.
 *
 * Stops that are purely abstract or factual with no sensory grounding
 * are flagged as invalid.
 */
export interface SensoryCue {
  /** Which sensory channel this cue engages. */
  channel: SensoryChannel;
  /**
   * The spoken cue — a short phrase that invites the visitor to
   * physically perceive something.  Must be concrete, not abstract.
   *
   * Good: "Notice how the gold leaf catches the overhead light."
   * Bad:  "This is significant."
   */
  spokenCue: string;
  /**
   * If true, this stop was flagged as purely abstract/factual before
   * the cue was injected.  The cue was generated to rescue it.
   */
  wasAbstractRescue?: boolean;
}

/**
 * Validate that every stop has at least one sensory cue.
 * Returns flagged stops that were purely abstract.
 */
export function validateSensoryCues(
  stops: { sensoryCue?: SensoryCue }[],
): { valid: boolean; errors: string[]; abstractStops: number[] } {
  const errors: string[] = [];
  const abstractStops: number[] = [];

  for (let i = 0; i < stops.length; i++) {
    const cue = stops[i].sensoryCue;
    if (!cue) {
      errors.push(`Stop ${i + 1}: missing sensoryCue. Every stop must include at least one sensory cue.`);
    } else {
      if (!cue.spokenCue || cue.spokenCue.trim().length < 10) {
        errors.push(
          `Stop ${i + 1}: sensoryCue.spokenCue is too short (${cue.spokenCue?.length ?? 0} chars, need ≥ 10).`
        );
      }
      if (cue.wasAbstractRescue) {
        abstractStops.push(i + 1);
      }
    }
  }

  return { valid: errors.length === 0, errors, abstractStops };
}

// =============================================================================
// EMOTIONAL INTENT — The feeling the guide deliberately creates at each stop
// =============================================================================

/**
 * The emotional state the guide aims to evoke at a stop.
 *
 * Rules:
 *   - No two CONSECUTIVE stops may share the same emotionalIntent
 *   - emotionalIntent must influence wording, pacing, and SSML prosody
 */
export type EmotionalIntent =
  | "awe"          // Grandeur, wonder, scale
  | "curiosity"    // Questions, puzzles, invitation to look closer
  | "discomfort"   // Moral tension, unease, challenge
  | "intimacy"     // Closeness, quiet, personal connection
  | "humor"        // Lightness, surprise, wit
  | "reflection"   // Pause, meaning, introspection
  | "tension";     // Suspense, conflict, unresolved energy

/** All emotional intent values for iteration. */
export const EMOTIONAL_INTENTS: readonly EmotionalIntent[] = [
  "awe", "curiosity", "discomfort", "intimacy", "humor", "reflection", "tension",
] as const;

/**
 * SSML prosody settings driven by emotional intent.
 * These are applied to the guide's voice to reinforce the intended emotion.
 */
export interface EmotionalProsody {
  /** SSML rate (e.g. "slow", "medium", "95%", "105%") */
  rate: string;
  /** SSML pitch (e.g. "low", "medium", "+5%", "-10%") */
  pitch: string;
  /** SSML volume (e.g. "soft", "medium", "loud") */
  volume: string;
  /** Suggested pause before the stop's narration (ms) */
  leadingPauseMs: number;
  /** Wording guidance for the scriptwriter */
  wordingGuidance: string;
}

/**
 * Pre-defined prosody profiles for each emotional intent.
 */
export const EMOTIONAL_PROSODY: Record<EmotionalIntent, EmotionalProsody> = {
  awe: {
    rate: "slow",
    pitch: "low",
    volume: "medium",
    leadingPauseMs: 800,
    wordingGuidance: "Use expansive language. Let silences land. Invite the visitor to look up, step back, take it all in.",
  },
  curiosity: {
    rate: "medium",
    pitch: "+5%",
    volume: "medium",
    leadingPauseMs: 400,
    wordingGuidance: "Ask questions. Use 'notice', 'what if', 'look closer'. Build intrigue without resolving immediately.",
  },
  discomfort: {
    rate: "95%",
    pitch: "-5%",
    volume: "soft",
    leadingPauseMs: 600,
    wordingGuidance: "Don't shy away. Name the tension directly. Use shorter sentences. Leave moral weight unresolved.",
  },
  intimacy: {
    rate: "slow",
    pitch: "-10%",
    volume: "soft",
    leadingPauseMs: 700,
    wordingGuidance: "Speak as if sharing a secret. Use 'between you and me', 'come closer', 'this is personal'. Lower the energy.",
  },
  humor: {
    rate: "105%",
    pitch: "+10%",
    volume: "medium",
    leadingPauseMs: 300,
    wordingGuidance: "Use timing. Set up, pause, deliver. Wry observations, not jokes. 'Here's the thing…', 'Believe it or not…'.",
  },
  reflection: {
    rate: "85%",
    pitch: "low",
    volume: "soft",
    leadingPauseMs: 1000,
    wordingGuidance: "Slow way down. Invite silence. Use 'take a moment', 'what stays with you', 'there's no right answer here'.",
  },
  tension: {
    rate: "medium",
    pitch: "-5%",
    volume: "medium",
    leadingPauseMs: 500,
    wordingGuidance: "Build pressure. Use shorter clauses. 'But then—', 'And here's where it gets complicated.', 'Not everyone agrees.'",
  },
};

/**
 * Validate emotional intents across stops.
 * No two consecutive stops may share the same intent.
 */
export function validateEmotionalIntents(
  intents: EmotionalIntent[],
): { valid: boolean; errors: string[] } {
  const errors: string[] = [];

  for (let i = 1; i < intents.length; i++) {
    if (intents[i] === intents[i - 1]) {
      errors.push(
        `Stops ${i} and ${i + 1} both have emotionalIntent "${intents[i]}". ` +
        `Consecutive stops must differ to maintain emotional variety.`
      );
    }
  }

  return { valid: errors.length === 0, errors };
}

/**
 * Generate an SSML `<prosody>` wrapper for a narration block
 * based on the stop's emotional intent.
 */
export function wrapWithEmotionalProsody(
  ssmlContent: string,
  intent: EmotionalIntent,
): string {
  const p = EMOTIONAL_PROSODY[intent];
  return (
    `<break time="${p.leadingPauseMs}ms"/>` +
    `<prosody rate="${p.rate}" pitch="${p.pitch}" volume="${p.volume}">` +
    ssmlContent +
    `</prosody>`
  );
}

// =============================================================================
// EMOTIONAL ARC VALIDATION — Ensure intensity rises, dips, and rises again
// =============================================================================

/**
 * Numeric intensity for each emotional intent.
 * Higher = more emotionally charged.  This is an approximation used for
 * arc-shape analysis, not an absolute scale.
 */
export const EMOTIONAL_INTENSITY: Record<EmotionalIntent, number> = {
  humor:      2,   // lightest
  curiosity:  3,
  reflection: 4,
  intimacy:   5,
  discomfort: 6,
  tension:    7,
  awe:        8,   // heaviest
};

/**
 * Result of an emotional arc analysis.
 */
export interface EmotionalArcResult {
  valid: boolean;
  errors: string[];
  /** Intensity curve (one number per stop). */
  curve: number[];
  /** Whether a rise-dip-rise shape was detected. */
  hasArcShape: boolean;
  /** Indices of flat runs longer than allowed. */
  flatRuns: { startIndex: number; length: number; intensity: number }[];
  /** Whether the ending feels earned (final third has a peak). */
  endingEarned: boolean;
}

/**
 * Validate the emotional arc of a tour.
 *
 * Rules:
 *   1. Intensity must exhibit a rise-dip-rise pattern (not monotone).
 *   2. No flat emotional runs longer than 3 consecutive stops
 *      ("flat" = same intensity level).
 *   3. The ending must feel earned — the final third must contain the
 *      tour's highest intensity, and the last stop must not be the
 *      lowest-intensity stop.
 *
 * @param intents — one EmotionalIntent per stop, in order.
 * @param maxFlatRun — maximum consecutive stops at the same intensity (default 3).
 */
export function validateEmotionalArc(
  intents: EmotionalIntent[],
  maxFlatRun: number = 3,
): EmotionalArcResult {
  const errors: string[] = [];
  const curve = intents.map(i => EMOTIONAL_INTENSITY[i]);

  if (curve.length < 3) {
    return {
      valid: true,
      errors: [],
      curve,
      hasArcShape: true,
      flatRuns: [],
      endingEarned: true,
    };
  }

  // ── 1. Detect flat runs ──────────────────────────────────────────────
  const flatRuns: { startIndex: number; length: number; intensity: number }[] = [];
  let runStart = 0;
  let runLen = 1;

  for (let i = 1; i < curve.length; i++) {
    if (curve[i] === curve[i - 1]) {
      runLen++;
    } else {
      if (runLen > maxFlatRun) {
        flatRuns.push({ startIndex: runStart, length: runLen, intensity: curve[runStart] });
      }
      runStart = i;
      runLen = 1;
    }
  }
  if (runLen > maxFlatRun) {
    flatRuns.push({ startIndex: runStart, length: runLen, intensity: curve[runStart] });
  }

  for (const run of flatRuns) {
    errors.push(
      `Flat emotional run: stops ${run.startIndex + 1}–${run.startIndex + run.length} ` +
      `all at intensity ${run.intensity} (max ${maxFlatRun} consecutive allowed).`,
    );
  }

  // ── 2. Check arc shape (rise-dip-rise) ───────────────────────────────
  // Split tour into thirds and compute average intensity per third.
  const thirdLen = Math.max(1, Math.floor(curve.length / 3));
  const thirds = [
    curve.slice(0, thirdLen),
    curve.slice(thirdLen, thirdLen * 2),
    curve.slice(thirdLen * 2),
  ];
  const avgThirds = thirds.map(
    t => t.reduce((a, b) => a + b, 0) / t.length,
  );

  // Rise-dip-rise: first third < or ≈ middle, middle dips OR third rises
  // We check: third[2] > third[1] (final section rises) OR
  //           third[0] < third[2] (overall upward arc)
  // A completely flat or descending arc fails.
  const hasArcShape =
    avgThirds[2] > avgThirds[1] ||   // final third rises above middle
    avgThirds[2] > avgThirds[0];      // final third higher than opening

  if (!hasArcShape) {
    errors.push(
      `Emotional arc is flat or descending: thirds average ` +
      `[${avgThirds.map(a => a.toFixed(1)).join(", ")}]. ` +
      `Expected a rise in the final third.`,
    );
  }

  // ── 3. Earned ending ─────────────────────────────────────────────────
  // The final third must contain the tour's peak intensity.
  const peakIntensity = Math.max(...curve);
  const finalThird = curve.slice(thirdLen * 2);
  const finalThirdPeak = Math.max(...finalThird);
  const lastIntensity = curve[curve.length - 1];
  const minIntensity = Math.min(...curve);

  const endingEarned =
    finalThirdPeak === peakIntensity &&   // peak lives in final third
    lastIntensity > minIntensity;          // last stop isn't the lowest

  if (!endingEarned) {
    if (finalThirdPeak < peakIntensity) {
      errors.push(
        `Ending not earned: peak intensity (${peakIntensity}) is outside the final third ` +
        `(final third peak: ${finalThirdPeak}).`,
      );
    }
    if (lastIntensity <= minIntensity) {
      errors.push(
        `Ending feels abrupt: last stop intensity (${lastIntensity}) is the tour's minimum. ` +
        `The final stop should not be the emotional low point.`,
      );
    }
  }

  return {
    valid: errors.length === 0,
    errors,
    curve,
    hasArcShape,
    flatRuns,
    endingEarned,
  };
}

// =============================================================================
// GUIDE ASIDES — Controlled human interjections (20–30% of stops)
// =============================================================================

/**
 * The flavour of a guide aside.
 */
export type AsideType =
  | "surprising-fact"       // An unexpected detail the visitor wouldn't guess
  | "reflective-comment"    // A personal or philosophical observation
  | "rhetorical-question";  // A question that reframes how the visitor sees the work

export const ASIDE_TYPES: readonly AsideType[] = [
  "surprising-fact", "reflective-comment", "rhetorical-question",
] as const;

/**
 * A short, human-sounding aside the guide injects near a stop.
 *
 * Rules:
 *   - 20–30% of stops may include one (not required on every stop)
 *   - Must be ≤ 2 sentences
 *   - Must not interrupt narrative flow — placed at a natural seam
 */
export interface GuideAside {
  /** Which flavour of aside this is. */
  type: AsideType;
  /** The spoken text (≤ 2 sentences, plain language). */
  spokenText: string;
  /**
   * Where in the stop narration the aside should be placed.
   *   - "before-main"  → after arrival, before the main narrative
   *   - "after-hook"   → right after the narrative hook
   *   - "before-close" → just before the closing reflection
   */
  placement: "before-main" | "after-hook" | "before-close";
}

/**
 * Validate guide asides across a tour.
 * - Percentage of stops with asides must be between 20% and 30% (±1 stop tolerance)
 * - Each aside must be ≤ 2 sentences
 */
export function validateGuideAsides(
  asides: (GuideAside | undefined)[],
): { valid: boolean; errors: string[]; asideRate: number } {
  const errors: string[] = [];
  const total = asides.length;
  const withAside = asides.filter(Boolean).length;
  const rate = total > 0 ? withAside / total : 0;

  // Allow 1-stop tolerance on both sides for small tours
  const minAsides = Math.max(1, Math.floor(total * 0.2) - 1);
  const maxAsides = Math.ceil(total * 0.3) + 1;

  if (total >= 4 && withAside < minAsides) {
    errors.push(
      `Too few asides: ${withAside}/${total} (${(rate * 100).toFixed(0)}%). ` +
      `Target: 20–30%.`
    );
  }
  if (withAside > maxAsides) {
    errors.push(
      `Too many asides: ${withAside}/${total} (${(rate * 100).toFixed(0)}%). ` +
      `Target: 20–30%.`
    );
  }

  for (let i = 0; i < asides.length; i++) {
    const aside = asides[i];
    if (!aside) continue;
    // Count sentences by splitting on . ! ? followed by space or end
    const sentences = aside.spokenText
      .split(/[.!?]+\s*/)
      .filter(s => s.trim().length > 0);
    if (sentences.length > 2) {
      errors.push(
        `Stop ${i + 1} aside is ${sentences.length} sentences (max 2): "${aside.spokenText.slice(0, 60)}…"`
      );
    }
  }

  return { valid: errors.length === 0, errors, asideRate: rate };
}

// =============================================================================
// AGENCY MOMENTS — Visitor choice points (≥ 2 per tour)
// =============================================================================

/**
 * The kind of choice offered to the visitor.
 */
export type AgencyChoiceKind =
  | "go-deeper"    // Explore the current stop in more detail
  | "move-on"      // Continue to the next stop
  | "shift-theme"; // Pivot the narrative toward a different angle

export const AGENCY_CHOICE_KINDS: readonly AgencyChoiceKind[] = [
  "go-deeper", "move-on", "shift-theme",
] as const;

/**
 * A single option presented to the visitor at an agency moment.
 */
export interface AgencyChoice {
  /** Which kind of choice this is. */
  kind: AgencyChoiceKind;
  /** Conversational prompt shown/spoken to the visitor (1 sentence). */
  prompt: string;
  /** Whether this is the default path if the visitor doesn't choose. */
  isDefault: boolean;
}

/**
 * An agency moment — a point where the guide offers the visitor a choice.
 *
 * Rules:
 *   - At least 2 per tour
 *   - Each moment offers 2–3 choices
 *   - Exactly one choice must be marked isDefault
 *   - Language must be conversational, not menu-like
 */
export interface AgencyMoment {
  /** The conversational lead-in the guide speaks before presenting choices. */
  leadIn: string;
  /** The available choices (2–3). */
  choices: AgencyChoice[];
}

/**
 * Validate agency moments across a tour.
 *   - At least 2 moments total
 *   - Each moment has 2–3 choices with exactly 1 default
 *   - All three choice kinds must appear across the tour
 */
export function validateAgencyMoments(
  moments: (AgencyMoment | undefined)[],
): { valid: boolean; errors: string[] } {
  const errors: string[] = [];
  const present = moments.filter(Boolean) as AgencyMoment[];

  if (present.length < 2) {
    errors.push(
      `Only ${present.length} agency moment(s) found. Minimum 2 required.`
    );
  }

  const allKinds = new Set<AgencyChoiceKind>();

  for (let i = 0; i < moments.length; i++) {
    const m = moments[i];
    if (!m) continue;

    if (m.choices.length < 2 || m.choices.length > 3) {
      errors.push(
        `Stop ${i + 1} agency moment has ${m.choices.length} choices (need 2–3).`
      );
    }

    const defaults = m.choices.filter(c => c.isDefault);
    if (defaults.length !== 1) {
      errors.push(
        `Stop ${i + 1} agency moment has ${defaults.length} default(s) (need exactly 1).`
      );
    }

    for (const c of m.choices) {
      allKinds.add(c.kind);
    }
  }

  if (present.length >= 2 && allKinds.size < AGENCY_CHOICE_KINDS.length) {
    const missing = AGENCY_CHOICE_KINDS.filter(k => !allKinds.has(k));
    errors.push(
      `Choice kinds [${missing.join(", ")}] never appear. All three kinds should be offered across the tour.`
    );
  }

  return { valid: errors.length === 0, errors };
}

// =============================================================================
// MEMORY ANCHORS — Vivid metaphors visitors recall days later
// =============================================================================

/**
 * A memory anchor is a single vivid metaphor or image the guide plants
 * at a stop.  It must be simple enough for the visitor to recall days later.
 *
 * Rules:
 *   - Every stop MUST have one
 *   - Must be ≤ 1 sentence
 *   - Must use concrete, everyday imagery (not abstract art-speak)
 */
export interface MemoryAnchor {
  /** The vivid metaphor / image (≤ 1 sentence). */
  anchor: string;
}

/**
 * Validate memory anchors across a tour.
 *   - Every stop must have one
 *   - Each anchor must be ≤ 1 sentence and ≥ 15 chars
 */
export function validateMemoryAnchors(
  anchors: (MemoryAnchor | undefined)[],
): { valid: boolean; errors: string[] } {
  const errors: string[] = [];

  for (let i = 0; i < anchors.length; i++) {
    const a = anchors[i];
    if (!a || !a.anchor || a.anchor.trim().length < 15) {
      errors.push(
        `Stop ${i + 1}: memoryAnchor is missing or too short (need ≥ 15 chars).`
      );
      continue;
    }
    // ≤ 1 sentence check
    const sentences = a.anchor.split(/[.!?]+\s*/).filter(s => s.trim().length > 0);
    if (sentences.length > 1) {
      errors.push(
        `Stop ${i + 1}: memoryAnchor has ${sentences.length} sentences (max 1).`
      );
    }
  }

  return { valid: errors.length === 0, errors };
}

// =============================================================================
// INTENTIONAL SILENCE — Purposeful pauses before emotional peaks
// =============================================================================

/**
 * Placement of the silence relative to the stop's spoken narration.
 * - `before-narration`:  a breath before the guide begins speaking
 * - `before-reveal`:     just before the emotional peak / key revelation
 * - `after-narration`:   a beat after the guide finishes, letting it sink in
 */
export type SilencePlacement =
  | "before-narration"
  | "before-reveal"
  | "after-narration";

export const SILENCE_PLACEMENTS: readonly SilencePlacement[] = [
  "before-narration",
  "before-reveal",
  "after-narration",
] as const;

/**
 * An intentional silence moment — a purposeful 1-2 second pause that gives
 * the visitor time to absorb what they've seen or heard, or to build
 * anticipation before a revelation.
 *
 * Rules:
 *   - At least 3 per tour
 *   - Duration 1–2 seconds
 *   - Placed before emotional peaks or realizations
 *   - Never back-to-back (no two consecutive stops may both have a silence)
 */
export interface SilenceMoment {
  /** Duration in seconds (1–2). */
  durationSec: number;
  /** Where in the stop the silence is placed. */
  placement: SilencePlacement;
  /**
   * Optional brief whisper/instruction that frames the silence, e.g.
   * "Just look." or "Take a breath."  Must be ≤ 5 words, or omitted.
   */
  framingWhisper?: string;
}

/**
 * Validate silence moments across a tour.
 *   - At least 3 per tour
 *   - Duration 1–2 sec each
 *   - Never back-to-back
 *   - framingWhisper ≤ 5 words if present
 */
export function validateSilenceMoments(
  moments: (SilenceMoment | undefined)[],
): { valid: boolean; errors: string[] } {
  const errors: string[] = [];
  const total = moments.length;

  // Count
  const filled = moments.filter(Boolean) as SilenceMoment[];
  if (filled.length < 3) {
    errors.push(
      `Tour has ${filled.length} silence moments (need ≥ 3).`,
    );
  }

  let prevHadSilence = false;
  for (let i = 0; i < total; i++) {
    const m = moments[i];
    if (!m) {
      prevHadSilence = false;
      continue;
    }

    // Duration 1-2 sec
    if (m.durationSec < 1 || m.durationSec > 2) {
      errors.push(
        `Stop ${i + 1}: silence duration is ${m.durationSec}s (must be 1–2s).`,
      );
    }

    // Valid placement
    if (!SILENCE_PLACEMENTS.includes(m.placement)) {
      errors.push(
        `Stop ${i + 1}: invalid silence placement "${m.placement}".`,
      );
    }

    // Never back-to-back
    if (prevHadSilence) {
      errors.push(
        `Stop ${i + 1}: back-to-back silence moments (stops ${i} and ${i + 1}).`,
      );
    }

    // framingWhisper ≤ 5 words
    if (m.framingWhisper) {
      const wordCount = m.framingWhisper.trim().split(/\s+/).length;
      if (wordCount > 5) {
        errors.push(
          `Stop ${i + 1}: framingWhisper has ${wordCount} words (max 5).`,
        );
      }
    }

    prevHadSilence = true;
  }

  return { valid: errors.length === 0, errors };
}

// =============================================================================
// EXISTENTIAL CONTEXT — Why this exists, why here, why then, why it matters
// =============================================================================

/**
 * The four existential questions a stop's narration can address.
 *   - `why-made`:       Why was this made?  What drove its creation?
 *   - `why-here`:       Why is it in this place / museum / gallery?
 *   - `why-then`:       Why was it made at that particular moment in time?
 *   - `why-still-matters`: Why does it still matter today?
 */
export type ExistentialQuestion =
  | "why-made"
  | "why-here"
  | "why-then"
  | "why-still-matters";

export const EXISTENTIAL_QUESTIONS: readonly ExistentialQuestion[] = [
  "why-made",
  "why-here",
  "why-then",
  "why-still-matters",
] as const;

/**
 * Existential framing for a single stop.
 * Each stop must answer at least ONE of the four questions.
 * This ensures narration has purpose, not just description.
 *
 * Rules:
 *   - Every stop MUST have an existentialContext
 *   - At least one question must be answered (non-empty string ≥ 20 chars)
 *   - Across the tour, all four questions must appear at least once
 */
export interface ExistentialContext {
  /** Why was this object / artwork made? */
  whyMade?: string;
  /** Why is it here — in this museum, this room, this position? */
  whyHere?: string;
  /** Why was it created at that particular moment in history? */
  whyThen?: string;
  /** Why does it still matter to us today? */
  whyStillMatters?: string;
}

/**
 * Validate existential context across a tour.
 *   - Every stop must have at least one answered question (≥ 20 chars)
 *   - Across all stops, all 4 questions must be answered at least once
 */
export function validateExistentialContext(
  contexts: (ExistentialContext | undefined)[],
): { valid: boolean; errors: string[] } {
  const errors: string[] = [];
  const MIN_LENGTH = 20;

  const tourCoverage = new Set<ExistentialQuestion>();

  for (let i = 0; i < contexts.length; i++) {
    const ctx = contexts[i];
    if (!ctx) {
      errors.push(`Stop ${i + 1}: existentialContext is missing.`);
      continue;
    }

    const answered: ExistentialQuestion[] = [];
    if (ctx.whyMade && ctx.whyMade.trim().length >= MIN_LENGTH) answered.push("why-made");
    if (ctx.whyHere && ctx.whyHere.trim().length >= MIN_LENGTH) answered.push("why-here");
    if (ctx.whyThen && ctx.whyThen.trim().length >= MIN_LENGTH) answered.push("why-then");
    if (ctx.whyStillMatters && ctx.whyStillMatters.trim().length >= MIN_LENGTH) answered.push("why-still-matters");

    if (answered.length === 0) {
      errors.push(
        `Stop ${i + 1}: existentialContext has no answered question (need ≥ 1 answer of ≥ ${MIN_LENGTH} chars).`,
      );
    }

    for (const q of answered) tourCoverage.add(q);
  }

  // Tour-wide: all four questions must appear somewhere
  for (const q of EXISTENTIAL_QUESTIONS) {
    if (!tourCoverage.has(q)) {
      errors.push(
        `Tour-wide: no stop answers the "${q}" question. All four must appear at least once.`,
      );
    }
  }

  return { valid: errors.length === 0, errors };
}

// =============================================================================
// TEMPORAL MODULATION — Compressing centuries or stretching a single second
// =============================================================================

/**
 * The temporal "lens" used at a stop:
 *   - `compress`: collapse a long span (decades, centuries) into one vivid moment
 *   - `stretch`:  slow down and magnify a single second, gesture, or brushstroke
 *   - `juxtapose`: place two distant time points side by side for contrast
 */
export type TemporalScale = "compress" | "stretch" | "juxtapose";

export const TEMPORAL_SCALES: readonly TemporalScale[] = [
  "compress",
  "stretch",
  "juxtapose",
] as const;

/**
 * Temporal modulation for a single stop.  The guide explicitly cues a
 * time-shift in narration, either compressing centuries into one look
 * or stretching a single gesture into a full story.
 *
 * Rules:
 *   - Every stop MUST have a temporalModulation
 *   - spokenCue ≥ 20 chars (vivid, not generic)
 *   - Tour must use at least 2 distinct temporal scales
 *   - No more than 3 consecutive stops with the same scale
 */
export interface TemporalModulation {
  /** Which temporal lens this stop uses. */
  scale: TemporalScale;
  /**
   * The spoken narration fragment that cues the time shift.
   * e.g. "Five hundred years collapse into this one look."
   */
  spokenCue: string;
  /**
   * Optional: approximate time span being referenced, for context.
   * e.g. "1503–2024", "a single heartbeat", "three dynasties"
   */
  timeSpan?: string;
}

/**
 * Validate temporal modulation across a tour.
 *   - Every stop must have one with a spokenCue ≥ 20 chars
 *   - At least 2 distinct scales used across the tour
 *   - No more than 3 consecutive stops with the same scale
 */
export function validateTemporalModulation(
  modulations: (TemporalModulation | undefined)[],
): { valid: boolean; errors: string[] } {
  const errors: string[] = [];
  const MIN_CUE_LENGTH = 20;

  const scalesUsed = new Set<TemporalScale>();
  let consecutiveCount = 1;
  let lastScale: TemporalScale | undefined;

  for (let i = 0; i < modulations.length; i++) {
    const m = modulations[i];
    if (!m) {
      errors.push(`Stop ${i + 1}: temporalModulation is missing.`);
      lastScale = undefined;
      consecutiveCount = 1;
      continue;
    }

    if (!TEMPORAL_SCALES.includes(m.scale)) {
      errors.push(`Stop ${i + 1}: invalid temporal scale "${m.scale}".`);
    } else {
      scalesUsed.add(m.scale);
    }

    if (!m.spokenCue || m.spokenCue.trim().length < MIN_CUE_LENGTH) {
      errors.push(
        `Stop ${i + 1}: spokenCue is missing or too short (need ≥ ${MIN_CUE_LENGTH} chars).`,
      );
    }

    // Consecutive check
    if (m.scale === lastScale) {
      consecutiveCount++;
      if (consecutiveCount > 3) {
        errors.push(
          `Stop ${i + 1}: ${consecutiveCount} consecutive "${m.scale}" stops (max 3).`,
        );
      }
    } else {
      consecutiveCount = 1;
    }
    lastScale = m.scale;
  }

  if (scalesUsed.size < 2) {
    errors.push(
      `Tour uses only ${scalesUsed.size} temporal scale(s) (need ≥ 2 distinct).`,
    );
  }

  return { valid: errors.length === 0, errors };
}

// =============================================================================
// IMPLICIT PERSONALIZATION — Silent preference inference from visitor behavior
// =============================================================================

/**
 * Observable signals the system can detect at runtime without interrupting
 * the visitor.
 */
export type BehaviorSignal =
  | "walking-speed"
  | "pause-duration"
  | "question-frequency"
  | "replay-request"
  | "skip-request";

export const BEHAVIOR_SIGNALS: readonly BehaviorSignal[] = [
  "walking-speed",
  "pause-duration",
  "question-frequency",
  "replay-request",
  "skip-request",
] as const;

/**
 * The inferred visitor profile — a set of continuous dimensions that
 * evolve silently during the tour.  Each ranges from 0 (minimum) to 1
 * (maximum).
 */
export interface VisitorProfile {
  /** 0 = wants brief highlights, 1 = wants full deep-dives. */
  depthAppetite: number;
  /** 0 = quick / energetic, 1 = slow / contemplative. */
  pacingPreference: number;
  /** 0 = light / playful, 1 = serious / scholarly. */
  toneGravity: number;
  /** Confidence in the profile (0 = fresh / no data, 1 = well-calibrated). */
  confidence: number;
}

/**
 * A single behavioral observation logged at runtime.
 */
export interface BehaviorObservation {
  signal: BehaviorSignal;
  /** Raw value — interpretation depends on signal type. */
  value: number;
  /** Stop index where this was observed (0-based). */
  stopIndex: number;
  /** ISO timestamp. */
  timestamp: string;
}

/**
 * An adaptation directive attached to a stop.  It tells the runtime how
 * this stop's delivery should change based on the current visitor profile.
 *
 * Adaptations are pre-computed as conditional rules so the runtime can
 * apply them without re-planning.
 */
export interface AdaptationDirective {
  /**
   * Which profile dimension triggers this adaptation.
   */
  dimension: keyof Pick<VisitorProfile, "depthAppetite" | "pacingPreference" | "toneGravity">;
  /**
   * The threshold range that activates this adaptation.
   *   - `low`:  profile value < 0.35
   *   - `high`: profile value > 0.65
   */
  trigger: "low" | "high";
  /**
   * What changes when the trigger fires.
   */
  action: AdaptationAction;
}

/**
 * Concrete changes to stop delivery.
 */
export interface AdaptationAction {
  /** Multiply narration duration by this factor (e.g. 0.7 = 30% shorter). */
  durationFactor?: number;
  /** SSML rate override (e.g. "+10%", "-15%"). */
  ssmlRate?: string;
  /** Switch to a lighter or heavier narration variant. */
  narrationVariant?: "abbreviated" | "extended";
  /** Shift tone toward playful or toward scholarly. */
  toneShift?: "lighter" | "deeper";
  /** Short description for logging / debugging. */
  description: string;
}

/**
 * Per-stop personalization config.  Every stop carries a set of
 * pre-computed adaptation directives, plus a flag that says whether
 * this stop is a valid "reflection moment" where explicit preference
 * questions are allowed.
 */
export interface StopPersonalization {
  /**
   * Pre-computed conditional adaptations (usually 2-4 per stop).
   * The runtime evaluates each against the current VisitorProfile.
   */
  adaptations: AdaptationDirective[];
  /**
   * If true, this is a valid reflection moment — the only place where
   * the guide may ask an explicit preference question like
   * "Want more context, or shall we keep moving?"
   */
  allowExplicitQuestion: boolean;
  /**
   * Optional: the explicit question to ask if allowExplicitQuestion is
   * true and confidence is low (< 0.4).  Must be ≤ 15 words.
   */
  reflectionQuestion?: string;
}

/**
 * Validate stop personalizations across a tour.
 *   - Every stop must have a StopPersonalization
 *   - Each must have ≥ 1 adaptation directive
 *   - allowExplicitQuestion may be true only at reflection/cooldown roles
 *   - reflectionQuestion ≤ 15 words when present
 *   - No more than 30% of stops may allow explicit questions
 */
export function validateStopPersonalization(
  personalizations: (StopPersonalization | undefined)[],
  narrativeRoles?: (string | undefined)[],
): { valid: boolean; errors: string[] } {
  const errors: string[] = [];
  const total = personalizations.length;
  let explicitCount = 0;

  for (let i = 0; i < total; i++) {
    const p = personalizations[i];
    if (!p) {
      errors.push(`Stop ${i + 1}: stopPersonalization is missing.`);
      continue;
    }

    if (!p.adaptations || p.adaptations.length < 1) {
      errors.push(
        `Stop ${i + 1}: needs ≥ 1 adaptation directive.`,
      );
    }

    if (p.allowExplicitQuestion) {
      explicitCount++;
      // Only allowed at reflection-like roles
      if (narrativeRoles && narrativeRoles[i]) {
        const role = narrativeRoles[i]!;
        const allowed = new Set(["synthesis", "cooldown", "contrast"]);
        if (!allowed.has(role)) {
          errors.push(
            `Stop ${i + 1}: explicit question not allowed at "${role}" role (only synthesis/cooldown/contrast).`,
          );
        }
      }
    }

    if (p.reflectionQuestion) {
      const words = p.reflectionQuestion.trim().split(/\s+/).length;
      if (words > 15) {
        errors.push(
          `Stop ${i + 1}: reflectionQuestion has ${words} words (max 15).`,
        );
      }
    }
  }

  if (explicitCount > Math.ceil(total * 0.3)) {
    errors.push(
      `Tour has ${explicitCount} explicit-question stops (max ${Math.ceil(total * 0.3)}, 30%).`,
    );
  }

  return { valid: errors.length === 0, errors };
}

// =============================================================================
// NEGATIVE GUIDANCE — Counterintuitive viewing directions
// =============================================================================

/**
 * A negative guidance moment tells the visitor what NOT to focus on first,
 * then redirects their attention to something more revealing — and explains
 * why.  This breaks autopilot viewing habits.
 *
 * Rules:
 *   - 20–40% of stops may include one
 *   - `avoidFocus` and `redirectTo` must each be ≥ 10 chars
 *   - `reason` must be ≥ 20 chars (explain why)
 *   - `spokenText` must be ≥ 25 chars (the full spoken line)
 *   - Never on back-to-back stops (to avoid feeling nagging)
 */
export interface NegativeGuidance {
  /** What the visitor should NOT focus on first. */
  avoidFocus: string;
  /** Where the visitor should look / attend instead. */
  redirectTo: string;
  /** Why this redirection matters. */
  reason: string;
  /** The full spoken narration fragment delivered to the visitor. */
  spokenText: string;
}

/**
 * Validate negative guidance across a tour.
 *   - 20–40% of stops
 *   - Field length minimums
 *   - Never back-to-back
 */
export function validateNegativeGuidance(
  guidances: (NegativeGuidance | undefined)[],
): { valid: boolean; errors: string[] } {
  const errors: string[] = [];
  const total = guidances.length;

  const filled = guidances.filter(Boolean) as NegativeGuidance[];
  const pct = total > 0 ? filled.length / total : 0;

  if (filled.length > 0 && pct < 0.2) {
    errors.push(
      `Tour has ${filled.length}/${total} negative guidance moments (${(pct * 100).toFixed(0)}%, need ≥ 20%).`,
    );
  }
  if (pct > 0.4) {
    errors.push(
      `Tour has ${filled.length}/${total} negative guidance moments (${(pct * 100).toFixed(0)}%, max 40%).`,
    );
  }

  let prevHad = false;
  for (let i = 0; i < total; i++) {
    const g = guidances[i];
    if (!g) {
      prevHad = false;
      continue;
    }

    if (g.avoidFocus.trim().length < 10) {
      errors.push(`Stop ${i + 1}: avoidFocus too short (need ≥ 10 chars).`);
    }
    if (g.redirectTo.trim().length < 10) {
      errors.push(`Stop ${i + 1}: redirectTo too short (need ≥ 10 chars).`);
    }
    if (g.reason.trim().length < 20) {
      errors.push(`Stop ${i + 1}: reason too short (need ≥ 20 chars).`);
    }
    if (g.spokenText.trim().length < 25) {
      errors.push(`Stop ${i + 1}: spokenText too short (need ≥ 25 chars).`);
    }

    if (prevHad) {
      errors.push(`Stop ${i + 1}: back-to-back negative guidance (stops ${i} and ${i + 1}).`);
    }
    prevHad = true;
  }

  return { valid: errors.length === 0, errors };
}

// =============================================================================
// GUIDE VULNERABILITY — Admitting uncertainty or debate (once per tour)
// =============================================================================

/**
 * The flavour of the vulnerability moment.
 *   - `scholarly-debate`:  historians / experts disagree
 *   - `personal-uncertainty`:  the guide themselves isn't sure
 *   - `open-question`:  a question that genuinely has no answer
 */
export type VulnerabilityKind =
  | "scholarly-debate"
  | "personal-uncertainty"
  | "open-question";

export const VULNERABILITY_KINDS: readonly VulnerabilityKind[] = [
  "scholarly-debate",
  "personal-uncertainty",
  "open-question",
] as const;

/**
 * A single moment where the guide admits uncertainty or acknowledges
 * debate — humanizing the guide without breaking authority.
 *
 * Rules:
 *   - Exactly 1 per tour (rare = powerful)
 *   - spokenText ≥ 30 chars
 *   - Must never undermine the guide's overall credibility
 */
export interface GuideVulnerability {
  /** The flavour of the admission. */
  kind: VulnerabilityKind;
  /** The full spoken line delivered to the visitor. */
  spokenText: string;
  /** Brief context on what the debate / uncertainty is about. */
  subject: string;
}

/**
 * Validate guide vulnerability moments across a tour.
 *   - Exactly 1 per tour
 *   - spokenText ≥ 30 chars
 *   - Valid kind
 */
export function validateGuideVulnerability(
  moments: (GuideVulnerability | undefined)[],
): { valid: boolean; errors: string[] } {
  const errors: string[] = [];

  const filled = moments.filter(Boolean) as GuideVulnerability[];

  if (filled.length === 0) {
    errors.push("Tour has no guide vulnerability moment (need exactly 1).");
  } else if (filled.length > 1) {
    errors.push(
      `Tour has ${filled.length} vulnerability moments (need exactly 1). Rarity is what makes it powerful.`,
    );
  }

  for (let i = 0; i < moments.length; i++) {
    const m = moments[i];
    if (!m) continue;

    if (!VULNERABILITY_KINDS.includes(m.kind)) {
      errors.push(`Stop ${i + 1}: invalid vulnerability kind "${m.kind}".`);
    }
    if (!m.spokenText || m.spokenText.trim().length < 30) {
      errors.push(
        `Stop ${i + 1}: spokenText too short (need ≥ 30 chars).`,
      );
    }
    if (!m.subject || m.subject.trim().length < 10) {
      errors.push(
        `Stop ${i + 1}: subject too short (need ≥ 10 chars).`,
      );
    }
  }

  return { valid: errors.length === 0, errors };
}

// =============================================================================
// VISITOR IDENTITY MIRRORING — Subtly reflect the visitor's situation
// =============================================================================

/**
 * The inferred visitor context.  Determined at tour start and never
 * explicitly labelled in narration.
 *   - `solo`:   visiting alone → narration reflects introspection
 *   - `group`:  visiting with others → narration reflects shared experience
 *   - `rushed`: limited time → narration reflects urgency without pressure
 */
export type VisitorContext = "solo" | "group" | "rushed";

export const VISITOR_CONTEXTS: readonly VisitorContext[] = [
  "solo",
  "group",
  "rushed",
] as const;

/**
 * A subtle narration adaptation that mirrors the visitor's identity
 * without ever naming it.  The guide's word choice, pronouns, and
 * framing shift to match.
 *
 * Rules:
 *   - Every stop MUST have a visitorMirroring
 *   - spokenCue ≥ 20 chars (the actual narration fragment)
 *   - The spoken cue must NOT explicitly label the visitor's situation
 *     (no "since you're alone…" or "because you're in a hurry…")
 *   - All stops in a tour must target the same VisitorContext
 */
export interface VisitorMirroring {
  /** The visitor context this stop is adapted for. */
  context: VisitorContext;
  /**
   * A narration fragment that subtly reflects the visitor's situation.
   * Woven into the stop's spoken content.
   */
  spokenCue: string;
  /**
   * The pronoun / framing style used.
   * e.g. "you" for solo, "you all / notice together" for group,
   * "quick glance" for rushed.
   */
  framingStyle: string;
}

/**
 * Validate visitor mirroring across a tour.
 *   - Every stop must have one
 *   - spokenCue ≥ 20 chars
 *   - All must target the same context
 *   - framingStyle ≥ 5 chars
 */
export function validateVisitorMirroring(
  mirrorings: (VisitorMirroring | undefined)[],
): { valid: boolean; errors: string[] } {
  const errors: string[] = [];

  const contexts = new Set<VisitorContext>();

  for (let i = 0; i < mirrorings.length; i++) {
    const m = mirrorings[i];
    if (!m) {
      errors.push(`Stop ${i + 1}: visitorMirroring is missing.`);
      continue;
    }

    if (!VISITOR_CONTEXTS.includes(m.context)) {
      errors.push(`Stop ${i + 1}: invalid visitor context "${m.context}".`);
    } else {
      contexts.add(m.context);
    }

    if (!m.spokenCue || m.spokenCue.trim().length < 20) {
      errors.push(
        `Stop ${i + 1}: spokenCue too short (need ≥ 20 chars).`,
      );
    }

    if (!m.framingStyle || m.framingStyle.trim().length < 5) {
      errors.push(
        `Stop ${i + 1}: framingStyle too short (need ≥ 5 chars).`,
      );
    }
  }

  if (contexts.size > 1) {
    errors.push(
      `Tour mixes visitor contexts: [${[...contexts].join(", ")}]. All stops must target the same context.`,
    );
  }

  return { valid: errors.length === 0, errors };
}

// =============================================================================
// POST-VISIT CONTINUITY — One small action after leaving
// =============================================================================

/**
 * The flavour of the post-visit action.
 *   - `thought`:              a question or idea to sit with
 *   - `observation`:          something to notice in the real world
 *   - `conversation-starter`: a prompt to share with someone
 */
export type PostVisitActionKind =
  | "thought"
  | "observation"
  | "conversation-starter";

export const POST_VISIT_ACTION_KINDS: readonly PostVisitActionKind[] = [
  "thought",
  "observation",
  "conversation-starter",
] as const;

/**
 * A single, small action the visitor can take after leaving the museum.
 * Extends the tour's impact beyond the walls — without upselling.
 *
 * Rules:
 *   - Exactly 1 per tour
 *   - spokenText ≥ 30 chars
 *   - Must NOT contain upsell language (tickets, premium, subscribe, etc.)
 *   - Must feel natural, not like homework
 */
export interface PostVisitContinuity {
  /** The kind of action suggested. */
  kind: PostVisitActionKind;
  /** The full spoken suggestion delivered to the visitor. */
  spokenText: string;
  /** Brief label for what the action is about. */
  subject: string;
  /**
   * How it connects back to the tour's narrative.
   * e.g. "Ties back to the theme of impermanence we followed all tour."
   */
  narrativeConnection: string;
}

/** Words that signal upsell language — these must not appear in spokenText. */
const UPSELL_BLOCKLIST = /\b(ticket|premium|subscribe|upgrade|membership|shop|gift\s?shop|buy|purchase|download|app\s?store)\b/i;

/**
 * Validate post-visit continuity.
 *   - Must exist (exactly 1 per tour)
 *   - spokenText ≥ 30 chars
 *   - No upsell language
 *   - subject ≥ 10 chars
 *   - narrativeConnection ≥ 15 chars
 */
export function validatePostVisitContinuity(
  continuity: PostVisitContinuity | undefined,
): { valid: boolean; errors: string[] } {
  const errors: string[] = [];

  if (!continuity) {
    errors.push("Tour has no post-visit continuity action.");
    return { valid: false, errors };
  }

  if (!POST_VISIT_ACTION_KINDS.includes(continuity.kind)) {
    errors.push(`Invalid post-visit action kind "${continuity.kind}".`);
  }

  if (!continuity.spokenText || continuity.spokenText.trim().length < 30) {
    errors.push(
      `spokenText too short (need ≥ 30 chars).`,
    );
  }

  if (continuity.spokenText && UPSELL_BLOCKLIST.test(continuity.spokenText)) {
    errors.push(
      `spokenText contains upsell language — post-visit actions must never sell.`,
    );
  }

  if (!continuity.subject || continuity.subject.trim().length < 10) {
    errors.push(`subject too short (need ≥ 10 chars).`);
  }

  if (!continuity.narrativeConnection || continuity.narrativeConnection.trim().length < 15) {
    errors.push(`narrativeConnection too short (need ≥ 15 chars).`);
  }

  return { valid: errors.length === 0, errors };
}

// =============================================================================
// COGNITIVE LOAD PROFILE — Concept density regulation
// =============================================================================

/**
 * How concept-heavy a stop is, and what adjustments are prescribed.
 *
 * When concept density is high the guide must reduce terminology and
 * increase metaphor usage.  This field is REQUIRED on every stop so
 * the voice engine / runtime can apply the prescribed adjustments.
 *
 * Rules:
 *   - Every stop MUST have a cognitiveLoadProfile.
 *   - conceptDensity is 1–5 (1 = very light, 5 = very heavy).
 *   - When conceptDensity ≥ 4, adjustments MUST include "reduce-terminology"
 *     and "increase-metaphor".
 *   - The tour must not have > 2 consecutive stops at density ≥ 4
 *     (visitor fatigue).
 *   - metaphorSuggestion is mandatory when density ≥ 3 — a concrete
 *     metaphor or analogy to ground the abstract content.
 */

export type CognitiveAdjustment =
  | "reduce-terminology"   // Swap jargon for everyday words
  | "increase-metaphor"    // Add concrete analogies
  | "shorten-sentences"    // Break complex syntax into simple clauses
  | "add-visual-anchor"    // Point the visitor's eyes at something concrete
  | "slow-pacing";         // Let ideas land before the next one arrives

export const COGNITIVE_ADJUSTMENTS: readonly CognitiveAdjustment[] = [
  "reduce-terminology", "increase-metaphor", "shorten-sentences",
  "add-visual-anchor", "slow-pacing",
] as const;

export interface CognitiveLoadProfile {
  /**
   * Concept density score: 1 (very light, mostly visual) through
   * 5 (very heavy, multiple abstract concepts stacked).
   */
  conceptDensity: number;

  /**
   * Which adjustments the guide / voice engine should apply.
   * At density ≥ 4, MUST include "reduce-terminology" and "increase-metaphor".
   */
  adjustments: CognitiveAdjustment[];

  /**
   * A concrete metaphor or analogy to ground abstract content.
   * Required when conceptDensity ≥ 3.  ≥ 15 chars.
   *
   * Example: "Think of this technique like a conversation where
   * both people talk at the same time."
   */
  metaphorSuggestion?: string;

  /**
   * Internal reasoning: what makes this stop concept-heavy (or light).
   * Not visitor-facing.  ≥ 10 chars.
   */
  densityReason: string;
}

/**
 * Validate cognitive load profiles across all stops.
 *
 * Checks:
 *   1. Every stop has a profile.
 *   2. conceptDensity in [1, 5].
 *   3. At density ≥ 4, adjustments include reduce-terminology + increase-metaphor.
 *   4. At density ≥ 3, metaphorSuggestion exists and ≥ 15 chars.
 *   5. densityReason ≥ 10 chars.
 *   6. No more than 2 consecutive stops at density ≥ 4.
 *   7. All adjustments are valid values.
 */
export function validateCognitiveLoad(
  profiles: (CognitiveLoadProfile | undefined)[],
): { valid: boolean; errors: string[] } {
  const errors: string[] = [];
  let consecutiveHeavy = 0;

  for (let i = 0; i < profiles.length; i++) {
    const cl = profiles[i];
    const label = `Stop ${i + 1}`;

    // 1.
    if (!cl) {
      errors.push(`${label}: missing cognitiveLoadProfile.`);
      consecutiveHeavy = 0;
      continue;
    }

    // 2.
    if (cl.conceptDensity < 1 || cl.conceptDensity > 5 || !Number.isInteger(cl.conceptDensity)) {
      errors.push(`${label}: conceptDensity must be an integer 1–5 (got ${cl.conceptDensity}).`);
    }

    // 7. Valid adjustments
    for (const adj of cl.adjustments) {
      if (!COGNITIVE_ADJUSTMENTS.includes(adj)) {
        errors.push(`${label}: invalid adjustment "${adj}".`);
      }
    }

    // 3.
    if (cl.conceptDensity >= 4) {
      if (!cl.adjustments.includes("reduce-terminology")) {
        errors.push(
          `${label}: conceptDensity is ${cl.conceptDensity} but adjustments lack ` +
          `"reduce-terminology". Heavy stops must simplify language.`,
        );
      }
      if (!cl.adjustments.includes("increase-metaphor")) {
        errors.push(
          `${label}: conceptDensity is ${cl.conceptDensity} but adjustments lack ` +
          `"increase-metaphor". Heavy stops need concrete analogies.`,
        );
      }
    }

    // 4.
    if (cl.conceptDensity >= 3) {
      if (!cl.metaphorSuggestion || cl.metaphorSuggestion.trim().length < 15) {
        errors.push(
          `${label}: conceptDensity is ${cl.conceptDensity} but metaphorSuggestion ` +
          `is missing or too short (need ≥ 15 chars). Dense content needs a grounding metaphor.`,
        );
      }
    }

    // 5.
    if (!cl.densityReason || cl.densityReason.trim().length < 10) {
      errors.push(`${label}: densityReason too short (need ≥ 10 chars).`);
    }

    // 6. Consecutive heavy tracking
    if (cl.conceptDensity >= 4) {
      consecutiveHeavy++;
      if (consecutiveHeavy > 2) {
        errors.push(
          `${label}: 3+ consecutive stops at conceptDensity ≥ 4. ` +
          `Visitor fatigue — interleave lighter stops.`,
        );
      }
    } else {
      consecutiveHeavy = 0;
    }
  }

  return { valid: errors.length === 0, errors };
}

// =============================================================================
// IMAGINATION PROMPT — Brief invitations to imagine
// =============================================================================

/**
 * What kind of imagining the visitor is invited to do.
 *
 *   "sound"        — imagine a sound connected to the scene
 *   "past-scene"   — picture the moment the object captures or preceded
 *   "human-moment" — feel what a person in the work experienced
 */
export type ImaginationKind = "sound" | "past-scene" | "human-moment";

export const IMAGINATION_KINDS: readonly ImaginationKind[] = [
  "sound", "past-scene", "human-moment",
] as const;

/**
 * A brief, optional invitation for the visitor to imagine something
 * connected to the exhibit.
 *
 * Rules:
 *   - 2–3 stops per tour may carry one.
 *   - spokenPrompt must be short (≤ 2 sentences, ≤ 120 chars).
 *   - Must feel invitational, never mandatory ("Imagine…", "Picture…",
 *     "What would it sound like if…").
 *   - No consecutive imagination prompts.
 */
export interface ImaginationPrompt {
  /** What the visitor is asked to imagine. */
  kind: ImaginationKind;

  /**
   * The spoken invitation.  Must be brief (≤ 120 chars) and
   * invitational — the visitor can choose to engage or not.
   * ≥ 15 chars.
   *
   * Examples:
   *   "Imagine the sound of hammers on stone echoing through this hall."
   *   "Picture the room this hung in — small, candlelit, private."
   *   "For a moment, feel what it was like to sit for this portrait."
   */
  spokenPrompt: string;

  /**
   * How this imagined element connects to the exhibit's story.
   * Internal reasoning, not visitor-facing.  ≥ 10 chars.
   */
  narrativeConnection: string;
}

/**
 * Validate imagination prompts across all stops.
 *
 * Checks:
 *   1. 2–3 prompts per tour (for tours ≥ 5 stops).
 *   2. Each has a valid kind.
 *   3. spokenPrompt is 15–120 chars.
 *   4. narrativeConnection ≥ 10 chars.
 *   5. No two consecutive stops carry a prompt.
 *   6. spokenPrompt uses invitational language.
 */
export function validateImaginationPrompts(
  prompts: (ImaginationPrompt | undefined)[],
): { valid: boolean; errors: string[] } {
  const errors: string[] = [];
  const indices: number[] = [];

  const INVITATIONAL =
    /\b(imagine|picture|feel|hear|listen|think of|what if|what would|close your eyes|for a moment)\b/i;

  for (let i = 0; i < prompts.length; i++) {
    const ip = prompts[i];
    if (!ip) continue;
    indices.push(i);
    const label = `Stop ${i + 1}`;

    // 2. Valid kind
    if (!IMAGINATION_KINDS.includes(ip.kind)) {
      errors.push(`${label}: invalid imagination kind "${ip.kind}".`);
    }

    // 3. spokenPrompt length
    const len = ip.spokenPrompt?.trim().length ?? 0;
    if (len < 15) {
      errors.push(`${label}: spokenPrompt too short (need ≥ 15 chars).`);
    } else if (len > 120) {
      errors.push(
        `${label}: spokenPrompt too long (${len} chars, max 120). ` +
        `Imagination prompts must be brief.`,
      );
    }

    // 6. Invitational language
    if (ip.spokenPrompt && !INVITATIONAL.test(ip.spokenPrompt)) {
      errors.push(
        `${label}: spokenPrompt lacks invitational language. ` +
        `Use "Imagine…", "Picture…", "Feel…", or similar.`,
      );
    }

    // 4. narrativeConnection
    if (!ip.narrativeConnection || ip.narrativeConnection.trim().length < 10) {
      errors.push(`${label}: narrativeConnection too short (need ≥ 10 chars).`);
    }
  }

  // 1. Count (for tours ≥ 5 stops)
  if (prompts.length >= 5) {
    if (indices.length < 2) {
      errors.push(
        `Tour has ${indices.length} imagination prompt(s) (need 2–3). ` +
        `Visitors benefit from brief imaginative invitations.`,
      );
    } else if (indices.length > 3) {
      errors.push(
        `Tour has ${indices.length} imagination prompts (max 3). ` +
        `Too many dilute their impact.`,
      );
    }
  }

  // 5. No consecutive
  for (let k = 1; k < indices.length; k++) {
    if (indices[k] === indices[k - 1] + 1) {
      errors.push(
        `Stops ${indices[k - 1] + 1} and ${indices[k] + 1} have consecutive ` +
        `imagination prompts. Space them out for impact.`,
      );
    }
  }

  return { valid: errors.length === 0, errors };
}

// =============================================================================
// TEMPORAL IMMEDIACY — Present-moment framing
// =============================================================================

/**
 * A present-moment framing that connects the exhibit, the current time,
 * and the visitor's physical presence *right now*.
 *
 * The guide grounds an historical or artistic object in the lived
 * present — not as trivia ("it was made in 1503") but as felt relevance
 * ("You're seeing this at a moment when…").
 *
 * Rules:
 *   - At least 1 stop per tour must carry a temporalImmediacy moment.
 *   - The spoken line must reference all three anchors: the exhibit,
 *     the present, and the visitor.
 *   - The connection must feel natural, not forced — no random current
 *     events shoehorned in.
 */

/**
 * What aspect of the present is being invoked.
 *
 *   "cultural-moment"  — a current cultural conversation or shift
 *   "seasonal"         — time of year, light, weather, season
 *   "personal-now"     — the visitor's act of standing here today
 *   "anniversary"      — a relevant anniversary or date alignment
 *   "contemporary-echo"— a modern parallel to the exhibit's theme
 */
export type ImmediacyAnchor =
  | "cultural-moment"
  | "seasonal"
  | "personal-now"
  | "anniversary"
  | "contemporary-echo";

export const IMMEDIACY_ANCHORS: readonly ImmediacyAnchor[] = [
  "cultural-moment", "seasonal", "personal-now", "anniversary", "contemporary-echo",
] as const;

export interface TemporalImmediacy {
  /** Which present-time anchor the guide invokes. */
  anchor: ImmediacyAnchor;

  /**
   * The spoken line that connects exhibit + now + visitor.
   * Must reference all three.  ≥ 25 chars.
   *
   * Example:
   *   "You're seeing this at a moment when the conversation
   *    about power looks exactly like it did when this was painted."
   */
  spokenFraming: string;

  /**
   * How the exhibit connects to the present.  Internal reasoning.  ≥ 15 chars.
   */
  exhibitToNowConnection: string;

  /**
   * Why the visitor's presence matters — what changes because THEY
   * are HERE, NOW.  Internal reasoning.  ≥ 15 chars.
   */
  visitorPresenceReason: string;
}

/**
 * Validate temporal immediacy across all stops.
 *
 * Checks:
 *   1. At least 1 stop has a temporalImmediacy (for tours ≥ 3 stops).
 *   2. Each present has a valid anchor.
 *   3. spokenFraming ≥ 25 chars.
 *   4. exhibitToNowConnection ≥ 15 chars.
 *   5. visitorPresenceReason ≥ 15 chars.
 *   6. spokenFraming references the present (contains a present-tense
 *      or now-oriented phrase).
 */
export function validateTemporalImmediacy(
  entries: (TemporalImmediacy | undefined)[],
): { valid: boolean; errors: string[] } {
  const errors: string[] = [];
  let count = 0;

  const PRESENT_PHRASES =
    /\b(now|today|right now|this moment|at a moment when|standing here|you're seeing|you are seeing|as you|as we stand|in this room today|this year|this season|this century)\b/i;

  for (let i = 0; i < entries.length; i++) {
    const ti = entries[i];
    if (!ti) continue;
    count++;
    const label = `Stop ${i + 1}`;

    // 2. Valid anchor
    if (!IMMEDIACY_ANCHORS.includes(ti.anchor)) {
      errors.push(`${label}: invalid anchor "${ti.anchor}".`);
    }

    // 3. spokenFraming length
    if (!ti.spokenFraming || ti.spokenFraming.trim().length < 25) {
      errors.push(
        `${label}: spokenFraming too short (need ≥ 25 chars). ` +
        `The framing must connect exhibit, present, and visitor.`,
      );
    }

    // 6. Must reference the present
    if (ti.spokenFraming && !PRESENT_PHRASES.test(ti.spokenFraming)) {
      errors.push(
        `${label}: spokenFraming doesn't reference the present moment. ` +
        `Must include a now-oriented phrase ("right now", "today", "at a moment when", etc.).`,
      );
    }

    // 4. exhibitToNowConnection
    if (!ti.exhibitToNowConnection || ti.exhibitToNowConnection.trim().length < 15) {
      errors.push(`${label}: exhibitToNowConnection too short (need ≥ 15 chars).`);
    }

    // 5. visitorPresenceReason
    if (!ti.visitorPresenceReason || ti.visitorPresenceReason.trim().length < 15) {
      errors.push(`${label}: visitorPresenceReason too short (need ≥ 15 chars).`);
    }
  }

  // 1. Minimum 1
  if (entries.length >= 3 && count < 1) {
    errors.push(
      `Tour has no temporal immediacy moments. At least 1 stop must ` +
      `connect the exhibit to the visitor's present moment.`,
    );
  }

  return { valid: errors.length === 0, errors };
}

// =============================================================================
// GUIDE CONFIDENCE — Calibrated certainty based on scholarship + intent
// =============================================================================

/**
 * How certain the guide sounds at each stop.
 *
 * High confidence for established facts; softer, more tentative tone
 * for interpretation, emotional moments, and contested scholarship.
 * This prevents the guide from sounding uniformly authoritative
 * (which feels robotic) or uniformly hedging (which feels weak).
 *
 * Rules:
 *   - Every stop MUST have a guideConfidence.
 *   - confidenceLevel is derived from data provenance + emotional intent.
 *   - toneMarker is a short SSML/prosody hint for the voice engine.
 *   - spokenHedge (optional) is an explicit hedging phrase injected into
 *     narration when confidence is low or medium-low.
 *   - The tour must use ≥ 2 distinct confidence levels (no flat authority).
 */

export type ConfidenceLevel =
  | "definitive"    // Museum-verified fact, scholarly consensus
  | "confident"     // Well-sourced but room for nuance
  | "measured"      // Interpretation with strong backing
  | "speculative"   // Educated guess, debated, or personal reading
  | "open";         // Deliberately ambiguous — invites the visitor to decide

export const CONFIDENCE_LEVELS: readonly ConfidenceLevel[] = [
  "definitive", "confident", "measured", "speculative", "open",
] as const;

/**
 * Numeric weight for each level (higher = more certain).
 * Used for validation (diversity check) and SSML prosody decisions.
 */
export const CONFIDENCE_WEIGHT: Record<ConfidenceLevel, number> = {
  definitive: 5,
  confident: 4,
  measured: 3,
  speculative: 2,
  open: 1,
};

export interface GuideConfidence {
  /** How certain the guide sounds. */
  confidenceLevel: ConfidenceLevel;

  /**
   * Short prosody / SSML hint for the voice engine.
   * E.g. "steady, authoritative" or "slower, softer, invitational".
   * ≥ 5 chars.
   */
  toneMarker: string;

  /**
   * Optional hedging phrase woven into narration when confidence is
   * speculative or open.  Must sound natural, not evasive.
   * E.g. "One reading suggests…", "It's hard to say for certain, but…"
   */
  spokenHedge?: string;

  /**
   * Internal reasoning: why this confidence level was chosen.
   * Not visitor-facing.  ≥ 10 chars.
   */
  calibrationReason: string;
}

/**
 * Validate guide confidence across all stops.
 *
 * Checks:
 *   1. Every stop has a guideConfidence.
 *   2. Each has a valid confidenceLevel.
 *   3. toneMarker ≥ 5 chars.
 *   4. calibrationReason ≥ 10 chars.
 *   5. If confidenceLevel is speculative or open, spokenHedge should exist.
 *   6. Tour uses ≥ 2 distinct confidence levels (no monotone authority).
 */
export function validateGuideConfidence(
  entries: (GuideConfidence | undefined)[],
): { valid: boolean; errors: string[] } {
  const errors: string[] = [];
  const levelsUsed = new Set<ConfidenceLevel>();

  for (let i = 0; i < entries.length; i++) {
    const gc = entries[i];
    const label = `Stop ${i + 1}`;

    if (!gc) {
      errors.push(`${label}: missing guideConfidence — every stop needs calibrated certainty.`);
      continue;
    }

    // 2. Valid level
    if (!CONFIDENCE_LEVELS.includes(gc.confidenceLevel)) {
      errors.push(`${label}: invalid confidenceLevel "${gc.confidenceLevel}".`);
    } else {
      levelsUsed.add(gc.confidenceLevel);
    }

    // 3. toneMarker
    if (!gc.toneMarker || gc.toneMarker.trim().length < 5) {
      errors.push(`${label}: toneMarker too short (need ≥ 5 chars).`);
    }

    // 4. calibrationReason
    if (!gc.calibrationReason || gc.calibrationReason.trim().length < 10) {
      errors.push(`${label}: calibrationReason too short (need ≥ 10 chars).`);
    }

    // 5. Hedge required for low confidence
    if (
      (gc.confidenceLevel === "speculative" || gc.confidenceLevel === "open") &&
      (!gc.spokenHedge || gc.spokenHedge.trim().length < 5)
    ) {
      errors.push(
        `${label}: confidenceLevel is "${gc.confidenceLevel}" but spokenHedge is ` +
        `missing or too short. Low-confidence stops need an explicit hedging phrase.`,
      );
    }

    // Hedge should NOT appear for definitive stops
    if (gc.confidenceLevel === "definitive" && gc.spokenHedge) {
      errors.push(
        `${label}: definitive stops should not have a spokenHedge — ` +
        `hedging undercuts established facts.`,
      );
    }
  }

  // 6. Diversity
  if (entries.length >= 4 && levelsUsed.size < 2) {
    errors.push(
      `Tour uses only ${levelsUsed.size} confidence level(s) ` +
      `(need ≥ 2). Monotone authority sounds robotic; vary the guide's certainty.`,
    );
  }

  return { valid: errors.length === 0, errors };
}

// =============================================================================
// ATTENTION RESET — Cognitive breathing room after dense stops
// =============================================================================

/**
 * An attention-reset moment placed AFTER a cognitively dense stop.
 *
 * When the previous stop was heavy (deep-dive, immersive rhythm, complex
 * content), the guide shifts to simpler language, shorter sentences, and
 * visual-only prompts so the visitor's brain can breathe.
 *
 * Rules:
 *   - At least 2 resets per tour.
 *   - Must follow a cognitively dense stop (immersive rhythm, deep-dive
 *     or emotional-peak role, high-intensity emotional intent).
 *   - visualPrompt ≥ 10 chars — a pure "look at this" invitation with
 *     no interpretation.
 *   - simpleSpoken ≥ 15 chars — shorter, simpler language (no jargon,
 *     no compound sentences).
 *   - resetReason ≥ 10 chars — internal reasoning (not visitor-facing).
 */
export interface AttentionReset {
  /**
   * A visual-only prompt: "Just look at the light on the surface."
   * No analysis, no history — pure visual invitation.  ≥ 10 chars.
   */
  visualPrompt: string;

  /**
   * Simplified spoken narration for this stop — shorter sentences,
   * everyday vocabulary, no jargon.  ≥ 15 chars.
   */
  simpleSpoken: string;

  /**
   * Internal reasoning for why this reset was placed here.
   * Not visitor-facing.  ≥ 10 chars.
   */
  resetReason: string;

  /**
   * Index (0-based) of the preceding dense stop that triggered
   * this reset.
   */
  precedingDenseStopIndex: number;
}

/** Regex matching overly complex language that shouldn't appear in a reset. */
const RESET_COMPLEXITY_BLOCKLIST =
  /\b(furthermore|nevertheless|notwithstanding|juxtapos(e|ition)|dialectic|paradigm|epistemolog|ontolog|hermeneutic|iconograph|liminal|chiaroscuro|sfumato|tenebrism)\b/i;

/**
 * Validate attention resets across all stops.
 *
 * Checks:
 *   1. At least 2 resets per tour (for tours ≥ 5 stops).
 *   2. Each reset has valid visualPrompt (≥ 10 chars).
 *   3. Each reset has valid simpleSpoken (≥ 15 chars, no complex jargon).
 *   4. Each reset has valid resetReason (≥ 10 chars).
 *   5. precedingDenseStopIndex is valid and < the reset stop's own index.
 *   6. No two consecutive resets (that would flatten the tour's energy).
 */
export function validateAttentionResets(
  resets: (AttentionReset | undefined)[],
): { valid: boolean; errors: string[] } {
  const errors: string[] = [];
  const resetIndices: number[] = [];

  for (let i = 0; i < resets.length; i++) {
    const ar = resets[i];
    if (!ar) continue;
    resetIndices.push(i);
    const label = `Stop ${i + 1}`;

    // 2. visualPrompt
    if (!ar.visualPrompt || ar.visualPrompt.trim().length < 10) {
      errors.push(
        `${label}: visualPrompt too short (need ≥ 10 chars). ` +
        `A visual-only prompt must give the eyes something to land on.`,
      );
    }

    // 3. simpleSpoken — length + no jargon
    if (!ar.simpleSpoken || ar.simpleSpoken.trim().length < 15) {
      errors.push(
        `${label}: simpleSpoken too short (need ≥ 15 chars). ` +
        `The reset spoken text must be present but simple.`,
      );
    } else if (RESET_COMPLEXITY_BLOCKLIST.test(ar.simpleSpoken)) {
      errors.push(
        `${label}: simpleSpoken contains complex jargon. ` +
        `Attention resets must use simple, everyday language.`,
      );
    }

    // 4. resetReason
    if (!ar.resetReason || ar.resetReason.trim().length < 10) {
      errors.push(
        `${label}: resetReason too short (need ≥ 10 chars).`,
      );
    }

    // 5. precedingDenseStopIndex valid and < i
    if (ar.precedingDenseStopIndex < 0 || ar.precedingDenseStopIndex >= resets.length) {
      errors.push(
        `${label}: precedingDenseStopIndex ${ar.precedingDenseStopIndex} out of range.`,
      );
    } else if (ar.precedingDenseStopIndex >= i) {
      errors.push(
        `${label}: precedingDenseStopIndex (${ar.precedingDenseStopIndex}) must be ` +
        `before this stop's own index (${i}).`,
      );
    }
  }

  // 1. Minimum 2 resets (for non-trivial tours)
  if (resets.length >= 5 && resetIndices.length < 2) {
    errors.push(
      `Tour has ${resetIndices.length} attention reset(s) (need ≥ 2). ` +
      `Visitors need cognitive breathing room after dense stops.`,
    );
  }

  // 6. No consecutive resets
  for (let k = 1; k < resetIndices.length; k++) {
    if (resetIndices[k] === resetIndices[k - 1] + 1) {
      errors.push(
        `Stops ${resetIndices[k - 1] + 1} and ${resetIndices[k] + 1} are consecutive ` +
        `resets. Back-to-back resets flatten the tour's energy — space them out.`,
      );
    }
  }

  return { valid: errors.length === 0, errors };
}

// =============================================================================
// SPATIAL NARRATIVE — Space as a storytelling element
// =============================================================================

/**
 * How the physical space participates in the story at each stop.
 *
 * The guide must reference at least one spatial quality — room
 * transitions, scale shifts, ceiling height / openness — and weave it
 * into the narrative so space becomes a character, not just a container.
 *
 * Rules:
 *   - Every stop MUST have a spatialNarrative (space is always present).
 *   - At least one spatialCue must be non-empty.
 *   - spokenIntegration ≥ 20 chars — the line where space enters the story.
 *   - narrativePurpose ≥ 15 chars — why this spatial quality matters here.
 */

/** The kinds of spatial qualities the guide can reference. */
export type SpatialCueKind =
  | "room-transition"   // Moving from one room to another, threshold moments
  | "scale-shift"       // Change in object size, room size, or openness
  | "ceiling-height"    // Tall vaults, low ceilings, compression or expansion
  | "openness"          // Wide galleries, narrow corridors, sight lines
  | "light-quality"     // Natural light, dim alcoves, dramatic illumination
  | "enclosure"         // Intimate rooms, claustrophobic passages
  | "threshold"         // Doorways, archways, passage points
  | "proximity";        // How close you stand — intimate vs. distant viewing

export const SPATIAL_CUE_KINDS: readonly SpatialCueKind[] = [
  "room-transition", "scale-shift", "ceiling-height", "openness",
  "light-quality", "enclosure", "threshold", "proximity",
] as const;

export interface SpatialNarrative {
  /**
   * Which spatial qualities are referenced at this stop.
   * Must include at least one.
   */
  cues: SpatialCueKind[];

  /**
   * The spoken line where the guide integrates space into the narrative.
   * Must feel natural — space as metaphor, not architecture lecture.
   * ≥ 20 chars.
   *
   * Examples:
   *   "This room opens up — and so does the idea."
   *   "Notice how low the ceiling is here. The artist wanted you close."
   */
  spokenIntegration: string;

  /**
   * Why this spatial quality matters for the story at this stop.
   * Internal reasoning, not visitor-facing.  ≥ 15 chars.
   */
  narrativePurpose: string;

  /**
   * Optional: what changed spatially since the previous stop.
   * Helps the guide narrate transitions ("We've just moved from…").
   */
  transitionFromPrevious?: string;
}

/**
 * Validate spatial narratives across all stops.
 *
 * Checks:
 *   1. Every stop has a spatialNarrative.
 *   2. Each spatialNarrative has ≥ 1 valid cue.
 *   3. spokenIntegration ≥ 20 chars and is not purely directional.
 *   4. narrativePurpose ≥ 15 chars.
 *   5. The tour uses ≥ 3 distinct cue kinds (diversity of spatial awareness).
 */
export function validateSpatialNarratives(
  narratives: (SpatialNarrative | undefined)[],
): { valid: boolean; errors: string[] } {
  const errors: string[] = [];
  const allCues = new Set<SpatialCueKind>();

  for (let i = 0; i < narratives.length; i++) {
    const sn = narratives[i];
    const label = `Stop ${i + 1}`;

    if (!sn) {
      errors.push(`${label}: missing spatialNarrative — space is always present.`);
      continue;
    }

    // 2. At least one valid cue
    const validCues = (sn.cues || []).filter(c => SPATIAL_CUE_KINDS.includes(c));
    if (validCues.length === 0) {
      errors.push(`${label}: spatialNarrative has no valid cues.`);
    }
    for (const c of validCues) allCues.add(c);

    // 3. spokenIntegration length + quality
    if (!sn.spokenIntegration || sn.spokenIntegration.trim().length < 20) {
      errors.push(
        `${label}: spokenIntegration too short (need ≥ 20 chars). ` +
        `Space must enter the narrative, not just be mentioned.`,
      );
    } else {
      // Reject purely directional lines
      const DIRECTIONAL_ONLY = /^(turn|go|walk|head|proceed|continue|exit|enter)\b/i;
      if (DIRECTIONAL_ONLY.test(sn.spokenIntegration.trim())) {
        errors.push(
          `${label}: spokenIntegration starts with a directional verb. ` +
          `Spatial narration must be storytelling, not wayfinding.`,
        );
      }
    }

    // 4. narrativePurpose length
    if (!sn.narrativePurpose || sn.narrativePurpose.trim().length < 15) {
      errors.push(
        `${label}: narrativePurpose too short (need ≥ 15 chars). ` +
        `Explain why this spatial quality matters for the story.`,
      );
    }
  }

  // 5. Cue diversity across the tour
  if (narratives.length >= 4 && allCues.size < 3) {
    errors.push(
      `Tour uses only ${allCues.size} distinct spatial cue kind(s) ` +
      `(need ≥ 3 for spatial variety). Kinds used: [${[...allCues].join(", ")}].`,
    );
  }

  return { valid: errors.length === 0, errors };
}

// =============================================================================
// UNRESOLVED THREAD — Productive ambiguity that extends beyond the tour
// =============================================================================

/**
 * One story thread that is intentionally left partially unresolved.
 *
 * The guide openly acknowledges the ambiguity, positioning it not as
 * a failure but as an invitation.  The unresolved thread must be tied
 * to the tour's post-visit continuity so the visitor carries the
 * question out of the museum.
 *
 * Rules:
 *   - Exactly 1 unresolved thread per tour.
 *   - Must reference an existing story thread by id.
 *   - The guide must have an explicit spoken acknowledgment of the
 *     ambiguity (ambiguityAcknowledgment).
 *   - A tease must appear earlier in the tour (setupSpoken, with the
 *     stop index where it's first planted).
 *   - The connection to post-visit continuity must be explained
 *     (postVisitConnection, ≥ 15 chars).
 */
export interface UnresolvedThread {
  /** The id of the story thread that remains unresolved. */
  threadId: string;
  /** Human-readable label of the thread (for logging / display). */
  threadLabel: string;
  /**
   * The stop index (0-based) where the unresolved nature is first hinted.
   * Must be in the first half of the tour.
   */
  setupStopIndex: number;
  /**
   * Spoken line planted at the setup stop — hints that this thread
   * won't be neatly resolved.
   */
  setupSpoken: string;
  /**
   * The stop index (0-based) where the guide explicitly acknowledges
   * the ambiguity.  Must be in the second half of the tour.
   */
  acknowledgeStopIndex: number;
  /**
   * Spoken acknowledgment of the ambiguity.  Must feel honest, never
   * evasive.  The guide admits the question is bigger than the tour.
   */
  ambiguityAcknowledgment: string;
  /**
   * How this unresolved thread connects to the post-visit continuity
   * action.  Internal reasoning, not visitor-facing.
   */
  postVisitConnection: string;
}

/**
 * Validate the unresolved thread.
 *
 * Checks:
 *   1. Exactly 1 unresolved thread exists.
 *   2. threadId references a real story thread.
 *   3. setupStopIndex is in the first half of the tour.
 *   4. acknowledgeStopIndex is in the second half and > setupStopIndex.
 *   5. setupSpoken ≥ 15 chars.
 *   6. ambiguityAcknowledgment ≥ 20 chars.
 *   7. postVisitConnection ≥ 15 chars.
 *   8. ambiguityAcknowledgment uses honest language (not evasive).
 */
export function validateUnresolvedThread(
  thread: UnresolvedThread | undefined,
  storyThreadIds: string[],
  totalStops: number,
): { valid: boolean; errors: string[] } {
  const errors: string[] = [];

  // 1. Must exist
  if (!thread) {
    errors.push(
      `Tour has no unresolved thread. Exactly one story thread must ` +
      `remain partially unresolved to create productive ambiguity.`,
    );
    return { valid: false, errors };
  }

  // 2. Valid thread reference
  if (!storyThreadIds.includes(thread.threadId)) {
    errors.push(
      `Unresolved thread references threadId "${thread.threadId}" which ` +
      `does not exist in the tour's story threads [${storyThreadIds.join(", ")}].`,
    );
  }

  const midpoint = Math.floor(totalStops / 2);

  // 3. Setup in first half
  if (thread.setupStopIndex < 0 || thread.setupStopIndex >= totalStops) {
    errors.push(
      `setupStopIndex ${thread.setupStopIndex} is out of range [0, ${totalStops - 1}].`,
    );
  } else if (thread.setupStopIndex > midpoint) {
    errors.push(
      `setupStopIndex ${thread.setupStopIndex} is in the second half of the tour. ` +
      `The setup must be planted early (first half, ≤ stop ${midpoint}).`,
    );
  }

  // 4. Acknowledge in second half, after setup
  if (thread.acknowledgeStopIndex < 0 || thread.acknowledgeStopIndex >= totalStops) {
    errors.push(
      `acknowledgeStopIndex ${thread.acknowledgeStopIndex} is out of range [0, ${totalStops - 1}].`,
    );
  } else if (thread.acknowledgeStopIndex < midpoint) {
    errors.push(
      `acknowledgeStopIndex ${thread.acknowledgeStopIndex} is in the first half. ` +
      `The acknowledgment must come late (second half, ≥ stop ${midpoint}).`,
    );
  }
  if (thread.acknowledgeStopIndex <= thread.setupStopIndex) {
    errors.push(
      `acknowledgeStopIndex (${thread.acknowledgeStopIndex}) must be after ` +
      `setupStopIndex (${thread.setupStopIndex}).`,
    );
  }

  // 5. setupSpoken length
  if (!thread.setupSpoken || thread.setupSpoken.trim().length < 15) {
    errors.push(
      `setupSpoken is missing or too short (min 15 chars). ` +
      `The hint must be substantive enough to plant the seed.`,
    );
  }

  // 6. ambiguityAcknowledgment length
  if (!thread.ambiguityAcknowledgment || thread.ambiguityAcknowledgment.trim().length < 20) {
    errors.push(
      `ambiguityAcknowledgment is missing or too short (min 20 chars). ` +
      `The guide must openly name the unresolved question.`,
    );
  }

  // 8. Honest language check (not evasive)
  if (thread.ambiguityAcknowledgment) {
    const HONEST_PHRASES = /\b(don't know|can't answer|still open|remains|unanswered|no one knows|bigger than|beyond what|we may never|unresolved|not settled|honest|honestly|truth is|hard to say|no easy answer|open question|still debated|still wondering)\b/i;
    if (!HONEST_PHRASES.test(thread.ambiguityAcknowledgment)) {
      errors.push(
        `ambiguityAcknowledgment must use honest language acknowledging ` +
        `uncertainty ("we don't know", "still open", "no easy answer", etc.). ` +
        `The guide must name the ambiguity, not dodge it.`,
      );
    }
  }

  // 7. postVisitConnection length
  if (!thread.postVisitConnection || thread.postVisitConnection.trim().length < 15) {
    errors.push(
      `postVisitConnection is missing or too short (min 15 chars). ` +
      `Explain how the unresolved thread ties to the post-visit action.`,
    );
  }

  return { valid: errors.length === 0, errors };
}

// =============================================================================
// INFLECTION MOMENTS — Stops that mark a turning point
// =============================================================================

/**
 * The domain of the turning point.
 *
 *   art     — a stylistic, technical, or conceptual break in art history
 *   history — a political, social, or economic pivot point
 *   culture — a shift in values, beliefs, or collective consciousness
 */
export type InflectionDomain = "art" | "history" | "culture";

export const INFLECTION_DOMAINS: readonly InflectionDomain[] = [
  "art", "history", "culture",
] as const;

/**
 * An inflection moment marks a stop as a historical turning point.
 *
 * Critical rule: the guide reveals the significance AFTER the visitor
 * has already experienced the object, not before.  The narration starts
 * with "what you just saw" language, not "you're about to see."
 *
 * Rules:
 *   - At least 1 per tour (the tour must include a turning point).
 *   - Max 2 per tour (too many dilutes the impact).
 *   - Each must name its domain (art / history / culture).
 *   - `beforeReveal` is what the guide says WHILE the visitor looks,
 *     without telegraphing the significance.
 *   - `afterReveal` is the explanation delivered AFTER the fact.
 *   - `afterReveal` must contain backward-looking language.
 *   - `whyItMattered` gives the broader consequence (1–2 sentences).
 */
export interface InflectionMoment {
  /** The domain this turning point belongs to. */
  domain: InflectionDomain;
  /**
   * What the guide says while the visitor looks at the object,
   * deliberately withholding the significance.  Sets up the reveal.
   */
  beforeReveal: string;
  /**
   * The reveal — delivered after the visitor has taken in the object.
   * Must use backward-looking language ("What you just saw…",
   * "That piece you were looking at…", "Now that you've seen it…").
   */
  afterReveal: string;
  /**
   * The broader consequence — why this turning point mattered beyond
   * this single object.  1–2 sentences.
   */
  whyItMattered: string;
}

/**
 * Validate inflection moments across all stops.
 *
 * Checks:
 *   1. At least 1 inflection moment per tour.
 *   2. At most 2 per tour.
 *   3. domain is a valid InflectionDomain.
 *   4. beforeReveal is non-empty (≥ 15 chars).
 *   5. afterReveal is non-empty (≥ 20 chars) and uses backward-looking language.
 *   6. whyItMattered is non-empty (≥ 20 chars).
 *   7. When count = 2, domains must differ.
 */
export function validateInflectionMoments(
  moments: (InflectionMoment | undefined)[],
): { valid: boolean; errors: string[] } {
  const errors: string[] = [];

  const present = moments
    .map((m, i) => m ? { moment: m, index: i } : null)
    .filter((x): x is { moment: InflectionMoment; index: number } => x != null);

  // 1. Min 1
  if (present.length < 1) {
    errors.push(
      `Tour has no inflection moments (need at least 1). ` +
      `Every tour must mark at least one historical turning point.`,
    );
  }

  // 2. Max 2
  if (present.length > 2) {
    errors.push(
      `Tour has ${present.length} inflection moments (max 2). ` +
      `Too many turning points dilutes their impact.`,
    );
  }

  const BACKWARD_PHRASES = /\b(what you just|now that you've|that piece you|looking back|you just saw|you've just|you were looking|having seen|after seeing|now you know|now you see)\b/i;

  for (const { moment, index } of present) {
    const prefix = `Stop ${index + 1} inflectionMoment:`;

    // 3. Valid domain
    if (!INFLECTION_DOMAINS.includes(moment.domain)) {
      errors.push(`${prefix} invalid domain "${moment.domain}".`);
    }

    // 4. beforeReveal
    if (!moment.beforeReveal || moment.beforeReveal.trim().length < 15) {
      errors.push(
        `${prefix} beforeReveal is missing or too short (min 15 chars). ` +
        `The guide must say something while the visitor looks.`,
      );
    }

    // 5. afterReveal + backward-looking language
    if (!moment.afterReveal || moment.afterReveal.trim().length < 20) {
      errors.push(
        `${prefix} afterReveal is missing or too short (min 20 chars). ` +
        `The reveal must explain the significance after the fact.`,
      );
    } else if (!BACKWARD_PHRASES.test(moment.afterReveal)) {
      errors.push(
        `${prefix} afterReveal must use backward-looking language ` +
        `("What you just saw…", "Now that you've seen it…", etc.). ` +
        `The reveal comes AFTER, not before.`,
      );
    }

    // 6. whyItMattered
    if (!moment.whyItMattered || moment.whyItMattered.trim().length < 20) {
      errors.push(
        `${prefix} whyItMattered is missing or too short (min 20 chars). ` +
        `Explain the broader consequence.`,
      );
    }
  }

  // 7. Domain variety when count = 2
  if (present.length === 2) {
    if (present[0].moment.domain === present[1].moment.domain) {
      errors.push(
        `Both inflection moments use domain "${present[0].moment.domain}". ` +
        `Use different domains for variety.`,
      );
    }
  }

  return { valid: errors.length === 0, errors };
}

// =============================================================================
// MICRO STORIES — Short object-centered narratives with arc structure
// =============================================================================

/**
 * The narrative subject of a micro story.
 *
 *   moment   — a specific instant in time (a glance, a decision, a revelation)
 *   person   — a real human connected to the object (artist, patron, subject)
 *   decision — a choice someone made that the object embodies or records
 */
export type MicroStorySubject = "moment" | "person" | "decision";

export const MICRO_STORY_SUBJECTS: readonly MicroStorySubject[] = [
  "moment", "person", "decision",
] as const;

/**
 * A short narrative with a beginning, tension, and resolution, tied
 * directly to the object at the current stop.
 *
 * Rules:
 *   - 2–3 per tour (not every stop gets one — they're special).
 *   - Must have all three beats: beginning, tension, resolution.
 *   - Must connect to the specific object (objectConnection).
 *   - Each beat is 1–2 sentences; the whole story ≤ 60 words.
 *   - Subject types should vary across the tour.
 */
export interface MicroStory {
  /** What kind of narrative this is. */
  subject: MicroStorySubject;
  /** The opening — sets the scene in 1–2 sentences. */
  beginning: string;
  /** The tension — introduces conflict, surprise, or stakes. */
  tension: string;
  /** The resolution — lands the story with meaning. */
  resolution: string;
  /** How this story connects to the physical object at this stop. */
  objectConnection: string;
}

/**
 * Validate micro stories across all stops.
 *
 * Checks:
 *   1. 2–3 micro stories per tour (not more, not fewer).
 *   2. Each micro story has all three beats (non-empty).
 *   3. Each beat is ≤ 2 sentences.
 *   4. Total word count per story ≤ 60 words.
 *   5. objectConnection is non-empty (≥ 10 chars).
 *   6. subject is a valid MicroStorySubject.
 *   7. Subject types should include at least 2 distinct kinds when count ≥ 2.
 */
export function validateMicroStories(
  stories: (MicroStory | undefined)[],
): { valid: boolean; errors: string[] } {
  const errors: string[] = [];

  const present = stories
    .map((s, i) => s ? { story: s, index: i } : null)
    .filter((x): x is { story: MicroStory; index: number } => x != null);

  // 1. Count check
  if (present.length < 2) {
    errors.push(
      `Tour has ${present.length} micro stories (need 2–3). ` +
      `A few stops should feature a short object-centered narrative.`,
    );
  }
  if (present.length > 3) {
    errors.push(
      `Tour has ${present.length} micro stories (max 3). ` +
      `Micro stories lose impact if overused.`,
    );
  }

  for (const { story, index } of present) {
    const prefix = `Stop ${index + 1} microStory:`;

    // 6. Valid subject
    if (!MICRO_STORY_SUBJECTS.includes(story.subject)) {
      errors.push(`${prefix} invalid subject "${story.subject}".`);
    }

    // 2. All three beats present
    for (const beat of ["beginning", "tension", "resolution"] as const) {
      if (!story[beat] || story[beat].trim().length === 0) {
        errors.push(`${prefix} missing "${beat}" beat.`);
      }
    }

    // 3. Each beat ≤ 2 sentences (rough: count periods, exclamation, question marks)
    for (const beat of ["beginning", "tension", "resolution"] as const) {
      const text = story[beat] || "";
      const sentenceCount = text.split(/[.!?]+/).filter(s => s.trim().length > 0).length;
      if (sentenceCount > 2) {
        errors.push(
          `${prefix} "${beat}" has ${sentenceCount} sentences (max 2). Keep beats tight.`,
        );
      }
    }

    // 4. Total word count ≤ 60
    const totalWords = [story.beginning, story.tension, story.resolution]
      .join(" ")
      .trim()
      .split(/\s+/)
      .length;
    if (totalWords > 60) {
      errors.push(
        `${prefix} total ${totalWords} words across beats (max 60). Micro stories must be concise.`,
      );
    }

    // 5. objectConnection
    if (!story.objectConnection || story.objectConnection.trim().length < 10) {
      errors.push(
        `${prefix} objectConnection is missing or too short (min 10 chars). ` +
        `The story must tie to the physical object.`,
      );
    }
  }

  // 7. Subject variety
  if (present.length >= 2) {
    const distinctSubjects = new Set(present.map(p => p.story.subject));
    if (distinctSubjects.size < 2) {
      errors.push(
        `All ${present.length} micro stories use subject "${[...distinctSubjects][0]}". ` +
        `Use at least 2 distinct subject types for variety.`,
      );
    }
  }

  return { valid: errors.length === 0, errors };
}

// =============================================================================
// INTRA-TOUR GUIDE MEMORY — Subtle callbacks to earlier visitor moments
// =============================================================================

/**
 * The type of earlier moment the guide is referencing.
 *
 *   reaction  — the visitor lingered, smiled, leaned in, paused
 *   question  — the visitor asked something (or was prompted)
 *   choice    — the visitor made a decision at an agency moment
 */
export type GuideMemoryTrigger = "reaction" | "question" | "choice";

export const GUIDE_MEMORY_TRIGGERS: readonly GuideMemoryTrigger[] = [
  "reaction", "question", "choice",
] as const;

/**
 * A single guide-memory reference — a subtle callback to something
 * that happened earlier in the tour.
 *
 * Rules:
 *   - ≤ 3 per tour (infrequent, never pushy)
 *   - Must reference an earlier stop (referenceStopIndex < this stop)
 *   - spokenText must be short and understated (≤ 25 words)
 *   - Must never feel like surveillance ("I noticed you...")
 *     but rather like shared experience ("Remember when we...")
 */
export interface GuideMemoryReference {
  /** What kind of earlier moment is being referenced. */
  trigger: GuideMemoryTrigger;
  /**
   * 0-based index of the earlier stop this references.
   * Must be strictly less than the current stop's index.
   */
  referenceStopIndex: number;
  /** Short, understated spoken callback (≤ 25 words). */
  spokenText: string;
  /**
   * Why this callback matters narratively — internal reasoning,
   * not shown to the visitor.
   */
  narrativeReason: string;
}

/**
 * Validate guide memory references across all stops.
 *
 * Checks:
 *   1. ≤ 3 references per tour.
 *   2. Each reference points to an earlier stop (referenceStopIndex < current).
 *   3. spokenText is ≤ 25 words and ≥ 5 words.
 *   4. No surveillance-style phrasing ("I noticed you", "I saw you", "I watched").
 *   5. narrativeReason is non-empty.
 *   6. trigger is a valid GuideMemoryTrigger.
 */
export function validateGuideMemoryReferences(
  refs: (GuideMemoryReference | undefined)[],
): { valid: boolean; errors: string[] } {
  const errors: string[] = [];

  const present = refs.filter((r): r is GuideMemoryReference => r != null);

  // 1. Max 3 per tour
  if (present.length > 3) {
    errors.push(
      `Tour has ${present.length} guide-memory references (max 3). ` +
      `Memory callbacks must be infrequent to feel genuine.`,
    );
  }

  const SURVEILLANCE_PHRASES = /\b(i noticed you|i saw you|i watched you|i observed you|i could see you|i was watching)\b/i;

  for (let i = 0; i < refs.length; i++) {
    const ref = refs[i];
    if (!ref) continue;

    const prefix = `Stop ${i + 1} guide-memory:`;

    // 6. Valid trigger
    if (!GUIDE_MEMORY_TRIGGERS.includes(ref.trigger)) {
      errors.push(`${prefix} invalid trigger "${ref.trigger}".`);
    }

    // 2. Must reference an earlier stop
    if (ref.referenceStopIndex >= i) {
      errors.push(
        `${prefix} referenceStopIndex ${ref.referenceStopIndex} must be less than ` +
        `current stop index ${i}.`,
      );
    }
    if (ref.referenceStopIndex < 0) {
      errors.push(`${prefix} referenceStopIndex cannot be negative.`);
    }

    // 3. Word count
    const words = ref.spokenText.trim().split(/\s+/).length;
    if (words > 25) {
      errors.push(
        `${prefix} spokenText has ${words} words (max 25). Keep it understated.`,
      );
    }
    if (words < 5) {
      errors.push(
        `${prefix} spokenText has only ${words} words (min 5). Needs enough context to land.`,
      );
    }

    // 4. No surveillance phrasing
    if (SURVEILLANCE_PHRASES.test(ref.spokenText)) {
      errors.push(
        `${prefix} spokenText uses surveillance-style phrasing. ` +
        `Use shared-experience language instead ("Remember when we…", "Earlier, we…").`,
      );
    }

    // 5. narrativeReason
    if (!ref.narrativeReason || ref.narrativeReason.trim().length < 10) {
      errors.push(
        `${prefix} narrativeReason is missing or too short (min 10 chars).`,
      );
    }
  }

  return { valid: errors.length === 0, errors };
}

// =============================================================================
// THREE-ACT TOUR STRUCTURE — Every tour is shaped as a three-act narrative
// =============================================================================

/**
 * The three-act structure that shapes every tour.
 *
 *   Act I   — Invitation & orientation: welcomes the visitor, sets the theme,
 *             plants the first seeds of curiosity.
 *   Act II  — Tension, contrast, discovery: the tour's dramatic core, with
 *             escalating stakes, surprises, and multiple perspectives.
 *   Act III — Meaning, synthesis, release: ties threads together, delivers
 *             the emotional peak, and releases the visitor with purpose.
 *
 * Rules:
 *   - Every tour MUST have exactly 3 acts.
 *   - Every stop MUST belong to exactly one act.
 *   - Acts must be contiguous (no interleaving).
 *   - Each act must contain at least 1 stop.
 *   - Emotional intensity and narrative roles must align with the act:
 *       Act I  → orientation, foreshadowing; lighter emotions (curiosity, humor)
 *       Act II → deep-dive, contrast, foreshadowing; tension, discomfort, curiosity
 *       Act III → emotional-peak, synthesis, cooldown; awe, reflection, intimacy
 */
export type TourActNumber = 1 | 2 | 3;

export const TOUR_ACT_NUMBERS: readonly TourActNumber[] = [1, 2, 3] as const;

/**
 * Labels and creative descriptions for each act.
 */
export const TOUR_ACT_LABELS: Record<TourActNumber, { label: string; description: string }> = {
  1: {
    label: "Act I — Invitation & Orientation",
    description: "Welcome the visitor, set the theme, plant seeds of curiosity.",
  },
  2: {
    label: "Act II — Tension, Contrast, Discovery",
    description: "The dramatic core — escalating stakes, surprises, multiple perspectives.",
  },
  3: {
    label: "Act III — Meaning, Synthesis, Release",
    description: "Tie threads together, deliver the emotional peak, release with purpose.",
  },
};

/**
 * Narrative roles that are allowed in each act.
 * Stops with roles outside these sets are flagged.
 */
export const ACT_ALLOWED_ROLES: Record<TourActNumber, readonly NarrativeRole[]> = {
  1: ["orientation", "foreshadowing", "deep-dive"],
  2: ["foreshadowing", "deep-dive", "contrast", "emotional-peak"],
  3: ["emotional-peak", "synthesis", "cooldown", "deep-dive"],
};

/**
 * Emotional intents that are *preferred* in each act.
 * Non-preferred intents produce warnings, not hard errors.
 */
export const ACT_PREFERRED_INTENTS: Record<TourActNumber, readonly EmotionalIntent[]> = {
  1: ["curiosity", "humor", "awe"],
  2: ["tension", "discomfort", "curiosity", "awe", "humor"],
  3: ["awe", "reflection", "intimacy", "tension"],
};

/**
 * A single act within the three-act tour structure.
 */
export interface TourAct {
  /** Which act this is (1, 2, or 3). */
  act: TourActNumber;
  /** Human-readable label (e.g. "Act I — Invitation & Orientation"). */
  label: string;
  /** Creative description of the act's purpose. */
  description: string;
  /** Index of the first stop in this act (0-based, inclusive). */
  startStopIndex: number;
  /** Index of the last stop in this act (0-based, inclusive). */
  endStopIndex: number;
  /** Number of stops in this act. */
  stopCount: number;
  /**
   * A short spoken transition line the guide delivers when crossing
   * from the previous act into this one.  Undefined for Act I.
   */
  spokenTransition?: string;
}

/**
 * The complete three-act structure of a tour.
 */
export interface TourActStructure {
  /** The three acts — always length 3. */
  acts: [TourAct, TourAct, TourAct];
  /** Total number of stops across all acts. */
  totalStops: number;
}

/**
 * Validation result for the three-act structure.
 */
export interface TourActValidation {
  valid: boolean;
  errors: string[];
  warnings: string[];
}

/**
 * Validate the three-act structure of a tour.
 *
 * Checks:
 *   1. Exactly 3 acts present.
 *   2. Acts are numbered 1, 2, 3 in order.
 *   3. Act boundaries are contiguous (no gaps, no overlaps).
 *   4. Each act has ≥ 1 stop.
 *   5. The union of all acts covers all stops.
 *   6. Narrative roles in each act belong to the allowed set.
 *   7. Emotional intents in each act prefer the recommended set (warnings).
 *   8. emotional-peak must appear in Act III (hard error).
 *   9. orientation must be in Act I (hard error).
 *  10. cooldown must be in Act III (hard error).
 */
export function validateTourActs(
  actStructure: TourActStructure,
  stopRoles: NarrativeRole[],
  stopIntents: EmotionalIntent[],
): TourActValidation {
  const errors: string[] = [];
  const warnings: string[] = [];

  // 1. Exactly 3 acts
  if (actStructure.acts.length !== 3) {
    errors.push(`Expected exactly 3 acts, got ${actStructure.acts.length}.`);
    return { valid: false, errors, warnings };
  }

  // 2. Numbered 1, 2, 3
  for (let i = 0; i < 3; i++) {
    if (actStructure.acts[i].act !== (i + 1) as TourActNumber) {
      errors.push(
        `Act at position ${i} has act number ${actStructure.acts[i].act}, expected ${i + 1}.`,
      );
    }
  }

  // 3. Contiguous boundaries + 4. ≥ 1 stop each + 5. Full coverage
  let expectedStart = 0;
  for (const act of actStructure.acts) {
    if (act.startStopIndex !== expectedStart) {
      errors.push(
        `Act ${act.act}: expected startStopIndex ${expectedStart}, got ${act.startStopIndex}.`,
      );
    }
    if (act.stopCount < 1) {
      errors.push(`Act ${act.act} has 0 stops — every act must have at least 1.`);
    }
    if (act.endStopIndex - act.startStopIndex + 1 !== act.stopCount) {
      errors.push(
        `Act ${act.act}: stopCount ${act.stopCount} does not match index range ` +
        `[${act.startStopIndex}, ${act.endStopIndex}].`,
      );
    }
    expectedStart = act.endStopIndex + 1;
  }
  if (expectedStart !== actStructure.totalStops) {
    errors.push(
      `Acts cover ${expectedStart} stops but tour has ${actStructure.totalStops}.`,
    );
  }

  // 6. Role alignment per act
  for (const act of actStructure.acts) {
    const allowed = ACT_ALLOWED_ROLES[act.act];
    for (let i = act.startStopIndex; i <= act.endStopIndex; i++) {
      const role = stopRoles[i];
      if (role && !allowed.includes(role)) {
        errors.push(
          `Stop ${i + 1} has role "${role}" which is not allowed in ${TOUR_ACT_LABELS[act.act].label}. ` +
          `Allowed: [${allowed.join(", ")}].`,
        );
      }
    }
  }

  // 7. Emotional intent alignment (warnings only)
  for (const act of actStructure.acts) {
    const preferred = ACT_PREFERRED_INTENTS[act.act];
    for (let i = act.startStopIndex; i <= act.endStopIndex; i++) {
      const intent = stopIntents[i];
      if (intent && !preferred.includes(intent)) {
        warnings.push(
          `Stop ${i + 1} has emotionalIntent "${intent}" which is unusual for ` +
          `${TOUR_ACT_LABELS[act.act].label}. Preferred: [${preferred.join(", ")}].`,
        );
      }
    }
  }

  // 8. emotional-peak must appear in Act III
  const actIII = actStructure.acts[2];
  const hasPeakInActIII = stopRoles
    .slice(actIII.startStopIndex, actIII.endStopIndex + 1)
    .includes("emotional-peak");
  if (!hasPeakInActIII) {
    // Check if it exists anywhere
    const peakExists = stopRoles.includes("emotional-peak");
    if (peakExists) {
      errors.push(
        `"emotional-peak" exists but not in Act III. ` +
        `The emotional peak must be in the final act.`,
      );
    }
    // Missing emotional-peak entirely is caught by validateNarrativeRoles
  }

  // 9. orientation must be in Act I
  const actI = actStructure.acts[0];
  const orientationIdx = stopRoles.indexOf("orientation");
  if (orientationIdx >= 0 && (orientationIdx < actI.startStopIndex || orientationIdx > actI.endStopIndex)) {
    errors.push(
      `"orientation" is at stop ${orientationIdx + 1} but must be in Act I ` +
      `(stops ${actI.startStopIndex + 1}–${actI.endStopIndex + 1}).`,
    );
  }

  // 10. cooldown must be in Act III
  const cooldownIdx = stopRoles.lastIndexOf("cooldown");
  if (cooldownIdx >= 0 && (cooldownIdx < actIII.startStopIndex || cooldownIdx > actIII.endStopIndex)) {
    errors.push(
      `"cooldown" is at stop ${cooldownIdx + 1} but must be in Act III ` +
      `(stops ${actIII.startStopIndex + 1}–${actIII.endStopIndex + 1}).`,
    );
  }

  return {
    valid: errors.length === 0,
    errors,
    warnings,
  };
}

// =============================================================================
// CONTRAST STOPS — Less-famous works intentionally paired with famous ones
// =============================================================================

/**
 * A contrast stop is a less-famous piece intentionally placed alongside
 * or near a famous one.  The guide explains why the famous piece gets
 * attention — and what that fame hides.
 *
 * Rules:
 *   - At least 1 contrast stop per tour
 *   - The contrast stop is the LESS-famous piece
 *   - The famous counterpart is referenced by title
 */
export interface ContrastStop {
  /** Title of the famous piece this stop is contrasted with. */
  famousCounterpart: string;
  /** Why the famous piece gets all the attention. */
  whyFamousGetsAttention: string;
  /** What the fame of the counterpart hides or overshadows. */
  whatFameHides: string;
  /** Why this less-famous piece deserves the visitor's time. */
  whyThisMatters: string;
  /** Combined spoken narration for the contrast moment. */
  spokenText: string;
}

/**
 * Validate contrast stops across a tour.
 *   - At least 1 stop must be a contrast stop
 *   - All fields must be substantive (> 10 chars)
 */
export function validateContrastStops(
  stops: (ContrastStop | undefined)[],
): { valid: boolean; errors: string[] } {
  const errors: string[] = [];
  const present = stops.filter(Boolean) as ContrastStop[];

  if (present.length < 1) {
    errors.push("No contrast stops found. At least 1 required.");
  }

  for (let i = 0; i < stops.length; i++) {
    const c = stops[i];
    if (!c) continue;

    if (!c.famousCounterpart || c.famousCounterpart.trim().length < 3) {
      errors.push(`Stop ${i + 1} contrast: "famousCounterpart" is missing.`);
    }
    if (!c.whyFamousGetsAttention || c.whyFamousGetsAttention.trim().length < 10) {
      errors.push(`Stop ${i + 1} contrast: "whyFamousGetsAttention" is too short.`);
    }
    if (!c.whatFameHides || c.whatFameHides.trim().length < 10) {
      errors.push(`Stop ${i + 1} contrast: "whatFameHides" is too short.`);
    }
    if (!c.whyThisMatters || c.whyThisMatters.trim().length < 10) {
      errors.push(`Stop ${i + 1} contrast: "whyThisMatters" is too short.`);
    }
  }

  return { valid: errors.length === 0, errors };
}

// =============================================================================
// HIDDEN DETAIL MOMENTS — Things most visitors miss
// =============================================================================

/**
 * A hidden detail the guide reveals at a stop.
 *
 * Rules:
 *   - At least 2 stops per tour must include one
 *   - Each moment has three parts: the detail, why it's overlooked, why it matters
 *   - Language must feel like a secret being shared, not a lecture
 */
export interface HiddenDetailMoment {
  /** The specific detail most visitors miss. */
  detail: string;
  /** Why it's easy to overlook (position, scale, context, etc.). */
  whyOverlooked: string;
  /** Why this detail changes the meaning of the work. */
  whyItMatters: string;
  /** Combined spoken text for TTS / narration. */
  spokenText: string;
}

/**
 * Validate hidden detail moments across a tour.
 *   - At least 2 stops must have one
 *   - Each field must be non-empty and substantive (> 10 chars)
 */
export function validateHiddenDetails(
  moments: (HiddenDetailMoment | undefined)[],
): { valid: boolean; errors: string[] } {
  const errors: string[] = [];
  const present = moments.filter(Boolean) as HiddenDetailMoment[];

  if (present.length < 2) {
    errors.push(
      `Only ${present.length} hidden detail moment(s) found. Minimum 2 required.`
    );
  }

  for (let i = 0; i < moments.length; i++) {
    const m = moments[i];
    if (!m) continue;

    if (!m.detail || m.detail.trim().length < 10) {
      errors.push(`Stop ${i + 1} hidden detail: "detail" is too short or missing.`);
    }
    if (!m.whyOverlooked || m.whyOverlooked.trim().length < 10) {
      errors.push(`Stop ${i + 1} hidden detail: "whyOverlooked" is too short or missing.`);
    }
    if (!m.whyItMatters || m.whyItMatters.trim().length < 10) {
      errors.push(`Stop ${i + 1} hidden detail: "whyItMatters" is too short or missing.`);
    }
  }

  return { valid: errors.length === 0, errors };
}

// =============================================================================
// GUIDE PRESENCE MOMENTS — Embodied awareness of shared space
// =============================================================================

/**
 * Environmental triggers the guide can acknowledge.
 */
export type PresenceTrigger =
  | "footsteps"    // The sound of walking, shoes on stone/wood
  | "silence"      // A noticeable quiet in the gallery
  | "crowd-noise"  // Other visitors, ambient chatter
  | "light-change"; // Natural or artificial light shifts

export const PRESENCE_TRIGGERS: readonly PresenceTrigger[] = [
  "footsteps", "silence", "crowd-noise", "light-change",
] as const;

/**
 * A subtle moment where the guide acknowledges the shared physical space.
 *
 * Rules:
 *   - Must be subtle, never distracting
 *   - Spoken text must be ≤ 1 sentence
 *   - Placed at a natural pause in narration
 *   - Not every stop needs one — used sparingly for authenticity
 */
export interface GuidePresenceMoment {
  /** What the guide is acknowledging. */
  trigger: PresenceTrigger;
  /** The subtle spoken acknowledgment (≤ 1 sentence). */
  spokenText: string;
  /**
   * Where in the stop's narration this is placed.
   *   - "on-arrival"  → as the visitor reaches the stop
   *   - "mid-pause"   → during a natural pause in the narrative
   *   - "before-move"  → just before walking to the next stop
   */
  placement: "on-arrival" | "mid-pause" | "before-move";
}

/**
 * Validate guide presence moments across a tour.
 *   - Each spoken text must be ≤ 1 sentence
 *   - At least 2 different triggers should be used across the tour
 *   - No more than 40% of stops should have one (keep them rare)
 */
export function validatePresenceMoments(
  moments: (GuidePresenceMoment | undefined)[],
): { valid: boolean; errors: string[]; triggerCounts: Record<PresenceTrigger, number> } {
  const errors: string[] = [];
  const triggerCounts: Record<PresenceTrigger, number> = {
    "footsteps": 0, "silence": 0, "crowd-noise": 0, "light-change": 0,
  };

  const total = moments.length;
  const present = moments.filter(Boolean) as GuidePresenceMoment[];

  // Rate check — keep them rare
  if (total >= 4 && present.length > Math.ceil(total * 0.4)) {
    errors.push(
      `Too many presence moments: ${present.length}/${total} ` +
      `(${((present.length / total) * 100).toFixed(0)}%). Max 40%.`
    );
  }

  const triggers = new Set<PresenceTrigger>();

  for (let i = 0; i < moments.length; i++) {
    const m = moments[i];
    if (!m) continue;

    triggers.add(m.trigger);
    triggerCounts[m.trigger]++;

    // ≤ 1 sentence check (split on sentence-ending punctuation)
    const sentences = m.spokenText
      .split(/[.!?]+\s*/)
      .filter(s => s.trim().length > 0);
    if (sentences.length > 1) {
      errors.push(
        `Stop ${i + 1} presence moment has ${sentences.length} sentences (max 1).`
      );
    }
  }

  if (present.length >= 2 && triggers.size < 2) {
    errors.push(
      `Only ${triggers.size} trigger type(s) used. At least 2 different triggers recommended.`
    );
  }

  return { valid: errors.length === 0, errors, triggerCounts };
}

// =============================================================================
// RHYTHM PROFILE — Pacing shape for each stop
// =============================================================================

/**
 * The pacing shape of a stop, controlling narration duration and energy.
 *
 *   quick-hit   → 20–40 sec   (breezy, energetic, keep-moving)
 *   standard    → 45–90 sec   (balanced storytelling)
 *   immersive   → 90–150 sec  (deep, contemplative, slow)
 *
 * Rules:
 *   - immersive must align with emotional-peak or deep-dive roles
 *   - No more than 2 immersive stops per tour
 *   - No more than 2 consecutive stops with the same rhythm
 */
export type RhythmProfile = "quick-hit" | "standard" | "immersive";

export const RHYTHM_PROFILES: readonly RhythmProfile[] = [
  "quick-hit", "standard", "immersive",
] as const;

/** Target duration ranges (seconds) for each rhythm profile. */
export const RHYTHM_DURATION_SEC: Record<RhythmProfile, { min: number; max: number }> = {
  "quick-hit":  { min: 20, max: 40 },
  "standard":   { min: 45, max: 90 },
  "immersive":  { min: 90, max: 150 },
};

/**
 * Validate rhythm profiles across a tour.
 *
 * Checks:
 *   1. immersive only on emotional-peak or deep-dive roles
 *   2. ≤ 2 immersive stops total
 *   3. No more than 2 consecutive stops with the same rhythm
 */
export function validateRhythmProfiles(
  stops: { rhythmProfile: RhythmProfile; narrativeRole: import("./tour").NarrativeRole }[],
): { valid: boolean; errors: string[] } {
  const errors: string[] = [];

  // Rule 1 + 2: immersive constraints
  const IMMERSIVE_ROLES: string[] = ["emotional-peak", "deep-dive"];
  let immersiveCount = 0;

  for (let i = 0; i < stops.length; i++) {
    const s = stops[i];
    if (s.rhythmProfile === "immersive") {
      immersiveCount++;
      if (!IMMERSIVE_ROLES.includes(s.narrativeRole)) {
        errors.push(
          `Stop ${i + 1} is "immersive" but has role "${s.narrativeRole}". ` +
          `Immersive is only allowed on emotional-peak or deep-dive.`
        );
      }
    }
  }

  if (immersiveCount > 2) {
    errors.push(
      `${immersiveCount} immersive stops found. Maximum 2 allowed.`
    );
  }

  // Rule 3: no more than 2 consecutive identical rhythms
  for (let i = 2; i < stops.length; i++) {
    if (
      stops[i].rhythmProfile === stops[i - 1].rhythmProfile &&
      stops[i].rhythmProfile === stops[i - 2].rhythmProfile
    ) {
      errors.push(
        `Stops ${i - 1}–${i + 1} all have rhythm "${stops[i].rhythmProfile}". ` +
        `Maximum 2 consecutive repeats allowed.`
      );
    }
  }

  return { valid: errors.length === 0, errors };
}

/**
 * A single stop in a museum tour
 */
export interface VisitPlanStop {
  /** Unique identifier for this stop */
  id: string;
  /** Order in the tour (1-indexed) */
  order: number;
  /** Display title for this stop */
  title: string;
  /** Museum section/gallery hint (e.g., "Wing A - Level 2") */
  sectionHint: string;
  /** Estimated duration at this stop in minutes */
  durationMin: number;
  
  /**
   * REQUIRED: The explicit narrative purpose of this stop in the tour.
   * Declares WHY this stop exists — not just WHAT is shown.
   */
  narrativeRole: NarrativeRole;

  /**
   * Human-readable explanation of why this stop was given its narrative role.
   * Used for transparency and debugging ("This stop contrasts the intimate
   * portrait style of the previous gallery with monumental civic sculpture.").
   */
  narrativeRoleExplanation: string;

  /**
   * Story thread links for this stop.
   * Each entry connects the stop to a recurring thematic thread.
   * Callbacks must reference an earlier stop where the thread was introduced.
   */
  storyThreadLinks?: StopThreadLink[];

  /**
   * Curiosity setup — a mystery, question, or tension planted at this stop.
   * At least 40% of tour stops must have one.
   * The resolution may come later in the same stop, a future stop, or be left open.
   */
  curiositySetup?: CuriositySetup;

  /**
   * REQUIRED: A sensory cue that grounds the narration in physical experience.
   * Stops that are purely abstract/factual are flagged via wasAbstractRescue.
   */
  sensoryCue?: SensoryCue;

  /**
   * REQUIRED: The emotional state the guide deliberately creates at this stop.
   * No two consecutive stops may share the same emotionalIntent.
   * Influences wording, pacing, and SSML prosody.
   */
  emotionalIntent: EmotionalIntent;

  /**
   * Optional short human aside — a surprising fact, reflective comment,
   * or rhetorical question (≤ 2 sentences).  20–30% of stops may have one.
   */
  guideAside?: GuideAside;

  /**
   * Optional agency moment — the guide offers the visitor a choice
   * (go deeper / move on / shift theme).  At least 2 per tour.
   */
  agencyMoment?: AgencyMoment;

  /**
   * REQUIRED: Pacing shape — quick-hit (20–40s), standard (45–90s),
   * or immersive (90–150s).  Immersive only on emotional-peak / deep-dive.
   */
  rhythmProfile: RhythmProfile;

  /**
   * Optional presence moment — the guide subtly acknowledges the shared
   * physical space (footsteps, silence, crowd noise, light changes).
   */
  guidePresenceMoment?: GuidePresenceMoment;

  /**
   * Optional hidden detail — something most visitors miss,
   * why it's overlooked, and why it matters.  At least 2 per tour.
   */
  hiddenDetailMoment?: HiddenDetailMoment;

  /**
   * Optional contrast — this stop is a less-famous piece intentionally
   * paired with a famous one.  The guide explains what fame hides.
   * At least 1 per tour.
   */
  contrastStop?: ContrastStop;

  /**
   * REQUIRED: A vivid metaphor or image simple enough to recall days later.
   */
  memoryAnchor: MemoryAnchor;

  /**
   * Optional intentional silence — a purposeful 1-2 s pause placed before
   * emotional peaks or realizations.  At least 3 per tour, never back-to-back.
   */
  silenceMoment?: SilenceMoment;

  /**
   * AGENTS.md rule #9: Full intentional silence (5-10 seconds).
   * When true, this stop includes an approved silence prompt
   * ("Let's stop talking for a moment and just look.") followed by
   * [SILENCE: 8 seconds]. The visit page shows a special dimmed UI.
   */
  hasFullSilence?: boolean;

  /** Duration of the full silence in seconds (5-10). Only set when hasFullSilence is true. */
  fullSilenceDurationSec?: number;

  /** The spoken prompt text before the silence (e.g., "Let's stop talking...") */
  fullSilencePrompt?: string;

  // ========== TEMPORARY EXHIBITION METADATA ==========

  /** Whether this stop is part of a temporary exhibition (not permanent collection) */
  isTemporaryExhibition?: boolean;

  /** The exhibition title (if isTemporaryExhibition) */
  exhibitionTitle?: string;

  /** ISO date when the exhibition ends (for "Ends in X days" badge) */
  exhibitionEndDate?: string;

  /**
   * REQUIRED: Existential framing — at least one of why-made, why-here,
   * why-then, why-still-matters must be answered.  All four must appear
   * across the tour.  Prevents pure description without purpose.
   */
  existentialContext: ExistentialContext;

  /**
   * REQUIRED: Temporal modulation — how the guide manipulates the sense of
   * time at this stop (compress centuries, stretch a second, juxtapose eras).
   * Includes a spoken cue that explicitly signals the time shift.
   */
  temporalModulation: TemporalModulation;

  /**
   * REQUIRED: Implicit personalization — pre-computed adaptation directives
   * that let the runtime silently adjust depth, pacing, and tone based on
   * observed visitor behavior.  Explicit questions only at reflection moments.
   */
  personalization: StopPersonalization;

  /**
   * Optional counterintuitive viewing guidance — tells the visitor what
   * NOT to focus on first, redirects attention, and explains why.
   * 20–40% of stops, never back-to-back.
   */
  negativeGuidance?: NegativeGuidance;

  /**
   * Optional: once per tour, the guide admits uncertainty or acknowledges
   * debate.  Humanizes without breaking authority.
   */
  guideVulnerability?: GuideVulnerability;

  /**
   * REQUIRED: Subtle narration adaptation that mirrors the visitor's
   * situation (solo / group / rushed) without explicitly labelling it.
   */
  visitorMirroring: VisitorMirroring;

  /**
   * Optional inflection moment — marks this stop as a historical turning
   * point in art, history, or culture.  The guide reveals significance
   * AFTER the visitor has experienced the object.  1–2 per tour.
   */
  inflectionMoment?: InflectionMoment;

  /**
   * Optional object-centered micro story — a short narrative with
   * beginning, tension, and resolution tied to this stop's object.
   * 2–3 per tour.
   */
  microStory?: MicroStory;

  /**
   * Optional intra-tour memory callback — the guide subtly references
   * an earlier reaction, question, or choice.  ≤ 3 per tour, never pushy.
   */
  guideMemoryReference?: GuideMemoryReference;

  /**
   * REQUIRED: Which act of the three-act structure this stop belongs to.
   * Act 1 = Invitation & Orientation, Act 2 = Tension/Contrast/Discovery,
   * Act 3 = Meaning/Synthesis/Release.
   */
  tourAct: TourActNumber;

  /**
   * REQUIRED: Spatial narrative — how the physical space participates
   * in the story at this stop.  The guide must reference at least one
   * spatial quality (room transitions, scale shifts, ceiling height /
   * openness) and weave it into the narrative.
   */
  spatialNarrative: SpatialNarrative;

  /**
   * Optional attention reset — placed after cognitively dense stops.
   * Uses simpler language, shorter sentences, visual-only prompts.
   * At least 2 per tour.
   */
  attentionReset?: AttentionReset;

  /**
   * REQUIRED: Calibrated guide confidence — how certain the guide
   * sounds, based on data provenance and emotional intent.
   * High confidence for facts, softer tone for interpretation.
   */
  guideConfidence: GuideConfidence;

  /**
   * Optional present-moment framing — connects the exhibit, the current
   * time, and the visitor's physical presence right now.
   * At least 1 per tour.
   */
  temporalImmediacy?: TemporalImmediacy;

  /**
   * Optional imagination prompt — a brief invitation to imagine a sound,
   * a past scene, or a human moment connected to the exhibit.
   * 2–3 per tour, never consecutive.
   */
  imaginationPrompt?: ImaginationPrompt;

  /**
   * REQUIRED: Cognitive load profile — concept density score and
   * prescribed adjustments.  When density is high the guide reduces
   * terminology and increases metaphor usage.
   */
  cognitiveLoadProfile: CognitiveLoadProfile;

  /** 
   * REQUIRED: Rich narrative content that makes visitors care
   * If any field is missing or generic, the stop is invalid
   */
  narrative: TourStopNarrative;
  
  /** Walking instruction to reach this stop */
  walkingInstruction: string;
  /** Transition to next stop - spatial movement */
  transitionSpoken?: string;
  /** Walking commentary — brief pass-by narration spoken while walking to this stop */
  walkingCommentaryText?: string;
  /** What kind of walking commentary was generated */
  walkingCommentaryKind?: "thematic-transition" | "ambient-atmosphere" | "nearby-object" | "generic";
  
  /** Data provenance label (legacy, use provenanceInfo) */
  dataProvenance: DataProvenance;
  /** Full provenance metadata with sources and confidence */
  provenanceInfo: ProvenanceInfo;
  
  // ── Pacing compliance (AGENTS.md rule #8: narrative arc pacing) ─────────
  /**
   * Pacing compliance score for this stop, computed by the scriptwriter.
   * Measures whether the stop's content matches its position in the
   * narrative arc: early stops = short/accessible, middle = deeper,
   * late = reflective and connective.
   */
  pacingScore?: PacingScore;

  // ── Map pin location (for floorplan overlay) ───────────────────────────
  /** Floor identifier matching FloorplanImage.floor (e.g. "1", "2", "B1") */
  pinFloor?: string;
  /** Normalized X position on the floorplan image (0-1) */
  pinX?: number;
  /** Normalized Y position on the floorplan image (0-1) */
  pinY?: number;

  // ── Fact grounding (Zero Hallucination Pipeline) ────────────────────────

  /**
   * Fact confidence score (0-1) computed by the grounding pipeline.
   * Measures how well the narration is supported by the artwork fact registry.
   * - >0.8: green badge (well-grounded)
   * - 0.5-0.8: yellow badge (partially grounded)
   * - <0.5: red badge (low confidence — spoken caveat required)
   */
  factConfidence?: number;

  /**
   * Sources that support the factual claims in this stop's narration.
   * E.g., ["artist", "date", "museum-verified", "https://collectionapi.metmuseum.org/..."]
   */
  factSources?: string[];

  /**
   * List of factual claims that could not be verified against the artwork
   * fact registry. Empty for well-grounded stops.
   */
  ungroundedClaims?: string[];

  // ========== ARTWORK IMAGE DATA ==========

  /** Full-resolution image URL (AIC IIIF, Met primaryImage, Rijks webImage) */
  imageUrl?: string;

  /** Smaller image URL for thumbnails and gallery strips */
  imageUrlSmall?: string;

  /** Base64 SVG blur placeholder for instant loading (used as blurDataURL) */
  blurHash?: string;

  /** Whether the artwork image is in the public domain */
  isPublicDomain?: boolean;

  /** URL to the artwork's page on the museum website */
  sourceUrl?: string;

  // Legacy fields for backward compatibility (deprecated)
  /** @deprecated Use narrative.spokenNarration instead */
  shortSpokenText?: string;
  /** @deprecated Use narrative fields instead */
  arrivalSpoken?: string;
  /** @deprecated Use narrative fields instead */
  lookAtSpoken?: string;
  /** @deprecated Use narrative fields instead */
  contextSpoken?: string;
}

// =============================================================================
// TRUST BADGE
// =============================================================================

export type TrustBadgeLevel = "green" | "yellow" | "red";

/**
 * Compute the trust badge level from a fact confidence score.
 *   - green (>0.8): well-grounded, all claims verified
 *   - yellow (0.5-0.8): partially grounded, some inferred claims
 *   - red (<0.5): low confidence, spoken caveat required
 */
export function getTrustBadge(factConfidence: number | undefined): TrustBadgeLevel {
  if (factConfidence === undefined || factConfidence < 0.5) return "red";
  if (factConfidence < 0.8) return "yellow";
  return "green";
}

/**
 * Generic/invalid phrases that indicate a stop narrative is not specific enough
 */
const GENERIC_PHRASES = [
  // English
  "this is important", "this is significant", "this is notable",
  "notice the details", "look at the brushwork", "observe the technique",
  "the artist was talented", "a masterpiece", "very famous",
  "this piece is interesting", "worth seeing", "don't miss this",
  "created during", "made in", "painted by",
  // Filler phrases
  "as you can see", "it goes without saying", "needless to say",
  "it is believed", "some say", "many think",
];

/**
 * Minimum word counts for narrative fields
 */
const NARRATIVE_MIN_WORDS = {
  whyThisStopMatters: 20,    // 2-3 sentences
  whatToNotice: 15,           // Specific visual detail
  humanStory: 25,             // A real story needs substance
  emotionalHook: 12,          // Connection to emotion
  spokenNarration: 75,        // 30-60 seconds
};

const NARRATIVE_MAX_WORDS = {
  spokenNarration: 175,       // Cap at ~70 seconds
};

/**
 * Validates that a tour stop narrative is complete and specific
 * Returns validation result with specific reasons for any failures
 */
export function validateTourStopNarrative(narrative: TourStopNarrative): TourStopValidation {
  const invalidFields: string[] = [];
  const reasons: string[] = [];
  
  // Only validate the text fields that have word count requirements
  const fields = [
    "whyThisStopMatters",
    "whatToNotice", 
    "humanStory",
    "emotionalHook",
    "spokenNarration",
  ] as const;
  
  for (const field of fields) {
    const value = narrative[field];
    
    // Check if field exists and is not empty
    if (!value || typeof value !== "string" || value.trim().length === 0) {
      invalidFields.push(field);
      reasons.push(`${field} is missing or empty`);
      continue;
    }
    
    const wordCount = value.trim().split(/\s+/).length;
    const minWords = NARRATIVE_MIN_WORDS[field];
    const maxWords = NARRATIVE_MAX_WORDS[field as keyof typeof NARRATIVE_MAX_WORDS];
    
    // Check minimum word count
    if (wordCount < minWords) {
      invalidFields.push(field);
      reasons.push(`${field} is too short (${wordCount} words, minimum ${minWords})`);
      continue;
    }
    
    // Check maximum word count (only for spokenNarration)
    if (maxWords && wordCount > maxWords) {
      invalidFields.push(field);
      reasons.push(`${field} is too long (${wordCount} words, maximum ${maxWords})`);
      continue;
    }
    
    // Check for generic phrases
    const lowerValue = value.toLowerCase();
    for (const phrase of GENERIC_PHRASES) {
      if (lowerValue.includes(phrase)) {
        // Only flag if the generic phrase is a significant part of the content
        // (avoid flagging if it's just incidental)
        const phraseRatio = phrase.split(/\s+/).length / wordCount;
        if (phraseRatio > 0.15) {
          invalidFields.push(field);
          reasons.push(`${field} contains generic phrase: "${phrase}"`);
          break;
        }
      }
    }
  }
  
  // Additional validation: spokenNarration should weave in elements from other fields
  if (!invalidFields.includes("spokenNarration") && narrative.spokenNarration) {
    const narration = narrative.spokenNarration.toLowerCase();
    let hasEmotionalElement = false;
    let hasHumanElement = false;
    
    // Check for emotional language
    const emotionalWords = ["feel", "heart", "soul", "passion", "love", "fear", "hope", "grief", "joy", "pain", "struggle", "triumph"];
    hasEmotionalElement = emotionalWords.some(word => narration.includes(word));
    
    // Check for human references
    const humanWords = ["he", "she", "they", "artist", "painter", "sculptor", "person", "man", "woman", "child", "family", "life", "death", "born", "died"];
    hasHumanElement = humanWords.some(word => narration.includes(word));
    
    if (!hasEmotionalElement && !hasHumanElement) {
      // This is a warning, not an automatic invalidation
      reasons.push("spokenNarration may lack emotional/human connection (warning)");
    }
  }
  
  return {
    isValid: invalidFields.length === 0,
    invalidFields,
    reasons,
  };
}

/**
 * Validates a complete tour stop
 */
export function validateVisitPlanStop(stop: VisitPlanStop): TourStopValidation {
  if (!stop.narrative) {
    return {
      isValid: false,
      invalidFields: ["narrative"],
      reasons: ["Stop is missing narrative object entirely"],
    };
  }
  
  return validateTourStopNarrative(stop.narrative);
}

/**
 * A complete visit plan (tour) for a museum
 */
export interface VisitPlan {
  /** Unique identifier for this visit plan */
  id: string;
  /** Museum identifier */
  museumId: string;
  /** Museum display name */
  museumName: string;
  /** ISO timestamp when this plan was created */
  createdAt: string;
  /** Total estimated duration in minutes */
  estimatedDurationMin: number;
  /** Ordered list of stops (6-10 items) */
  stops: VisitPlanStop[];
  
  /**
   * REQUIRED: All conflicts in the tour
   * At least ONE conflict must be present for the tour to be valid
   * A tour without conflict is NOT acceptable
   */
  conflicts: TourConflict[];

  /**
   * Data freshness information.
   * Describes when the museum data was fetched and from which sources.
   * E.g., "Tour generated using live museum API, curated museum profile from February 8, 2026."
   */
  dataFreshness?: {
    /** ISO timestamp when museum data was fetched for this tour */
    fetchedAt: string;
    /** Human-readable label for display to visitors */
    label: string;
    /** Data sources used */
    sources: string[];
  };

  /**
   * Access policy: declares which features are free and which are premium.
   * The tour MUST be fully startable even when premiumAvailable is false.
   */
  accessPolicy?: TourAccessPolicy;

  /**
   * Orientation text — spoken BEFORE the first stop.
   * Grounds the visitor in the museum and previews the story arc.
   * No tour should begin with object commentary.
   */
  orientationText?: string;

  /**
   * Reflective conclusion text — spoken AFTER the last stop.
   * Revisits the narrative arc, connects to today, invites reflection.
   */
  reflectiveConclusionText?: string;

  /**
   * "After you leave" — a soft parting thought.
   * The very last words spoken in the tour.
   */
  afterYouLeaveText?: string;

  /**
   * Guide signature ending — personal closing cadence.
   * Unique to the guide personality.
   */
  guideSignatureText?: string;

  /**
   * Post-visit continuity — one small action to take after leaving.
   * Extends the tour's narrative impact beyond the museum walls.
   */
  postVisitContinuity?: PostVisitContinuity;

  /**
   * Three-act structure — the macro-level dramatic shape of the tour.
   * Contains act boundaries, labels, and spoken transitions.
   */
  actStructure?: TourActStructure;

  /**
   * Productive ambiguity — one story thread that remains intentionally
   * unresolved, acknowledged by the guide, and tied to the post-visit
   * continuity action.
   */
  unresolvedThread?: UnresolvedThread;

  /**
   * Present when the tour was served in degraded mode (quality gate failed
   * on non-safety issues). The client MUST display the banner and labels.
   */
  degraded?: {
    isDegraded: true;
    qualityScore: number;
    bannerMessage: string;
    confidence: "high" | "standard" | "reduced";
    waivedIssues: { code: string; label: string }[];
  };

  /**
   * True when the tour was generated from a template due to insufficient
   * museum-specific data. Template tours use general-context content
   * appropriate for the detected museum type and have a lower quality
   * gate threshold.
   */
  isTemplateTour?: boolean;

  /**
   * Banner message displayed to the visitor when isTemplateTour is true.
   * The client MUST render this prominently.
   */
  templateTourBanner?: string;

  /**
   * Floorplan image URLs for offline caching.
   * Each entry maps a floor identifier to its image URL (or data URI).
   * Included in the tour response so the client can pre-cache maps.
   */
  floorplanUrls?: FloorplanUrlEntry[];
}

export interface FloorplanUrlEntry {
  floor: string;
  floorLabel: string;
  imageUrl: string;
  imageWidth: number;
  imageHeight: number;
}

// =============================================================================
// CONTENT ACCESS TIERS — free core, optional premium
// =============================================================================

/**
 * Every piece of tour content is tagged with an access tier.
 *
 *  free    — always available, never gated by payment, login, or feature flag.
 *            Includes: narrative scripts, navigation, plain-text transcripts,
 *            engagement prompts, and basic audio (text-to-speech).
 *  premium — optional extras that enhance but are never required.
 *            Includes: high-res images, downloadable audio, neural TTS
 *            voices, offline bundles, AR overlays.
 */
export type ContentAccessTier = "free" | "premium";

/**
 * A named feature with its access tier, used to build the feature registry.
 */
export interface TourFeatureAccess {
  /** Unique feature key */
  feature: string;
  /** Human-readable label */
  label: string;
  /** Access tier — determines whether the feature is gated */
  tier: ContentAccessTier;
  /** Short description for transparency UI */
  description: string;
}

/**
 * Canonical feature registry.
 *
 * RULES (enforced by guardFreeAccess):
 *  1. Basic narrative and guidance must NEVER be paywalled.
 *  2. The tour MUST be startable with zero premium features available.
 *  3. Premium features are enhancements — gracefully hidden when unavailable.
 */
export const TOUR_FEATURE_REGISTRY: TourFeatureAccess[] = [
  // ─── FREE TIER (core experience) ──────────────────────────────────────
  {
    feature: "narrative-script",
    label: "Guide Narration",
    tier: "free",
    description: "Full spoken tour script for every stop.",
  },
  {
    feature: "plain-text-transcript",
    label: "Text Transcript",
    tier: "free",
    description: "Readable text version of the narration.",
  },
  {
    feature: "navigation",
    label: "Navigation Instructions",
    tier: "free",
    description: "Directions between stops.",
  },
  {
    feature: "engagement-prompts",
    label: "Interactive Prompts",
    tier: "free",
    description: "Questions and choice points during the tour.",
  },
  {
    feature: "basic-tts",
    label: "Basic Voice",
    tier: "free",
    description: "Text-to-speech narration (standard quality).",
  },
  {
    feature: "story-hooks",
    label: "Story Hooks",
    tier: "free",
    description: "Emotional hooks and context at every stop.",
  },
  {
    feature: "deeper-layers",
    label: "Deeper Knowledge",
    tier: "free",
    description: "Optional deeper cultural/historical layers.",
  },
  {
    feature: "related-stories",
    label: "Related Stories",
    tier: "free",
    description: "Tangential stories offered at engagement prompts.",
  },

  // ─── PREMIUM TIER (enhancements) ─────────────────────────────────────
  {
    feature: "neural-tts",
    label: "Neural Voice",
    tier: "premium",
    description: "High-quality neural text-to-speech (ElevenLabs).",
  },
  {
    feature: "high-res-images",
    label: "High-Res Images",
    tier: "premium",
    description: "Zoomable high-resolution artwork images.",
  },
  {
    feature: "audio-download",
    label: "Audio Download",
    tier: "premium",
    description: "Download tour audio for offline listening.",
  },
  {
    feature: "offline-bundle",
    label: "Offline Tour",
    tier: "premium",
    description: "Full offline tour package with maps and audio.",
  },
  {
    feature: "ar-overlay",
    label: "AR Overlay",
    tier: "premium",
    description: "Augmented reality overlays on artwork.",
  },
];

/**
 * Look up the access tier for a feature key.
 * Returns "free" for unrecognised features (fail-open for content).
 */
export function getFeatureTier(feature: string): ContentAccessTier {
  const entry = TOUR_FEATURE_REGISTRY.find(f => f.feature === feature);
  return entry?.tier ?? "free";
}

/**
 * Policy object attached to every generated tour.
 * The UI reads this to decide what to show/hide — it must never
 * prevent the tour from starting.
 */
export interface TourAccessPolicy {
  /** Features available in the free tier for this tour */
  freeFeatures: string[];
  /** Premium features that could enhance this tour (may or may not be unlocked) */
  premiumFeatures: string[];
  /**
   * Whether premium features are currently available (e.g., API key present).
   * When false the UI hides premium upsells rather than blocking anything.
   */
  premiumAvailable: boolean;
  /** Human-readable one-liner for the visitor */
  accessSummary: string;
}

/**
 * Build the default TourAccessPolicy.
 *
 * @param premiumAvailable — whether premium backends (ElevenLabs, image CDN, etc.) are reachable
 */
export function buildAccessPolicy(premiumAvailable: boolean = false): TourAccessPolicy {
  const freeFeatures = TOUR_FEATURE_REGISTRY
    .filter(f => f.tier === "free")
    .map(f => f.feature);
  const premiumFeatures = TOUR_FEATURE_REGISTRY
    .filter(f => f.tier === "premium")
    .map(f => f.feature);

  return {
    freeFeatures,
    premiumFeatures,
    premiumAvailable,
    accessSummary: premiumAvailable
      ? "Full tour with premium audio and images."
      : "Full tour included — premium extras are optional.",
  };
}

/**
 * The fields guardFreeAccess inspects. The guard runs on scripted tours
 * (stops carrying guide scripts and navigation), not on the bare VisitPlan.
 */
export interface FreeAccessGuardStop {
  order: number;
  objectTitle?: string;
  guideScriptPlainText?: string;
  guideScriptSSML?: string;
  navigationInstruction?: string;
}

/**
 * Guard: assert that a tour's core content is free.
 *
 * Returns a list of violations. An empty array means the tour is valid.
 * This should be called before delivering a tour to the client to ensure
 * no accidental paywalling of core content.
 */
export function guardFreeAccess(
  tour: { stops?: readonly FreeAccessGuardStop[] },
): string[] {
  const violations: string[] = [];

  if (!tour.stops || tour.stops.length === 0) {
    violations.push("Tour has no stops — nothing to deliver.");
  }

  for (const stop of tour.stops ?? []) {
    // Core narrative must exist (plain text at minimum)
    if (!stop.guideScriptPlainText && !stop.guideScriptSSML) {
      violations.push(
        `Stop "${stop.objectTitle}" (order ${stop.order}) is missing guide script — core narrative is required.`,
      );
    }

    // Navigation must exist
    if (!stop.navigationInstruction) {
      violations.push(
        `Stop "${stop.objectTitle}" (order ${stop.order}) is missing navigation — guidance is required.`,
      );
    }
  }

  return violations;
}

// =============================================================================

/**
 * Validation result for a complete tour
 */
export interface TourValidation {
  isValid: boolean;
  hasConflict: boolean;
  conflictTypes: ConflictType[];
  hasEmotionalRange: boolean;
  emotionalTonesPresent: EmotionalTone[];
  invalidStops: { stopId: string; reasons: string[] }[];
  tourLevelIssues: string[];
}

/**
 * Validates that a complete tour meets all requirements
 * CRITICAL: A tour without at least one conflict is NOT valid
 */
export function validateVisitPlan(plan: VisitPlan): TourValidation {
  const invalidStops: { stopId: string; reasons: string[] }[] = [];
  const tourLevelIssues: string[] = [];
  
  // Validate each stop
  for (const stop of plan.stops) {
    const stopValidation = validateVisitPlanStop(stop);
    if (!stopValidation.isValid) {
      invalidStops.push({
        stopId: stop.id,
        reasons: stopValidation.reasons,
      });
    }
  }
  
  // Collect all conflicts (from tour level and from individual stops)
  const allConflicts: TourConflict[] = [...(plan.conflicts || [])];
  for (const stop of plan.stops) {
    if (stop.narrative?.conflict) {
      allConflicts.push(stop.narrative.conflict);
    }
  }
  
  const hasConflict = allConflicts.length > 0;
  const conflictTypes = [...new Set(allConflicts.map(c => c.type))];
  
  // CRITICAL: Tour must have at least one conflict
  if (!hasConflict) {
    tourLevelIssues.push(
      "INVALID TOUR: No conflict found. Every tour MUST include at least one conflict " +
      "(cultural, moral, technological, or historical). " +
      "A tour without tension or uncertainty is not acceptable. " +
      "The guide must acknowledge that some matters are disputed, not settled."
    );
  }
  
  // Validate conflict quality
  for (const conflict of allConflicts) {
    const conflictValidation = validateConflict(conflict);
    if (!conflictValidation.isValid) {
      tourLevelIssues.push(...conflictValidation.reasons);
    }
  }
  
  // Check for minimum stops
  if (plan.stops.length < 4) {
    tourLevelIssues.push(`Tour has only ${plan.stops.length} stops. Minimum is 4 stops.`);
  }
  
  // CRITICAL: Validate emotional range
  // A tour with flat emotional tone = failed tour
  const emotionalValidation = validateEmotionalRange(plan.stops);
  if (!emotionalValidation.isValid) {
    tourLevelIssues.push(...emotionalValidation.reasons);
  }
  
  const hasEmotionalRange = emotionalValidation.isValid;
  const emotionalTonesPresent = emotionalValidation.tonesPresent;

  // Validate inflection moments (1–2 per tour)
  const inflectionValidation = validateInflectionMoments(
    plan.stops.map(s => s.inflectionMoment),
  );
  if (!inflectionValidation.valid) {
    tourLevelIssues.push(
      ...inflectionValidation.errors.map(e => `[InflectionMoment] ${e}`),
    );
  }

  // Validate micro stories (2–3 per tour)
  const microStoryValidation = validateMicroStories(
    plan.stops.map(s => s.microStory),
  );
  if (!microStoryValidation.valid) {
    tourLevelIssues.push(
      ...microStoryValidation.errors.map(e => `[MicroStory] ${e}`),
    );
  }

  // Validate guide memory references
  const memRefValidation = validateGuideMemoryReferences(
    plan.stops.map(s => s.guideMemoryReference),
  );
  if (!memRefValidation.valid) {
    tourLevelIssues.push(
      ...memRefValidation.errors.map(e => `[GuideMemory] ${e}`),
    );
  }

  // Validate three-act structure if present
  if (plan.actStructure) {
    const actValidation = validateTourActs(
      plan.actStructure,
      plan.stops.map(s => s.narrativeRole),
      plan.stops.map(s => s.emotionalIntent),
    );
    if (!actValidation.valid) {
      tourLevelIssues.push(
        ...actValidation.errors.map(e => `[Three-Act] ${e}`),
      );
    }
  }

  // Validate unresolved thread (productive ambiguity)
  if (plan.unresolvedThread) {
    // Collect story thread IDs from stop links
    const threadIds = [
      ...new Set(
        plan.stops.flatMap(s => (s.storyThreadLinks || []).map(l => l.threadId)),
      ),
    ];
    const utValidation = validateUnresolvedThread(
      plan.unresolvedThread,
      threadIds,
      plan.stops.length,
    );
    if (!utValidation.valid) {
      tourLevelIssues.push(
        ...utValidation.errors.map(e => `[UnresolvedThread] ${e}`),
      );
    }
  }

  // Validate spatial narratives (every stop must have one)
  const spatialValidation = validateSpatialNarratives(
    plan.stops.map(s => s.spatialNarrative),
  );
  if (!spatialValidation.valid) {
    tourLevelIssues.push(
      ...spatialValidation.errors.map(e => `[SpatialNarrative] ${e}`),
    );
  }

  // Validate attention resets (≥ 2 per tour after dense stops)
  const resetValidation = validateAttentionResets(
    plan.stops.map(s => s.attentionReset),
  );
  if (!resetValidation.valid) {
    tourLevelIssues.push(
      ...resetValidation.errors.map(e => `[AttentionReset] ${e}`),
    );
  }

  // Validate guide confidence (every stop, ≥ 2 distinct levels)
  const confidenceValidation = validateGuideConfidence(
    plan.stops.map(s => s.guideConfidence),
  );
  if (!confidenceValidation.valid) {
    tourLevelIssues.push(
      ...confidenceValidation.errors.map(e => `[GuideConfidence] ${e}`),
    );
  }

  // Validate temporal immediacy (≥ 1 present-moment framing per tour)
  const immediacyValidation = validateTemporalImmediacy(
    plan.stops.map(s => s.temporalImmediacy),
  );
  if (!immediacyValidation.valid) {
    tourLevelIssues.push(
      ...immediacyValidation.errors.map(e => `[TemporalImmediacy] ${e}`),
    );
  }

  // Validate imagination prompts (2–3 per tour, brief & invitational)
  const imagValidation = validateImaginationPrompts(
    plan.stops.map(s => s.imaginationPrompt),
  );
  if (!imagValidation.valid) {
    tourLevelIssues.push(
      ...imagValidation.errors.map(e => `[ImaginationPrompt] ${e}`),
    );
  }

  // Validate cognitive load profiles (every stop, density regulation)
  const cogLoadValidation = validateCognitiveLoad(
    plan.stops.map(s => s.cognitiveLoadProfile),
  );
  if (!cogLoadValidation.valid) {
    tourLevelIssues.push(
      ...cogLoadValidation.errors.map(e => `[CognitiveLoad] ${e}`),
    );
  }
  
  return {
    isValid: invalidStops.length === 0 && tourLevelIssues.length === 0 && hasConflict && hasEmotionalRange,
    hasConflict,
    conflictTypes,
    hasEmotionalRange,
    emotionalTonesPresent,
    invalidStops,
    tourLevelIssues,
  };
}

/**
 * Validates a single conflict for quality
 */
function validateConflict(conflict: TourConflict): { isValid: boolean; reasons: string[] } {
  const reasons: string[] = [];
  
  // Check label
  if (!conflict.label || conflict.label.length < 5) {
    reasons.push("Conflict label is missing or too brief");
  }
  
  // Check narration - must present the tension substantively
  if (!conflict.narration || conflict.narration.length < 50) {
    reasons.push("Conflict narration is missing or too brief (minimum 50 characters)");
  }
  
  // Check uncertainty acknowledgment - MUST include hedging language
  // The guide cannot present disputed matters as settled fact
  if (!conflict.uncertaintyAcknowledgment) {
    reasons.push("Conflict MUST include uncertainty acknowledgment - guide cannot present disputed matters as fact");
  } else {
    const uncertaintyPhrases = [
      "scholars disagree", "debated", "disputed", "unclear", "uncertain",
      "we can't know", "remains contested", "some argue", "others believe",
      "the evidence suggests", "it's possible", "we may never know",
      "historians differ", "open question", "multiple interpretations",
      "not always", "don't always know", "not fully agree", "more questions than answers",
      "wrestling with", "struggling with", "still argue", "never ends",
    ];
    const hasUncertainty = uncertaintyPhrases.some(phrase => 
      conflict.uncertaintyAcknowledgment.toLowerCase().includes(phrase)
    );
    if (!hasUncertainty) {
      reasons.push(
        "Uncertainty acknowledgment MUST include hedging language like 'scholars disagree', " +
        "'the evidence is unclear', 'we don't always know', etc. The guide must acknowledge tension, not settle it."
      );
    }
  }
  
  return {
    isValid: reasons.length === 0,
    reasons,
  };
}

/**
 * API response for tour generation
 */
/**
 * Error codes for tour generation failures
 */
export type TourGenerationErrorCode = 
  | "INSUFFICIENT_MUSEUM_DATA"  // Not enough real exhibit data
  | "MUSEUM_NOT_FOUND"          // Museum ID not recognized
  | "VALIDATION_FAILED"         // Tour failed quality validation
  | "GENERATION_FAILED"         // Quality gate rejected after retries
  | "PROVIDER_ERROR"            // External data provider failed
  | "INTERNAL_ERROR";           // Unexpected server error

/**
 * Detailed error information for failed tour generation
 */
export interface TourGenerationErrorDetails {
  museumId?: string;
  museumName?: string;
  stopsFound?: number;
  stopsRequired?: number;
  suggestion?: string;
  validationErrors?: string[];
  // Quality gate specific fields
  attempts?: number;
  score?: number;
  reasons?: string[];
  stats?: {
    stopCount: number;
    totalDurationSec: number;
    avgScriptWords: number;
    minScriptWords: number;
    maxScriptWords: number;
    conflictCount: number;
    humanStoryCount: number;
    emotionalTones: string[];
    hasEndingReflection: boolean;
    hasOpeningHook: boolean;
    provenanceScore: number;
  };
  suggestions?: string[];
}

/**
 * Tour quality tier — describes how much verified data backs the tour.
 *   "premium"  — Museum-verified data (live API + curated profile)
 *   "standard" — Mixed data (some verified, some general-context)
 *   "basic"    — Template/general-context only
 *   "degraded" — Quality gate soft-fail, served with labels
 */
export type TourQualityTier = "premium" | "standard" | "basic" | "degraded";

export interface GenerateTourResponse {
  success: boolean;
  visitPlan?: VisitPlan;
  /** Alias for visitPlan — used by template tour responses */
  plan?: VisitPlan;
  sessionId?: string;
  /** Error code for programmatic handling */
  error?: TourGenerationErrorCode | string;
  /** Human-readable error message */
  message?: string;
  /** Additional error context */
  details?: TourGenerationErrorDetails;
  /** True when the response is a template tour (general-context) */
  isTemplateTour?: boolean;

  /**
   * Quality tier of the generated tour. Clients should display this
   * so visitors know what level of verified data backs their experience.
   */
  tourQuality?: {
    tier: TourQualityTier;
    label: string;
    description: string;
  };

  /**
   * When resilience recovery was used, this lists every strategy attempted
   * and whether it succeeded. Useful for debugging and observability.
   */
  recoveryPath?: {
    failureCode: string;
    strategy: string;
    succeeded: boolean;
    durationMs: number;
    detail: string;
  }[];

  /** Data freshness certificate — proves the tour is based on live data */
  freshness?: {
    fetchedAt: string;
    sources: string[];
    wasRefreshed: boolean;
    hasStaleData: boolean;
    label: string;
    oldestSourceAgeMs: number;
    /** Staleness classification: "fresh" (<24h), "aging" (24h-7d), "stale" (>7d) */
    staleness?: "fresh" | "aging" | "stale";
    /** Warning shown when data is stale */
    staleDataWarning?: string;
  };
  /** Currently active exhibitions at the museum */
  exhibitions?: {
    title: string;
    endDate?: string;
    objectCount?: number;
  }[];
  /** Gallery closures detected during data refresh */
  closures?: {
    gallery: string;
    reason: string;
    reopenDate?: string;
  }[];

  /**
   * Present when the tour was served in degraded mode.
   * When true, the client MUST display the degradation banner and labels
   * so visitors know the tour quality is below standard.
   */
  degraded?: {
    isDegraded: true;
    qualityScore: number;
    bannerMessage: string;
    confidence: "high" | "standard" | "reduced";
    waivedIssues: { code: string; label: string }[];
  };
}

/**
 * A visit session representing an active or completed tour
 */
export interface VisitSession {
  /** Unique session identifier */
  id: string;
  /** Anonymous visitor ID */
  visitorId: string;
  /** Associated visit plan ID */
  visitPlanId: string;
  /** Current stop index (0-based) */
  currentStopIndex: number;
  /** Session status */
  status: "active" | "paused" | "completed" | "abandoned";
  /** ISO timestamp when session started */
  startedAt: string;
  /** ISO timestamp of last activity */
  lastActiveAt: string;
  /** ISO timestamp when completed (null if not completed) */
  completedAt: string | null;
  /** The associated visit plan */
  visitPlan: VisitPlan;
}

/**
 * TTS request body
 */
export interface TTSRequest {
  /** The text to synthesize */
  text: string;
  /** Voice style for emotional tone */
  voiceStyle?: VoiceStyle;
  /** Pacing control */
  pacing?: VoicePacing;
  /** Stop ID for caching */
  stopId?: string;
  /** Request ID for continuity across clips */
  requestId?: string;
}

/**
 * A single audio chunk in the response
 */
export interface TTSChunk {
  /** The text content of this chunk */
  text: string;
  /** Estimated duration in seconds */
  durationSec: number;
  /** Chunk index (0-based) */
  index: number;
}

/**
 * API response for TTS
 */
export interface TTSResponse {
  success: boolean;
  /** Audio chunks for sequential playback */
  chunks: TTSChunk[];
  /** Total estimated duration in seconds */
  totalDurationSec: number;
  /** Whether this was served from cache */
  cached: boolean;
  /** The pacing setting used */
  pacing: VoicePacing;
  /** The voice style used */
  voiceStyle: VoiceStyle;
  /** Error message if failed */
  error?: string;
  /**
   * Human-readable explanation of why voice quality is degraded or unavailable.
   * null / absent = optimal provider succeeded, no degradation.
   * Present = a higher-quality provider failed and the system fell back.
   * UI can display this to the visitor.
   */
  ttsDegradedReason?: string | null;
}
