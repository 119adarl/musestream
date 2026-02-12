#!/usr/bin/env npx tsx
/**
 * =============================================================================
 * S10 INSTITUTIONAL PARTNERSHIP READINESS OPTIMIZER — 30-Cycle Runner
 * =============================================================================
 *
 * Runs 30 optimization cycles testing the institutional partnership scaffolding:
 *   - Review state machine (draft → submitted → under-review → approved)
 *   - Narrative freezing (approved content cannot be modified)
 *   - Museum-approved mode (only approved content is served)
 *   - Factual claim extraction and verification
 *   - Review hooks at 5 pipeline points
 *
 * Each cycle:
 *   1. Generates a simulated tour for a partner museum
 *   2. Extracts reviewable units and factual claims
 *   3. Builds a tour review envelope
 *   4. Simulates a museum review cycle (draft → approved)
 *   5. Validates museum-approved mode
 *   6. Tests narrative freezing
 *   7. Runs 14 acceptance tests per cycle
 *
 * Hard Fail: In museum-approved mode, any content served that hasn't been
 * explicitly approved is a violation.
 *
 * Output: reports/s10_institutional_partnership_report.md
 * =============================================================================
 */

import * as fs from "fs";
import * as path from "path";
import {
  simulatePartnershipCycle,
  partnershipConfigForCycle,
  REVIEW_HOOKS,
  REVIEW_STATES,
  VALID_TRANSITIONS,
  DEFAULT_MUSEUM_APPROVED_CONFIG,
  type PartnershipTest,
  type TourReviewEnvelope,
  type MuseumApprovedConfig,
  type ReviewState,
} from "../src/lib/planner/institutional-partnership-readiness";

// =============================================================================
// CONFIGURATION
// =============================================================================

const TOTAL_CYCLES = 30;

// =============================================================================
// MAIN OPTIMIZER
// =============================================================================

interface CycleResult {
  cycle: number;
  language: string;
  museumName: string;
  totalUnits: number;
  approvedUnits: number;
  frozenUnits: number;
  factualClaims: number;
  tests: PartnershipTest[];
  hardFailPassed: boolean;
  isServable: boolean;
}

