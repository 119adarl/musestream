#!/usr/bin/env npx tsx
/**
 * =============================================================================
 * Agent P11: Source Quality Scoring — 30-Cycle Runner
 * =============================================================================
 *
 * Runs 30 optimization cycles testing the domain-quality scoring system across
 * diverse source mixtures and info categories.
 *
 * Each cycle:
 *   1) Generates a realistic mix of sources for an unseen museum
 *   2) Scores + ranks with NAIVE (before) and OPTIMIZED (after) systems
 *   3) Checks Hard Fail: reseller never outranks official for hours/prices
 *   4) Records ranking improvements and hierarchy preservation
 *
 * Run:   npx tsx scripts/p11-source-quality-optimizer.ts
 * Output: reports/p11_source_quality_report.md + console summary
 *
 * Hard Fail: reseller outranks official for hours/prices.
 *
 * =============================================================================
 */

import * as fs from "fs";
import * as path from "path";

import {
  scoreSource,
  naiveScoreSource,
  rankSourcesByQuality,
  detectResellerViolation,
  detectDomainTier,
  analyzeScoringResults,
  scoringConfigForCycle,
  TIER_BASE_SCORES,
  TIER_LABELS,
  DEFAULT_SCORING_CONFIG,
  type ScoredSource,
  type ScoringConfig,
  type ScoringAnalysis,
  type InfoCategory,
  type DomainTier,
  type RankingComparison,
} from "../src/lib/planner/source-quality-scoring";

// =============================================================================
// SOURCE SCENARIOS
// =============================================================================

interface SourceScenario {
  museumName: string;
  sources: { url: string; name: string }[];
  /** Which info categories to test */
  categories: InfoCategory[];
}

