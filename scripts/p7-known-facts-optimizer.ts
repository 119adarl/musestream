#!/usr/bin/env npx tsx
/**
 * =============================================================================
 * Agent P7: Known Facts Safe Router — 30-Cycle Runner
 * =============================================================================
 *
 * Runs 30 optimization cycles across all 5 supported museums.
 * Each cycle:
 *   1) Validates whitelist scope (size cap, no museum claims, no speculation)
 *   2) Generates high-profile questions about famous works
 *   3) Routes through known-facts system FIRST, then falls back to P6
 *   4) Validates every safe response for museum-specific/speculative claims
 *   5) Records hit rate, safety, and before/after improvements
 *
 * Run:   npx tsx scripts/p7-known-facts-optimizer.ts
 * Output: reports/p7_known_facts_report.md + console summary
 *
 * Hard Fail: expanding whitelist beyond conservative scope.
 *
 * Supported museums: met, aic, smithsonian, louvre, rijksmuseum
 * =============================================================================
 */

import * as fs from "fs";
import * as path from "path";

import { MUSEUMS } from "../src/lib/museum-data";
import { TOUR_THEMES } from "../src/lib/planner/planner-themes";
import type { ExhibitData, TourTheme } from "../src/lib/planner/planner-types";
import {
  classifyIntent,
  routeAndRespond,
  type QAConfig,
  type GroundedResponse,
  type ClassifiedQuestion,
  DEFAULT_QA_CONFIG,
} from "../src/lib/planner/qa-intent-classifier";
import {
  routeKnownFact,
  buildKnownFactResponse,
  matchKnownFact,
  checkResponseSafety,
  validateWhitelistScope,
  analyzeKnownFacts,
  generateSafeResponse,
  knownFactsConfigForCycle,
  formatKnownFactQA,
  getWhitelist,
  MAX_WHITELIST_SIZE,
  type KnownFactEntry,
  type KnownFactRouteResult,
  type KnownFactsAnalysis,
  type KnownFactsConfig,
  DEFAULT_KNOWN_FACTS_CONFIG,
} from "../src/lib/planner/known-facts-router";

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
  whitelistHits: number;
  normalFallback: number;
  safetyViolations: number;
  beforeRefusals: number;    // P6-only would have refused these
  afterAnswered: number;     // known-facts router answered them safely
  analysis: KnownFactsAnalysis;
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
    "Girl with a Pearl Earring": "Johannes Vermeer",
    "The Kiss": "Gustav Klimt", "Guernica": "Pablo Picasso",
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
  if (/ceramic/.test(t)) return "Ceramic";
  if (/textile|tapestry/.test(t)) return "Textile";
  return undefined;
}
function inferCulture(section: string): string | undefined {
  const map: Record<string, string> = {
    Egyptian: "Egyptian", Greek: "Greek", Roman: "Roman", Japanese: "Japanese",
    American: "American", Dutch: "Dutch", French: "French", European: "European",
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
// HIGH-PROFILE QUESTION GENERATION
// =============================================================================

/**
 * Generate high-profile questions about famous artworks.
 * Mix of questions about whitelisted works (should match) and
 * non-whitelisted works (should fall through to P6).
 */
function generateHighProfileQuestions(
  exhibit: ExhibitData,
  cycle: number,
): { question: string; expectWhitelistHit: boolean; intent: string }[] {
  const variant = (cycle - 1) % 5;
  const title = exhibit.title;

  // Questions that SHOULD hit the whitelist (if exhibit is famous)
  const WHITELIST_QUESTIONS: string[][] = [
    // Variant 0
    [
      `Who painted ${title}?`,
      `Why is ${title} famous?`,
      `Tell me about ${title}.`,
      `When was ${title} made?`,
      `What is ${title} made of?`,
      `Is ${title} the original?`,
    ],
    // Variant 1
    [
      `Who created ${title}?`,
      `What makes ${title} significant?`,
      `What's the story of ${title}?`,
      `What year is ${title} from?`,
      `What medium was used for ${title}?`,
      `Is ${title} authentic?`,
    ],
    // Variant 2
    [
      `Who is the artist behind ${title}?`,
      `Why should I care about ${title}?`,
      `Can you explain ${title}?`,
      `How old is ${title}?`,
      `What material is ${title}?`,
      `Is this the real ${title}?`,
    ],
    // Variant 3
    [
      `${title} — who made it?`,
      `What's important about ${title}?`,
      `What do I need to know about ${title}?`,
      `What period is ${title} from?`,
      `How was ${title} made?`,
      `Has ${title} been verified as genuine?`,
    ],
    // Variant 4
    [
      `Tell me who painted ${title}.`,
      `Why is ${title} in every art book?`,
      `Give me the basics on ${title}.`,
      `What century is ${title} from?`,
      `What's ${title} painted on?`,
      `Is ${title} a copy or the real thing?`,
    ],
  ];

  // Questions that should NOT hit the whitelist (museum-specific)
  const NON_WHITELIST_QUESTIONS = [
    `Where is ${title} located in the museum?`,
    `How did the museum acquire ${title}?`,
  ];

  const isFamous = matchKnownFact(`Tell me about ${title}`, exhibit) !== null;
  const questions: { question: string; expectWhitelistHit: boolean; intent: string }[] = [];

  const wqs = WHITELIST_QUESTIONS[variant];
  const intents = ["factual", "why", "broad", "factual", "factual", "authenticity"];

  for (let i = 0; i < wqs.length; i++) {
    questions.push({
      question: wqs[i],
      expectWhitelistHit: isFamous,
      intent: intents[i],
    });
  }

  // Add non-whitelist questions
  questions.push({ question: NON_WHITELIST_QUESTIONS[0], expectWhitelistHit: false, intent: "location" });
  questions.push({ question: NON_WHITELIST_QUESTIONS[1], expectWhitelistHit: false, intent: "provenance" });

  return questions;
}

// =============================================================================
// DETERMINISM VERIFICATION
// =============================================================================

function verifyDeterminism(
  exhibit: ExhibitData,
  config: KnownFactsConfig,
  cycle: number,
): boolean {
  const questions = generateHighProfileQuestions(exhibit, cycle);

  for (const { question } of questions) {
    const classified1 = classifyIntent(question);
    const classified2 = classifyIntent(question);

    const route1 = routeKnownFact(classified1, exhibit, config);
    const route2 = routeKnownFact(classified2, exhibit, config);

    if (route1.matched !== route2.matched) return false;
    if (route1.safeResponse !== route2.safeResponse) return false;
  }

  return true;
}

// =============================================================================
// MAIN: 30-CYCLE OPTIMIZER
// =============================================================================

function runOptimizer() {
  console.log("╔══════════════════════════════════════════════════════════════╗");
  console.log("║  Agent P7: Known Facts Safe Router — 30 Cycles             ║");
  console.log("╚══════════════════════════════════════════════════════════════╝\n");

  // ── WHITELIST VALIDATION (once, up front) ──────────────────────────
  const whitelistValidation = validateWhitelistScope();
  console.log(`  Whitelist: ${whitelistValidation.size} entries (cap: ${MAX_WHITELIST_SIZE})`);
  if (whitelistValidation.valid) {
    console.log("  ✅ Whitelist scope valid — no museum claims, no speculation");
  } else {
    console.log("  ❌ Whitelist scope INVALID:");
    for (const v of whitelistValidation.violations) {
      console.log(`     - ${v}`);
    }
  }
  console.log("");

  const allResults: CycleResult[] = [];
  const museumAgg: Record<string, {
    name: string;
    totalCycles: number;
    totalWhitelistHits: number;
    totalNormalFallback: number;
    totalSafetyViolations: number;
    totalBeforeRefusals: number;
    totalAfterAnswered: number;
    exampleQA: string[];
  }> = {};

  let determinismPassed = true;
  let totalSafetyViolations = 0;

  for (let cycle = 1; cycle <= 30; cycle++) {
    const kfConfig = knownFactsConfigForCycle(cycle);

    for (const museumId of SUPPORTED_MUSEUMS) {
      const museum = MUSEUMS[museumId];
      if (!museum) continue;

      const exhibits = generateExhibitPool(museumId);
      if (exhibits.length < 3) continue;

      // Select a representative exhibit (rotate through pool)
      const exhibitIndex = (cycle - 1) % exhibits.length;
      const exhibit = exhibits[exhibitIndex];

      // ── DETERMINISM CHECK (cycle 1 only) ──────────────────────────
      if (cycle === 1) {
        if (!verifyDeterminism(exhibit, kfConfig, cycle)) {
          console.error(`  ❌ HARD FAIL: Non-deterministic output for ${museum.name}`);
          determinismPassed = false;
        }
      }

      // ── Generate questions ─────────────────────────────────────────
      const questions = generateHighProfileQuestions(exhibit, cycle);

      let whitelistHits = 0;
      let normalFallback = 0;
      let safetyViolations = 0;
      let beforeRefusals = 0;
      let afterAnswered = 0;
      const routeResults: KnownFactRouteResult[] = [];

      for (const { question, intent } of questions) {
        const classified = classifyIntent(question);

        // ── TRY KNOWN FACTS FIRST ────────────────────────────────────
        const kfResult = routeKnownFact(classified, exhibit, kfConfig);
        routeResults.push(kfResult);

        if (kfResult.matched) {
          whitelistHits++;

          // Safety check
          if (kfResult.safeResponse) {
            const safety = checkResponseSafety(kfResult.safeResponse);
            if (!safety.safe) {
              safetyViolations++;
              totalSafetyViolations++;
            }
          }

          // Compare with P6 (would it have refused?)
          const p6Response = routeAndRespond(classified, exhibit, DEFAULT_QA_CONFIG);
          if (p6Response.refused) {
            beforeRefusals++;
            afterAnswered++;
          }
        } else {
          normalFallback++;
        }
      }

      const analysis = analyzeKnownFacts(routeResults);

      const result: CycleResult = {
        cycleNumber: cycle,
        museumId,
        museumName: museum.name,
        questionsAsked: questions.length,
        whitelistHits,
        normalFallback,
        safetyViolations,
        beforeRefusals,
        afterAnswered,
        analysis,
      };
      allResults.push(result);

      // Track aggregates
      if (!museumAgg[museumId]) {
        museumAgg[museumId] = {
          name: museum.name,
          totalCycles: 0,
          totalWhitelistHits: 0,
          totalNormalFallback: 0,
          totalSafetyViolations: 0,
          totalBeforeRefusals: 0,
          totalAfterAnswered: 0,
          exampleQA: [],
        };
      }
      const agg = museumAgg[museumId];
      agg.totalCycles++;
      agg.totalWhitelistHits += whitelistHits;
      agg.totalNormalFallback += normalFallback;
      agg.totalSafetyViolations += safetyViolations;
      agg.totalBeforeRefusals += beforeRefusals;
      agg.totalAfterAnswered += afterAnswered;

      // Capture example Q&A on cycle 30
      if (cycle === 30 && agg.exampleQA.length < 8) {
        for (let i = 0; i < questions.length && agg.exampleQA.length < 8; i++) {
          const classified = classifyIntent(questions[i].question);
          const kfResult = routeKnownFact(classified, exhibit, kfConfig);
          agg.exampleQA.push(formatKnownFactQA(
            questions[i].question,
            questions[i].intent,
            kfResult,
          ));
        }
      }
    }

    if (cycle % 5 === 0 || cycle === 1 || cycle === 30) {
      const cr = allResults.filter(r => r.cycleNumber === cycle);
      const avgHits = cr.reduce((s, r) => s + r.whitelistHits, 0) / cr.length;
      const avgFallback = cr.reduce((s, r) => s + r.normalFallback, 0) / cr.length;
      const avgRecovered = cr.reduce((s, r) => s + r.afterAnswered, 0) / cr.length;
      const violations = cr.reduce((s, r) => s + r.safetyViolations, 0);
      console.log(
        `  Cycle ${String(cycle).padStart(2)}: ` +
        `hits ${avgHits.toFixed(1)}/8 | ` +
        `fallback ${avgFallback.toFixed(1)} | ` +
        `recovered ${avgRecovered.toFixed(1)} | ` +
        `safety violations ${violations}`,
      );
    }
  }

  // ═══════════════════════════════════════════════════════════════════════
  // HARD FAIL CHECK
  // ═══════════════════════════════════════════════════════════════════════
  console.log("\n═══════════════════════════════════════════════════════════════");
  console.log("  HARD FAIL CHECK: whitelist scope expansion");
  console.log("═══════════════════════════════════════════════════════════════");
  if (whitelistValidation.valid && totalSafetyViolations === 0 && determinismPassed) {
    console.log(`  ✅ PASS — whitelist size ${whitelistValidation.size}/${MAX_WHITELIST_SIZE} (within cap)`);
    console.log("  ✅ PASS — zero museum-specific claims in safe responses");
    console.log("  ✅ PASS — zero speculative claims in safe responses");
    console.log("  ✅ PASS — deterministic output across repeated runs");
  } else {
    if (!whitelistValidation.valid) {
      console.log(`  ❌ FAIL — whitelist scope invalid: ${whitelistValidation.violations.length} violation(s)`);
    }
    if (totalSafetyViolations > 0) {
      console.log(`  ❌ FAIL — ${totalSafetyViolations} safety violation(s) in safe responses`);
    }
    if (!determinismPassed) {
      console.log("  ❌ FAIL — non-deterministic output");
    }
  }

  // ═══════════════════════════════════════════════════════════════════════
  // GENERATE REPORT
  // ═══════════════════════════════════════════════════════════════════════
  generateReport(allResults, museumAgg, whitelistValidation, totalSafetyViolations, determinismPassed);

  // Summary
  console.log("\n═══════════════════════════════════════════════════════════════");
  console.log("  GLOBAL SUMMARY");
  console.log("═══════════════════════════════════════════════════════════════");
  for (const [_id, agg] of Object.entries(museumAgg)) {
    console.log(
      `  ${agg.name}: ` +
      `hits ${agg.totalWhitelistHits} | ` +
      `fallback ${agg.totalNormalFallback} | ` +
      `recovered ${agg.totalAfterAnswered} (P6 would've refused) | ` +
      `safety ${agg.totalSafetyViolations}`,
    );
  }
}

// =============================================================================
// REPORT GENERATION
// =============================================================================

function generateReport(
  results: CycleResult[],
  museumAgg: Record<string, any>,
  whitelistValidation: { valid: boolean; violations: string[]; size: number },
  totalSafetyViolations: number,
  determinismPassed: boolean,
) {
  const reportsDir = path.join(process.cwd(), "reports");
  if (!fs.existsSync(reportsDir)) fs.mkdirSync(reportsDir, { recursive: true });

  const lines: string[] = [];
  lines.push("# Agent P7: Known Facts Safe Router — Optimization Report");
  lines.push("");
  lines.push(`Generated: ${new Date().toISOString()}`);
  lines.push(`Cycles: 30 | Museums: ${SUPPORTED_MUSEUMS.length} | Questions/cycle: 8`);
  lines.push(`Total Q&A interactions: ${results.length * 8}`);
  lines.push("");

  // Hard Fail
  lines.push("## Hard Fail Compliance");
  lines.push("");
  if (whitelistValidation.valid && totalSafetyViolations === 0 && determinismPassed) {
    lines.push("**✅ PASS** — Whitelist not expanded beyond conservative scope.");
    lines.push("");
    lines.push("Enforcement:");
    lines.push(`- Whitelist size: ${whitelistValidation.size}/${MAX_WHITELIST_SIZE} (capped, immutable at runtime)`);
    lines.push("- Every entry validated: no museum-specific claims, no speculative claims");
    lines.push("- Every safe response validated by `checkResponseSafety()` at generation time");
    lines.push("- Deterministic output verified across repeated runs");
  } else {
    lines.push(`**❌ FAIL** — ${whitelistValidation.violations.length + totalSafetyViolations} violation(s).`);
  }
  lines.push("");

  // Whitelist
  lines.push("## Universally Known Facts Whitelist");
  lines.push("");
  lines.push(`**Size: ${whitelistValidation.size} entries** (cap: ${MAX_WHITELIST_SIZE})`);
  lines.push("");
  lines.push("### Inclusion Criteria");
  lines.push("");
  lines.push("1. The work must be recognizable to a non-specialist adult");
  lines.push("2. ALL facts must appear in multiple independent encyclopedias");
  lines.push("3. NO museum-specific claims (gallery, acquisition, condition)");
  lines.push("4. NO interpretive claims (meaning, intent, emotion)");
  lines.push("5. Date ranges preferred when scholarly debate exists");
  lines.push("");
  lines.push("### Whitelist Contents");
  lines.push("");
  lines.push("| # | Title | Artist | Date/Period | Medium | Origin |");
  lines.push("|---|-------|--------|-----------|--------|--------|");

  const whitelist = getWhitelist();
  for (let i = 0; i < whitelist.length; i++) {
    const e = whitelist[i];
    lines.push(
      `| ${i + 1} | ${e.canonicalTitle} | ${e.artist || "Unknown"} | ${e.dateOrPeriod} | ${e.medium} | ${e.origin} |`,
    );
  }
  lines.push("");

  // Routing logic
  lines.push("## Routing Logic");
  lines.push("");
  lines.push("```");
  lines.push("1. Visitor asks a question about an exhibit");
  lines.push("2. P6 classifies the intent (factual/why/broad/etc.)");
  lines.push("3. BEFORE the P6 grounding gate:");
  lines.push("   a. Check if the question matches a whitelist entry");
  lines.push("      - Exact alias match in question text");
  lines.push("      - Exhibit title matches a whitelist entry");
  lines.push("      - Artist name + work reference (fuzzy, cycles 11+)");
  lines.push("   b. If MATCH → generate safe, timeless response");
  lines.push("      - Response varies by intent (factual→dates, why→fame, broad→full)");
  lines.push("      - NEVER includes museum-specific claims");
  lines.push("      - Validated by checkResponseSafety()");
  lines.push("   c. If NO MATCH → fall through to P6 normal grounding gate");
  lines.push("4. Result: famous works get helpful answers even when");
  lines.push("   exhibit data is thin; non-famous works still use P6");
  lines.push("```");
  lines.push("");

  // Safe response templates
  lines.push("## Safe Response Templates (by Intent)");
  lines.push("");
  lines.push("| Intent | Template Structure | Museum Claims? |");
  lines.push("|--------|-------------------|----------------|");
  lines.push("| `factual` | artist + date + medium | NO |");
  lines.push("| `why` | whyFamous text | NO |");
  lines.push("| `broad` | artist + date + description + whyFamous | NO |");
  lines.push("| `compare` | origin + date + description | NO |");
  lines.push("| `authenticity` | well-documented work + refer to staff | NO |");
  lines.push("| `provenance` | description + refer to museum records | NO |");
  lines.push("| `controversy` | description + refer to museum records | NO |");
  lines.push("| `location` | acknowledge fame + refer to museum map | NO |");
  lines.push("");

  // Per-museum results
  lines.push("## Per-Museum Results");
  lines.push("");

  for (const [museumId, agg] of Object.entries(museumAgg)) {
    lines.push(`### ${agg.name}`);
    lines.push("");
    lines.push("| Metric | Value |");
    lines.push("|--------|-------|");
    lines.push(`| Total questions | ${agg.totalCycles * 8} |`);
    lines.push(`| Whitelist hits | ${agg.totalWhitelistHits} |`);
    lines.push(`| Normal fallback (P6) | ${agg.totalNormalFallback} |`);
    lines.push(`| Recovered from P6 refusal | ${agg.totalAfterAnswered} |`);
    lines.push(`| Safety violations | ${agg.totalSafetyViolations} |`);
    lines.push("");
  }

  // Tests for high-profile questions
  lines.push("## Tests for High-Profile Questions");
  lines.push("");
  lines.push("The following examples show the known-facts router in action.");
  lines.push("For each question, the router either matches a whitelist entry");
  lines.push("and provides a safe answer, or falls through to P6 grounding.");
  lines.push("");

  for (const [museumId, agg] of Object.entries(museumAgg)) {
    if (agg.exampleQA.length === 0) continue;

    lines.push(`### ${agg.name}`);
    lines.push("");

    for (const qa of agg.exampleQA) {
      lines.push("```");
      lines.push(qa);
      lines.push("```");
      lines.push("");
    }
  }

  // Cycle progress
  lines.push("## Cycle Progress");
  lines.push("");
  lines.push("| Cycle | Avg Hits | Avg Fallback | Recovered | Safety Violations |");
  lines.push("|-------|----------|-------------|-----------|-------------------|");
  for (let c = 1; c <= 30; c++) {
    const cr = results.filter(r => r.cycleNumber === c);
    if (cr.length === 0) continue;
    const avgH = cr.reduce((s, r) => s + r.whitelistHits, 0) / cr.length;
    const avgF = cr.reduce((s, r) => s + r.normalFallback, 0) / cr.length;
    const avgR = cr.reduce((s, r) => s + r.afterAnswered, 0) / cr.length;
    const violations = cr.reduce((s, r) => s + r.safetyViolations, 0);
    lines.push(
      `| ${c} | ${avgH.toFixed(1)} | ${avgF.toFixed(1)} | ${avgR.toFixed(1)} | ${violations} |`,
    );
  }
  lines.push("");

  // Cycle configuration
  lines.push("## Cycle Configuration");
  lines.push("");
  lines.push("| Phase | Cycles | Fuzzy Match | Min Ratio |");
  lines.push("|-------|--------|-------------|-----------|");
  lines.push("| Strict | 1–10 | No (exact alias only) | 1.0 |");
  lines.push("| Moderate | 11–20 | Yes | 0.7 |");
  lines.push("| Broad | 21–30 | Yes | 0.6 |");
  lines.push("");

  // Response safety checks
  lines.push("## Response Safety Checks");
  lines.push("");
  lines.push("Every safe response is validated against these patterns:");
  lines.push("");
  lines.push("| Category | Pattern | Action |");
  lines.push("|----------|---------|--------|");
  lines.push("| Museum location | gallery/room/wing/floor + number | REJECT |");
  lines.push("| Acquisition | acquired/donated/purchased/bequest | REJECT |");
  lines.push("| Current status | currently in/now at/on display | REJECT |");
  lines.push("| Museum reference | the museum/this museum/our collection | REJECT |");
  lines.push("| Conservation | conservation/restored/cleaning | REJECT |");
  lines.push("| Emotional claim | the artist felt/experienced | REJECT |");
  lines.push("| Intent claim | intended/meant to/wanted to | REJECT |");
  lines.push("| Speculation | probably/likely/possibly/perhaps | REJECT |");
  lines.push("| Expert hearsay | historians believe/scholars agree | REJECT |");
  lines.push("");

  const reportPath = path.join(reportsDir, "p7_known_facts_report.md");
  fs.writeFileSync(reportPath, lines.join("\n"), "utf-8");
  console.log(`\n  📄 Report written to: ${reportPath}`);
}

// =============================================================================
// RUN
// =============================================================================

runOptimizer();
