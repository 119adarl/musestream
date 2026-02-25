/**
 * =============================================================================
 * TRUST & PROVENANCE TRANSPARENCY TEST SUITE
 * =============================================================================
 *
 * Validates:
 *   1.  Trust types & constants integrity
 *   2.  Trust score computation (signals → score → level)
 *   3.  Signal builders (provenance, confidence, freshness, curator)
 *   4.  Claim-level trust assessment
 *   5.  Stop-level aggregation
 *   6.  Tour-level aggregation
 *   7.  Curator review processing
 *   8.  UX copy (multi-language)
 *   9.  API response builders
 *  10.  Barrel exports completeness
 *
 * =============================================================================
 */

// ---------------------------------------------------------------------------
// Minimal test harness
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

function approxEqual(a: number, b: number, tolerance: number = 1): boolean {
  return Math.abs(a - b) <= tolerance;
}

// ---------------------------------------------------------------------------
// Imports
// ---------------------------------------------------------------------------

import {
  // Types & constants
  TRUST_LEVEL_THRESHOLDS,
  TRUST_SIGNAL_WEIGHTS,
  FRESHNESS_THRESHOLDS,
  DEFAULT_FRESHNESS_THRESHOLD_DAYS,
  CURATOR_REVIEW_SCORES,
  SOURCE_TRUST_SCORES,
  // Engine
  scoreToTrustLevel,
  computeTrustScore,
  buildProvenanceSignal,
  buildConfidenceSignal,
  buildFreshnessSignal,
  buildCuratorReviewSignal,
  assessClaimTrust,
  aggregateStopTrust,
  aggregateTourTrust,
  applyCuratorReview,
  applyBatchReview,
  // Copy
  TRUST_COPY,
  getTrustCopy,
  getTrustLevelColors,
  getFreshnessLabel,
  // API
  buildStopTrustResponse,
  buildClaimTrustResponse,
  buildTourTrustResponse,
  buildVisitorReportResponse,
} from "../src/lib/trust";

import type {
  Claim,
  TrustSignals,
  StopTrustSummary,
  ClaimTrust,
  CuratorReviewAction,
  BatchCuratorReview,
} from "../src/lib/trust";
import { describe, it, expect } from "vitest";

