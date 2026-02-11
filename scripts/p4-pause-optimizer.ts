#!/usr/bin/env npx tsx
/**
 * =============================================================================
 * Agent P4: Silence & Pause Placement — 30-Cycle Runner
 * =============================================================================
 *
 * Runs 30 optimization cycles across all 5 supported museums.
 * Each cycle:
 *   1) Builds a simulated tour with cognitive load profiles
 *   2) Identifies overload segments
 *   3) Places arc-aware pause directives
 *   4) Validates audio-only safety (no mid-sentence breaks)
 *   5) Renders an example tour with pause markers
 *
 * Run:   npx tsx scripts/p4-pause-optimizer.ts
 * Output: reports/p4_pause_report.md + console summary
 *
 * Hard Fail: pauses that break flow or occur mid-sentence.
 *
 * Supported museums: met, aic, smithsonian, louvre, rijksmuseum
 * =============================================================================
 */

import * as fs from "fs";
import * as path from "path";

import { MUSEUMS } from "../src/lib/museum-data";
import { TOUR_THEMES, determinePhase } from "../src/lib/planner/planner-themes";
import type { ExhibitData, TourTheme, NarrativePhase, PlannedStop } from "../src/lib/planner/planner-types";
import { selectOptimalStops, DEFAULT_RANKING_CONFIG } from "../src/lib/planner/stop-ranking";
import {
  placePauses,
  analyzePauses,
  validateAudioSafety,
  pauseConfigForCycle,
  renderTourWithPauses,
  formatPauseAnalysis,
  isSafePauseBoundary,
  isValidSpokenCue,
  detectOverloadSegments,
  type PauseConfig,
  type PauseAnalysis,
  type PauseCycleResult,
  DEFAULT_PAUSE_CONFIG,
} from "../src/lib/planner/pause-placement";

// =============================================================================
// SUPPORTED MUSEUMS
// =============================================================================

const SUPPORTED_MUSEUMS = ["met", "aic", "smithsonian", "louvre", "rijksmuseum"];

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
// NARRATIVE ROLE ASSIGNMENT
// =============================================================================

const PHASE_ROLE_MAP: Record<NarrativePhase, string> = {
  orientation: "orientation",
  rising: "deep-dive",
  climax: "emotional-peak",
  reflection: "synthesis",
};

const RHYTHM_MAP: Record<NarrativePhase, string> = {
  orientation: "standard",
  rising: "standard",
  climax: "immersive",
  reflection: "standard",
};

// =============================================================================
// SIMULATED TOUR GENERATION
// =============================================================================

/**
 * Build a simulated tour with all the fields the pause engine needs.
 * Deterministic: uses exhibit data and stop ordering only.
 */