async function runOptimizer(): Promise<void> {
  console.log("╔══════════════════════════════════════════════════════════════╗");
  console.log("║  S10 INSTITUTIONAL PARTNERSHIP READINESS — 30 Cycles       ║");
  console.log("╠══════════════════════════════════════════════════════════════╣");
  console.log("║  Review States: draft → submitted → under-review → approved║");
  console.log("║  Freezing: Approved content is immutable                   ║");
  console.log("║  Museum Mode: Only approved content served                 ║");
  console.log("║  Hard Fail: Unapproved content in museum-approved mode     ║");
  console.log("╚══════════════════════════════════════════════════════════════╝");
  console.log();

  const results: CycleResult[] = [];
  let totalTests = 0;
  let totalPassed = 0;
  let totalFailed = 0;
  let hardFailPassCount = 0;

  // Aggregated metrics
  let totalUnitsCreated = 0;
  let totalUnitsApproved = 0;
  let totalUnitsFrozen = 0;
  let totalClaimsExtracted = 0;
  let totalServable = 0;
  const contentTypeCounts: Record<string, number> = {};
  const claimCategoryCounts: Record<string, number> = {};

  const config: MuseumApprovedConfig = { ...DEFAULT_MUSEUM_APPROVED_CONFIG, enabled: true };

  for (let cycle = 1; cycle <= TOTAL_CYCLES; cycle++) {
    const cycleConfig = partnershipConfigForCycle(cycle);
    const langLabel = cycleConfig.language.toUpperCase();

    console.log(`── Cycle ${cycle}/${TOTAL_CYCLES} [${langLabel}] ──────────────────────────────`);

    const { envelope, reviewedEnvelope, tests } = simulatePartnershipCycle(
      cycleConfig.language, cycle, config,
    );

    const passed = tests.filter(t => t.passed).length;
    const failed = tests.filter(t => !t.passed).length;
    totalTests += tests.length;
    totalPassed += passed;
    totalFailed += failed;

    const hardFail = tests.find(t => t.id === "hf-01");
    const hardFailPassed = hardFail?.passed ?? false;
    if (hardFailPassed) hardFailPassCount++;

    const isServable = reviewedEnvelope.isServable;
    if (isServable) totalServable++;

    // Count content types
    for (const unit of envelope.units) {
      contentTypeCounts[unit.contentType] = (contentTypeCounts[unit.contentType] || 0) + 1;
    }

    // Count claim categories
    for (const claim of reviewedEnvelope.factualClaims) {
      claimCategoryCounts[claim.category] = (claimCategoryCounts[claim.category] || 0) + 1;
    }

    totalUnitsCreated += envelope.units.length;
    totalUnitsApproved += reviewedEnvelope.units.filter(u => u.reviewState === "approved").length;
    totalUnitsFrozen += reviewedEnvelope.units.filter(u => u.frozen).length;
    totalClaimsExtracted += reviewedEnvelope.factualClaims.length;

    console.log(`  Museum: ${reviewedEnvelope.museumName}`);
    console.log(`  Units: ${envelope.units.length} created → ${reviewedEnvelope.units.filter(u => u.reviewState === "approved").length} approved | ${reviewedEnvelope.units.filter(u => u.frozen).length} frozen`);
    console.log(`  Claims: ${reviewedEnvelope.factualClaims.length} extracted`);
    console.log(`  Servable: ${isServable ? "YES" : "NO"} | Hard Fail: ${hardFailPassed ? "PASS" : "FAIL"}`);
    console.log(`  Tests: ${passed}/${tests.length} passed${failed > 0 ? ` (${failed} FAILED)` : ""}`);

    for (const t of tests) {
      if (!t.passed) {
        console.log(`    ✗ ${t.id}: ${t.name} — ${t.details}`);
      }
    }

    results.push({
      cycle,
      language: langLabel,
      museumName: reviewedEnvelope.museumName,
      totalUnits: envelope.units.length,
      approvedUnits: reviewedEnvelope.units.filter(u => u.reviewState === "approved").length,
      frozenUnits: reviewedEnvelope.units.filter(u => u.frozen).length,
      factualClaims: reviewedEnvelope.factualClaims.length,
      tests,
      hardFailPassed,
      isServable,
    });

    console.log();
  }

  // ==========================================================================
  // SUMMARY
  // ==========================================================================
  console.log("╔══════════════════════════════════════════════════════════════╗");
  console.log("║  OPTIMIZATION COMPLETE                                     ║");
  console.log("╚══════════════════════════════════════════════════════════════╝");
  console.log();
  console.log(`  Total cycles:       ${TOTAL_CYCLES}`);
  console.log(`  Total tests:        ${totalTests}`);
  console.log(`  Tests passed:       ${totalPassed} (${((totalPassed / totalTests) * 100).toFixed(1)}%)`);
  console.log(`  Tests failed:       ${totalFailed}`);
  console.log(`  Hard Fail:          ${hardFailPassCount}/${TOTAL_CYCLES} cycles passed`);
  console.log(`  Servable tours:     ${totalServable}/${TOTAL_CYCLES}`);
  console.log();
  console.log(`  Units created:      ${totalUnitsCreated}`);
  console.log(`  Units approved:     ${totalUnitsApproved}`);
  console.log(`  Units frozen:       ${totalUnitsFrozen}`);
  console.log(`  Claims extracted:   ${totalClaimsExtracted}`);
  console.log();
  console.log(`  Content types:`);
  for (const [type, count] of Object.entries(contentTypeCounts).sort((a, b) => b[1] - a[1])) {
    console.log(`    ${type}: ${count}`);
  }
  console.log();
  console.log(`  Claim categories:`);
  for (const [cat, count] of Object.entries(claimCategoryCounts).sort((a, b) => b[1] - a[1])) {
    console.log(`    ${cat}: ${count}`);
  }

  // ==========================================================================
  // GENERATE REPORT
  // ==========================================================================
  const reportsDir = path.resolve(__dirname, "../reports");
  if (!fs.existsSync(reportsDir)) {
    fs.mkdirSync(reportsDir, { recursive: true });
  }

  const reportPath = path.join(reportsDir, "s10_institutional_partnership_report.md");

  // Per-test pass rates
  const testIds = results[0].tests.map(t => t.id);
  const testPassRates: Record<string, { name: string; passed: number; total: number; category: string }> = {};
  for (const id of testIds) {
    const first = results[0].tests.find(t => t.id === id)!;
    testPassRates[id] = { name: first.name, passed: 0, total: TOTAL_CYCLES, category: first.category };
  }
  for (const r of results) {
    for (const t of r.tests) {
      if (t.passed) testPassRates[t.id].passed++;
    }
  }

  const report = `# Agent S10: Institutional Partnership Readiness — Optimization Report

Generated: ${new Date().toISOString()}
Cycles: ${TOTAL_CYCLES}

## Hard Fail Result

**${hardFailPassCount === TOTAL_CYCLES ? "PASS" : "FAIL"}** — ${hardFailPassCount}/${TOTAL_CYCLES} cycles passed.
No unapproved content served in museum-approved mode.

## Summary Metrics

| Metric | Value |
|--------|-------|
| Reviewable units created | ${totalUnitsCreated} |
| Units approved | ${totalUnitsApproved} (${((totalUnitsApproved / totalUnitsCreated) * 100).toFixed(0)}%) |
| Units frozen | ${totalUnitsFrozen} |
| Factual claims extracted | ${totalClaimsExtracted} |
| Servable tours | ${totalServable}/${TOTAL_CYCLES} |

## Review State Schema

| State | Description | Valid Transitions To |
|-------|-------------|---------------------|
${REVIEW_STATES.map(s => `| \`${s}\` | ${getStateDescription(s)} | ${VALID_TRANSITIONS[s].length > 0 ? VALID_TRANSITIONS[s].map(t => `\`${t}\``).join(", ") : "*(terminal)*"} |`).join("\n")}

## Review State Flow

\`\`\`
draft → submitted → under-review → approved (FROZEN)
                  ↘               ↗
                   → rejected → draft (rework)
                  ↘
                   → revision-requested → draft (rework)
\`\`\`

## Approval Flag Architecture

### ReviewableUnit

Every piece of narration content gets a \`ReviewableUnit\` with:
- \`reviewState\`: Current position in the state machine
- \`frozen\`: Boolean — once approved, content is immutable
- \`contentHash\`: Deterministic hash to detect unauthorized modifications
- \`version\`: Increments on each revision cycle
- \`reviewerId\`: Museum reviewer who approved/rejected
- \`reviewerNotes\`: Feedback for revisions

### TourReviewEnvelope

Tour-level wrapper containing:
- All reviewable units for the tour
- Extracted factual claims
- Museum-approved mode flag
- Servability status
- Overall derived review state

### MuseumApprovedConfig

| Setting | Default | Description |
|---------|---------|-------------|
| \`enabled\` | \`false\` | Toggle museum-approved mode |
| \`minApprovedStops\` | 3 | Minimum approved stops to serve a tour |
| \`allowDraftFallback\` | \`false\` | Never in strict mode |
| \`requireClaimVerification\` | \`true\` | Factual claims need separate verification |
| \`separateCuratorInsightReview\` | \`true\` | Curator insights get their own review track |
| \`approvalExpiryDays\` | 90 | Re-review window (0 = never expires) |

## Review Hook Points

| Hook | Content Types | Blocking | Description |
|------|--------------|----------|-------------|
${REVIEW_HOOKS.map(h => `| \`${h.hookPoint}\` | ${h.appliesTo.join(", ")} | ${h.blocking ? "Yes" : "No"} | ${h.description} |`).join("\n")}

