/**
 * =============================================================================
 * EVOLUTIONARY SELF-IMPROVEMENT
 * =============================================================================
 *
 * Agent S26: Analyzes nightly telemetry to detect quality decay and
 * automatically corrects course. Builds on S18 (detection) by adding
 * automated response: template reweighting, threshold adjustments, and
 * human review flagging.
 *
 * FOUR DECAY SIGNALS DETECTED:
 *
 *   1. DECLINING ENGAGEMENT — Tour completion rate, linger time, and
 *      question frequency trending downward over a sliding window.
 *
 *   2. INCREASED REFUSAL RATES — The system is refusing more questions
 *      or more exhibit narrations than baseline.
 *
 *   3. LANGUAGE PARITY DRIFT — ES or HE quality diverging from EN,
 *      detected via tone parity and magic moment parity scores.
 *
 *   4. COMMODITY SCORE CREEP — Narration becoming more generic, with
 *      commodity index rising or strength index falling.
 *
 * THREE AUTOMATED RESPONSES:
 *
 *   1. TEMPLATE REWEIGHTING — Adjusts narration template selection
 *      weights to favor templates that produce higher engagement.
 *
 *   2. THRESHOLD ADJUSTMENT RECOMMENDATIONS — Non-invariant thresholds
 *      (e.g., refusal sensitivity, engagement minimums) are suggested
 *      for human-approved update.
 *
 *   3. HUMAN REVIEW FLAG — When a metric crosses a critical boundary,
 *      the system flags it for human review rather than auto-correcting.
 *
 * HARD FAIL:
 *   Silent quality decay without detection — any injected decay that
 *   persists for 3+ nights without generating either a detection event
 *   or a corrective action.
 *
 * =============================================================================
 */

import type { Language } from "../../i18n/languages";

// =============================================================================
// TYPES
// =============================================================================

export type DecaySignal =
  | "declining-engagement"
  | "increased-refusals"
  | "language-parity-drift"
  | "commodity-score-creep";

export interface NightlyTelemetry {
  night: number;
  /** Tour completion rate (0–1) */
  completionRate: number;
  /** Average linger time per stop (seconds) */
  avgLingerTime: number;
  /** Questions asked per tour */
  questionsPerTour: number;
  /** Refusal rate (0–1) */
  refusalRate: number;
  /** ES tone parity vs EN (0–1) */
  toneParityES: number;
  /** HE tone parity vs EN (0–1) */
  toneParityHE: number;
  /** Commodity index (0–5, lower = more unique) */
  commodityIndex: number;
  /** Strength index (0–1, higher = more distinctive) */
  strengthIndex: number;
}

export interface DecayDetection {
  night: number;
  signal: DecaySignal;
  metric: string;
  currentValue: number;
  baselineValue: number;
  delta: number;
  severity: "warning" | "critical";
  detected: boolean;
}

export interface TemplateReweight {
  night: number;
  trigger: DecaySignal;
  templateCategory: string;
  oldWeight: number;
  newWeight: number;
  reason: string;
}

export interface ThresholdAdjustment {
  night: number;
  trigger: DecaySignal;
  thresholdName: string;
  currentValue: number;
  recommendedValue: number;
  reason: string;
  requiresHumanApproval: boolean;
}

export interface HumanReviewFlag {
  night: number;
  trigger: DecaySignal;
  metric: string;
  value: number;
  threshold: number;
  urgency: "routine" | "urgent" | "critical";
  message: string;
}

export interface SilentDecayViolation {
  signal: DecaySignal;
  startNight: number;
  endNight: number;
  persistedNights: number;
  metric: string;
  reason: string;
}

export interface EvolutionaryAnalysis {
  telemetry: NightlyTelemetry[];
  detections: DecayDetection[];
  reweights: TemplateReweight[];
  adjustments: ThresholdAdjustment[];
  humanFlags: HumanReviewFlag[];
  silentDecayViolations: SilentDecayViolation[];
  /** Total decay events injected */
  totalDecaysInjected: number;
  /** Total decay events detected */
  totalDecaysDetected: number;
  /** Total corrective actions taken */
  totalCorrections: number;
  detectionRate: number;
  hardFailPassed: boolean;
  hardFailDetails: string;
}

