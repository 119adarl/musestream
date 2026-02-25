/**
 * =============================================================================
 * B2B OPERATING SYSTEM — Comprehensive test suite
 * =============================================================================
 */

import assert from "node:assert";

// ── Partner Lifecycle ───────────────────────────────────────────────
import {
  LIFECYCLE_STAGES,
  VALID_TRANSITIONS,
  isValidTransition,
  transitionPartner,
  getStage,
  daysInCurrentStage,
  isSLABreached,
  getPipelineSummary,
  createPartnerRecord,
} from "../src/lib/b2b-os/partner-lifecycle";
import type { PartnerRecord } from "../src/lib/b2b-os/partner-lifecycle";

// ── Admin Workflows ─────────────────────────────────────────────────
import {
  ROLE_PERMISSIONS,
  DEFAULT_APPROVAL_CHAINS,
  hasPermission,
  createIngestionBatch,
  submitBatch,
  recordProcessingResults,
  processApproval,
  scheduleForPublishing,
  publishBatch,
  getPendingApprovals,
} from "../src/lib/b2b-os/admin-workflows";
import type { PublishingWindow, ProcessingResult } from "../src/lib/b2b-os/admin-workflows";

// ── Partner Dashboard ───────────────────────────────────────────────
import {
  KPI_CATALOG,
  evaluateKPI,
  computeTrend,
  computeHealthScore,
  generateInsights,
  generateRecommendations,
  getAvailableKPIs,
  createDefaultReportConfig,
} from "../src/lib/b2b-os/partner-dashboard";
import type { KPIValue } from "../src/lib/b2b-os/partner-dashboard";

// ── Contract Feature Flags ──────────────────────────────────────────
import {
  CONTRACT_FEATURES,
  TIER_SECURITY_POLICIES,
  isFeatureEnabled,
  getEnabledFeatures,
  getLegalReviewRequired,
  createSecurityPolicy,
  validateDataAccess,
  checkDataResidency,
  generateExportManifest,
} from "../src/lib/b2b-os/contract-feature-flags";

// ── QBR Reports ─────────────────────────────────────────────────────
import {
  generateQBR,
  advanceQBR,
  getQBRSchedule,
} from "../src/lib/b2b-os/qbr-reports";
import { describe, it, expect } from "vitest";

describe("B2b Os", () => {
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
    console.log(`  ✓ ${name}`);
  } catch (err: any) {
    failed++;
    failures.push(`${name}: ${err.message}`);
    console.log(`  ✗ ${name}`);
    console.log(`    ${err.message}`);
  }
}

// =============================================================================
// 1. PARTNER LIFECYCLE TESTS
// =============================================================================

console.log("\n── Partner Lifecycle ─────────────────────────────────────");

test("all 8 lifecycle stages are defined", () => {
  assert.strictEqual(LIFECYCLE_STAGES.length, 8);
  const stageIds = LIFECYCLE_STAGES.map((s) => s.stage);
  assert(stageIds.includes("lead"));
  assert(stageIds.includes("qualified"));
  assert(stageIds.includes("pilot"));
  assert(stageIds.includes("negotiation"));
  assert(stageIds.includes("onboarding"));
  assert(stageIds.includes("active"));
  assert(stageIds.includes("expansion"));
  assert(stageIds.includes("churned"));
});

test("each stage has entry criteria, exit criteria, and automation triggers", () => {
  for (const stage of LIFECYCLE_STAGES) {
    assert(stage.entryCriteria.length > 0, `${stage.stage} missing entry criteria`);
    assert(stage.exitCriteria.length > 0, `${stage.stage} missing exit criteria`);
    assert(stage.automationTriggers.length > 0, `${stage.stage} missing automation triggers`);
    assert(stage.kpis.length > 0, `${stage.stage} missing KPIs`);
  }
});

test("valid transitions form a complete pipeline", () => {
  assert(isValidTransition("lead", "qualified"));
  assert(isValidTransition("qualified", "pilot"));
  assert(isValidTransition("pilot", "negotiation"));
  assert(isValidTransition("negotiation", "onboarding"));
  assert(isValidTransition("onboarding", "active"));
  assert(isValidTransition("active", "expansion"));
  assert(isValidTransition("expansion", "active"));
  // All stages except onboarding can churn
  assert(isValidTransition("lead", "churned"));
  assert(isValidTransition("active", "churned"));
  // Win-back: churned → lead
  assert(isValidTransition("churned", "lead"));
});

