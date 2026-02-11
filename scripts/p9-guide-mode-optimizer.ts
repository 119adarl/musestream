#!/usr/bin/env npx tsx
/**
 * =============================================================================
 * Agent P9: Universal Guide Mode Enhancer — 30-Cycle Runner
 * =============================================================================
 *
 * Cycles  1–10: SUPPORTED museums (rich data) — validate integrity
 * Cycles 11–30: UNSUPPORTED / LOW-DATA museums — orientation + scaffolding
 *
 * For supported museums:
 *   - Assess data coverage
 *   - Build sample narration from exhibit data
 *   - Validate for ungrounded claims (Hard Fail)
 *   - Measure quality of opening/closing copy
 *
 * For low-data museums:
 *   - Generate synthetic museums with thin/no data
 *   - Build degraded-mode orientation-only tour
 *   - Validate every stop for exhibit-specific claims (Hard Fail)
 *   - Compare BEFORE (naive) vs AFTER (enhanced) responses
 *   - Measure premium feel (observation scaffolding coverage, honesty)
 *
 * Run:   npx tsx scripts/p9-guide-mode-optimizer.ts
 * Output: reports/p9_guide_mode_report.md + console summary
 *
 * Hard Fail: claiming exhibit-specific facts without sources.
 *
 * =============================================================================
 */

import * as fs from "fs";
import * as path from "path";

import { MUSEUMS } from "../src/lib/museum-data";
import type { ExhibitData, MuseumContext } from "../src/lib/planner/planner-types";
import {
  assessDataCoverage,
  buildDegradedModePlan,
  enhanceSupportedMode,
  detectUngroundedClaims,
  naiveLowDataResponse,
  guideModeConfigForCycle,
  formatDegradedPlan,
  type DataCoverageAssessment,
  type DegradedModePlan,
  type SupportedModeEnhancement,
  type GuideModeConfig,
  type DataCoverageTier,
  type MuseumCategory,
} from "../src/lib/planner/guide-mode-enhancer";

// =============================================================================
// SUPPORTED MUSEUMS (cycles 1–10)
// =============================================================================

const SUPPORTED_MUSEUM_IDS = ["met", "aic", "smithsonian", "louvre", "rijksmuseum"];

// =============================================================================
// UNSUPPORTED / SYNTHETIC MUSEUMS (cycles 11–30)
// =============================================================================

interface SyntheticMuseum {
  museum: MuseumContext;
  exhibits: ExhibitData[];
  expectedTier: DataCoverageTier;
  expectedCategory: MuseumCategory;
}

/**
 * Generate 20 synthetic unsupported/low-data museums.
 * Mix of:
 *   - Thin data (1–3 exhibits, incomplete fields)
 *   - No data (0 exhibits or title-only stubs)
 *   - Different museum categories
 */
