#!/usr/bin/env npx tsx
/**
 * =============================================================================
 * Agent P12: Freshness Language Gate — 30-Cycle Runner
 * =============================================================================
 *
 * Runs 30 cycles testing the freshness gate across diverse narration texts
 * containing time-sensitive claims (hours, prices, exhibitions, etc.).
 *
 * Each cycle:
 *   1) Generates realistic narration / Q&A text with time-sensitive sentences
 *   2) Runs NAIVE gate (before) — no detection, claims pass through
 *   3) Runs OPTIMIZED gate (after) — detects + timestamps/refuses
 *   4) Validates Hard Fail: no ungated time-sensitive claims in output
 *   5) Collects example fix snippets (before → after)
 *
 * Run:   npx tsx scripts/p12-freshness-gate-optimizer.ts
 * Output: reports/p12_freshness_gate_report.md + console summary
 *
 * =============================================================================
 */

import * as fs from "fs";
import * as path from "path";

import {
  detectTimeSensitive,
  runFreshnessGate,
  naiveGate,
  auditNaiveOutput,
  validateNoUngatedClaims,
  freshnessConfigForCycle,
  type FreshnessGateConfig,
  type FreshnessGateResult,
  type FreshnessSource,
  type TimeSensitiveCategory,
  type TimeSensitiveDetection,
  type GateDecision,
} from "../src/lib/planner/freshness-language-gate";

// =============================================================================
// TEST SCENARIOS — Narration Texts with Time-Sensitive Claims
// =============================================================================

interface TestScenario {
  name: string;
  /** Museum name for context */
  museum: string;
  /** The narration or Q&A response text to test */
  text: string;
  /** Available sources for this museum */
  sources: FreshnessSource[];
  /** Expected number of time-sensitive detections */
  expectedDetections: number;
}

