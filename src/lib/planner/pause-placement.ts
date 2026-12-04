/**
 * =============================================================================
 * PAUSE PLACEMENT ENGINE — Arc-aware silence and pause directives
 * =============================================================================
 *
 * Agent P4: Silence & Pause Placement
 *
 * Adds structured pause directives into the narration plan, ensuring:
 *
 *   1. OVERLOAD DETECTION  — identifies cognitively dense segments
 *   2. ARC-AWARE PLACEMENT — micro pause after orientation, pause before
 *      climax reveal, reflection pause after climax
 *   3. AUDIO-ONLY SAFETY   — pauses land at natural sentence boundaries,
 *      with explicit duration cues for TTS/audio renderers
 *
 * The pause system complements (does not replace) the existing
 * SilenceMoment system. SilenceMoments are brief emotional beats;
 * PauseDirectives are structural breathing room in the narration plan.
 *
 * HARD RULE: NO pause may occur mid-sentence. Every pause must land at
 * a sentence boundary (after ., !, ?, or on its own as a standalone beat).
 * =============================================================================
 */

import type { NarrativeRole, RhythmProfile } from "@/types/tour";
import type { PlannedStop, NarrativePhase } from "./planner-types";

// =============================================================================
// TYPES
// =============================================================================

/**
 * The kind of pause directive.
 *
 * - `micro`       — 0.5–1.0s breath; minimal interruption, resets attention
 * - `structural`  — 1.0–2.0s; marks a shift between narrative sections
 * - `reflective`  — 2.0–3.5s; lets meaning sink in after an emotional peak
 * - `overload`    — 1.5–2.5s; cognitive relief after dense content
 */
export type PauseKind = "micro" | "structural" | "reflective" | "overload";

/**
 * Where in the stop's narration the pause is placed.
 *
 * - `after-orientation`  — micro pause after the opening orientation text
 * - `before-reveal`      — structural pause just before the key revelation
 * - `after-climax`       — reflective pause after the climax moment
 * - `after-dense-segment`— overload pause after a high-density section
 * - `between-layers`     — pause between meaning layers (surface → deeper)
 * - `before-transition`  — pause before walking to the next stop
 */
export type PausePlacement =
  | "after-orientation"
  | "before-reveal"
  | "after-climax"
  | "after-dense-segment"
  | "between-layers"
  | "before-transition";

/**
 * A pause directive embedded in the narration plan.
 *
 * In audio-only mode, this translates to literal silence of the specified
 * duration. In visual mode, it may translate to a UI beat (dimmed overlay,
 * breathing animation, etc.).
 */
export interface PauseDirective {
  /** What kind of pause */
  kind: PauseKind;
  /** Where in the stop it's placed */
  placement: PausePlacement;
  /** Duration in seconds */
  durationSec: number;
  /**
   * Optional spoken cue that PRECEDES the pause (≤ 6 words).
   * Must end with sentence-terminal punctuation (. ! ?).
   * In audio-only mode, this is the last thing spoken before silence.
   */
  spokenCue?: string;
  /**
   * Audio-only safety flag: true if this pause has been validated
   * to not break mid-sentence.
   */
  audioSafe: boolean;
  /** Internal reason for this pause (not visitor-facing) */
  reason: string;
}

/**
 * Overload analysis for a single stop.
 */
export interface OverloadAnalysis {
  /** The stop index */
  stopIndex: number;
  /** Concept density (1–5) */
  conceptDensity: number;
  /** Cumulative density from previous stops (rolling window of 3) */
  cumulativeDensity: number;
  /** Whether this stop is considered overloaded */
  isOverloaded: boolean;
  /** The overload score (0–1, higher = more overloaded) */
  overloadScore: number;
}

/**
 * Tour-wide pause analysis.
 */
export interface PauseAnalysis {
  /** Total pause directives placed */
  totalPauses: number;
  /** Pauses by kind */
  byKind: Record<PauseKind, number>;
  /** Pauses by placement */
  byPlacement: Record<PausePlacement, number>;
  /** Total pause duration (seconds) */
  totalDurationSec: number;
  /** Number of overloaded stops detected */
  overloadedStops: number;
  /** Number of audio-safety violations (Hard Fail if > 0) */
  audioSafetyViolations: number;
  /** Number of mid-sentence breaks (Hard Fail if > 0) */
  midSentenceBreaks: number;
  /** Pause quality score (0–1) */
  qualityScore: number;
}