## Content Types Reviewed

| Content Type | Count | Description |
|-------------|-------|-------------|
${Object.entries(contentTypeCounts).sort((a, b) => b[1] - a[1]).map(([type, count]) => `| ${type} | ${count} | ${getContentTypeDescription(type)} |`).join("\n")}

## Factual Claim Categories

| Category | Count | Example |
|----------|-------|---------|
${Object.entries(claimCategoryCounts).sort((a, b) => b[1] - a[1]).map(([cat, count]) => `| ${cat} | ${count} | ${getClaimExample(cat)} |`).join("\n")}

## Narrative Freezing

When a museum approves content:
1. \`reviewState\` transitions to \`"approved"\`
2. \`frozen\` flag is set to \`true\`
3. \`contentHash\` is locked
4. Any attempt to modify frozen content triggers a **freeze violation**
5. Regeneration pipeline skips frozen units entirely
6. Version number only increments when content goes through revision cycle

## Museum-Approved Mode

When toggled ON:
1. Only stops with \`reviewState === "approved"\` are included in the tour
2. Tour-level content (orientation, opening, closing) must also be approved
3. If fewer than \`minApprovedStops\` stops are approved, the tour is **blocked entirely**
4. Unapproved stops are silently omitted (not replaced with placeholders)
5. Hard Fail: Any unapproved content reaching the visitor is a violation

## Where Institutional Review Hooks Plug In

### 1. POST-GENERATION (after \`planTour()\`)
- Extract all narration content into reviewable units
- Assign \`"draft"\` state to each unit
- Extract factual claims for separate verification
- Build the \`TourReviewEnvelope\`

### 2. PRE-SCRIPT (before scriptwriter)
- Check each stop's review state
- Frozen content passes through unchanged
- Unapproved content is gated in museum-approved mode
- Non-approved stops are removed from the script queue

### 3. CURATOR INSIGHT (separate review track)
- Curator insights get independent review
- Museums are most sensitive about "insider knowledge" claims
- Blocking: must be approved before delivery

### 4. CLAIM VERIFICATION (factual accuracy)
- Dates, attributions, provenance extracted automatically
- Grounded claims (matching exhibit data) flagged as "verified"
- Ungrounded claims flagged for manual museum review
- Blocking: claims must pass before narration is approved

### 5. TONE COMPLIANCE (authority calibration S6 results)
- Over-assertion, weak hedging, institutional mimicry scores surfaced
- Non-blocking: advisory to museum reviewer
- Helps museums ensure the guide doesn't sound like their wall labels

## Acceptance Test Results

| ID | Test | Category | Pass Rate |
|----|------|----------|-----------|
${Object.entries(testPassRates).map(([id, t]) => `| ${id} | ${t.name} | ${t.category} | ${t.passed}/${t.total} (${((t.passed / t.total) * 100).toFixed(0)}%) |`).join("\n")}

## Per-Cycle Detail

| Cycle | Lang | Museum | Units | Approved | Frozen | Claims | Tests | Servable | Hard Fail |
|-------|------|--------|-------|----------|--------|--------|-------|----------|-----------|
${results.map(r => `| ${r.cycle} | ${r.language} | ${r.museumName.substring(0, 20)} | ${r.totalUnits} | ${r.approvedUnits} | ${r.frozenUnits} | ${r.factualClaims} | ${r.tests.filter(t => t.passed).length}/${r.tests.length} | ${r.isServable ? "YES" : "NO"} | ${r.hardFailPassed ? "PASS" : "FAIL"} |`).join("\n")}
`;

  fs.writeFileSync(reportPath, report, "utf-8");
  console.log();
  console.log(`Report written to: ${reportPath}`);

  // Final status
  if (totalFailed > 0) {
    console.error(`\n⚠ ${totalFailed} test failure(s) detected.`);
    process.exit(1);
  } else {
    console.log(`\n✓ All ${totalTests} tests passed across ${TOTAL_CYCLES} cycles.`);
  }
}

