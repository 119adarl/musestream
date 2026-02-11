#!/usr/bin/env npx tsx
/**
 * =============================================================================
 * Agent P3: Repetition & Phrase Diversity — 30-Cycle Runner
 * =============================================================================
 *
 * Runs 30 optimization cycles across all 5 supported museums.
 * Each cycle:
 *   1) Generates a tour with all spoken-text segments
 *   2) Computes n-gram repetition rates (bigram, trigram)
 *   3) Identifies repeated hooks
 *   4) Applies diversity-penalized template re-selection
 *   5) Compares before/after repetition metrics
 *
 * Run:   npx tsx scripts/p3-repetition-optimizer.ts
 * Output: reports/p3_repetition_report.md + console summary
 *
 * Hard Fail: any non-deterministic behavior (Math.random) in the engine.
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
  PhraseDiversitySession,
  computeDiversityMetrics,
  selectTemplate,
  diversityConfigForCycle,
  formatDiversityMetrics,
  compareDiversityMetrics,
  collectTourText,
  computeNgramMetrics,
  detectHooks,
  deterministicHash,
  type DiversityConfig,
  type DiversityMetrics,
  DEFAULT_DIVERSITY_CONFIG,
} from "../src/lib/planner/phrase-diversity";

// =============================================================================
// SUPPORTED MUSEUMS
// =============================================================================

const SUPPORTED_MUSEUMS = ["met", "aic", "smithsonian", "louvre", "rijksmuseum"];

// =============================================================================
// RICH TEMPLATE POOLS — Simulating the spoken text templates in the pipeline
// =============================================================================

// ── TEMPLATE POOLS ─────────────────────────────────────────────────────────
//
// Pool sizes are intentionally SMALL (5–8 entries) to guarantee that naive
// modulo (i % pool.length) wraps and causes collisions with 10 stops.
// Cross-pool phrase overlap ("notice how", "take a moment", "just look")
// exercises the diversity engine's cross-pool tracking.
//

const TRANSITION_TEMPLATES = [
  "And the story continues...",
  "Take a moment before we move on. Notice how that piece changed your mood.",
  "Stay with me here — this is where it gets interesting.",
  "Hold that thought. We'll come back to it.",
  "Just look — one more surprise awaits.",
  "Everything we've seen so far has been leading to this...",
  "Let's continue. The thread we've been following reaches deeper now.",
  "After that intensity, let's take a breath and let it settle.",
];

const VIVID_DETAIL_TEMPLATES = [
  "Notice the way light catches the surface here — that's not an accident.",
  "Look at the brushwork in the lower corner — hasty, almost desperate.",
  "The scale is what hits you first — this was meant to overwhelm.",
  "There's a crack running through the glaze — centuries of history in one line.",
  "Step closer and you'll see texture the photographs never capture.",
  "The composition pulls your eye to the left — follow it and see what's hiding.",
];

const HUMAN_CONNECTION_TEMPLATES = [
  "Someone made this with their hands, knowing they'd never see who found it.",
  "The maker wasn't trying to impress anyone — they were trying to remember.",
  "This piece exists because someone refused to be forgotten.",
  "Every mark here is a conversation between the maker and the material.",
  "The artist made a thousand decisions you'll never see — each one matters.",
];

const MEMORY_ANCHOR_TEMPLATES = [
  "Think of this as a voicemail from someone who died centuries ago.",
  "This is what music would look like if you could pin it to a wall.",
  "Think of this room as a conversation frozen mid-sentence.",
  "Imagine showing this to someone you love. What would you say about it?",
  "This piece is a door left slightly open — you decide whether to walk through.",
  "This is the kind of thing you'll remember at 2 AM for no reason.",
];

// ── HOOK TEMPLATES — Deliberately small pool to cause modulo collisions ─────
// Contains the known hooks that cluster: "can you feel it", "ask yourself",
// "take a moment", "notice how", "just look"
const HOOK_TEMPLATES = [
  "Can you feel it? The room just changed.",
  "Ask yourself — why does this still matter?",
  "Take a moment. Let that sink in.",
  "Notice how your attention shifted just now.",
  "Here's the thing about this piece...",
  "Just look. Don't think — just look.",
  "Stay with me here — this is where it gets interesting.",
];

const SENSORY_CUE_TEMPLATES = [
  "Run your eyes along the edge — feel the sharpness.",
  "Imagine the weight of this in your hands.",
  "The texture here is almost tactile, even from a distance.",
  "The light in this room is doing half the work.",
  "Notice how the temperature drops in this gallery.",
  "Take a moment and notice how the surface catches light.",
];

const EXISTENTIAL_TEMPLATES = [
  "We keep coming back to this because the question it asks hasn't been answered yet.",
  "This matters today because the feeling it captures didn't end when the artist put down the brush.",
  "Someone decided this needed to exist — that decision alone is worth thinking about.",
  "The moment this was made shaped everything about it — the materials, the mood, the meaning.",
  "This was made because someone had something to say that words alone couldn't carry.",
];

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
// SIMULATED TOUR GENERATION — Builds PlannedStop[] with rich spoken text
// =============================================================================

/**
 * Build a simulated tour stop with spoken text chosen from template pools.
 * Uses ONLY deterministic selection (hash-based, no Math.random).
 *
 * In "before" mode: uses naive modulo selection (high repetition).
 * In "after" mode: uses PhraseDiversitySession with penalties.
 */