test("invalid transitions are rejected", () => {
  assert(!isValidTransition("lead", "active"));
  assert(!isValidTransition("pilot", "onboarding"));
  assert(!isValidTransition("active", "lead"));
  assert(!isValidTransition("onboarding", "churned"));
});

test("createPartnerRecord creates a valid partner in lead stage", () => {
  const partner = createPartnerRecord("mus-001", "Met Museum", [
    { name: "Jane Doe", email: "jane@met.org", role: "decision_maker", primary: true },
  ]);
  assert.strictEqual(partner.currentStage, "lead");
  assert.strictEqual(partner.tier, "explore");
  assert.strictEqual(partner.contacts.length, 1);
  assert(partner.id.startsWith("partner-"));
  assert.strictEqual(partner.stageHistory.length, 0);
});

test("transitionPartner advances stage and records history", () => {
  let partner = createPartnerRecord("mus-002", "Louvre", [
    { name: "Pierre", email: "p@louvre.fr", role: "champion", primary: true },
  ]);
  partner = transitionPartner(partner, "qualified", "manual", "user-1", "Discovery call completed");
  assert.strictEqual(partner.currentStage, "qualified");
  assert.strictEqual(partner.stageHistory.length, 1);
  assert.strictEqual(partner.stageHistory[0].from, "lead");
  assert.strictEqual(partner.stageHistory[0].to, "qualified");
});

test("transitionPartner throws on invalid transition", () => {
  const partner = createPartnerRecord("mus-003", "MoMA", []);
  assert.throws(() => {
    transitionPartner(partner, "active", "manual", "user-1", "Skip ahead");
  }, /Invalid transition/);
});

test("getStage returns correct stage definition", () => {
  const pilot = getStage("pilot");
  assert.strictEqual(pilot.stage, "pilot");
  assert.strictEqual(pilot.maxDaysInStage, 60);
  assert.strictEqual(pilot.owner, "csm");
});

test("daysInCurrentStage computes correctly", () => {
  const partner = createPartnerRecord("mus-004", "Tate", []);
  const days = daysInCurrentStage(partner);
  assert(days >= 0 && days <= 1, `Expected 0-1 days, got ${days}`);
});

test("isSLABreached detects overdue stages", () => {
  const partner = createPartnerRecord("mus-005", "Prado", []);
  // Not breached on day 0
  assert(!isSLABreached(partner));
  // Simulating an old record
  const oldPartner: PartnerRecord = {
    ...partner,
    createdAt: new Date(Date.now() - 60 * 86_400_000).toISOString(),
  };
  assert(isSLABreached(oldPartner)); // Lead SLA is 30 days
});

test("getPipelineSummary aggregates partners by stage", () => {
  const partners = [
    createPartnerRecord("m1", "A", []),
    createPartnerRecord("m2", "B", []),
    createPartnerRecord("m3", "C", []),
  ];
  partners[0].dealValue.estimatedARR = 10000;
  partners[1].dealValue.estimatedARR = 20000;
  const summary = getPipelineSummary(partners);
  assert.strictEqual(summary.lead.count, 3);
  assert.strictEqual(summary.lead.totalARR, 30000);
  assert.strictEqual(summary.active.count, 0);
});

// =============================================================================
// 2. ADMIN WORKFLOW TESTS
// =============================================================================

console.log("\n── Admin Workflows ──────────────────────────────────────");

test("ROLE_PERMISSIONS defines all 6 roles", () => {
  const roles = Object.keys(ROLE_PERMISSIONS);
  assert.strictEqual(roles.length, 6);
  assert(roles.includes("owner"));
  assert(roles.includes("curator"));
  assert(roles.includes("viewer"));
});

test("owner has full permissions on all resources", () => {
  assert(hasPermission("owner", "content", "create"));
  assert(hasPermission("owner", "content", "approve"));
  assert(hasPermission("owner", "content", "publish"));
  assert(hasPermission("owner", "billing", "read"));
  assert(hasPermission("owner", "data_export", "create"));
});

test("editor cannot approve or publish", () => {
  assert(!hasPermission("editor", "content", "approve"));
  assert(!hasPermission("editor", "content", "publish"));
  assert(hasPermission("editor", "content", "create"));
  assert(hasPermission("editor", "content", "update"));
});

test("viewer has read-only access", () => {
  assert(hasPermission("viewer", "content", "read"));
  assert(!hasPermission("viewer", "content", "create"));
  assert(!hasPermission("viewer", "content", "update"));
  assert(!hasPermission("viewer", "settings", "read")); // no settings
});