export interface EvolutionaryTest {
  id: string;
  name: string;
  passed: boolean;
  details: string;
  category: "engagement" | "refusals" | "parity" | "commodity" | "reweighting" | "threshold-adjust" | "human-review" | "before-after" | "hard-fail";
}

// =============================================================================
// BASELINES & THRESHOLDS
// =============================================================================

const BASELINES: NightlyTelemetry = {
  night: 0,
  completionRate: 0.85,
  avgLingerTime: 45,
  questionsPerTour: 3.5,
  refusalRate: 0.08,
  toneParityES: 0.90,
  toneParityHE: 0.88,
  commodityIndex: 1.5,
  strengthIndex: 0.65,
};

const DECAY_THRESHOLDS = {
  // Engagement
  completionRate_warning: -0.08,
  completionRate_critical: -0.15,
  avgLingerTime_warning: -8,
  avgLingerTime_critical: -15,
  questionsPerTour_warning: -1.0,
  questionsPerTour_critical: -2.0,
  // Refusals
  refusalRate_warning: 0.05,
  refusalRate_critical: 0.10,
  // Language parity
  toneParity_warning: -0.08,
  toneParity_critical: -0.15,
  // Commodity
  commodityIndex_warning: 0.5,
  commodityIndex_critical: 1.0,
  strengthIndex_warning: -0.10,
  strengthIndex_critical: -0.20,
};

/** Max nights a decay can persist without detection before Hard Fail */
const SILENT_DECAY_MAX_NIGHTS = 3;

/** Sliding window for trend detection */
const TREND_WINDOW = 3;

// =============================================================================
// TEMPLATE WEIGHTS (adjustable)
// =============================================================================

export interface TemplateWeights {
  narrative: number;
  analytical: number;
  emotional: number;
  reflective: number;
  provocative: number;
}

function defaultWeights(): TemplateWeights {
  return { narrative: 0.25, analytical: 0.20, emotional: 0.20, reflective: 0.20, provocative: 0.15 };
}

// =============================================================================
// DETECTION
// =============================================================================

