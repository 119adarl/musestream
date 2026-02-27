/**
 * =============================================================================
 * MUSEUM LAUNCH SPRINT — Test Suite
 * =============================================================================
 * Validates the sprint plan, launch checklist, launch report, and reusable
 * playbook for correctness, completeness, and internal consistency.
 * =============================================================================
 */

import {
  // Sprint Plan
  generateSprintPlan,
  getTasksForDay,
  getTasksForPhase,
  getTasksForOwner,
  getBlockerTasks,
  getRoleWorkload,
  getGates,
  getSprintProgress,
  type SprintConfig,
  type SprintDay,
  type SprintRole,

  // Launch Checklist
  LAUNCH_CHECKLIST,
  QA_SCRIPTS,
  DEVICE_MATRIX,
  DEVICE_TESTS,
  getBlockers,
  getChecksByCategory,
  isLaunchReady,
  getLaunchReadiness,
  getQAScript,
  getOnsiteScripts,
  totalOnsiteQAMinutes,

  // Launch Report
  createLaunchReportTemplate,
  COMMON_V2_IMPROVEMENTS,
  COMMON_LESSONS,
  calculateLaunchHealth,
  getVerdict,
  feedbackSentimentBreakdown,
  getActionableFeedback,
  getOpenIssues,
  getV2ByPriority,
  totalV2Effort,
  type FeedbackItem,
  type PostLaunchIssue,
  type V2Improvement,
  type LaunchReport,

  // Reusable Playbook
  INTAKE_QUESTIONS,
  SPRINT_VARIANTS,
  AUTOMATION_TARGETS,
  SCALING_METRICS,
  RISK_LIBRARY,
  STAFFING_MODELS,
  selectSprintVariant,
  getBlockingIntakeQuestions,
  getAutomationTargetsForLaunch,
  estimateTimeSaved,
  getRisksForArchetype,
  getStaffingModel,
  totalAutomationInvestmentDays,
  getScalingTarget,
} from "../src/lib/museum-launch-sprint";
import { describe, it, expect } from "vitest";

function assert(condition: unknown, msg?: string): asserts condition {
  expect(condition, msg).toBeTruthy();
}
assert.ok = (value: unknown, msg?: string) => expect(value, msg).toBeTruthy();
assert.equal = (a: unknown, b: unknown, msg?: string) => expect(a, msg).toBe(b);
assert.notEqual = (a: unknown, b: unknown, msg?: string) => expect(a, msg).not.toBe(b);
assert.deepEqual = (a: unknown, b: unknown, msg?: string) => expect(a, msg).toEqual(b);
assert.fail = (msg?: string) => { throw new Error(msg ?? "Assertion failed"); };

// =============================================================================
// HELPERS
// =============================================================================

const TEST_CONFIG: SprintConfig = {
  museumId: "test_museum_001",
  museumName: "Test Museum of Art",
  startDate: "2026-03-01",
  teamMembers: { TL: "Alice", AI: "Bob", FE: "Carol", BD: "Dave", QA: "Eve", PM: "Frank" },
  dataSource: "api",
  curatorAvailable: true,
  onsiteVisitDay: 8,
  audienceModes: ["solo", "family", "scholarly"],
  languages: ["en"],
};

let plan: SprintDay[];

// =============================================================================
// SPRINT PLAN
// =============================================================================