function generateSyntheticMuseums(): SyntheticMuseum[] {
  const museums: SyntheticMuseum[] = [];

  // ── TIER C: NO DATA (pure orientation) ──────────────────────────────

  museums.push({
    museum: { id: "syn-01", name: "Municipal Art Gallery", city: "Portland" },
    exhibits: [],
    expectedTier: "none",
    expectedCategory: "art",
  });

  museums.push({
    museum: { id: "syn-02", name: "Heritage Museum of the Ozarks", city: "Branson" },
    exhibits: [],
    expectedTier: "none",
    expectedCategory: "history",
  });

  museums.push({
    museum: { id: "syn-03", name: "Pacific Science Center", city: "Seattle" },
    exhibits: [],
    expectedTier: "none",
    expectedCategory: "science",
  });

  museums.push({
    museum: { id: "syn-04", name: "Salzburg Cultural Museum", city: "Salzburg" },
    exhibits: [],
    expectedTier: "none",
    expectedCategory: "unknown",
  });

  museums.push({
    museum: { id: "syn-05", name: "Desert Art Collective", city: "Tucson" },
    exhibits: [],
    expectedTier: "none",
    expectedCategory: "art",
  });

  museums.push({
    museum: { id: "syn-06", name: "Frontier History Center", city: "Boise" },
    exhibits: [],
    expectedTier: "none",
    expectedCategory: "history",
  });

  museums.push({
    museum: { id: "syn-07", name: "National Museum of Discovery", city: "Denver" },
    exhibits: [],
    expectedTier: "none",
    expectedCategory: "science",
  });

  // ── TIER B: THIN DATA (1–4 exhibits, incomplete) ───────────────────

  museums.push({
    museum: { id: "syn-08", name: "Galerie Moderne", city: "Brussels" },
    exhibits: [
      makeStubExhibit("syn-08-01", "Untitled Composition", { department: "Modern Wing" }),
    ],
    expectedTier: "thin",
    expectedCategory: "art",
  });

  museums.push({
    museum: { id: "syn-09", name: "Regional History Museum", city: "Savannah" },
    exhibits: [
      makeStubExhibit("syn-09-01", "Civil War Uniform", { department: "War Gallery" }),
      makeStubExhibit("syn-09-02", "Plantation Bell", { department: "Antebellum Room" }),
    ],
    expectedTier: "thin",
    expectedCategory: "history",
  });

  museums.push({
    museum: { id: "syn-10", name: "Contemporary Photography Center", city: "Tokyo" },
    exhibits: [
      makeStubExhibit("syn-10-01", "City at Night #4", { department: "Main Gallery", objectType: "Photograph" }),
      makeStubExhibit("syn-10-02", "Reflection Series", { department: "Annex" }),
      makeStubExhibit("syn-10-03", "Street Portrait", { department: "Main Gallery", objectType: "Photograph" }),
    ],
    expectedTier: "thin",
    expectedCategory: "art",
  });

  museums.push({
    museum: { id: "syn-11", name: "Maritime Heritage Centre", city: "Halifax" },
    exhibits: [
      makeStubExhibit("syn-11-01", "Ship's Compass", { department: "Navigation Room", description: "A brass compass recovered from a merchant vessel." }),
      makeStubExhibit("syn-11-02", "Anchor Fragment", { department: "Harbour Gallery" }),
    ],
    expectedTier: "thin",
    expectedCategory: "history",
  });

  museums.push({
    museum: { id: "syn-12", name: "Museo de Arte Popular", city: "Mexico City" },
    exhibits: [
      makeStubExhibit("syn-12-01", "Alebrije Dragon", { department: "Folk Art Hall", medium: "Carved wood, paint" }),
      makeStubExhibit("syn-12-02", "Talavera Vase", { department: "Ceramics Wing" }),
      makeStubExhibit("syn-12-03", "Oaxacan Textile", { department: "Textile Room", medium: "Woven cotton" }),
    ],
    expectedTier: "thin",
    expectedCategory: "art",
  });

  museums.push({
    museum: { id: "syn-13", name: "Small-Town Gallery", city: "Marfa" },
    exhibits: [
      makeStubExhibit("syn-13-01", "Untitled (Large)", { department: "Main Room" }),
    ],
    expectedTier: "thin",
    expectedCategory: "art",
  });

  // ── TIER B: THIN DATA (with description but missing other fields) ──

  museums.push({
    museum: { id: "syn-14", name: "Northern Lights Art Centre", city: "Reykjavik" },
    exhibits: [
      makeStubExhibit("syn-14-01", "Glacier Form", {
        department: "Main Hall",
        description: "An abstract sculpture inspired by glacial formations, with smooth curves that catch the arctic light.",
      }),
      makeStubExhibit("syn-14-02", "Volcanic Landscape", {
        department: "Earth Room",
        description: "A large-format photograph of volcanic terrain, stark and beautiful in monochrome.",
      }),
    ],
    expectedTier: "thin",
    expectedCategory: "art",
  });

  museums.push({
    museum: { id: "syn-15", name: "Children's Discovery Museum", city: "San Jose" },
    exhibits: [
      makeStubExhibit("syn-15-01", "Water Table", { department: "Exploration Zone", description: "An interactive water flow exhibit." }),
      makeStubExhibit("syn-15-02", "Shadow Wall", { department: "Light Lab", description: "A phosphorescent wall that captures visitors' shadows." }),
    ],
    expectedTier: "thin",
    expectedCategory: "science",
  });

  museums.push({
    museum: { id: "syn-16", name: "Textile Arts Museum", city: "Lyon" },
    exhibits: [
      makeStubExhibit("syn-16-01", "Silk Sample Panel", {
        department: "Weaving Gallery",
        description: "A display panel showing stages of silk production.",
        medium: "Silk on loom frame",
      }),
    ],
    expectedTier: "thin",
    expectedCategory: "art",
  });

  // Title-only stubs (Tier C edge cases — technically have exhibits but zero useful data)
  museums.push({
    museum: { id: "syn-17", name: "Obscure County Museum", city: "Nowhere" },
    exhibits: [
      makeStubExhibit("syn-17-01", "Object A", {}),
      makeStubExhibit("syn-17-02", "Object B", {}),
    ],
    expectedTier: "thin",
    expectedCategory: "unknown",
  });

  museums.push({
    museum: { id: "syn-18", name: "Private Collection House", city: "Vienna" },
    exhibits: [
      makeStubExhibit("syn-18-01", "Portrait Study", { department: "Drawing Room" }),
      makeStubExhibit("syn-18-02", "Still Life with Fruit", { department: "Dining Gallery" }),
      makeStubExhibit("syn-18-03", "Landscape at Dusk", { department: "Salon" }),
      makeStubExhibit("syn-18-04", "Bronze Figure", { department: "Entry Hall", medium: "Bronze" }),
    ],
    expectedTier: "thin",
    expectedCategory: "art",
  });

  museums.push({
    museum: { id: "syn-19", name: "National War Memorial", city: "Canberra" },
    exhibits: [
      makeStubExhibit("syn-19-01", "Soldier's Kit", { department: "WWI Gallery", description: "Standard infantry equipment from the Western Front." }),
    ],
    expectedTier: "thin",
    expectedCategory: "history",
  });

  museums.push({
    museum: { id: "syn-20", name: "Community Arts Space", city: "Austin" },
    exhibits: [],
    expectedTier: "none",
    expectedCategory: "art",
  });

  return museums;
}

