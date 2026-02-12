/**
 * =============================================================================
 * STRATEGY — Public API
 * =============================================================================
 *
 * Barrel export for the strategic plan module. This module provides:
 *
 *   1. Competitor Matrix    — Features, pricing, partnerships, retention, quality gaps
 *   2. Battlegrounds        — Must-win competitive dimensions
 *   3. Strategic Moats      — Data+provenance, partner, personalization moats
 *   4. Roadmap              — Phased 0-90d / 3-6m / 6-12m / 12-18m plan
 *   5. Outcomes             — Targets, kill criteria, pivot triggers, assumptions
 *   6. Operating Cadence    — Review meetings, governance, competitive watch
 *
 * =============================================================================
 */

// ── Competitor Matrix ───────────────────────────────────────
export type {
  CompetitorAssessment,
  RetentionLoop,
  QualityGap,
  PositioningAxis,
  StrategicCompetitorId,
  ThreatLevel,
  CompetitorArchetype,
  PricingPosition,
} from "./competitor-matrix";

export {
  COMPETITOR_ASSESSMENTS,
  POSITIONING_AXES,
  getAssessment,
  getByThreatLevel,
  getByArchetype,
  getAllExploitableGaps,
  rankByThreat,
  getExclusivityRisks,
  estimateTotalCompetitorMuseums,
} from "./competitor-matrix";

// ── Battlegrounds ───────────────────────────────────────────
export type {
  Battleground,
  WinCondition,
  BattlegroundCompetitor,
  BattlegroundInvestment,
  BattlegroundInitiative,
  BattlegroundMetric,
  BattlegroundId,
  BattlegroundStatus,
  InvestmentLevel,
} from "./battlegrounds";

export {
  BATTLEGROUNDS,
  getBattleground,
  getBattlegroundsByInvestment,
  getInitiativesForPhase,
  totalEngineeringInvestment,
  getWeaknesses,
} from "./battlegrounds";

// ── Strategic Moats ─────────────────────────────────────────
export type {
  StrategicMoat,
  CompoundingDetail,
  MoatInput,
  MoatOutput,
  MoatMetric,
  MoatInvestment,
  MoatRisk,
  MoatId,
  MoatMaturity,
  CompoundingMechanism,
} from "./strategic-moats";

export {
  STRATEGIC_MOATS,
  getMoat,
  getMoatsByMaturity,
  getMoatInvestmentsForPhase,
  getHighProbabilityRisks,
  averageReplicationTime,
} from "./strategic-moats";

// ── Roadmap ─────────────────────────────────────────────────
export type {
  RoadmapPhase,
  Milestone,
  RoadmapInitiative,
  PhaseRisk,
  ResourceNeeds,
  RoadmapPhaseId,
} from "./roadmap";

export {
  ROADMAP,
  getPhase,
  getGatingMilestones,
  totalEffortWeeks,
  getInitiativesByStrategicLink,
  getAllHighRisks,
  listPhaseDependencies,
  getHeadcountRamp,
} from "./roadmap";

// ── Outcomes ────────────────────────────────────────────────
export type {
  QuantifiedTarget,
  TargetValue,
  KillCriterion,
  PivotTrigger,
  StrategicAssumption,
  TargetTimeframe,
  Confidence,
} from "./outcomes";

export {
  TARGETS,
  KILL_CRITERIA,
  PIVOT_TRIGGERS,
  ASSUMPTIONS,
  getTarget,
  getTargetsByCategory,
  getTargetsForTimeframe,
  getKillCriterion,
  getPivotTriggersByProbability,
  getRiskyAssumptions,
  checkAssumptionHealth,
} from "./outcomes";

// ── Operating Cadence ───────────────────────────────────────
export type {
  ReviewMeeting,
  ReviewAttendee,
  AgendaSection,
  GovernanceRule,
  CompetitiveWatchItem,
  AssumptionTest,
  ReviewCadence,
} from "./operating-cadence";

export {
  REVIEW_MEETINGS,
  GOVERNANCE_RULES,
  COMPETITIVE_WATCH,
  ASSUMPTION_TESTS,
  getReviewMeeting,
  getMeetingsByCadence,
  getGovernanceByDomain,
  getWatchItems,
  getAssumptionTest,
  monthlyMeetingLoad,
  getRequiredAttendees,
} from "./operating-cadence";