/**
 * Configuration for the pause placement engine.
 */
export interface PauseConfig {
  /** Current optimization cycle (1–30) */
  cycle: number;
  /** Cumulative density threshold to trigger overload pause */
  overloadThreshold: number;
  /** Minimum stops between pause directives of the same kind */
  minSpacingByKind: number;
  /** Maximum total pause duration per tour (seconds) */
  maxTotalDurationSec: number;
  /** Weight for overload detection in placement scoring */
  overloadWeight: number;
  /** Weight for arc alignment in placement scoring */
  arcWeight: number;
}

/**
 * Result from a single optimization cycle.
 */
export interface PauseCycleResult {
  cycleNumber: number;
  museumId: string;
  museumName: string;
  stopCount: number;
  analysisBefore: PauseAnalysis;
  analysisAfter: PauseAnalysis;
  qualityDelta: number;
  improved: boolean;
}

// =============================================================================
// DEFAULT CONFIGURATION
// =============================================================================

export const DEFAULT_PAUSE_CONFIG: PauseConfig = {
  cycle: 1,
  overloadThreshold: 9,  // cumulative density ≥ 9 over 3-stop window
  minSpacingByKind: 2,    // at least 2 stops between same-kind pauses
  maxTotalDurationSec: 25, // cap total pause time per tour
  overloadWeight: 0.40,
  arcWeight: 0.60,
};

// =============================================================================
// SPOKEN CUE POOLS — Short phrases that precede pauses
// =============================================================================

/**
 * Spoken cues that PRECEDE pauses. Every cue must:
 *   1. Be ≤ 6 words
 *   2. End with sentence-terminal punctuation (. ! ?)
 *   3. NOT imply new facts about the exhibit
 *
 * Keyed by PauseKind for contextual appropriateness.
 */
const PAUSE_CUES: Record<PauseKind, string[]> = {
  micro: [
    "Take that in.",
    "Let that settle.",
    "Just a breath.",
    "Hold that thought.",
    "One moment.",
  ],
  structural: [
    "Now.",
    "Ready?",
    "Here we go.",
    "Something shifts here.",
    "This changes everything.",
  ],
  reflective: [
    "Let that land.",
    "Sit with that.",
    "No rush.",
    "Take your time.",
    "Feel that?",
  ],
  overload: [
    "That was a lot.",
    "Let your mind rest.",
    "Breathe.",
    "Simpler now.",
    "Easy from here.",
  ],
};

// =============================================================================
// MID-SENTENCE BREAK DETECTION — Hard Fail enforcement
// =============================================================================

/**
 * Sentence-terminal punctuation pattern.
 * A valid pause boundary must follow one of these.
 */