test("DEFAULT_APPROVAL_CHAINS covers all content types", () => {
  const types = ["collection_data", "floor_plan", "images", "audio_raw", "exhibition_info", "historical_docs", "wayfinding", "accessibility"];
  for (const t of types) {
    assert(t in DEFAULT_APPROVAL_CHAINS, `Missing chain for ${t}`);
  }
});

test("createIngestionBatch creates valid batch in draft status", () => {
  const batch = createIngestionBatch("tn-001", "mus-001", "curator-1", "curator", "collection_data", 50);
  assert.strictEqual(batch.status, "draft");
  assert.strictEqual(batch.itemCount, 50);
  assert.strictEqual(batch.contentType, "collection_data");
  assert(batch.approvalChain.length > 0);
  assert.strictEqual(batch.auditLog.length, 1);
  assert.strictEqual(batch.auditLog[0].action, "created");
});

test("submitBatch advances to submitted state", () => {
  let batch = createIngestionBatch("tn-001", "mus-001", "editor-1", "editor", "images", 25);
  batch = submitBatch(batch, "editor-1", "editor");
  assert.strictEqual(batch.status, "submitted");
  assert.strictEqual(batch.auditLog.length, 2);
});

test("submitBatch rejects invalid role", () => {
  const batch = createIngestionBatch("tn-001", "mus-001", "viewer-1", "viewer", "images", 10);
  assert.throws(() => {
    submitBatch(batch, "viewer-1", "viewer");
  }, /cannot submit/);
});

test("recordProcessingResults auto-approves first step if quality high", () => {
  let batch = createIngestionBatch("tn-001", "mus-001", "editor-1", "editor", "collection_data", 30);
  batch = { ...batch, status: "processing" };
  const results: ProcessingResult = {
    toursGenerated: 3,
    narrationsGenerated: 45,
    qualityScore: 96, // Above 95 threshold
    issues: [],
    durationSec: 120,
    completedAt: new Date().toISOString(),
  };
  batch = recordProcessingResults(batch, results);
  assert.strictEqual(batch.status, "review");
  assert.strictEqual(batch.processingResults?.qualityScore, 96);
  // First step should be auto-approved
  assert.strictEqual(batch.approvalChain[0].decision, "approved");
  assert.strictEqual(batch.approvalChain[0].decidedBy, "system");
});

test("processApproval approves step and checks role hierarchy", () => {
  let batch = createIngestionBatch("tn-001", "mus-001", "editor-1", "editor", "exhibition_info", 5);
  batch = { ...batch, status: "review" };
  batch = processApproval(batch, "curator_review", "approved", "curator-1", "curator", "Looks good!");
  const step = batch.approvalChain.find((s) => s.stepId === "curator_review");
  assert.strictEqual(step?.decision, "approved");
  assert.strictEqual(step?.comments, "Looks good!");
  // Single approval chain → should be approved
  assert.strictEqual(batch.status, "approved");
});

test("processApproval rejects and sends to revision", () => {
  let batch = createIngestionBatch("tn-001", "mus-001", "editor-1", "editor", "exhibition_info", 5);
  batch = { ...batch, status: "review" };
  batch = processApproval(batch, "curator_review", "rejected", "curator-1", "curator", "Needs rework");
  assert.strictEqual(batch.status, "revision");
});

test("publishing workflow: schedule and publish", () => {
  let batch = createIngestionBatch("tn-001", "mus-001", "curator-1", "curator", "exhibition_info", 3);
  batch = { ...batch, status: "review" };
  batch = processApproval(batch, "curator_review", "approved", "curator-1", "curator");
  assert.strictEqual(batch.status, "approved");

  const window: PublishingWindow = {
    id: "pw-001",
    name: "Spring Exhibition Launch",
    opensAt: "2026-03-15T09:00:00Z",
    closesAt: "2026-03-20T23:59:59Z",
    autoPublish: false,
    batchIds: [batch.id],
    status: "upcoming",
  };
  batch = scheduleForPublishing(batch, window, "admin-1", "admin");
  assert.strictEqual(batch.status, "scheduled");
  assert.strictEqual(batch.publishingWindow?.name, "Spring Exhibition Launch");

  batch = publishBatch(batch, "admin-1", "admin");
  assert.strictEqual(batch.status, "published");
});

test("getPendingApprovals finds actionable items for a role", () => {
  let batch1 = createIngestionBatch("tn-001", "mus-001", "editor-1", "editor", "collection_data", 20);
  batch1 = { ...batch1, status: "review" };
  // First step needs editor approval
  const pending = getPendingApprovals([batch1], "editor");
  assert(pending.length > 0);
  assert(pending.some((p) => p.step.requiredRole === "editor"));
});

