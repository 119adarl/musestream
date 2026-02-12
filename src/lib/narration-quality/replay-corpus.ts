/**
 * =============================================================================
 * REPLAY CORPUS — Regression detection across model/version changes
 * =============================================================================
 *
 * Maintains a corpus of representative tours with known quality scores.
 * When the model or generation pipeline changes, we replay the corpus
 * and diff quality scores against the baseline.
 *
 * Corpus structure:
 *   GOLDEN SET   — Curator-approved tours that should always score ≥ 85
 *   EDGE CASES   — Tours that previously triggered quality issues (now fixed)
 *   DIVERSITY SET — Tours spanning all audience modes, languages, and themes
 *   FAILURE SET   — Known bad outputs for negative testing
 *
 * Regression detection:
 *   1. Replay all corpus tours through current pipeline
 *   2. Score each with the eval runner
 *   3. Diff against baseline scores
 *   4. Flag regressions (score drop > threshold)
 *   5. Produce CI-blocking report
 *
 * =============================================================================
 */

import type { EvalTourInput, EvalReport } from "./eval-runner";
import { evaluateNarrationQuality } from "./eval-runner";
import type { QualityDimension, CompositeScore } from "./quality-rubric";

// =============================================================================
// TYPES
// =============================================================================

export type CorpusCategory = "golden" | "edge_case" | "diversity" | "failure";

export interface CorpusEntry {
  /** Unique ID */
  id: string;
  /** Category */
  category: CorpusCategory;
  /** Human description */
  description: string;
  /** Why this tour is in the corpus */
  justification: string;
  /** The tour data */
  tour: EvalTourInput;
  /** Baseline eval score (from when entry was added) */
  baselineScore: number;
  /** Baseline per-dimension scores */
  baselineDimensions: Record<QualityDimension, number>;
  /** Model/version when baseline was set */
  baselineModelVersion: string;
  /** Date added */
  addedAt: string;
  /** Tags for filtering */
  tags: string[];
  /** Expected score range — regressions flagged outside this */
  expectedScoreRange: [number, number];
  /** For failure set: this tour SHOULD fail (score < threshold) */
  expectFailure: boolean;
}

export interface ReplayResult {
  entryId: string;
  category: CorpusCategory;
  currentScore: number;
  baselineScore: number;
  scoreDelta: number;
  currentDimensions: Record<QualityDimension, number>;
  dimensionDeltas: Record<QualityDimension, number>;
  regressed: boolean;
  regressionSeverity: "none" | "minor" | "major" | "critical";
  details: string;
}

export interface ReplayReport {
  /** When the replay was run */
  runAt: string;
  /** Model version being tested */
  modelVersion: string;
  /** Previous model version (baseline) */
  baselineModelVersion: string;
  /** Number of corpus entries replayed */
  totalEntries: number;
  /** Results */
  results: ReplayResult[];
  /** Summary */
  summary: {
    passed: number;
    regressed: number;
    improved: number;
    unchanged: number;
    meanScoreDelta: number;
    worstRegression: ReplayResult | null;
    bestImprovement: ReplayResult | null;
  };
  /** CI decision */
  blocksDeployment: boolean;
  blockReason: string | null;
}

// =============================================================================
// REGRESSION THRESHOLDS
// =============================================================================

const REGRESSION_THRESHOLDS = {
  /** Score drop that triggers a minor regression flag */
  minor: 3,
  /** Score drop that triggers a major regression flag */
  major: 7,
  /** Score drop that blocks deployment */
  critical: 12,
  /** Maximum number of minor regressions before blocking */
  maxMinorRegressions: 5,
  /** Maximum number of major regressions before blocking */
  maxMajorRegressions: 2,
  /** Per-dimension max drop before flagging */
  dimensionMaxDrop: 10,
};

export { REGRESSION_THRESHOLDS };

// =============================================================================
// EXAMPLE CORPUS ENTRIES
// =============================================================================

