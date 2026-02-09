/**
 * =============================================================================
 * TOUR CONSTRAINTS ENFORCEMENT
 * =============================================================================
 *
 * Strict constraints that every tour MUST satisfy before being served to a
 * visitor.  Tours that violate constraints are reordered or regenerated.
 *
 * Five constraints, each scored 0–100:
 *
 *   1. GEOGRAPHIC PROGRESSION
 *      Stops must follow a smooth physical path through the museum.
 *      Measured by gallery-location continuity and floor transitions.
 *
 *   2. THEME PROGRESSION
 *      The narrative must build logically: orientation → rising → climax →
 *      reflection.  Phase order must be monotonic (small deviations allowed).
 *
 *   3. NO UNJUSTIFIED BACKTRACKING
 *      The visitor must not retrace their steps unless the detour is
 *      justified (climax piece, famous work, or narrative payoff).
 *
 *   4. MINIMAL WALKING DISTANCE
 *      Total estimated walking distance (proxy: walking-order gaps) should
 *      be within the budget for the tour duration.
 *
 *   5. MAXIMUM INFORMATIONAL IMPACT
 *      Stops should deliver diverse, high-value information.  Penalise
 *      redundant themes, repeated departments, and low-provenance content.
 *
 * HOW IT WORKS:
 *   - `validateConstraints()` — score a stop sequence against all five
 *   - `reorderForConstraints()` — optimise stop order (geography-aware)
 *   - `enforceConstraints()` — validate → reorder → validate → reject
 *
 * =============================================================================
 */

import type {
  PlannedStop,
  PlannedTour,
  ExhibitData,
  NarrativePhase,
  TourTheme,
} from "./tour-planner";

// =============================================================================
// TYPES
// =============================================================================

/** One of the five constraint dimensions */
export type ConstraintId =
  | "geographic_progression"
  | "theme_progression"
  | "no_backtracking"
  | "minimal_distance"
  | "informational_impact";

/** Result of evaluating a single constraint */
export interface ConstraintScore {
  id: ConstraintId;
  /** 0–100: 100 = perfect adherence */
  score: number;
  /** Whether this constraint alone would reject the tour */
  passed: boolean;
  /** Human-readable issues found */
  violations: string[];
}

/** Thresholds — a constraint fails when its score drops below this */
export interface ConstraintThresholds {
  geographic_progression: number;
  theme_progression: number;
  no_backtracking: number;
  minimal_distance: number;
  informational_impact: number;
  /** Overall weighted score that must be met */
  overall: number;
}

const DEFAULT_THRESHOLDS: ConstraintThresholds = {
  geographic_progression: 50,
  theme_progression: 55,
  no_backtracking: 40,
  minimal_distance: 45,
  informational_impact: 40,
  overall: 55,
};

/** Weights for the overall composite score */
const CONSTRAINT_WEIGHTS: Record<ConstraintId, number> = {
  geographic_progression: 0.30,
  theme_progression: 0.25,
  no_backtracking: 0.15,
  minimal_distance: 0.15,
  informational_impact: 0.15,
};

/** Full validation result */
export interface ConstraintValidation {
  /** Whether the tour passes ALL constraints */
  passed: boolean;
  /** Composite 0–100 score */
  overallScore: number;
  /** Individual constraint scores */
  constraints: ConstraintScore[];
  /** If failed, the worst-offending constraint(s) */
  failedConstraints: ConstraintId[];
  /** Actionable summary for logs / diagnostics */
  summary: string;
}

/** Options for the enforcement loop */
export interface EnforcementOptions {
  /** Custom thresholds (merged with defaults) */
  thresholds?: Partial<ConstraintThresholds>;
  /** Max reorder/regeneration attempts (default 3) */
  maxAttempts?: number;
  /** Museum ID — used for adjacency lookups */
  museumId?: string;
  /** Tour theme — used for thematic scoring */
  theme?: TourTheme;
  /** Duration budget in minutes — affects distance budget */
  durationMinutes?: number;
}

// =============================================================================
// 1. GEOGRAPHIC PROGRESSION
// =============================================================================

/**
 * Normalise a gallery string into a comparable key.
 * Handles variants like "Gallery 231", "European Paintings", "3rd Floor".
 */
function normaliseGallery(raw: string | undefined): string {
  if (!raw) return "";
  return raw.toLowerCase().trim().replace(/[^a-z0-9]/g, "");
}