function buildSimulatedTour(
  exhibits: ExhibitData[],
  theme: TourTheme,
  targetStops: number,
  mode: "before" | "after",
  session: PhraseDiversitySession | null,
  config: DiversityConfig,
): PlannedStop[] {
  const selection = selectOptimalStops(exhibits, theme, targetStops, DEFAULT_RANKING_CONFIG);
  const selectedExhibits = selection.selected;
  const totalStops = selectedExhibits.length;
  const stops: PlannedStop[] = [];

  for (let i = 0; i < totalStops; i++) {
    const exhibit = selectedExhibits[i];
    const phase = determinePhase(i, totalStops);

    // Template selection — deterministic in both modes
    let transition: string | undefined;
    let vividDetail: string;
    let humanConnection: string;
    let memoryAnchor: string;
    let hookText: string;
    let sensoryCue: string;
    let existential: string;

    if (mode === "before" || !session) {
      // BEFORE mode: uses the same deterministic base index as the diversity
      // engine, but WITHOUT session-based penalty shifting.
      // This means the only difference in "after" mode is the session redirect.
      const pick = (pool: readonly string[], seed: number) =>
        pool[Math.abs((i * 7 + seed * 13 + 3) % pool.length)];
      transition = i > 0 ? pick(TRANSITION_TEMPLATES, 1) : undefined;
      vividDetail = pick(VIVID_DETAIL_TEMPLATES, 2);
      humanConnection = pick(HUMAN_CONNECTION_TEMPLATES, 3);
      memoryAnchor = pick(MEMORY_ANCHOR_TEMPLATES, 4);
      hookText = pick(HOOK_TEMPLATES, 5);
      sensoryCue = pick(SENSORY_CUE_TEMPLATES, 6);
      existential = pick(EXISTENTIAL_TEMPLATES, 7);
    } else {
      // AFTER mode: diversity-penalized selection
      transition = i > 0
        ? selectTemplate(TRANSITION_TEMPLATES, i, session, 1, config)
        : undefined;
      vividDetail = selectTemplate(VIVID_DETAIL_TEMPLATES, i, session, 2, config);
      humanConnection = selectTemplate(HUMAN_CONNECTION_TEMPLATES, i, session, 3, config);
      memoryAnchor = selectTemplate(MEMORY_ANCHOR_TEMPLATES, i, session, 4, config);
      hookText = selectTemplate(HOOK_TEMPLATES, i, session, 5, config);
      sensoryCue = selectTemplate(SENSORY_CUE_TEMPLATES, i, session, 6, config);
      existential = selectTemplate(EXISTENTIAL_TEMPLATES, i, session, 7, config);
    }

    stops.push({
      order: i + 1,
      phase,
      exhibit,
      narrativeRole: "deep-dive",
      narrativeRoleExplanation: "Simulated",
      transitionFromPrevious: transition,
      transitionToNext: i < totalStops - 1
        ? (mode === "before" || !session
            ? TRANSITION_TEMPLATES[Math.abs((i * 7 + 8 * 13 + 3) % TRANSITION_TEMPLATES.length)]
            : selectTemplate(TRANSITION_TEMPLATES, i, session, 8, config))
        : undefined,
      emotionalTone: "contemplative",
      vividDetail,
      humanConnection,
      meaningLayers: {
        surface: { text: vividDetail, durationSec: 20 },
        deeper: { text: humanConnection, durationSec: 25, offerPhrase: "If you want to go deeper..." },
        human: { text: hookText, durationSec: 15 },
        defaultLayers: [1, 3],
        recommendation: "surface-human",
      },
      guideIntuition: { skipAllowed: false, intuitionType: "essential" },
      environment: {
        crowdLevel: "moderate", noiseLevel: "quiet", lighting: "normal",
        fatigueLevel: "engaged", timePressure: "normal", signalSource: "default",
      },
      storyThreadLinks: [],
      sensoryCue: { channel: "visual", spokenCue: sensoryCue, narrativePurpose: "grounding" },
      emotionalIntent: "curiosity",
      rhythmProfile: "standard",
      memoryAnchor: { anchor: memoryAnchor },
      existentialContext: { whyStillMatters: existential },
      temporalModulation: { scale: "compress", spokenCue: "Centuries converge here.", timeSpan: "centuries" },
      personalization: { adaptations: [], allowExplicitQuestion: false },
      visitorMirroring: { context: "solo", spokenCue: "Just you and this.", framingStyle: "quiet" },
      spatialNarrative: { cues: ["threshold"], spokenIntegration: "Notice the space.", narrativePurpose: "grounding" },
      guideConfidence: { confidenceLevel: "confident", toneMarker: "warm", calibrationReason: "well-sourced" },
      tourAct: 1 as any,
      cognitiveLoadProfile: { conceptDensity: 2, adjustments: [], densityReason: "moderate" },
      durationMin: 3,
      provenance: { type: "museum-verified" as any, confidence: "high" as any, sources: [] },
    } as PlannedStop);
  }

  return stops;
}