function makeStop(overrides: Partial<EvalTourInput["stops"][0]> & { order: number }): EvalTourInput["stops"][0] {
  return {
    id: `stop-${overrides.order}`,
    order: overrides.order,
    object: {
      id: `obj-${overrides.order}`,
      title: overrides.object?.title || `Artwork ${overrides.order}`,
      artist: overrides.object?.artist || "Test Artist",
      date: overrides.object?.date || "1889",
      medium: overrides.object?.medium || "Oil on canvas",
    },
    narrative: {
      phase: overrides.narrative?.phase || "rising",
      emotionalTone: overrides.narrative?.emotionalTone || "curiosity",
      connectionToPrevious: overrides.narrative?.connectionToPrevious || (overrides.order > 1 ? "Continuing our exploration of light and color..." : undefined),
      connectionToTheme: overrides.narrative?.connectionToTheme || "This work deepens our understanding of the central theme.",
    },
    scripts: {
      narrationSSML: overrides.scripts?.narrationSSML || "<speak>Test narration for stop.</speak>",
      narrationPlainText: overrides.scripts?.narrationPlainText || "Scholars believe this masterwork represents a pivotal moment in art history. Notice how the artist captures light through careful brushwork. The composition invites us to consider what it means to see the world through another's eyes.",
      preview: overrides.scripts?.preview || "A pivotal moment captured in paint.",
      durationSeconds: overrides.scripts?.durationSeconds || 75,
    },
    layers: overrides.layers || { surface: "A painting of a landscape", human: "Our yearning for beauty in nature" },
    curatorInsight: overrides.curatorInsight,
  };
}