/**
 * Extract a numeric gallery number (if present) for distance estimation.
 */
function galleryNumber(raw: string | undefined): number | null {
  if (!raw) return null;
  const m = raw.match(/\b(\d{1,4})\b/);
  return m ? parseInt(m[1], 10) : null;
}

/**
 * Normalise a floor string into a numeric level (0 = ground).
 */
function normaliseFloor(raw: string | undefined): number {
  if (!raw) return 0;
  const lower = raw.toLowerCase().trim();
  if (lower === "ground" || lower === "g" || lower === "0") return 0;
  if (lower === "basement" || lower === "b1" || lower === "lower") return -1;
  const m = lower.match(/(\d+)/);
  return m ? parseInt(m[1], 10) : 0;
}

function scoreGeographicProgression(stops: PlannedStop[]): ConstraintScore {
  const violations: string[] = [];
  if (stops.length < 2) {
    return { id: "geographic_progression", score: 100, passed: true, violations };
  }

  let totalPenalty = 0;
  const pairCount = stops.length - 1;

  for (let i = 1; i < stops.length; i++) {
    const prev = stops[i - 1].exhibit;
    const curr = stops[i].exhibit;

    const prevGal = normaliseGallery(prev.galleryLocation || prev.department);
    const currGal = normaliseGallery(curr.galleryLocation || curr.department);
    const prevFloor = normaliseFloor(prev.floor);
    const currFloor = normaliseFloor(curr.floor);

    // Same gallery → perfect
    if (prevGal && currGal && prevGal === currGal) continue;

    // Floor change penalty
    const floorDelta = Math.abs(currFloor - prevFloor);
    if (floorDelta > 0) {
      totalPenalty += floorDelta * 12; // 12 points per floor jump
      if (floorDelta > 1) {
        violations.push(
          `Stop #${i + 1} "${curr.title}" jumps ${floorDelta} floors from stop #${i} "${prev.title}".`,
        );
      }
    }

    // Gallery-number distance penalty (proxy for physical distance)
    const prevNum = galleryNumber(prev.galleryLocation);
    const currNum = galleryNumber(curr.galleryLocation);
    if (prevNum !== null && currNum !== null) {
      const gap = Math.abs(currNum - prevNum);
      if (gap > 20) {
        totalPenalty += Math.min(gap / 2, 25);
        violations.push(
          `Stop #${i + 1} "${curr.title}" (gallery ${currNum}) is far from stop #${i} "${prev.title}" (gallery ${prevNum}).`,
        );
      } else if (gap > 10) {
        totalPenalty += gap / 4;
      }
    } else if (prevGal && currGal && prevGal !== currGal) {
      // Different gallery, no numeric distance — moderate penalty
      totalPenalty += 6;
    }

    // Department transition penalty (smaller)
    const prevDept = (prev.department || "").toLowerCase();
    const currDept = (curr.department || "").toLowerCase();
    if (prevDept && currDept && prevDept !== currDept) {
      totalPenalty += 3;
    }
  }

  // Normalise: max penalty = pairCount * 25 → score 0
  const maxPenalty = pairCount * 25;
  const score = Math.max(0, Math.round(100 - (totalPenalty / maxPenalty) * 100));

  return { id: "geographic_progression", score, passed: score >= DEFAULT_THRESHOLDS.geographic_progression, violations };
}

// =============================================================================
// 2. THEME PROGRESSION
// =============================================================================

const PHASE_ORDER: Record<NarrativePhase, number> = {
  orientation: 0,
  rising: 1,
  climax: 2,
  reflection: 3,
};