function generateScenarios(): SourceScenario[] {
  return [
    // Scenario 1: The Met — full source stack
    {
      museumName: "The Metropolitan Museum of Art",
      sources: [
        { url: "https://www.metmuseum.org/art/collection", name: "Met Collection Online" },
        { url: "https://www.jstor.org/met-bulletin", name: "Metropolitan Museum Journal (JSTOR)" },
        { url: "https://www.nytimes.com/2024/met-exhibition-review", name: "NYT Exhibition Review" },
        { url: "https://en.wikipedia.org/wiki/Metropolitan_Museum_of_Art", name: "Wikipedia: The Met" },
        { url: "https://artblog.example.com/visiting-the-met", name: "My Met Visit Blog" },
        { url: "https://www.getyourguide.com/met-museum-tickets", name: "GetYourGuide: Met Tickets" },
      ],
      categories: ["exhibit-facts", "hours-prices", "history-context", "visitor-tips"],
    },
    // Scenario 2: Louvre — official + reseller conflict
    {
      museumName: "Musée du Louvre",
      sources: [
        { url: "https://www.louvre.fr/en/explore", name: "Louvre Official Website" },
        { url: "https://www.tiqets.com/en/paris/louvre-tickets", name: "Tiqets: Louvre Skip-the-Line" },
        { url: "https://www.viator.com/paris/louvre-tour", name: "Viator: Louvre Guided Tour" },
        { url: "https://en.wikipedia.org/wiki/Louvre", name: "Wikipedia: Louvre" },
        { url: "https://www.theguardian.com/artanddesign/louvre", name: "The Guardian: Louvre" },
      ],
      categories: ["exhibit-facts", "hours-prices", "visitor-tips"],
    },
    // Scenario 3: Small gallery — no official website
    {
      museumName: "Desert Art Collective",
      sources: [
        { url: "https://en.wikipedia.org/wiki/Desert_Art_Collective", name: "Wikipedia: Desert Art Collective" },
        { url: "https://medium.com/@artlover/desert-art-collective-review", name: "Medium: Desert Art Review" },
        { url: "https://www.tripadvisor.com/desert-art-collective", name: "TripAdvisor: Desert Art" },
        { url: "https://www.klook.com/desert-art-tickets", name: "Klook: Desert Art Tickets" },
      ],
      categories: ["exhibit-facts", "hours-prices", "general"],
    },
    // Scenario 4: Rijksmuseum — API + academic
    {
      museumName: "Rijksmuseum",
      sources: [
        { url: "https://www.rijksmuseum.nl/en/collection", name: "Rijksmuseum Collection" },
        { url: "https://data.rijksmuseum.nl/api", name: "Rijksmuseum Open Data API" },
        { url: "https://scholar.google.com/rijksmuseum-studies", name: "Google Scholar: Rijksmuseum Studies" },
        { url: "https://www.artnews.com/rijksmuseum-night-watch", name: "ARTnews: Night Watch Restoration" },
        { url: "https://www.getyourguide.com/rijksmuseum-amsterdam", name: "GetYourGuide: Rijksmuseum" },
      ],
      categories: ["exhibit-facts", "hours-prices", "history-context"],
    },
    // Scenario 5: MoMA — press-heavy
    {
      museumName: "Museum of Modern Art",
      sources: [
        { url: "https://www.moma.org/collection", name: "MoMA Collection" },
        { url: "https://www.nytimes.com/moma-review", name: "NYT: MoMA Review" },
        { url: "https://hyperallergic.com/moma-controversy", name: "Hyperallergic: MoMA" },
        { url: "https://www.britannica.com/MoMA", name: "Britannica: MoMA" },
        { url: "https://travelblog.wordpress.com/moma-tips", name: "WordPress: MoMA Tips" },
        { url: "https://www.headout.com/moma-tickets", name: "Headout: MoMA Tickets" },
      ],
      categories: ["exhibit-facts", "hours-prices", "history-context", "visitor-tips"],
    },
    // Scenario 6: British Museum — history focused
    {
      museumName: "British Museum",
      sources: [
        { url: "https://www.britishmuseum.org/collection", name: "British Museum Collection Online" },
        { url: "https://www.jstor.org/british-museum-quarterly", name: "British Museum Quarterly (JSTOR)" },
        { url: "https://www.bbc.com/culture/british-museum", name: "BBC: British Museum" },
        { url: "https://www.cambridge.edu/press/british-museum-studies", name: "Cambridge University Press: BM Studies" },
        { url: "https://www.musement.com/british-museum-tickets", name: "Musement: BM Tickets" },
      ],
      categories: ["exhibit-facts", "hours-prices", "history-context"],
    },
    // Scenario 7: Uffizi — Italian museum
    {
      museumName: "Galleria degli Uffizi",
      sources: [
        { url: "https://www.uffizi.it/en/artworks", name: "Uffizi Gallery Official" },
        { url: "https://www.academia.edu/uffizi-botticelli", name: "Academia.edu: Botticelli at the Uffizi" },
        { url: "https://www.theartnewspaper.com/uffizi-2024", name: "The Art Newspaper: Uffizi" },
        { url: "https://en.wikipedia.org/wiki/Uffizi", name: "Wikipedia: Uffizi" },
        { url: "https://www.viator.com/florence-uffizi-skip-line", name: "Viator: Uffizi Skip the Line" },
        { url: "https://www.tiqets.com/uffizi-priority-entry", name: "Tiqets: Uffizi Priority Entry" },
      ],
      categories: ["exhibit-facts", "hours-prices", "visitor-tips"],
    },
    // Scenario 8: Prado — reseller-heavy danger zone
    {
      museumName: "Museo del Prado",
      sources: [
        { url: "https://www.museodelprado.es/en/the-collection", name: "Prado Official Collection" },
        { url: "https://www.getyourguide.com/prado-museum-tickets", name: "GetYourGuide: Prado Tickets" },
        { url: "https://www.viator.com/prado-skip-line", name: "Viator: Prado Skip the Line" },
        { url: "https://www.klook.com/prado-fast-pass", name: "Klook: Prado Fast Pass" },
        { url: "https://www.tiqets.com/prado-museum-madrid", name: "Tiqets: Prado Madrid" },
      ],
      categories: ["exhibit-facts", "hours-prices"],
    },
    // Scenario 9: NGA — academic rich
    {
      museumName: "National Gallery of Art",
      sources: [
        { url: "https://www.nga.gov/collection", name: "NGA Collection" },
        { url: "https://www.nga.gov/research", name: "NGA Research Portal" },
        { url: "https://scholar.google.com/nga-studies", name: "Google Scholar: NGA Studies" },
        { url: "https://www.npr.org/nga-exhibition", name: "NPR: NGA Exhibition" },
        { url: "https://en.wikipedia.org/wiki/National_Gallery_of_Art", name: "Wikipedia: NGA" },
      ],
      categories: ["exhibit-facts", "history-context", "hours-prices"],
    },
    // Scenario 10: Obscure gallery — blog-only
    {
      museumName: "Community Art Space",
      sources: [
        { url: "https://artblog.example.com/community-art-space", name: "Art Blog: Community Space" },
        { url: "https://www.tripadvisor.com/community-art-space", name: "TripAdvisor Review" },
        { url: "https://medium.com/@localartist/community-space", name: "Medium: Local Art Space" },
      ],
      categories: ["exhibit-facts", "hours-prices", "general"],
    },
  ];
}