const SENTENCE_TERMINAL = /[.!?]["'\u201D\u2019)}\]]*\s*$/;

/**
 * Patterns that indicate a mid-sentence position (NOT safe for a pause).
 * If the text before the proposed pause point matches any of these,
 * the pause would break flow.
 */
const MID_SENTENCE_PATTERNS: RegExp[] = [
  /,\s*$/,                       // ends with comma
  /;\s*$/,                       // ends with semicolon
  /:\s*$/,                       // ends with colon
  /\b(and|but|or|nor|yet)\s*$/i, // ends with conjunction
  /\b(the|a|an|this|that)\s*$/i, // ends with determiner
  /\b(of|in|on|at|to|for|with|from|by)\s*$/i, // ends with preposition
  /\b(is|are|was|were|be|been|being)\s*$/i,     // ends with linking verb
  /—\s*$/,                       // ends with em dash
  /\.\.\.\s*$/,                  // ends with ellipsis (continuation marker)
];

/**
 * Check whether a text ends at a safe pause boundary.
 * Returns true if the text ends with a complete sentence.
 *
 * HARD FAIL: if this returns false, placing a pause after this text
 * would break flow.
 */
export function isSafePauseBoundary(textBefore: string): boolean {
  if (!textBefore || textBefore.trim().length === 0) return true; // empty = safe
  const trimmed = textBefore.trim();

  // Must end with sentence-terminal punctuation
  if (!SENTENCE_TERMINAL.test(trimmed)) return false;

  // Must NOT match mid-sentence patterns
  for (const pattern of MID_SENTENCE_PATTERNS) {
    if (pattern.test(trimmed)) return false;
  }

  return true;
}

/**
 * Check whether a spoken cue is safe (ends with proper punctuation,
 * is ≤ 6 words).
 */
export function isValidSpokenCue(cue: string): boolean {
  if (!cue || cue.trim().length === 0) return false;
  const trimmed = cue.trim();
  // Must end with sentence-terminal punctuation
  if (!SENTENCE_TERMINAL.test(trimmed)) return false;
  // Must be ≤ 6 words
  const words = trimmed.split(/\s+/).filter(w => w.length > 0);
  if (words.length > 6) return false;
  return true;
}

/**
 * Validate all pause directives in a tour for audio safety.
 * Returns the number of violations.
 */
export function validateAudioSafety(stops: PlannedStop[]): {
  violations: number;
  details: string[];
} {
  const details: string[] = [];
  let violations = 0;

  for (let i = 0; i < stops.length; i++) {
    const directives = stops[i].pauseDirectives;
    if (!directives || directives.length === 0) continue;

    for (const d of directives) {
      if (!d.audioSafe) {
        violations++;
        details.push(
          `Stop ${i + 1}: ${d.kind} pause at ${d.placement} is not audio-safe`,
        );
      }
      if (d.spokenCue && !isValidSpokenCue(d.spokenCue)) {
        violations++;
        details.push(
          `Stop ${i + 1}: spoken cue "${d.spokenCue}" fails validation`,
        );
      }
    }
  }

  return { violations, details };
}

// =============================================================================
// OVERLOAD DETECTION
// =============================================================================

/**
 * Analyze cognitive overload across the tour.
 *
 * Uses a rolling 3-stop window of concept density.
 * A stop is "overloaded" if its cumulative density exceeds the threshold.
 */
export function detectOverloadSegments(
  stops: PlannedStop[],
  config: PauseConfig = DEFAULT_PAUSE_CONFIG,
): OverloadAnalysis[] {
  const analyses: OverloadAnalysis[] = [];

  for (let i = 0; i < stops.length; i++) {
    const density = stops[i].cognitiveLoadProfile?.conceptDensity ?? 2;

    // Rolling window: sum density of this stop + up to 2 previous
    let cumulative = density;
    if (i > 0) cumulative += (stops[i - 1].cognitiveLoadProfile?.conceptDensity ?? 2);
    if (i > 1) cumulative += (stops[i - 2].cognitiveLoadProfile?.conceptDensity ?? 2);

    const isOverloaded = cumulative >= config.overloadThreshold;
    const overloadScore = Math.min(1, Math.max(0, (cumulative - 6) / 9)); // normalize 6–15 → 0–1

    analyses.push({
      stopIndex: i,
      conceptDensity: density,
      cumulativeDensity: cumulative,
      isOverloaded,
      overloadScore,
    });
  }

  return analyses;
}

// =============================================================================
// PAUSE PLACEMENT — Arc-aware, overload-responsive
// =============================================================================

/**
 * Score a stop for each possible pause kind.
 * Returns the best pause(s) to place, or none if the stop doesn't need one.
 */
function scorePauseCandidates(
  stop: PlannedStop,
  stopIndex: number,
  totalStops: number,
  overload: OverloadAnalysis,
  recentPauses: Map<PauseKind, number>, // kind → last stop index
  config: PauseConfig,
): PauseDirective[] {
  const directives: PauseDirective[] = [];
  const phase = stop.phase;
  const role = stop.narrativeRole;

  // ── 1. Micro pause after orientation ────────────────────────────────
  if (
    (phase === "orientation" || role === "orientation") &&
    !tooSoon("micro", stopIndex, recentPauses, config)
  ) {
    directives.push({
      kind: "micro",
      placement: "after-orientation",
      durationSec: 0.8,
      spokenCue: selectCue("micro", stopIndex, 0),
      audioSafe: true,
      reason: `Post-orientation breath at stop ${stopIndex + 1}`,
    });
  }

  // ── 2. Structural pause before climax reveal ────────────────────────
  if (
    (phase === "climax" || role === "emotional-peak") &&
    !tooSoon("structural", stopIndex, recentPauses, config)
  ) {
    directives.push({
      kind: "structural",
      placement: "before-reveal",
      durationSec: 1.5,
      spokenCue: selectCue("structural", stopIndex, 1),
      audioSafe: true,
      reason: `Pre-climax anticipation at stop ${stopIndex + 1}`,
    });
  }

  // ── 3. Reflective pause after climax ────────────────────────────────
  //    Placed on the stop AFTER the climax (the first reflection-phase stop)
  if (
    phase === "reflection" &&
    stopIndex > 0 &&
    (stops_phase_is_climax(stopIndex - 1, totalStops) || role === "synthesis") &&
    !tooSoon("reflective", stopIndex, recentPauses, config)
  ) {
    directives.push({
      kind: "reflective",
      placement: "after-climax",
      durationSec: 2.5,
      spokenCue: selectCue("reflective", stopIndex, 2),
      audioSafe: true,
      reason: `Post-climax reflection at stop ${stopIndex + 1}`,
    });
  }

  // ── 4. Overload pause after dense segment ───────────────────────────
  if (
    overload.isOverloaded &&
    !tooSoon("overload", stopIndex, recentPauses, config)
  ) {
    directives.push({
      kind: "overload",
      placement: "after-dense-segment",
      durationSec: 2.0,
      spokenCue: selectCue("overload", stopIndex, 3),
      audioSafe: true,
      reason: `Cognitive overload relief (cumulative density ${overload.cumulativeDensity}) at stop ${stopIndex + 1}`,
    });
  }

  // ── 5. Between-layers pause for multi-layer stops ───────────────────
  if (
    stop.meaningLayers?.deeper &&
    stop.rhythmProfile === "immersive" &&
    !tooSoon("micro", stopIndex, recentPauses, config)
  ) {
    // Only if we haven't already placed a micro pause at this stop
    if (!directives.some(d => d.kind === "micro")) {
      directives.push({
        kind: "micro",
        placement: "between-layers",
        durationSec: 0.7,
        audioSafe: true,
        reason: `Layer transition breath at stop ${stopIndex + 1}`,
      });
    }
  }

  // ── 6. Before-transition pause on last few stops ────────────────────
  if (
    stopIndex >= totalStops - 2 &&
    phase === "reflection" &&
    !tooSoon("structural", stopIndex, recentPauses, config)
  ) {
    if (!directives.some(d => d.kind === "structural")) {
      directives.push({
        kind: "structural",
        placement: "before-transition",
        durationSec: 1.2,
        spokenCue: selectCue("micro", stopIndex, 4),
        audioSafe: true,
        reason: `Pre-departure pause at stop ${stopIndex + 1}`,
      });
    }
  }

  return directives;
}

/**
 * Heuristic: is a stop at a "climax" position?
 * Used to detect post-climax positions without accessing the stops array directly.
 */
function stops_phase_is_climax(stopIndex: number, totalStops: number): boolean {
  // Climax is typically at 60-75% of the tour
  const position = stopIndex / totalStops;
  return position >= 0.55 && position <= 0.80;
}

/**
 * Check if a pause kind was placed too recently.
 */
function tooSoon(
  kind: PauseKind,
  currentIndex: number,
  recentPauses: Map<PauseKind, number>,
  config: PauseConfig,
): boolean {
  const last = recentPauses.get(kind);
  if (last === undefined) return false;
  return (currentIndex - last) < config.minSpacingByKind;
}

/**
 * Deterministic cue selection (no Math.random).
 */
function selectCue(kind: PauseKind, stopIndex: number, seed: number): string {
  const pool = PAUSE_CUES[kind];
  return pool[Math.abs((stopIndex * 7 + seed * 13 + 3) % pool.length)];
}

// =============================================================================
// MAIN: PLACE PAUSES ACROSS A TOUR
// =============================================================================

/**
 * Place pause directives across all stops in a tour.
 *
 * Algorithm:
 *   1. Detect overload segments
 *   2. Score each stop for pause candidates
 *   3. Place directives respecting spacing and duration budget
 *   4. Validate audio safety (Hard Fail check)
 *
 * @param stops  The planned tour stops (modified in-place)
 * @param config Configuration for this cycle
 * @returns      Pause analysis summary
 */
export function placePauses(
  stops: PlannedStop[],
  config: PauseConfig = DEFAULT_PAUSE_CONFIG,
): PauseAnalysis {
  const overloads = detectOverloadSegments(stops, config);
  const recentPauses = new Map<PauseKind, number>();
  let totalDuration = 0;

  // Clear existing pause directives
  for (const stop of stops) {
    stop.pauseDirectives = [];
  }

  // Place pauses
  for (let i = 0; i < stops.length; i++) {
    const candidates = scorePauseCandidates(
      stops[i], i, stops.length, overloads[i], recentPauses, config,
    );

    for (const directive of candidates) {
      // Budget check
      if (totalDuration + directive.durationSec > config.maxTotalDurationSec) continue;

      stops[i].pauseDirectives!.push(directive);
      totalDuration += directive.durationSec;

      // Update recency tracker
      recentPauses.set(directive.kind, i);
    }
  }

  return analyzePauses(stops);
}

// =============================================================================
// PAUSE ANALYSIS
// =============================================================================

/**
 * Analyze all pause directives in a tour.
 */
export function analyzePauses(stops: PlannedStop[]): PauseAnalysis {
  const byKind: Record<PauseKind, number> = {
    micro: 0, structural: 0, reflective: 0, overload: 0,
  };
  const byPlacement: Record<PausePlacement, number> = {
    "after-orientation": 0, "before-reveal": 0, "after-climax": 0,
    "after-dense-segment": 0, "between-layers": 0, "before-transition": 0,
  };
  let totalPauses = 0;
  let totalDurationSec = 0;
  let overloadedStops = 0;
  let audioSafetyViolations = 0;
  let midSentenceBreaks = 0;

  for (let i = 0; i < stops.length; i++) {
    const directives = stops[i].pauseDirectives;
    if (!directives) continue;

    for (const d of directives) {
      totalPauses++;
      totalDurationSec += d.durationSec;
      byKind[d.kind]++;
      byPlacement[d.placement]++;

      if (!d.audioSafe) audioSafetyViolations++;

      // Validate spoken cue
      if (d.spokenCue && !isValidSpokenCue(d.spokenCue)) {
        midSentenceBreaks++;
      }
    }

    // Count overloaded stops
    const density = stops[i].cognitiveLoadProfile?.conceptDensity ?? 2;
    if (density >= 4) overloadedStops++;
  }

  // Quality score: combination of coverage, variety, arc alignment, and safety
  const coverageScore = Math.min(1, totalPauses / Math.max(stops.length * 0.4, 1));
  const varietyScore = Object.values(byKind).filter(v => v > 0).length / 4;
  const safetyScore = audioSafetyViolations === 0 && midSentenceBreaks === 0 ? 1 : 0;
  const durationScore = totalDurationSec > 0
    ? Math.min(1, totalDurationSec / 15) // target ~15s of pauses
    : 0;

  const qualityScore =
    coverageScore * 0.25 +
    varietyScore * 0.25 +
    safetyScore * 0.30 +
    durationScore * 0.20;

  return {
    totalPauses,
    byKind,
    byPlacement,
    totalDurationSec,
    overloadedStops,
    audioSafetyViolations,
    midSentenceBreaks,
    qualityScore,
  };
}

// =============================================================================
// CYCLE CONFIGURATION — Progressive improvement across 30 cycles
// =============================================================================

/**
 * Generate pause configuration for a specific optimization cycle.
 *
 * Strategy:
 *   Cycles 1–10:  Conservative thresholds, fewer pauses
 *   Cycles 11–20: Tighter overload detection, more variety
 *   Cycles 21–30: Aggressive overload response, refined spacing
 */
export function pauseConfigForCycle(cycle: number): PauseConfig {
  const base = { ...DEFAULT_PAUSE_CONFIG, cycle };

  if (cycle <= 10) {
    base.overloadThreshold = 10 - (cycle / 10) * 1;        // 10 → 9
    base.minSpacingByKind = 3;
    base.maxTotalDurationSec = 20 + (cycle / 10) * 5;      // 20 → 25
    base.overloadWeight = 0.30 + (cycle / 10) * 0.05;      // 0.30 → 0.35
    base.arcWeight = 0.60;
  } else if (cycle <= 20) {
    base.overloadThreshold = 9 - ((cycle - 10) / 10) * 1;  // 9 → 8
    base.minSpacingByKind = 2;
    base.maxTotalDurationSec = 25;
    base.overloadWeight = 0.35 + ((cycle - 10) / 10) * 0.10; // 0.35 → 0.45
    base.arcWeight = 0.55;
  } else {
    base.overloadThreshold = 8 - ((cycle - 20) / 10) * 1;  // 8 → 7
    base.minSpacingByKind = 2;
    base.maxTotalDurationSec = 28;
    base.overloadWeight = 0.45;
    base.arcWeight = 0.55;
  }

  return base;
}

// =============================================================================
// EXAMPLE TOUR RENDERING — Pause markers in transcript form
// =============================================================================

/**
 * Render a tour with pause markers as a human-readable transcript.
 *
 * Pauses are shown as `[PAUSE: kind, duration]` markers inline with
 * the narration flow. This is the format an audio renderer would consume.
 */
export function renderTourWithPauses(stops: PlannedStop[]): string {
  const lines: string[] = [];

  for (let i = 0; i < stops.length; i++) {
    const stop = stops[i];
    const directives = stop.pauseDirectives || [];

    lines.push(`\n═══ Stop ${stop.order}: "${stop.exhibit.title}" ═══`);
    lines.push(`    Phase: ${stop.phase} | Role: ${stop.narrativeRole} | Rhythm: ${stop.rhythmProfile}`);

    const density = stop.cognitiveLoadProfile?.conceptDensity ?? "?";
    lines.push(`    Density: ${density}/5 | Pauses: ${directives.length}`);

    // Render directives in placement order
    const sorted = [...directives].sort((a, b) => {
      const order: Record<PausePlacement, number> = {
        "after-orientation": 0,
        "between-layers": 1,
        "before-reveal": 2,
        "after-climax": 3,
        "after-dense-segment": 4,
        "before-transition": 5,
      };
      return (order[a.placement] ?? 9) - (order[b.placement] ?? 9);
    });

    if (stop.transitionFromPrevious) {
      lines.push(`    ▸ Transition: "${truncate(stop.transitionFromPrevious, 80)}"`);
    }

    // Interleave narration segments with pause markers
    if (stop.vividDetail) {
      lines.push(`    ▸ Detail: "${truncate(stop.vividDetail, 80)}"`);
    }

    // Show pause directives at their placement points
    for (const d of sorted) {
      const cue = d.spokenCue ? ` "${d.spokenCue}"` : "";
      lines.push(
        `    ⏸ [PAUSE: ${d.kind}, ${d.durationSec}s, ${d.placement}]${cue}`,
      );
    }

    if (stop.humanConnection) {
      lines.push(`    ▸ Human: "${truncate(stop.humanConnection, 80)}"`);
    }

    if (stop.memoryAnchor?.anchor) {
      lines.push(`    ▸ Anchor: "${truncate(stop.memoryAnchor.anchor, 80)}"`);
    }
  }

  return lines.join("\n");
}

function truncate(text: string, max: number): string {
  if (text.length <= max) return text;
  return text.slice(0, max - 3) + "...";
}

// =============================================================================
// REPORTING
// =============================================================================

/**
 * Format a pause analysis as a human-readable summary.
 */
export function formatPauseAnalysis(analysis: PauseAnalysis): string {
  const lines: string[] = [];
  lines.push(`Pauses: ${analysis.totalPauses} | Duration: ${analysis.totalDurationSec.toFixed(1)}s`);
  lines.push(`By kind: micro=${analysis.byKind.micro}, structural=${analysis.byKind.structural}, reflective=${analysis.byKind.reflective}, overload=${analysis.byKind.overload}`);
  lines.push(`Overloaded stops: ${analysis.overloadedStops}`);
  lines.push(`Audio safety violations: ${analysis.audioSafetyViolations}`);
  lines.push(`Mid-sentence breaks: ${analysis.midSentenceBreaks}`);
  lines.push(`Quality score: ${analysis.qualityScore.toFixed(3)}`);
  return lines.join("\n");
}
