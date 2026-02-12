/**
 * =============================================================================
 * GROWTH OS — Experimentation & monetization framework
 * =============================================================================
 *
 * Modules:
 *   experiment-backlog       ICE-scored experiment backlog + prioritization
 *   paywall-triggers         Behavior-based paywall at value moments
 *   checkout-optimization    Trust signals, plan clarity, recovery
 *   churn-prevention         Cancellation intercept, retention offers, win-back
 *   event-taxonomy           Full event schema + conversion funnels + dashboards
 *   ux-guardrails            Anti-manipulative UX policies + compliance checker
 *   growth-review            Weekly growth review format + KPI tracking
 *
 * =============================================================================
 */

// Experiment backlog
export {
  type BacklogStatus,
  type ExperimentCategory,
  type ICEScore,
  type BacklogItem,
  type ExperimentDecision,
  computeICE,
  createICEScore,
  prioritizeBacklog,
  getQueueReady,
  EXPERIMENT_BACKLOG,
  getTopExperiments,
  getByCategory,
  getByStatus,
  estimateBacklogImpact,
} from "./experiment-backlog";

// Paywall triggers
export {
  type TriggerType,
  type PaywallStyle,
  type PaywallTrigger,
  type TriggerCondition,
  type TriggerRule,
  type PaywallCopy,
  type FatigueState,
  type FatiguePolicy,
  type UserContext,
  DEFAULT_FATIGUE_POLICY,
  computeFatigueLevel,
  shouldSuppressPaywall,
  PAYWALL_TRIGGERS,
  evaluateTriggers,
  matchesRules,
} from "./paywall-triggers";

// Checkout optimization
export {
  type TrustSignalType,
  type TrustSignal,
  type RefundPolicy,
  type PlanBenefit,
  type CheckoutStep,
  type CheckoutConfig,
  type AbandonmentStage,
  type RecoveryAction,
  TRUST_SIGNALS,
  REFUND_POLICY,
  PLAN_COMPARISON,
  DEFAULT_CHECKOUT_CONFIG,
  RECOVERY_ACTIONS,
  getTrustSignalsByPlacement,
  recommendPlan,
  getRecoveryActions,
  calculateAnnualSavings,
} from "./checkout-optimization";

// Churn prevention
export {
  type ChurnRiskLevel,
  type ChurnSignal,
  type CancellationReason,
  type CancellationReasonOption,
  type CounterOfferStrategy,
  type CounterOffer,
  type CounterOfferOption,
  type WinBackCampaign,
  CHURN_SIGNALS,
  CANCELLATION_REASONS,
  COUNTER_OFFERS,
  WIN_BACK_CAMPAIGNS,
  computeChurnRisk,
  getCounterOffer,
  getPrimaryOffer,
  getDueWinBackCampaigns,
  getProactiveIntervention,
} from "./churn-prevention";

// Event taxonomy
export {
  type EventCategory,
  type EventDefinition,
  type EventProperty,
  type EventConsumer,
  type FunnelDefinition,
  type FunnelStage,
  type DashboardDefinition,
  type DashboardMetric,
  EVENT_TAXONOMY,
  CONVERSION_FUNNELS,
  GROWTH_DASHBOARDS,
  getEventsByCategory,
  getKeyMetricEvents,
  getEventsByConsumer,
  getFunnelEvents,
} from "./event-taxonomy";

// UX guardrails
export {
  type ViolationSeverity,
  type UXGuardrail,
  type DarkPatternCategory,
  type ComplianceCheck,
  UX_GUARDRAILS,
  USER_RIGHTS,
  checkConfirmshaming,
  checkFakeUrgency,
  checkPaywallFrequency,
  runComplianceChecks,
  isCompliant,
  getBlockingViolations,
} from "./ux-guardrails";

// Growth review
export {
  type MetricStatus,
  type MetricDirection,
  type NorthStarMetric,
  type SupportingMetric,
  type GrowthScorecard,
  type ExperimentReviewItem,
  type FunnelSnapshot,
  type FunnelStageSnapshot,
  type CohortHealthSnapshot,
  type WeeklyGrowthReview,
  type ReviewActionItem,
  type ReviewDecision,
  NORTH_STAR_DEFINITION,
  SUPPORTING_METRIC_DEFINITIONS,
  computeMetricStatus,
  computeDirection,
  buildScorecard,
  generateTakeaways,
  createReviewTemplate,
  getReviewSchedule,
} from "./growth-review";
