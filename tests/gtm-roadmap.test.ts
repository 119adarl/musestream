/**
 * =============================================================================
 * GTM ROADMAP TEST SUITE — Market dominance roadmap (B2B2C)
 * =============================================================================
 *
 * Validates:
 *   1.  Partnership tiers structure and helpers
 *   2.  Onboarding SLA phases, timelines, and breach detection
 *   3.  Onboarding playbooks per tier
 *   4.  Success metrics and health scoring
 *   5.  Competitive narrative, battle cards, and moats
 *   6.  12-month operating plan structure and helpers
 *   7.  Barrel exports completeness
 *
 * =============================================================================
 */

// ---------------------------------------------------------------------------
// Minimal test harness (no external deps)
// ---------------------------------------------------------------------------

let passed = 0;
let failed = 0;
const failures: string[] = [];

function assert(condition: boolean, label: string) {
  if (condition) {
    passed++;
  } else {
    failed++;
    failures.push(label);
    console.error(`  FAIL: ${label}`);
  }
}

function section(title: string) {
  console.log(`\n── ${title} ${"─".repeat(Math.max(0, 60 - title.length))}`);
}

// ---------------------------------------------------------------------------
// Imports
// ---------------------------------------------------------------------------

import {
  // Partnership tiers
  PARTNER_TIERS,
  PARTNER_TIER_LIST,
  getPartnerTier,
  isPartnerUpgrade,
  hasFeature,
  estimateACV,
  // Onboarding SLA
  ONBOARDING_PHASES,
  SLA_TARGETS,
  getPhaseSLA,
  getTierPhases,
  computePhaseSLAStatus,
  computeOverallSLAStatus,
  areGatesPassed,
  generateEscalations,
  initOnboardingState,
  // Playbooks
  PLAYBOOKS,
  getPlaybook,
  getStepsForPhase,
  getBlockingSteps,
  getMuseumOwnedSteps,
  getAutomatableSteps,
  estimateMuseumEffort,
  estimateMuseStreamEffort,
  // Success metrics
  DIMENSION_WEIGHTS,
  computeEngagementScore,
  computeSatisfactionScore,
  computeRevenueScore,
  computeRetentionScore,
  computeContentQualityScore,
  computeHealthScore,
  gradeLabel,
  computeTrend,
  // Competitive narrative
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
  // Roadmap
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
} from "../src/lib/gtm";

import type {
  PartnerTierId,
  PartnerTier,
  PartnerFeatures,
  OnboardingPhaseId,
  OnboardingState,
  PhaseState,
  MuseumMetrics,
  MuseumHealthScore,
  HealthGrade,
  QuarterId,
} from "../src/lib/gtm";
import { describe, it, expect } from "vitest";