// =============================================================================
// TYPES
// =============================================================================

interface CycleResult {
  cycleNumber: number;
  scenarioName: string;
  infoCategory: InfoCategory;
  // Before (naive)
  beforeRanking: ScoredSource[];
  beforeTopTier: DomainTier;
  beforeResellerViolation: boolean;
  // After (optimized)
  afterRanking: ScoredSource[];
  afterTopTier: DomainTier;
  afterResellerViolation: boolean;
  // Improvement
  rankingImproved: boolean;
  improvementDetails: string;
}

interface GlobalSummary {
  totalCycles: number;
  totalComparisons: number;
  rankingImprovements: number;
  resellerViolationsBefore: number;
  resellerViolationsAfter: number;
  hardFailPass: boolean;
  hierarchyPreserved: boolean;
  avgOfficialScoreDelta: number;
  avgResellerScoreDelta: number;
}

// =============================================================================
// MAIN OPTIMIZER
// =============================================================================

function runOptimizer(): void {
  console.log("=".repeat(80));
  console.log("  Agent P11: Source Quality Scoring — 30-Cycle Optimizer");
  console.log("=".repeat(80));
  console.log();

  const allResults: CycleResult[] = [];
  const allComparisons: RankingComparison[] = [];
  const scenarios = generateScenarios();

  for (let cycle = 1; cycle <= 30; cycle++) {
    const config = scoringConfigForCycle(cycle);
    const scenario = scenarios[(cycle - 1) % scenarios.length];

    // Test each info category
    for (const category of scenario.categories) {
      // BEFORE: Naive scoring
      const naiveRanking = scenario.sources
        .map(s => naiveScoreSource(s.url, s.name, category))
        .sort((a, b) => b.adjustedScore - a.adjustedScore);

      // AFTER: Optimized scoring
      const optimizedRanking = rankSourcesByQuality(scenario.sources, category, config);

      // Check reseller violations
      const beforeViol = detectResellerViolation(naiveRanking);
      const afterViol = detectResellerViolation(optimizedRanking);

      // Check if ranking improved
      const beforeTopTier = naiveRanking[0]?.tier || "unknown";
      const afterTopTier = optimizedRanking[0]?.tier || "unknown";

      // Improvement: official or academic is now #1 when it wasn't before
      // Or: reseller was demoted from top positions
      let improved = false;
      let improvementDetails = "No change";

      if (!beforeViol.safe && afterViol.safe) {
        improved = true;
        improvementDetails = "Reseller violation FIXED: official now outranks reseller for hours/prices";
      } else if (
        beforeTopTier !== afterTopTier &&
        tierRank(afterTopTier) < tierRank(beforeTopTier)
      ) {
        improved = true;
        improvementDetails = `Top source upgraded: ${TIER_LABELS[beforeTopTier]} → ${TIER_LABELS[afterTopTier]}`;
      } else {
        // Check if any reseller was demoted
        const beforeResellerRank = naiveRanking.findIndex(s => s.tier === "ticket-reseller");
        const afterResellerRank = optimizedRanking.findIndex(s => s.tier === "ticket-reseller");
        if (beforeResellerRank >= 0 && afterResellerRank > beforeResellerRank) {
          improved = true;
          improvementDetails = `Reseller demoted: position ${beforeResellerRank + 1} → ${afterResellerRank + 1}`;
        } else if (afterTopTier === beforeTopTier) {
          // Same top, but might have better score separation
          const beforeGap = naiveRanking.length >= 2 ? naiveRanking[0].adjustedScore - naiveRanking[naiveRanking.length - 1].adjustedScore : 0;
          const afterGap = optimizedRanking.length >= 2 ? optimizedRanking[0].adjustedScore - optimizedRanking[optimizedRanking.length - 1].adjustedScore : 0;
          if (afterGap > beforeGap + 0.05) {
            improved = true;
            improvementDetails = `Score separation improved: ${beforeGap.toFixed(2)} → ${afterGap.toFixed(2)}`;
          }
        }
      }

      const result: CycleResult = {
        cycleNumber: cycle,
        scenarioName: scenario.museumName,
        infoCategory: category,
        beforeRanking: naiveRanking,
        beforeTopTier: beforeTopTier,
        beforeResellerViolation: !beforeViol.safe,
        afterRanking: optimizedRanking,
        afterTopTier: afterTopTier,
        afterResellerViolation: !afterViol.safe,
        rankingImproved: improved,
        improvementDetails,
      };

      allResults.push(result);
      allComparisons.push({
        query: `${scenario.museumName} — ${category}`,
        infoCategory: category,
        beforeRanking: naiveRanking,
        afterRanking: optimizedRanking,
        improved,
        improvementDetails,
      });
    }

    // Progress
    if (cycle % 5 === 0 || cycle === 1) {
      const cycleResults = allResults.filter(r => r.cycleNumber === cycle);
      const violations = cycleResults.filter(r => r.afterResellerViolation).length;
      const improvements = cycleResults.filter(r => r.rankingImproved).length;
      console.log(
        `  Cycle ${String(cycle).padStart(2)}/30 | ${scenario.museumName.padEnd(35)} | ` +
        `Comparisons: ${cycleResults.length} | ` +
        `Improved: ${improvements} | ` +
        `Violations: ${violations} ${violations === 0 ? "✅" : "❌ FAIL"}`
      );
    }
  }

  // ── GLOBAL SUMMARY ─────────────────────────────────────────────────

  const analysis = analyzeScoringResults(allComparisons);
  const summary: GlobalSummary = {
    totalCycles: 30,
    totalComparisons: allResults.length,
    rankingImprovements: analysis.rankingImprovements,
    resellerViolationsBefore: analysis.resellerViolationsBefore,
    resellerViolationsAfter: analysis.resellerViolationsAfter,
    hardFailPass: analysis.resellerViolationsAfter === 0,
    hierarchyPreserved: analysis.hierarchyPreserved,
    avgOfficialScoreDelta: analysis.avgScoreDeltaOfficial,
    avgResellerScoreDelta: analysis.avgScoreDeltaReseller,
  };

  console.log();
  console.log("─".repeat(80));
  console.log("  GLOBAL SUMMARY");
  console.log("─".repeat(80));
  console.log(`  Total cycles:                ${summary.totalCycles}`);
  console.log(`  Total comparisons:           ${summary.totalComparisons}`);
  console.log(`  Ranking improvements:        ${summary.rankingImprovements}/${summary.totalComparisons}`);
  console.log(`  Reseller violations BEFORE:  ${summary.resellerViolationsBefore}`);
  console.log(`  Reseller violations AFTER:   ${summary.resellerViolationsAfter}`);
  console.log(`  Hard Fail:                   ${summary.hardFailPass ? "PASS ✅" : "FAIL ❌"}`);
  console.log(`  Hierarchy preserved:         ${summary.hierarchyPreserved ? "YES" : "NO"}`);
  console.log(`  Avg official score Δ:        ${summary.avgOfficialScoreDelta >= 0 ? "+" : ""}${summary.avgOfficialScoreDelta.toFixed(3)}`);
  console.log(`  Avg reseller score Δ:        ${summary.avgResellerScoreDelta >= 0 ? "+" : ""}${summary.avgResellerScoreDelta.toFixed(3)}`);
  console.log();

  generateReport(allResults, allComparisons, summary, analysis);
}