// =============================================================================
// 3. PARTNER DASHBOARD TESTS
// =============================================================================

console.log("\n── Partner Dashboard ────────────────────────────────────");

test("KPI_CATALOG defines all expected metrics", () => {
  assert(KPI_CATALOG.length >= 18);
  const ids = KPI_CATALOG.map((k) => k.id);
  assert(ids.includes("tour_starts"));
  assert(ids.includes("completion_rate"));
  assert(ids.includes("nps"));
  assert(ids.includes("revenue_share"));
  assert(ids.includes("repeat_visit_rate"));
  assert(ids.includes("narration_quality_score"));
});

test("evaluateKPI correctly classifies metric status", () => {
  const tourStarts = KPI_CATALOG.find((k) => k.id === "tour_starts")!;
  assert.strictEqual(evaluateKPI(tourStarts, 700), "exceeding");
  assert.strictEqual(evaluateKPI(tourStarts, 500), "on_target");
  assert.strictEqual(evaluateKPI(tourStarts, 100), "below");
  assert.strictEqual(evaluateKPI(tourStarts, 30), "critical");
});

test("evaluateKPI handles lower-is-better metrics (content_freshness)", () => {
  const freshness = KPI_CATALOG.find((k) => k.id === "content_freshness")!;
  assert.strictEqual(evaluateKPI(freshness, 60), "exceeding"); // < 90 target
  assert.strictEqual(evaluateKPI(freshness, 400), "critical"); // > 365 critical
});

test("computeTrend correctly identifies trends", () => {
  const up = computeTrend(120, 100);
  assert.strictEqual(up.trend, "improving");
  assert(up.changePercent > 0);

  const down = computeTrend(80, 100);
  assert.strictEqual(down.trend, "declining");

  const flat = computeTrend(101, 100);
  assert.strictEqual(flat.trend, "stable");

  const zero = computeTrend(50, 0);
  assert.strictEqual(zero.trend, "improving");
});

test("computeHealthScore produces valid score and grade", () => {
  const goodKPIs: KPIValue[] = [
    { kpiId: "tour_starts", value: 600, trend: "improving", changePercent: 10, periodStart: "", periodEnd: "", status: "exceeding" },
    { kpiId: "nps", value: 60, trend: "stable", changePercent: 2, periodStart: "", periodEnd: "", status: "exceeding" },
    { kpiId: "revenue_share", value: 3000, trend: "improving", changePercent: 15, periodStart: "", periodEnd: "", status: "exceeding" },
  ];
  const { score, grade } = computeHealthScore(goodKPIs);
  assert(score >= 80, `Expected score >= 80, got ${score}`);
  assert(grade === "A" || grade === "B", `Expected A or B, got ${grade}`);
});

test("computeHealthScore handles empty KPIs", () => {
  const { score, grade } = computeHealthScore([]);
  assert.strictEqual(score, 50);
  assert.strictEqual(grade, "C");
});

test("generateInsights flags critical metrics", () => {
  const criticalKPIs: KPIValue[] = [
    { kpiId: "completion_rate", value: 10, trend: "declining", changePercent: -40, periodStart: "", periodEnd: "", status: "critical" },
    { kpiId: "nps", value: -10, trend: "declining", changePercent: -50, periodStart: "", periodEnd: "", status: "critical" },
  ];
  const insights = generateInsights(criticalKPIs);
  assert(insights.length >= 2);
  assert(insights.every((i) => i.type === "negative"));
});

test("generateRecommendations produces actionable suggestions", () => {
  const poorKPIs: KPIValue[] = [
    { kpiId: "completion_rate", value: 15, trend: "declining", changePercent: -30, periodStart: "", periodEnd: "", status: "critical" },
    { kpiId: "nps", value: 10, trend: "declining", changePercent: -20, periodStart: "", periodEnd: "", status: "critical" },
    { kpiId: "audio_play_rate", value: 20, trend: "stable", changePercent: 0, periodStart: "", periodEnd: "", status: "below" },
  ];
  const recs = generateRecommendations(poorKPIs);
  assert(recs.length >= 2);
  assert(recs.some((r) => r.includes("completion")));
  assert(recs.some((r) => r.includes("NPS")));
});

