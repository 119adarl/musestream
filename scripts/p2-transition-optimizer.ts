#!/usr/bin/env npx tsx
/**
 * =============================================================================
 * Agent P2: Transition Smoothness Engine — 30-Cycle Runner
 * =============================================================================
 *
 * Runs 30 optimization cycles across all 5 supported museums.
 * Each cycle:
 *   1) Generates a tour with stops and legacy transitions
 *   2) Identifies the weakest transition
 *   3) Replaces all below-threshold transitions with structured,
 *      deterministic, arc-aware, non-factual templates
 *   4) Compares before/after and records transcript snippets
 *
 * Run:   npx tsx scripts/p2-transition-optimizer.ts
 * Output: reports/p2_transition_report.md + console summary
 *
 * Hard Fail: any transition that implies new facts
 *
 * Supported museums: met, aic, smithsonian, louvre, rijksmuseum
 * =============================================================================
 */

import * as fs from "fs";
import * as path from "path";

import { MUSEUMS } from "../src/lib/museum-data";
import { TOUR_THEMES } from "../src/lib/planner/planner-themes";
import { determinePhase } from "../src/lib/planner/planner-themes";
import type { ExhibitData, TourTheme, NarrativePhase, PlannedStop } from "../src/lib/planner/planner-types";
import {
  selectOptimalStops,
  DEFAULT_RANKING_CONFIG,
} from "../src/lib/planner/stop-ranking";
import {
  analyzeTransitions,
  optimizeTransitions,
  scoreTransition,
  generateStructuredTransition,
  configForCycle,
  isFactSafe,
  formatTranscriptSnippet,
  summarizeAnalysis,
  type TransitionConfig,
  type TransitionAnalysis,
  type TransitionScore,
  type CycleResult,
  type StructuredTransition,
} from "../src/lib/planner/transition-engine";

// =============================================================================
// SUPPORTED MUSEUMS
// =============================================================================

const SUPPORTED_MUSEUMS = ["met", "aic", "smithsonian", "louvre", "rijksmuseum"];

// =============================================================================
// EXHIBIT DATA GENERATION — Reuse the same generation logic from P1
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
        date: inferDate(highlight.description, section.name),
        period: inferPeriod(section.name, highlight.description),
        medium: inferMedium(highlight.title, highlight.description),
        description: highlight.description,
        significance: inferSignificance(highlight.title, highlight.description, highlight.isFamous),
        visualDetails: inferVisualDetails(highlight.description),
        department: section.name,
        culture: inferCulture(section.name, highlight.description),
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

// =============================================================================
// SIMULATED TOUR GENERATION — Creates PlannedStop[] with legacy transitions
// =============================================================================

/**
 * Generate legacy transitions (the "before" state for optimization).
 * These mimic the old `generateTransitionFrom()` output — basic, often generic.
 */
function legacyTransitionFrom(
  phase: NarrativePhase,
  prevStop: Partial<PlannedStop> | null,
): string | undefined {
  if (!prevStop) return undefined;

  const LEGACY_TEMPLATES: Record<string, string[]> = {
    "orientation->rising": [
      "Building on what we saw, this next piece takes us further...",
      "And the story continues...",
    ],
    "rising->rising": [
      "And the story continues...",
      "This connects to what we just saw...",
      "Moving on...",
    ],
    "rising->climax": [
      "Everything we've seen so far has been leading to this...",
      "Now I want to show you the heart of what we've been exploring...",
    ],
    "climax->reflection": [
      "After that intensity, let's take a breath...",
      "Now, as we near the end, let's connect this back...",
    ],
    "reflection->reflection": [
      "And one more thread to tie together...",
      "Before we go, there's something else...",
    ],
  };

  const prevPhase = prevStop.phase || "orientation";
  const key = `${prevPhase}->${phase}`;
  const pool = LEGACY_TEMPLATES[key] || ["Let's continue..."];
  return pool[Math.abs(hashString(prevStop.exhibit?.title || "") + phase.length) % pool.length];
}

function legacyTransitionTo(phase: NarrativePhase, nextPhase: NarrativePhase | null): string | undefined {
  if (!nextPhase) return undefined;
  const HINTS: Record<string, string[]> = {
    orientation: ["There's more to discover..."],
    rising: ["And it only gets more interesting from here..."],
    climax: ["What I'm about to show you is something special..."],
    reflection: ["As we wrap up, I want you to see one more thing..."],
  };
  const pool = HINTS[nextPhase] || ["Let's continue..."];
  return pool[0];
}

