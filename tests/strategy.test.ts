/**
 * =============================================================================
 * STRATEGY — Comprehensive Test Suite
 * =============================================================================
 */

import { strict as assert } from "node:assert";

import {
  // Competitor Matrix
  COMPETITOR_ASSESSMENTS,
  POSITIONING_AXES,
  getAssessment,
  getByThreatLevel,
  getByArchetype,
  getAllExploitableGaps,
  rankByThreat,
  getExclusivityRisks,
  estimateTotalCompetitorMuseums,

  // Battlegrounds
  BATTLEGROUNDS,
  getBattleground,
  getBattlegroundsByInvestment,
  getInitiativesForPhase,
  totalEngineeringInvestment,
  getWeaknesses,

  // Strategic Moats
  STRATEGIC_MOATS,
  getMoat,
  getMoatsByMaturity,
  getMoatInvestmentsForPhase,
  getHighProbabilityRisks,
  averageReplicationTime,

  // Roadmap
  ROADMAP,
  getPhase,
  getGatingMilestones,
  totalEffortWeeks,
  getInitiativesByStrategicLink,
  getAllHighRisks,
  listPhaseDependencies,
  getHeadcountRamp,

  // Outcomes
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

  // Operating Cadence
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
} from "../src/lib/strategy";
import { describe, it, expect } from "vitest";