test("getAvailableKPIs filters by tier", () => {
  const exploreKPIs = getAvailableKPIs("explore");
  const enterpriseKPIs = getAvailableKPIs("enterprise");
  assert(enterpriseKPIs.length > exploreKPIs.length);
  // Explore shouldn't have gift_shop_conversion
  assert(!exploreKPIs.some((k) => k.id === "gift_shop_conversion"));
  // Enterprise should
  assert(enterpriseKPIs.some((k) => k.id === "gift_shop_conversion"));
});

test("createDefaultReportConfig creates tier-appropriate configs", () => {
  const exploreConfigs = createDefaultReportConfig("tn-001", "mus-001", "explore", "a@b.com", "Admin");
  assert.strictEqual(exploreConfigs.length, 1);
  assert.strictEqual(exploreConfigs[0].cadence, "weekly");

  const growthConfigs = createDefaultReportConfig("tn-002", "mus-002", "growth", "a@b.com", "Admin");
  assert.strictEqual(growthConfigs.length, 2);
  assert(growthConfigs.some((c) => c.cadence === "monthly"));
});

// =============================================================================
// 4. CONTRACT FEATURE FLAGS TESTS
// =============================================================================

console.log("\n── Contract Feature Flags ────────────────────────────────");

test("CONTRACT_FEATURES defines features across all categories", () => {
  assert(CONTRACT_FEATURES.length >= 20);
  const categories = new Set(CONTRACT_FEATURES.map((f) => f.category));
  assert(categories.has("brand_controls"));
  assert(categories.has("data_ownership"));
  assert(categories.has("export_rights"));
  assert(categories.has("privacy"));
  assert(categories.has("security"));
});

test("isFeatureEnabled respects tier defaults", () => {
  // Explore: no custom logo
  assert(!isFeatureEnabled("custom_logo", "explore"));
  // Growth: has custom logo
  assert(isFeatureEnabled("custom_logo", "growth"));
  // Enterprise: has white label
  assert(isFeatureEnabled("white_label", "enterprise"));
  // Growth: no white label
  assert(!isFeatureEnabled("white_label", "growth"));
});

test("isFeatureEnabled applies contract overrides", () => {
  // Growth normally no white label, but contract override enables it
  assert(isFeatureEnabled("white_label", "growth", { white_label: true }));
  // Enterprise normally has export_content_bundle, override disables
  assert(!isFeatureEnabled("export_content_bundle", "enterprise", { export_content_bundle: false }));
});

test("getEnabledFeatures returns correct count per tier", () => {
  const exploreFeatures = getEnabledFeatures("explore");
  const enterpriseFeatures = getEnabledFeatures("enterprise");
  assert(enterpriseFeatures.length > exploreFeatures.length);
  // Explore should have minimal features
  assert(exploreFeatures.length <= 5);
});

test("getLegalReviewRequired identifies features needing legal", () => {
  const legalRequired = getLegalReviewRequired("growth", ["white_label", "narration_exclusive_license", "export_analytics_csv"]);
  // white_label and narration_exclusive_license both need legal
  assert(legalRequired.length >= 2);
  assert(legalRequired.some((f) => f.id === "white_label"));
});

test("TIER_SECURITY_POLICIES have correct isolation levels", () => {
  const explore = TIER_SECURITY_POLICIES.explore;
  assert.strictEqual(explore.isolation.dbStrategy, "shared_schema");
  assert.strictEqual(explore.isolation.rowLevelSecurity, true);

  const enterprise = TIER_SECURITY_POLICIES.enterprise;
  assert.strictEqual(enterprise.isolation.dbStrategy, "dedicated_db");
  assert.strictEqual(enterprise.isolation.storageStrategy, "dedicated_bucket");
  assert.strictEqual(enterprise.encryption.keyManagement, "byok");
});

test("createSecurityPolicy creates valid policy with overrides", () => {
  const policy = createSecurityPolicy("tn-001", "growth", {
    accessControls: {
      ssoProvider: "saml",
      mfaRequired: true,
      ipAllowlist: ["10.0.0.0/8"],
      sessionTimeoutMin: 60,
      maxConcurrentSessions: 3,
    },
  });
  assert.strictEqual(policy.tenantId, "tn-001");
  assert.strictEqual(policy.accessControls.ssoProvider, "saml");
  assert.strictEqual(policy.accessControls.ipAllowlist.length, 1);
});

test("validateDataAccess blocks cross-tenant access", () => {
  const result = validateDataAccess("tn-001", "tn-002", "tours");
  assert.strictEqual(result.allowed, false);
  assert(result.reason.includes("Cross-tenant"));

  const sameResult = validateDataAccess("tn-001", "tn-001", "tours");
  assert.strictEqual(sameResult.allowed, true);
});