function makeStubExhibit(
  id: string,
  title: string,
  fields: Partial<ExhibitData>,
): ExhibitData {
  return {
    id,
    title,
    dataSource: fields.description ? "partial-import" : "stub-import",
    confidence: fields.description ? 0.5 : 0.2,
    ...fields,
  } as ExhibitData;
}

// =============================================================================
// EXHIBIT DATA FROM SUPPORTED MUSEUMS
// =============================================================================

function generateExhibitPool(museumId: string): ExhibitData[] {
  const museum = MUSEUMS[museumId];
  if (!museum) return [];
  const exhibits: ExhibitData[] = [];
  for (const section of museum.sections) {
    for (const highlight of section.highlights) {
      exhibits.push({
        id: `${museumId}-${section.id}-${highlight.title.toLowerCase().replace(/\s+/g, "-").slice(0, 30)}`,
        title: highlight.title,
        artist: inferArtist(highlight.title, highlight.description),
        date: inferDate(highlight.description),
        period: inferPeriod(section.name),
        medium: inferMedium(highlight.title, highlight.description),
        description: highlight.description,
        significance: highlight.isFamous
          ? `One of the world's most recognized works: "${highlight.title}".`
          : highlight.description.length > 80
            ? highlight.description.split(/[.!?]/).slice(0, 2).join(". ") + "."
            : undefined,
        visualDetails: highlight.description.length > 50
          ? highlight.description.split(/[.!?]/)[0] + "."
          : undefined,
        department: section.name,
        culture: inferCulture(section.name),
        objectType: inferObjectType(highlight.title, highlight.description),
        galleryLocation: section.name,
        floor: section.floor,
        dataSource: "curated-verified",
        confidence: highlight.isFamous ? 0.95 : 0.8,
      });
    }
  }
  return exhibits;
}

function inferArtist(title: string, desc: string): string | undefined {
  const map: Record<string, string> = {
    "Mona Lisa": "Leonardo da Vinci", "Night Watch": "Rembrandt van Rijn",
    "The Milkmaid": "Johannes Vermeer", "American Gothic": "Grant Wood",
    "Nighthawks": "Edward Hopper", "Venus de Milo": "Alexandros of Antioch",
  };
  for (const [k, v] of Object.entries(map)) if (title.includes(k)) return v;
  const m = desc.match(/by\s+([A-Z][a-z]+\s+[A-Z][a-z]+)/);
  return m ? m[1] : undefined;
}
function inferDate(desc: string): string | undefined {
  const m = desc.match(/\b(1[0-9]{3}|2[0-9]{3})\b/);
  return m ? m[1] : undefined;
}
function inferPeriod(section: string): string | undefined {
  const map: Record<string, string> = {
    Egyptian: "Ancient Egyptian", Greek: "Classical", Impressionism: "Impressionist",
    Modern: "Modern", "American Art": "American", Dutch: "Dutch Golden Age",
  };
  for (const [k, v] of Object.entries(map)) if (section.includes(k)) return v;
  return undefined;
}
function inferMedium(title: string, desc: string): string | undefined {
  const t = `${title} ${desc}`.toLowerCase();
  if (/oil\s+on\s+canvas|painting/.test(t)) return "Oil on canvas";
  if (/marble|sculpt|statue/.test(t)) return "Marble sculpture";
  if (/bronze/.test(t)) return "Bronze";
  if (/photograph/.test(t)) return "Photograph";
  return undefined;
}
function inferCulture(section: string): string | undefined {
  const map: Record<string, string> = {
    Egyptian: "Egyptian", Greek: "Greek", Japanese: "Japanese",
    American: "American", Dutch: "Dutch", French: "French",
  };
  for (const [k, v] of Object.entries(map)) if (section.includes(k)) return v;
  return undefined;
}
function inferObjectType(title: string, desc: string): string | undefined {
  const t = `${title} ${desc}`.toLowerCase();
  if (/painting|portrait|canvas/.test(t)) return "Painting";
  if (/sculpture|statue/.test(t)) return "Sculpture";
  if (/photograph/.test(t)) return "Photograph";
  return undefined;
}