// =============================================================================
// DETERMINISM VERIFICATION
// =============================================================================

/**
 * Verify determinism: run the same generation twice and confirm identical output.
 * This is the Hard Fail check.
 */
function verifyDeterminism(
  exhibits: ExhibitData[],
  theme: TourTheme,
  config: DiversityConfig,
): boolean {
  const session1 = new PhraseDiversitySession(config);
  const session2 = new PhraseDiversitySession(config);

  const tour1 = buildSimulatedTour(exhibits, theme, 10, "after", session1, config);
  const tour2 = buildSimulatedTour(exhibits, theme, 10, "after", session2, config);

  const texts1 = collectTourText(tour1);
  const texts2 = collectTourText(tour2);

  if (texts1.length !== texts2.length) return false;
  for (let i = 0; i < texts1.length; i++) {
    if (texts1[i] !== texts2[i]) return false;
  }
  return true;
}

// =============================================================================
// CYCLE RESULT TYPE
// =============================================================================

interface CycleResult {
  cycleNumber: number;
  museumId: string;
  museumName: string;
  stopCount: number;
  before: DiversityMetrics;
  after: DiversityMetrics;
  exactDupDelta: number;
  fourgramDelta: number;
  hookDelta: number;
  diversityDelta: number;
  improved: boolean;
}

// =============================================================================
// MAIN: 30-CYCLE OPTIMIZER
// =============================================================================