function generateScenarios(): TestScenario[] {
  const now = new Date();
  const fresh = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000).toISOString(); // 30 days ago
  const stale = new Date(now.getTime() - 365 * 24 * 60 * 60 * 1000).toISOString(); // 1 year ago

  return [
    // ── 1. Met — mixed claims, fresh official source ─────────────
    {
      name: "Met: Hours + Prices + Exhibition",
      museum: "The Metropolitan Museum of Art",
      text: `The Met is one of the world's greatest museums. The museum opens from 10am to 5pm daily. Ticket prices are $30 for adults. There is a current exhibition featuring Impressionist masterworks showing through August. The Temple of Dendur is always a highlight. Photography is allowed in most galleries.`,
      sources: [
        { name: "metmuseum.org", url: "https://www.metmuseum.org", accessedAt: fresh, isOfficial: true },
        { name: "Wikipedia", url: "https://en.wikipedia.org/wiki/Met", accessedAt: fresh, isOfficial: false },
      ],
      expectedDetections: 4,
    },
    // ── 2. Louvre — stale source, prices should be refused ───────
    {
      name: "Louvre: Stale Source, Prices",
      museum: "Musée du Louvre",
      text: `The Louvre houses the Mona Lisa. Admission fee is €17 per person. The museum is closed on Tuesdays. Free admission on the first Sunday of each month. Last entry is at 5pm.`,
      sources: [
        { name: "louvre.fr", url: "https://www.louvre.fr", accessedAt: stale, isOfficial: true },
      ],
      expectedDetections: 4,
    },
    // ── 3. Rijksmuseum — renovation claim ────────────────────────
    {
      name: "Rijksmuseum: Renovation + Display Status",
      museum: "Rijksmuseum",
      text: `The Night Watch by Rembrandt is currently on display in the Gallery of Honour. The east wing is currently closed for renovation. Renovation is expected to continue until late 2027. The museum opens from 9am to 5pm every day.`,
      sources: [
        { name: "rijksmuseum.nl", url: "https://www.rijksmuseum.nl", accessedAt: fresh, isOfficial: true },
      ],
      expectedDetections: 4,
    },
    // ── 4. MoMA — no sources at all ─────────────────────────────
    {
      name: "MoMA: No Sources Available",
      museum: "Museum of Modern Art",
      text: `MoMA is open from 10:30am to 5:30pm on most days. Ticket cost is $25. A special exhibition of Rothko paintings is currently showing. The current director is Glenn Lowry. Starry Night by Van Gogh is always a crowd favourite.`,
      sources: [],
      expectedDetections: 4,
    },
    // ── 5. British Museum — free admission, events ──────────────
    {
      name: "British Museum: Free Admission + Events",
      museum: "British Museum",
      text: `The British Museum offers free admission to all visitors. Opening hours are 10am to 5pm daily. There is an upcoming event series on ancient Egypt this month. The Rosetta Stone has been here since 1802. Timed entry reservation is required for special exhibitions.`,
      sources: [
        { name: "britishmuseum.org", url: "https://www.britishmuseum.org", accessedAt: fresh, isOfficial: true },
      ],
      expectedDetections: 4,
    },
    // ── 6. Uffizi — temporary exhibit + stale non-official ──────
    {
      name: "Uffizi: Temporary Exhibit, Non-Official Source",
      museum: "Galleria degli Uffizi",
      text: `The Birth of Venus by Botticelli is one of the most visited artworks. A temporary exhibition of Renaissance drawings opens on March 15. Student discount rate is €2 off the regular price. The museum closes at 6:30pm on Tuesdays.`,
      sources: [
        { name: "Wikipedia Uffizi", url: "https://en.wikipedia.org/wiki/Uffizi", accessedAt: fresh, isOfficial: false },
      ],
      expectedDetections: 3,
    },
    // ── 7. Prado — reseller source only ─────────────────────────
    {
      name: "Prado: Only Reseller Source",
      museum: "Museo del Prado",
      text: `Las Meninas by Velázquez is the crown jewel. Ticket price is €15. The museum is open Monday to Saturday from 10am to 8pm. A new curator was recently appointed to lead the Baroque wing.`,
      sources: [
        { name: "GetYourGuide", url: "https://www.getyourguide.com/prado", accessedAt: fresh, isOfficial: false },
      ],
      expectedDetections: 3,
    },
    // ── 8. NGA — clean text (no time-sensitive claims) ──────────
    {
      name: "NGA: Clean Text, No Claims",
      museum: "National Gallery of Art",
      text: `The National Gallery of Art houses one of the finest collections of Western painting and sculpture. Ginevra de' Benci by Leonardo da Vinci is the only Leonardo painting in the Americas. The East Building was designed by I.M. Pei and opened in 1978.`,
      sources: [
        { name: "nga.gov", url: "https://www.nga.gov", accessedAt: fresh, isOfficial: true },
      ],
      expectedDetections: 0,
    },
    // ── 9. Small Gallery — loan status claim ────────────────────
    {
      name: "Small Gallery: Loan Status",
      museum: "City Art Gallery",
      text: `This small gallery hosts rotating local shows. The featured sculpture is currently on loan to the national museum. Annual celebration gala takes place in December. Paintings from the permanent collection are always worth seeing.`,
      sources: [],
      expectedDetections: 2,
    },
    // ── 10. Mixed Q&A — visitor questions with time-sensitive answers
    {
      name: "Q&A: Visitor Questions",
      museum: "Various",
      text: `The museum is open from 9am to 6pm on weekdays. Photography is not allowed in the special exhibitions. The current exhibition features works by contemporary artists running through December. Senior rate is $18. The west gallery was removed from display last month. Booking is no longer required for general admission.`,
      sources: [
        { name: "museum-official.org", url: "https://museum-official.org", accessedAt: fresh, isOfficial: true },
      ],
      expectedDetections: 6,
    },
    // ── 11. Already timestamped (should pass through) ───────────
    {
      name: "Pre-Timestamped: Should Pass",
      museum: "The Met",
      text: `As of January 2026, the museum opens from 10am to 5pm. As of February 2026, admission is $30. The ancient Egyptian wing is always magnificent.`,
      sources: [
        { name: "metmuseum.org", url: "https://www.metmuseum.org", accessedAt: fresh, isOfficial: true },
      ],
      expectedDetections: 2,
    },
    // ── 12. Already timestamped but NO source (should fail) ─────
    {
      name: "Pre-Timestamped but No Source: Should Fail",
      museum: "Imaginary Museum",
      text: `As of March 2025, the museum opens daily at 9am. As of December 2024, tickets are $20. The paintings are breathtaking.`,
      sources: [],
      expectedDetections: 2,
    },
  ];
}

// =============================================================================
// RESULT TYPES
// =============================================================================