describe("Sprint Plan", () => {
  it("generateSprintPlan returns expected day count", () => {
    plan = generateSprintPlan(TEST_CONFIG);
    // 14 sprint days + 1 post-launch entry (covering days 15-19)
    assert.ok(plan.length >= 14, `Expected >= 14 days, got ${plan.length}`);
  });

  it("every day has a theme, standupFocus, endOfDayGate, keyRisk", () => {
    for (const day of plan) {
      assert.ok(day.theme.length > 0, `Day ${day.day} missing theme`);
      assert.ok(day.standupFocus.length > 0, `Day ${day.day} missing standupFocus`);
      assert.ok(day.endOfDayGate.length > 0, `Day ${day.day} missing endOfDayGate`);
      assert.ok(day.keyRisk.length > 0, `Day ${day.day} missing keyRisk`);
    }
  });

  it("every task has required fields", () => {
    const allTasks = plan.flatMap((d) => d.tasks);
    assert.ok(allTasks.length >= 40, `Expected >= 40 tasks, got ${allTasks.length}`);
    for (const t of allTasks) {
      assert.ok(t.id.length > 0, "Task missing id");
      assert.ok(t.name.length > 0, `Task ${t.id} missing name`);
      assert.ok(t.description.length > 0, `Task ${t.id} missing description`);
      assert.ok(t.owner.length > 0, `Task ${t.id} missing owner`);
      assert.ok(t.deliverable.length > 0, `Task ${t.id} missing deliverable`);
      assert.ok(t.doneCondition.length > 0, `Task ${t.id} missing doneCondition`);
      assert.ok(t.blockMitigation.length > 0, `Task ${t.id} missing blockMitigation`);
      assert.ok(t.estimatedHours > 0, `Task ${t.id} has zero estimatedHours`);
    }
  });

  it("task IDs are unique", () => {
    const allTasks = plan.flatMap((d) => d.tasks);
    const ids = allTasks.map((t) => t.id);
    const uniqueIds = new Set(ids);
    assert.equal(ids.length, uniqueIds.size, "Duplicate task IDs found");
  });

  it("all sprint phases are covered", () => {
    const phases = new Set(plan.map((d) => d.phase));
    const expected = ["data_foundation", "provenance_mapping", "tour_generation", "onsite_validation", "moderation_signoff", "launch_prep", "launch_day", "post_launch"];
    for (const p of expected) {
      assert.ok(phases.has(p as any), `Phase ${p} not covered in sprint`);
    }
  });

  it("getTasksForDay returns correct tasks", () => {
    const day1Tasks = getTasksForDay(plan, 1);
    assert.ok(day1Tasks.length >= 2, `Day 1 should have >= 2 tasks, got ${day1Tasks.length}`);
    assert.ok(day1Tasks.every((t) => t.day === 1));
  });

  it("getTasksForPhase returns correct tasks", () => {
    const dataFoundation = getTasksForPhase(plan, "data_foundation");
    assert.ok(dataFoundation.length >= 5, `data_foundation should have >= 5 tasks, got ${dataFoundation.length}`);
    assert.ok(dataFoundation.every((t) => t.phase === "data_foundation"));
  });

  it("getTasksForOwner returns correct tasks", () => {
    const tlTasks = getTasksForOwner(plan, "TL");
    assert.ok(tlTasks.length >= 5, `TL should own >= 5 tasks, got ${tlTasks.length}`);
    assert.ok(tlTasks.every((t) => t.owner === "TL"));
  });

  it("getBlockerTasks returns only P0_blocker tasks", () => {
    const blockers = getBlockerTasks(plan);
    assert.ok(blockers.length >= 15, `Should have >= 15 blocker tasks, got ${blockers.length}`);
    assert.ok(blockers.every((t) => t.priority === "P0_blocker"));
  });

  it("getRoleWorkload returns positive hours for every role", () => {
    const roles: SprintRole[] = ["TL", "AI", "FE", "BD", "QA", "PM"];
    for (const role of roles) {
      const hours = getRoleWorkload(plan, role);
      assert.ok(hours > 0, `${role} has zero workload`);
    }
  });

  it("getGates returns gate for every day", () => {
    const gates = getGates(plan);
    assert.equal(gates.length, plan.length);
    assert.ok(gates.every((g) => g.gate.length > 0));
  });

  it("getSprintProgress all tasks are not_started initially", () => {
    const progress = getSprintProgress(plan);
    const allTasks = plan.flatMap((d) => d.tasks);
    assert.equal(progress.not_started, allTasks.length);
    assert.equal(progress.done, 0);
    assert.equal(progress.blocked, 0);
  });

  it("no task has more than 8 estimated hours (single day constraint)", () => {
    const allTasks = plan.flatMap((d) => d.tasks);
    for (const t of allTasks) {
      assert.ok(t.estimatedHours <= 8, `Task ${t.id} exceeds 8 hours: ${t.estimatedHours}h`);
    }
  });
});