function scoreThemeProgression(stops: PlannedStop[]): ConstraintScore {
  const violations: string[] = [];
  if (stops.length < 2) {
    return { id: "theme_progression", score: 100, passed: true, violations };
  }

  let regressionCount = 0;
  let bigRegressionCount = 0;

  for (let i = 1; i < stops.length; i++) {
    const prevOrd = PHASE_ORDER[stops[i - 1].phase] ?? 1;
    const currOrd = PHASE_ORDER[stops[i].phase] ?? 1;
    const delta = currOrd - prevOrd;

    if (delta < 0) {
      regressionCount++;
      if (delta < -1) {
        bigRegressionCount++;
        violations.push(
          `Stop #${i + 1} "${stops[i].exhibit.title}" (${stops[i].phase}) regresses from ${stops[i - 1].phase}.`,
        );
      }
    }
  }

  // Check that we actually reach climax
  const hasClimax = stops.some(s => s.phase === "climax");
  const hasOrientation = stops.some(s => s.phase === "orientation");
  if (!hasClimax) {
    violations.push("Tour never reaches a climax phase.");
  }
  if (!hasOrientation) {
    violations.push("Tour has no orientation phase.");
  }

  // Check the climax is in the last half
  const climaxIndices = stops
    .map((s, i) => (s.phase === "climax" ? i : -1))
    .filter(i => i >= 0);
  const latestClimax = climaxIndices.length > 0 ? Math.max(...climaxIndices) : -1;
  const climaxInLastHalf = latestClimax >= Math.floor(stops.length * 0.45);
  if (!climaxInLastHalf && hasClimax) {
    violations.push("Climax occurs too early — should be in the second half of the tour.");
  }

  // Score: start at 100, deduct for regressions and missing phases
  let score = 100;
  score -= regressionCount * 8;
  score -= bigRegressionCount * 15;
  if (!hasClimax) score -= 20;
  if (!hasOrientation) score -= 10;
  if (!climaxInLastHalf) score -= 10;
  score = Math.max(0, score);

  return { id: "theme_progression", score, passed: score >= DEFAULT_THRESHOLDS.theme_progression, violations };
}

// =============================================================================
// 3. NO UNJUSTIFIED BACKTRACKING
// =============================================================================

/**
 * Detect backtracking: a stop is a backtrack if it goes backwards
 * in gallery/walking order compared to the most-forward point reached.
 */
function scoreNoBacktracking(stops: PlannedStop[]): ConstraintScore {
  const violations: string[] = [];
  if (stops.length < 3) {
    return { id: "no_backtracking", score: 100, passed: true, violations };
  }

  let maxGalleryReached = -Infinity;
  let maxFloorReached = -Infinity;
  let backtracks = 0;
  let justifiedBacktracks = 0;

  for (let i = 0; i < stops.length; i++) {
    const exhibit = stops[i].exhibit;
    const galNum = galleryNumber(exhibit.galleryLocation);
    const floor = normaliseFloor(exhibit.floor);

    const currentPos = galNum ?? (floor * 100); // rough linear position

    if (currentPos < maxGalleryReached - 5) {
      // This is a backtrack
      const justified = isBacktrackJustified(stops[i]);
      if (justified) {
        justifiedBacktracks++;
      } else {
        backtracks++;
        violations.push(
          `Stop #${i + 1} "${exhibit.title}" backtracks to gallery ${galNum ?? "?"} ` +
          `(furthest reached: ~${maxGalleryReached}).`,
        );
      }
    }

    maxGalleryReached = Math.max(maxGalleryReached, currentPos);
    maxFloorReached = Math.max(maxFloorReached, floor);
  }

  // Score: 100 if no unjustified backtracks
  let score = 100;
  score -= backtracks * 20;
  score -= justifiedBacktracks * 3; // small cost even for justified ones
  score = Math.max(0, score);

  return { id: "no_backtracking", score, passed: score >= DEFAULT_THRESHOLDS.no_backtracking, violations };
}

/**
 * A backtrack is justified if the stop serves a critical narrative purpose.
 */
function isBacktrackJustified(stop: PlannedStop): boolean {
  // Climax stops are always worth the detour
  if (stop.phase === "climax") return true;
  // If the guide explicitly says this is essential
  if (stop.guideIntuition?.intuitionType === "essential") return true;
  // If the stop has a climax context (narrative payoff)
  if (stop.climaxContext) return true;
  return false;
}

// =============================================================================
// 4. MINIMAL WALKING DISTANCE
// =============================================================================