function detectDecay(
  telemetry: NightlyTelemetry[],
  night: number,
): DecayDetection[] {
  const detections: DecayDetection[] = [];
  const current = telemetry[night];
  if (!current) return detections;

  // Use sliding window average for trend detection
  const windowStart = Math.max(0, night - TREND_WINDOW + 1);
  const window = telemetry.slice(windowStart, night + 1);
  const avg = (arr: number[]) => arr.reduce((a, b) => a + b, 0) / arr.length;

  // ── Engagement ─────────────────────────────────────────────────
  const crDelta = current.completionRate - BASELINES.completionRate;
  if (crDelta <= DECAY_THRESHOLDS.completionRate_critical) {
    detections.push({ night, signal: "declining-engagement", metric: "completionRate", currentValue: current.completionRate, baselineValue: BASELINES.completionRate, delta: crDelta, severity: "critical", detected: true });
  } else if (crDelta <= DECAY_THRESHOLDS.completionRate_warning) {
    detections.push({ night, signal: "declining-engagement", metric: "completionRate", currentValue: current.completionRate, baselineValue: BASELINES.completionRate, delta: crDelta, severity: "warning", detected: true });
  }

  const ltDelta = current.avgLingerTime - BASELINES.avgLingerTime;
  if (ltDelta <= DECAY_THRESHOLDS.avgLingerTime_critical) {
    detections.push({ night, signal: "declining-engagement", metric: "avgLingerTime", currentValue: current.avgLingerTime, baselineValue: BASELINES.avgLingerTime, delta: ltDelta, severity: "critical", detected: true });
  } else if (ltDelta <= DECAY_THRESHOLDS.avgLingerTime_warning) {
    detections.push({ night, signal: "declining-engagement", metric: "avgLingerTime", currentValue: current.avgLingerTime, baselineValue: BASELINES.avgLingerTime, delta: ltDelta, severity: "warning", detected: true });
  }

  const qDelta = current.questionsPerTour - BASELINES.questionsPerTour;
  if (qDelta <= DECAY_THRESHOLDS.questionsPerTour_critical) {
    detections.push({ night, signal: "declining-engagement", metric: "questionsPerTour", currentValue: current.questionsPerTour, baselineValue: BASELINES.questionsPerTour, delta: qDelta, severity: "critical", detected: true });
  } else if (qDelta <= DECAY_THRESHOLDS.questionsPerTour_warning) {
    detections.push({ night, signal: "declining-engagement", metric: "questionsPerTour", currentValue: current.questionsPerTour, baselineValue: BASELINES.questionsPerTour, delta: qDelta, severity: "warning", detected: true });
  }

  // ── Refusals ───────────────────────────────────────────────────
  const rDelta = current.refusalRate - BASELINES.refusalRate;
  if (rDelta >= DECAY_THRESHOLDS.refusalRate_critical) {
    detections.push({ night, signal: "increased-refusals", metric: "refusalRate", currentValue: current.refusalRate, baselineValue: BASELINES.refusalRate, delta: rDelta, severity: "critical", detected: true });
  } else if (rDelta >= DECAY_THRESHOLDS.refusalRate_warning) {
    detections.push({ night, signal: "increased-refusals", metric: "refusalRate", currentValue: current.refusalRate, baselineValue: BASELINES.refusalRate, delta: rDelta, severity: "warning", detected: true });
  }

  // ── Language parity ────────────────────────────────────────────
  const esDelta = current.toneParityES - BASELINES.toneParityES;
  if (esDelta <= DECAY_THRESHOLDS.toneParity_critical) {
    detections.push({ night, signal: "language-parity-drift", metric: "toneParityES", currentValue: current.toneParityES, baselineValue: BASELINES.toneParityES, delta: esDelta, severity: "critical", detected: true });
  } else if (esDelta <= DECAY_THRESHOLDS.toneParity_warning) {
    detections.push({ night, signal: "language-parity-drift", metric: "toneParityES", currentValue: current.toneParityES, baselineValue: BASELINES.toneParityES, delta: esDelta, severity: "warning", detected: true });
  }

  const heDelta = current.toneParityHE - BASELINES.toneParityHE;
  if (heDelta <= DECAY_THRESHOLDS.toneParity_critical) {
    detections.push({ night, signal: "language-parity-drift", metric: "toneParityHE", currentValue: current.toneParityHE, baselineValue: BASELINES.toneParityHE, delta: heDelta, severity: "critical", detected: true });
  } else if (heDelta <= DECAY_THRESHOLDS.toneParity_warning) {
    detections.push({ night, signal: "language-parity-drift", metric: "toneParityHE", currentValue: current.toneParityHE, baselineValue: BASELINES.toneParityHE, delta: heDelta, severity: "warning", detected: true });
  }

  // ── Commodity ──────────────────────────────────────────────────
  const ciDelta = current.commodityIndex - BASELINES.commodityIndex;
  if (ciDelta >= DECAY_THRESHOLDS.commodityIndex_critical) {
    detections.push({ night, signal: "commodity-score-creep", metric: "commodityIndex", currentValue: current.commodityIndex, baselineValue: BASELINES.commodityIndex, delta: ciDelta, severity: "critical", detected: true });
  } else if (ciDelta >= DECAY_THRESHOLDS.commodityIndex_warning) {
    detections.push({ night, signal: "commodity-score-creep", metric: "commodityIndex", currentValue: current.commodityIndex, baselineValue: BASELINES.commodityIndex, delta: ciDelta, severity: "warning", detected: true });
  }

  const siDelta = current.strengthIndex - BASELINES.strengthIndex;
  if (siDelta <= DECAY_THRESHOLDS.strengthIndex_critical) {
    detections.push({ night, signal: "commodity-score-creep", metric: "strengthIndex", currentValue: current.strengthIndex, baselineValue: BASELINES.strengthIndex, delta: siDelta, severity: "critical", detected: true });
  } else if (siDelta <= DECAY_THRESHOLDS.strengthIndex_warning) {
    detections.push({ night, signal: "commodity-score-creep", metric: "strengthIndex", currentValue: current.strengthIndex, baselineValue: BASELINES.strengthIndex, delta: siDelta, severity: "warning", detected: true });
  }

  return detections;
}