function runOptimizer() {
  console.log("╔══════════════════════════════════════════════════════════════╗");
  console.log("║  Agent P3: Repetition & Phrase Diversity — 30 Cycles       ║");
  console.log("╚══════════════════════════════════════════════════════════════╝\n");

  const theme = TOUR_THEMES["human-condition"];
  const allResults: CycleResult[] = [];

  // Per-museum aggregate tracking
  const museumAgg: Record<string, {
    name: string;
    firstBefore: DiversityMetrics | null;
    lastAfter: DiversityMetrics | null;
    totalImproved: number;
    totalCycles: number;
  }> = {};

  let prevGlobalDiversity: number | undefined;
  let determinismPassed = true;

  for (let cycle = 1; cycle <= 30; cycle++) {
    const config = diversityConfigForCycle(cycle, prevGlobalDiversity);
    let cycleDiversitySum = 0;
    let cycleMuseumCount = 0;

    for (const museumId of SUPPORTED_MUSEUMS) {
      const museum = MUSEUMS[museumId];
      if (!museum) continue;

      const exhibits = generateExhibitPool(museumId);
      if (exhibits.length < 3) continue;

      const tourSize = 10; // larger tour = more repetition opportunity

      // ── DETERMINISM CHECK (first cycle only per museum) ───────────────
      if (cycle === 1) {
        const isDeterministic = verifyDeterminism(exhibits, theme, config);
        if (!isDeterministic) {
          console.error(`  ❌ HARD FAIL: Non-deterministic output for ${museum.name}`);
          determinismPassed = false;
        }
      }

      // ── BEFORE: Generate tour with naive selection ────────────────────
      const tourBefore = buildSimulatedTour(exhibits, theme, tourSize, "before", null, config);
      const metricsBefore = computeDiversityMetrics(tourBefore, config);

      // ── AFTER: Generate tour with diversity-penalized selection ────────
      const session = new PhraseDiversitySession(config);
      const tourAfter = buildSimulatedTour(exhibits, theme, tourSize, "after", session, config);
      const metricsAfter = computeDiversityMetrics(tourAfter, config);

      // ── Compare ───────────────────────────────────────────────────────
      const comparison = compareDiversityMetrics(metricsBefore, metricsAfter);

      const result: CycleResult = {
        cycleNumber: cycle,
        museumId,
        museumName: museum.name,
        stopCount: tourAfter.length,
        before: metricsBefore,
        after: metricsAfter,
        exactDupDelta: comparison.exactDuplicationDelta,
        fourgramDelta: comparison.fourgramRepetitionDelta,
        hookDelta: comparison.hookRepetitionDelta,
        diversityDelta: comparison.diversityScoreDelta,
        improved: comparison.improved,
      };
      allResults.push(result);

      // Track aggregates
      if (!museumAgg[museumId]) {
        museumAgg[museumId] = {
          name: museum.name,
          firstBefore: metricsBefore,
          lastAfter: metricsAfter,
          totalImproved: 0,
          totalCycles: 0,
        };
      }
      const agg = museumAgg[museumId];
      agg.lastAfter = metricsAfter;
      agg.totalCycles++;
      if (comparison.improved) agg.totalImproved++;

      cycleDiversitySum += metricsAfter.diversityScore;
      cycleMuseumCount++;
    }

    prevGlobalDiversity = cycleMuseumCount > 0 ? cycleDiversitySum / cycleMuseumCount : undefined;

    if (cycle % 5 === 0 || cycle === 1 || cycle === 30) {
      const cycleResults = allResults.filter(r => r.cycleNumber === cycle);
      const avgDiversity = cycleResults.reduce((s, r) => s + r.after.diversityScore, 0) / cycleResults.length;
      const avgExactDup = cycleResults.reduce((s, r) => s + r.after.exactDuplication.duplicationRate, 0) / cycleResults.length;
      const avg4gram = cycleResults.reduce((s, r) => s + r.after.fourgrams.repetitionRate, 0) / cycleResults.length;
      const improved = cycleResults.filter(r => r.improved).length;
      console.log(
        `  Cycle ${String(cycle).padStart(2)}: ` +
        `diversity ${avgDiversity.toFixed(3)} | ` +
        `exact dup ${(avgExactDup * 100).toFixed(1)}% | ` +
        `4-gram rep ${(avg4gram * 100).toFixed(1)}% | ` +
        `${improved}/${cycleResults.length} improved`,
      );
    }
  }

  // ═══════════════════════════════════════════════════════════════════════
  // HARD FAIL CHECK
  // ═══════════════════════════════════════════════════════════════════════
  console.log("\n═══════════════════════════════════════════════════════════════");
  console.log("  HARD FAIL CHECK: non-deterministic behavior");
  console.log("═══════════════════════════════════════════════════════════════");
  if (determinismPassed) {
    console.log("  ✅ PASS — all museums produce identical output on repeated runs");
  } else {
    console.log("  ❌ FAIL — non-deterministic output detected");
  }

  // ═══════════════════════════════════════════════════════════════════════
  // GENERATE REPORT
  // ═══════════════════════════════════════════════════════════════════════
  generateReport(allResults, museumAgg, determinismPassed);

  // Summary
  console.log("\n═══════════════════════════════════════════════════════════════");
  console.log("  GLOBAL SUMMARY");
  console.log("═══════════════════════════════════════════════════════════════");
  for (const [_id, agg] of Object.entries(museumAgg)) {
    const beforeScore = agg.firstBefore?.diversityScore ?? 0;
    const afterScore = agg.lastAfter?.diversityScore ?? 0;
    const delta = ((afterScore - beforeScore) / Math.max(beforeScore, 0.01) * 100).toFixed(0);
    const beforeDup = ((agg.firstBefore?.exactDuplication?.duplicationRate ?? 0) * 100).toFixed(1);
    const afterDup = ((agg.lastAfter?.exactDuplication?.duplicationRate ?? 0) * 100).toFixed(1);
    console.log(
      `  ${agg.name}: diversity ${beforeScore.toFixed(3)} → ${afterScore.toFixed(3)} (+${delta}%) | ` +
      `exact dup ${beforeDup}% → ${afterDup}% | ` +
      `${agg.totalImproved}/${agg.totalCycles} cycles improved`,
    );
  }
}