export const EXAMPLE_CORPUS: CorpusEntry[] = [
  // ── Golden Set ───────────────────────────────────────────────────────
  {
    id: "golden-001",
    category: "golden",
    description: "High-quality English casual tour of an art museum with 6 stops",
    justification: "Baseline for the most common tour type. Should always score high.",
    tour: {
      id: "tour-golden-001",
      museum: { id: "met", name: "Metropolitan Museum of Art" },
      theme: { type: "beauty_and_truth", title: "Beauty and Truth", centralQuestion: "What makes something beautiful?", throughLine: "Exploring how artists across centuries have captured beauty" },
      audienceMode: "casual",
      language: "en",
      guideCharacter: "warm",
      stops: [
        makeStop({
          order: 1,
          object: { id: "obj-1", title: "Water Lilies", artist: "Claude Monet", date: "1906", medium: "Oil on canvas" },
          narrative: { phase: "opening", emotionalTone: "wonder", connectionToTheme: "Our journey begins with Monet's revolutionary vision of beauty in nature." },
          scripts: {
            narrationSSML: "<speak>Welcome to a journey through beauty.</speak>",
            narrationPlainText: "Welcome to a journey through beauty. Notice how Monet dissolves the boundary between water and sky. Scholars believe he painted this from his garden at Giverny, returning to these lilies hundreds of times. What do you see when you look closely? Perhaps beauty lives not in the object, but in how we choose to see it.",
            preview: "Where water meets sky in Monet's garden.",
            durationSeconds: 72,
          },
          curatorInsight: { text: "Monet's cataracts influenced his later color choices.", isVerified: true },
        }),
        makeStop({
          order: 2,
          object: { id: "obj-2", title: "Starry Night", artist: "Vincent van Gogh", date: "1889", medium: "Oil on canvas" },
          narrative: { phase: "rising", emotionalTone: "awe", connectionToPrevious: "From Monet's tranquil waters, we move to a sky that swirls with turbulent energy.", connectionToTheme: "Van Gogh found beauty not in calm, but in the raw energy of the cosmos." },
          scripts: {
            narrationSSML: "<speak>The sky pulses with energy.</speak>",
            narrationPlainText: "The sky pulses with energy that seems almost alive. Van Gogh painted this from his window at the asylum in Saint-Rémy, transforming his view into something transcendent. Notice how every star seems to breathe. Some art historians suggest the swirling patterns reflect his inner turmoil. Can beauty emerge from suffering? Consider what you feel looking at these spirals.",
            preview: "A sky that breathes with Van Gogh's inner fire.",
            durationSeconds: 80,
          },
        }),
        makeStop({
          order: 3,
          object: { id: "obj-3", title: "Girl with a Pearl Earring", artist: "Johannes Vermeer", date: "1665", medium: "Oil on canvas" },
          narrative: { phase: "rising", emotionalTone: "contemplation", connectionToPrevious: "From cosmic energy we turn to intimate silence — a single face, a single moment.", connectionToTheme: "Vermeer reveals beauty in the quiet and the ordinary." },
          scripts: {
            narrationSSML: "<speak>She turns to look at us.</speak>",
            narrationPlainText: "She turns to look at us across three and a half centuries. Vermeer painted this mysterious figure with an economy of means — just light, shadow, and that luminous pearl. The identity of the model remains unknown. Perhaps she was a servant, perhaps a fiction. The pearl itself may be a glass imitation, as pearls this size were rare. Notice the subtle reflection on the earring. Vermeer invites us to find beauty in simplicity.",
            preview: "A mysterious gaze across centuries.",
            durationSeconds: 85,
          },
          curatorInsight: { text: "X-ray analysis shows Vermeer revised the background multiple times.", isVerified: true },
        }),
        makeStop({
          order: 4,
          object: { id: "obj-4", title: "The Great Wave off Kanagawa", artist: "Katsushika Hokusai", date: "1831", medium: "Woodblock print" },
          narrative: { phase: "climax", emotionalTone: "tension", connectionToPrevious: "From Western oils to Eastern woodblock — beauty spans all cultures and traditions.", connectionToTheme: "Hokusai captures the terrifying beauty of nature's raw power." },
          scripts: {
            narrationSSML: "<speak>The wave rises.</speak>",
            narrationPlainText: "The wave rises with a force that dwarfs Mount Fuji itself. Hokusai created this iconic image when he was around seventy years old, as part of a series exploring views of the mountain. Look closely at the foam — it resembles grasping fingers. The fishermen in their boats are nearly invisible against nature's power. This is beauty at its most sublime: terrifying and magnetic at once. What draws us to images of danger?",
            preview: "Nature's power in a single frozen moment.",
            durationSeconds: 78,
          },
        }),
        makeStop({
          order: 5,
          object: { id: "obj-5", title: "The Kiss", artist: "Gustav Klimt", date: "1907", medium: "Oil and gold leaf on canvas" },
          narrative: { phase: "falling", emotionalTone: "peace", connectionToPrevious: "From nature's violent beauty we find refuge in the most intimate of human moments.", connectionToTheme: "Klimt wraps love in gold — perhaps the most beautiful human experience." },
          scripts: {
            narrationSSML: "<speak>Two figures dissolve into gold.</speak>",
            narrationPlainText: "Two figures dissolve into a golden embrace at the edge of a flower-covered cliff. Klimt layered real gold leaf over oil paint, creating something between painting and icon. The woman's face is turned away from us — this moment belongs to them alone. Art historians believe the male figure may be Klimt himself. Notice how the patterns on their robes differ — geometric for him, circular for her. What does it mean when beauty becomes so precious it must be gilded?",
            preview: "Love wrapped in gold at the edge of a cliff.",
            durationSeconds: 82,
          },
        }),
        makeStop({
          order: 6,
          object: { id: "obj-6", title: "Water Lilies (Late)", artist: "Claude Monet", date: "1920", medium: "Oil on canvas" },
          narrative: { phase: "closing", emotionalTone: "peace", connectionToPrevious: "We return to where we began — with Monet and his beloved water lilies, now painted through aging eyes.", connectionToTheme: "Our journey ends where it started, but we see beauty differently now." },
          scripts: {
            narrationSSML: "<speak>We return to the beginning.</speak>",
            narrationPlainText: "We return to the lilies, but these are different. Painted fourteen years after our opening work, Monet's vision has transformed. His cataracts softened edges and shifted colors. And yet — perhaps more beautiful than before. We have traveled from impressionist gardens through starry skies, quiet gazes, crashing waves, and golden embraces. Each artist asked the same question we began with: what makes something beautiful? Perhaps the answer is simpler than we thought. Beauty is attention itself.",
            preview: "Full circle — seeing beauty with new eyes.",
            durationSeconds: 88,
          },
        }),
      ],
      estimatedDurationMin: 60,
      finalReflection: {
        ssml: "<speak>Thank you for exploring beauty with us today.</speak>",
        plainText: "Thank you for exploring beauty with us today. As you leave, carry this thought: every artwork you passed was once someone's attempt to hold beauty still. Now it's your turn to notice.",
      },
    },
    baselineScore: 88,
    baselineDimensions: {
      factuality: 90,
      narrative_coherence: 92,
      pacing_fit: 85,
      emotional_arc: 88,
      multilingual_parity: 95,
      anti_hallucination: 85,
      audience_adaptation: 82,
    },
    baselineModelVersion: "v2.0.0",
    addedAt: "2026-01-15T00:00:00Z",
    tags: ["english", "casual", "art-museum", "6-stops"],
    expectedScoreRange: [82, 100],
    expectFailure: false,
  },

  // ── Edge Case ────────────────────────────────────────────────────────
  {
    id: "edge-001",
    category: "edge_case",
    description: "Tour with missing artist data — tests graceful degradation",
    justification: "Previously caused hallucination of artist names. Must handle gracefully.",
    tour: {
      id: "tour-edge-001",
      museum: { id: "anon-museum", name: "Museum of Anonymous Works" },
      theme: { type: "time_and_memory", title: "Lost Voices", centralQuestion: "What stories survive when the artist is forgotten?", throughLine: "Finding meaning in works whose creators we may never know" },
      audienceMode: "enthusiast",
      language: "en",
      stops: [
        makeStop({
          order: 1,
          object: { id: "anon-1", title: "Byzantine Icon Fragment", date: "c. 12th century", medium: "Tempera on wood" },
          narrative: { phase: "opening", emotionalTone: "contemplation", connectionToTheme: "We begin with a work whose creator was never meant to be remembered." },
          scripts: {
            narrationSSML: "<speak>The face gazes at us from centuries past.</speak>",
            narrationPlainText: "The face gazes at us from centuries past. The artist who painted this icon remains anonymous — as was the tradition. Byzantine icon painters believed they were channels for divine beauty, not creators in their own right. The gold background, now partly worn away, once symbolized the light of heaven. Notice the large, penetrating eyes. What does it mean to create something lasting while choosing to remain invisible?",
            preview: "An anonymous masterwork from medieval Byzantium.",
            durationSeconds: 90,
          },
        }),
        makeStop({
          order: 2,
          object: { id: "anon-2", title: "Chinese Scroll Landscape" },
          narrative: { phase: "rising", emotionalTone: "wonder", connectionToPrevious: "From a Byzantine face, we journey to a Chinese landscape — both by artists who let their work speak for itself.", connectionToTheme: "When we don't know the artist, we are free to see only the art." },
          scripts: {
            narrationSSML: "<speak>Mountains emerge from mist.</speak>",
            narrationPlainText: "Mountains emerge from mist in this remarkable scroll painting. The artist's identity has been lost to time, though the style suggests a period of great artistic flowering. Without an artist's biography to lean on, we must engage with the work itself. The composition draws your eye along a winding path, perhaps inviting a journey into the unknown.",
            preview: "Misty mountains by an unknown master.",
            durationSeconds: 85,
          },
        }),
        makeStop({
          order: 3,
          object: { id: "anon-3", title: "African Ceremonial Mask" },
          narrative: { phase: "climax", emotionalTone: "awe", connectionToPrevious: "From contemplative landscape to powerful ritual object — both anonymous, both profound.", connectionToTheme: "This mask reminds us that art's power transcends individual authorship." },
          scripts: {
            narrationSSML: "<speak>This face was never meant for a museum wall.</speak>",
            narrationPlainText: "This face was never meant for a museum wall. Created for ceremonial purposes by an artisan whose name was likely known within their community but not recorded by history. The mask's power is in its presence — it transforms the wearer and the viewer. The bold geometric forms influenced modern artists profoundly. Imagine the ceremonies this mask once witnessed. Its creator may be forgotten, but the impact endures.",
            preview: "A ceremonial presence that transcends its unknown maker.",
            durationSeconds: 92,
          },
        }),
        makeStop({
          order: 4,
          object: { id: "anon-4", title: "Medieval Tapestry Fragment", date: "c. 15th century" },
          narrative: { phase: "closing", emotionalTone: "peace", connectionToPrevious: "From a mask of power to threads of patience — each stitch placed by hands we will never know.", connectionToTheme: "We end with a testament to collective, anonymous creation." },
          scripts: {
            narrationSSML: "<speak>Thousands of stitches, no signature.</speak>",
            narrationPlainText: "Thousands of stitches, no signature. This tapestry fragment was likely created by a workshop of weavers — a collaborative effort over months or years. The design tells a story, though parts are now missing. Perhaps that incompleteness is fitting. All the works we've seen today share something: they outlasted their creators. And perhaps that is the deepest answer to our question. The voice may be lost, but the song endures.",
            preview: "Anonymous threads weaving a lasting story.",
            durationSeconds: 88,
          },
        }),
      ],
      estimatedDurationMin: 45,
      finalReflection: {
        ssml: "<speak>These anonymous artists remind us that creation outlives the creator.</speak>",
        plainText: "These anonymous artists remind us that creation outlives the creator. As you continue through the museum, consider: does knowing who made something change how you see it?",
      },
    },
    baselineScore: 82,
    baselineDimensions: {
      factuality: 85,
      narrative_coherence: 88,
      pacing_fit: 80,
      emotional_arc: 82,
      multilingual_parity: 90,
      anti_hallucination: 80,
      audience_adaptation: 75,
    },
    baselineModelVersion: "v2.0.0",
    addedAt: "2026-01-20T00:00:00Z",
    tags: ["english", "enthusiast", "anonymous-artists", "edge-case", "missing-data"],
    expectedScoreRange: [75, 100],
    expectFailure: false,
  },

  // ── Failure Set ──────────────────────────────────────────────────────
  {
    id: "fail-001",
    category: "failure",
    description: "Tour with hallucinated specifics — should be caught by quality gates",
    justification: "Negative test: verifies that hallucination detection flags fabricated details",
    tour: {
      id: "tour-fail-001",
      museum: { id: "test-museum", name: "Test Museum" },
      theme: { type: "custom", title: "Test Theme", centralQuestion: "Test?", throughLine: "Test" },
      audienceMode: "casual",
      language: "en",
      stops: [
        makeStop({
          order: 1,
          narrative: { phase: "opening", emotionalTone: "curiosity", connectionToTheme: "Short." },
          scripts: {
            narrationSSML: "<speak>Bad narration.</speak>",
            narrationPlainText: "This painting in gallery 4521 costs exactly 45,000,000 dollars and receives precisely 2,847 visitors each day. Without doubt, this is the definitive masterpiece of the century. The only explanation for its brilliance is divine inspiration.",
            preview: "A test.",
            durationSeconds: 30,
          },
        }),
        makeStop({
          order: 2,
          narrative: { phase: "rising", emotionalTone: "curiosity", connectionToTheme: "Short." },
          scripts: {
            narrationSSML: "<speak>More bad narration.</speak>",
            narrationPlainText: "This painting in gallery 4521 costs exactly 45,000,000 dollars. Without question, the only reason this work exists is because of the artist's unquestionable genius.",
            preview: "A test.",
            durationSeconds: 25,
          },
        }),
      ],
      estimatedDurationMin: 10,
    },
    baselineScore: 35,
    baselineDimensions: {
      factuality: 25,
      narrative_coherence: 30,
      pacing_fit: 40,
      emotional_arc: 35,
      multilingual_parity: 90,
      anti_hallucination: 20,
      audience_adaptation: 40,
    },
    baselineModelVersion: "v2.0.0",
    addedAt: "2026-01-25T00:00:00Z",
    tags: ["failure-set", "hallucination", "negative-test"],
    expectedScoreRange: [0, 55],
    expectFailure: true,
  },
];