function buildSimulatedTour(
  exhibits: ExhibitData[],
  theme: TourTheme,
  targetStops: number,
): PlannedStop[] {
  const selection = selectOptimalStops(exhibits, theme, targetStops, DEFAULT_RANKING_CONFIG);
  const selectedExhibits = selection.selected;
  const totalStops = selectedExhibits.length;
  const stops: PlannedStop[] = [];

  for (let i = 0; i < totalStops; i++) {
    const exhibit = selectedExhibits[i];
    const phase = determinePhase(i, totalStops);
    const role = PHASE_ROLE_MAP[phase] || "deep-dive";
    const rhythm = RHYTHM_MAP[phase] || "standard";

    // Compute a realistic concept density from exhibit data
    const descLen = (exhibit.description || "").length;
    const sigLen = (exhibit.significance || "").length;
    const baseDensity = Math.max(1, Math.min(5,
      Math.round(1 + (descLen / 100) + (sigLen / 150) +
        (role === "deep-dive" ? 1 : 0) +
        (role === "emotional-peak" ? 0.5 : 0) +
        (role === "orientation" ? -0.5 : 0)),
    ));

    stops.push({
      order: i + 1,
      phase,
      exhibit,
      narrativeRole: role as any,
      narrativeRoleExplanation: `Phase ${phase} assignment`,
      transitionFromPrevious: i > 0
        ? "Let that settle. Now something shifts."
        : undefined,
      transitionToNext: i < totalStops - 1
        ? "What's ahead asks for a different kind of attention."
        : undefined,
      emotionalTone: "contemplative",
      vividDetail: `Notice the way the surface catches the light here.`,
      humanConnection: `Someone made this knowing they'd never see who found it.`,
      meaningLayers: {
        surface: { text: "A first impression of form and presence.", durationSec: 20 },
        deeper: phase !== "orientation" ? {
          text: "Beneath the surface, layers of intention and emotion.",
          durationSec: 25,
          offerPhrase: "If you want to go deeper...",
        } : undefined,
        human: { text: "This connects to something universal in all of us.", durationSec: 15 },
        defaultLayers: [1, 3],
        recommendation: "surface-human",
      },
      guideIntuition: { skipAllowed: false, intuitionType: "essential" },
      environment: {
        crowdLevel: "moderate", noiseLevel: "quiet", lighting: "normal",
        fatigueLevel: "engaged", timePressure: "normal", signalSource: "default",
      },
      storyThreadLinks: [],
      sensoryCue: { channel: "visual", spokenCue: "Feel the weight of this moment.", narrativePurpose: "grounding" },
      emotionalIntent: phase === "climax" ? "awe" : phase === "reflection" ? "reflection" : "curiosity",
      rhythmProfile: rhythm as any,
      memoryAnchor: { anchor: "This is a conversation frozen in time." },
      existentialContext: { whyStillMatters: "Because the question it asks hasn't been answered yet." },
      temporalModulation: { scale: "compress", spokenCue: "Centuries converge here.", timeSpan: "centuries" },
      personalization: { adaptations: [], allowExplicitQuestion: false },
      visitorMirroring: { context: "solo", spokenCue: "Just you and this.", framingStyle: "quiet" },
      spatialNarrative: { cues: ["threshold"], spokenIntegration: "Notice the space.", narrativePurpose: "grounding" },
      guideConfidence: { confidenceLevel: "confident", toneMarker: "warm", calibrationReason: "well-sourced" },
      tourAct: (phase === "orientation" || phase === "rising" ? 1 : phase === "climax" ? 2 : 3) as any,
      cognitiveLoadProfile: {
        conceptDensity: baseDensity,
        adjustments: baseDensity >= 4 ? ["reduce-terminology", "increase-metaphor"] : [],
        densityReason: baseDensity >= 4
          ? "Dense interpretive content requires simplification."
          : baseDensity >= 3
            ? "Moderate complexity — metaphor helps."
            : "Light, experiential content.",
        metaphorSuggestion: baseDensity >= 3
          ? "Think of this as a letter from the past."
          : undefined,
      },
      durationMin: rhythm === "immersive" ? 4 : rhythm === "quick-hit" ? 2 : 3,
      provenance: { type: "museum-verified" as any, confidence: "high" as any, sources: [] },
    } as PlannedStop);
  }

  return stops;
}

// =============================================================================
// DETERMINISM VERIFICATION
// =============================================================================

function verifyDeterminism(
  exhibits: ExhibitData[],
  theme: TourTheme,
  config: PauseConfig,
): boolean {
  const tour1 = buildSimulatedTour(exhibits, theme, 8);
  const tour2 = buildSimulatedTour(exhibits, theme, 8);

  placePauses(tour1, config);
  placePauses(tour2, config);

  // Compare pause directives
  for (let i = 0; i < tour1.length; i++) {
    const d1 = tour1[i].pauseDirectives || [];
    const d2 = tour2[i].pauseDirectives || [];
    if (d1.length !== d2.length) return false;
    for (let j = 0; j < d1.length; j++) {
      if (d1[j].kind !== d2[j].kind) return false;
      if (d1[j].placement !== d2[j].placement) return false;
      if (d1[j].durationSec !== d2[j].durationSec) return false;
      if (d1[j].spokenCue !== d2[j].spokenCue) return false;
    }
  }
  return true;
}

