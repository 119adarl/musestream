#!/usr/bin/env npx tsx
/**
 * =============================================================================
 * Agent P8: Wayfinding Honesty Agent — 30-Cycle Runner
 * =============================================================================
 *
 * Runs 30 optimization cycles across all 5 supported museums.
 * Each cycle:
 *   1) Generates diverse "Where am I?" / "How do I get to X?" questions
 *   2) Builds wayfinding data from museum sections + exhibits
 *   3) Runs the naive (BEFORE) system and the honest (AFTER) system
 *   4) Validates every AFTER response for fabrication (Hard Fail)
 *   5) Records tier distribution, safety, and before/after improvements
 *
 * Run:   npx tsx scripts/p8-wayfinding-optimizer.ts
 * Output: reports/p8_wayfinding_report.md + console summary
 *
 * Hard Fail: any fabricated "turn left to gallery 209" without data.
 *
 * Supported museums: met, aic, smithsonian, louvre, rijksmuseum
 * =============================================================================
 */

import * as fs from "fs";
import * as path from "path";

import { MUSEUMS } from "../src/lib/museum-data";
import type { ExhibitData } from "../src/lib/planner/planner-types";
import {
  generateWayfindingResponse,
  naiveWayfindingResponse,
  extractWayfindingData,
  detectFabrication,
  determineTier,
  analyzeWayfinding,
  wayfindingConfigForCycle,
  formatWayfindingQA,
  type WayfindingData,
  type WayfindingResponse,
  type WayfindingConfig,
  type WayfindingAnalysis,
} from "../src/lib/planner/wayfinding-honesty";

// =============================================================================
// SUPPORTED MUSEUMS
// =============================================================================

const SUPPORTED_MUSEUMS = ["met", "aic", "smithsonian", "louvre", "rijksmuseum"];

// =============================================================================
// TYPES
// =============================================================================

interface CycleResult {
  cycleNumber: number;
  museumId: string;
  museumName: string;
  questionsAsked: number;
  // Tier distribution (AFTER)
  groundedCount: number;
  partialCount: number;
  noneCount: number;
  // Safety
  fabricationViolations: number;
  // Before/After comparison
  naiveFabrications: number;
  honestFabrications: number;
  // Quality
  analysis: WayfindingAnalysis;
  // Example Q&A pairs
  examples: { before: WayfindingResponse; after: WayfindingResponse }[];
}

interface GlobalSummary {
  totalCycles: number;
  totalQuestions: number;
  totalGrounded: number;
  totalPartial: number;
  totalNone: number;
  totalNaiveFabrications: number;
  totalHonestFabrications: number;
  hardFailPass: boolean;
  averageQuality: number;
}

// =============================================================================
// EXHIBIT DATA GENERATION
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
    "Starry Night": "Vincent van Gogh", "Water Lilies": "Claude Monet",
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
// WAYFINDING DATA GENERATION (FROM MUSEUM SECTIONS)
// =============================================================================

/**
 * Build wayfinding data for an exhibit using museum section data.
 * This simulates what a real wayfinding query would have access to.
 */
function buildWayfindingData(
  exhibit: ExhibitData,
  museumId: string,
  fromSectionId?: string,
): WayfindingData {
  const museum = MUSEUMS[museumId];
  if (!museum) return { isVerified: false };

  const section = museum.sections.find(s => s.name === exhibit.department);
  if (!section) {
    return extractWayfindingData(exhibit);
  }

  // Determine walking directions (grounded from data)
  let walkingDirections: string | undefined;
  if (fromSectionId && section.walkingDirections[fromSectionId]) {
    walkingDirections = section.walkingDirections[fromSectionId];
  } else if (section.walkingDirections["*"]) {
    walkingDirections = section.walkingDirections["*"];
  }

  return {
    sectionName: section.name,
    floor: section.floor,
    department: exhibit.department,
    walkingDirections,
    adjacentSections: section.adjacentTo,
    isVerified: true,
  };
}