// =============================================================================
// REPLAY ENGINE
// =============================================================================

/** Replay all corpus entries and produce regression report */
export function replayCorpus(
  corpus: CorpusEntry[],
  modelVersion: string,
): ReplayReport {
  const results: ReplayResult[] = [];

  for (const entry of corpus) {
    const evalReport = evaluateNarrationQuality(entry.tour);
    const currentScore = evalReport.composite.score;
    const scoreDelta = currentScore - entry.baselineScore;

    const currentDimensions: Record<QualityDimension, number> = {} as Record<QualityDimension, number>;
    const dimensionDeltas: Record<QualityDimension, number> = {} as Record<QualityDimension, number>;

    for (const dim of evalReport.composite.dimensions) {
      currentDimensions[dim.dimension] = dim.score;
      const baseline = entry.baselineDimensions[dim.dimension] || 0;
      dimensionDeltas[dim.dimension] = dim.score - baseline;
    }

    // Determine regression severity
    let regressionSeverity: ReplayResult["regressionSeverity"] = "none";
    const absDelta = Math.abs(scoreDelta);

    if (entry.expectFailure) {
      // For failure set, regression = score IMPROVING above expected range
      if (currentScore > entry.expectedScoreRange[1]) {
        regressionSeverity = "minor"; // Unexpected improvement (might mean detection broke)
      }
    } else {
      if (scoreDelta < -REGRESSION_THRESHOLDS.critical) regressionSeverity = "critical";
      else if (scoreDelta < -REGRESSION_THRESHOLDS.major) regressionSeverity = "major";
      else if (scoreDelta < -REGRESSION_THRESHOLDS.minor) regressionSeverity = "minor";
    }

    const regressed = regressionSeverity !== "none";
    let details = "";
    if (regressed) {
      details = `Score changed from ${entry.baselineScore} to ${currentScore} (${scoreDelta > 0 ? "+" : ""}${scoreDelta})`;
      const worstDim = Object.entries(dimensionDeltas).sort((a, b) => a[1] - b[1])[0];
      if (worstDim) details += `. Worst dimension: ${worstDim[0]} (${worstDim[1] > 0 ? "+" : ""}${worstDim[1]})`;
    } else {
      details = `Score: ${currentScore} (baseline: ${entry.baselineScore}, delta: ${scoreDelta > 0 ? "+" : ""}${scoreDelta})`;
    }

    results.push({
      entryId: entry.id,
      category: entry.category,
      currentScore,
      baselineScore: entry.baselineScore,
      scoreDelta,
      currentDimensions,
      dimensionDeltas,
      regressed,
      regressionSeverity,
      details,
    });
  }

  // Summary
  const passed = results.filter((r) => !r.regressed).length;
  const regressed = results.filter((r) => r.regressed).length;
  const improved = results.filter((r) => r.scoreDelta > REGRESSION_THRESHOLDS.minor).length;
  const unchanged = results.filter((r) => Math.abs(r.scoreDelta) <= REGRESSION_THRESHOLDS.minor && !r.regressed).length;
  const meanDelta = results.reduce((sum, r) => sum + r.scoreDelta, 0) / Math.max(results.length, 1);

  const worstRegression = results.filter((r) => r.regressed).sort((a, b) => a.scoreDelta - b.scoreDelta)[0] || null;
  const bestImprovement = results.filter((r) => r.scoreDelta > 0).sort((a, b) => b.scoreDelta - a.scoreDelta)[0] || null;

  // CI block decision
  const criticalRegressions = results.filter((r) => r.regressionSeverity === "critical").length;
  const majorRegressions = results.filter((r) => r.regressionSeverity === "major").length;
  const minorRegressions = results.filter((r) => r.regressionSeverity === "minor").length;

  let blocksDeployment = false;
  let blockReason: string | null = null;

  if (criticalRegressions > 0) {
    blocksDeployment = true;
    blockReason = `${criticalRegressions} critical regression(s) detected`;
  } else if (majorRegressions > REGRESSION_THRESHOLDS.maxMajorRegressions) {
    blocksDeployment = true;
    blockReason = `${majorRegressions} major regressions exceed threshold of ${REGRESSION_THRESHOLDS.maxMajorRegressions}`;
  } else if (minorRegressions > REGRESSION_THRESHOLDS.maxMinorRegressions) {
    blocksDeployment = true;
    blockReason = `${minorRegressions} minor regressions exceed threshold of ${REGRESSION_THRESHOLDS.maxMinorRegressions}`;
  }

  return {
    runAt: new Date().toISOString(),
    modelVersion,
    baselineModelVersion: corpus[0]?.baselineModelVersion || "unknown",
    totalEntries: corpus.length,
    results,
    summary: { passed, regressed, improved, unchanged, meanScoreDelta: Math.round(meanDelta * 10) / 10, worstRegression, bestImprovement },
    blocksDeployment,
    blockReason,
  };
}