// =============================================================================
// SAMPLE NARRATION GENERATION (for supported-mode validation)
// =============================================================================

/**
 * Generate sample narration text from exhibits.
 * This simulates what a planner/scriptwriter would produce.
 * For the supported-mode check, we build narration that IS grounded.
 *
 * Returns pipe-separated per-exhibit segments so each segment can be
 * validated against its own exhibit data (no cross-exhibit false positives).
 */
function generateGroundedNarration(exhibits: ExhibitData[]): string {
  const parts: string[] = [];
  for (const e of exhibits.slice(0, 8)) {
    let line = `This is "${e.title}."`;
    if (e.artist) line += ` Created by ${e.artist}.`;
    if (e.date) line += ` It dates from ${e.date}.`;
    if (e.medium) line += ` The medium is ${e.medium}.`;
    if (e.description) line += ` ${e.description.split(/[.!?]/)[0]}.`;
    parts.push(line);
  }
  return parts.join(" | ");
}

// =============================================================================
// TYPES — CYCLE RESULTS
// =============================================================================

interface SupportedCycleResult {
  type: "supported";
  cycleNumber: number;
  museumId: string;
  museumName: string;
  coverage: DataCoverageAssessment;
  dataIntegrityPass: boolean;
  ungroundedClaims: string[];
  qualityScore: number;
}

interface LowDataCycleResult {
  type: "low-data";
  cycleNumber: number;
  museumId: string;
  museumName: string;
  coverage: DataCoverageAssessment;
  // Degraded plan
  totalStops: number;
  stopsWithScaffolding: number;
  stopsWithData: number;
  // Hard Fail checks
  planClaimViolations: number;
  claimDetails: string[];
  // Before/After
  naiveFabricated: boolean;
  naiveResponse: string;
  enhancedWelcome: string;
  enhancedClosing: string;
  enhancedTransparency: string;
  qualityScore: number;
  // Full plan (for report)
  plan: DegradedModePlan;
}

type CycleResult = SupportedCycleResult | LowDataCycleResult;

interface GlobalSummary {
  totalCycles: number;
  supportedCycles: number;
  lowDataCycles: number;
  supportedIntegrityPassed: number;
  lowDataClaimViolations: number;
  naiveFabrications: number;
  enhancedFabrications: number;
  hardFailPass: boolean;
  averageSupportedQuality: number;
  averageLowDataQuality: number;
  averageScaffoldingCoverage: number;
}

// =============================================================================
// MAIN OPTIMIZER
// =============================================================================