test("checkDataResidency validates processing regions", () => {
  const policy = createSecurityPolicy("tn-001", "growth");
  const allowed = checkDataResidency(policy, "us-east-1");
  assert.strictEqual(allowed.compliant, true);

  const blocked = checkDataResidency(policy, "ap-southeast-1");
  assert.strictEqual(blocked.compliant, false);
});

test("generateExportManifest respects tier export rights", () => {
  const exploreManifest = generateExportManifest("tn-001", "explore");
  // Explore: only analytics_aggregated should be included
  const exploreIncluded = exploreManifest.datasets.filter((d) => d.included);
  assert.strictEqual(exploreIncluded.length, 1);
  assert.strictEqual(exploreIncluded[0].name, "analytics_aggregated");

  const enterpriseManifest = generateExportManifest("tn-002", "enterprise");
  const enterpriseIncluded = enterpriseManifest.datasets.filter((d) => d.included);
  assert(enterpriseIncluded.length >= 4);
});

// =============================================================================
// 5. QBR REPORTS TESTS
// =============================================================================

console.log("\n── QBR Reports ──────────────────────────────────────────");

const sampleCurrentKPIs: KPIValue[] = [
  { kpiId: "tour_starts", value: 520, trend: "improving", changePercent: 12, periodStart: "2026-01-01", periodEnd: "2026-03-31", status: "exceeding" },
  { kpiId: "tour_completions", value: 370, trend: "improving", changePercent: 8, periodStart: "2026-01-01", periodEnd: "2026-03-31", status: "exceeding" },
  { kpiId: "completion_rate", value: 71, trend: "stable", changePercent: 2, periodStart: "2026-01-01", periodEnd: "2026-03-31", status: "on_target" },
  { kpiId: "unique_visitors", value: 450, trend: "improving", changePercent: 15, periodStart: "2026-01-01", periodEnd: "2026-03-31", status: "exceeding" },
  { kpiId: "nps", value: 55, trend: "stable", changePercent: 3, periodStart: "2026-01-01", periodEnd: "2026-03-31", status: "exceeding" },
  { kpiId: "star_rating", value: 4.3, trend: "stable", changePercent: 0, periodStart: "2026-01-01", periodEnd: "2026-03-31", status: "on_target" },
  { kpiId: "revenue_share", value: 2800, trend: "improving", changePercent: 20, periodStart: "2026-01-01", periodEnd: "2026-03-31", status: "exceeding" },
  { kpiId: "narration_quality_score", value: 88, trend: "stable", changePercent: 2, periodStart: "2026-01-01", periodEnd: "2026-03-31", status: "exceeding" },
];

const samplePreviousKPIs: KPIValue[] = [
  { kpiId: "tour_starts", value: 460, trend: "stable", changePercent: 0, periodStart: "2025-10-01", periodEnd: "2025-12-31", status: "on_target" },
  { kpiId: "nps", value: 52, trend: "stable", changePercent: 0, periodStart: "2025-10-01", periodEnd: "2025-12-31", status: "exceeding" },
  { kpiId: "revenue_share", value: 2300, trend: "stable", changePercent: 0, periodStart: "2025-10-01", periodEnd: "2025-12-31", status: "on_target" },
  { kpiId: "narration_quality_score", value: 86, trend: "stable", changePercent: 0, periodStart: "2025-10-01", periodEnd: "2025-12-31", status: "on_target" },
];

const sampleTopTours = [
  { tourId: "t1", tourName: "Impressionist Highlights", starts: 180, completions: 140, completionRate: 78, avgRating: 4.5, nps: 62, qualityScore: 92 },
  { tourId: "t2", tourName: "Modern Sculpture Garden", starts: 120, completions: 85, completionRate: 71, avgRating: 4.2, nps: 48, qualityScore: 87 },
];

test("generateQBR creates a complete QBR report", () => {
  const qbr = generateQBR(
    "tn-001", "mus-001", "National Gallery", "growth", "Q1", 2026,
    sampleCurrentKPIs, samplePreviousKPIs, sampleTopTours,
    "csm-alice", "director@gallery.org",
  );
  assert.strictEqual(qbr.status, "draft");
  assert.strictEqual(qbr.quarter, "Q1");
  assert.strictEqual(qbr.year, 2026);
  assert(qbr.sections.executiveSummary.healthScore > 0);
  assert(qbr.sections.executiveSummary.headline.length > 0);
  assert(qbr.sections.engagementReview.topTours.length <= 5);
  assert(qbr.sections.slaCompliance.uptimePercent > 99);
  // Growth tier: no benchmarks
  assert.strictEqual(qbr.sections.benchmarks, null);
});