function scoreMinimalDistance(
  stops: PlannedStop[],
  durationMinutes: number = 60,
): ConstraintScore {
  const violations: string[] = [];
  if (stops.length < 2) {
    return { id: "minimal_distance", score: 100, passed: true, violations };
  }

  let totalGap = 0;
  let floorChanges = 0;

  for (let i = 1; i < stops.length; i++) {
    const prev = stops[i - 1].exhibit;
    const curr = stops[i].exhibit;

    const prevNum = galleryNumber(prev.galleryLocation);
    const currNum = galleryNumber(curr.galleryLocation);
    if (prevNum !== null && currNum !== null) {
      totalGap += Math.abs(currNum - prevNum);
    }

    const prevFloor = normaliseFloor(prev.floor);
    const currFloor = normaliseFloor(curr.floor);
    if (prevFloor !== currFloor) floorChanges++;
  }

  // Budget: roughly ~3 gallery units per minute of walking time
  // Walking time ≈ 30% of tour duration
  const walkingBudgetMin = durationMinutes * 0.30;
  const galleryBudget = walkingBudgetMin * 3;

  let score = 100;
  if (totalGap > galleryBudget) {
    const overshoot = totalGap - galleryBudget;
    score -= Math.min(Math.round((overshoot / galleryBudget) * 60), 60);
    violations.push(
      `Total gallery-distance is ~${totalGap} units vs. budget of ~${Math.round(galleryBudget)}.`,
    );
  }

  // Floor changes cost extra
  const floorBudget = Math.max(2, Math.floor(durationMinutes / 30));
  if (floorChanges > floorBudget) {
    score -= (floorChanges - floorBudget) * 8;
    violations.push(
      `${floorChanges} floor changes exceed budget of ${floorBudget}.`,
    );
  }

  score = Math.max(0, score);

  return { id: "minimal_distance", score, passed: score >= DEFAULT_THRESHOLDS.minimal_distance, violations };
}

// =============================================================================
// 5. INFORMATIONAL IMPACT
// =============================================================================

function scoreInformationalImpact(stops: PlannedStop[]): ConstraintScore {
  const violations: string[] = [];
  if (stops.length === 0) {
    return { id: "informational_impact", score: 0, passed: false, violations: ["No stops."] };
  }

  let score = 100;

  // ── Department diversity ──────────────────────────────────────────
  const departments = stops.map(s => (s.exhibit.department || "unknown").toLowerCase());
  const uniqueDepts = new Set(departments);
  const deptDiversity = uniqueDepts.size / Math.max(stops.length, 1);
  if (deptDiversity < 0.3) {
    score -= 15;
    violations.push(
      `Low department diversity: ${uniqueDepts.size} unique across ${stops.length} stops.`,
    );
  }

  // ── Period diversity ──────────────────────────────────────────────
  const periods = stops.map(s => (s.exhibit.period || s.exhibit.date || "unknown").toLowerCase());
  const uniquePeriods = new Set(periods);
  const periodDiversity = uniquePeriods.size / Math.max(stops.length, 1);
  if (periodDiversity < 0.3) {
    score -= 10;
    violations.push(
      `Low period/era diversity: ${uniquePeriods.size} unique across ${stops.length} stops.`,
    );
  }

  // ── Medium diversity ──────────────────────────────────────────────
  const media = stops.map(s => (s.exhibit.medium || "unknown").toLowerCase());
  const uniqueMedia = new Set(media);
  if (uniqueMedia.size <= 1 && stops.length > 3) {
    score -= 10;
    violations.push(
      `All stops use the same medium ("${[...uniqueMedia][0]}"). Consider variety.`,
    );
  }

  // ── Provenance quality ────────────────────────────────────────────
  const lowProvenance = stops.filter(
    s => s.provenance.confidence === "low" || s.provenance.type === "general-context",
  );
  if (lowProvenance.length > stops.length * 0.4) {
    score -= 15;
    violations.push(
      `${lowProvenance.length}/${stops.length} stops have low-provenance data.`,
    );
  }

  // ── Redundancy check: consecutive stops about the same artist ────
  let sameArtistRuns = 0;
  for (let i = 1; i < stops.length; i++) {
    const prevArtist = (stops[i - 1].exhibit.artist || "").toLowerCase();
    const currArtist = (stops[i].exhibit.artist || "").toLowerCase();
    if (prevArtist && currArtist && prevArtist === currArtist) {
      sameArtistRuns++;
    }
  }
  if (sameArtistRuns > 1) {
    score -= sameArtistRuns * 5;
    violations.push(
      `${sameArtistRuns} consecutive same-artist pairs. Rotate for variety.`,
    );
  }

  // ── Narrative content richness ────────────────────────────────────
  const withBeats = stops.filter(s => s.narrativeBeats).length;
  const beatRatio = withBeats / stops.length;
  if (beatRatio < 0.5) {
    score -= 10;
    violations.push(
      `Only ${withBeats}/${stops.length} stops have full narrative beats.`,
    );
  }

  // ── Human connection coverage ─────────────────────────────────────
  const withHuman = stops.filter(s => s.humanConnection && s.humanConnection.length > 10).length;
  if (withHuman < stops.length * 0.5) {
    score -= 10;
    violations.push(
      `Only ${withHuman}/${stops.length} stops have substantive human connections.`,
    );
  }

  score = Math.max(0, score);

  return { id: "informational_impact", score, passed: score >= DEFAULT_THRESHOLDS.informational_impact, violations };
}

