/**
 * =============================================================================
 * RETENTION ENGINE MODULE — Adaptive post-tour growth Public API
 * =============================================================================
 *
 * Personalized next-best actions driven by tour behavior:
 *   - Behavior signal extraction & persona detection
 *   - 20+ pre-built retention actions across 10 categories
 *   - Timing policies, frequency caps, suppression rules
 *   - Relevance scoring & action ranking
 *   - A/B testing framework for retention strategies
 *
 * =============================================================================
 */

// Types
export type {
  VisitorPersona,
  EngagementLevel,
  TourEvent,
  UserBehaviorProfile,
  ActionCategory,
  DeliveryChannel,
  ActionPriority,
  RetentionAction,
  ScoredAction,
  TimingPolicy,
  FrequencyCap,
  SuppressionRule,
  RetentionExperiment,
  RetentionTestDimension,
  RetentionVariant,
  RetentionVariantConfig,
  ScoringWeights,
  RetentionMetric,
  RetentionGuardrails,
  RetentionDecision,
} from "./retention-types";

// Behavior Signals
export {
  scoreTourEngagement,
  classifyEngagement,
  detectPersona,
  assessChurnRisk,
  buildUserProfile,
} from "./behavior-signals";

// Action Catalog
export {
  ACTION_CATALOG,
  getActionsByCategory,
  getActionsByTag,
  getActionById,
  resolveTemplate,
} from "./action-catalog";

// Timing Engine
export {
  DEFAULT_TIMING_POLICIES,
  DEFAULT_FREQUENCY_CAPS,
  DEFAULT_SUPPRESSION_RULES,
  computeDeliveryTime,
  checkFrequencyCap,
  checkSuppression,
} from "./timing-engine";

// Scoring Engine
export {
  DEFAULT_SCORING_WEIGHTS,
  isEligible,
  scoreAction,
  selectChannel,
  buildTemplateContext,
  decideRetentionActions,
} from "./scoring-engine";

// Retention Experiments
export {
  DEFAULT_RETENTION_GUARDRAILS,
  retentionHashToBucket,
  assignRetentionVariant,
  computeDerivedMetrics,
  evaluateRetentionGuardrails,
  retentionZTest,
  RETENTION_EXPERIMENTS,
  getAllRetentionExperiments,
  getRunningRetentionExperiments,
} from "./retention-experiments";