// =============================================================================
// LAUNCH CHECKLIST
// =============================================================================

describe("Launch Checklist", () => {
  it("LAUNCH_CHECKLIST has >= 25 items", () => {
    assert.ok(LAUNCH_CHECKLIST.length >= 25, `Expected >= 25 items, got ${LAUNCH_CHECKLIST.length}`);
  });

  it("every check item has required fields", () => {
    for (const c of LAUNCH_CHECKLIST) {
      assert.ok(c.id.length > 0, "Check missing id");
      assert.ok(c.name.length > 0, `Check ${c.id} missing name`);
      assert.ok(c.description.length > 0, `Check ${c.id} missing description`);
      assert.ok(c.verifiedBy.length > 0, `Check ${c.id} missing verifiedBy`);
      assert.ok(c.verificationMethod.length > 0, `Check ${c.id} missing verificationMethod`);
      assert.ok(c.expectedResult.length > 0, `Check ${c.id} missing expectedResult`);
    }
  });

  it("check IDs are unique", () => {
    const ids = LAUNCH_CHECKLIST.map((c) => c.id);
    assert.equal(ids.length, new Set(ids).size, "Duplicate check IDs");
  });

  it("getBlockers returns only blocker items", () => {
    const blockers = getBlockers();
    assert.ok(blockers.length >= 15, `Expected >= 15 blockers, got ${blockers.length}`);
    assert.ok(blockers.every((c) => c.blocker));
  });

  it("getChecksByCategory returns items for each category", () => {
    const categories: Array<"data" | "content" | "quality" | "tours" | "audio" | "wayfinding" | "analytics"> = ["data", "content", "quality", "tours", "audio", "wayfinding", "analytics"];
    for (const cat of categories) {
      const items = getChecksByCategory(cat);
      assert.ok(items.length >= 1, `Category ${cat} has no checks`);
    }
  });

  it("isLaunchReady returns false initially (all not_tested)", () => {
    assert.equal(isLaunchReady(), false);
  });

  it("getLaunchReadiness reports correct counts", () => {
    const readiness = getLaunchReadiness();
    assert.equal(readiness.ready, false);
    assert.ok(readiness.blockersTotal >= 15);
    assert.equal(readiness.blockersPassed, 0);
    assert.equal(readiness.totalItems, LAUNCH_CHECKLIST.length);
  });

  it("QA_SCRIPTS has >= 4 scripts", () => {
    assert.ok(QA_SCRIPTS.length >= 4, `Expected >= 4 QA scripts, got ${QA_SCRIPTS.length}`);
  });

  it("every QA script has steps", () => {
    for (const s of QA_SCRIPTS) {
      assert.ok(s.steps.length >= 3, `QA script ${s.id} has < 3 steps`);
      for (const step of s.steps) {
        assert.ok(step.action.length > 0, `Step ${step.stepNumber} in ${s.id} missing action`);
        assert.ok(step.expectedResult.length > 0, `Step ${step.stepNumber} in ${s.id} missing expectedResult`);
        assert.ok(step.onFail.length > 0, `Step ${step.stepNumber} in ${s.id} missing onFail`);
      }
    }
  });

  it("getQAScript returns correct script by ID", () => {
    const script = getQAScript("qa_entry_flow");
    assert.ok(script);
    assert.equal(script.id, "qa_entry_flow");
    assert.equal(script.location, "museum");
  });

  it("getOnsiteScripts returns only museum scripts", () => {
    const scripts = getOnsiteScripts();
    assert.ok(scripts.length >= 3);
    assert.ok(scripts.every((s) => s.location === "museum"));
  });

  it("totalOnsiteQAMinutes returns positive number", () => {
    const mins = totalOnsiteQAMinutes();
    assert.ok(mins > 0, `Expected positive minutes, got ${mins}`);
  });

  it("DEVICE_MATRIX has >= 4 devices", () => {
    assert.ok(DEVICE_MATRIX.length >= 4);
  });

  it("DEVICE_TESTS has >= 10 tests", () => {
    assert.ok(DEVICE_TESTS.length >= 10);
  });
});