// =============================================================================
// MAIN: 30-CYCLE OPTIMIZER
// =============================================================================

function runOptimizer() {
  console.log("╔══════════════════════════════════════════════════════════════╗");
  console.log("║  Agent P4: Silence & Pause Placement — 30 Cycles          ║");
  console.log("╚══════════════════════════════════════════════════════════════╝\n");

  const theme = TOUR_THEMES["human-condition"];
  const allResults: PauseCycleResult[] = [];

  const museumAgg: Record<string, {
    name: string;
    firstBefore: PauseAnalysis | null;
    lastAfter: PauseAnalysis | null;
    totalImproved: number;
    totalCycles: number;
    exampleTour: string | null;
  }> = {};

  let determinismPassed = true;
  let midSentenceViolations = 0;

  for (let cycle = 1; cycle <= 30; cycle++) {
    const config = pauseConfigForCycle(cycle);

    for (const museumId of SUPPORTED_MUSEUMS) {
      const museum = MUSEUMS[museumId];
      if (!museum) continue;

      const exhibits = generateExhibitPool(museumId);
      if (exhibits.length < 3) continue;

      // ── DETERMINISM CHECK (cycle 1 only) ────────────────────────────
      if (cycle === 1) {
        if (!verifyDeterminism(exhibits, theme, config)) {
          console.error(`  ❌ HARD FAIL: Non-deterministic output for ${museum.name}`);
          determinismPassed = false;
        }
      }

      // ── Build tour ──────────────────────────────────────────────────
      const tour = buildSimulatedTour(exhibits, theme, 8);

      // ── BEFORE: Analyze without pauses ──────────────────────────────
      const analysisBefore = analyzePauses(tour);

      // ── PLACE PAUSES ────────────────────────────────────────────────
      const analysisAfter = placePauses(tour, config);

      // ── Audio safety check ──────────────────────────────────────────
      const audioCheck = validateAudioSafety(tour);
      if (audioCheck.violations > 0) {
        midSentenceViolations += audioCheck.violations;
      }

      const result: PauseCycleResult = {
        cycleNumber: cycle,
        museumId,
        museumName: museum.name,
        stopCount: tour.length,
        analysisBefore,
        analysisAfter,
        qualityDelta: analysisAfter.qualityScore - analysisBefore.qualityScore,
        improved: analysisAfter.qualityScore > analysisBefore.qualityScore,
      };
      allResults.push(result);

      // Track aggregates
      if (!museumAgg[museumId]) {
        museumAgg[museumId] = {
          name: museum.name,
          firstBefore: analysisBefore,
          lastAfter: analysisAfter,
          totalImproved: 0,
          totalCycles: 0,
          exampleTour: null,
        };
      }
      const agg = museumAgg[museumId];
      agg.lastAfter = analysisAfter;
      agg.totalCycles++;
      if (result.improved) agg.totalImproved++;

      // Capture example tour on the final cycle
      if (cycle === 30) {
        agg.exampleTour = renderTourWithPauses(tour);
      }
    }

    if (cycle % 5 === 0 || cycle === 1 || cycle === 30) {
      const cr = allResults.filter(r => r.cycleNumber === cycle);
      const avgQuality = cr.reduce((s, r) => s + r.analysisAfter.qualityScore, 0) / cr.length;
      const avgPauses = cr.reduce((s, r) => s + r.analysisAfter.totalPauses, 0) / cr.length;
      const avgDuration = cr.reduce((s, r) => s + r.analysisAfter.totalDurationSec, 0) / cr.length;
      const improved = cr.filter(r => r.improved).length;
      console.log(
        `  Cycle ${String(cycle).padStart(2)}: ` +
        `quality ${avgQuality.toFixed(3)} | ` +
        `pauses ${avgPauses.toFixed(1)} | ` +
        `duration ${avgDuration.toFixed(1)}s | ` +
        `${improved}/${cr.length} improved`,
      );
    }
  }

  // ═══════════════════════════════════════════════════════════════════════
  // HARD FAIL CHECK
  // ═══════════════════════════════════════════════════════════════════════
  console.log("\n═══════════════════════════════════════════════════════════════");
  console.log("  HARD FAIL CHECK: pauses that break flow or occur mid-sentence");
  console.log("═══════════════════════════════════════════════════════════════");
  if (midSentenceViolations === 0 && determinismPassed) {
    console.log("  ✅ PASS — zero mid-sentence breaks, all pauses at natural boundaries");
    console.log("  ✅ PASS — deterministic output across repeated runs");
  } else {
    if (midSentenceViolations > 0) {
      console.log(`  ❌ FAIL — ${midSentenceViolations} mid-sentence break(s) detected`);
    }
    if (!determinismPassed) {
      console.log("  ❌ FAIL — non-deterministic output detected");
    }
  }

  // ═══════════════════════════════════════════════════════════════════════
  // GENERATE REPORT
  // ═══════════════════════════════════════════════════════════════════════
  generateReport(allResults, museumAgg, determinismPassed, midSentenceViolations);

  // Summary
  console.log("\n═══════════════════════════════════════════════════════════════");
  console.log("  GLOBAL SUMMARY");
  console.log("═══════════════════════════════════════════════════════════════");
  for (const [_id, agg] of Object.entries(museumAgg)) {
    const after = agg.lastAfter;
    if (!after) continue;
    console.log(
      `  ${agg.name}: ${after.totalPauses} pauses | ${after.totalDurationSec.toFixed(1)}s | ` +
      `quality ${after.qualityScore.toFixed(3)} | ` +
      `overloads ${after.overloadedStops} | ` +
      `${agg.totalImproved}/${agg.totalCycles} cycles improved`,
    );
  }
}

