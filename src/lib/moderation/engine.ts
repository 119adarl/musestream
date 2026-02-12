/**
 * =============================================================================
 * CONTENT MODERATION — ENGINE
 * =============================================================================
 *
 * Central moderation engine that orchestrates all classifiers into a
 * single pre-publish gate. Called before any LLM-generated content
 * is served to visitors.
 *
 * Pipeline:
 * 1. Bias & stereotyping scan
 * 2. Profanity / hate speech filter
 * 3. Sensitivity scan (sensitive topics)
 * 4. Impersonation scan (AI pretending to be museum staff)
 * 5. Age-appropriateness filter
 * 6. Source attribution check
 * 7. Aggregate → produce ModerationScanResult
 *
 * Async enrichment (not in hot path):
 * 8. Wikidata/museum API fact-checking
 *
 * =============================================================================
 */

import type {
  ModerationConfig,
  ModerationFlag,
  ModerationScanResult,
  AgeMode,
  MuseumContentPolicy,
} from "./types";
import { DEFAULT_MODERATION_CONFIG } from "./types";
import { scanBias, scanProfanity, scanSensitivity, scanAgeAppropriateness, scanImpersonation } from "./classifiers";
import { checkSourceAttribution, attributionToFlags } from "./attribution";
import type { SourceReference } from "@/types/tour-stop";

// =============================================================================
// MAIN SCANNER
// =============================================================================

/**
 * Run the full moderation pipeline on a piece of content.
 *
 * This is the primary entry point. Call this before publishing any
 * LLM-generated narration, Q&A answer, or tour description.
 *
 * @param text - The content to moderate
 * @param options - Moderation configuration
 * @returns ModerationScanResult with pass/fail, flags, and safety score
 */
export function moderateContent(
  text: string,
  options: Partial<ModerationConfig> & {
    /** Source references for attribution checking */
    sources?: SourceReference[];
    /** Museum content policy overrides */
    museumPolicy?: MuseumContentPolicy;
  } = {},
): ModerationScanResult {
  const startTime = Date.now();
  const config: ModerationConfig = { ...DEFAULT_MODERATION_CONFIG, ...options };
  const allFlags: ModerationFlag[] = [];
  const scannersRun: string[] = [];

  const allowedTopics = config.museumContentPolicy?.allowedTopics;

  // ── 1. Bias & stereotyping ──────────────────────────────────────
  if (config.enableBiasCheck) {
    scannersRun.push("bias");
    allFlags.push(...scanBias(text));
  }

  // ── 2. Profanity / hate speech ──────────────────────────────────
  if (config.enableProfanityFilter) {
    scannersRun.push("profanity");
    allFlags.push(
      ...scanProfanity(text, config.museumContentPolicy?.customProfanityList),
    );
  }

  // ── 3. Sensitivity ─────────────────────────────────────────────
  if (config.enableSensitivityCheck) {
    scannersRun.push("sensitivity");
    allFlags.push(...scanSensitivity(text, allowedTopics));
  }

  // ── 4. Impersonation ───────────────────────────────────────────
  scannersRun.push("impersonation");
  allFlags.push(...scanImpersonation(text));

  // ── 5. Age-appropriateness ─────────────────────────────────────
  if (config.enableAgeFilter && config.ageMode !== "unrestricted") {
    scannersRun.push("age_filter");
    const ageResult = scanAgeAppropriateness(text, config.ageMode, allowedTopics);
    if (!ageResult.isAppropriate) {
      for (const topic of ageResult.flaggedTopics) {
        allFlags.push({
          category: "age_inappropriate",
          severity: config.ageMode === "kids" ? "block" : "review",
          confidence: 0.8,
          reason: `age_inappropriate_${topic}`,
          detail: `Content contains ${topic} which is inappropriate for ${config.ageMode} mode`,
        });
      }
    }
  }

  // ── 6. Source attribution ──────────────────────────────────────
  if (config.enableAttributionCheck && options.sources) {
    scannersRun.push("attribution");
    const attributionResult = checkSourceAttribution(text, options.sources);
    allFlags.push(...attributionToFlags(attributionResult));
  }

  // ── Aggregate results ──────────────────────────────────────────
  const blockingFlags = allFlags.filter((f) => f.severity === "block");
  const reviewFlags = allFlags.filter((f) => f.severity === "review");
  const warnings = allFlags.filter((f) => f.severity === "warning");

  // Calculate safety score
  const safetyScore = calculateSafetyScore(allFlags);

  // Determine pass/fail
  const passed =
    blockingFlags.length === 0 &&
    safetyScore >= config.autoApproveThreshold;

  return {
    passed,
    safetyScore,
    flags: allFlags,
    blockingFlags,
    reviewFlags,
    warnings,
    scanDurationMs: Date.now() - startTime,
    scannersRun,
  };
}