// =============================================================================
// LAUNCH REPORT
// =============================================================================

describe("Launch Report", () => {
  it("createLaunchReportTemplate generates valid template", () => {
    const report = createLaunchReportTemplate("test_001", "Test Museum", "2026-03-14", "2026-03-01");
    assert.equal(report.museumId, "test_001");
    assert.equal(report.museumName, "Test Museum");
    assert.equal(report.launchDate, "2026-03-14");
    assert.equal(report.reportPeriodHours, 72);
    assert.equal(report.sprintDuration.totalDays, 14);
    assert.ok(report.executiveSummary.topWins.length === 3);
    assert.ok(report.executiveSummary.topConcerns.length === 3);
    assert.ok(report.visitorMetrics.modeBreakdown.length >= 5);
  });

  it("calculateLaunchHealth returns low score for empty report", () => {
    const report = createLaunchReportTemplate("t", "T", "2026-03-14", "2026-03-01");
    const health = calculateLaunchHealth(report);
    // errorRate is 0 by default (which is good), so technical health passes → score is 25
    assert.ok(health <= 25, `Expected <= 25, got ${health}`);
  });

  it("calculateLaunchHealth returns 100 for perfect report", () => {
    const report = createLaunchReportTemplate("t", "T", "2026-03-14", "2026-03-01");
    report.visitorMetrics.completionRate = 0.7;
    report.qualityMetrics.avgUserRating = 4.5;
    report.technicalMetrics.errorRate = 0.001;
    report.conversionMetrics.freeToPaidRate = 0.06;
    const health = calculateLaunchHealth(report);
    assert.equal(health, 100);
  });

  it("calculateLaunchHealth returns intermediate score for mixed report", () => {
    const report = createLaunchReportTemplate("t", "T", "2026-03-14", "2026-03-01");
    report.visitorMetrics.completionRate = 0.5;  // 70% of 25 = 17.5
    report.qualityMetrics.avgUserRating = 3.6;   // 70% of 25 = 17.5
    report.technicalMetrics.errorRate = 0.03;     // 70% of 25 = 17.5
    report.conversionMetrics.freeToPaidRate = 0.04; // 70% of 25 = 17.5
    const health = calculateLaunchHealth(report);
    assert.equal(health, 70);
  });

  it("getVerdict maps correctly", () => {
    assert.equal(getVerdict(90), "strong_launch");
    assert.equal(getVerdict(80), "strong_launch");
    assert.equal(getVerdict(70), "solid_launch");
    assert.equal(getVerdict(60), "solid_launch");
    assert.equal(getVerdict(50), "soft_launch");
    assert.equal(getVerdict(30), "troubled_launch");
  });

  it("feedbackSentimentBreakdown counts correctly", () => {
    const feedback: FeedbackItem[] = [
      { id: "f1", source: "in_app_rating", date: "2026-03-15", content: "Great!", sentiment: "positive", category: "general", actionable: false, notes: "" } as any,
      { id: "f2", source: "in_app_rating", date: "2026-03-15", content: "OK", sentiment: "neutral", category: "general", actionable: false } as any,
      { id: "f3", source: "in_app_rating", date: "2026-03-15", content: "Bad", sentiment: "negative", category: "general", actionable: true } as any,
      { id: "f4", source: "in_app_rating", date: "2026-03-15", content: "Loved it!", sentiment: "positive", category: "general", actionable: false } as any,
    ];
    const breakdown = feedbackSentimentBreakdown(feedback);
    assert.equal(breakdown.positive, 2);
    assert.equal(breakdown.neutral, 1);
    assert.equal(breakdown.negative, 1);
  });

  it("getActionableFeedback filters correctly", () => {
    const feedback: FeedbackItem[] = [
      { id: "f1", source: "in_app_rating", date: "", content: "A", sentiment: "positive", category: "general", actionable: true } as any,
      { id: "f2", source: "in_app_rating", date: "", content: "B", sentiment: "neutral", category: "general", actionable: false } as any,
    ];
    const actionable = getActionableFeedback(feedback);
    assert.equal(actionable.length, 1);
    assert.equal(actionable[0].id, "f1");
  });

  it("getOpenIssues returns open and investigating", () => {
    const issues: PostLaunchIssue[] = [
      { id: "i1", severity: "P0_critical", title: "A", description: "", discoveredVia: "", status: "open", visitorImpact: "" },
      { id: "i2", severity: "P1_high", title: "B", description: "", discoveredVia: "", status: "investigating", visitorImpact: "" },
      { id: "i3", severity: "P2_medium", title: "C", description: "", discoveredVia: "", status: "resolved", visitorImpact: "" },
    ];
    const open = getOpenIssues(issues);
    assert.equal(open.length, 2);
  });

  it("getV2ByPriority filters correctly", () => {
    const v2: V2Improvement[] = [
      { id: "v1", priority: "P0_hotfix", title: "A", description: "", rationale: "", source: "in_app_rating", effortHours: 4, owner: "AI", targetDate: "", expectedImpact: "", status: "planned" },
      { id: "v2", priority: "P1_this_week", title: "B", description: "", rationale: "", source: "in_app_rating", effortHours: 6, owner: "FE", targetDate: "", expectedImpact: "", status: "planned" },
      { id: "v3", priority: "P0_hotfix", title: "C", description: "", rationale: "", source: "in_app_rating", effortHours: 2, owner: "TL", targetDate: "", expectedImpact: "", status: "planned" },
    ];
    const hotfixes = getV2ByPriority(v2, "P0_hotfix");
    assert.equal(hotfixes.length, 2);
  });

  it("totalV2Effort sums hours", () => {
    const v2: V2Improvement[] = [
      { id: "v1", priority: "P0_hotfix", title: "", description: "", rationale: "", source: "in_app_rating", effortHours: 4, owner: "", targetDate: "", expectedImpact: "", status: "planned" },
      { id: "v2", priority: "P1_this_week", title: "", description: "", rationale: "", source: "in_app_rating", effortHours: 6, owner: "", targetDate: "", expectedImpact: "", status: "planned" },
    ];
    assert.equal(totalV2Effort(v2), 10);
  });

  it("COMMON_V2_IMPROVEMENTS has >= 5 items", () => {
    assert.ok(COMMON_V2_IMPROVEMENTS.length >= 5);
  });

  it("COMMON_LESSONS has >= 4 entries", () => {
    assert.ok(COMMON_LESSONS.length >= 4);
    for (const l of COMMON_LESSONS) {
      assert.ok(l.recommendation.length > 0, `Lesson ${l.id} missing recommendation`);
    }
  });
});