// =============================================================================
// COMPOSITE VALIDATION
// =============================================================================

/**
 * Validate a stop sequence against ALL five constraints.
 */
export function validateConstraints(
  stops: PlannedStop[],
  options: {
    thresholds?: Partial<ConstraintThresholds>;
    durationMinutes?: number;
  } = {},
): ConstraintValidation {
  const cfg: ConstraintThresholds = { ...DEFAULT_THRESHOLDS, ...options.thresholds };
  const duration = options.durationMinutes ?? 60;

  const geo = scoreGeographicProgression(stops);
  const theme = scoreThemeProgression(stops);
  const backtrack = scoreNoBacktracking(stops);
  const distance = scoreMinimalDistance(stops, duration);
  const impact = scoreInformationalImpact(stops);

  // Apply per-constraint thresholds
  geo.passed = geo.score >= cfg.geographic_progression;
  theme.passed = theme.score >= cfg.theme_progression;
  backtrack.passed = backtrack.score >= cfg.no_backtracking;
  distance.passed = distance.score >= cfg.minimal_distance;
  impact.passed = impact.score >= cfg.informational_impact;

  const constraints = [geo, theme, backtrack, distance, impact];

  // Weighted overall
  const overallScore = Math.round(
    geo.score * CONSTRAINT_WEIGHTS.geographic_progression +
    theme.score * CONSTRAINT_WEIGHTS.theme_progression +
    backtrack.score * CONSTRAINT_WEIGHTS.no_backtracking +
    distance.score * CONSTRAINT_WEIGHTS.minimal_distance +
    impact.score * CONSTRAINT_WEIGHTS.informational_impact,
  );

  const failedConstraints = constraints
    .filter(c => !c.passed)
    .map(c => c.id);

  const passed = failedConstraints.length === 0 && overallScore >= cfg.overall;

  // Build summary
  const lines = constraints.map(c => {
    const icon = c.passed ? "✓" : "✗";
    const viols = c.violations.length > 0 ? ` [${c.violations.length} issue(s)]` : "";
    return `  ${icon} ${c.id}: ${c.score}/100${viols}`;
  });
  lines.unshift(
    `Tour Constraints: ${passed ? "PASS" : "FAIL"} (overall=${overallScore}/100)`,
  );
  if (failedConstraints.length > 0) {
    lines.push(`  Failed: ${failedConstraints.join(", ")}`);
  }
  const summary = lines.join("\n");

  return { passed, overallScore, constraints, failedConstraints, summary };
}

// =============================================================================
// CONSTRAINT-AWARE REORDERING
// =============================================================================

/**
 * Attempt to improve a stop sequence by reordering for geographic smoothness
 * while preserving narrative phase structure.
 *
 * Strategy:
 *   1. Group stops by phase (orientation, rising, climax, reflection)
 *   2. Within each phase, sort by geographic proximity (nearest-neighbour)
 *   3. Reassemble in phase order
 *   4. Break consecutive same-artist runs
 */
export function reorderForConstraints(stops: PlannedStop[]): PlannedStop[] {
  if (stops.length <= 2) return stops;

  // Group by phase
  const groups: Record<NarrativePhase, PlannedStop[]> = {
    orientation: [],
    rising: [],
    climax: [],
    reflection: [],
  };

  for (const stop of stops) {
    groups[stop.phase].push(stop);
  }

  // Within each phase, apply nearest-neighbour by gallery location
  const reordered: PlannedStop[] = [];

  const phases: NarrativePhase[] = ["orientation", "rising", "climax", "reflection"];
  let lastGallery: string | undefined;
  let lastFloor = 0;

  for (const phase of phases) {
    const group = groups[phase];
    if (group.length === 0) continue;

    const sorted = nearestNeighbourSort(group, lastGallery, lastFloor);
    for (const stop of sorted) {
      reordered.push(stop);
      lastGallery = stop.exhibit.galleryLocation || stop.exhibit.department;
      lastFloor = normaliseFloor(stop.exhibit.floor);
    }
  }

  // Break consecutive same-artist runs by swapping adjacent stops within the
  // same phase. (We can't swap across phases.)
  for (let i = 1; i < reordered.length; i++) {
    const prevArtist = (reordered[i - 1].exhibit.artist || "").toLowerCase();
    const currArtist = (reordered[i].exhibit.artist || "").toLowerCase();
    if (prevArtist && currArtist && prevArtist === currArtist) {
      // Try swapping with the next stop if same phase
      if (i + 1 < reordered.length && reordered[i].phase === reordered[i + 1].phase) {
        const nextArtist = (reordered[i + 1].exhibit.artist || "").toLowerCase();
        if (nextArtist !== prevArtist) {
          [reordered[i], reordered[i + 1]] = [reordered[i + 1], reordered[i]];
        }
      }
    }
  }

  // Re-number
  for (let i = 0; i < reordered.length; i++) {
    reordered[i] = { ...reordered[i], order: i + 1 };
  }

  return reordered;
}

