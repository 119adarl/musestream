/**
 * =============================================================================
 * CONTENT MODERATION — PUBLIC API
 * =============================================================================
 *
 * Unified export for the AI-powered content moderation system.
 *
 * Subsystems:
 * 1. Types          — ModerationFlag, ScanResult, Config types
 * 2. Classifiers    — Bias, profanity, sensitivity, age, impersonation scanners
 * 3. Engine         — Orchestrates all classifiers into moderation decisions
 * 4. Fact-checker   — Wikidata/museum API cross-referencing
 * 5. Attribution    — Source attribution enforcement
 * 6. Versioning     — Narration version tracking & rollback
 * 7. Pre-publish    — Integration gate for tour generation pipeline
 *
 * =============================================================================
 */

// ── Types ──────────────────────────────────────────────────
export type {
  ModerationCategory,
  ModerationSeverity,
  FlagStatus,
  ReportReason,
  ReportStatus,
  ReportAction,
  ModerationFlag,
  ModerationScanResult,
  AgeMode,
  AgeFilterResult,
  FactCheckResult,
  FactCheckSource,
  AttributionCheckResult,
  ClaimWithoutAttribution,
  NarrationModerationStatus,
  NarrationVersionRecord,
  ReviewQueueItem,
  ContentReportSummary,
  ModerationConfig,
  MuseumContentPolicy,
} from "./types";

export { DEFAULT_MODERATION_CONFIG } from "./types";

// ── Classifiers ────────────────────────────────────────────
export {
  scanBias,
  scanProfanity,
  scanSensitivity,
  scanAgeAppropriateness,
  scanImpersonation,
} from "./classifiers";

// ── Engine ─────────────────────────────────────────────────
export {
  moderateContent,
  moderateQAResponse,
  moderateTourNarration,
  moderationDecision,
  formatModerationSummary,
} from "./engine";

// ── Fact-checker ───────────────────────────────────────────
export {
  extractClaims,
  factCheckNarration,
} from "./fact-checker";

// ── Attribution ────────────────────────────────────────────
export {
  checkSourceAttribution,
  attributionToFlags,
} from "./attribution";

// ── Versioning ─────────────────────────────────────────────
export {
  createNarrationVersion,
  rollbackToVersion,
  getVersionHistory,
  getVersionContent,
  diffVersions,
} from "./versioning";

// ── Pre-publish gate ───────────────────────────────────────
export {
  prePublishNarration,
  prePublishQA,
  batchModerate,
} from "./pre-publish-gate";