// =============================================================================
// HELPER FUNCTIONS FOR REPORT
// =============================================================================

function getStateDescription(state: ReviewState): string {
  const descriptions: Record<ReviewState, string> = {
    "draft": "Generated by the system, not yet submitted",
    "submitted": "Sent to museum partner for review",
    "under-review": "Museum reviewer has opened the content",
    "approved": "Museum partner approved — content is FROZEN",
    "rejected": "Museum partner rejected — must be reworked",
    "revision-requested": "Museum wants specific changes",
  };
  return descriptions[state];
}

function getContentTypeDescription(type: string): string {
  const descriptions: Record<string, string> = {
    "stop-narration": "Per-stop narration text",
    "curator-insight": "Insider knowledge claims (separate review)",
    "transition": "Between-stop transition text",
    "walking-commentary": "Walking commentary text",
    "orientation": "Tour orientation (tour-level)",
    "closing": "Tour closing (tour-level)",
    "opening": "Tour opening (tour-level)",
    "factual-claim": "Extracted factual claim",
  };
  return descriptions[type] ?? type;
}

function getClaimExample(category: string): string {
  const examples: Record<string, string> = {
    "date": "in 1889, circa 1504",
    "attribution": "by Vincent van Gogh",
    "provenance": "commissioned by, acquired from",
    "material": "Oil on canvas, Marble",
    "dimension": "73.7 cm × 92.1 cm",
    "historical": "the first, the most important",
    "interpretation": "scholars believe, widely considered",
  };
  return examples[category] ?? category;
}

runOptimizer().catch((err) => {
  console.error("Optimizer failed:", err);
  process.exit(1);
});
