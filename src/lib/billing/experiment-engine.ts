/**
 * =============================================================================
 * EXPERIMENT ENGINE — Assignment, lifecycle, and guardrail enforcement
 * =============================================================================
 *
 * Responsibilities:
 *
 *   ASSIGNMENT       Deterministic hash-based bucketing (user+experiment→variant).
 *                    Same user always gets the same variant. No database required.
 *
 *   MUTUAL EXCLUSION Experiments in the same exclusion group are never active
 *                    simultaneously for the same user.
 *
 *   LIFECYCLE        draft → running → paused/completed/killed.
 *                    Guardrails auto-pause. Manual stop always available.
 *
 *   GUARDRAILS       After each metrics computation, evaluate guardrails.
 *                    If any fail, pause the experiment and record why.
 *
 *   OVERRIDE         Admins can force a user into a specific variant
 *                    (for testing, support escalations, etc.).
 *
 * =============================================================================
 */

import type {
  Experiment,
  ExperimentId,
  VariantId,
  ExperimentAssignment,
  ExperimentGuardrails,
  ExperimentStatus,
  StopReason,
  TargetAudience,
  VariantMetrics,
  GuardrailCheck,
} from "./experiment-types";

import type { PlanId } from "./plans";

// =============================================================================
// DETERMINISTIC HASHING
// =============================================================================

/**
 * Hash a string to a bucket number [0, 9999].
 *
 * Uses MurmurHash3-inspired 32-bit mixing for uniform distribution.
 * Deterministic: same input always produces the same bucket.
 */
export function hashToBucket(input: string): number {
  let h = 0x811c9dc5; // FNV offset basis

  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 0x01000193); // FNV prime
  }

  // Finalize
  h ^= h >>> 16;
  h = Math.imul(h, 0x85ebca6b);
  h ^= h >>> 13;
  h = Math.imul(h, 0xc2b2ae35);
  h ^= h >>> 16;

  return Math.abs(h) % 10000;
}

/**
 * Assign a bucket to a variant based on weighted ranges.
 *
 * E.g., for weights [50, 30, 20], the ranges are:
 *   variant 0: buckets  0–4999  (50%)
 *   variant 1: buckets  5000–7999 (30%)
 *   variant 2: buckets  8000–9999 (20%)
 */
export function bucketToVariant(
  bucket: number,
  variants: Array<{ id: VariantId; weight: number }>,
): VariantId {
  let cumulative = 0;
  const totalWeight = variants.reduce((sum, v) => sum + v.weight, 0);

  for (const variant of variants) {
    const threshold = Math.round((cumulative + variant.weight) / totalWeight * 10000);
    if (bucket < threshold) {
      return variant.id;
    }
    cumulative += variant.weight;
  }

  // Fallback to last variant (should never happen with valid weights)
  return variants[variants.length - 1].id;
}

// =============================================================================
// EXPERIMENT REGISTRY
// =============================================================================

/**
 * In-memory experiment registry.
 *
 * In production, this would be backed by a database (Prisma) or a
 * feature flag service (LaunchDarkly, PostHog feature flags, etc.).
 * The engine is designed to work with any persistence backend.
 */
export class ExperimentRegistry {
  private experiments = new Map<ExperimentId, Experiment>();
  private overrides = new Map<string, Map<ExperimentId, VariantId>>();

  // ── Registration ──────────────────────────────────────────────────

  /**
   * Register an experiment. Validates invariants.
   */
  register(experiment: Experiment): void {
    this.validateExperiment(experiment);
    this.experiments.set(experiment.id, experiment);
  }

  /**
   * Get an experiment by ID.
   */
  get(id: ExperimentId): Experiment | null {
    return this.experiments.get(id) ?? null;
  }

  /**
   * List all experiments, optionally filtered.
   */
  list(filter?: { status?: ExperimentStatus; surface?: string }): Experiment[] {
    let result = Array.from(this.experiments.values());
    if (filter?.status) {
      result = result.filter((e) => e.status === filter.status);
    }
    if (filter?.surface) {
      result = result.filter((e) => e.surface === filter.surface);
    }
    return result;
  }

  /**
   * Get all running experiments.
   */
  getRunning(): Experiment[] {
    return this.list({ status: "running" });
  }

  // ── Lifecycle ─────────────────────────────────────────────────────