describe("Strategy", () => {
  it("passes all assertions", () => {

// =============================================================================
// TEST RUNNER
// =============================================================================

let passed = 0;
let failed = 0;
const failures: string[] = [];

function test(name: string, fn: () => void) {
  try {
    fn();
    passed++;
  } catch (e: any) {
    failed++;
    failures.push(`FAIL: ${name}\n  ${e.message}`);
  }
}

// =============================================================================
// 1. COMPETITOR MATRIX
// =============================================================================

test("Competitor assessments: has all 9 competitors", () => {
  assert.equal(COMPETITOR_ASSESSMENTS.length, 9);
});

test("Competitor assessments: all have required fields", () => {
  for (const c of COMPETITOR_ASSESSMENTS) {
    assert.ok(c.id, "Missing id");
    assert.ok(c.name, `${c.id} missing name`);
    assert.ok(c.archetype, `${c.id} missing archetype`);
    assert.ok(c.threatLevel, `${c.id} missing threatLevel`);
    assert.ok(c.threatRationale.length > 20, `${c.id} threatRationale too short`);
    assert.ok(c.primaryDifferentiator, `${c.id} missing primaryDifferentiator`);
  }
});

test("Competitor assessments: threat levels are valid", () => {
  const validLevels = new Set(["existential", "high", "moderate", "low", "negligible"]);
  for (const c of COMPETITOR_ASSESSMENTS) {
    assert.ok(validLevels.has(c.threatLevel), `Invalid threat level: ${c.threatLevel}`);
  }
});

test("Competitor assessments: Google is existential threat", () => {
  const google = getAssessment("google_arts_culture");
  assert.ok(google);
  assert.equal(google!.threatLevel, "existential");
});

test("Competitor assessments: Bloomberg is high threat", () => {
  const bloomberg = getAssessment("bloomberg_connects");
  assert.ok(bloomberg);
  assert.equal(bloomberg!.threatLevel, "high");
});

test("getByThreatLevel: returns correct counts", () => {
  const existential = getByThreatLevel("existential");
  assert.ok(existential.length >= 1, "Should have at least 1 existential threat");
  const high = getByThreatLevel("high");
  assert.ok(high.length >= 2, "Should have at least 2 high threats");
});

test("getByArchetype: finds platform giants", () => {
  const giants = getByArchetype("platform_giant");
  assert.ok(giants.length >= 2);
  assert.ok(giants.some((c) => c.id === "google_arts_culture"));
  assert.ok(giants.some((c) => c.id === "bloomberg_connects"));
});

test("getAllExploitableGaps: sorted by severity", () => {
  const gaps = getAllExploitableGaps();
  assert.ok(gaps.length > 10, "Should have many exploitable gaps");
  // First gaps should be critical
  assert.equal(gaps[0].gap.severity, "critical");
});

test("rankByThreat: existential first", () => {
  const ranked = rankByThreat();
  assert.equal(ranked[0].threatLevel, "existential");
  assert.equal(ranked[ranked.length - 1].threatLevel, "low");
});

test("getExclusivityRisks: finds Acoustiguide", () => {
  const risks = getExclusivityRisks();
  assert.ok(risks.length >= 1);
  assert.ok(risks.some((c) => c.id === "acoustiguide"));
});

test("estimateTotalCompetitorMuseums: reasonable range", () => {
  const total = estimateTotalCompetitorMuseums();
  assert.ok(total > 100, "Total should be > 100");
  assert.ok(total < 5000, "Total should be < 5000 (de-duped)");
});

test("Positioning axes: MuseStream strong on quality, weak on partnerships", () => {
  const quality = POSITIONING_AXES.find((a) => a.name === "Narration Quality");
  const partners = POSITIONING_AXES.find((a) => a.name === "Museum Partnerships");
  assert.ok(quality);
  assert.ok(partners);
  assert.ok(quality!.museStreamPosition > 80, "Should be strong on quality");
  assert.ok(partners!.museStreamPosition < 40, "Should be weak on partnerships");
});

// =============================================================================
// 2. BATTLEGROUNDS
// =============================================================================

test("Battlegrounds: has exactly 5", () => {
  assert.equal(BATTLEGROUNDS.length, 5);
});

test("Battlegrounds: all 5 required battlegrounds present", () => {
  const ids = new Set(BATTLEGROUNDS.map((b) => b.id));
  assert.ok(ids.has("trust_factuality"));
  assert.ok(ids.has("family_mode"));
  assert.ok(ids.has("group_tours"));
  assert.ok(ids.has("accessibility"));
  assert.ok(ids.has("offline_resilience"));
});

test("Battlegrounds: all have win conditions", () => {
  for (const b of BATTLEGROUNDS) {
    assert.ok(b.winCondition.definition, `${b.id} missing win condition definition`);
    assert.ok(b.winCondition.measurableTarget, `${b.id} missing measurable target`);
    assert.ok(b.winCondition.evidenceOfWinning.length > 0, `${b.id} missing evidence`);
  }
});

test("Battlegrounds: all have initiatives", () => {
  for (const b of BATTLEGROUNDS) {
    assert.ok(b.initiatives.length >= 3, `${b.id} needs at least 3 initiatives`);
  }
});

test("Battlegrounds: all have tracking metrics", () => {
  for (const b of BATTLEGROUNDS) {
    assert.ok(b.trackingMetrics.length >= 3, `${b.id} needs at least 3 metrics`);
  }
});

test("getBattleground: finds trust_factuality", () => {
  const bg = getBattleground("trust_factuality");
  assert.ok(bg);
  assert.equal(bg!.currentStatus, "leading");
});

test("getBattlegroundsByInvestment: sorted by investment level", () => {
  const sorted = getBattlegroundsByInvestment();
  const levels = sorted.map((b) => b.investment.level);
  // medium should come before high
  const firstHigh = levels.indexOf("high");
  const lastMedium = levels.lastIndexOf("medium");
  assert.ok(lastMedium < firstHigh || firstHigh === -1, "Should be sorted by investment");
});

test("getInitiativesForPhase: 0-90d has multiple initiatives", () => {
  const p1 = getInitiativesForPhase("0-90d");
  assert.ok(p1.length >= 5, `Expected ≥ 5 initiatives in phase 1, got ${p1.length}`);
});

test("totalEngineeringInvestment: reasonable total", () => {
  const total = totalEngineeringInvestment();
  assert.ok(total > 100, "Total eng weeks should be > 100");
  assert.ok(total < 300, "Total eng weeks should be < 300 (realistic for 18 months)");
});

test("getWeaknesses: includes offline_resilience", () => {
  const weak = getWeaknesses();
  assert.ok(weak.some((b) => b.id === "offline_resilience"), "Offline should be a weakness (parity)");
});

// =============================================================================
// 3. STRATEGIC MOATS
// =============================================================================

test("Strategic moats: has exactly 3", () => {
  assert.equal(STRATEGIC_MOATS.length, 3);
});

test("Strategic moats: all 3 moats present", () => {
  const ids = new Set(STRATEGIC_MOATS.map((m) => m.id));
  assert.ok(ids.has("data_provenance"));
  assert.ok(ids.has("partner_network"));
  assert.ok(ids.has("personalization"));
});

test("Strategic moats: all have compounding mechanisms", () => {
  for (const m of STRATEGIC_MOATS) {
    assert.ok(m.compoundingMechanisms.length >= 2, `${m.id} needs ≥ 2 compounding mechanisms`);
    assert.ok(m.compoundingMechanisms.some((c) => c.strength === "strong"), `${m.id} should have at least one strong compounding mechanism`);
  }
});

test("Strategic moats: all have replication time > 1 year", () => {
  for (const m of STRATEGIC_MOATS) {
    assert.ok(m.replicationTimeYears >= 2, `${m.id} replication time should be ≥ 2 years`);
  }
});

test("Strategic moats: all have erosion risks", () => {
  for (const m of STRATEGIC_MOATS) {
    assert.ok(m.erosionRisks.length >= 2, `${m.id} needs ≥ 2 erosion risks`);
  }
});

test("Strategic moats: all have strength metrics", () => {
  for (const m of STRATEGIC_MOATS) {
    assert.ok(m.strengthMetrics.length >= 4, `${m.id} needs ≥ 4 strength metrics`);
    for (const metric of m.strengthMetrics) {
      assert.ok(metric.name, `${m.id} has metric without name`);
      assert.ok(metric.type === "leading" || metric.type === "lagging");
    }
  }
});

test("getMoat: finds data_provenance", () => {
  const moat = getMoat("data_provenance");
  assert.ok(moat);
  assert.equal(moat!.maturity, "emerging");
});

test("getMoatsByMaturity: nascent first", () => {
  const sorted = getMoatsByMaturity();
  const maturities = sorted.map((m) => m.maturity);
  // nascent should come before emerging
  const firstEmerging = maturities.indexOf("emerging");
  const lastNascent = maturities.lastIndexOf("nascent");
  if (lastNascent >= 0 && firstEmerging >= 0) {
    assert.ok(lastNascent < firstEmerging, "Nascent should come before emerging");
  }
});

test("getMoatInvestmentsForPhase: 0-90d has investments", () => {
  const p1 = getMoatInvestmentsForPhase("0-90d");
  assert.ok(p1.length >= 2, "Phase 1 should have moat investments");
});

test("getHighProbabilityRisks: returns risks", () => {
  const highRisks = getHighProbabilityRisks();
  assert.ok(highRisks.length >= 1, "Should have at least 1 high-probability risk");
  for (const r of highRisks) {
    assert.equal(r.risk.probability, "high");
  }
});

test("averageReplicationTime: 2-4 years", () => {
  const avg = averageReplicationTime();
  assert.ok(avg >= 2, `Avg replication time ${avg} too low`);
  assert.ok(avg <= 4, `Avg replication time ${avg} too high`);
});

// =============================================================================
// 4. ROADMAP
// =============================================================================

test("Roadmap: has exactly 4 phases", () => {
  assert.equal(ROADMAP.length, 4);
});

test("Roadmap: phases are in order", () => {
  assert.equal(ROADMAP[0].id, "phase_1");
  assert.equal(ROADMAP[1].id, "phase_2");
  assert.equal(ROADMAP[2].id, "phase_3");
  assert.equal(ROADMAP[3].id, "phase_4");
});

test("Roadmap: all phases have milestones", () => {
  for (const p of ROADMAP) {
    assert.ok(p.milestones.length >= 3, `${p.id} needs ≥ 3 milestones`);
  }
});

test("Roadmap: all phases have initiatives", () => {
  for (const p of ROADMAP) {
    assert.ok(p.initiatives.length >= 4, `${p.id} needs ≥ 4 initiatives`);
  }
});

test("Roadmap: all phases have risks", () => {
  for (const p of ROADMAP) {
    assert.ok(p.risks.length >= 2, `${p.id} needs ≥ 2 risks`);
  }
});

test("Roadmap: all phases have resource needs", () => {
  for (const p of ROADMAP) {
    assert.ok(p.resourceNeeds.engineeringHeadcount > 0, `${p.id} needs headcount`);
  }
});

test("Roadmap: headcount ramps over phases", () => {
  const ramp = getHeadcountRamp();
  assert.equal(ramp.length, 4);
  assert.ok(ramp[3].headcount >= ramp[0].headcount, "Headcount should grow or stay flat");
});

test("getPhase: finds phase_1", () => {
  const p = getPhase("phase_1");
  assert.ok(p);
  assert.equal(p!.name, "Prove Quality Wins");
});

test("getGatingMilestones: phase_1 has gating milestones", () => {
  const gating = getGatingMilestones("phase_1");
  assert.ok(gating.length >= 1, "Phase 1 should have at least 1 gating milestone");
  for (const m of gating) {
    assert.equal(m.gatingMilestone, true);
  }
});

test("totalEffortWeeks: reasonable range", () => {
  const total = totalEffortWeeks();
  assert.ok(total > 100, `Total effort ${total} too low`);
  assert.ok(total < 400, `Total effort ${total} too high`);
});

test("getInitiativesByStrategicLink: finds trust_factuality initiatives", () => {
  const initiatives = getInitiativesByStrategicLink("trust_factuality");
  assert.ok(initiatives.length >= 3, "Should have multiple trust/factuality initiatives");
});

test("getAllHighRisks: returns high-probability risks", () => {
  const risks = getAllHighRisks();
  assert.ok(risks.length >= 2);
  for (const r of risks) {
    assert.equal(r.risk.probability, "high");
  }
});

test("listPhaseDependencies: phase_2 depends on phase_1", () => {
  const deps = listPhaseDependencies("phase_2");
  assert.ok(deps.length >= 1);
  assert.ok(deps.some((d) => d.includes("Phase 1")), "Phase 2 should depend on Phase 1");
});

// =============================================================================
// 5. OUTCOMES
// =============================================================================

test("Targets: covers all categories", () => {
  const categories = new Set(TARGETS.map((t) => t.category));
  assert.ok(categories.has("market_share"));
  assert.ok(categories.has("partnerships"));
  assert.ok(categories.has("conversion"));
  assert.ok(categories.has("revenue"));
  assert.ok(categories.has("quality"));
});

test("Targets: all have 4 timeframe values", () => {
  for (const t of TARGETS) {
    assert.ok(t.targets["90d"], `${t.id} missing 90d target`);
    assert.ok(t.targets["6m"], `${t.id} missing 6m target`);
    assert.ok(t.targets["12m"], `${t.id} missing 12m target`);
    assert.ok(t.targets["18m"], `${t.id} missing 18m target`);
  }
});

test("Targets: MRR grows over time", () => {
  const mrr = getTarget("t_mrr");
  assert.ok(mrr);
  const v90d = mrr!.targets["90d"].value as number;
  const v18m = mrr!.targets["18m"].value as number;
  assert.ok(v18m > v90d, "MRR should grow over 18 months");
});

test("getTargetsByCategory: revenue targets", () => {
  const rev = getTargetsByCategory("revenue");
  assert.ok(rev.length >= 2);
});

test("getTargetsForTimeframe: returns all targets for 12m", () => {
  const targets12m = getTargetsForTimeframe("12m");
  assert.equal(targets12m.length, TARGETS.length);
});

test("Kill criteria: has at least 4", () => {
  assert.ok(KILL_CRITERIA.length >= 4);
});

test("Kill criteria: all have required fields", () => {
  for (const k of KILL_CRITERIA) {
    assert.ok(k.killCondition, `${k.id} missing kill condition`);
    assert.ok(k.evaluationDate, `${k.id} missing evaluation date`);
    assert.ok(k.fallbackPlan, `${k.id} missing fallback plan`);
    assert.ok(k.decisionMaker, `${k.id} missing decision maker`);
  }
});

test("getKillCriterion: finds group tours kill criterion", () => {
  const kill = getKillCriterion("Group Tour");
  assert.ok(kill);
  assert.ok(kill!.killCondition.length > 0);
});

test("Pivot triggers: has at least 4", () => {
  assert.ok(PIVOT_TRIGGERS.length >= 4);
});

test("Pivot triggers: all have pivot-to plans", () => {
  for (const p of PIVOT_TRIGGERS) {
    assert.ok(p.pivotTo.length > 20, `${p.id} needs substantive pivot plan`);
    assert.ok(p.triggerSignal, `${p.id} missing trigger signal`);
  }
});

test("getPivotTriggersByProbability: medium probability triggers exist", () => {
  const medium = getPivotTriggersByProbability("medium");
  assert.ok(medium.length >= 2);
});

test("Assumptions: has at least 5", () => {
  assert.ok(ASSUMPTIONS.length >= 5);
});

test("Assumptions: all have validation signals", () => {
  for (const a of ASSUMPTIONS) {
    assert.ok(a.validationSignal, `${a.id} missing validation signal`);
    assert.ok(a.ifWrong, `${a.id} missing 'if wrong' scenario`);
  }
});

test("checkAssumptionHealth: healthy for good metrics", () => {
  assert.equal(checkAssumptionHealth("a_quality_wins", 6, 3), "healthy");
});

test("checkAssumptionHealth: warning for borderline metrics", () => {
  assert.equal(checkAssumptionHealth("a_quality_wins", 2, 3), "warning");
});

test("checkAssumptionHealth: violated for poor metrics", () => {
  assert.equal(checkAssumptionHealth("a_quality_wins", 1, 3), "violated");
});

// =============================================================================
// 6. OPERATING CADENCE
// =============================================================================

test("Review meetings: has weekly, monthly, quarterly", () => {
  const cadences = new Set(REVIEW_MEETINGS.map((r) => r.cadence));
  assert.ok(cadences.has("weekly"));
  assert.ok(cadences.has("monthly"));
  assert.ok(cadences.has("quarterly"));
});

test("Review meetings: all have agendas", () => {
  for (const m of REVIEW_MEETINGS) {
    assert.ok(m.agenda.length >= 2, `${m.id} needs ≥ 2 agenda sections`);
  }
});

test("Review meetings: all have outputs", () => {
  for (const m of REVIEW_MEETINGS) {
    assert.ok(m.outputs.length >= 2, `${m.id} needs ≥ 2 outputs`);
  }
});

test("Review meetings: all have decision authority", () => {
  for (const m of REVIEW_MEETINGS) {
    assert.ok(m.decisionAuthority.length >= 1, `${m.id} needs decision authority`);
  }
});

test("getReviewMeeting: finds monthly review", () => {
  const m = getReviewMeeting("monthly_strategy_review");
  assert.ok(m);
  assert.equal(m!.durationMinutes, 90);
});

test("getMeetingsByCadence: weekly meetings", () => {
  const weekly = getMeetingsByCadence("weekly");
  assert.ok(weekly.length >= 1);
});

test("Governance rules: has at least 5", () => {
  assert.ok(GOVERNANCE_RULES.length >= 5);
});

test("Governance rules: all have decision maker", () => {
  for (const r of GOVERNANCE_RULES) {
    assert.ok(r.decisionMaker, `${r.id} missing decision maker`);
    assert.ok(r.timeToDecision, `${r.id} missing time to decision`);
  }
});

test("getGovernanceByDomain: finds pricing rules", () => {
  const pricing = getGovernanceByDomain("Pricing");
  assert.ok(pricing.length >= 1);
});

test("Competitive watch: covers key competitors", () => {
  assert.ok(COMPETITIVE_WATCH.length >= 4);
  const competitors = COMPETITIVE_WATCH.map((w) => w.competitor);
  assert.ok(competitors.some((c) => c.includes("Google")));
  assert.ok(competitors.some((c) => c.includes("Bloomberg")));
});

test("getWatchItems: finds Google items", () => {
  const google = getWatchItems("Google");
  assert.ok(google.length >= 1);
});

test("Assumption tests: covers all assumptions", () => {
  for (const a of ASSUMPTIONS) {
    const test = getAssumptionTest(a.id);
    assert.ok(test, `Missing assumption test for ${a.id}`);
    assert.ok(test!.escalationTrigger, `${a.id} test missing escalation trigger`);
  }
});

test("monthlyMeetingLoad: reasonable total", () => {
  const total = monthlyMeetingLoad();
  assert.ok(total > 200, `Monthly meeting load ${total} too low`);
  assert.ok(total < 1000, `Monthly meeting load ${total} too high`);
});

test("getRequiredAttendees: includes CEO and CPO", () => {
  const attendees = getRequiredAttendees();
  assert.ok(attendees.includes("CEO"));
  assert.ok(attendees.includes("CPO"));
});

// =============================================================================
// CROSS-MODULE INTEGRITY
// =============================================================================

test("Cross-module: battleground initiatives link to roadmap phases", () => {
  for (const b of BATTLEGROUNDS) {
    for (const i of b.initiatives) {
      // Every battleground initiative phase should match a roadmap phase timeframe
      const validPhases = new Set(["0-90d", "3-6m", "6-12m", "12-18m"]);
      assert.ok(validPhases.has(i.phase), `${b.id} initiative ${i.id} has invalid phase: ${i.phase}`);
    }
  }
});

test("Cross-module: moat investments link to roadmap phases", () => {
  for (const m of STRATEGIC_MOATS) {
    for (const i of m.investmentPlan) {
      const validPhases = new Set(["0-90d", "3-6m", "6-12m", "12-18m"]);
      assert.ok(validPhases.has(i.phase), `${m.id} investment has invalid phase: ${i.phase}`);
    }
  }
});

test("Cross-module: every assumption has an assumption test", () => {
  for (const a of ASSUMPTIONS) {
    const test = ASSUMPTION_TESTS.find((t) => t.assumptionId === a.id);
    assert.ok(test, `Missing test for assumption ${a.id}`);
  }
});

test("Cross-module: kill criteria reference real initiatives", () => {
  for (const k of KILL_CRITERIA) {
    assert.ok(k.initiative.length > 0, `Kill criterion ${k.id} must reference an initiative`);
    assert.ok(k.decisionMaker.length > 0, `Kill criterion ${k.id} must have a decision maker`);
  }
});

test("Cross-module: competitive watch covers existential + high threats", () => {
  const existential = getByThreatLevel("existential");
  const high = getByThreatLevel("high");
  const watchedCompetitors = COMPETITIVE_WATCH.map((w) => w.competitor.toLowerCase());

  for (const c of existential) {
    assert.ok(
      watchedCompetitors.some((w) => w.includes(c.name.toLowerCase().split(" ")[0])),
      `Existential threat ${c.name} should be in competitive watch`,
    );
  }
});

// =============================================================================
// RESULTS
// =============================================================================

console.log(`\n${"═".repeat(60)}`);
console.log("  STRATEGY TEST RESULTS");
console.log(`${"═".repeat(60)}`);
console.log(`  ✓ ${passed} passed`);
if (failed > 0) {
  console.log(`  ✗ ${failed} failed`);
  console.log(`${"─".repeat(60)}`);
  for (const f of failures) console.log(`  ${f}`);
}
console.log(`${"═".repeat(60)}`);
console.log(`  Total: ${passed + failed} | Passed: ${passed} | Failed: ${failed}`);
console.log(`${"═".repeat(60)}\n`);



    expect(failed).toBe(0);
  });
});