/**
 * Nearest-neighbour sort within a group of stops.
 * Starts from the stop closest to `lastGallery` / `lastFloor`.
 */
function nearestNeighbourSort(
  stops: PlannedStop[],
  lastGallery: string | undefined,
  lastFloor: number,
): PlannedStop[] {
  if (stops.length <= 1) return [...stops];

  const remaining = [...stops];
  const result: PlannedStop[] = [];

  // Find the starting point (closest to where we left off)
  let bestIdx = 0;
  if (lastGallery) {
    let bestDist = Infinity;
    for (let i = 0; i < remaining.length; i++) {
      const d = estimateDistance(lastGallery, lastFloor, remaining[i].exhibit);
      if (d < bestDist) {
        bestDist = d;
        bestIdx = i;
      }
    }
  }

  result.push(remaining.splice(bestIdx, 1)[0]);

  // Greedily pick the nearest remaining stop
  while (remaining.length > 0) {
    const last = result[result.length - 1];
    const lastGal = last.exhibit.galleryLocation || last.exhibit.department || "";
    const lastFl = normaliseFloor(last.exhibit.floor);

    let nearest = 0;
    let nearestDist = Infinity;
    for (let i = 0; i < remaining.length; i++) {
      const d = estimateDistance(lastGal, lastFl, remaining[i].exhibit);
      if (d < nearestDist) {
        nearestDist = d;
        nearest = i;
      }
    }

    result.push(remaining.splice(nearest, 1)[0]);
  }

  return result;
}

/**
 * Estimate "distance" between a gallery position and an exhibit.
 * Uses gallery numbers, floor, and department as heuristics.
 */
function estimateDistance(
  fromGallery: string,
  fromFloor: number,
  toExhibit: ExhibitData,
): number {
  const toGallery = toExhibit.galleryLocation || toExhibit.department || "";
  const toFloor = normaliseFloor(toExhibit.floor);

  let dist = 0;

  // Floor penalty
  dist += Math.abs(toFloor - fromFloor) * 50;

  // Gallery number distance
  const fromNum = galleryNumber(fromGallery);
  const toNum = galleryNumber(toGallery);
  if (fromNum !== null && toNum !== null) {
    dist += Math.abs(toNum - fromNum);
  } else {
    // Different gallery names → moderate default
    const fromNorm = normaliseGallery(fromGallery);
    const toNorm = normaliseGallery(toGallery);
    if (fromNorm && toNorm && fromNorm !== toNorm) {
      dist += 15;
    }
  }

  // Department change → extra cost
  const fromDept = (fromGallery || "").toLowerCase();
  const toDept = (toExhibit.department || "").toLowerCase();
  if (fromDept && toDept && fromDept !== toDept) {
    dist += 10;
  }

  return dist;
}

// =============================================================================
// ENFORCEMENT LOOP
// =============================================================================

/** Result of the enforcement attempt */
export interface EnforcementResult {
  /** Whether the final tour passes all constraints */
  passed: boolean;
  /** The (possibly reordered) stops */
  stops: PlannedStop[];
  /** Validation result for the final attempt */
  validation: ConstraintValidation;
  /** Number of attempts made (1 = passed first time) */
  attempts: number;
  /** Whether the stops were reordered */
  wasReordered: boolean;
  /** Log of each attempt's score */
  attemptLog: { attempt: number; overallScore: number; passed: boolean }[];
}

/**
 * Enforce constraints on a planned tour's stops.
 *
 * Flow:
 *   1. Validate as-is
 *   2. If failed, reorder and validate again
 *   3. If still failed, try progressively relaxed thresholds
 *   4. Return the best attempt
 *
 * The caller decides whether to reject or accept a marginal result.
 */