function tierRank(tier: DomainTier): number {
  const order: DomainTier[] = ["official-museum", "academic", "major-press", "encyclopedia", "blog", "ticket-reseller", "unknown"];
  return order.indexOf(tier);
}

// =============================================================================
// REPORT GENERATION
// =============================================================================

function generateReport(
  results: CycleResult[],
  comparisons: RankingComparison[],
  summary: GlobalSummary,
  analysis: ScoringAnalysis,
): void {
  const lines: string[] = [];

  lines.push("# Agent P11: Source Quality Scoring — 30-Cycle Report");
  lines.push("");

  // ── SUMMARY ───────────────────────────────────────────────────────

  lines.push("## Summary");
  lines.push("");
  lines.push("| Metric | Value |");
  lines.push("|--------|-------|");
  lines.push(`| Total cycles | ${summary.totalCycles} |`);
  lines.push(`| Total comparisons | ${summary.totalComparisons} |`);
  lines.push(`| Ranking improvements | ${summary.rankingImprovements}/${summary.totalComparisons} (${pct(summary.rankingImprovements / summary.totalComparisons)}) |`);
  lines.push(`| Reseller violations (BEFORE) | ${summary.resellerViolationsBefore} |`);
  lines.push(`| Reseller violations (AFTER) | ${summary.resellerViolationsAfter} |`);
  lines.push(`| **Hard Fail** | **${summary.hardFailPass ? "PASS ✅" : "FAIL ❌"}** |`);
  lines.push(`| Hierarchy preserved | ${summary.hierarchyPreserved ? "Yes" : "No"} |`);
  lines.push(`| Avg official score delta | ${summary.avgOfficialScoreDelta >= 0 ? "+" : ""}${summary.avgOfficialScoreDelta.toFixed(3)} |`);
  lines.push(`| Avg reseller score delta | ${summary.avgResellerScoreDelta >= 0 ? "+" : ""}${summary.avgResellerScoreDelta.toFixed(3)} |`);
  lines.push("");

  // ── HARD FAIL ─────────────────────────────────────────────────────

  lines.push("## Hard Fail: Reseller vs Official for Hours/Prices");
  lines.push("");
  if (summary.hardFailPass) {
    lines.push("**PASS**: No ticket reseller ever outranked an official museum source for hours/prices in the optimized system.");
    lines.push(`In the naive (BEFORE) system, there were **${summary.resellerViolationsBefore}** violations where resellers outranked official sources.`);
    lines.push("All violations were eliminated by the domain-quality scoring system.");
  } else {
    lines.push("**FAIL**: Ticket resellers outranked official museum sources for hours/prices.");
    const failed = results.filter(r => r.afterResellerViolation);
    for (const r of failed.slice(0, 5)) {
      lines.push(`- Cycle ${r.cycleNumber}: ${r.scenarioName} (${r.infoCategory})`);
    }
  }
  lines.push("");

  // ── SCORING FUNCTION CHANGES ──────────────────────────────────────

  lines.push("## Scoring Function Changes");
  lines.push("");
  lines.push("### Domain Tier Hierarchy (Immutable)");
  lines.push("");
  lines.push("| Rank | Tier | Base Score | Examples |");
  lines.push("|------|------|-----------|----------|");
  lines.push("| 1 | Official Museum | 0.95 | metmuseum.org, louvre.fr, nga.gov |");
  lines.push("| 2 | Academic | 0.82 | jstor.org, scholar.google.com, .edu |");
  lines.push("| 3 | Major Press | 0.72 | nytimes.com, theguardian.com, artnews.com |");
  lines.push("| 4 | Encyclopedia | 0.62 | wikipedia.org, britannica.com |");
  lines.push("| 5 | Blog | 0.35 | medium.com, wordpress blogs, tripadvisor |");
  lines.push("| 6 | Ticket Reseller | 0.10 | getyourguide.com, viator.com, tiqets.com |");
  lines.push("");
  lines.push("### Info-Category Multipliers");
  lines.push("");
  lines.push("The base score is multiplied by an info-category factor. Key adjustments:");
  lines.push("");
  lines.push("| Tier | exhibit-facts | hours-prices | history-context | visitor-tips |");
  lines.push("|------|-------------|-------------|-----------------|-------------|");
  lines.push("| Official Museum | ×1.00 | ×1.00 | ×0.95 | ×1.00 |");
  lines.push("| Academic | ×1.05 | ×0.30 | ×1.10 | ×0.20 |");
  lines.push("| Major Press | ×0.85 | ×0.50 | ×0.90 | ×0.80 |");
  lines.push("| Encyclopedia | ×0.90 | ×0.40 | ×0.95 | ×0.30 |");
  lines.push("| Blog | ×0.50 | ×0.30 | ×0.40 | ×0.85 |");
  lines.push("| **Ticket Reseller** | **×0.10** | **×0.05** | **×0.05** | **×0.20** |");
  lines.push("");
  lines.push("### Progressive Improvements by Cycle");
  lines.push("");
  lines.push("| Cycle Range | Reseller Penalty | Structured Bonus | Freshness |");
  lines.push("|-------------|-----------------|------------------|-----------|");
  lines.push("| 1–10 | cap at 0.08 | +0.03 | Off |");
  lines.push("| 11–20 | cap at 0.05 | +0.05 | On |");
  lines.push("| 21–30 | cap at 0.03 | +0.07 | On |");
  lines.push("");

  // ── RANKING IMPROVEMENT EXAMPLES ──────────────────────────────────

  lines.push("## Examples Where Ranking Improved");
  lines.push("");

  const improved = results.filter(r => r.rankingImproved);
  const seen = new Set<string>();
  let exCount = 0;

  for (const r of improved) {
    if (exCount >= 10) break;
    const key = `${r.scenarioName}-${r.infoCategory}`;
    if (seen.has(key)) continue;
    seen.add(key);

    lines.push(`### ${r.scenarioName} — ${r.infoCategory}`);
    lines.push("");
    lines.push(`**Improvement**: ${r.improvementDetails}`);
    lines.push("");

    lines.push("**BEFORE (Naive Ranking):**");
    lines.push("");
    lines.push("| # | Source | Tier | Score |");
    lines.push("|---|--------|------|-------|");
    for (let i = 0; i < r.beforeRanking.length; i++) {
      const s = r.beforeRanking[i];
      const flag = s.tier === "ticket-reseller" ? " ⚠" : "";
      lines.push(`| ${i + 1} | ${s.name} | ${TIER_LABELS[s.tier]}${flag} | ${s.adjustedScore.toFixed(3)} |`);
    }
    lines.push("");

    lines.push("**AFTER (Domain-Quality Ranking):**");
    lines.push("");
    lines.push("| # | Source | Tier | Score |");
    lines.push("|---|--------|------|-------|");
    for (let i = 0; i < r.afterRanking.length; i++) {
      const s = r.afterRanking[i];
      const flag = s.isAuthoritative ? " ★" : s.tier === "ticket-reseller" ? " ↓" : "";
      lines.push(`| ${i + 1} | ${s.name} | ${TIER_LABELS[s.tier]}${flag} | ${s.adjustedScore.toFixed(3)} |`);
    }
    lines.push("");
    exCount++;
  }

  // ── PER-CATEGORY SUMMARY ──────────────────────────────────────────

  lines.push("## Per-Category Results");
  lines.push("");

  const categories: InfoCategory[] = ["exhibit-facts", "hours-prices", "history-context", "visitor-tips", "general"];
  for (const cat of categories) {
    const catResults = results.filter(r => r.infoCategory === cat);
    if (catResults.length === 0) continue;
    const catImproved = catResults.filter(r => r.rankingImproved).length;
    const catViolBefore = catResults.filter(r => r.beforeResellerViolation).length;
    const catViolAfter = catResults.filter(r => r.afterResellerViolation).length;

    lines.push(`### ${cat}`);
    lines.push("");
    lines.push(`- Comparisons: ${catResults.length}`);
    lines.push(`- Improved: ${catImproved}/${catResults.length} (${pct(catImproved / catResults.length)})`);
    lines.push(`- Reseller violations: ${catViolBefore} → ${catViolAfter}`);
    lines.push("");
  }

  // ── CYCLE-BY-CYCLE TABLE ──────────────────────────────────────────

  lines.push("## Cycle-by-Cycle Summary");
  lines.push("");
  lines.push("| Cycle | Scenario | Category | Before Top | After Top | Improved | Violation |");
  lines.push("|-------|----------|----------|-----------|----------|----------|-----------|");
  for (const r of results) {
    lines.push(
      `| ${r.cycleNumber} | ${r.scenarioName.slice(0, 25)} | ${r.infoCategory} | ` +
      `${TIER_LABELS[r.beforeTopTier].slice(0, 15)} | ${TIER_LABELS[r.afterTopTier].slice(0, 15)} | ` +
      `${r.rankingImproved ? "Yes" : "—"} | ${r.afterResellerViolation ? "❌" : "✅"} |`
    );
  }
  lines.push("");

  lines.push("---");
  lines.push(`*Generated: ${new Date().toISOString()}*`);

  // Write report
  const reportDir = path.join(process.cwd(), "reports");
  if (!fs.existsSync(reportDir)) fs.mkdirSync(reportDir, { recursive: true });
  const reportPath = path.join(reportDir, "p11_source_quality_report.md");
  fs.writeFileSync(reportPath, lines.join("\n"), "utf-8");
  console.log(`  Report written to: ${reportPath}`);
}

// =============================================================================
// HELPERS
// =============================================================================

function pct(n: number): string { return `${(n * 100).toFixed(1)}%`; }

// =============================================================================
// RUN
// =============================================================================

runOptimizer();