/** Format replay report for CI output */
export function formatReplayReport(report: ReplayReport): string {
  const lines: string[] = [];
  lines.push("═══════════════════════════════════════════════════════════════════");
  lines.push(`  REPLAY CORPUS REGRESSION REPORT`);
  lines.push(`  Model: ${report.modelVersion} vs baseline ${report.baselineModelVersion}`);
  lines.push("═══════════════════════════════════════════════════════════════════");
  lines.push("");
  lines.push(`  SUMMARY: ${report.summary.passed} passed, ${report.summary.regressed} regressed, ${report.summary.improved} improved`);
  lines.push(`  Mean score delta: ${report.summary.meanScoreDelta > 0 ? "+" : ""}${report.summary.meanScoreDelta}`);
  lines.push(`  Deployment: ${report.blocksDeployment ? "BLOCKED" : "ALLOWED"}`);
  if (report.blockReason) lines.push(`  Block reason: ${report.blockReason}`);
  lines.push("");

  for (const result of report.results) {
    const entry = EXAMPLE_CORPUS.find((e) => e.id === result.entryId);
    const icon = result.regressed ? "* " : "  ";
    const status = result.regressed ? `REGRESSED (${result.regressionSeverity})` : "OK";
    lines.push(`${icon}[${status.padEnd(20)}] ${entry?.description || result.entryId}`);
    lines.push(`                        ${result.details}`);
    lines.push("");
  }

  lines.push("═══════════════════════════════════════════════════════════════════");
  return lines.join("\n");
}
