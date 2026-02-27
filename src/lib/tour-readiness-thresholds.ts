/**
 * =============================================================================
 * TOUR READINESS THRESHOLDS — Single Source of Truth
 * =============================================================================
 *
 * Every readiness check in the pipeline reads from THIS file.
 * Three systems consume these thresholds:
 *
 *   1. Live snapshot sufficiency  (live-museum-data.ts → isSnapshotSufficient)
 *   2. Content ingestion check    (content-ingestion/sufficiency-check.ts)
 *   3. Tour quality gate          (tour-quality-gate.ts → validateTourQuality)
 *
 * MATHEMATICAL CONSISTENCY INVARIANTS:
 *
 *   A. MIN_EXHIBITS >= MIN_STOPS
 *      Rationale: you can't build N stops from fewer than N exhibits.
 *
 *   B. MIN_OBJECTS_FOR_TOUR >= MIN_EXHIBITS
 *      Rationale: the ingestion pipeline should require at least as many
 *      objects as the snapshot check, never fewer.
 *
 *   C. MIN_GALLERIES >= 1
 *      Rationale: at least one open gallery must exist to generate a tour.
 *
 *   D. MIN_GALLERIES_CONTENT <= MIN_GALLERIES_SNAPSHOT
 *      Rationale: the ingestion pipeline should not demand more galleries
 *      than the snapshot check (ingestion runs first).
 *
 *   E. QUALITY_GATE_MIN_SCORE > 0 and <= 100
 *
 *   F. SOFT_FLOOR_SCORE > 0 and < QUALITY_GATE_MIN_SCORE
 *      Rationale: the soft floor must be lower than the pass threshold.
 *      Tours scoring between SOFT_FLOOR_SCORE and QUALITY_GATE_MIN_SCORE
 *      are served in degraded mode. Below SOFT_FLOOR_SCORE, the tour is
 *      rejected as too degraded to be useful.
 *
 * If you change a threshold, run `vitest run tests/threshold-consistency.test.ts`
 * to prove no invariant is violated.
 */

// =============================================================================
// STOP / EXHIBIT THRESHOLDS
// =============================================================================

/**
 * Minimum number of stops the quality gate accepts in a finished tour.
 * Below this, the tour is rejected as INSUFFICIENT_STOPS.
 *
 * Used by: tour-quality-gate.ts
 */
export const MIN_STOPS = 6;

/**
 * Minimum on-display exhibits required in the live snapshot for the museum
 * to be considered tour-ready.
 *
 * MUST be >= MIN_STOPS (can't build 6 stops from 5 exhibits).
 *
 * Used by: live-museum-data.ts → isSnapshotSufficient
 */
export const MIN_EXHIBITS = 8;

/**
 * Minimum ingested objects required for the content pipeline to consider
 * a museum's data sufficient. This is a higher bar than MIN_EXHIBITS
 * because not all ingested objects will be on display.
 *
 * MUST be >= MIN_EXHIBITS.
 *
 * Used by: content-ingestion/sufficiency-check.ts, content-ingestion/types.ts
 */
export const MIN_OBJECTS_FOR_TOUR = 30;

/**
 * Reduced minimum for museums with at least one Tier 1 (official API) or
 * Tier 2 (IIIF) data source. High-quality sources mean fewer objects can
 * still produce a rich tour.
 *
 * MUST be >= MIN_EXHIBITS.
 *
 * Used by: content-ingestion/sufficiency-check.ts (unified gate)
 */
export const MIN_OBJECTS_FOR_TOUR_TIERED = 15;

// =============================================================================
// GALLERY THRESHOLDS
// =============================================================================

/**
 * Minimum open galleries in the live snapshot for a valid tour.
 *
 * Used by: live-museum-data.ts → isSnapshotSufficient
 */
export const MIN_GALLERIES_SNAPSHOT = 1;

/**
 * Gallery count below which the content sufficiency check emits a warning.
 * This is advisory — it doesn't block tour generation.
 *
 * MUST be <= some reasonable multiple of MIN_GALLERIES_SNAPSHOT.
 *
 * Used by: content-ingestion/sufficiency-check.ts
 */
export const MIN_GALLERIES_CONTENT_WARN = 3;

// =============================================================================
// SCRIPT / NARRATION THRESHOLDS
// =============================================================================

/**
 * Minimum words in a stop's guideScriptSSML for ~45 seconds at 150 WPM.
 *
 * Used by: tour-quality-gate.ts (per-stop, phase-adjusted — this is the
 *          baseline before phase modifiers are applied)
 */