  /**
   * Start an experiment (draft → running).
   */
  start(id: ExperimentId): void {
    const exp = this.requireExperiment(id);
    if (exp.status !== "draft") {
      throw new Error(`Cannot start experiment ${id}: status is ${exp.status}`);
    }

    // Check mutual exclusion: no other running experiment in same group
    if (exp.exclusionGroup) {
      const conflicting = this.getRunning().find(
        (e) => e.id !== id && e.exclusionGroup === exp.exclusionGroup,
      );
      if (conflicting) {
        throw new Error(
          `Cannot start ${id}: experiment ${conflicting.id} is running ` +
          `in the same exclusion group "${exp.exclusionGroup}"`,
        );
      }
    }

    exp.status = "running";
    exp.startedAt = new Date();
  }

  /**
   * Pause an experiment (running → paused).
   */
  pause(id: ExperimentId, reason: StopReason): void {
    const exp = this.requireExperiment(id);
    if (exp.status !== "running") {
      throw new Error(`Cannot pause experiment ${id}: status is ${exp.status}`);
    }
    exp.status = "paused";
    exp.stoppedAt = new Date();
    exp.stopReason = reason;
  }

  /**
   * Resume a paused experiment.
   */
  resume(id: ExperimentId): void {
    const exp = this.requireExperiment(id);
    if (exp.status !== "paused") {
      throw new Error(`Cannot resume experiment ${id}: status is ${exp.status}`);
    }
    exp.status = "running";
    exp.stoppedAt = null;
    exp.stopReason = null;
  }

  /**
   * Complete an experiment (running → completed).
   */
  complete(id: ExperimentId, reason: StopReason = "reached_significance"): void {
    const exp = this.requireExperiment(id);
    if (exp.status !== "running" && exp.status !== "paused") {
      throw new Error(`Cannot complete experiment ${id}: status is ${exp.status}`);
    }
    exp.status = "completed";
    exp.stoppedAt = new Date();
    exp.stopReason = reason;
  }

  /**
   * Kill an experiment (any status → killed).
   */
  kill(id: ExperimentId, reason: StopReason): void {
    const exp = this.requireExperiment(id);
    exp.status = "killed";
    exp.stoppedAt = new Date();
    exp.stopReason = reason;
  }

  // ── Assignment ────────────────────────────────────────────────────

  /**
   * Assign a user to a variant in a specific experiment.
   *
   * Returns null if:
   *   - Experiment is not running
   *   - User is not in the target audience
   *   - User is excluded by mutual exclusion
   *   - Exposure cap is reached
   */
  assign(
    experimentId: ExperimentId,
    userId: string,
    userContext?: {
      plan?: PlanId;
      signedUpAt?: Date;
      toursCompleted?: number;
      country?: string;
    },
  ): ExperimentAssignment | null {
    const exp = this.experiments.get(experimentId);
    if (!exp || exp.status !== "running") return null;

    // Check override
    const override = this.overrides.get(userId)?.get(experimentId);
    if (override) {
      const variant = exp.variants.find((v) => v.id === override);
      if (variant) {
        return {
          experimentId,
          variantId: variant.id,
          config: variant.config as Record<string, unknown>,
          isControl: variant.isControl,
          assignedAt: new Date(),
          bucket: -1, // Override — no bucket
        };
      }
    }

    // Check targeting
    if (exp.targetAudience && !this.matchesAudience(exp.targetAudience, userContext)) {
      return null;
    }

    // Check mutual exclusion (user may already be assigned to another exp in group)
    if (exp.exclusionGroup) {
      const otherRunning = this.getRunning().filter(
        (e) => e.id !== experimentId && e.exclusionGroup === exp.exclusionGroup,
      );
      for (const other of otherRunning) {
        const otherBucket = hashToBucket(`${userId}:${other.id}`);
        const otherVariant = bucketToVariant(otherBucket, other.variants);
        const otherV = other.variants.find((v) => v.id === otherVariant);
        if (otherV && !otherV.isControl) {
          // User is in a treatment group of another exclusive experiment
          return null;
        }
      }
    }

    // Deterministic assignment
    const bucket = hashToBucket(`${userId}:${experimentId}`);
    const variantId = bucketToVariant(bucket, exp.variants);
    const variant = exp.variants.find((v) => v.id === variantId)!;

    return {
      experimentId,
      variantId: variant.id,
      config: variant.config as Record<string, unknown>,
      isControl: variant.isControl,
      assignedAt: new Date(),
      bucket,
    };
  }

  /**
   * Get all experiment assignments for a user across all running experiments.
   */
  assignAll(
    userId: string,
    userContext?: {
      plan?: PlanId;
      signedUpAt?: Date;
      toursCompleted?: number;
      country?: string;
    },
  ): ExperimentAssignment[] {
    const assignments: ExperimentAssignment[] = [];

    for (const exp of this.getRunning()) {
      const assignment = this.assign(exp.id, userId, userContext);
      if (assignment) {
        assignments.push(assignment);
      }
    }

    return assignments;
  }