// =============================================================================
// REUSABLE PLAYBOOK
// =============================================================================

describe("Reusable Playbook", () => {
  it("INTAKE_QUESTIONS has >= 15 questions", () => {
    assert.ok(INTAKE_QUESTIONS.length >= 15, `Expected >= 15 questions, got ${INTAKE_QUESTIONS.length}`);
  });

  it("every intake question has required fields", () => {
    for (const q of INTAKE_QUESTIONS) {
      assert.ok(q.id.length > 0, "Question missing id");
      assert.ok(q.question.length > 0, `Question ${q.id} missing question text`);
      assert.ok(q.rationale.length > 0, `Question ${q.id} missing rationale`);
      assert.ok(q.answerFormat.length > 0, `Question ${q.id} missing answerFormat`);
    }
  });

  it("getBlockingIntakeQuestions returns only blocking questions", () => {
    const blocking = getBlockingIntakeQuestions();
    assert.ok(blocking.length >= 4, `Expected >= 4 blocking questions, got ${blocking.length}`);
    assert.ok(blocking.every((q) => q.blocking));
  });

  it("SPRINT_VARIANTS has >= 5 configurations", () => {
    assert.ok(SPRINT_VARIANTS.length >= 5);
  });

  it("every sprint variant has valid estimated days", () => {
    for (const v of SPRINT_VARIANTS) {
      assert.ok(v.estimatedDays >= 7, `Variant ${v.variant} has < 7 days: ${v.estimatedDays}`);
      assert.ok(v.estimatedDays <= 30, `Variant ${v.variant} has > 30 days: ${v.estimatedDays}`);
    }
  });

  it("selectSprintVariant returns express for experienced team + small museum", () => {
    const variant = selectSprintVariant("small_boutique", "api_ready", 6);
    assert.ok(variant);
    assert.equal(variant.variant, "express_7day");
  });

  it("selectSprintVariant returns standard for first museum", () => {
    const variant = selectSprintVariant("large_encyclopedic", "api_ready", 0);
    assert.ok(variant);
    assert.equal(variant.variant, "standard_14day");
  });

  it("selectSprintVariant returns custom for minimal_digital", () => {
    const variant = selectSprintVariant("historic_site", "minimal_digital", 0);
    assert.ok(variant);
    assert.equal(variant.variant, "custom");
  });

  it("selectSprintVariant returns accelerated for mid_specialty with experience", () => {
    const variant = selectSprintVariant("mid_specialty", "api_ready", 4);
    assert.ok(variant);
    assert.equal(variant.variant, "accelerated_10day");
  });

  it("AUTOMATION_TARGETS has >= 6 targets", () => {
    assert.ok(AUTOMATION_TARGETS.length >= 6);
  });

  it("getAutomationTargetsForLaunch returns more targets over time", () => {
    const atLaunch2 = getAutomationTargetsForLaunch(2);
    const atLaunch5 = getAutomationTargetsForLaunch(5);
    assert.ok(atLaunch5.length >= atLaunch2.length, "More automation should unlock with more launches");
  });

  it("estimateTimeSaved returns positive for later launches", () => {
    const saved = estimateTimeSaved(5);
    assert.ok(saved > 0, `Expected positive time saved, got ${saved}`);
  });

  it("SCALING_METRICS has >= 6 metrics", () => {
    assert.ok(SCALING_METRICS.length >= 6);
  });

  it("getScalingTarget returns different targets for different museum numbers", () => {
    const t1 = getScalingTarget("sm_sprint_days", 1);
    const t20 = getScalingTarget("sm_sprint_days", 20);
    assert.ok(t1);
    assert.ok(t20);
    assert.notEqual(t1, t20, "Museum 1 and museum 20 should have different targets");
  });

  it("RISK_LIBRARY has >= 6 entries", () => {
    assert.ok(RISK_LIBRARY.length >= 6);
  });

  it("every risk has valid probability and impact", () => {
    for (const r of RISK_LIBRARY) {
      assert.ok(["high", "medium", "low"].includes(r.probability), `Risk ${r.id} has invalid probability`);
      assert.ok(["critical", "high", "medium", "low"].includes(r.impact), `Risk ${r.id} has invalid impact`);
      assert.ok(r.mitigation.length > 0, `Risk ${r.id} missing mitigation`);
      assert.ok(r.affectedArchetypes.length > 0, `Risk ${r.id} missing affected archetypes`);
    }
  });

  it("getRisksForArchetype returns risks for large_encyclopedic", () => {
    const risks = getRisksForArchetype("large_encyclopedic");
    assert.ok(risks.length >= 3, `Expected >= 3 risks for large_encyclopedic, got ${risks.length}`);
  });

  it("STAFFING_MODELS covers 1, 2, and 4 launches/month", () => {
    assert.ok(STAFFING_MODELS.length >= 3);
    const rates = STAFFING_MODELS.map((m) => m.launchesPerMonth);
    assert.ok(rates.includes(1));
    assert.ok(rates.includes(2));
    assert.ok(rates.includes(4));
  });

  it("getStaffingModel returns correct model", () => {
    const model = getStaffingModel(2);
    assert.ok(model);
    assert.ok(model.launchesPerMonth >= 2);
    assert.ok(model.requiredRoles.length >= 4);
  });

  it("totalAutomationInvestmentDays is positive", () => {
    const days = totalAutomationInvestmentDays();
    assert.ok(days > 0);
  });
});