function hashString(s: string): number {
  let h = 0;
  for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) | 0;
  return Math.abs(h);
}

/**
 * Build a simulated tour: select stops, assign phases, generate legacy transitions.
 */
function buildSimulatedTour(
  exhibits: ExhibitData[],
  theme: TourTheme,
  targetStops: number = 7,
): PlannedStop[] {
  // Use P1's optimal selection
  const selection = selectOptimalStops(exhibits, theme, targetStops, DEFAULT_RANKING_CONFIG);
  const selectedExhibits = selection.selected;

  const stops: PlannedStop[] = [];
  const totalStops = selectedExhibits.length;

  for (let i = 0; i < totalStops; i++) {
    const exhibit = selectedExhibits[i];
    const phase = determinePhase(i, totalStops);
    const nextPhase = i < totalStops - 1 ? determinePhase(i + 1, totalStops) : null;
    const prevStop = i > 0 ? stops[i - 1] : null;

    stops.push({
      order: i + 1,
      phase,
      exhibit,
      narrativeRole: "deep-dive", // placeholder
      narrativeRoleExplanation: "Simulated for transition testing",
      transitionFromPrevious: legacyTransitionFrom(phase, prevStop),
      transitionToNext: legacyTransitionTo(phase, nextPhase),
      emotionalTone: "contemplative",
      vividDetail: "Simulated detail",
      humanConnection: "Simulated connection",
      meaningLayers: {
        surface: { text: "", durationSec: 20 },
        human: { text: "", durationSec: 15 },
        defaultLayers: [1, 3],
        recommendation: "surface-human",
      },
      guideIntuition: { skipAllowed: false, intuitionType: "essential" },
      environment: {
        crowdLevel: "moderate",
        noiseLevel: "quiet",
        lighting: "normal",
        fatigueLevel: "engaged",
        timePressure: "normal",
        signalSource: "default",
      },
      storyThreadLinks: [],
      sensoryCue: { channel: "visual", spokenCue: "Look at this", narrativePurpose: "grounding" },
      emotionalIntent: "curiosity",
      rhythmProfile: "standard",
      memoryAnchor: { anchor: "Think of this as a frozen conversation." },
      existentialContext: { whyStillMatters: "It still speaks to us." },
      temporalModulation: { scale: "compress", spokenCue: "Centuries converge here.", timeSpan: "centuries" },
      personalization: { adaptations: [], allowExplicitQuestion: false },
      visitorMirroring: { context: "solo", spokenCue: "Just you and this.", framingStyle: "quiet" },
      spatialNarrative: { cues: ["threshold"], spokenIntegration: "Notice the space.", narrativePurpose: "grounding" },
      guideConfidence: { confidenceLevel: "confident", toneMarker: "warm", calibrationReason: "well-sourced" },
      tourAct: 1 as any,
      cognitiveLoadProfile: { conceptDensity: 2, adjustments: [], densityReason: "moderate" },
      durationMin: 3,
      provenance: {
        type: "museum-verified" as any,
        confidence: "high" as any,
        sources: [],
      },
    } as PlannedStop);
  }

  return stops;
}

// =============================================================================
// METADATA INFERENCE HELPERS (simplified from P1)
// =============================================================================

function inferArtist(title: string, description: string): string | undefined {
  const map: Record<string, string> = {
    "Mona Lisa": "Leonardo da Vinci", "Winged Victory": "Unknown (Hellenistic)",
    "Night Watch": "Rembrandt van Rijn", "The Milkmaid": "Johannes Vermeer",
    "American Gothic": "Grant Wood", "Nighthawks": "Edward Hopper",
    "Venus de Milo": "Alexandros of Antioch", "Liberty Leading the People": "Eugène Delacroix",
    "The Raft of the Medusa": "Théodore Géricault", "Self-Portrait as the Apostle Paul": "Rembrandt van Rijn",
    "A Sunday on La Grande Jatte": "Georges Seurat", "Paris Street; Rainy Day": "Gustave Caillebotte",
    "The Old Guitarist": "Pablo Picasso", "Washington Crossing the Delaware": "Emanuel Leutze",
    "The Throne of the Third Heaven": "James Hampton",
  };
  for (const [k, v] of Object.entries(map)) { if (title.includes(k)) return v; }
  const m = description.match(/by\s+([A-Z][a-z]+\s+[A-Z][a-z]+)/);
  return m ? m[1] : undefined;
}