test("QBR executive summary reflects health and trends", () => {
  const qbr = generateQBR(
    "tn-001", "mus-001", "National Gallery", "growth", "Q1", 2026,
    sampleCurrentKPIs, samplePreviousKPIs, sampleTopTours,
    "csm-alice", "director@gallery.org",
  );
  const es = qbr.sections.executiveSummary;
  assert(es.healthScore >= 70, `Expected health >= 70, got ${es.healthScore}`);
  assert(es.headline.includes("National Gallery"));
});

test("QBR for enterprise includes benchmarks", () => {
  const qbr = generateQBR(
    "tn-ent", "mus-ent", "Met Museum", "enterprise", "Q2", 2026,
    sampleCurrentKPIs, samplePreviousKPIs, sampleTopTours,
    "csm-bob", "vp@met.org",
  );
  assert(qbr.sections.benchmarks !== null);
  assert(qbr.sections.benchmarks!.peerCount > 0);
  assert(qbr.sections.benchmarks!.metrics.length > 0);
});

test("QBR generates action items from recommendations", () => {
  const qbr = generateQBR(
    "tn-001", "mus-001", "National Gallery", "growth", "Q1", 2026,
    sampleCurrentKPIs, samplePreviousKPIs, sampleTopTours,
    "csm-alice", "director@gallery.org",
  );
  assert(qbr.sections.actionItems.length > 0);
  // First action item should be high priority
  assert.strictEqual(qbr.sections.actionItems[0].priority, "high");
});

test("QBR detects expansion opportunity for thriving museums", () => {
  const qbr = generateQBR(
    "tn-001", "mus-001", "National Gallery", "growth", "Q1", 2026,
    sampleCurrentKPIs, samplePreviousKPIs, sampleTopTours,
    "csm-alice", "director@gallery.org",
  );
  // Health > 80 + high tour starts + high visitors → expansion
  assert(qbr.sections.expansionOpportunity !== null);
  assert.strictEqual(qbr.sections.expansionOpportunity!.recommendedTier, "enterprise");
});

test("advanceQBR follows correct workflow", () => {
  let qbr = generateQBR(
    "tn-001", "mus-001", "Gallery", "growth", "Q1", 2026,
    sampleCurrentKPIs, samplePreviousKPIs, sampleTopTours,
    "csm", "contact",
  );
  assert.strictEqual(qbr.status, "draft");

  qbr = advanceQBR(qbr, "submit_for_review", "csm");
  assert.strictEqual(qbr.status, "csm_review");

  qbr = advanceQBR(qbr, "approve", "manager");
  assert.strictEqual(qbr.status, "approved");

  qbr = advanceQBR(qbr, "deliver", "csm");
  assert.strictEqual(qbr.status, "delivered");
  assert(qbr.deliveredAt !== undefined);

  qbr = advanceQBR(qbr, "acknowledge", "museum");
  assert.strictEqual(qbr.status, "acknowledged");
});

test("advanceQBR rejects invalid transitions", () => {
  const qbr = generateQBR(
    "tn-001", "mus-001", "Gallery", "growth", "Q1", 2026,
    sampleCurrentKPIs, samplePreviousKPIs, sampleTopTours,
    "csm", "contact",
  );
  assert.throws(() => {
    advanceQBR(qbr, "approve", "manager"); // Can't approve from draft
  });
});

test("getQBRSchedule returns 4 quarters", () => {
  const schedule = getQBRSchedule(2026);
  assert.strictEqual(schedule.length, 4);
  assert.strictEqual(schedule[0].quarter, "Q1");
  assert(schedule[0].generateBy.includes("2026-03-15"));
  assert(schedule[3].quarter, "Q4");
  assert(schedule[3].deliverBy.includes("2027-01-15"));
});

// =============================================================================
// 6. CROSS-MODULE INTEGRATION TESTS
// =============================================================================

console.log("\n── Cross-Module Integration ─────────────────────────────");