// =============================================================================
// CROSS-MODULE CONSISTENCY
// =============================================================================

describe("Cross-Module Consistency", () => {
  it("sprint plan covers all launch checklist categories", () => {
    const sprintPhases = new Set(plan.map((d) => d.phase));
    // Sprint must cover data, quality, tours, wayfinding, analytics, and partner aspects
    assert.ok(sprintPhases.has("data_foundation"), "Sprint missing data_foundation phase");
    assert.ok(sprintPhases.has("tour_generation"), "Sprint missing tour_generation phase");
    assert.ok(sprintPhases.has("onsite_validation"), "Sprint missing onsite_validation phase");
    assert.ok(sprintPhases.has("launch_prep"), "Sprint missing launch_prep phase");
  });

  it("every QA script location=museum is feasible during on-site days", () => {
    const onsiteDays = plan.filter((d) => d.phase === "onsite_validation");
    assert.ok(onsiteDays.length >= 1, "Need at least 1 on-site day for museum QA scripts");
  });

  it("common v2 improvements have valid priorities", () => {
    const validPriorities = ["P0_hotfix", "P1_this_week", "P2_next_sprint", "P3_backlog"];
    for (const v of COMMON_V2_IMPROVEMENTS) {
      assert.ok(validPriorities.includes(v.priority), `Invalid priority: ${v.priority}`);
    }
  });

  it("risk library archetypes match playbook archetypes", () => {
    const playbookArchetypes = new Set(SPRINT_VARIANTS.map((v) => v.archetype));
    const riskArchetypes = new Set(RISK_LIBRARY.flatMap((r) => r.affectedArchetypes));
    // Some risk archetypes may not have dedicated sprint variants yet (they use standard/custom)
    const archetypesWithoutDedicatedVariant = ["science_center", "university_gallery"];
    for (const arch of riskArchetypes) {
      assert.ok(
        playbookArchetypes.has(arch) || archetypesWithoutDedicatedVariant.includes(arch),
        `Risk archetype ${arch} not covered in sprint variants or exception list`,
      );
    }
  });

  it("staffing models cover all sprint roles", () => {
    const sprintRoles = new Set<string>(["Tech Lead", "AI/Narration Engineer", "Frontend Engineer", "QA Engineer", "Business Development", "Product Manager"]);
    for (const model of STAFFING_MODELS) {
      const modelRoles = new Set(model.requiredRoles.map((r) => r.role));
      for (const role of sprintRoles) {
        assert.ok(modelRoles.has(role), `Staffing model for ${model.launchesPerMonth}/month missing role: ${role}`);
      }
    }
  });

  it("scaling metrics have progressively better targets", () => {
    // Sprint duration should decrease from museum 1 to museum 20
    const m1 = getScalingTarget("sm_sprint_days", 1);
    const m5 = getScalingTarget("sm_sprint_days", 5);
    const m20 = getScalingTarget("sm_sprint_days", 20);
    assert.ok(m1 && m5 && m20, "Missing scaling targets");
    // Parse days from strings like "14 days"
    const d1 = parseInt(m1);
    const d5 = parseInt(m5);
    const d20 = parseInt(m20);
    assert.ok(d1 > d5, `Museum 1 (${d1}d) should take longer than museum 5 (${d5}d)`);
    assert.ok(d5 > d20, `Museum 5 (${d5}d) should take longer than museum 20 (${d20}d)`);
  });
});