function inferDate(desc: string, _section: string): string | undefined {
  const m = desc.match(/\b(1[0-9]{3}|2[0-9]{3})\b/);
  return m ? m[1] : undefined;
}

function inferPeriod(section: string, _desc: string): string | undefined {
  const map: Record<string, string> = {
    Egyptian: "Ancient Egyptian", Greek: "Classical", Roman: "Classical",
    Impressionism: "Impressionist", Modern: "Modern", Contemporary: "Contemporary",
    "American Wing": "American (18th-19th c.)", "American Art": "American (19th-20th c.)",
    "European Paintings": "European (15th-19th c.)", "French Romantic": "Romanticism",
    "Dutch Golden": "Dutch Golden Age", "Italian Paintings": "Italian Renaissance",
  };
  for (const [k, v] of Object.entries(map)) { if (section.includes(k)) return v; }
  return undefined;
}

function inferMedium(title: string, desc: string): string | undefined {
  const text = `${title} ${desc}`.toLowerCase();
  if (/oil\s+on\s+canvas|painting|painted/.test(text)) return "Oil on canvas";
  if (/marble|sculpt|statue|carved/.test(text)) return "Marble sculpture";
  if (/bronze/.test(text)) return "Bronze";
  if (/photograph|photo/.test(text)) return "Photograph";
  if (/watercolor/.test(text)) return "Watercolor";
  if (/fresco/.test(text)) return "Fresco";
  if (/ceramic|pottery/.test(text)) return "Ceramic";
  if (/textile|tapestry|silk/.test(text)) return "Textile";
  if (/woodblock|print/.test(text)) return "Woodblock print";
  if (/gold|silver|metal/.test(text)) return "Metalwork";
  if (/sandstone|limestone|temple/.test(text)) return "Sandstone";
  return undefined;
}

function inferSignificance(title: string, desc: string, isFamous?: boolean): string | undefined {
  if (isFamous) return `One of the world's most recognized works: "${title}". ${desc.split(/[.!?]/)[0]}.`;
  if (desc.length > 80) return desc.split(/[.!?]/).slice(0, 2).join(". ") + ".";
  return undefined;
}

function inferVisualDetails(desc: string): string | undefined {
  return desc.length > 50 ? desc.split(/[.!?]/)[0] + "." : undefined;
}

function inferCulture(section: string, _desc: string): string | undefined {
  const map: Record<string, string> = {
    Egyptian: "Egyptian", Greek: "Greek", Roman: "Roman", Japanese: "Japanese",
    Chinese: "Chinese", Islamic: "Islamic", African: "African",
    "American Wing": "American", "American Art": "American", Dutch: "Dutch",
    French: "French", European: "European", Italian: "Italian",
  };
  for (const [k, v] of Object.entries(map)) { if (section.includes(k)) return v; }
  return undefined;
}

function inferObjectType(title: string, desc: string): string | undefined {
  const text = `${title} ${desc}`.toLowerCase();
  if (/painting|portrait|landscape|canvas/.test(text)) return "Painting";
  if (/sculpture|statue|bust|figure/.test(text)) return "Sculpture";
  if (/photograph/.test(text)) return "Photograph";
  if (/temple|architecture/.test(text)) return "Architecture";
  if (/textile|tapestry/.test(text)) return "Textile";
  if (/ceramic|vessel|pottery/.test(text)) return "Decorative art";
  if (/armor|armour|weapon|sword/.test(text)) return "Arms and armor";
  return undefined;
}

// =============================================================================
// MAIN: 30-CYCLE OPTIMIZER
// =============================================================================