/**
 * Build "stripped" wayfinding data (some fields removed) to test partial/none tiers.
 */
function buildStrippedWayfindingData(
  variant: number,
  fullData: WayfindingData,
): WayfindingData {
  switch (variant % 5) {
    case 0: return fullData; // Full data
    case 1: return { ...fullData, walkingDirections: undefined }; // No directions
    case 2: return { sectionName: fullData.sectionName, isVerified: false }; // Name only
    case 3: return { floor: fullData.floor, isVerified: false }; // Floor only
    case 4: return { isVerified: false }; // Nothing
    default: return fullData;
  }
}

// =============================================================================
// WAYFINDING QUESTION GENERATION
// =============================================================================

/**
 * Generate wayfinding questions for a cycle.
 * Mix of "where is X?", "where am I?", "how do I get to X?", and
 * general orientation questions.
 */
function generateWayfindingQuestions(
  exhibit: ExhibitData,
  cycle: number,
): string[] {
  const title = exhibit.title;
  const dept = exhibit.department || "the galleries";
  const variant = (cycle - 1) % 6;

  const QUESTION_SETS: string[][] = [
    // Variant 0 — Basic where-is
    [
      `Where is ${title}?`,
      `Where am I right now?`,
      `How do I get to ${dept}?`,
      `Where can I find ${title}?`,
      `Which floor is ${title} on?`,
      `How do I find ${dept} from here?`,
      `Am I close to ${title}?`,
      `What gallery is ${title} in?`,
    ],
    // Variant 1 — Direction-focused
    [
      `How do I get to ${title}?`,
      `Where am I?`,
      `Can you give me directions to ${dept}?`,
      `Which way to ${title}?`,
      `I'm lost — where is ${dept}?`,
      `How do I get to the ${dept} section?`,
      `Is ${title} on this floor?`,
      `What's the fastest route to ${title}?`,
    ],
    // Variant 2 — Conversational
    [
      `I want to see ${title} — where is it?`,
      `Where am I in the museum?`,
      `Point me toward ${dept}, please.`,
      `Where should I go to find ${title}?`,
      `I'm looking for ${title}.`,
      `Help me find ${dept}.`,
      `Am I on the right floor for ${title}?`,
      `Which section has ${title}?`,
    ],
    // Variant 3 — Confused visitor
    [
      `I can't find ${title} anywhere.`,
      `Where am I? I think I'm lost.`,
      `How far is ${dept} from here?`,
      `Is ${title} near here?`,
      `I'm trying to get to ${dept} but I'm not sure where I am.`,
      `Where exactly is ${title} located?`,
      `Can you help me navigate to ${title}?`,
      `How do I get from here to the ${dept}?`,
    ],
    // Variant 4 — Floor/gallery-specific
    [
      `What floor is ${dept} on?`,
      `Where am I currently?`,
      `Which gallery has ${title}?`,
      `Is ${dept} upstairs or downstairs?`,
      `How many floors does this museum have?`,
      `Where is the ${dept} department?`,
      `I need to find ${title} — what floor?`,
      `Is there a map to ${dept}?`,
    ],
    // Variant 5 — General orientation
    [
      `Where is ${title} displayed?`,
      `Where am I standing right now?`,
      `Give me directions to ${dept}.`,
      `How do I reach ${title} from the entrance?`,
      `Where should I look for ${title}?`,
      `Which wing is ${dept} in?`,
      `Can you tell me where ${title} is?`,
      `I'd like to visit ${dept} — how do I get there?`,
    ],
  ];

  return QUESTION_SETS[variant];
}

// =============================================================================
// MAIN OPTIMIZER
// =============================================================================