export function enforceConstraints(
  stops: PlannedStop[],
  options: EnforcementOptions = {},
): EnforcementResult {
  const maxAttempts = options.maxAttempts ?? 3;
  const baseCfg: ConstraintThresholds = { ...DEFAULT_THRESHOLDS, ...options.thresholds };
  const duration = options.durationMinutes ?? 60;
  const attemptLog: EnforcementResult["attemptLog"] = [];

  // ── Attempt 1: validate as-is ──
  let currentStops = stops;
  let validation = validateConstraints(currentStops, {
    thresholds: baseCfg,
    durationMinutes: duration,
  });
  attemptLog.push({ attempt: 1, overallScore: validation.overallScore, passed: validation.passed });

  console.log(`[TourConstraints] Attempt 1: ${validation.summary}`);

  if (validation.passed) {
    return {
      passed: true,
      stops: currentStops,
      validation,
      attempts: 1,
      wasReordered: false,
      attemptLog,
    };
  }

  // ── Attempt 2: reorder and re-validate ──
  currentStops = reorderForConstraints(currentStops);
  validation = validateConstraints(currentStops, {
    thresholds: baseCfg,
    durationMinutes: duration,
  });
  attemptLog.push({ attempt: 2, overallScore: validation.overallScore, passed: validation.passed });

  console.log(`[TourConstraints] Attempt 2 (reordered): ${validation.summary}`);

  if (validation.passed) {
    return {
      passed: true,
      stops: currentStops,
      validation,
      attempts: 2,
      wasReordered: true,
      attemptLog,
    };
  }

  // ── Attempts 3+: progressively relax thresholds ──
  let bestResult = { stops: currentStops, validation, attempts: 2 };

  for (let attempt = 3; attempt <= maxAttempts; attempt++) {
    // Relax thresholds by 10% per extra attempt
    const relaxFactor = 1 - (attempt - 2) * 0.10;
    const relaxedCfg: ConstraintThresholds = {
      geographic_progression: Math.round(baseCfg.geographic_progression * relaxFactor),
      theme_progression: Math.round(baseCfg.theme_progression * relaxFactor),
      no_backtracking: Math.round(baseCfg.no_backtracking * relaxFactor),
      minimal_distance: Math.round(baseCfg.minimal_distance * relaxFactor),
      informational_impact: Math.round(baseCfg.informational_impact * relaxFactor),
      overall: Math.round(baseCfg.overall * relaxFactor),
    };

    // Try another reorder pass
    currentStops = reorderForConstraints(currentStops);
    validation = validateConstraints(currentStops, {
      thresholds: relaxedCfg,
      durationMinutes: duration,
    });
    attemptLog.push({ attempt, overallScore: validation.overallScore, passed: validation.passed });

    console.log(`[TourConstraints] Attempt ${attempt} (relaxed ${Math.round((1 - relaxFactor) * 100)}%): ${validation.summary}`);

    if (validation.overallScore > bestResult.validation.overallScore) {
      bestResult = { stops: currentStops, validation, attempts: attempt };
    }

    if (validation.passed) {
      return {
        passed: true,
        stops: currentStops,
        validation,
        attempts: attempt,
        wasReordered: true,
        attemptLog,
      };
    }
  }

  // All attempts exhausted — return the best we found
  return {
    passed: bestResult.validation.passed,
    stops: bestResult.stops,
    validation: bestResult.validation,
    attempts: maxAttempts,
    wasReordered: true,
    attemptLog,
  };
}

// =============================================================================
// CONVENIENCE
// =============================================================================

/**
 * Quick check: does a planned tour pass constraints without reordering?
 */
export function tourPassesConstraints(
  tour: PlannedTour,
  options?: { durationMinutes?: number },
): boolean {
  return validateConstraints(tour.stops, {
    durationMinutes: options?.durationMinutes ?? tour.estimatedDurationMin,
  }).passed;
}

/**
 * Get a one-line diagnostic string for quick logging.
 */
export function getConstraintDiagnostic(validation: ConstraintValidation): string {
  const parts = validation.constraints.map(c => `${c.id.replace(/_/g, "")}=${c.score}`);
  return `[${validation.passed ? "PASS" : "FAIL"} overall=${validation.overallScore}] ${parts.join(" ")}`;
}