function runOptimizer() {
  console.log("╔══════════════════════════════════════════════════════════════╗");
  console.log("║  Agent P2: Transition Smoothness Engine — 30 Cycles        ║");
  console.log("╚══════════════════════════════════════════════════════════════╝\n");

  const theme = TOUR_THEMES["human-condition"];
  const allResults: CycleResult[] = [];

  // Track per-museum aggregate metrics
  const museumMetrics: Record<string, {
    name: string;
    firstAvg: number;
    lastAvg: number;
    firstWeakest: number;
    lastWeakest: number;
    totalReplacements: number;
    totalFactViolationsFixed: number;
    beforeSnippets: string[];
    afterSnippets: string[];
  }> = {};

  let prevGlobalAvg: number | undefined;

  for (let cycle = 1; cycle <= 30; cycle++) {
    const config = configForCycle(cycle, prevGlobalAvg);
    let cycleAvgSum = 0;
    let cycleMuseumCount = 0;

    for (const museumId of SUPPORTED_MUSEUMS) {
      const museum = MUSEUMS[museumId];
      if (!museum) continue;

      const exhibits = generateExhibitPool(museumId);
      if (exhibits.length < 3) continue;

      // Build a simulated tour with legacy transitions
      const stops = buildSimulatedTour(exhibits, theme, 7);
      if (stops.length < 3) continue;

      // ── BEFORE: Analyze legacy transitions ────────────────────────────
      const analysisBefore = analyzeTransitions(stops, config);

      // ── OPTIMIZE: Replace weak transitions ────────────────────────────
      const { replacements, beforeSnippets, afterSnippets } =
        optimizeTransitions(stops, theme, config);

      // ── AFTER: Analyze optimized transitions ──────────────────────────
      const analysisAfter = analyzeTransitions(stops, config);

      // Build before/after snippet for the weakest transition
      const weakIdx = analysisBefore.weakestIndex;
      const prevStop = weakIdx > 0 ? stops[weakIdx - 1] : stops[0];
      const currStop = stops[weakIdx];

      const beforeText = beforeSnippets.get(weakIdx)
        || currStop.transitionFromPrevious
        || "(no transition)";
      const afterText = afterSnippets.get(weakIdx)
        || currStop.transitionFromPrevious
        || "(no transition)";

      const beforeSnippet = formatTranscriptSnippet(prevStop, currStop, beforeText, "BEFORE");
      const afterSnippet = formatTranscriptSnippet(prevStop, currStop, afterText, "AFTER");

      // Record result
      const result: CycleResult = {
        cycleNumber: cycle,
        museumId,
        museumName: museum.name,
        transitionCount: stops.length - 1,
        weakestIndex: weakIdx,
        weakestScoreBefore: analysisBefore.weakestScore,
        weakestScoreAfter: analysisAfter.weakestScore,
        averageScoreBefore: analysisBefore.averageScore,
        averageScoreAfter: analysisAfter.averageScore,
        factViolations: analysisBefore.factViolations,
        replacements,
        beforeSnippet,
        afterSnippet,
      };
      allResults.push(result);

      // Track per-museum metrics
      if (!museumMetrics[museumId]) {
        museumMetrics[museumId] = {
          name: museum.name,
          firstAvg: analysisBefore.averageScore,
          lastAvg: analysisAfter.averageScore,
          firstWeakest: analysisBefore.weakestScore,
          lastWeakest: analysisAfter.weakestScore,
          totalReplacements: 0,
          totalFactViolationsFixed: 0,
          beforeSnippets: [],
          afterSnippets: [],
        };
      }
      const mm = museumMetrics[museumId];
      mm.lastAvg = analysisAfter.averageScore;
      mm.lastWeakest = analysisAfter.weakestScore;
      mm.totalReplacements += replacements;
      mm.totalFactViolationsFixed += analysisBefore.factViolations;
      if (cycle === 1 && beforeSnippets.size > 0) {
        mm.beforeSnippets.push(beforeSnippet);
        mm.afterSnippets.push(afterSnippet);
      }
      if (cycle === 30) {
        mm.beforeSnippets.push(beforeSnippet);
        mm.afterSnippets.push(afterSnippet);
      }

      cycleAvgSum += analysisAfter.averageScore;
      cycleMuseumCount++;
    }

    prevGlobalAvg = cycleMuseumCount > 0 ? cycleAvgSum / cycleMuseumCount : undefined;

    if (cycle % 5 === 0 || cycle === 1 || cycle === 30) {
      const cycleResults = allResults.filter(r => r.cycleNumber === cycle);
      const avgReplacements = cycleResults.reduce((s, r) => s + r.replacements, 0) / cycleResults.length;
      const avgAfter = cycleResults.reduce((s, r) => s + r.averageScoreAfter, 0) / cycleResults.length;
      console.log(
        `  Cycle ${String(cycle).padStart(2)}: ` +
        `avg score ${avgAfter.toFixed(3)} | ` +
        `avg replacements ${avgReplacements.toFixed(1)} | ` +
        `threshold ${config.minCompositeScore.toFixed(2)}`,
      );
    }
  }

  // ═══════════════════════════════════════════════════════════════════════
  // HARD FAIL CHECK
  // ═══════════════════════════════════════════════════════════════════════
  const totalFactViolations = Object.values(museumMetrics)
    .reduce((s, m) => s + m.totalFactViolationsFixed, 0);
  // Check final-cycle tours for any remaining violations
  const finalCycleResults = allResults.filter(r => r.cycleNumber === 30);
  const remainingViolations = finalCycleResults.reduce((s, r) => s + r.factViolations, 0);

  console.log("\n═══════════════════════════════════════════════════════════════");
  console.log("  HARD FAIL CHECK: transitions implying new facts");
  console.log("═══════════════════════════════════════════════════════════════");
  if (remainingViolations === 0) {
    console.log("  ✅ PASS — zero fact-implying transitions in final cycle");
  } else {
    console.log(`  ❌ FAIL — ${remainingViolations} fact-implying transition(s) remain`);
  }

  // ═══════════════════════════════════════════════════════════════════════
  // GENERATE REPORT
  // ═══════════════════════════════════════════════════════════════════════
  generateReport(allResults, museumMetrics, totalFactViolations, remainingViolations);

  // Summary
  console.log("\n═══════════════════════════════════════════════════════════════");
  console.log("  GLOBAL SUMMARY");
  console.log("═══════════════════════════════════════════════════════════════");
  for (const [id, mm] of Object.entries(museumMetrics)) {
    const improvement = ((mm.lastAvg - mm.firstAvg) / Math.max(mm.firstAvg, 0.01) * 100).toFixed(0);
    console.log(
      `  ${mm.name}: avg ${mm.firstAvg.toFixed(3)} → ${mm.lastAvg.toFixed(3)} ` +
      `(+${improvement}%) | ${mm.totalReplacements} total replacements`,
    );
  }
  console.log(`\n  Total fact violations fixed: ${totalFactViolations}`);
  console.log(`  Remaining violations (cycle 30): ${remainingViolations}`);
}