export const MIN_SCRIPT_WORDS = 110;

/**
 * Maximum words per stop (~90 seconds at 150 WPM).
 *
 * Used by: tour-quality-gate.ts
 */
export const MAX_SCRIPT_WORDS = 225;

// =============================================================================
// QUALITY GATE THRESHOLDS
// =============================================================================

/**
 * The minimum score (0-100) a tour must achieve to pass the quality gate
 * without degradation labels.
 *
 * Used by: tour-quality-gate.ts → validateTourQuality, withQualityGate
 */
export const QUALITY_GATE_MIN_SCORE = 70;

/**
 * Score floor below which a tour is rejected even when no hard-reject codes
 * are present. Tours between SOFT_FLOOR_SCORE and QUALITY_GATE_MIN_SCORE
 * are served in degraded mode with explicit labels.
 *
 * MUST be > 0 and < QUALITY_GATE_MIN_SCORE.
 *
 * Used by: tour-quality-gate.ts → validateTourQuality (canDegrade logic)
 */
export const SOFT_FLOOR_SCORE = 40;

/**
 * Minimum human stories required across the tour.
 */
export const MIN_HUMAN_STORIES = 1;

/**
 * Minimum conflict/tension moments required.
 */
export const MIN_CONFLICTS = 1;

/**
 * Words per minute for speech duration estimation.
 */
export const WORDS_PER_MINUTE = 150;

// =============================================================================
// COMPILE-TIME INVARIANT CHECKS
// =============================================================================
// These throw at module load time if thresholds are inconsistent.

function assertInvariants(): void {
  const violations: string[] = [];

  if (MIN_EXHIBITS < MIN_STOPS) {
    violations.push(
      `Invariant A violated: MIN_EXHIBITS (${MIN_EXHIBITS}) < MIN_STOPS (${MIN_STOPS}). ` +
      `Cannot build ${MIN_STOPS} stops from ${MIN_EXHIBITS} exhibits.`,
    );
  }

  if (MIN_OBJECTS_FOR_TOUR < MIN_EXHIBITS) {
    violations.push(
      `Invariant B violated: MIN_OBJECTS_FOR_TOUR (${MIN_OBJECTS_FOR_TOUR}) < MIN_EXHIBITS (${MIN_EXHIBITS}). ` +
      `Ingestion requires fewer objects than the snapshot — this creates a gap where ` +
      `ingestion passes but the snapshot fails.`,
    );
  }

  if (MIN_OBJECTS_FOR_TOUR_TIERED < MIN_EXHIBITS) {
    violations.push(
      `Invariant B2 violated: MIN_OBJECTS_FOR_TOUR_TIERED (${MIN_OBJECTS_FOR_TOUR_TIERED}) < MIN_EXHIBITS (${MIN_EXHIBITS}). ` +
      `Tiered minimum must still be >= MIN_EXHIBITS.`,
    );
  }

  if (MIN_GALLERIES_SNAPSHOT < 1) {
    violations.push(
      `Invariant C violated: MIN_GALLERIES_SNAPSHOT (${MIN_GALLERIES_SNAPSHOT}) < 1.`,
    );
  }

  if (MIN_GALLERIES_CONTENT_WARN < MIN_GALLERIES_SNAPSHOT) {
    violations.push(
      `Invariant D violated: MIN_GALLERIES_CONTENT_WARN (${MIN_GALLERIES_CONTENT_WARN}) < ` +
      `MIN_GALLERIES_SNAPSHOT (${MIN_GALLERIES_SNAPSHOT}).`,
    );
  }

  if (QUALITY_GATE_MIN_SCORE <= 0 || QUALITY_GATE_MIN_SCORE > 100) {
    violations.push(
      `Invariant E violated: QUALITY_GATE_MIN_SCORE (${QUALITY_GATE_MIN_SCORE}) out of range (1-100).`,
    );
  }

  if (SOFT_FLOOR_SCORE <= 0 || SOFT_FLOOR_SCORE >= QUALITY_GATE_MIN_SCORE) {
    violations.push(
      `Invariant F violated: SOFT_FLOOR_SCORE (${SOFT_FLOOR_SCORE}) must be > 0 and < QUALITY_GATE_MIN_SCORE (${QUALITY_GATE_MIN_SCORE}).`,
    );
  }

  if (violations.length > 0) {
    throw new Error(
      `TOUR READINESS THRESHOLD INVARIANTS VIOLATED:\n` +
      violations.map((v, i) => `  ${i + 1}. ${v}`).join("\n"),
    );
  }
}

assertInvariants();
