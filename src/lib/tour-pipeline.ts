/**
 * =============================================================================
 * TOUR GENERATION PIPELINE — Observability
 * =============================================================================
 *
 * Defines the 5 ordered steps of tour generation. Every failure must report
 * which step failed and a human-readable reason — no generic errors.
 *
 * Steps:
 *   1. preferences_received  — Parse & validate incoming preferences
 *   2. museum_resolved       — Locate museum in DB / synced / static sources
 *   3. data_availability     — Verify enough objects & galleries exist
 *   4. tour_generation       — Build narrative / two-stage tour
 *   5. tour_validation       — Quality-gate check on the produced tour
 */

// ─── Step definitions ────────────────────────────────────────────────────────

export const PIPELINE_STEPS = [
  "preferences_received",
  "museum_resolved",
  "data_availability",
  "tour_generation",
  "tour_validation",
] as const;

export type PipelineStep = (typeof PIPELINE_STEPS)[number];

export const STEP_LABELS: Record<PipelineStep, string> = {
  preferences_received: "Receiving preferences",
  museum_resolved: "Resolving museum",
  data_availability: "Checking data availability",
  tour_generation: "Generating tour",
  tour_validation: "Validating tour quality",
};

export const STEP_NUMBER: Record<PipelineStep, number> = {
  preferences_received: 1,
  museum_resolved: 2,
  data_availability: 3,
  tour_generation: 4,
  tour_validation: 5,
};

// ─── Structured failure ──────────────────────────────────────────────────────

export interface PipelineFailure {
  step: PipelineStep;
  stepLabel: string;
  stepNumber: number;
  reason: string;
  details?: Record<string, unknown>;
}

export function pipelineFailure(
  step: PipelineStep,
  reason: string,
  details?: Record<string, unknown>,
): PipelineFailure {
  return {
    step,
    stepLabel: STEP_LABELS[step],
    stepNumber: STEP_NUMBER[step],
    reason,
    details,
  };
}

// ─── Logging helper (server-side) ────────────────────────────────────────────

export function logPipelineStep(
  step: PipelineStep,
  status: "started" | "completed" | "failed",
  message?: string,
) {
  const n = STEP_NUMBER[step];
  const label = STEP_LABELS[step];
  const tag = status === "failed" ? "✗" : status === "completed" ? "✓" : "→";
  const line = `[Pipeline ${n}/5 ${tag}] ${label}${message ? ` — ${message}` : ""}`;

  if (status === "failed") {
    console.error(line);
  } else {
    console.log(line);
  }
}

// ─── Client-side helpers ─────────────────────────────────────────────────────

/**
 * Format a PipelineFailure into a short user-facing string.
 */
export function formatPipelineError(f: PipelineFailure): string {
  return `Step ${f.stepNumber} failed — ${f.stepLabel}: ${f.reason}`;
}

/**
 * Try to extract a PipelineFailure from an API JSON response body.
 * Returns null if the response doesn't carry pipeline info.
 */
export function extractPipelineFailure(
  body: Record<string, unknown>,
): PipelineFailure | null {
  if (body && typeof body === "object" && body.pipelineFailure) {
    return body.pipelineFailure as PipelineFailure;
  }
  return null;
}