interface CycleResult {
  cycle: number;
  scenarioName: string;
  museum: string;
  // Naive (before)
  naiveMissedClaims: number;
  naiveDetections: TimeSensitiveDetection[];
  // Optimized (after)
  gateResult: FreshnessGateResult;
  // Post-gate validation
  postGateUngated: number;
  // Hard Fail
  hardFailPass: boolean;
  hardFailDetails: string[];
  // Fix snippets
  fixSnippets: { before: string; after: string; category: TimeSensitiveCategory; action: string }[];
}

interface GlobalSummary {
  totalCycles: number;
  totalScenarios: number;
  totalSentencesTested: number;
  totalTimeSensitiveDetected: number;
  totalTimestamped: number;
  totalRefused: number;
  naiveTotalMissed: number;
  postGateUngated: number;
  hardFailPass: boolean;
  hardFailCount: number;
  detectionsByCategory: Record<string, number>;
}

// =============================================================================
// MAIN
// =============================================================================

function runOptimizer(): void {
  console.log("=".repeat(80));
  console.log("  Agent P12: Freshness Language Gate — 30-Cycle Optimizer");
  console.log("=".repeat(80));
  console.log();

  const scenarios = generateScenarios();
  const allResults: CycleResult[] = [];

  let totalDetected = 0;
  let totalTimestamped = 0;
  let totalRefused = 0;
  let naiveTotalMissed = 0;
  let postGateTotalUngated = 0;
  let hardFailCount = 0;
  const categoryDetections: Record<string, number> = {};

  for (let cycle = 1; cycle <= 30; cycle++) {
    const config = freshnessConfigForCycle(cycle);
    const scenario = scenarios[(cycle - 1) % scenarios.length];

    // BEFORE: Naive gate (no detection)
    const naiveAudit = auditNaiveOutput(scenario.text, config);

    // AFTER: Optimized freshness gate
    const gateResult = runFreshnessGate(scenario.text, scenario.sources, config);

    // Post-gate validation on gated output
    const postValidation = validateNoUngatedClaims(gateResult.gatedText, config);

    // Collect fix snippets
    const fixSnippets: CycleResult["fixSnippets"] = [];
    for (const d of gateResult.decisions) {
      if (d.original !== d.rewritten) {
        fixSnippets.push({
          before: d.original,
          after: d.rewritten,
          category: d.category,
          action: d.action,
        });
      }
    }

    // Hard fail: any ungated time-sensitive claims in OPTIMIZED output?
    const gateHardFail = gateResult.hardFailPass && postValidation.safe;
    const hardFailDetails: string[] = [...gateResult.hardFailDetails];
    if (!postValidation.safe) {
      for (const u of postValidation.ungatedClaims) {
        hardFailDetails.push(
          `Post-gate ungated: [${u.category}] "${u.sentence.slice(0, 60)}…"`,
        );
      }
    }

    const result: CycleResult = {
      cycle,
      scenarioName: scenario.name,
      museum: scenario.museum,
      naiveMissedClaims: naiveAudit.missedClaims,
      naiveDetections: naiveAudit.detections,
      gateResult,
      postGateUngated: postValidation.ungatedClaims.length,
      hardFailPass: gateHardFail,
      hardFailDetails,
      fixSnippets,
    };

    allResults.push(result);

    // Accumulate
    totalDetected += gateResult.detectionsCount;
    totalTimestamped += gateResult.decisions.filter(d => d.action === "timestamp").length;
    totalRefused += gateResult.decisions.filter(d => d.action === "refuse").length;
    naiveTotalMissed += naiveAudit.missedClaims;
    postGateTotalUngated += postValidation.ungatedClaims.length;
    if (!gateHardFail) hardFailCount++;
    for (const d of gateResult.detections) {
      categoryDetections[d.category] = (categoryDetections[d.category] || 0) + 1;
    }

    // Progress
    if (cycle % 5 === 0 || cycle === 1) {
      const ts = gateResult.decisions.filter(d => d.action === "timestamp").length;
      const rf = gateResult.decisions.filter(d => d.action === "refuse").length;
      console.log(
        `  Cycle ${String(cycle).padStart(2)}/30 | ${scenario.name.padEnd(42)} | ` +
        `Detected: ${gateResult.detectionsCount} | ` +
        `TS: ${ts} RF: ${rf} | ` +
        `HF: ${gateHardFail ? "PASS" : "FAIL ❌"}`
      );
    }
  }

  // ── GLOBAL SUMMARY ─────────────────────────────────────────────────

  const summary: GlobalSummary = {
    totalCycles: 30,
    totalScenarios: scenarios.length,
    totalSentencesTested: allResults.reduce((sum, r) => sum + r.naiveMissedClaims + (r.gateResult.originalText.split(/[.!?]\s+/).length), 0),
    totalTimeSensitiveDetected: totalDetected,
    totalTimestamped,
    totalRefused,
    naiveTotalMissed: naiveTotalMissed,
    postGateUngated: postGateTotalUngated,
    hardFailPass: hardFailCount === 0,
    hardFailCount,
    detectionsByCategory: categoryDetections,
  };

  console.log();
  console.log("─".repeat(80));
  console.log("  GLOBAL SUMMARY");
  console.log("─".repeat(80));
  console.log(`  Total cycles:                    ${summary.totalCycles}`);
  console.log(`  Total time-sensitive detected:    ${summary.totalTimeSensitiveDetected}`);
  console.log(`  Naive system missed (BEFORE):     ${summary.naiveTotalMissed} (all passed through ungated)`);
  console.log(`  Timestamped (AFTER):              ${summary.totalTimestamped}`);
  console.log(`  Refused (AFTER):                  ${summary.totalRefused}`);
  console.log(`  Post-gate ungated:                ${summary.postGateUngated}`);
  console.log(`  Hard Fail:                        ${summary.hardFailPass ? "PASS ✅" : `FAIL ❌ (${hardFailCount} failures)`}`);
  console.log(`  Detections by category:`);
  for (const [cat, count] of Object.entries(categoryDetections).sort((a, b) => b[1] - a[1])) {
    console.log(`    ${cat.padEnd(20)} ${count}`);
  }
  console.log();

  generateReport(allResults, summary);
}