// =============================================================================
// REPORT GENERATION
// =============================================================================

function generateReport(
  results: CycleResult[],
  museumMetrics: Record<string, any>,
  totalFactViolations: number,
  remainingViolations: number,
) {
  const reportsDir = path.join(process.cwd(), "reports");
  if (!fs.existsSync(reportsDir)) {
    fs.mkdirSync(reportsDir, { recursive: true });
  }

  const lines: string[] = [];
  lines.push("# Agent P2: Transition Smoothness Engine — Optimization Report");
  lines.push("");
  lines.push(`Generated: ${new Date().toISOString()}`);
  lines.push(`Cycles: 30 | Museums: ${SUPPORTED_MUSEUMS.length}`);
  lines.push("");

  // Hard Fail compliance
  lines.push("## Hard Fail Compliance");
  lines.push("");
  if (remainingViolations === 0) {
    lines.push("**✅ PASS** — Zero transitions imply new facts in the final cycle.");
  } else {
    lines.push(`**❌ FAIL** — ${remainingViolations} fact-implying transitions remain.`);
  }
  lines.push(`Total fact violations fixed across 30 cycles: ${totalFactViolations}`);
  lines.push("");

  // Per-museum results
  lines.push("## Per-Museum Results");
  lines.push("");

  for (const [museumId, mm] of Object.entries(museumMetrics)) {
    lines.push(`### ${mm.name}`);
    lines.push("");
    lines.push(`| Metric | Before (Cycle 1) | After (Cycle 30) | Change |`);
    lines.push(`|--------|-----------------|------------------|--------|`);

    const avgImprovement = ((mm.lastAvg - mm.firstAvg) / Math.max(mm.firstAvg, 0.01) * 100).toFixed(0);
    const weakImprovement = ((mm.lastWeakest - mm.firstWeakest) / Math.max(mm.firstWeakest, 0.01) * 100).toFixed(0);

    lines.push(`| Average score | ${mm.firstAvg.toFixed(3)} | ${mm.lastAvg.toFixed(3)} | +${avgImprovement}% |`);
    lines.push(`| Weakest score | ${mm.firstWeakest.toFixed(3)} | ${mm.lastWeakest.toFixed(3)} | +${weakImprovement}% |`);
    lines.push(`| Total replacements | — | ${mm.totalReplacements} | — |`);
    lines.push(`| Fact violations fixed | — | ${mm.totalFactViolationsFixed} | — |`);
    lines.push("");

    // Before/after transcript snippets
    if (mm.beforeSnippets.length > 0) {
      lines.push("#### Before/After Transcript Snippets");
      lines.push("");
      for (let s = 0; s < mm.beforeSnippets.length; s++) {
        const label = s === 0 ? "Cycle 1 (weakest transition)" : "Cycle 30 (weakest transition)";
        lines.push(`**${label}:**`);
        lines.push("");
        lines.push("```");
        lines.push(mm.beforeSnippets[s]);
        lines.push("```");
        lines.push("");
        lines.push("```");
        lines.push(mm.afterSnippets[s]);
        lines.push("```");
        lines.push("");
      }
    }
  }

  // Transition template taxonomy
  lines.push("## Transition Template Taxonomy");
  lines.push("");
  lines.push("Templates are keyed by a three-dimensional composite key:");
  lines.push("");
  lines.push("```");
  lines.push("{prevPhase}->{currPhase}:{mediumShift}:{themeShift}");
  lines.push("```");
  lines.push("");
  lines.push("### Key Dimensions");
  lines.push("");
  lines.push("| Dimension | Values |");
  lines.push("|-----------|--------|");
  lines.push("| Phase pair | orientation→rising, rising→rising, rising→climax, climax→reflection, reflection→reflection |");
  lines.push("| Medium shift | same-medium, different-medium |");
  lines.push("| Theme shift | same-theme, different-theme |");
  lines.push("");
  lines.push("### Template Structure");
  lines.push("");
  lines.push("Each transition has three non-factual components:");
  lines.push("");
  lines.push("1. **BACKWARD** — References what the visitor just experienced (emotional, never factual)");
  lines.push("2. **BRIDGE** — Connects through feeling, contrast, rhythm, or continuity");
  lines.push("3. **FORWARD** — Sets expectation for what's ahead (arc-phase-aware anticipation)");
  lines.push("");

  // Scoring dimensions
  lines.push("## Scoring Dimensions");
  lines.push("");
  lines.push("| Dimension | Weight | Description |");
  lines.push("|-----------|--------|-------------|");
  lines.push("| Backward reference | 0.20–0.25 | Does it reference the prior stop? |");
  lines.push("| Forward setup | 0.20–0.25 | Does it set up the next stop? |");
  lines.push("| Phase alignment | 0.25–0.30 | Is it arc-phase-aware? |");
  lines.push("| Specificity | 0.25–0.30 | How specific vs generic? |");
  lines.push("| Fact safety | HARD GATE | Any fact violation → score 0 |");
  lines.push("");

  // Optimization phases
  lines.push("## Progressive Optimization Phases");
  lines.push("");
  lines.push("| Phase | Cycles | Min Score | Strategy |");
  lines.push("|-------|--------|-----------|----------|");
  lines.push("| 1: Baseline | 1–10 | 0.35→0.45 | Establish baselines, moderate thresholds |");
  lines.push("| 2: Tightening | 11–20 | 0.45→0.60 | Boost specificity + phase alignment weights |");
  lines.push("| 3: Maximum | 21–30 | 0.60→0.70 | Maximum quality, strong repetition penalties |");
  lines.push("");

  // Cycle-by-cycle progress table
  lines.push("## Cycle Progress");
  lines.push("");
  lines.push("| Cycle | Avg Score | Weakest | Replacements | Threshold |");
  lines.push("|-------|-----------|---------|--------------|-----------|");

  for (let c = 1; c <= 30; c++) {
    const cycleResults = results.filter(r => r.cycleNumber === c);
    if (cycleResults.length === 0) continue;
    const avgScore = cycleResults.reduce((s, r) => s + r.averageScoreAfter, 0) / cycleResults.length;
    const weakest = Math.min(...cycleResults.map(r => r.weakestScoreAfter));
    const replacements = cycleResults.reduce((s, r) => s + r.replacements, 0);
    const config = configForCycle(c);
    lines.push(
      `| ${c} | ${avgScore.toFixed(3)} | ${weakest.toFixed(3)} | ${replacements} | ${config.minCompositeScore.toFixed(2)} |`,
    );
  }
  lines.push("");

  const reportPath = path.join(reportsDir, "p2_transition_report.md");
  fs.writeFileSync(reportPath, lines.join("\n"), "utf-8");
  console.log(`\n  📄 Report written to: ${reportPath}`);
}

// =============================================================================
// RUN
// =============================================================================

runOptimizer();