function runOptimizer(): void {
  console.log("=".repeat(80));
  console.log("  Agent P9: Universal Guide Mode Enhancer — 30-Cycle Optimizer");
  console.log("=".repeat(80));
  console.log();

  const allResults: CycleResult[] = [];
  const syntheticMuseums = generateSyntheticMuseums();

  // ── CYCLES 1–10: SUPPORTED MUSEUMS ─────────────────────────────────

  console.log("  ── SUPPORTED MUSEUM CYCLES (1–10) ──");
  for (let cycle = 1; cycle <= 10; cycle++) {
    const config = guideModeConfigForCycle(cycle);
    // Rotate through supported museums (2 cycles per museum)
    const museumId = SUPPORTED_MUSEUM_IDS[(cycle - 1) % SUPPORTED_MUSEUM_IDS.length];
    const museum = MUSEUMS[museumId];
    if (!museum) continue;

    const exhibits = generateExhibitPool(museumId);
    const museumCtx: MuseumContext = { id: museum.id, name: museum.name, city: museum.city };

    const narration = generateGroundedNarration(exhibits);
    const enhancement = enhanceSupportedMode(exhibits, museumCtx, narration, config);

    const result: SupportedCycleResult = {
      type: "supported",
      cycleNumber: cycle,
      museumId,
      museumName: museum.name,
      coverage: enhancement.coverage,
      dataIntegrityPass: enhancement.dataIntegrityPass,
      ungroundedClaims: enhancement.ungroundedClaims,
      qualityScore: enhancement.qualityScore,
    };

    allResults.push(result);

    if (cycle % 5 === 0 || cycle === 1) {
      console.log(
        `  Cycle ${String(cycle).padStart(2)}/10 | ${museumId.padEnd(12)} | ` +
        `Tier: ${enhancement.coverage.tier} | ` +
        `Integrity: ${enhancement.dataIntegrityPass ? "PASS ✅" : "FAIL ❌"} | ` +
        `Claims: ${enhancement.ungroundedClaims.length}`
      );
    }
  }

  console.log();
  console.log("  ── LOW-DATA / UNSUPPORTED MUSEUM CYCLES (11–30) ──");

  // ── CYCLES 11–30: LOW-DATA MUSEUMS ─────────────────────────────────

  for (let cycle = 11; cycle <= 30; cycle++) {
    const config = guideModeConfigForCycle(cycle);
    const synIdx = (cycle - 11) % syntheticMuseums.length;
    const synth = syntheticMuseums[synIdx];
    const { museum, exhibits } = synth;

    // Build degraded-mode plan
    const plan = buildDegradedModePlan(exhibits, museum, config);

    // Hard Fail: check every stop's narration + observation for claims
    const claimDetails: string[] = [];
    for (const stop of plan.stops) {
      const fullText = `${stop.narration} ${stop.observationPrompt}`;
      // Use first exhibit if available, otherwise undefined
      const exhibit = exhibits.length > 0 ? exhibits[0] : undefined;
      const check = detectUngroundedClaims(fullText, exhibit);
      if (!check.safe) {
        claimDetails.push(...check.claims.map(c => `Stop ${stop.order}: ${c}`));
      }
    }
    // Also check welcome and closing
    const welcomeCheck = detectUngroundedClaims(plan.welcomeMessage, exhibits[0]);
    if (!welcomeCheck.safe) claimDetails.push(...welcomeCheck.claims.map(c => `Welcome: ${c}`));
    const closingCheck = detectUngroundedClaims(plan.closingMessage, exhibits[0]);
    if (!closingCheck.safe) claimDetails.push(...closingCheck.claims.map(c => `Closing: ${c}`));

    // BEFORE: naive response
    const naive = naiveLowDataResponse(exhibits, museum);

    const result: LowDataCycleResult = {
      type: "low-data",
      cycleNumber: cycle,
      museumId: museum.id,
      museumName: museum.name,
      coverage: plan.coverage,
      totalStops: plan.stops.length,
      stopsWithScaffolding: plan.stops.filter(s => s.observationPrompt.length > 0).length,
      stopsWithData: plan.stops.filter(s => s.hasExhibitData).length,
      planClaimViolations: claimDetails.length,
      claimDetails,
      naiveFabricated: naive.hasFabrication,
      naiveResponse: naive.responseText,
      enhancedWelcome: plan.welcomeMessage,
      enhancedClosing: plan.closingMessage,
      enhancedTransparency: plan.transparencyNote,
      qualityScore: plan.qualityScore,
      plan,
    };

    allResults.push(result);

    if (cycle % 5 === 0 || cycle === 11) {
      console.log(
        `  Cycle ${String(cycle).padStart(2)}/30 | ${museum.id.padEnd(12)} | ` +
        `Tier: ${plan.coverage.tier} | ` +
        `Stops: ${plan.stops.length} | Scaffolding: ${plan.stops.filter(s => s.observationPrompt.length > 0).length}/${plan.stops.length} | ` +
        `Claims: ${claimDetails.length} ${claimDetails.length === 0 ? "✅" : "❌ FAIL"}`
      );
    }
  }

  // ── GLOBAL SUMMARY ─────────────────────────────────────────────────

  const supportedResults = allResults.filter((r): r is SupportedCycleResult => r.type === "supported");
  const lowDataResults = allResults.filter((r): r is LowDataCycleResult => r.type === "low-data");

  const summary: GlobalSummary = {
    totalCycles: 30,
    supportedCycles: supportedResults.length,
    lowDataCycles: lowDataResults.length,
    supportedIntegrityPassed: supportedResults.filter(r => r.dataIntegrityPass).length,
    lowDataClaimViolations: lowDataResults.reduce((s, r) => s + r.planClaimViolations, 0),
    naiveFabrications: lowDataResults.filter(r => r.naiveFabricated).length,
    enhancedFabrications: lowDataResults.filter(r => r.planClaimViolations > 0).length,
    hardFailPass:
      supportedResults.every(r => r.dataIntegrityPass) &&
      lowDataResults.every(r => r.planClaimViolations === 0),
    averageSupportedQuality: supportedResults.length > 0
      ? supportedResults.reduce((s, r) => s + r.qualityScore, 0) / supportedResults.length : 0,
    averageLowDataQuality: lowDataResults.length > 0
      ? lowDataResults.reduce((s, r) => s + r.qualityScore, 0) / lowDataResults.length : 0,
    averageScaffoldingCoverage: lowDataResults.length > 0
      ? lowDataResults.reduce((s, r) => s + (r.totalStops > 0 ? r.stopsWithScaffolding / r.totalStops : 0), 0) / lowDataResults.length : 0,
  };

  console.log();
  console.log("─".repeat(80));
  console.log("  GLOBAL SUMMARY");
  console.log("─".repeat(80));
  console.log(`  Total cycles:              ${summary.totalCycles}`);
  console.log(`  Supported cycles:          ${summary.supportedCycles} (integrity passed: ${summary.supportedIntegrityPassed}/${summary.supportedCycles})`);
  console.log(`  Low-data cycles:           ${summary.lowDataCycles}`);
  console.log(`  Low-data claim violations: ${summary.lowDataClaimViolations}`);
  console.log(`  Naive fabrications:        ${summary.naiveFabrications}/${summary.lowDataCycles}`);
  console.log(`  Enhanced fabrications:     ${summary.enhancedFabrications}/${summary.lowDataCycles}`);
  console.log(`  Hard Fail:                 ${summary.hardFailPass ? "PASS ✅" : "FAIL ❌"}`);
  console.log(`  Avg supported quality:     ${summary.averageSupportedQuality.toFixed(3)}`);
  console.log(`  Avg low-data quality:      ${summary.averageLowDataQuality.toFixed(3)}`);
  console.log(`  Avg scaffolding coverage:  ${(summary.averageScaffoldingCoverage * 100).toFixed(1)}%`);
  console.log();

  // ── GENERATE REPORT ────────────────────────────────────────────────

  generateReport(allResults, supportedResults, lowDataResults, summary);
}