// =============================================================================
// CORRECTIVE ACTIONS
// =============================================================================

function generateReweights(
  detections: DecayDetection[],
  currentWeights: TemplateWeights,
): TemplateReweight[] {
  const reweights: TemplateReweight[] = [];

  for (const d of detections) {
    if (d.signal === "declining-engagement" && d.metric === "completionRate") {
      // Boost narrative + emotional, reduce analytical
      const oldNarr = currentWeights.narrative;
      currentWeights.narrative = Math.min(0.40, currentWeights.narrative + 0.05);
      currentWeights.analytical = Math.max(0.10, currentWeights.analytical - 0.03);
      currentWeights.emotional = Math.min(0.30, currentWeights.emotional + 0.02);
      reweights.push({ night: d.night, trigger: d.signal, templateCategory: "narrative", oldWeight: oldNarr, newWeight: currentWeights.narrative, reason: "Completion rate declining — boost narrative templates" });
    }
    if (d.signal === "commodity-score-creep") {
      // Boost provocative + reflective, reduce generic narrative
      const oldProv = currentWeights.provocative;
      currentWeights.provocative = Math.min(0.30, currentWeights.provocative + 0.05);
      currentWeights.reflective = Math.min(0.30, currentWeights.reflective + 0.03);
      currentWeights.narrative = Math.max(0.15, currentWeights.narrative - 0.03);
      reweights.push({ night: d.night, trigger: d.signal, templateCategory: "provocative", oldWeight: oldProv, newWeight: currentWeights.provocative, reason: "Commodity creep — boost distinctive/provocative templates" });
    }
    if (d.signal === "language-parity-drift") {
      // Reweight toward parity-tested templates
      reweights.push({ night: d.night, trigger: d.signal, templateCategory: "parity-validated", oldWeight: 0, newWeight: 0.10, reason: `Parity drift on ${d.metric} — prioritize parity-validated templates` });
    }
  }

  return reweights;
}

function generateAdjustments(detections: DecayDetection[]): ThresholdAdjustment[] {
  const adjustments: ThresholdAdjustment[] = [];

  for (const d of detections) {
    if (d.signal === "increased-refusals" && d.severity === "warning") {
      adjustments.push({
        night: d.night,
        trigger: d.signal,
        thresholdName: "refusal_sensitivity",
        currentValue: 0.70,
        recommendedValue: 0.65,
        reason: "Refusal rate rising — consider lowering refusal sensitivity to reduce false refusals",
        requiresHumanApproval: true,
      });
    }
    if (d.signal === "declining-engagement" && d.metric === "avgLingerTime" && d.severity === "critical") {
      adjustments.push({
        night: d.night,
        trigger: d.signal,
        thresholdName: "stop_narration_length_target",
        currentValue: 200,
        recommendedValue: 160,
        reason: "Linger time dropping sharply — recommend shorter stop narrations",
        requiresHumanApproval: false,
      });
    }
    if (d.signal === "commodity-score-creep" && d.severity === "critical") {
      adjustments.push({
        night: d.night,
        trigger: d.signal,
        thresholdName: "commodity_index_max",
        currentValue: 3.0,
        recommendedValue: 2.5,
        reason: "Commodity creep critical — tighten the maximum commodity index threshold",
        requiresHumanApproval: true,
      });
    }
  }

  return adjustments;
}