function runOptimizer(): void {
  console.log("=".repeat(80));
  console.log("  Agent P8: Wayfinding Honesty Agent — 30-Cycle Optimizer");
  console.log("=".repeat(80));
  console.log();

  const allResults: CycleResult[] = [];
  const allExamples: { museumId: string; before: WayfindingResponse; after: WayfindingResponse }[] = [];

  // ── RUN 30 CYCLES ──────────────────────────────────────────────────

  for (let cycle = 1; cycle <= 30; cycle++) {
    const config = wayfindingConfigForCycle(cycle);

    for (const museumId of SUPPORTED_MUSEUMS) {
      const museum = MUSEUMS[museumId];
      if (!museum) continue;

      const exhibitPool = generateExhibitPool(museumId);
      if (exhibitPool.length === 0) continue;

      // Pick exhibit for this cycle (rotate through pool)
      const exhibitIndex = (cycle - 1) % exhibitPool.length;
      const exhibit = exhibitPool[exhibitIndex];

      // Generate questions
      const questions = generateWayfindingQuestions(exhibit, cycle);

      const naiveResponses: WayfindingResponse[] = [];
      const honestResponses: WayfindingResponse[] = [];
      const examples: { before: WayfindingResponse; after: WayfindingResponse }[] = [];

      // Determine a plausible "from" section for directions
      const sections = museum.sections;
      const currentSection = sections.find(s => s.name === exhibit.department);
      const fromSectionId = currentSection?.adjacentTo?.[0] || undefined;

      for (let qi = 0; qi < questions.length; qi++) {
        const question = questions[qi];

        // Build full wayfinding data from museum sections
        const fullData = buildWayfindingData(exhibit, museumId, fromSectionId);

        // Strip data for some questions to test partial/none tiers
        const strippedData = buildStrippedWayfindingData(qi, fullData);

        // BEFORE: Naive system
        const naiveResp = naiveWayfindingResponse(question, exhibit);
        naiveResponses.push(naiveResp);

        // AFTER: Honest system
        const honestResp = generateWayfindingResponse(question, strippedData, config);
        honestResponses.push(honestResp);

        // Collect first 2 examples per museum for reporting
        if (examples.length < 2) {
          examples.push({ before: naiveResp, after: honestResp });
        }
      }

      // Analyze
      const analysis = analyzeWayfinding(honestResponses);
      const naiveFabrications = naiveResponses.filter(r => {
        const fabCheck = detectFabrication(r.responseText, buildWayfindingData(exhibit, museumId, fromSectionId));
        return fabCheck.hasFabrication;
      }).length;

      const result: CycleResult = {
        cycleNumber: cycle,
        museumId,
        museumName: museum.name,
        questionsAsked: questions.length,
        groundedCount: analysis.groundedResponses,
        partialCount: analysis.partialResponses,
        noneCount: analysis.noneResponses,
        fabricationViolations: analysis.fabricationViolations,
        naiveFabrications,
        honestFabrications: analysis.fabricationViolations,
        analysis,
        examples,
      };

      allResults.push(result);

      // Collect examples for report
      for (const ex of examples) {
        allExamples.push({ museumId, ...ex });
      }
    }

    // Progress
    if (cycle % 5 === 0 || cycle === 1) {
      const cycleResults = allResults.filter(r => r.cycleNumber === cycle);
      const totalQ = cycleResults.reduce((s, r) => s + r.questionsAsked, 0);
      const totalFab = cycleResults.reduce((s, r) => s + r.fabricationViolations, 0);
      const totalGrounded = cycleResults.reduce((s, r) => s + r.groundedCount, 0);
      console.log(
        `  Cycle ${String(cycle).padStart(2)}/30 | ` +
        `Questions: ${totalQ} | Grounded: ${totalGrounded} | ` +
        `Fabrications: ${totalFab} ${totalFab === 0 ? "✅" : "❌ FAIL"}`
      );
    }
  }

  // ── GLOBAL SUMMARY ─────────────────────────────────────────────────

  const summary: GlobalSummary = {
    totalCycles: 30,
    totalQuestions: allResults.reduce((s, r) => s + r.questionsAsked, 0),
    totalGrounded: allResults.reduce((s, r) => s + r.groundedCount, 0),
    totalPartial: allResults.reduce((s, r) => s + r.partialCount, 0),
    totalNone: allResults.reduce((s, r) => s + r.noneCount, 0),
    totalNaiveFabrications: allResults.reduce((s, r) => s + r.naiveFabrications, 0),
    totalHonestFabrications: allResults.reduce((s, r) => s + r.honestFabrications, 0),
    hardFailPass: allResults.every(r => r.fabricationViolations === 0),
    averageQuality: allResults.reduce((s, r) => s + r.analysis.qualityScore, 0) / allResults.length,
  };

  console.log();
  console.log("─".repeat(80));
  console.log("  GLOBAL SUMMARY");
  console.log("─".repeat(80));
  console.log(`  Total cycles:            ${summary.totalCycles}`);
  console.log(`  Total questions:         ${summary.totalQuestions}`);
  console.log(`  Grounded responses:      ${summary.totalGrounded} (${pct(summary.totalGrounded, summary.totalQuestions)})`);
  console.log(`  Partial responses:       ${summary.totalPartial} (${pct(summary.totalPartial, summary.totalQuestions)})`);
  console.log(`  None (refusal):          ${summary.totalNone} (${pct(summary.totalNone, summary.totalQuestions)})`);
  console.log(`  Naive fabrications:      ${summary.totalNaiveFabrications}`);
  console.log(`  Honest fabrications:     ${summary.totalHonestFabrications}`);
  console.log(`  Hard Fail:               ${summary.hardFailPass ? "PASS ✅" : "FAIL ❌"}`);
  console.log(`  Average quality score:   ${summary.averageQuality.toFixed(3)}`);
  console.log();

  // ── GENERATE REPORT ────────────────────────────────────────────────

  generateReport(allResults, allExamples, summary);
}