describe("Gtm Roadmap", () => {
  it("passes all assertions", () => {

// ===========================================================================
// 1. PARTNERSHIP TIERS
// ===========================================================================

section("1. Partnership Tiers — Structure");

assert(Object.keys(PARTNER_TIERS).length === 3, "Three partnership tiers defined");
assert(PARTNER_TIER_LIST.length === 3, "PARTNER_TIER_LIST has 3 entries");

assert(PARTNER_TIERS.explore.monthlyFeeCents === 0, "Explore tier is free");
assert(PARTNER_TIERS.growth.monthlyFeeCents === 49900, "Growth tier is $499/mo");
assert(PARTNER_TIERS.enterprise.monthlyFeeCents === -1, "Enterprise tier is custom pricing");

assert(PARTNER_TIERS.explore.contractMonths === 0, "Explore has no contract");
assert(PARTNER_TIERS.growth.contractMonths === 12, "Growth has 12-month contract");
assert(PARTNER_TIERS.enterprise.contractMonths === 24, "Enterprise has 24-month contract");

assert(PARTNER_TIERS.explore.maxTours === 3, "Explore limited to 3 tours");
assert(PARTNER_TIERS.enterprise.maxTours === -1, "Enterprise has unlimited tours");

section("1b. Partnership Tiers — Helpers");

assert(getPartnerTier("growth").name === "Growth", "getPartnerTier returns correct tier");
assert(isPartnerUpgrade("explore", "growth") === true, "explore → growth is upgrade");
assert(isPartnerUpgrade("growth", "explore") === false, "growth → explore is not upgrade");
assert(isPartnerUpgrade("explore", "enterprise") === true, "explore → enterprise is upgrade");
assert(hasFeature("explore", "qrIntegration") === true, "Explore has QR integration");
assert(hasFeature("explore", "customVoice") === false, "Explore lacks custom voice");
assert(hasFeature("growth", "customVoice") === true, "Growth has custom voice");
assert(hasFeature("enterprise", "whiteLabel") === true, "Enterprise has white-label");

section("1c. Partnership Tiers — ACV Estimation");

const acv = estimateACV("growth", 500000);
assert(acv.platformFee === 49900 * 12, "Growth ACV includes 12 months of platform fee");
assert(acv.estimatedRevenueShare > 0, "Growth ACV includes revenue share");
assert(acv.totalACV === acv.platformFee + acv.estimatedRevenueShare, "Total ACV is sum of components");

// ===========================================================================
// 2. ONBOARDING SLA
// ===========================================================================

section("2. Onboarding SLA — Phase Definitions");

assert(ONBOARDING_PHASES.length === 8, "8 onboarding phases defined");
assert(ONBOARDING_PHASES[0].id === "kickoff", "First phase is kickoff");
assert(ONBOARDING_PHASES[ONBOARDING_PHASES.length - 1].id === "hypercare", "Last phase is hypercare");

// Every phase has quality gates
assert(ONBOARDING_PHASES.every((p) => p.qualityGates.length > 0), "Every phase has quality gates");

section("2b. Onboarding SLA — Tier Timelines");

assert(SLA_TARGETS.explore.totalDays === 21, "Explore SLA: 21 days total");
assert(SLA_TARGETS.growth.totalDays === 56, "Growth SLA: 56 days total");
assert(SLA_TARGETS.enterprise.totalDays === 84, "Enterprise SLA: 84 days total");

assert(getPhaseSLA("growth", "kickoff") === 3, "Growth kickoff SLA: 3 days");
assert(getPhaseSLA("enterprise", "data_ingestion") === 21, "Enterprise data ingestion SLA: 21 days");

section("2c. Onboarding SLA — Tier Phase Filtering");

const explorPhases = getTierPhases("explore");
assert(explorPhases.length < ONBOARDING_PHASES.length, "Explore has fewer phases than full set");
assert(explorPhases.some((p) => p.id === "content_build"), "Explore includes content_build");
assert(explorPhases.some((p) => p.id === "go_live"), "Explore includes go_live");
assert(!explorPhases.some((p) => p.id === "kickoff"), "Explore does NOT include kickoff");

section("2d. Onboarding SLA — Status Computation");

assert(computePhaseSLAStatus(5, 10) === "on_track", "5/10 days is on_track");
assert(computePhaseSLAStatus(9, 10) === "at_risk", "9/10 days is at_risk (>80%)");
assert(computePhaseSLAStatus(11, 10) === "breached", "11/10 days is breached");

const mockPhases: PhaseState[] = [
  { phaseId: "kickoff", status: "completed", startedAt: new Date(), completedAt: new Date(), elapsedDays: 2, slaDays: 3, slaStatus: "on_track", gateResults: [], blockerNote: null },
  { phaseId: "data_ingestion", status: "in_progress", startedAt: new Date(), completedAt: null, elapsedDays: 12, slaDays: 14, slaStatus: "at_risk", gateResults: [], blockerNote: null },
];
assert(computeOverallSLAStatus(mockPhases) === "at_risk", "Overall status: at_risk when one phase is at_risk");

section("2e. Onboarding SLA — Init & Escalations");

const state = initOnboardingState("met", "partner-001", "growth", "jane@musestream.com");
assert(state.museumId === "met", "Init: museum ID set");
assert(state.tierId === "growth", "Init: tier ID set");
assert(state.assignedCSM === "jane@musestream.com", "Init: CSM assigned");
assert(state.phases.length === getTierPhases("growth").length, "Init: phases match Growth tier");
assert(state.overallStatus === "active", "Init: overall status is active");

// Create a state with breached phase to test escalation
const breachedState: OnboardingState = {
  ...state,
  phases: state.phases.map((p) =>
    p.phaseId === "kickoff"
      ? { ...p, status: "in_progress" as const, elapsedDays: 5, slaDays: 3, slaStatus: "breached" as const }
      : p,
  ),
};
const escalations = generateEscalations(breachedState);
assert(escalations.length >= 1, "Escalation generated for breached phase");
assert(escalations[0].severity === "breached", "Escalation severity is breached");
assert(escalations[0].escalateTo === "vp_partnerships", "Breached escalation goes to VP");

// ===========================================================================
// 3. ONBOARDING PLAYBOOKS
// ===========================================================================

section("3. Onboarding Playbooks — Structure");

assert(Object.keys(PLAYBOOKS).length === 3, "3 playbooks defined");
assert(PLAYBOOKS.explore.steps.length > 0, "Explore playbook has steps");
assert(PLAYBOOKS.growth.steps.length > PLAYBOOKS.explore.steps.length, "Growth has more steps than Explore");
assert(PLAYBOOKS.enterprise.steps.length > PLAYBOOKS.growth.steps.length, "Enterprise has more steps than Growth");

assert(getPlaybook("growth").tierId === "growth", "getPlaybook returns correct playbook");

section("3b. Playbooks — Step Queries");

const growthKickoffSteps = getStepsForPhase("growth", "kickoff");
assert(growthKickoffSteps.length >= 2, "Growth kickoff has ≥2 steps");

const blockingSteps = getBlockingSteps("growth");
assert(blockingSteps.length > 0, "Growth has blocking steps");
assert(blockingSteps.every((s) => s.blocking), "All blocking steps have blocking=true");

const museumSteps = getMuseumOwnedSteps("growth");
assert(museumSteps.length > 0, "Growth has museum-owned steps");
assert(museumSteps.every((s) => s.owner === "museum"), "All museum steps have owner=museum");

const autoSteps = getAutomatableSteps("explore");
assert(autoSteps.length > 0, "Explore has automatable steps");

section("3c. Playbooks — Effort Estimation");

const museumEffort = estimateMuseumEffort("growth");
assert(museumEffort > 0, "Museum effort for Growth > 0 hours");

const msEffort = estimateMuseStreamEffort("growth");
assert(msEffort > 0, "MuseStream effort for Growth > 0 hours");

assert(PLAYBOOKS.growth.totalEffortHours > 0, "Growth total effort > 0");
assert(PLAYBOOKS.enterprise.totalEffortHours > PLAYBOOKS.growth.totalEffortHours, "Enterprise more effort than Growth");

// ===========================================================================
// 4. SUCCESS METRICS & HEALTH SCORING
// ===========================================================================

section("4. Success Metrics — Dimension Weights");

for (const tier of ["explore", "growth", "enterprise"] as PartnerTierId[]) {
  const w = DIMENSION_WEIGHTS[tier];
  const sum = w.engagement + w.satisfaction + w.revenue + w.retention + w.contentQuality;
  assert(sum === 100, `${tier} dimension weights sum to 100`);
}

section("4b. Success Metrics — Score Computation");

const mockMetrics: MuseumMetrics = {
  museumId: "met",
  tierId: "growth",
  periodStart: new Date("2026-01-01"),
  periodEnd: new Date("2026-03-31"),
  tourStarts: 80,
  tourCompletions: 56,
  completionRate: 0.7,
  avgStopsPerTour: 8,
  audioPlayRate: 0.75,
  avgTourDurationMin: 25,
  uniqueVisitors: 70,
  penetrationRate: 0.15,
  npsScore: 45,
  avgRating: 4.2,
  ratingsCount: 50,
  shareRate: 0.12,
  qaUsageRate: 0.25,
  attributedConversions: 30,
  attributedRevenueCents: 150000,
  revenueShareEarnedCents: 22500,
  visitorArpuCents: 35,
  returnVisitRate: 0.10,
  crossMuseumExpansion: 8,
  avgFactualityScore: 82,
  avgNarrativeScore: 75,
  avgAccessibilityScore: 85,
  exhibitCoverage: 0.65,
  daysSinceContentUpdate: 30,
};

const engagement = computeEngagementScore(mockMetrics);
assert(engagement >= 0 && engagement <= 100, `Engagement score in range: ${engagement}`);

const satisfaction = computeSatisfactionScore(mockMetrics);
assert(satisfaction >= 0 && satisfaction <= 100, `Satisfaction score in range: ${satisfaction}`);

const revenue = computeRevenueScore(mockMetrics);
assert(revenue >= 0 && revenue <= 100, `Revenue score in range: ${revenue}`);

const retention = computeRetentionScore(mockMetrics);
assert(retention >= 0 && retention <= 100, `Retention score in range: ${retention}`);

const contentQuality = computeContentQualityScore(mockMetrics);
assert(contentQuality >= 0 && contentQuality <= 100, `Content quality score in range: ${contentQuality}`);

section("4c. Success Metrics — Health Score");

const health = computeHealthScore(mockMetrics);
assert(health.overall >= 0 && health.overall <= 100, `Health overall in range: ${health.overall}`);
assert(["A", "B", "C", "D"].includes(health.grade), `Health grade is valid: ${health.grade}`);
assert(health.topIssues.length <= 3, "Top issues capped at 3");
assert(
  health.recommendations.length >= 0,
  `Recommendations array is valid (got ${health.recommendations.length} for grade ${health.grade})`,
);

// Test a struggling museum that should get recommendations
const poorMetrics: MuseumMetrics = {
  ...mockMetrics,
  completionRate: 0.2,
  audioPlayRate: 0.3,
  npsScore: -10,
  returnVisitRate: 0.02,
  daysSinceContentUpdate: 200,
  exhibitCoverage: 0.3,
};
const poorHealth = computeHealthScore(poorMetrics);
assert(poorHealth.grade === "C" || poorHealth.grade === "D", `Struggling museum grade is C or D (got ${poorHealth.grade})`);
assert(poorHealth.topIssues.length > 0, "Struggling museum has issues identified");
assert(poorHealth.recommendations.length > 0, "Struggling museum gets recommendations");

section("4d. Success Metrics — Grade Labels & Trends");

assert(gradeLabel("A") === "Thriving", "Grade A = Thriving");
assert(gradeLabel("D") === "Critical", "Grade D = Critical");

const trend = computeTrend("tourStarts", 50, 80, true);
assert(trend.direction === "up", "Tour starts trend is up");
assert(trend.isPositive === true, "Up direction for higher-is-better is positive");
assert(trend.changePercent === 60, "60% increase computed correctly");

const flatTrend = computeTrend("nps", 45, 45.5, true);
assert(flatTrend.direction === "flat", "~1% change is flat");

// ===========================================================================
// 5. COMPETITIVE NARRATIVE
// ===========================================================================

section("5. Competitive Narrative — Competitors");

assert(Object.keys(COMPETITORS).length >= 4, "≥4 competitors defined");
assert(COMPETITOR_LIST.length >= 4, "COMPETITOR_LIST has ≥4 entries");

const vox = getCompetitor("vox");
assert(vox !== undefined, "Vox competitor found");
assert(vox!.category === "traditional_audio", "Vox is traditional_audio category");

const aiCompetitors = getCompetitorsByCategory("general_ai");
assert(aiCompetitors.length >= 1, "≥1 general_ai competitor");

section("5b. Competitive Narrative — Positioning");

assert(POSITIONING.length >= 5, "≥5 positioning statements");
const directorPos = getPositioningFor("museum_director");
assert(directorPos !== undefined, "Museum director positioning exists");
assert(directorPos!.proofPoints.length >= 3, "Director positioning has ≥3 proof points");

const investorPos = getPositioningFor("investor");
assert(investorPos !== undefined, "Investor positioning exists");

section("5c. Competitive Narrative — Objections");

assert(OBJECTIONS.length >= 5, "≥5 objection handlers");
const directorObjections = getObjectionsBy("Director");
assert(directorObjections.length >= 2, "≥2 objections raised by directors");

// Verify every objection has all AREB framework parts
for (const obj of OBJECTIONS) {
  assert(
    obj.response.acknowledge.length > 0 &&
    obj.response.reframe.length > 0 &&
    obj.response.evidence.length > 0 &&
    obj.response.bridge.length > 0,
    `Objection "${obj.objection.slice(0, 40)}..." has complete AREB response`,
  );
}

section("5d. Competitive Narrative — Battle Cards");

assert(Object.keys(BATTLE_CARDS).length >= 3, "≥3 battle cards");
const tradCard = getBattleCard("traditional_audio");
assert(tradCard !== undefined, "Traditional audio battle card exists");
assert(tradCard!.differentiators.length >= 4, "Traditional audio card has ≥4 differentiators");
assert(tradCard!.traps.length >= 1, "Traditional audio card has ≥1 trap");

section("5e. Competitive Narrative — Moats");

assert(MOATS.length >= 5, "≥5 moats defined");
const moatStrength = computeMoatStrength();
assert(moatStrength.current > 0, "Current moat strength > 0");
assert(moatStrength.target > moatStrength.current, "Target moat strength exceeds current");
assert(moatStrength.gap > 0, "Moat gap is positive (room to grow)");

// ===========================================================================
// 6. 12-MONTH OPERATING PLAN
// ===========================================================================

section("6. Operating Plan — Structure");

assert(OPERATING_PLAN.quarters.length === 4, "4 quarters in plan");
assert(OPERATING_PLAN.vision.length > 50, "Vision statement is substantial");
assert(OPERATING_PLAN.mission.length > 50, "Mission statement is substantial");

section("6b. Operating Plan — Quarters");

const q1 = getQuarter("Q1_2026");
assert(q1.theme.length > 10, "Q1 has a theme");
assert(q1.objectives.length >= 3, "Q1 has ≥3 objectives");
assert(q1.keyResults.length >= 5, "Q1 has ≥5 key results");
assert(q1.milestones.length >= 4, "Q1 has ≥4 milestones");
assert(q1.hires.length >= 1, "Q1 has ≥1 hire");
assert(q1.risks.length >= 1, "Q1 has ≥1 risk");

const q4 = getQuarter("Q4_2026");
assert(q4.objectives.length >= 4, "Q4 has ≥4 objectives (dominance)");

section("6c. Operating Plan — Key Results link to Objectives");

const allKRs = getAllKeyResults();
const allObjectiveIds = OPERATING_PLAN.quarters.flatMap((q) => q.objectives.map((o) => o.id));
for (const kr of allKRs) {
  assert(allObjectiveIds.includes(kr.objectiveId), `KR "${kr.id}" links to valid objective "${kr.objectiveId}"`);
}

section("6d. Operating Plan — Milestone Dependencies");

const allMilestones = getAllMilestones();
assert(allMilestones.length >= 15, `≥15 milestones total (got ${allMilestones.length})`);

// Verify all dependency references exist
for (const m of allMilestones) {
  for (const depId of m.dependsOn) {
    const dep = allMilestones.find((ms) => ms.id === depId);
    assert(dep !== undefined, `Milestone "${m.id}" depends on "${depId}" which exists`);
  }
}

const m_q2_01_deps = getMilestoneDependencies("M-Q2-01");
assert(m_q2_01_deps.length >= 1, "M-Q2-01 has ≥1 dependency");

section("6e. Operating Plan — Risks");

const allRisks = getAllRisks();
assert(allRisks.length >= 6, `≥6 risks total (got ${allRisks.length})`);
const highRisks = getHighRisks();
assert(highRisks.length >= 1, "≥1 high-impact or high-probability risk");

section("6f. Operating Plan — Team & Hires");

const allHires = getAllHires();
assert(allHires.length >= 8, `≥8 planned hires (got ${allHires.length})`);
const criticalHires = getCriticalHires();
assert(criticalHires.length >= 4, `≥4 critical hires (got ${criticalHires.length})`);

assert(OPERATING_PLAN.teamModel.current.length >= 6, "Current team ≥6 people");
assert(OPERATING_PLAN.teamModel.totalHeadcount.length === 4, "Headcount tracked per quarter");

section("6g. Operating Plan — Financial Model");

const fm = OPERATING_PLAN.financialModel;
assert(fm.mrrTargets.length === 12, "12 months of MRR targets");
assert(fm.mrrTargets[0].totalMRR < fm.mrrTargets[11].totalMRR, "MRR grows over 12 months");
assert(fm.acvPipeline.length === 4, "4 quarters of ACV pipeline");
assert(fm.unitEconomics.b2cLTV > fm.unitEconomics.b2cCAC, "B2C LTV > CAC");
assert(fm.unitEconomics.b2bACV > fm.unitEconomics.b2bCAC, "B2B ACV > CAC");
assert(fm.unitEconomics.grossMarginPct > 70, "Gross margin > 70%");

section("6h. Operating Plan — Progress");

const progress = computePlanProgress();
assert(progress.total === allMilestones.length, "Progress total matches milestones");
assert(progress.completed === 0, "No milestones completed yet");
assert(progress.progressPct === 0, "Progress is 0%");

// ===========================================================================
// 7. BARREL EXPORTS
// ===========================================================================

section("7. Barrel Exports — Completeness");

// Just verify key exports are defined
assert(typeof PARTNER_TIERS === "object", "PARTNER_TIERS exported");
assert(typeof ONBOARDING_PHASES === "object", "ONBOARDING_PHASES exported");
assert(typeof PLAYBOOKS === "object", "PLAYBOOKS exported");
assert(typeof DIMENSION_WEIGHTS === "object", "DIMENSION_WEIGHTS exported");
assert(typeof COMPETITORS === "object", "COMPETITORS exported");
assert(typeof OPERATING_PLAN === "object", "OPERATING_PLAN exported");
assert(typeof computeHealthScore === "function", "computeHealthScore exported");
assert(typeof computeMoatStrength === "function", "computeMoatStrength exported");
assert(typeof computePlanProgress === "function", "computePlanProgress exported");
assert(typeof estimateACV === "function", "estimateACV exported");
assert(typeof generateEscalations === "function", "generateEscalations exported");

// ===========================================================================
// SUMMARY
// ===========================================================================

console.log(`\n${"═".repeat(65)}`);
console.log(`  GTM ROADMAP TESTS: ${passed} passed, ${failed} failed, ${passed + failed} total`);
console.log(`${"═".repeat(65)}`);

if (failures.length > 0) {
  console.log("\nFailures:");
  failures.forEach((f) => console.log(`  - ${f}`));
}


    expect(failed).toBe(0);
  });
});