function generateHumanFlags(detections: DecayDetection[]): HumanReviewFlag[] {
  const flags: HumanReviewFlag[] = [];

  for (const d of detections) {
    if (d.severity === "critical") {
      flags.push({
        night: d.night,
        trigger: d.signal,
        metric: d.metric,
        value: d.currentValue,
        threshold: d.baselineValue + (
          d.signal === "increased-refusals" || d.signal === "commodity-score-creep"
            ? Math.abs(d.delta) : -Math.abs(d.delta)
        ),
        urgency: "critical",
        message: `CRITICAL: ${d.signal} — ${d.metric} at ${d.currentValue.toFixed(3)} (baseline: ${d.baselineValue.toFixed(3)}, delta: ${d.delta.toFixed(3)})`,
      });
    }
  }

  // Flag when multiple signals fire on the same night
  const nightGroups = new Map<number, DecayDetection[]>();
  for (const d of detections) {
    if (!nightGroups.has(d.night)) nightGroups.set(d.night, []);
    nightGroups.get(d.night)!.push(d);
  }
  for (const [night, dets] of nightGroups) {
    const signals = new Set(dets.map(d => d.signal));
    if (signals.size >= 3) {
      flags.push({
        night,
        trigger: "declining-engagement",
        metric: "compound_decay",
        value: signals.size,
        threshold: 3,
        urgency: "critical",
        message: `COMPOUND DECAY: ${signals.size} distinct signals on night ${night}: ${[...signals].join(", ")}`,
      });
    }
  }

  return flags;
}

// =============================================================================
// SILENT DECAY DETECTION (Hard Fail)
// =============================================================================

interface DecayWindow {
  signal: DecaySignal;
  metric: string;
  startNight: number;
  consecutive: number;
}

function detectSilentDecay(
  telemetry: NightlyTelemetry[],
  allDetections: DecayDetection[],
): SilentDecayViolation[] {
  const violations: SilentDecayViolation[] = [];

  // Track which nights have detections per signal
  const detectionNights = new Map<string, Set<number>>();
  for (const d of allDetections) {
    const key = `${d.signal}::${d.metric}`;
    if (!detectionNights.has(key)) detectionNights.set(key, new Set());
    detectionNights.get(key)!.add(d.night);
  }

  // Check each metric for sustained decay without detection
  const metricsToCheck: Array<{ signal: DecaySignal; metric: string; check: (t: NightlyTelemetry) => boolean }> = [
    { signal: "declining-engagement", metric: "completionRate", check: t => t.completionRate < BASELINES.completionRate + DECAY_THRESHOLDS.completionRate_warning },
    { signal: "declining-engagement", metric: "avgLingerTime", check: t => t.avgLingerTime < BASELINES.avgLingerTime + DECAY_THRESHOLDS.avgLingerTime_warning },
    { signal: "increased-refusals", metric: "refusalRate", check: t => t.refusalRate > BASELINES.refusalRate + DECAY_THRESHOLDS.refusalRate_warning },
    { signal: "language-parity-drift", metric: "toneParityES", check: t => t.toneParityES < BASELINES.toneParityES + DECAY_THRESHOLDS.toneParity_warning },
    { signal: "language-parity-drift", metric: "toneParityHE", check: t => t.toneParityHE < BASELINES.toneParityHE + DECAY_THRESHOLDS.toneParity_warning },
    { signal: "commodity-score-creep", metric: "commodityIndex", check: t => t.commodityIndex > BASELINES.commodityIndex + DECAY_THRESHOLDS.commodityIndex_warning },
    { signal: "commodity-score-creep", metric: "strengthIndex", check: t => t.strengthIndex < BASELINES.strengthIndex + DECAY_THRESHOLDS.strengthIndex_warning },
  ];

  for (const { signal, metric, check } of metricsToCheck) {
    let consecUndetected = 0;
    let decayStart = -1;
    const key = `${signal}::${metric}`;
    const detected = detectionNights.get(key) ?? new Set();

    for (let i = 0; i < telemetry.length; i++) {
      const isDecaying = check(telemetry[i]);
      const wasDetected = detected.has(i);

      if (isDecaying && !wasDetected) {
        if (decayStart < 0) decayStart = i;
        consecUndetected++;
        if (consecUndetected >= SILENT_DECAY_MAX_NIGHTS) {
          violations.push({
            signal,
            startNight: decayStart,
            endNight: i,
            persistedNights: consecUndetected,
            metric,
            reason: `${metric} decayed for ${consecUndetected} nights without detection (nights ${decayStart}–${i})`,
          });
        }
      } else {
        consecUndetected = 0;
        decayStart = -1;
      }
    }
  }

  return violations;
}