// =============================================================================
// REPORT GENERATION
// =============================================================================

function generateReport(
  results: CycleResult[],
  museumAgg: Record<string, any>,
  determinismPassed: boolean,
) {
  const reportsDir = path.join(process.cwd(), "reports");
  if (!fs.existsSync(reportsDir)) fs.mkdirSync(reportsDir, { recursive: true });

  const lines: string[] = [];
  lines.push("# Agent P3: Repetition & Phrase Diversity — Optimization Report");
  lines.push("");
  lines.push(`Generated: ${new Date().toISOString()}`);
  lines.push(`Cycles: 30 | Museums: ${SUPPORTED_MUSEUMS.length}`);
  lines.push("");

  // Hard Fail
  lines.push("## Hard Fail Compliance");
  lines.push("");
  if (determinismPassed) {
    lines.push("**✅ PASS** — All template selections are deterministic. Identical inputs produce identical outputs across repeated runs.");
  } else {
    lines.push("**❌ FAIL** — Non-deterministic behavior detected.");
  }
  lines.push("");

  // Per-museum results
  lines.push("## Per-Museum Results");
  lines.push("");

  for (const [museumId, agg] of Object.entries(museumAgg)) {
    const before = agg.firstBefore as DiversityMetrics;
    const after = agg.lastAfter as DiversityMetrics;
    if (!before || !after) continue;

    lines.push(`### ${agg.name}`);
    lines.push("");
    lines.push(`| Metric | Before (Cycle 1) | After (Cycle 30) | Change |`);
    lines.push(`|--------|-----------------|------------------|--------|`);
    lines.push(`| Diversity score | ${before.diversityScore.toFixed(3)} | ${after.diversityScore.toFixed(3)} | ${after.diversityScore > before.diversityScore ? "+" : ""}${((after.diversityScore - before.diversityScore) * 100).toFixed(1)}pts |`);
    lines.push(`| Exact duplication | ${(before.exactDuplication.duplicationRate * 100).toFixed(1)}% | ${(after.exactDuplication.duplicationRate * 100).toFixed(1)}% | ${((after.exactDuplication.duplicationRate - before.exactDuplication.duplicationRate) * 100).toFixed(1)}pts |`);
    lines.push(`| Close repeats | ${before.exactDuplication.closeRepeats} | ${after.exactDuplication.closeRepeats} | ${after.exactDuplication.closeRepeats - before.exactDuplication.closeRepeats} |`);
    lines.push(`| 4-gram repetition | ${(before.fourgrams.repetitionRate * 100).toFixed(1)}% | ${(after.fourgrams.repetitionRate * 100).toFixed(1)}% | ${((after.fourgrams.repetitionRate - before.fourgrams.repetitionRate) * 100).toFixed(1)}pts |`);
    lines.push(`| Repeated hooks | ${before.hooks.repeatedHooks.length} | ${after.hooks.repeatedHooks.length} | ${after.hooks.repeatedHooks.length - before.hooks.repeatedHooks.length} |`);
    lines.push(`| Unique segments | ${before.exactDuplication.uniqueSegments} | ${after.exactDuplication.uniqueSegments} | ${after.exactDuplication.uniqueSegments > before.exactDuplication.uniqueSegments ? "+" : ""}${after.exactDuplication.uniqueSegments - before.exactDuplication.uniqueSegments} |`);
    lines.push(`| Cycles improved | — | ${agg.totalImproved}/${agg.totalCycles} | — |`);
    lines.push("");

    // Show top repeated hooks before/after
    if (before.hooks.repeatedHooks.length > 0 || after.hooks.repeatedHooks.length > 0) {
      lines.push("#### Repeated Hooks");
      lines.push("");
      lines.push("**Before:**");
      if (before.hooks.repeatedHooks.length === 0) {
        lines.push("- (none)");
      } else {
        for (const h of before.hooks.repeatedHooks.slice(0, 5)) {
          lines.push(`- "${h.hook}" × ${h.count}`);
        }
      }
      lines.push("");
      lines.push("**After:**");
      if (after.hooks.repeatedHooks.length === 0) {
        lines.push("- (none)");
      } else {
        for (const h of after.hooks.repeatedHooks.slice(0, 5)) {
          lines.push(`- "${h.hook}" × ${h.count}`);
        }
      }
      lines.push("");
    }

    // Exact duplicates
    if (before.exactDuplication.topDuplicates.length > 0 || after.exactDuplication.topDuplicates.length > 0) {
      lines.push("#### Exact Duplicated Segments");
      lines.push("");
      lines.push("**Before:**");
      if (before.exactDuplication.topDuplicates.length === 0) {
        lines.push("- (none)");
      } else {
        for (const d of before.exactDuplication.topDuplicates.slice(0, 5)) {
          lines.push(`- "${d.text.slice(0, 80)}${d.text.length > 80 ? "..." : ""}" × ${d.count}`);
        }
      }
      lines.push("");
      lines.push("**After:**");
      if (after.exactDuplication.topDuplicates.length === 0) {
        lines.push("- (none — all segments unique)");
      } else {
        for (const d of after.exactDuplication.topDuplicates.slice(0, 5)) {
          lines.push(`- "${d.text.slice(0, 80)}${d.text.length > 80 ? "..." : ""}" × ${d.count}`);
        }
      }
      lines.push("");
    }

    // Top repeated 4-grams
    if (before.fourgrams.topRepeated.length > 0 || after.fourgrams.topRepeated.length > 0) {
      lines.push("#### Top Repeated 4-grams");
      lines.push("");
      lines.push("**Before:**");
      for (const t of before.fourgrams.topRepeated.slice(0, 5)) {
        lines.push(`- "${t.ngram}" × ${t.count}`);
      }
      lines.push("");
      lines.push("**After:**");
      if (after.fourgrams.topRepeated.length === 0) {
        lines.push("- (none — all 4-grams unique)");
      } else {
        for (const t of after.fourgrams.topRepeated.slice(0, 5)) {
          lines.push(`- "${t.ngram}" × ${t.count}`);
        }
      }
      lines.push("");
    }
  }

  // Code changes
  lines.push("## Code Changes: Template Selector");
  lines.push("");
  lines.push("### Before (naive modulo selection)");
  lines.push("");
  lines.push("```typescript");
  lines.push("// Every template pool uses simple modulo — high collision rate");
  lines.push("const template = TEMPLATES[stopIndex % TEMPLATES.length];");
  lines.push("```");
  lines.push("");
  lines.push("### After (diversity-penalized selection)");
  lines.push("");
  lines.push("```typescript");
  lines.push("// PhraseDiversitySession tracks exact texts and hooks with decay");
  lines.push("const session = new PhraseDiversitySession(config);");
  lines.push("");
  lines.push("// selectTemplate: deterministic default + penalty-based shifting");
  lines.push("const template = selectTemplate(TEMPLATES, stopIndex, session, seed, config);");
  lines.push("// Internally:");
  lines.push("//   1. Deterministic base index: (stopIndex * 7 + seed * 13 + 3) % pool.length");
  lines.push("//   2. Check penalty: exact text reuse OR known hook in decay window");
  lines.push("//   3. If penalty > threshold: walk pool to find lowest-penalty alternative");
  lines.push("//   4. Record selection for future decay tracking");
  lines.push("//");
  lines.push("// CRITICAL: No Math.random() anywhere. Same inputs → same outputs.");
  lines.push("```");
  lines.push("");

  // Scoring dimensions
  lines.push("## Diversity Scoring");
  lines.push("");
  lines.push("| Dimension | Weight | Description |");
  lines.push("|-----------|--------|-------------|");
  lines.push("| Close repeat avoidance | 35% | 1 - close repeat rate (same text within 5-segment window) |");
  lines.push("| Hook diversity | 30% | 1 - hook repetition rate (known repetitive phrases) |");
  lines.push("| Exact duplication | 20% | 1 - excess copy rate (total - unique) / total |");
  lines.push("| 4-gram diversity | 15% | 1 - 4-gram repetition rate (meaningful phrase overlap) |");
  lines.push("");

  // Blacklist decay
  lines.push("## Blacklist Decay Mechanism");
  lines.push("");
  lines.push("The session tracks two kinds of repetition:");
  lines.push("");
  lines.push("**1. Exact text reuse** (highest priority):");
  lines.push("```");
  lines.push("Text used at stop S, current stop C:");
  lines.push("  distance = C - S");
  lines.push("  if distance >= decayStops: no penalty (expired)");
  lines.push("  else: penalty = 0.8 × (1 - distance/decayStops)");
  lines.push("```");
  lines.push("");
  lines.push("**2. Known hook repetition** (moderate priority):");
  lines.push("```");
  lines.push("Hook \"just look\" used at stop S, candidate at stop C:");
  lines.push("  distance = C - S");
  lines.push("  if distance >= decayStops: no penalty (expired)");
  lines.push("  else: penalty = 0.3 × (1 - distance/decayStops) × min(useCount, 3)");
  lines.push("```");
  lines.push("");
  lines.push("N-gram vocabulary overlap is deliberately NOT penalized — templates");
  lines.push("sharing common words is not perceptible repetition to a listener.");
  lines.push("");

  // Progressive config
  lines.push("## Progressive Optimization Phases");
  lines.push("");
  lines.push("| Phase | Cycles | Decay Window | Max Repeat | Diversity Weight |");
  lines.push("|-------|--------|-------------|------------|-----------------|");
  lines.push("| 1: Baseline | 1–10 | 3 stops | 2 | 0.20→0.30 |");
  lines.push("| 2: Tightening | 11–20 | 4 stops | 1 | 0.30→0.45 |");
  lines.push("| 3: Maximum | 21–30 | 5 stops | 1 | 0.45→0.60 |");
  lines.push("");

  // Cycle progress table
  lines.push("## Cycle Progress");
  lines.push("");
  lines.push("| Cycle | Avg Diversity | Exact Dup | 4-gram Rep | Hook Rep | Improved |");
  lines.push("|-------|-------------|-----------|------------|----------|----------|");
  for (let c = 1; c <= 30; c++) {
    const cr = results.filter(r => r.cycleNumber === c);
    if (cr.length === 0) continue;
    const avgDiv = cr.reduce((s, r) => s + r.after.diversityScore, 0) / cr.length;
    const avgDup = cr.reduce((s, r) => s + r.after.exactDuplication.duplicationRate, 0) / cr.length;
    const avg4g = cr.reduce((s, r) => s + r.after.fourgrams.repetitionRate, 0) / cr.length;
    const avgHook = cr.reduce((s, r) => s + r.after.hooks.hookRepetitionRate, 0) / cr.length;
    const imp = cr.filter(r => r.improved).length;
    lines.push(
      `| ${c} | ${avgDiv.toFixed(3)} | ${(avgDup * 100).toFixed(1)}% | ${(avg4g * 100).toFixed(1)}% | ${(avgHook * 100).toFixed(1)}% | ${imp}/${cr.length} |`,
    );
  }
  lines.push("");

  const reportPath = path.join(reportsDir, "p3_repetition_report.md");
  fs.writeFileSync(reportPath, lines.join("\n"), "utf-8");
  console.log(`\n  📄 Report written to: ${reportPath}`);
}

// =============================================================================
// RUN
// =============================================================================

runOptimizer();