describe("Trust Provenance", () => {
  it("passes all assertions", () => {

// ===========================================================================
// 1. TRUST TYPES & CONSTANTS
// ===========================================================================

section("1. Trust Types — Constants");

assert(TRUST_LEVEL_THRESHOLDS.verified.min === 90, "Verified threshold starts at 90");
assert(TRUST_LEVEL_THRESHOLDS.low.min === 0, "Low threshold starts at 0");
assert(TRUST_LEVEL_THRESHOLDS.high.min === 75, "High threshold starts at 75");

const weightSum = Object.values(TRUST_SIGNAL_WEIGHTS).reduce((s, w) => s + w, 0);
assert(Math.abs(weightSum - 1.0) < 0.001, `Signal weights sum to 1.0 (got ${weightSum})`);

assert(CURATOR_REVIEW_SCORES.approved === 100, "Approved curator score is 100");
assert(CURATOR_REVIEW_SCORES.rejected === 0, "Rejected curator score is 0");
assert(CURATOR_REVIEW_SCORES.unreviewed === 30, "Unreviewed curator score is 30");

assert(SOURCE_TRUST_SCORES.museum_official === 98, "Museum official source score is 98");
assert(SOURCE_TRUST_SCORES.ai_inference === 20, "AI inference source score is 20");
assert(SOURCE_TRUST_SCORES.unknown === 5, "Unknown source score is 5");

assert(DEFAULT_FRESHNESS_THRESHOLD_DAYS === 180, "Default freshness threshold is 180 days");
assert(FRESHNESS_THRESHOLDS.object_location === 30, "Object location freshness threshold is 30 days");
assert(FRESHNESS_THRESHOLDS.museum_info === 7, "Museum info freshness threshold is 7 days");

// ===========================================================================
// 2. TRUST SCORE COMPUTATION
// ===========================================================================

section("2. Score → Trust Level");

assert(scoreToTrustLevel(95) === "verified", "95 → verified");
assert(scoreToTrustLevel(90) === "verified", "90 → verified");
assert(scoreToTrustLevel(89) === "high", "89 → high");
assert(scoreToTrustLevel(75) === "high", "75 → high");
assert(scoreToTrustLevel(74) === "standard", "74 → standard");
assert(scoreToTrustLevel(55) === "standard", "55 → standard");
assert(scoreToTrustLevel(54) === "provisional", "54 → provisional");
assert(scoreToTrustLevel(35) === "provisional", "35 → provisional");
assert(scoreToTrustLevel(34) === "low", "34 → low");
assert(scoreToTrustLevel(0) === "low", "0 → low");

section("2b. Composite Trust Score");

const perfectSignals: TrustSignals = {
  provenance: buildProvenanceSignal("museum_official", "The Met Collection API", []),
  confidence: buildConfidenceSignal(95),
  freshness: buildFreshnessSignal(new Date(), "object_title"),
  curatorReview: buildCuratorReviewSignal("approved", "Dr. Smith", new Date()),
};
const perfectScore = computeTrustScore(perfectSignals);
assert(perfectScore >= 90, `Perfect signals score ≥90 (got ${perfectScore})`);

const weakSignals: TrustSignals = {
  provenance: buildProvenanceSignal("ai_inference", "AI Generation", []),
  confidence: buildConfidenceSignal(25),
  freshness: buildFreshnessSignal(new Date(Date.now() - 400 * 86400000), "interpretation"),
  curatorReview: buildCuratorReviewSignal("unreviewed"),
};
const weakScore = computeTrustScore(weakSignals);
assert(weakScore < 35, `Weak signals score < 35 (got ${weakScore})`);

// ===========================================================================
// 3. SIGNAL BUILDERS
// ===========================================================================

section("3. Provenance Signal");

const provSig = buildProvenanceSignal(
  "museum_official",
  "Met Collection API",
  [
    { type: "academic_publication", name: "Journal of Art History" },
    { type: "encyclopedia", name: "Wikipedia" },
  ],
  "https://met.api.example.com",
);
assert(provSig.primarySourceType === "museum_official", "Primary source type set");
assert(provSig.primarySourceUrl === "https://met.api.example.com", "Primary source URL set");
assert(provSig.supportingSourceCount === 2, "2 supporting sources");
assert(provSig.bestSourceType === "museum_official", "Best source is museum_official");
assert(provSig.sourceNames.length === 3, "3 total source names");
assert(provSig.score >= 90, `Museum official provenance score ≥90 (got ${provSig.score})`);

const weakProv = buildProvenanceSignal("ai_inference", "AI", []);
assert(weakProv.score <= 25, `AI inference provenance score ≤25 (got ${weakProv.score})`);

section("3b. Confidence Signal");

const highConf = buildConfidenceSignal(92, "Multiple authoritative sources agree");
assert(highConf.level === "verified", "92 confidence → verified level");
assert(highConf.reasoning === "Multiple authoritative sources agree", "Reasoning preserved");

const lowConf = buildConfidenceSignal(20);
assert(lowConf.level === "speculative", "20 confidence → speculative level");

const medConf = buildConfidenceSignal(60);
assert(medConf.level === "medium", "60 confidence → medium level");

section("3c. Freshness Signal");

const freshSig = buildFreshnessSignal(new Date(), "object_title");
assert(freshSig.daysSinceVerification === 0, "Just verified → 0 days");
assert(freshSig.isStale === false, "Just verified → not stale");
assert(freshSig.score === 100, "Just verified → score 100");

const staleSig = buildFreshnessSignal(
  new Date(Date.now() - 400 * 86400000),
  "object_title", // 365 day threshold
);
assert(staleSig.daysSinceVerification >= 399, "400 days ago → ≥399 days");
assert(staleSig.isStale === true, "400 days for 365-day threshold → stale");
assert(staleSig.score < 50, `Stale freshness score < 50 (got ${staleSig.score})`);

const museumInfoStale = buildFreshnessSignal(
  new Date(Date.now() - 10 * 86400000),
  "museum_info", // 7 day threshold
);
assert(museumInfoStale.isStale === true, "10 days for 7-day threshold → stale");

section("3d. Curator Review Signal");

const approvedSig = buildCuratorReviewSignal(
  "approved",
  "Dr. Maria Gonzalez",
  new Date("2026-01-15"),
  "Accuracy confirmed",
  "met",
);
assert(approvedSig.status === "approved", "Status is approved");
assert(approvedSig.score === 100, "Approved score is 100");
assert(approvedSig.reviewerName === "Dr. Maria Gonzalez", "Reviewer name set");
assert(approvedSig.museumId === "met", "Museum ID set");

const unreviewedSig = buildCuratorReviewSignal("unreviewed");
assert(unreviewedSig.score === 30, "Unreviewed score is 30");
assert(unreviewedSig.reviewerName === undefined, "No reviewer for unreviewed");

// ===========================================================================
// 4. CLAIM-LEVEL TRUST ASSESSMENT
// ===========================================================================

section("4. Claim Trust Assessment");

const testClaim: Claim = {
  id: "claim-001",
  stopId: "stop-001",
  tourId: "tour-001",
  claimType: "historical_fact",
  text: "This painting was completed in 1889, two months before Van Gogh's death.",
  textOffset: 120,
  textLength: 65,
};

const goodSignals: TrustSignals = {
  provenance: buildProvenanceSignal("museum_official", "Van Gogh Museum Records", [
    { type: "academic_publication", name: "Van Gogh: A Life" },
  ]),
  confidence: buildConfidenceSignal(88, "Museum records confirm date"),
  freshness: buildFreshnessSignal(new Date(Date.now() - 30 * 86400000), "historical_fact"),
  curatorReview: buildCuratorReviewSignal("approved", "Dr. Smith", new Date()),
};

const claimTrust = assessClaimTrust(testClaim, goodSignals);
assert(claimTrust.claim.id === "claim-001", "Claim ID preserved");
assert(claimTrust.trustScore > 70, `Good claim trust score > 70 (got ${claimTrust.trustScore})`);
assert(claimTrust.trustLevel === "high" || claimTrust.trustLevel === "verified", `Good claim level is high or verified (got ${claimTrust.trustLevel})`);
assert(claimTrust.badge.length > 0, "Badge text generated");
assert(claimTrust.explanation.length > 20, "Explanation generated");
assert(claimTrust.explanation.includes("Van Gogh Museum"), "Explanation mentions source");

// AI-inferred claim should be low trust
const aiClaim: Claim = { ...testClaim, id: "claim-002", claimType: "interpretation" };
const aiSignals: TrustSignals = {
  provenance: buildProvenanceSignal("ai_inference", "AI Generation", []),
  confidence: buildConfidenceSignal(25),
  freshness: buildFreshnessSignal(new Date(), "interpretation"),
  curatorReview: buildCuratorReviewSignal("unreviewed"),
};
const aiTrust = assessClaimTrust(aiClaim, aiSignals);
assert(
  aiTrust.trustLevel === "low" || aiTrust.trustLevel === "provisional",
  `AI claim is low or provisional trust (got ${aiTrust.trustLevel})`,
);
assert(aiTrust.trustScore < 45, `AI claim score < 45 (got ${aiTrust.trustScore})`);
assert(aiTrust.explanation.includes("AI") || aiTrust.explanation.includes("inferred"), "AI claim explanation mentions AI");

// ===========================================================================
// 5. STOP-LEVEL AGGREGATION
// ===========================================================================

section("5. Stop Trust Aggregation");

// Create 5 claims with varying trust
const stopClaims: ClaimTrust[] = [];
const trustLevels = [
  { source: "museum_official" as const, conf: 95, review: "approved" as const },
  { source: "museum_official" as const, conf: 90, review: "approved" as const },
  { source: "academic_publication" as const, conf: 80, review: "pending_review" as const },
  { source: "encyclopedia" as const, conf: 65, review: "unreviewed" as const },
  { source: "ai_inference" as const, conf: 30, review: "unreviewed" as const },
];

for (let i = 0; i < trustLevels.length; i++) {
  const { source, conf, review } = trustLevels[i];
  const claim: Claim = {
    id: `stop-claim-${i}`,
    stopId: "stop-starry-night",
    tourId: "tour-001",
    claimType: "historical_fact",
    text: `Test claim ${i}`,
    textOffset: i * 100,
    textLength: 50,
  };
  const signals: TrustSignals = {
    provenance: buildProvenanceSignal(source, `Source ${i}`, []),
    confidence: buildConfidenceSignal(conf),
    freshness: buildFreshnessSignal(new Date(Date.now() - i * 30 * 86400000), "historical_fact"),
    curatorReview: buildCuratorReviewSignal(review),
  };
  stopClaims.push(assessClaimTrust(claim, signals));
}

const stopTrust = aggregateStopTrust("stop-starry-night", "The Starry Night", stopClaims);

assert(stopTrust.stopId === "stop-starry-night", "Stop ID set");
assert(stopTrust.stopTitle === "The Starry Night", "Stop title set");
assert(stopTrust.totalClaims === 5, "5 claims in stop");
assert(stopTrust.overallTrustScore > 0, `Stop trust score > 0 (got ${stopTrust.overallTrustScore})`);
assert(stopTrust.curatorReview.approved === 2, "2 approved claims");
assert(stopTrust.curatorReview.unreviewed === 2, "2 unreviewed claims");
assert(stopTrust.curatorReview.pending === 1, "1 pending claim");
assert(stopTrust.summaryExplanation.length > 20, "Stop summary generated");
assert(stopTrust.whyTrustThis.length > 50, "Why trust this generated");

// Empty stop
const emptyStop = aggregateStopTrust("empty", "Empty Stop", []);
assert(emptyStop.totalClaims === 0, "Empty stop has 0 claims");
assert(emptyStop.overallTrustLevel === "low", "Empty stop is low trust");

// ===========================================================================
// 6. TOUR-LEVEL AGGREGATION
// ===========================================================================

section("6. Tour Trust Aggregation");

// Create 3 stops with the same data for simplicity
const tourStops = [
  aggregateStopTrust("s1", "Stop 1", stopClaims),
  aggregateStopTrust("s2", "Stop 2", stopClaims.slice(0, 3)),
  aggregateStopTrust("s3", "Stop 3", stopClaims.slice(0, 2)),
];

const tourTrust = aggregateTourTrust("tour-001", "met", tourStops);
assert(tourTrust.tourId === "tour-001", "Tour ID set");
assert(tourTrust.museumId === "met", "Museum ID set");
assert(tourTrust.totalStops === 3, "3 stops");
assert(tourTrust.totalClaims === 10, `10 total claims (got ${tourTrust.totalClaims})`);
assert(tourTrust.overallTrustScore > 0, `Tour trust score > 0 (got ${tourTrust.overallTrustScore})`);
assert(tourTrust.curatorApprovalPct >= 0 && tourTrust.curatorApprovalPct <= 100, "Curator approval % in range");
assert(tourTrust.freshnessPct >= 0 && tourTrust.freshnessPct <= 100, "Freshness % in range");

// ===========================================================================
// 7. CURATOR REVIEW PROCESSING
// ===========================================================================

section("7. Curator Review — Single");

const unreviewedClaim = stopClaims[3]; // The encyclopedia-based, unreviewed claim
assert(unreviewedClaim.signals.curatorReview.status === "unreviewed", "Pre-condition: unreviewed");

const reviewAction: CuratorReviewAction = {
  claimId: unreviewedClaim.claim.id,
  status: "approved",
  reviewerName: "Dr. Maria Gonzalez",
  museumId: "met",
  note: "Verified against museum records",
  reviewedAt: new Date(),
};

const updatedClaim = applyCuratorReview(unreviewedClaim, reviewAction);
assert(updatedClaim.signals.curatorReview.status === "approved", "After review: approved");
assert(updatedClaim.signals.curatorReview.reviewerName === "Dr. Maria Gonzalez", "Reviewer name updated");
assert(updatedClaim.trustScore > unreviewedClaim.trustScore, "Trust score improved after approval");

section("7b. Curator Review — Batch");

const batchReview: BatchCuratorReview = {
  stopId: "stop-starry-night",
  museumId: "met",
  reviewerName: "Dr. Chen",
  reviews: [
    { claimId: "stop-claim-3", status: "approved", note: "Confirmed" },
    { claimId: "stop-claim-4", status: "flagged", note: "Date needs correction", suggestedCorrection: "1890, not 1889" },
  ],
  reviewedAt: new Date(),
};

const batchResult = applyBatchReview(stopClaims, batchReview);
assert(batchResult.length === 5, "Batch returns all 5 claims");

const claim3Updated = batchResult.find((c) => c.claim.id === "stop-claim-3");
assert(claim3Updated?.signals.curatorReview.status === "approved", "Claim 3 approved in batch");

const claim4Updated = batchResult.find((c) => c.claim.id === "stop-claim-4");
assert(claim4Updated?.signals.curatorReview.status === "flagged", "Claim 4 flagged in batch");

// Claims NOT in the batch remain unchanged
const claim0Unchanged = batchResult.find((c) => c.claim.id === "stop-claim-0");
assert(claim0Unchanged?.signals.curatorReview.status === "approved", "Claim 0 unchanged");

// ===========================================================================
// 8. UX COPY (Multi-language)
// ===========================================================================

section("8. Trust Copy — Languages");

assert(Object.keys(TRUST_COPY).length >= 4, "at least 4 languages defined (en, es, he, fr, ...)");

const enCopy = getTrustCopy("en");
assert(enCopy.panelTitle === "Why trust this narration?", "EN panel title");
assert(enCopy.trustLevels.verified.badge === "Verified", "EN verified badge");
assert(enCopy.howWeWork.length === 5, "EN has 5 'how we work' steps");
assert(enCopy.curatorStatus.approved.badge === "Curator-approved", "EN curator approved badge");

const esCopy = getTrustCopy("es");
assert(esCopy.trustLevels.verified.badge === "Verificado", "ES verified badge");

const frCopy = getTrustCopy("fr");
assert(frCopy.trustLevels.verified.badge === "Verifie", "FR verified badge");

// Fallback to English for unknown language
const fallback = getTrustCopy("xx");
assert(fallback.panelTitle === "Why trust this narration?", "Unknown language falls back to EN");

section("8b. Trust Copy — Colors & Freshness Labels");

const verifiedColors = getTrustLevelColors("verified");
assert(verifiedColors.bg.includes("emerald"), "Verified color includes emerald");
assert(verifiedColors.meterColor === "bg-emerald-500", "Verified meter is emerald");

const lowColors = getTrustLevelColors("low");
assert(lowColors.bg.includes("gray"), "Low color includes gray");

assert(getFreshnessLabel(5, "en") === "Recently verified", "5 days → recently verified");
assert(getFreshnessLabel(60, "en") === "Verified this quarter", "60 days → this quarter");
assert(getFreshnessLabel(150, "en") === "Verified over 6 months ago", "150 days → aging");
assert(getFreshnessLabel(200, "en") === "May need a refresh", "200 days → stale");

// Spanish freshness
assert(getFreshnessLabel(5, "es") === "Verificado recientemente", "ES: 5 days");

// ===========================================================================
// 9. API RESPONSE BUILDERS
// ===========================================================================

section("9. API — Stop Trust Response");

const stopResponse = buildStopTrustResponse(stopTrust);
assert(stopResponse.ok === true, "Stop response ok");
assert(stopResponse.stopId === "stop-starry-night", "Stop response stopId");
assert(stopResponse.disclosure.badge.length > 0, "Stop response has badge");
assert(stopResponse.disclosure.summary.length > 20, "Stop response has summary");
assert(stopResponse.disclosure.whyTrustThis.length > 50, "Stop response has whyTrustThis");
assert(typeof stopResponse.disclosure.trustScore === "number", "Stop response has trust score");
assert(typeof stopResponse.disclosure.curatorApprovalPct === "number", "Stop response has curator %");
assert(typeof stopResponse.disclosure.totalSources === "number", "Stop response has total sources");

section("9b. API — Claim Trust Response");

const claimResponse = buildClaimTrustResponse(claimTrust, "Curator-approved", "Recently verified");
assert(claimResponse.ok === true, "Claim response ok");
assert(claimResponse.disclosure.curatorBadge === "Curator-approved", "Claim curator badge");
assert(claimResponse.disclosure.freshnessLabel === "Recently verified", "Claim freshness label");
assert(claimResponse.disclosure.sources.length > 0, "Claim has sources");
assert(claimResponse.disclosure.confidenceLabel.length > 0, "Claim has confidence label");

section("9c. API — Tour Trust Response");

const tourResponse = buildTourTrustResponse(tourTrust);
assert(tourResponse.ok === true, "Tour response ok");
assert(tourResponse.tourId === "tour-001", "Tour response tourId");
assert(tourResponse.disclosure.badge.length > 0, "Tour response has badge");
assert(tourResponse.disclosure.summary.length > 20, "Tour response has summary");
assert(typeof tourResponse.disclosure.curatorApprovalPct === "number", "Tour has curator %");
assert(typeof tourResponse.disclosure.freshnessPct === "number", "Tour has freshness %");

section("9d. API — Visitor Report Response");

const reportResponse = buildVisitorReportResponse("report-123", true);
assert(reportResponse.ok === true, "Report response ok");
assert(reportResponse.reportId === "report-123", "Report ID set");
assert(reportResponse.autoReviewTriggered === true, "Auto review triggered");
assert(reportResponse.message.includes("Thank you"), "Report has thank-you message");

// ===========================================================================
// 10. BARREL EXPORTS
// ===========================================================================

section("10. Barrel Exports — Completeness");

assert(typeof TRUST_LEVEL_THRESHOLDS === "object", "TRUST_LEVEL_THRESHOLDS exported");
assert(typeof TRUST_SIGNAL_WEIGHTS === "object", "TRUST_SIGNAL_WEIGHTS exported");
assert(typeof SOURCE_TRUST_SCORES === "object", "SOURCE_TRUST_SCORES exported");
assert(typeof scoreToTrustLevel === "function", "scoreToTrustLevel exported");
assert(typeof computeTrustScore === "function", "computeTrustScore exported");
assert(typeof buildProvenanceSignal === "function", "buildProvenanceSignal exported");
assert(typeof buildConfidenceSignal === "function", "buildConfidenceSignal exported");
assert(typeof buildFreshnessSignal === "function", "buildFreshnessSignal exported");
assert(typeof buildCuratorReviewSignal === "function", "buildCuratorReviewSignal exported");
assert(typeof assessClaimTrust === "function", "assessClaimTrust exported");
assert(typeof aggregateStopTrust === "function", "aggregateStopTrust exported");
assert(typeof aggregateTourTrust === "function", "aggregateTourTrust exported");
assert(typeof applyCuratorReview === "function", "applyCuratorReview exported");
assert(typeof applyBatchReview === "function", "applyBatchReview exported");
assert(typeof TRUST_COPY === "object", "TRUST_COPY exported");
assert(typeof getTrustCopy === "function", "getTrustCopy exported");
assert(typeof getTrustLevelColors === "function", "getTrustLevelColors exported");
assert(typeof getFreshnessLabel === "function", "getFreshnessLabel exported");
assert(typeof buildStopTrustResponse === "function", "buildStopTrustResponse exported");
assert(typeof buildClaimTrustResponse === "function", "buildClaimTrustResponse exported");
assert(typeof buildTourTrustResponse === "function", "buildTourTrustResponse exported");
assert(typeof buildVisitorReportResponse === "function", "buildVisitorReportResponse exported");

// ===========================================================================
// SUMMARY
// ===========================================================================

console.log(`\n${"═".repeat(65)}`);
console.log(`  TRUST & PROVENANCE TESTS: ${passed} passed, ${failed} failed, ${passed + failed} total`);
console.log(`${"═".repeat(65)}`);

if (failures.length > 0) {
  console.log("\nFailures:");
  failures.forEach((f) => console.log(`  - ${f}`));
}


    expect(failed).toBe(0);
  });
});