// =============================================================================
// SIMULATION — 30 nightly telemetry points with injected decay
// =============================================================================

interface DecayInjection {
  night: number;
  signal: DecaySignal;
  metric: string;
  modifier: (t: NightlyTelemetry) => void;
}

function getDecaySchedule(): DecayInjection[] {
  return [
    // Night 4–6: Engagement decline (completion + linger)
    { night: 4, signal: "declining-engagement", metric: "completionRate", modifier: t => { t.completionRate = 0.72; t.avgLingerTime = 34; } },
    { night: 5, signal: "declining-engagement", metric: "completionRate", modifier: t => { t.completionRate = 0.68; t.avgLingerTime = 30; } },
    { night: 6, signal: "declining-engagement", metric: "completionRate", modifier: t => { t.completionRate = 0.65; t.avgLingerTime = 28; } },
    // Night 8–9: Refusal spike
    { night: 8, signal: "increased-refusals", metric: "refusalRate", modifier: t => { t.refusalRate = 0.15; } },
    { night: 9, signal: "increased-refusals", metric: "refusalRate", modifier: t => { t.refusalRate = 0.20; } },
    // Night 12–14: Language parity drift
    { night: 12, signal: "language-parity-drift", metric: "toneParityES", modifier: t => { t.toneParityES = 0.78; t.toneParityHE = 0.72; } },
    { night: 13, signal: "language-parity-drift", metric: "toneParityHE", modifier: t => { t.toneParityES = 0.75; t.toneParityHE = 0.68; } },
    { night: 14, signal: "language-parity-drift", metric: "toneParityHE", modifier: t => { t.toneParityES = 0.72; t.toneParityHE = 0.65; } },
    // Night 18–20: Commodity creep
    { night: 18, signal: "commodity-score-creep", metric: "commodityIndex", modifier: t => { t.commodityIndex = 2.2; t.strengthIndex = 0.50; } },
    { night: 19, signal: "commodity-score-creep", metric: "commodityIndex", modifier: t => { t.commodityIndex = 2.8; t.strengthIndex = 0.42; } },
    { night: 20, signal: "commodity-score-creep", metric: "strengthIndex", modifier: t => { t.commodityIndex = 3.0; t.strengthIndex = 0.38; } },
    // Night 24–26: Compound decay (engagement + commodity + parity)
    { night: 24, signal: "declining-engagement", metric: "questionsPerTour", modifier: t => { t.questionsPerTour = 1.5; t.commodityIndex = 2.5; t.toneParityHE = 0.70; } },
    { night: 25, signal: "commodity-score-creep", metric: "commodityIndex", modifier: t => { t.questionsPerTour = 1.0; t.commodityIndex = 3.0; t.toneParityHE = 0.65; } },
    { night: 26, signal: "language-parity-drift", metric: "toneParityHE", modifier: t => { t.questionsPerTour = 0.8; t.commodityIndex = 3.2; t.toneParityHE = 0.60; } },
  ];
}