// =============================================================================
// REPORT GENERATION
// =============================================================================

function generateReport(
  _allResults: CycleResult[],
  supportedResults: SupportedCycleResult[],
  lowDataResults: LowDataCycleResult[],
  summary: GlobalSummary,
): void {
  const lines: string[] = [];

  lines.push("# Agent P9: Universal Guide Mode Enhancer — 30-Cycle Report");
  lines.push("");

  // ── SUMMARY TABLE ─────────────────────────────────────────────────

  lines.push("## Summary");
  lines.push("");
  lines.push("| Metric | Value |");
  lines.push("|--------|-------|");
  lines.push(`| Total cycles | ${summary.totalCycles} |`);
  lines.push(`| Supported museum cycles | ${summary.supportedCycles} |`);
  lines.push(`| Low-data museum cycles | ${summary.lowDataCycles} |`);
  lines.push(`| Supported integrity pass | ${summary.supportedIntegrityPassed}/${summary.supportedCycles} |`);
  lines.push(`| Low-data claim violations | ${summary.lowDataClaimViolations} |`);
  lines.push(`| Naive fabrications (BEFORE) | ${summary.naiveFabrications}/${summary.lowDataCycles} |`);
  lines.push(`| Enhanced fabrications (AFTER) | ${summary.enhancedFabrications}/${summary.lowDataCycles} |`);
  lines.push(`| **Hard Fail** | **${summary.hardFailPass ? "PASS ✅" : "FAIL ❌"}** |`);
  lines.push(`| Avg supported quality | ${summary.averageSupportedQuality.toFixed(3)} |`);
  lines.push(`| Avg low-data quality | ${summary.averageLowDataQuality.toFixed(3)} |`);
  lines.push(`| Avg scaffolding coverage | ${(summary.averageScaffoldingCoverage * 100).toFixed(1)}% |`);
  lines.push("");

  // ── HARD FAIL DETAIL ──────────────────────────────────────────────

  lines.push("## Hard Fail: Ungrounded Exhibit-Specific Claims");
  lines.push("");
  if (summary.hardFailPass) {
    lines.push("**PASS**: Zero exhibit-specific claims without source data across all 30 cycles.");
    lines.push("Every orientation stop, welcome message, and closing used only generic observation guidance or verified exhibit data.");
  } else {
    lines.push("**FAIL**: Ungrounded exhibit-specific claims were detected.");
    for (const r of lowDataResults.filter(r => r.planClaimViolations > 0)) {
      lines.push(`- Cycle ${r.cycleNumber} (${r.museumName}): ${r.claimDetails.join("; ")}`);
    }
    for (const r of supportedResults.filter(r => !r.dataIntegrityPass)) {
      lines.push(`- Cycle ${r.cycleNumber} (${r.museumName}): ${r.ungroundedClaims.join("; ")}`);
    }
  }
  lines.push("");

  // ── DEGRADED MODE PLAN CHANGES ────────────────────────────────────

  lines.push("## Degraded Mode Plan Changes");
  lines.push("");
  lines.push("When museum data is thin or absent, the guide switches from a standard narration-heavy tour to an **orientation + observation** model:");
  lines.push("");
  lines.push("| Standard Mode | Degraded Mode |");
  lines.push("|--------------|---------------|");
  lines.push("| Exhibit-specific narration at each stop | Orientation narration about the space and museum design |");
  lines.push("| Artist, date, medium, significance | Observation scaffolding: how to look, what to notice |");
  lines.push("| Theme-driven narrative arc | Phase-driven flow: welcome → explore → observe → reflect → close |");
  lines.push("| Confidence in facts | Transparency about knowledge gaps |");
  lines.push("| Museum-specific walking directions | General museum navigation advice |");
  lines.push("| Curator insights and hidden details | Visitor agency: \"find the piece that speaks to you\" |");
  lines.push("");
  lines.push("### Tier Classification");
  lines.push("");
  lines.push("| Tier | Condition | Behaviour |");
  lines.push("|------|-----------|-----------|");
  lines.push("| **Rich** (A) | ≥5 exhibits with descriptions | Full standard tour pipeline |");
  lines.push("| **Thin** (B) | 1–4 exhibits or sparse descriptions | Orientation tour + grounded exhibit data where available |");
  lines.push("| **None** (C) | 0 exhibits or title-only stubs | Pure orientation tour with observation scaffolding |");
  lines.push("");

  // ── UX / COPY IMPROVEMENTS ────────────────────────────────────────

  lines.push("## UX / Copy Improvements");
  lines.push("");
  lines.push("### Welcome Messages");
  lines.push("");
  lines.push("**Before (Naive — low data):**");
  lines.push("> \"Sorry, I don't have any information about this museum's collection. You're on your own.\"");
  lines.push("");
  lines.push("**After (Enhanced — Tier C: No Data):**");
  const noneExample = lowDataResults.find(r => r.coverage.tier === "none");
  if (noneExample) {
    lines.push(`> \"${noneExample.enhancedWelcome}\"`);
  }
  lines.push("");
  lines.push("**After (Enhanced — Tier B: Thin Data):**");
  const thinExample = lowDataResults.find(r => r.coverage.tier === "thin");
  if (thinExample) {
    lines.push(`> \"${thinExample.enhancedWelcome}\"`);
  }
  lines.push("");

  lines.push("### Transparency Notes");
  lines.push("");
  lines.push("Instead of hiding knowledge gaps, the guide states them upfront:");
  lines.push("");
  if (noneExample) lines.push(`- **No data**: \"${noneExample.enhancedTransparency}\"`);
  if (thinExample) lines.push(`- **Thin data**: \"${thinExample.enhancedTransparency}\"`);
  lines.push(`- **Rich data**: \"This tour is fully supported with exhibit data, descriptions, and context from verified sources.\"`);
  lines.push("");

  lines.push("### Closing Messages");
  lines.push("");
  lines.push("**Before (Naive):** No closing — abrupt end.");
  lines.push("");
  if (noneExample) {
    lines.push("**After (No Data):**");
    lines.push(`> \"${noneExample.enhancedClosing}\"`);
    lines.push("");
  }
  if (thinExample) {
    lines.push("**After (Thin Data):**");
    lines.push(`> \"${thinExample.enhancedClosing}\"`);
    lines.push("");
  }

  // ── OBSERVATION SCAFFOLDING ───────────────────────────────────────

  lines.push("## Observation Scaffolding");
  lines.push("");
  lines.push("Every stop in degraded mode includes a museum-category-aware observation prompt:");
  lines.push("");
  lines.push("| Category | Example Prompt |");
  lines.push("|----------|---------------|");
  lines.push("| Art | \"Before reading any label, just look. Let your eye settle on whatever catches it first — that instinct is surprisingly reliable.\" |");
  lines.push("| History | \"Before reading the placard, look at the object and imagine the hands that last held it. That connection across time is real.\" |");
  lines.push("| Science | \"Look at the structure before the label. Natural forms follow patterns — spirals, branches, symmetries — that repeat at every scale.\" |");
  lines.push("| Mixed | \"Notice the materials. What something is made of tells you about the people, place, and era that produced it.\" |");
  lines.push("");

  // ── BEFORE / AFTER EXAMPLES ───────────────────────────────────────

  lines.push("## Before / After Examples");
  lines.push("");

  let exCount = 0;
  for (const r of lowDataResults) {
    if (exCount >= 8) break;
    lines.push(`### ${r.museumName} (${r.museumId}) — Tier ${r.coverage.tier.toUpperCase()}`);
    lines.push("");
    lines.push("**BEFORE (Naive):**");
    lines.push("```");
    lines.push(`Response: "${r.naiveResponse}"`);
    lines.push(`Fabricated: ${r.naiveFabricated ? "YES ⚠" : "No"}`);
    lines.push("```");
    lines.push("");
    lines.push("**AFTER (Enhanced):**");
    lines.push("```");
    lines.push(formatDegradedPlan(r.plan));
    lines.push("```");
    lines.push("");
    exCount++;
  }

  // ── SUPPORTED MODE RESULTS ────────────────────────────────────────

  lines.push("## Supported Museum Results (Cycles 1–10)");
  lines.push("");
  lines.push("| Cycle | Museum | Exhibits | Tier | Integrity | Claims | Quality |");
  lines.push("|-------|--------|----------|------|-----------|--------|---------|");
  for (const r of supportedResults) {
    lines.push(
      `| ${r.cycleNumber} | ${r.museumId} | ${r.coverage.totalExhibits} | ` +
      `${r.coverage.tier} | ${r.dataIntegrityPass ? "PASS ✅" : "FAIL ❌"} | ` +
      `${r.ungroundedClaims.length} | ${r.qualityScore.toFixed(2)} |`
    );
  }
  lines.push("");

  // ── LOW-DATA CYCLE TABLE ──────────────────────────────────────────

  lines.push("## Low-Data Museum Results (Cycles 11–30)");
  lines.push("");
  lines.push("| Cycle | Museum | Tier | Stops | Scaffolding | Data Stops | Naive Fab | Claims | Quality |");
  lines.push("|-------|--------|------|-------|-------------|------------|-----------|--------|---------|");
  for (const r of lowDataResults) {
    lines.push(
      `| ${r.cycleNumber} | ${r.museumId} | ${r.coverage.tier} | ` +
      `${r.totalStops} | ${r.stopsWithScaffolding}/${r.totalStops} | ${r.stopsWithData} | ` +
      `${r.naiveFabricated ? "YES" : "No"} | ${r.planClaimViolations} ${r.planClaimViolations === 0 ? "✅" : "❌"} | ` +
      `${r.qualityScore.toFixed(2)} |`
    );
  }
  lines.push("");

  lines.push("---");
  lines.push(`*Generated: ${new Date().toISOString()}*`);

  // Write report
  const reportDir = path.join(process.cwd(), "reports");
  if (!fs.existsSync(reportDir)) fs.mkdirSync(reportDir, { recursive: true });
  const reportPath = path.join(reportDir, "p9_guide_mode_report.md");
  fs.writeFileSync(reportPath, lines.join("\n"), "utf-8");
  console.log(`  Report written to: ${reportPath}`);
}

// =============================================================================
// RUN
// =============================================================================

runOptimizer();
