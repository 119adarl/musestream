/**
 * =============================================================================
 * GTM MODULE — Market Dominance Roadmap (B2B2C) Public API
 * =============================================================================
 *
 * Covers:
 *   - B2B partnership tiers (Explore / Growth / Enterprise)
 *   - Museum onboarding SLA engine
 *   - Tier-specific onboarding playbooks
 *   - Per-museum success metrics & health scoring
 *   - Competitive differentiation & battle cards
 *   - 12-month operating plan with quarterly OKRs
 * =============================================================================
 */

// Partnership tiers
export {
  PARTNER_TIERS,
  PARTNER_TIER_LIST,
  getPartnerTier,
  isPartnerUpgrade,
  hasFeature,
  estimateACV,
} from "./partnership-tiers";
export type {
  PartnerTierId,
  PartnerTier,
  PartnerFeatures,
} from "./partnership-tiers";

// Onboarding SLA
export {
  ONBOARDING_PHASES,
  SLA_TARGETS,
  getPhaseSLA,
  getTierPhases,
  computePhaseSLAStatus,
  computeOverallSLAStatus,
  areGatesPassed,
  generateEscalations,
  initOnboardingState,
} from "./onboarding-sla";
export type {
  OnboardingPhaseId,
  OnboardingStatus,
  SLAStatus,
  OnboardingPhase,
  QualityGate,
  OnboardingState,
  PhaseState,
  SLAEscalation,
} from "./onboarding-sla";

// Onboarding playbooks
export {
  PLAYBOOKS,
  getPlaybook,
  getStepsForPhase,
  getBlockingSteps,
  getMuseumOwnedSteps,
  getAutomatableSteps,
  estimateMuseumEffort,
  estimateMuseStreamEffort,
} from "./onboarding-playbook";
export type {
  PlaybookStep,
  Playbook,
} from "./onboarding-playbook";

// Success metrics & health scoring
export {
  DIMENSION_WEIGHTS,
  computeEngagementScore,
  computeSatisfactionScore,
  computeRevenueScore,
  computeRetentionScore,
  computeContentQualityScore,
  computeHealthScore,
  gradeLabel,
  computeTrend,
} from "./success-metrics";
export type {
  HealthGrade,
  MuseumMetrics,
  MuseumHealthScore,
  HealthIssue,
  QBRData,
  MetricTrend,
} from "./success-metrics";

// Competitive differentiation
export {
  COMPETITORS,
  COMPETITOR_LIST,
  POSITIONING,
  OBJECTIONS,
  BATTLE_CARDS,
  MOATS,
  getCompetitor,
  getCompetitorsByCategory,
  getBattleCard,
  getPositioningFor,
  getObjectionsBy,
  computeMoatStrength,
} from "./competitive-narrative";
export type {
  CompetitorCategory,
  Competitor,
  PositioningStatement,
  ObjectionHandler,
  BattleCard,
  Moat,
} from "./competitive-narrative";

// 12-month operating plan
export {
  OPERATING_PLAN,
  getQuarter,
  getAllMilestones,
  getMilestoneDependencies,
  getAllKeyResults,
  getAllRisks,
  getHighRisks,
  getAllHires,
  getCriticalHires,
  computePlanProgress,
} from "./roadmap";
export type {
  QuarterId,
  Quarter,
  Objective,
  KeyResult,
  Milestone,
  HirePlan,
  Risk,
  OperatingPlan,
  FinancialModel,
  TeamModel,
  TeamMember,
} from "./roadmap";