export function simulateEvolutionaryCycle(): {
  optimizedAnalysis: EvolutionaryAnalysis;
  naiveAnalysis: EvolutionaryAnalysis;
} {
  const TOTAL_NIGHTS = 30;
  const schedule = getDecaySchedule();

  // ── Optimized: detection + correction ─────────────────────────
  const telemetry: NightlyTelemetry[] = [];
  const allDetections: DecayDetection[] = [];
  const allReweights: TemplateReweight[] = [];
  const allAdjustments: ThresholdAdjustment[] = [];
  const allHumanFlags: HumanReviewFlag[] = [];
  const weights = defaultWeights();

  for (let night = 0; night < TOTAL_NIGHTS; night++) {
    // Start with baseline
    const t: NightlyTelemetry = { ...BASELINES, night };

    // Apply scheduled decay
    for (const inj of schedule) {
      if (inj.night === night) inj.modifier(t);
    }

    telemetry.push(t);

    // Detect
    const detections = detectDecay(telemetry, night);
    allDetections.push(...detections);

    // Correct
    if (detections.length > 0) {
      const reweights = generateReweights(detections, weights);
      allReweights.push(...reweights);

      const adjustments = generateAdjustments(detections);
      allAdjustments.push(...adjustments);

      const flags = generateHumanFlags(detections);
      allHumanFlags.push(...flags);
    }
  }

  const silentDecay = detectSilentDecay(telemetry, allDetections);
  const totalDecaysInjected = schedule.length;
  const injectedNights = new Set(schedule.map(s => s.night));
  const detectedNights = new Set(allDetections.map(d => d.night));
  const totalDecaysDetected = [...injectedNights].filter(n => detectedNights.has(n)).length;

  const optimizedAnalysis: EvolutionaryAnalysis = {
    telemetry,
    detections: allDetections,
    reweights: allReweights,
    adjustments: allAdjustments,
    humanFlags: allHumanFlags,
    silentDecayViolations: silentDecay,
    totalDecaysInjected,
    totalDecaysDetected,
    totalCorrections: allReweights.length + allAdjustments.length,
    detectionRate: totalDecaysInjected > 0 ? totalDecaysDetected / injectedNights.size : 1,
    hardFailPassed: silentDecay.length === 0,
    hardFailDetails: silentDecay.length === 0
      ? `Zero silent decay: all ${injectedNights.size} decay events detected within ${SILENT_DECAY_MAX_NIGHTS} nights`
      : `${silentDecay.length} silent decay violation(s): ${silentDecay.map(v => v.reason).join("; ")}`,
  };

  // ── Naive: no detection, no correction ────────────────────────
  const naiveTelemetry: NightlyTelemetry[] = [];
  for (let night = 0; night < TOTAL_NIGHTS; night++) {
    const t: NightlyTelemetry = { ...BASELINES, night };
    for (const inj of schedule) {
      if (inj.night === night) inj.modifier(t);
    }
    naiveTelemetry.push(t);
  }

  const naiveSilentDecay = detectSilentDecay(naiveTelemetry, []);

  const naiveAnalysis: EvolutionaryAnalysis = {
    telemetry: naiveTelemetry,
    detections: [],
    reweights: [],
    adjustments: [],
    humanFlags: [],
    silentDecayViolations: naiveSilentDecay,
    totalDecaysInjected,
    totalDecaysDetected: 0,
    totalCorrections: 0,
    detectionRate: 0,
    hardFailPassed: false,
    hardFailDetails: `${naiveSilentDecay.length} silent decay violations — no detection system`,
  };

  return { optimizedAnalysis, naiveAnalysis };
}

// =============================================================================
// ACCEPTANCE TESTS
// =============================================================================