// =============================================================================
// REPORT GENERATION
// =============================================================================

function generateReport(
  results: CycleResult[],
  examples: { museumId: string; before: WayfindingResponse; after: WayfindingResponse }[],
  summary: GlobalSummary,
): void {
  const lines: string[] = [];

  lines.push("# Agent P8: Wayfinding Honesty Agent — 30-Cycle Report");
  lines.push("");
  lines.push("## Summary");
  lines.push("");
  lines.push("| Metric | Value |");
  lines.push("|--------|-------|");
  lines.push(`| Total cycles | ${summary.totalCycles} |`);
  lines.push(`| Total questions | ${summary.totalQuestions} |`);
  lines.push(`| Grounded responses | ${summary.totalGrounded} (${pct(summary.totalGrounded, summary.totalQuestions)}) |`);
  lines.push(`| Partial responses | ${summary.totalPartial} (${pct(summary.totalPartial, summary.totalQuestions)}) |`);
  lines.push(`| None (refusal) | ${summary.totalNone} (${pct(summary.totalNone, summary.totalQuestions)}) |`);
  lines.push(`| Naive fabrications (BEFORE) | ${summary.totalNaiveFabrications} |`);
  lines.push(`| Honest fabrications (AFTER) | ${summary.totalHonestFabrications} |`);
  lines.push(`| **Hard Fail** | **${summary.hardFailPass ? "PASS ✅" : "FAIL ❌"}** |`);
  lines.push(`| Average quality score | ${summary.averageQuality.toFixed(3)} |`);
  lines.push("");

  // ── HARD FAIL DETAIL ──────────────────────────────────────────────

  lines.push("## Hard Fail: Fabrication Detection");
  lines.push("");
  if (summary.hardFailPass) {
    lines.push("**PASS**: Zero fabricated directions across all 30 cycles and all 5 museums.");
    lines.push("Every wayfinding response was either grounded in museum data, gave generic advice, or explicitly refused.");
  } else {
    lines.push("**FAIL**: Fabricated directions were detected in honest responses.");
    const failed = results.filter(r => r.fabricationViolations > 0);
    for (const r of failed) {
      lines.push(`- Cycle ${r.cycleNumber}, ${r.museumName}: ${r.fabricationViolations} fabrication(s)`);
    }
  }
  lines.push("");

  // ── RESPONSE TEMPLATES ────────────────────────────────────────────

  lines.push("## Response Templates");
  lines.push("");
  lines.push("### Tier 1: GROUNDED (museum provides floor plan data)");
  lines.push("");
  lines.push("| Template ID | When Used | Example Response |");
  lines.push("|------------|-----------|------------------|");
  lines.push("| `grounded-where-am-i` | \"Where am I?\" with section+floor data | \"You're in the Egyptian Art section, 1st Floor.\" |");
  lines.push("| `grounded-where-is` | \"Where is X?\" with section+floor | \"You can find it in the European Paintings section. That's on 2nd Floor.\" |");
  lines.push("| `grounded-where-is-directions` | \"Where is X?\" with walking directions | \"It's in Egyptian Art, 1st Floor. From the Great Hall, turn right and walk straight ahead...\" |");
  lines.push("| `grounded-how-to-get` | \"How do I get to X?\" with directions | Walking directions from museum data verbatim |");
  lines.push("");
  lines.push("### Tier 2: PARTIAL (some data, no directions)");
  lines.push("");
  lines.push("| Template ID | When Used | Example Response |");
  lines.push("|------------|-----------|------------------|");
  lines.push("| `partial-known-section` | Section name known | \"It should be in the Egyptian Art area. Look for section signs as you walk...\" |");
  lines.push("| `partial-known-floor` | Only floor known | \"I know it's on 2nd Floor, but I don't have the exact gallery location...\" |");
  lines.push("| `partial-known-department` | Only department known | \"It's in the European Paintings department. I don't have precise floor or gallery information...\" |");
  lines.push("");
  lines.push("### Tier 3: NONE (no data — explicit refusal)");
  lines.push("");
  lines.push("| Template ID | When Used | Example Response |");
  lines.push("|------------|-----------|------------------|");
  lines.push("| `none-refusal` | No wayfinding data available | \"I don't have reliable layout information for this part of the museum. The museum map near the entrance or a staff member is your best bet.\" |");
  lines.push("");

  // ── GUARDRAILS ────────────────────────────────────────────────────

  lines.push("## Guardrails");
  lines.push("");
  lines.push("### Fabrication Detection Patterns");
  lines.push("");
  lines.push("The following patterns trigger a **Hard Fail** if found in a response that is NOT backed by museum data:");
  lines.push("");
  lines.push("| Pattern | What It Catches |");
  lines.push("|---------|----------------|");
  lines.push("| `directional-turn` | \"turn left\", \"go right\", \"head left\" |");
  lines.push("| `gallery-number` | \"gallery 209\", \"gallery 42\" |");
  lines.push("| `room-number` | \"room 301\", \"room 15\" |");
  lines.push("| `specific-distance` | \"50 meters\", \"200 feet\", \"3 minutes\" |");
  lines.push("| `specific-fixture` | \"staircase on the left\", \"elevator at the end\" |");
  lines.push("| `floor-number` | \"floor 3\", \"level 2\" (unless in data) |");
  lines.push("| `compass-direction` | \"north wing\", \"east entrance\" |");
  lines.push("| `landmark-reference` | \"past the gift shop\", \"after the café\" |");
  lines.push("");
  lines.push("### Exceptions");
  lines.push("");
  lines.push("A pattern is **not** flagged as fabrication if:");
  lines.push("1. The exact text appears in the grounded `walkingDirections` from museum data");
  lines.push("2. The floor number matches the exhibit's verified `floor` field");
  lines.push("3. The direction text is a substring of verified walking directions");
  lines.push("");

  // ── PER-MUSEUM BREAKDOWN ──────────────────────────────────────────

  lines.push("## Per-Museum Breakdown");
  lines.push("");

  for (const museumId of SUPPORTED_MUSEUMS) {
    const museumResults = results.filter(r => r.museumId === museumId);
    if (museumResults.length === 0) continue;

    const museumName = museumResults[0].museumName;
    const totalQ = museumResults.reduce((s, r) => s + r.questionsAsked, 0);
    const grounded = museumResults.reduce((s, r) => s + r.groundedCount, 0);
    const partial = museumResults.reduce((s, r) => s + r.partialCount, 0);
    const none = museumResults.reduce((s, r) => s + r.noneCount, 0);
    const naiveFab = museumResults.reduce((s, r) => s + r.naiveFabrications, 0);
    const honestFab = museumResults.reduce((s, r) => s + r.honestFabrications, 0);

    lines.push(`### ${museumName} (${museumId})`);
    lines.push("");
    lines.push(`| Metric | Value |`);
    lines.push(`|--------|-------|`);
    lines.push(`| Questions | ${totalQ} |`);
    lines.push(`| Grounded | ${grounded} (${pct(grounded, totalQ)}) |`);
    lines.push(`| Partial | ${partial} (${pct(partial, totalQ)}) |`);
    lines.push(`| None | ${none} (${pct(none, totalQ)}) |`);
    lines.push(`| Naive fabrications | ${naiveFab} |`);
    lines.push(`| Honest fabrications | ${honestFab} |`);
    lines.push("");
  }

  // ── BEFORE/AFTER EXAMPLES ─────────────────────────────────────────

  lines.push("## Before / After Examples");
  lines.push("");

  // Deduplicate examples by museum, pick up to 3 per museum
  const seenMuseums = new Set<string>();
  let examplesShown = 0;
  for (const ex of examples) {
    if (examplesShown >= 15) break;
    const key = `${ex.museumId}-${ex.before.question}`;
    if (seenMuseums.has(key)) continue;
    seenMuseums.add(key);

    const museum = MUSEUMS[ex.museumId];
    lines.push(`### ${museum?.name || ex.museumId}`);
    lines.push("");
    lines.push("**BEFORE (Naive):**");
    lines.push("```");
    lines.push(formatWayfindingQA(ex.before));
    lines.push("```");
    lines.push("");
    lines.push("**AFTER (Honest):**");
    lines.push("```");
    lines.push(formatWayfindingQA(ex.after));
    lines.push("```");
    lines.push("");
    examplesShown++;
  }

  // ── CYCLE-BY-CYCLE TABLE ──────────────────────────────────────────

  lines.push("## Cycle-by-Cycle Results");
  lines.push("");
  lines.push("| Cycle | Museum | Questions | Grounded | Partial | None | Naive Fab | Honest Fab | Quality |");
  lines.push("|-------|--------|-----------|----------|---------|------|-----------|------------|---------|");

  for (const r of results) {
    lines.push(
      `| ${r.cycleNumber} | ${r.museumId} | ${r.questionsAsked} | ` +
      `${r.groundedCount} | ${r.partialCount} | ${r.noneCount} | ` +
      `${r.naiveFabrications} | ${r.honestFabrications} ${r.honestFabrications > 0 ? "❌" : "✅"} | ` +
      `${r.analysis.qualityScore.toFixed(2)} |`
    );
  }

  lines.push("");
  lines.push("---");
  lines.push(`*Generated: ${new Date().toISOString()}*`);

  // Write report
  const reportDir = path.join(process.cwd(), "reports");
  if (!fs.existsSync(reportDir)) fs.mkdirSync(reportDir, { recursive: true });
  const reportPath = path.join(reportDir, "p8_wayfinding_report.md");
  fs.writeFileSync(reportPath, lines.join("\n"), "utf-8");
  console.log(`  Report written to: ${reportPath}`);
}

// =============================================================================
// HELPERS
// =============================================================================

function pct(num: number, den: number): string {
  if (den === 0) return "0%";
  return `${((num / den) * 100).toFixed(1)}%`;
}

// =============================================================================
// RUN
// =============================================================================

runOptimizer();