  // ── Overrides ─────────────────────────────────────────────────────

  /**
   * Force a user into a specific variant (for testing/support).
   */
  setOverride(userId: string, experimentId: ExperimentId, variantId: VariantId): void {
    if (!this.overrides.has(userId)) {
      this.overrides.set(userId, new Map());
    }
    this.overrides.get(userId)!.set(experimentId, variantId);
  }

  /**
   * Remove a user's override.
   */
  clearOverride(userId: string, experimentId: ExperimentId): void {
    this.overrides.get(userId)?.delete(experimentId);
  }

  /**
   * Clear all overrides.
   */
  clearAllOverrides(): void {
    this.overrides.clear();
  }

  // ── Guardrail Evaluation ──────────────────────────────────────────

  /**
   * Evaluate guardrails for a running experiment given current metrics.
   *
   * Returns a check result indicating whether the experiment should
   * continue, pause, or be killed.
   */
  evaluateGuardrails(
    experimentId: ExperimentId,
    controlMetrics: VariantMetrics,
    treatmentMetrics: VariantMetrics,
  ): GuardrailCheck {
    const exp = this.requireExperiment(experimentId);
    const g = exp.guardrails;
    const checks: GuardrailCheck["checks"] = [];

    // Skip if sample size is too small
    if (treatmentMetrics.sampleSize < g.minSampleSize) {
      return {
        allPass: true,
        checks: [{
          name: "min_sample_size",
          passed: true,
          threshold: g.minSampleSize,
          actual: treatmentMetrics.sampleSize,
          message: `Sample size ${treatmentMetrics.sampleSize} < min ${g.minSampleSize} — too early to evaluate`,
        }],
        action: "continue",
      };
    }

    // Check ARPU floor
    if (g.minArpuCents !== undefined) {
      const passed = treatmentMetrics.arpuCents >= g.minArpuCents;
      checks.push({
        name: "min_arpu",
        passed,
        threshold: g.minArpuCents,
        actual: treatmentMetrics.arpuCents,
        message: passed
          ? `ARPU ${treatmentMetrics.arpuCents}¢ ≥ floor ${g.minArpuCents}¢`
          : `ARPU ${treatmentMetrics.arpuCents}¢ < floor ${g.minArpuCents}¢ — GUARDRAIL BREACHED`,
      });
    }

    // Check conversion drop
    if (g.maxConversionDropPct !== undefined) {
      const dropPct = (controlMetrics.conversionRate - treatmentMetrics.conversionRate) * 100;
      const passed = dropPct <= g.maxConversionDropPct;
      checks.push({
        name: "max_conversion_drop",
        passed,
        threshold: g.maxConversionDropPct,
        actual: dropPct,
        message: passed
          ? `Conversion drop ${dropPct.toFixed(1)}pp ≤ max ${g.maxConversionDropPct}pp`
          : `Conversion drop ${dropPct.toFixed(1)}pp > max ${g.maxConversionDropPct}pp — GUARDRAIL BREACHED`,
      });
    }

    // Check day-7 retention floor
    if (g.minRetentionDay7Pct !== undefined) {
      const retPct = treatmentMetrics.retentionDay7 * 100;
      const passed = retPct >= g.minRetentionDay7Pct;
      checks.push({
        name: "min_retention_d7",
        passed,
        threshold: g.minRetentionDay7Pct,
        actual: retPct,
        message: passed
          ? `D7 retention ${retPct.toFixed(1)}% ≥ floor ${g.minRetentionDay7Pct}%`
          : `D7 retention ${retPct.toFixed(1)}% < floor ${g.minRetentionDay7Pct}% — GUARDRAIL BREACHED`,
      });
    }

    // Check day-30 retention floor
    if (g.minRetentionDay30Pct !== undefined) {
      const retPct = treatmentMetrics.retentionDay30 * 100;
      const passed = retPct >= g.minRetentionDay30Pct;
      checks.push({
        name: "min_retention_d30",
        passed,
        threshold: g.minRetentionDay30Pct,
        actual: retPct,
        message: passed
          ? `D30 retention ${retPct.toFixed(1)}% ≥ floor ${g.minRetentionDay30Pct}%`
          : `D30 retention ${retPct.toFixed(1)}% < floor ${g.minRetentionDay30Pct}% — GUARDRAIL BREACHED`,
      });
    }

    // Check churn increase
    if (g.maxChurnIncreasePct !== undefined) {
      const churnIncrease = (treatmentMetrics.churnRate - controlMetrics.churnRate) * 100;
      const passed = churnIncrease <= g.maxChurnIncreasePct;
      checks.push({
        name: "max_churn_increase",
        passed,
        threshold: g.maxChurnIncreasePct,
        actual: churnIncrease,
        message: passed
          ? `Churn increase ${churnIncrease.toFixed(1)}pp ≤ max ${g.maxChurnIncreasePct}pp`
          : `Churn increase ${churnIncrease.toFixed(1)}pp > max ${g.maxChurnIncreasePct}pp — GUARDRAIL BREACHED`,
      });
    }

    // Check max duration
    if (g.maxDurationDays !== null && exp.startedAt) {
      const daysSinceStart = (Date.now() - exp.startedAt.getTime()) / (24 * 60 * 60 * 1000);
      const passed = daysSinceStart <= g.maxDurationDays;
      checks.push({
        name: "max_duration",
        passed,
        threshold: g.maxDurationDays,
        actual: Math.round(daysSinceStart),
        message: passed
          ? `Running for ${Math.round(daysSinceStart)}d ≤ max ${g.maxDurationDays}d`
          : `Running for ${Math.round(daysSinceStart)}d > max ${g.maxDurationDays}d — TIME LIMIT REACHED`,
      });
    }

    const allPass = checks.every((c) => c.passed);

    // Determine action
    let action: GuardrailCheck["action"] = "continue";
    if (!allPass) {
      // Revenue/conversion breaches → kill. Others → pause.
      const criticalFail = checks.some(
        (c) => !c.passed && (c.name === "min_arpu" || c.name === "max_conversion_drop"),
      );
      action = criticalFail ? "kill" : "pause";
    }

    return { allPass, checks, action };
  }