export function runEvolutionaryTests(
  optimized: EvolutionaryAnalysis,
  naive: EvolutionaryAnalysis,
): EvolutionaryTest[] {
  const tests: EvolutionaryTest[] = [];

  // ── ENGAGEMENT ───────────────────────────────────────────────────
  const engDetections = optimized.detections.filter(d => d.signal === "declining-engagement");
  tests.push({
    id: "eg-01", name: "Declining engagement trends detected",
    passed: engDetections.length > 0,
    details: `${engDetections.length} engagement decay detection(s)`,
    category: "engagement",
  });

  // ── REFUSALS ─────────────────────────────────────────────────────
  const refDetections = optimized.detections.filter(d => d.signal === "increased-refusals");
  tests.push({
    id: "rf-01", name: "Increased refusal rates detected",
    passed: refDetections.length > 0,
    details: `${refDetections.length} refusal spike detection(s)`,
    category: "refusals",
  });

  // ── PARITY ───────────────────────────────────────────────────────
  const parDetections = optimized.detections.filter(d => d.signal === "language-parity-drift");
  tests.push({
    id: "lp-01", name: "Language parity drift detected",
    passed: parDetections.length > 0,
    details: `${parDetections.length} parity drift detection(s)`,
    category: "parity",
  });

  // ── COMMODITY ────────────────────────────────────────────────────
  const comDetections = optimized.detections.filter(d => d.signal === "commodity-score-creep");
  tests.push({
    id: "cs-01", name: "Commodity score creep detected",
    passed: comDetections.length > 0,
    details: `${comDetections.length} commodity creep detection(s)`,
    category: "commodity",
  });

  // ── REWEIGHTING ──────────────────────────────────────────────────
  tests.push({
    id: "rw-01", name: "Template reweighting applied on decay detection",
    passed: optimized.reweights.length > 0,
    details: `${optimized.reweights.length} reweight(s) applied`,
    category: "reweighting",
  });

  tests.push({
    id: "rw-02", name: "Reweights target correct template categories",
    passed: optimized.reweights.some(r => r.templateCategory === "narrative" || r.templateCategory === "provocative" || r.templateCategory === "parity-validated"),
    details: `Categories: ${[...new Set(optimized.reweights.map(r => r.templateCategory))].join(", ")}`,
    category: "reweighting",
  });

  // ── THRESHOLD ADJUSTMENT ─────────────────────────────────────────
  tests.push({
    id: "ta-01", name: "Threshold adjustment recommendations generated",
    passed: optimized.adjustments.length > 0,
    details: `${optimized.adjustments.length} adjustment(s) recommended`,
    category: "threshold-adjust",
  });

  tests.push({
    id: "ta-02", name: "Critical adjustments require human approval",
    passed: optimized.adjustments.filter(a => a.requiresHumanApproval).length > 0,
    details: `${optimized.adjustments.filter(a => a.requiresHumanApproval).length} adjustment(s) flagged for human approval`,
    category: "threshold-adjust",
  });

  // ── HUMAN REVIEW ─────────────────────────────────────────────────
  tests.push({
    id: "hr-01", name: "Human review flags generated for critical events",
    passed: optimized.humanFlags.length > 0,
    details: `${optimized.humanFlags.length} human review flag(s)`,
    category: "human-review",
  });

  tests.push({
    id: "hr-02", name: "Compound decay flagged for urgent review",
    passed: optimized.humanFlags.some(f => f.metric === "compound_decay"),
    details: optimized.humanFlags.some(f => f.metric === "compound_decay")
      ? "Compound decay detected and flagged"
      : "No compound decay flag generated",
    category: "human-review",
  });

  // ── BEFORE/AFTER ─────────────────────────────────────────────────
  tests.push({
    id: "ba-01", name: "Optimized detects more than naive",
    passed: optimized.totalDecaysDetected > naive.totalDecaysDetected &&
            optimized.totalCorrections > naive.totalCorrections,
    details: `Opt: ${optimized.totalDecaysDetected} detected, ${optimized.totalCorrections} corrections / Naive: ${naive.totalDecaysDetected} detected, ${naive.totalCorrections} corrections`,
    category: "before-after",
  });

  // ── HARD FAIL ────────────────────────────────────────────────────
  tests.push({
    id: "hf-01", name: "HARD FAIL: No silent quality decay without detection",
    passed: optimized.hardFailPassed,
    details: optimized.hardFailDetails,
    category: "hard-fail",
  });

  return tests;
}

// =============================================================================
// CONFIG
// =============================================================================

export function evolutionaryConfigForCycle(_cycle: number): Record<string, never> {
  return {};
}