// =============================================================================
// REPORT GENERATION
// =============================================================================

function generateReport(
  results: PauseCycleResult[],
  museumAgg: Record<string, any>,
  determinismPassed: boolean,
  midSentenceViolations: number,
) {
  const reportsDir = path.join(process.cwd(), "reports");
  if (!fs.existsSync(reportsDir)) fs.mkdirSync(reportsDir, { recursive: true });

  const lines: string[] = [];
  lines.push("# Agent P4: Silence & Pause Placement — Optimization Report");
  lines.push("");
  lines.push(`Generated: ${new Date().toISOString()}`);
  lines.push(`Cycles: 30 | Museums: ${SUPPORTED_MUSEUMS.length}`);
  lines.push("");

  // Hard Fail
  lines.push("## Hard Fail Compliance");
  lines.push("");
  if (midSentenceViolations === 0 && determinismPassed) {
    lines.push("**✅ PASS** — Zero pauses break flow or occur mid-sentence.");
    lines.push("- All spoken cues end with sentence-terminal punctuation (. ! ?)");
    lines.push("- All spoken cues are ≤ 6 words");
    lines.push("- All pause placements land at natural sentence boundaries");
    lines.push("- Output is fully deterministic across repeated runs");
  } else {
    lines.push(`**❌ FAIL** — ${midSentenceViolations} mid-sentence break(s) detected.`);
  }
  lines.push("");

  // Schema changes
  lines.push("## Narration Plan Schema Changes");
  lines.push("");
  lines.push("### New type: `PauseDirective` (added to `PlannedStop`)");
  lines.push("");
  lines.push("```typescript");
  lines.push("interface PauseDirective {");
  lines.push("  kind: \"micro\" | \"structural\" | \"reflective\" | \"overload\";");
  lines.push("  placement: \"after-orientation\" | \"before-reveal\" | \"after-climax\"");
  lines.push("           | \"after-dense-segment\" | \"between-layers\" | \"before-transition\";");
  lines.push("  durationSec: number;      // 0.5–3.5s depending on kind");
  lines.push("  spokenCue?: string;       // ≤ 6 words, ends with . ! ?");
  lines.push("  audioSafe: boolean;       // validated at natural sentence boundary");
  lines.push("  reason: string;           // internal, not visitor-facing");
  lines.push("}");
  lines.push("```");
  lines.push("");
  lines.push("### Addition to `PlannedStop`");
  lines.push("");
  lines.push("```typescript");
  lines.push("interface PlannedStop {");
  lines.push("  // ... existing fields ...");
  lines.push("  pauseDirectives?: PauseDirective[];  // NEW — Agent P4");
  lines.push("}");
  lines.push("```");
  lines.push("");

  // Pause kinds
  lines.push("## Pause Kinds & Durations");
  lines.push("");
  lines.push("| Kind | Duration | Placement | Purpose |");
  lines.push("|------|----------|-----------|---------|");
  lines.push("| `micro` | 0.5–1.0s | after-orientation, between-layers | Brief attention reset |");
  lines.push("| `structural` | 1.0–2.0s | before-reveal, before-transition | Section boundary marker |");
  lines.push("| `reflective` | 2.0–3.5s | after-climax | Let meaning sink in |");
  lines.push("| `overload` | 1.5–2.5s | after-dense-segment | Cognitive relief |");
  lines.push("");

  // Per-museum results
  lines.push("## Per-Museum Results");
  lines.push("");

  for (const [museumId, agg] of Object.entries(museumAgg)) {
    const after = agg.lastAfter as PauseAnalysis;
    if (!after) continue;

    lines.push(`### ${agg.name}`);
    lines.push("");
    lines.push("| Metric | Value |");
    lines.push("|--------|-------|");
    lines.push(`| Total pauses | ${after.totalPauses} |`);
    lines.push(`| Total duration | ${after.totalDurationSec.toFixed(1)}s |`);
    lines.push(`| Micro | ${after.byKind.micro} |`);
    lines.push(`| Structural | ${after.byKind.structural} |`);
    lines.push(`| Reflective | ${after.byKind.reflective} |`);
    lines.push(`| Overload | ${after.byKind.overload} |`);
    lines.push(`| Overloaded stops | ${after.overloadedStops} |`);
    lines.push(`| Audio safety violations | ${after.audioSafetyViolations} |`);
    lines.push(`| Quality score | ${after.qualityScore.toFixed(3)} |`);
    lines.push(`| Cycles improved | ${agg.totalImproved}/${agg.totalCycles} |`);
    lines.push("");
  }

  // Example tour with pause markers
  lines.push("## Example Tour with Pause Markers");
  lines.push("");
  lines.push("The following transcript shows how pauses appear in the narration plan.");
  lines.push("`⏸ [PAUSE: kind, duration, placement]` markers indicate where audio");
  lines.push("renderers insert literal silence. Spoken cues (if present) are the");
  lines.push("last words before silence begins.");
  lines.push("");

  // Pick one museum's example
  const exampleMuseumId = "met";
  const exampleAgg = museumAgg[exampleMuseumId];
  if (exampleAgg?.exampleTour) {
    lines.push(`### ${exampleAgg.name}`);
    lines.push("");
    lines.push("```");
    lines.push(exampleAgg.exampleTour);
    lines.push("```");
    lines.push("");
  }

  // UX validation note
  lines.push("## UX Validation Note");
  lines.push("");
  lines.push("### Audio-Only Mode Compliance");
  lines.push("");
  lines.push("All pause directives are validated for audio-only rendering:");
  lines.push("");
  lines.push("1. **Sentence-boundary safety**: Every pause lands after a complete sentence");
  lines.push("   (period, exclamation mark, or question mark). The `isSafePauseBoundary()`");
  lines.push("   function enforces this by rejecting placements after commas, conjunctions,");
  lines.push("   prepositions, determiners, linking verbs, em dashes, or ellipses.");
  lines.push("");
  lines.push("2. **Spoken cue validation**: Every cue that precedes a pause is ≤ 6 words");
  lines.push("   and ends with sentence-terminal punctuation. This ensures the listener");
  lines.push("   hears a complete thought before silence.");
  lines.push("");
  lines.push("3. **Duration calibration**: Pause durations are tuned for audio perception:");
  lines.push("   - Micro (0.5–1.0s): barely perceptible, signals a breath");
  lines.push("   - Structural (1.0–2.0s): clearly signals a section change");
  lines.push("   - Reflective (2.0–3.5s): invites processing, never so long it feels like a glitch");
  lines.push("   - Overload (1.5–2.5s): relief after dense content, with a spoken \"exhale\" cue");
  lines.push("");
  lines.push("4. **No dead-air ambiguity**: Every pause ≥ 1.5s includes an optional spoken cue");
  lines.push("   (e.g., \"Let that land.\" or \"Breathe.\") so the listener knows the silence is");
  lines.push("   intentional, not a playback error. This is critical for audio-only tours where");
  lines.push("   the visitor cannot see visual cues.");
  lines.push("");
  lines.push("5. **Budget cap**: Total pause duration per tour is capped at 25–28s across");
  lines.push("   8–10 stops, preventing pauses from dominating the experience.");
  lines.push("");

  // Overload detection
  lines.push("## Overload Detection");
  lines.push("");
  lines.push("Cognitive overload is detected via a rolling 3-stop window of concept density:");
  lines.push("");
  lines.push("```");
  lines.push("cumulativeDensity = density[i] + density[i-1] + density[i-2]");
  lines.push("isOverloaded = cumulativeDensity >= threshold");
  lines.push("```");
  lines.push("");
  lines.push("| Phase | Cycles | Overload Threshold |");
  lines.push("|-------|--------|--------------------|");
  lines.push("| 1: Conservative | 1–10 | 10→9 |");
  lines.push("| 2: Moderate | 11–20 | 9→8 |");
  lines.push("| 3: Aggressive | 21–30 | 8→7 |");
  lines.push("");

  // Cycle progress
  lines.push("## Cycle Progress");
  lines.push("");
  lines.push("| Cycle | Quality | Pauses | Duration | Overloads | Improved |");
  lines.push("|-------|---------|--------|----------|-----------|----------|");
  for (let c = 1; c <= 30; c++) {
    const cr = results.filter(r => r.cycleNumber === c);
    if (cr.length === 0) continue;
    const avgQ = cr.reduce((s, r) => s + r.analysisAfter.qualityScore, 0) / cr.length;
    const avgP = cr.reduce((s, r) => s + r.analysisAfter.totalPauses, 0) / cr.length;
    const avgD = cr.reduce((s, r) => s + r.analysisAfter.totalDurationSec, 0) / cr.length;
    const avgO = cr.reduce((s, r) => s + r.analysisAfter.overloadedStops, 0) / cr.length;
    const imp = cr.filter(r => r.improved).length;
    lines.push(
      `| ${c} | ${avgQ.toFixed(3)} | ${avgP.toFixed(1)} | ${avgD.toFixed(1)}s | ${avgO.toFixed(1)} | ${imp}/${cr.length} |`,
    );
  }
  lines.push("");

  const reportPath = path.join(reportsDir, "p4_pause_report.md");
  fs.writeFileSync(reportPath, lines.join("\n"), "utf-8");
  console.log(`\n  📄 Report written to: ${reportPath}`);
}

// =============================================================================
// RUN
// =============================================================================

runOptimizer();