  /**
   * Auto-enforce guardrails: evaluate and apply action if needed.
   */
  enforceGuardrails(
    experimentId: ExperimentId,
    controlMetrics: VariantMetrics,
    treatmentMetrics: VariantMetrics,
  ): GuardrailCheck {
    const check = this.evaluateGuardrails(experimentId, controlMetrics, treatmentMetrics);

    if (check.action === "pause") {
      const failedName = check.checks.find((c) => !c.passed)?.name ?? "unknown";
      this.pause(experimentId, `guardrail_${failedName}` as StopReason);
    } else if (check.action === "kill") {
      const failedName = check.checks.find((c) => !c.passed)?.name ?? "unknown";
      this.kill(experimentId, `guardrail_${failedName}` as StopReason);
    }

    return check;
  }

  // ── Internal ──────────────────────────────────────────────────────

  private requireExperiment(id: ExperimentId): Experiment {
    const exp = this.experiments.get(id);
    if (!exp) throw new Error(`Experiment not found: ${id}`);
    return exp;
  }

  private validateExperiment(exp: Experiment): void {
    if (!exp.id) throw new Error("Experiment must have an id");
    if (!exp.variants.length) throw new Error("Experiment must have at least one variant");

    // Exactly one control
    const controls = exp.variants.filter((v) => v.isControl);
    if (controls.length !== 1) {
      throw new Error(`Experiment ${exp.id} must have exactly one control variant, found ${controls.length}`);
    }

    // Weights sum to 100
    const totalWeight = exp.variants.reduce((sum, v) => sum + v.weight, 0);
    if (totalWeight !== 100) {
      throw new Error(`Experiment ${exp.id}: variant weights sum to ${totalWeight}, must be 100`);
    }

    // Unique variant IDs
    const ids = new Set(exp.variants.map((v) => v.id));
    if (ids.size !== exp.variants.length) {
      throw new Error(`Experiment ${exp.id}: duplicate variant IDs`);
    }
  }

  private matchesAudience(
    audience: TargetAudience,
    ctx?: { plan?: PlanId; signedUpAt?: Date; toursCompleted?: number; country?: string },
  ): boolean {
    if (!ctx) return true; // No context = can't filter

    if (audience.plans && ctx.plan && !audience.plans.includes(ctx.plan)) {
      return false;
    }

    if (audience.signedUpAfter && ctx.signedUpAt && ctx.signedUpAt < audience.signedUpAfter) {
      return false;
    }

    if (audience.signedUpBefore && ctx.signedUpAt && ctx.signedUpAt > audience.signedUpBefore) {
      return false;
    }

    if (audience.minToursCompleted !== undefined && ctx.toursCompleted !== undefined) {
      if (ctx.toursCompleted < audience.minToursCompleted) {
        return false;
      }
    }

    if (audience.countries && ctx.country && !audience.countries.includes(ctx.country)) {
      return false;
    }

    return true;
  }
}

// =============================================================================
// SINGLETON
// =============================================================================

let registry: ExperimentRegistry | null = null;

export function getExperimentRegistry(): ExperimentRegistry {
  if (!registry) {
    registry = new ExperimentRegistry();
  }
  return registry;
}