// =============================================================================
// REPORT GENERATION
// =============================================================================

function generateReport(results: CycleResult[], summary: GlobalSummary): void {
  const L: string[] = [];

  L.push("# Agent P12: Freshness Language Gate — 30-Cycle Report");
  L.push("");

  // ── SUMMARY ───────────────────────────────────────────────────────
  L.push("## Summary");
  L.push("");
  L.push("| Metric | Value |");
  L.push("|--------|-------|");
  L.push(`| Total cycles | ${summary.totalCycles} |`);
  L.push(`| Time-sensitive sentences detected | ${summary.totalTimeSensitiveDetected} |`);
  L.push(`| Naive system missed (BEFORE) | ${summary.naiveTotalMissed} |`);
  L.push(`| Timestamped (AFTER) | ${summary.totalTimestamped} |`);
  L.push(`| Refused (AFTER) | ${summary.totalRefused} |`);
  L.push(`| Post-gate ungated | ${summary.postGateUngated} |`);
  L.push(`| **Hard Fail** | **${summary.hardFailPass ? "PASS ✅" : "FAIL ❌"}** |`);
  L.push("");

  // ── HARD FAIL ─────────────────────────────────────────────────────
  L.push("## Hard Fail: Time-Sensitive Claim Without Timestamped Official Source");
  L.push("");
  if (summary.hardFailPass) {
    L.push("**PASS**: Every time-sensitive claim in the optimized output is either:");
    L.push("1. Prefixed with \"As of {timestamp}\" and backed by a fresh official source, OR");
    L.push("2. Replaced with a safe refusal directing the visitor to check official sources.");
    L.push("");
    L.push(`The naive (BEFORE) system would have let **${summary.naiveTotalMissed}** time-sensitive claims pass through ungated.`);
  } else {
    L.push("**FAIL**: Some time-sensitive claims were not properly gated.");
    const failedCycles = results.filter(r => !r.hardFailPass);
    for (const r of failedCycles.slice(0, 10)) {
      L.push(`- Cycle ${r.cycle} (${r.scenarioName}): ${r.hardFailDetails.join("; ")}`);
    }
  }
  L.push("");

  // ── GATE FUNCTION DESCRIPTION ─────────────────────────────────────
  L.push("## Gate Function");
  L.push("");
  L.push("### Detection Phase");
  L.push("");
  L.push("The gate scans every sentence for time-sensitive patterns across 8 categories:");
  L.push("");
  L.push("| Category | Example Pattern | Risk Level |");
  L.push("|----------|----------------|------------|");
  L.push("| hours | \"opens from 10am to 5pm\" | High — stale hours mislead visitors |");
  L.push("| prices | \"$30 for adults\" / \"€17 per person\" | High — prices change frequently |");
  L.push("| temporary-exhibit | \"current exhibition\" / \"showing through August\" | High — exhibits rotate |");
  L.push("| renovation | \"currently closed for renovation\" | Medium — status changes |");
  L.push("| staff | \"current director\" / \"recently appointed\" | Medium — leadership changes |");
  L.push("| event | \"upcoming event this month\" | Medium — events are date-bound |");
  L.push("| display-status | \"currently on display\" / \"on loan\" | High — works move |");
  L.push("| policy | \"photography is allowed\" / \"reservation required\" | Medium — policies update |");
  L.push("");
  L.push("### Enforcement Phase");
  L.push("");
  L.push("For each detected sentence, the gate makes a binary decision:");
  L.push("");
  L.push("1. **TIMESTAMP** — If a fresh (<90 days) official source is available:");
  L.push("   - Prepend `As of {Month Year},` to the claim");
  L.push("   - Append `(source: {official-source})`");
  L.push("");
  L.push("2. **REFUSE** — If no fresh official source exists:");
  L.push("   - Replace the claim with a safe alternative directing the visitor to check the museum's official website");
  L.push("");
  L.push("### Progressive Configuration by Cycle");
  L.push("");
  L.push("| Cycle Range | Max Source Age | Require Official | Hedged Alternatives |");
  L.push("|-------------|--------------|-----------------|-------------------|");
  L.push("| 1–10 | 180 days | No | Yes |");
  L.push("| 11–20 | 90 days | Yes | Yes |");
  L.push("| 21–30 | 60 days | Yes | No |");
  L.push("");

  // ── DETECTIONS BY CATEGORY ────────────────────────────────────────
  L.push("## Detections by Category");
  L.push("");
  L.push("| Category | Count |");
  L.push("|----------|-------|");
  for (const [cat, count] of Object.entries(summary.detectionsByCategory).sort((a, b) => b[1] - a[1])) {
    L.push(`| ${cat} | ${count} |`);
  }
  L.push("");

  // ── EXAMPLE FIX SNIPPETS ──────────────────────────────────────────
  L.push("## Example Fix Snippets");
  L.push("");
  L.push("Below are representative before/after examples showing how the gate rewrites or refuses time-sensitive claims.");
  L.push("");

  const seenCategories = new Set<string>();
  let snippetCount = 0;

  for (const r of results) {
    for (const fix of r.fixSnippets) {
      if (snippetCount >= 15) break;
      const key = `${fix.category}-${fix.action}`;
      if (seenCategories.has(key) && snippetCount > 8) continue;
      seenCategories.add(key);

      L.push(`### ${snippetCount + 1}. ${r.museum} — ${fix.category} (${fix.action})`);
      L.push("");
      L.push("**BEFORE:**");
      L.push(`> ${fix.before}`);
      L.push("");
      L.push("**AFTER:**");
      L.push(`> ${fix.after}`);
      L.push("");
      snippetCount++;
    }
    if (snippetCount >= 15) break;
  }

  // ── CYCLE-BY-CYCLE TABLE ──────────────────────────────────────────
  L.push("## Cycle-by-Cycle Summary");
  L.push("");
  L.push("| Cycle | Scenario | Naive Missed | Detected | Timestamped | Refused | Post-Gate Ungated | Hard Fail |");
  L.push("|-------|----------|-------------|----------|-------------|---------|------------------|-----------|");
  for (const r of results) {
    const ts = r.gateResult.decisions.filter(d => d.action === "timestamp").length;
    const rf = r.gateResult.decisions.filter(d => d.action === "refuse").length;
    L.push(
      `| ${r.cycle} | ${r.scenarioName.slice(0, 35)} | ${r.naiveMissedClaims} | ` +
      `${r.gateResult.detectionsCount} | ${ts} | ${rf} | ${r.postGateUngated} | ` +
      `${r.hardFailPass ? "PASS" : "FAIL ❌"} |`
    );
  }
  L.push("");

  L.push("---");
  L.push(`*Generated: ${new Date().toISOString()}*`);

  // Write report
  const reportDir = path.join(process.cwd(), "reports");
  if (!fs.existsSync(reportDir)) fs.mkdirSync(reportDir, { recursive: true });
  const reportPath = path.join(reportDir, "p12_freshness_gate_report.md");
  fs.writeFileSync(reportPath, L.join("\n"), "utf-8");
  console.log(`  Report written to: ${reportPath}`);
}

// =============================================================================
// RUN
// =============================================================================

runOptimizer();