test("full partner lifecycle: lead → active with dashboard", () => {
  // Create partner
  let partner = createPartnerRecord("mus-int", "Integration Museum", [
    { name: "Director", email: "dir@museum.org", role: "decision_maker", primary: true },
  ]);
  assert.strictEqual(partner.currentStage, "lead");

  // Advance through pipeline
  partner = transitionPartner(partner, "qualified", "manual", "ae-1", "Discovery done");
  partner = transitionPartner(partner, "pilot", "manual", "ae-1", "Pilot agreed");
  partner = transitionPartner(partner, "negotiation", "metric_based", "system", "Pilot success criteria met");
  partner = transitionPartner(partner, "onboarding", "approval", "ae-1", "Contract signed");
  partner = transitionPartner(partner, "active", "automated", "system", "All onboarding phases completed");

  assert.strictEqual(partner.currentStage, "active");
  assert.strictEqual(partner.stageHistory.length, 5);

  // Generate dashboard health score
  const { score, grade } = computeHealthScore(sampleCurrentKPIs);
  assert(score > 0);
  assert(["A", "B", "C", "D"].includes(grade));
});

test("content ingestion → quality check → publish → QBR", () => {
  // Ingest content
  let batch = createIngestionBatch("tn-int", "mus-int", "curator", "curator", "collection_data", 50);
  batch = submitBatch(batch, "curator", "curator");
  batch = { ...batch, status: "processing" };

  // Quality check — score 96 exceeds the auto-approve threshold of 95 for validate step
  const results: ProcessingResult = {
    toursGenerated: 5,
    narrationsGenerated: 75,
    qualityScore: 96,
    issues: [],
    durationSec: 300,
    completedAt: new Date().toISOString(),
  };
  batch = recordProcessingResults(batch, results);
  assert.strictEqual(batch.status, "review");

  // Approve
  batch = processApproval(batch, "curator_review", "approved", "curator", "curator", "Excellent quality");
  assert.strictEqual(batch.status, "approved");

  // Publish
  batch = publishBatch(batch, "admin", "admin");
  assert.strictEqual(batch.status, "published");

  // Generate QBR that reflects this
  const qbr = generateQBR(
    "tn-int", "mus-int", "Integration Museum", "growth", "Q1", 2026,
    sampleCurrentKPIs, samplePreviousKPIs, sampleTopTours,
    "csm", "contact",
  );
  assert(qbr.sections.contentReview.avgQualityScore.current > 0);
});

test("security isolation prevents cross-tenant operations", () => {
  // Tenant A tries to access Tenant B data
  const access = validateDataAccess("tn-museum-a", "tn-museum-b", "visitor_data");
  assert.strictEqual(access.allowed, false);

  // Tenant A accesses own data
  const selfAccess = validateDataAccess("tn-museum-a", "tn-museum-a", "visitor_data");
  assert.strictEqual(selfAccess.allowed, true);

  // Data residency check
  const policy = createSecurityPolicy("tn-eu-museum", "enterprise", {
    dataResidency: {
      region: "eu-central-1",
      allowedRegions: ["eu-central-1", "eu-west-1"],
      processingRegions: ["eu-central-1"],
      crossRegionAllowed: false,
    },
  });
  const euCheck = checkDataResidency(policy, "eu-central-1");
  assert.strictEqual(euCheck.compliant, true);

  const usCheck = checkDataResidency(policy, "us-east-1");
  assert.strictEqual(usCheck.compliant, false);
});

test("contract features gate dashboard access correctly", () => {
  // Explore: no analytics dashboard KPIs (penetration_rate restricted)
  const exploreKPIs = getAvailableKPIs("explore");
  assert(!exploreKPIs.some((k) => k.id === "penetration_rate"));
  assert(!exploreKPIs.some((k) => k.id === "gift_shop_conversion"));

  // Enterprise: full access
  const entKPIs = getAvailableKPIs("enterprise");
  assert(entKPIs.some((k) => k.id === "penetration_rate"));
  assert(entKPIs.some((k) => k.id === "gift_shop_conversion"));
  assert(entKPIs.some((k) => k.id === "membership_conversion"));

  // Export rights gated by contract
  const exploreExport = generateExportManifest("tn-explore", "explore");
  const entExport = generateExportManifest("tn-ent", "enterprise");
  const exploreIncluded = exploreExport.datasets.filter((d) => d.included).length;
  const entIncluded = entExport.datasets.filter((d) => d.included).length;
  assert(entIncluded > exploreIncluded);
});

// =============================================================================
// SUMMARY
// =============================================================================

console.log("\n═══════════════════════════════════════════════════════════");
console.log(`  ${passed} passed, ${failed} failed, ${passed + failed} total`);
if (failures.length > 0) {
  console.log("\n  FAILURES:");
  for (const f of failures) {
    console.log(`    • ${f}`);
  }
}
console.log("═══════════════════════════════════════════════════════════\n");



    expect(failed).toBe(0);
  });
});
