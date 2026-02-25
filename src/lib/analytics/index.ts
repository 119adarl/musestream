/**
 * =============================================================================
 * ANALYTICS INTELLIGENCE — Public API
 * =============================================================================
 *
 * Five integrated systems for continuous improvement:
 *   1. Tour Quality Tracker — Per-stop, per-tour, per-museum metrics
 *   2. A/B Testing — Narration experiments with statistical rigor
 *   3. Content Scoring — Quality scoring for every generated script
 *   4. Behavior Intelligence — Visitor patterns and predictive models
 *   5. Feedback Loop — Auto-flag, categorize feedback, weekly reports
 * =============================================================================
 */

// Tour Quality Tracker
export {
  createStopMetric,
  recordStopEngagement,
  createTourMetric,
  finalizeTourMetric,
  completionRate,
  skipRate,
  avgAudioCompletion,
  replayRate,
  qaRate,
  durationAccuracy,
  aggregateMuseumMetrics,
  anonymizeEvent,
  isExpired,
  gdprCleanup,
  type StopMetric,
  type TourMetric,
  type MuseumAggregate,
  type RankedStop,
} from "./tour-quality-tracker";

// A/B Testing
export {
  createExperiment,
  assignVariant,
  recordVariantEngagement,
  computeVariantMetrics,
  zTestProportions,
  evaluateExperiment,
  concludeExperiment,
  type Experiment,
  type Variant,
  type VariantMetrics,
  type ExperimentResult,
  type ComputedVariantMetrics,
  type ExperimentDecision,
} from "./ab-testing";

// Content Scoring
export {
  scoreContent,
  computeQualityTrend,
  checkQualityAlerts,
  type ContentScore,
  type ScoreBreakdown,
  type ScriptInput,
  type QualityTrend,
  type QualityAlert,
} from "./content-scoring";

// Behavior Intelligence
export {
  analyzeVisitorPatterns,
  predictDuration,
  predictStopEngagement,
  predictDropOffRisk,
  compareCohorts,
  type VisitorPattern,
  type DurationPrediction,
  type EngagementPrediction,
  type DropOffPrediction,
  type CohortComparison,
  type CohortSummary,
  type VisitorSession,
  type StopSignals,
} from "./behavior-intelligence";

// Feedback Loop
export {
  flagLowPerformers,
  categorizeFeedback,
  summarizeFeedbackThemes,
  generateWeeklyReport,
  type ContentFlag,
  type FlagReason,
  type FlagAction,
  type VisitorFeedback,
  type FeedbackCategory,
  type WeeklyReport,
  type ReportSummary,
  type PerformanceSummary,
  type SuggestedAction,
  type StopPerformance,
} from "./feedback-loop";