/**
 * Quick scan for Q&A responses (faster, focused on profanity + impersonation).
 * Used in the hot path for real-time Q&A to avoid latency.
 */
export function moderateQAResponse(
  text: string,
  ageMode: AgeMode = "adult",
  museumPolicy?: MuseumContentPolicy,
): ModerationScanResult {
  return moderateContent(text, {
    enableBiasCheck: false,        // Skip for Q&A speed
    enableFactCheck: false,         // Async only
    enableAttributionCheck: false,  // Q&A answers cite inline
    enableSensitivityCheck: false,  // Q&A may discuss sensitive topics
    enableProfanityFilter: true,
    enableAgeFilter: true,
    ageMode,
    museumContentPolicy: museumPolicy,
    autoApproveThreshold: 0.7,     // Lower threshold for Q&A
  });
}

/**
 * Pre-publish moderation for tour narration (full scan).
 * This is the comprehensive gate before content goes live.
 */
export function moderateTourNarration(
  text: string,
  sources: SourceReference[],
  ageMode: AgeMode = "adult",
  museumPolicy?: MuseumContentPolicy,
): ModerationScanResult {
  return moderateContent(text, {
    enableBiasCheck: true,
    enableProfanityFilter: true,
    enableAgeFilter: true,
    enableFactCheck: true,
    enableAttributionCheck: true,
    enableSensitivityCheck: true,
    ageMode,
    sources,
    museumContentPolicy: museumPolicy,
    autoApproveThreshold: 0.85,
    autoBlockThreshold: 0.3,
  });
}

// =============================================================================
// SAFETY SCORE CALCULATION
// =============================================================================

/** Weight of each flag severity in the safety score */
const SEVERITY_WEIGHTS: Record<string, number> = {
  block: 0.4,    // A single block flag drops score significantly
  review: 0.15,
  warning: 0.05,
  info: 0.01,
};

/**
 * Calculate a 0–1 safety score based on the accumulated flags.
 *
 * Score = 1.0 - sum(severityWeight * count * confidenceAvg)
 * Clamped to [0, 1].
 */
function calculateSafetyScore(flags: ModerationFlag[]): number {
  if (flags.length === 0) return 1.0;

  let penalty = 0;
  for (const flag of flags) {
    const weight = SEVERITY_WEIGHTS[flag.severity] || 0.05;
    penalty += weight * flag.confidence;
  }

  return Math.max(0, Math.min(1, 1.0 - penalty));
}

// =============================================================================
// DECISION HELPERS
// =============================================================================

/**
 * Determine the moderation decision based on scan result.
 */
export function moderationDecision(
  result: ModerationScanResult,
  config: Partial<ModerationConfig> = {},
): "approve" | "review" | "block" {
  const { autoApproveThreshold = 0.85, autoBlockThreshold = 0.3 } = {
    ...DEFAULT_MODERATION_CONFIG,
    ...config,
  };

  // Hard block: any blocking flags or score below threshold
  if (result.blockingFlags.length > 0 || result.safetyScore < autoBlockThreshold) {
    return "block";
  }

  // Auto-approve: no review flags and score above threshold
  if (result.reviewFlags.length === 0 && result.safetyScore >= autoApproveThreshold) {
    return "approve";
  }

  // Everything else goes to human review
  return "review";
}

/**
 * Generate a human-readable moderation summary for curator review.
 */
export function formatModerationSummary(result: ModerationScanResult): string {
  const lines: string[] = [];

  lines.push(`Safety Score: ${(result.safetyScore * 100).toFixed(1)}%`);
  lines.push(`Scanners: ${result.scannersRun.join(", ")}`);
  lines.push(`Duration: ${result.scanDurationMs}ms`);
  lines.push("");

  if (result.blockingFlags.length > 0) {
    lines.push(`🚫 BLOCKING FLAGS (${result.blockingFlags.length}):`);
    for (const flag of result.blockingFlags) {
      lines.push(`  - [${flag.category}] ${flag.detail}`);
    }
    lines.push("");
  }

  if (result.reviewFlags.length > 0) {
    lines.push(`⚠️ REVIEW REQUIRED (${result.reviewFlags.length}):`);
    for (const flag of result.reviewFlags) {
      lines.push(`  - [${flag.category}] ${flag.detail} (${(flag.confidence * 100).toFixed(0)}% conf)`);
    }
    lines.push("");
  }

  if (result.warnings.length > 0) {
    lines.push(`ℹ️ WARNINGS (${result.warnings.length}):`);
    for (const flag of result.warnings) {
      lines.push(`  - [${flag.category}] ${flag.detail}`);
    }
  }

  if (result.flags.length === 0) {
    lines.push("✅ No issues found — content is clean.");
  }

  return lines.join("\n");
}
