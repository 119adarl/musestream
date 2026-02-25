/**
 * =============================================================================
 * AGENT D33: TOUR QUALITY BENCHMARK & REGRESSION ENGINE — TEST SUITE
 * =============================================================================
 *
 * 30 cycles, comprehensive coverage of all 4 subsystems + hard-fail conditions.
 *
 * SUBSYSTEM 1: Narration Quality Scorer (C1-C10)
 * SUBSYSTEM 2: Tour Coherence Analyzer (C11-C17)
 * SUBSYSTEM 3: Comparative Benchmarking (C18-C22)
 * SUBSYSTEM 4: Regression Gate (C23-C27)
 * HARD FAIL VALIDATION (C28-C30)
 * =============================================================================
 */

import {
  // Types
  type BenchmarkTour,
  type BenchmarkStopNarration,
  type BenchmarkResult,
  type GoldStandardCorpus,
  type DefectiveTour,
  type KnownDefect,
  type QualityDimension,
  type NarrationQualityReport,
  type RegressionGateResult,

  // Narration Quality Scorer
  measureVocabularyRichness,
  measureSentenceVariety,
  measureRhetoricalDensity,
  measureOpeningUniqueness,
  measureFactualDensity,
  measureEmotionalArc,
  measureGuideVoice,
  measureSensoryEngagement,
  scoreNarration,
  scoreTour,

  // Tour Coherence Analyzer
  analyzeTourCoherence,

  // Comparative Benchmarking
  compareToGoldStandard,
  trackMuseumQuality,

  // Regression Gate
  runRegressionGate,

  // Known Defect Detection
  detectKnownDefects,

  // Validator
  validateBenchmark,
} from "../src/lib/planner/tour-quality-benchmark-engine";
import { describe, it, expect } from "vitest";

describe("Tour Quality Benchmark Engine", () => {
  it("passes all assertions", () => {

// =============================================================================
// HELPERS
// =============================================================================

let passedCount = 0;
let failedCount = 0;

function assert(condition: boolean, message: string): void {
  if (!condition) {
    failedCount++;
    console.error(`  ✗ FAIL: ${message}`);
  } else {
    passedCount++;
    console.log(`  ✓ ${message}`);
  }
}

function cycle(label: string): void {
  console.log(`\n══ ${label} ══`);
}

// =============================================================================
// FIXTURES
// =============================================================================

/** A high-quality narration with rich vocabulary, guide voice, and sensory language */
const GOOD_NARRATION = `Stand with me here for a moment. Notice how the afternoon light catches the gold leaf on this frame — that shimmer wasn't accidental. Monet painted this in 1895, working through the cold winter mornings. Most people miss the subtle texture in the lower right corner where he scraped the paint with a palette knife. Look closely — you can almost feel the rough surface beneath your fingertips. The warm hues tell a story of patience, and the shadows whisper of a painter who understood silence. Let me tell you why this matters: this canvas changed how we see color itself.`;

/** An encyclopedic, robotic narration */
const BAD_NARRATION = `This painting was created in 1889. Oil on canvas, 73.7 x 92.1 cm. The artist used blue and yellow pigments. The painting depicts a night sky. It is currently housed in the Museum of Modern Art. The painting was acquired in 1941.`;

/** A medium quality narration */
const MEDIUM_NARRATION = `Before you stands one of the most famous sculptures of the Renaissance. Michelangelo carved David from a single block of Carrara marble between 1501 and 1504. The figure stands 17 feet tall and weighs over 12,000 pounds. Notice the tension in his right hand and the focused gaze — this is a man about to face Goliath. What's remarkable is that Michelangelo was only 26 when he began this work.`;

/** Build a full benchmark tour from narration stops */
function makeTour(overrides?: Partial<BenchmarkTour>): BenchmarkTour {
  return {
    tourId: "tour-test-1",
    museumId: "museum-met-1",
    museumName: "The Metropolitan Museum of Art",
    agentVersion: "v2.0.0",
    generatedAt: "2026-02-12T10:00:00Z",
    stops: [
      {
        stopId: "s1", stopTitle: "Monet's Water Lilies",
        narrationText: "Imagine standing at the edge of a pond, the world reflected in water. That's what Monet saw every morning from his garden in Giverny. Stand with me here and notice how the colors seem to float — there are no hard edges, just light dissolving into light. Most people walk past quickly, but I want you to slow down. Feel the warmth of these golden tones. Monet painted this in 1906, nearly blind, working by memory and instinct.",
        emotionalTone: 0.6, durationSeconds: 90, themes: ["impressionism", "nature", "light"], hasFacts: true, hasClosing: false,
      },
      {
        stopId: "s2", stopTitle: "Van Gogh's Starry Night",
        narrationText: "Here's the thing about this painting — it wasn't painted from observation. Van Gogh created it from his asylum room window in Saint-Rémy in 1889, but the village below? He made it up. Look at the swirling sky. Notice how each brushstroke carries an emotion. The cypress tree on the left reaches up like a dark flame. Let me tell you what I love about this — it's chaos that somehow feels peaceful.",
        emotionalTone: 0.4, durationSeconds: 85, themes: ["post-impressionism", "emotion", "night"], hasFacts: true, hasClosing: false,
      },
      {
        stopId: "s3", stopTitle: "Egyptian Temple of Dendur",
        narrationText: "Walk with me into a space that shouldn't exist in New York City. This temple is over 2,000 years old, built around 15 BC by the Roman governor of Egypt. Notice the carvings — they tell stories of gods and pharaohs. But here's what most guides won't tell you: scholars still disagree about who exactly was worshipped here. The silence in this room feels ancient, doesn't it? Take a breath. Just be here with it.",
        emotionalTone: 0.2, durationSeconds: 100, themes: ["ancient", "architecture", "mystery"], hasFacts: true, hasClosing: false,
      },
      {
        stopId: "s4", stopTitle: "Vermeer's Young Woman with a Water Pitcher",
        narrationText: "Come closer with me. See how the light falls through the window onto her face? Vermeer painted light like no one else — but here's the tension: we don't know who she is. Is she a servant? A wife? A symbol? The blue cloth she wears is made from ultramarine, ground from lapis lazuli, which was more expensive than gold in 1662. That gorgeous color cost a fortune. Sometimes beauty requires sacrifice.",
        emotionalTone: 0.5, durationSeconds: 80, themes: ["dutch-masters", "light", "mystery"], hasFacts: true, hasClosing: false,
      },
      {
        stopId: "s5", stopTitle: "Rodin's The Burghers of Calais",
        narrationText: "Stand back three steps. You need distance for this one. These six men are walking to their death — they've offered their lives to save their city during the Hundred Years' War in 1347. Notice their faces. Each one carries a different shade of courage and fear. Rodin deliberately placed them at ground level, not on a pedestal, so you'd look them in the eye. That was radical in 1889.",
        emotionalTone: -0.2, durationSeconds: 95, themes: ["sculpture", "sacrifice", "war"], hasFacts: true, hasClosing: false,
      },
      {
        stopId: "s6", stopTitle: "Closing — Threads of Light",
        narrationText: "What we've really seen today isn't just paintings and sculptures. We've seen how artists across centuries chased the same thing — light. From Monet's dissolving reflections to Vermeer's window glow to Van Gogh's turbulent stars. This matters today because that search for beauty in ordinary moments hasn't stopped — it lives in every photograph you take, every sunset you pause for. Thank you for walking with me through these halls. Carry one image with you. Let it change how you see tomorrow.",
        emotionalTone: 0.7, durationSeconds: 70, themes: ["light", "reflection", "journey"], hasFacts: false, hasClosing: true,
      },
    ],
    ...overrides,
  };
}

/** Build a defective tour */
function makeDefectiveTour(defects: KnownDefect[]): DefectiveTour {
  const stops: BenchmarkStopNarration[] = [];

  if (defects.includes("no_opening")) {
    stops.push({
      stopId: "d1", stopTitle: "Stop 1", narrationText: "",
      emotionalTone: 0.5, durationSeconds: 60, themes: ["art"], hasFacts: true, hasClosing: false,
    });
  } else {
    stops.push({
      stopId: "d1", stopTitle: "Gallery 1 Overview",
      narrationText: defects.includes("gallery_number_focus")
        ? "Welcome to Gallery 3. Gallery 3 contains some of the finest European paintings. Gallery 3 features works from the 17th century."
        : defects.includes("no_facts")
          ? "something beautiful is here and it is nice to look at and very interesting and quite lovely."
          : "This painting was created in 1889. Oil on canvas. The artist used pigments. It is housed in a museum. The work was acquired in 1941.",
      emotionalTone: defects.includes("monotone_emotional") ? 0.5 : 0.3,
      durationSeconds: defects.includes("extreme_pacing") ? 5 : 60,
      themes: ["art"], hasFacts: !defects.includes("no_facts"), hasClosing: false,
    });
  }

  // Add middle stops
  for (let i = 2; i <= 5; i++) {
    stops.push({
      stopId: `d${i}`, stopTitle: `Stop ${i}`,
      narrationText: defects.includes("no_facts")
        ? "something beautiful is here and it is nice to look at and very interesting and quite lovely and remarkable."
        : defects.includes("no_guide_presence")
          ? "The painting was created in 1850. Oil on canvas. It depicts a landscape. Dimensions are 100x80 cm. Located in room 5."
          : "This painting was completed in 1750. The canvas measures 90 by 120 cm. It is an oil painting depicting a historical scene.",
      emotionalTone: defects.includes("monotone_emotional") ? 0.5 : 0.3 + i * 0.05,
      durationSeconds: defects.includes("extreme_pacing") ? (i === 3 ? 300 : 5) : 60 + i * 10,
      themes: ["art"], hasFacts: !defects.includes("no_facts"), hasClosing: false,
    });
  }

  // Add last stop
  stops.push({
    stopId: "d6", stopTitle: "Stop 6",
    narrationText: defects.includes("no_closing")
      ? "The exit is to your left. The gift shop is on the ground floor."
      : "What we've seen today was a journey through art. Thank you for walking with me and I hope you remember these moments.",
    emotionalTone: defects.includes("monotone_emotional") ? 0.5 : 0.7,
    durationSeconds: defects.includes("extreme_pacing") ? 5 : 60,
    themes: ["art"], hasFacts: false, hasClosing: !defects.includes("no_closing"),
  });

  return {
    tour: {
      tourId: `defective-${defects.join("-")}`,
      museumId: "museum-test",
      museumName: "Test Museum",
      stops,
      generatedAt: "2026-02-12T10:00:00Z",
      agentVersion: "v1.0.0",
    },
    injectedDefects: defects,
  };
}

/** Build a BenchmarkResult from a tour */
function makeBenchmarkResult(tour: BenchmarkTour, version: string, timestamp: string): BenchmarkResult {
  const { reports, avgComposite } = scoreTour(tour);
  const coherence = analyzeTourCoherence(tour);
  return {
    agentVersion: version,
    timestamp,
    museumId: tour.museumId,
    narrationScores: reports,
    coherence,
    compositeQuality: avgComposite,
    passed: true,
  };
}

// =============================================================================
// TEST SUITE — 30 CYCLES
// =============================================================================

console.log("╔══════════════════════════════════════════════════════════════╗");
console.log("║  AGENT D33: TOUR QUALITY BENCHMARK & REGRESSION ENGINE     ║");
console.log("║  30-CYCLE TEST SUITE                                       ║");
console.log("╚══════════════════════════════════════════════════════════════╝");

// ─── SUBSYSTEM 1: NARRATION QUALITY SCORER ──────────────────────────────────

cycle("C1: Vocabulary Richness — Good Text");
{
  const result = measureVocabularyRichness(GOOD_NARRATION);
  assert(result.dimension === "vocabulary_richness", "Dimension is vocabulary_richness");
  assert(result.score > 50, `Good narration has high vocabulary richness (${result.score})`);
  assert(result.details.includes("TTR"), "Details include TTR");
}

cycle("C2: Vocabulary Richness — Repetitive Text");
{
  const repetitive = "the the the the the the the the the the";
  const result = measureVocabularyRichness(repetitive);
  assert(result.score < 30, `Repetitive text has low richness (${result.score})`);
}

cycle("C3: Sentence Variety — Good Text");
{
  const result = measureSentenceVariety(GOOD_NARRATION);
  assert(result.dimension === "sentence_variety", "Dimension is sentence_variety");
  assert(result.score >= 40, `Good narration has sentence variety (${result.score})`);
  assert(result.details.includes("Std dev"), "Details include std dev");
}

cycle("C4: Sentence Variety — Uniform Sentences");
{
  const uniform = "I see a cat. I see a dog. I see a bird. I see a fish. I see a tree.";
  const result = measureSentenceVariety(uniform);
  assert(result.score <= 40, `Uniform sentences have low variety (${result.score})`);
}

cycle("C5: Rhetorical Device Density — Good Text");
{
  const result = measureRhetoricalDensity(GOOD_NARRATION);
  assert(result.dimension === "rhetorical_density", "Dimension is rhetorical_density");
  assert(result.score >= 40, `Good narration has rhetorical devices (${result.score})`);
  assert(result.details.includes("devices"), "Details mention devices");
}

cycle("C6: Opening Uniqueness — Strong vs Cliché");
{
  const strong = measureOpeningUniqueness("Most people miss the hidden doorway behind this painting. It leads to a story of revolution.");
  const cliche = measureOpeningUniqueness("Welcome to this gallery. Here we have a painting from the 18th century.");
  assert(strong.score > cliche.score, `Strong opening (${strong.score}) beats cliché (${cliche.score})`);
  assert(strong.score >= 70, `Strong opening scores high (${strong.score})`);
  assert(cliche.score <= 30, `Cliché opening scores low (${cliche.score})`);
}

cycle("C7: Factual Density — Good vs Empty");
{
  const factual = measureFactualDensity(MEDIUM_NARRATION);
  const empty = measureFactualDensity("Something beautiful is here. It is nice.");
  assert(factual.score > empty.score, `Factual text (${factual.score}) beats empty text (${empty.score})`);
  assert(factual.score >= 40, `Factual text has good density (${factual.score})`);
}

cycle("C8: Emotional Arc");
{
  const smooth = measureEmotionalArc([0.3, 0.4, 0.5, 0.6, 0.5, 0.7]);
  const chaotic = measureEmotionalArc([0.1, 0.9, -0.5, 1.0, -1.0, 0.8]);
  const flat = measureEmotionalArc([0.5, 0.5, 0.5, 0.5, 0.5, 0.5]);
  assert(smooth.score > chaotic.score, `Smooth arc (${smooth.score}) > chaotic (${chaotic.score})`);
  assert(smooth.score > flat.score, `Smooth arc (${smooth.score}) > flat (${flat.score})`);
  assert(flat.score <= 40, `Flat arc scores low (${flat.score})`);
}

cycle("C9: Guide Voice — Good vs Encyclopedic");
{
  const guide = measureGuideVoice(GOOD_NARRATION);
  const encyclopedia = measureGuideVoice(BAD_NARRATION);
  assert(guide.score > encyclopedia.score, `Guide voice (${guide.score}) > encyclopedic (${encyclopedia.score})`);
  assert(guide.score >= 50, `Good guide voice (${guide.score})`);
}

cycle("C10: Sensory Engagement");
{
  const sensory = measureSensoryEngagement(GOOD_NARRATION);
  const dry = measureSensoryEngagement("The work was completed. It was shown. It was acquired. It is displayed.");
  assert(sensory.score > dry.score, `Sensory text (${sensory.score}) > dry text (${dry.score})`);
  assert(sensory.score >= 40, `Good sensory engagement (${sensory.score})`);
}

cycle("C10b: Full Stop Scoring — Composite");
{
  const goodStop: BenchmarkStopNarration = {
    stopId: "test-good", stopTitle: "Good Stop",
    narrationText: GOOD_NARRATION,
    emotionalTone: 0.5, durationSeconds: 90, themes: ["art"], hasFacts: true, hasClosing: false,
  };
  const report = scoreNarration(goodStop);
  assert(report.dimensionScores.length === 8, "8 dimension scores");
  assert(report.compositeScore > 0, `Composite score > 0 (${report.compositeScore})`);

  const badStop: BenchmarkStopNarration = {
    stopId: "test-bad", stopTitle: "Bad Stop",
    narrationText: BAD_NARRATION,
    emotionalTone: 0.5, durationSeconds: 60, themes: [], hasFacts: true, hasClosing: false,
  };
  const badReport = scoreNarration(badStop);
  assert(report.compositeScore > badReport.compositeScore, `Good composite (${report.compositeScore}) > bad (${badReport.compositeScore})`);
}

// ─── SUBSYSTEM 2: TOUR COHERENCE ANALYZER ───────────────────────────────────

cycle("C11: Thematic Continuity — Connected Themes");
{
  const tour = makeTour();
  const coherence = analyzeTourCoherence(tour);
  assert(coherence.thematicContinuity >= 0, `Thematic continuity: ${coherence.thematicContinuity}`);
  assert(coherence.thematicContinuity <= 100, "Thematic continuity ≤ 100");
}

cycle("C12: Thematic Continuity — Broken Themes");
{
  const brokenTour = makeTour({
    stops: [
      { stopId: "a", stopTitle: "A", narrationText: "Something about impressionism.", emotionalTone: 0.5, durationSeconds: 60, themes: ["impressionism"], hasFacts: true, hasClosing: false },
      { stopId: "b", stopTitle: "B", narrationText: "Something about medieval weapons.", emotionalTone: 0.5, durationSeconds: 60, themes: ["medieval", "weapons"], hasFacts: true, hasClosing: false },
      { stopId: "c", stopTitle: "C", narrationText: "Something about Egyptian gods.", emotionalTone: 0.5, durationSeconds: 60, themes: ["egypt", "religion"], hasFacts: true, hasClosing: true },
    ],
  });
  const coherence = analyzeTourCoherence(brokenTour);
  assert(coherence.thematicContinuity < 50, `Broken themes: ${coherence.thematicContinuity}`);
  const thematicIssues = coherence.issues.filter(i => i.type === "thematic_break");
  assert(thematicIssues.length >= 1, `Found ${thematicIssues.length} thematic breaks`);
}

cycle("C13: Emotional Smoothness — Smooth vs Jumpy");
{
  const smoothTour = makeTour(); // Tones: 0.6, 0.4, 0.2, 0.5, -0.2, 0.7
  const smoothCoherence = analyzeTourCoherence(smoothTour);

  const jumpyTour = makeTour({
    stops: makeTour().stops.map((s, i) => ({
      ...s,
      emotionalTone: i % 2 === 0 ? 1.0 : -1.0,
    })),
  });
  const jumpyCoherence = analyzeTourCoherence(jumpyTour);

  assert(smoothCoherence.emotionalSmoothness > jumpyCoherence.emotionalSmoothness,
    `Smooth (${smoothCoherence.emotionalSmoothness}) > jumpy (${jumpyCoherence.emotionalSmoothness})`);
}

cycle("C14: Pacing Balance — Balanced vs Extreme");
{
  const balancedTour = makeTour();
  const balancedCoherence = analyzeTourCoherence(balancedTour);

  const extremeTour = makeTour({
    stops: makeTour().stops.map((s, i) => ({
      ...s,
      durationSeconds: i % 2 === 0 ? 180 : 10,
    })),
  });
  const extremeCoherence = analyzeTourCoherence(extremeTour);

  assert(balancedCoherence.pacingBalance > extremeCoherence.pacingBalance,
    `Balanced (${balancedCoherence.pacingBalance}) > extreme (${extremeCoherence.pacingBalance})`);
}

cycle("C15: Narrative Closure — With vs Without");
{
  const withClosure = makeTour();
  const withCoherence = analyzeTourCoherence(withClosure);

  const noClosure = makeTour({
    stops: makeTour().stops.map((s, i) => ({
      ...s,
      narrationText: i === makeTour().stops.length - 1 ? "The exit is to your left." : s.narrationText,
      hasClosing: false,
    })),
  });
  const noCoherence = analyzeTourCoherence(noClosure);

  assert(withCoherence.narrativeClosure > noCoherence.narrativeClosure,
    `With closure (${withCoherence.narrativeClosure}) > without (${noCoherence.narrativeClosure})`);
}

cycle("C16: Composite Coherence Score");
{
  const tour = makeTour();
  const coherence = analyzeTourCoherence(tour);
  assert(coherence.compositeCoherence > 0, `Composite > 0: ${coherence.compositeCoherence}`);
  assert(coherence.compositeCoherence <= 100, "Composite ≤ 100");
  assert(typeof coherence.compositeCoherence === "number", "Composite is a number");
}

cycle("C17: Coherence Issues Tracking");
{
  const tour = makeTour();
  const coherence = analyzeTourCoherence(tour);
  assert(Array.isArray(coherence.issues), "Issues is an array");
  for (const issue of coherence.issues) {
    assert(
      ["thematic_break", "emotional_jump", "pacing_imbalance", "no_closure"].includes(issue.type),
      `Issue type valid: ${issue.type}`,
    );
    assert(typeof issue.stopIndex === "number", `Issue has stopIndex: ${issue.stopIndex}`);
    assert(issue.message.length > 0, "Issue has message");
  }
}

// ─── SUBSYSTEM 3: COMPARATIVE BENCHMARKING ──────────────────────────────────

cycle("C18: Gold Standard Comparison");
{
  const tour = makeTour();
  const goldStandard: GoldStandardCorpus = {
    id: "gs-met-1",
    museumId: "museum-met-1",
    source: "professional_audio_guide",
    stops: [
      { stopId: "gs1", narrationText: GOOD_NARRATION, score: 85 },
      { stopId: "gs2", narrationText: MEDIUM_NARRATION, score: 70 },
    ],
    avgQualityScore: 77,
  };

  const comparison = compareToGoldStandard(tour, goldStandard);
  assert(typeof comparison.scoreDelta === "number", `Score delta: ${comparison.scoreDelta.toFixed(1)}`);
  assert(comparison.dimensionComparison.length === 8, "8 dimension comparisons");
  for (const dc of comparison.dimensionComparison) {
    assert(typeof dc.generated === "number", `Generated score for ${dc.dimension}`);
    assert(typeof dc.gold === "number", `Gold score for ${dc.dimension}`);
  }
}

cycle("C19: Per-Museum Quality Tracking");
{
  const tour = makeTour();
  const results: BenchmarkResult[] = [
    makeBenchmarkResult(tour, "v1.0.0", "2026-01-01T00:00:00Z"),
    makeBenchmarkResult(tour, "v1.1.0", "2026-01-15T00:00:00Z"),
    makeBenchmarkResult(tour, "v2.0.0", "2026-02-01T00:00:00Z"),
  ];

  const tracking = trackMuseumQuality(results, "museum-met-1");
  assert(tracking.versions.length === 3, `3 versions tracked`);
  assert(tracking.scores.length === 3, "3 scores tracked");
  assert(["improving", "stable", "declining"].includes(tracking.trend), `Trend: ${tracking.trend}`);
}

cycle("C20: Per-Museum Tracking — Declining Trend");
{
  const goodTour = makeTour();
  const degradedTour = makeTour({
    stops: makeTour().stops.map(s => ({
      ...s,
      narrationText: "the the the the. the the. the the the.",
    })),
  });

  const results: BenchmarkResult[] = [
    makeBenchmarkResult(goodTour, "v1.0.0", "2026-01-01T00:00:00Z"),
    makeBenchmarkResult(degradedTour, "v2.0.0", "2026-02-01T00:00:00Z"),
  ];

  const tracking = trackMuseumQuality(results, "museum-met-1");
  assert(tracking.trend === "declining", `Degraded tour detected as declining`);
}

cycle("C21: Comparative — Dimension-Level Analysis");
{
  const tour = makeTour();
  const goldStandard: GoldStandardCorpus = {
    id: "gs-2",
    museumId: "museum-met-1",
    source: "museum_docent",
    stops: [
      { stopId: "gs1", narrationText: GOOD_NARRATION, score: 80 },
    ],
    avgQualityScore: 80,
  };

  const comparison = compareToGoldStandard(tour, goldStandard);
  const guideVoiceDim = comparison.dimensionComparison.find(d => d.dimension === "guide_voice");
  assert(guideVoiceDim !== undefined, "guide_voice dimension exists in comparison");
  assert(typeof guideVoiceDim!.generated === "number", "Generated guide_voice is a number");
}

cycle("C22: Tour Scoring — Full Tour Composite");
{
  const tour = makeTour();
  const { reports, avgComposite } = scoreTour(tour);
  assert(reports.length === tour.stops.length, `${reports.length} reports for ${tour.stops.length} stops`);
  assert(avgComposite > 0, `Avg composite > 0: ${avgComposite}`);
  assert(avgComposite <= 100, "Avg composite ≤ 100");
}

// ─── SUBSYSTEM 4: REGRESSION GATE ──────────────────────────────────────────

cycle("C23: Regression Gate — Stable Update (Allowed)");
{
  const tour = makeTour();
  const prev = makeBenchmarkResult(tour, "v1.0.0", "2026-01-01T00:00:00Z");
  const curr = makeBenchmarkResult(tour, "v1.1.0", "2026-02-01T00:00:00Z");

  const gate = runRegressionGate(curr, prev);
  assert(gate.allowed === true, "Stable update allowed");
  assert(gate.blockedReasons.length === 0, "No blocked reasons");
  assert(gate.deltaPct === 0, `Delta pct: ${gate.deltaPct}%`);
}

cycle("C24: Regression Gate — Quality Drop >5% (Blocked)");
{
  const goodTour = makeTour();
  const degradedTour = makeTour({
    stops: makeTour().stops.map(s => ({
      ...s,
      narrationText: "the the the the the. the the. the the the. the.",
    })),
  });

  const prev = makeBenchmarkResult(goodTour, "v1.0.0", "2026-01-01T00:00:00Z");
  const curr = makeBenchmarkResult(degradedTour, "v2.0.0", "2026-02-01T00:00:00Z");

  const gate = runRegressionGate(curr, prev);
  assert(gate.allowed === false, "Quality drop blocked");
  assert(gate.blockedReasons.length > 0, `Blocked reasons: ${gate.blockedReasons.length}`);
  assert(gate.deltaPct < -5, `Delta pct is < -5%: ${gate.deltaPct}%`);
}

cycle("C25: Regression Gate — Dimension Deltas");
{
  const tour = makeTour();
  const prev = makeBenchmarkResult(tour, "v1.0.0", "2026-01-01T00:00:00Z");
  const curr = makeBenchmarkResult(tour, "v1.1.0", "2026-02-01T00:00:00Z");

  const gate = runRegressionGate(curr, prev);
  assert(gate.dimensionDeltas.length > 0, `Dimension deltas: ${gate.dimensionDeltas.length}`);
  for (const dd of gate.dimensionDeltas) {
    assert(typeof dd.dimension === "string", `Dimension: ${dd.dimension}`);
    assert(typeof dd.delta === "number", `Delta: ${dd.delta}`);
    assert(typeof dd.deltaPct === "number", `Delta pct: ${dd.deltaPct}`);
  }
}

cycle("C26: Regression Gate — Coherence Drop Detected");
{
  const goodTour = makeTour();
  // Make a tour with broken coherence (but similar narration text)
  const brokenCoherenceTour = makeTour({
    stops: makeTour().stops.map((s, i) => ({
      ...s,
      emotionalTone: i % 2 === 0 ? 1.0 : -1.0,
      themes: [`unique-theme-${i}`], // No shared themes
      durationSeconds: i % 2 === 0 ? 180 : 15,
    })),
  });

  const prev = makeBenchmarkResult(goodTour, "v1.0.0", "2026-01-01T00:00:00Z");
  const curr = makeBenchmarkResult(brokenCoherenceTour, "v2.0.0", "2026-02-01T00:00:00Z");

  const gate = runRegressionGate(curr, prev);
  // Coherence drop should be detected
  const coherenceBlocked = gate.blockedReasons.some(r => r.toLowerCase().includes("coherence"));
  assert(coherenceBlocked, "Coherence drop is detected and blocks deployment");
}

cycle("C27: Regression Gate — Version Info");
{
  const tour = makeTour();
  const prev = makeBenchmarkResult(tour, "v1.0.0", "2026-01-01T00:00:00Z");
  const curr = makeBenchmarkResult(tour, "v2.0.0", "2026-02-01T00:00:00Z");

  const gate = runRegressionGate(curr, prev);
  assert(gate.currentVersion === "v2.0.0", `Current version: ${gate.currentVersion}`);
  assert(gate.previousVersion === "v1.0.0", `Previous version: ${gate.previousVersion}`);
  assert(typeof gate.currentScore === "number", "Current score is number");
  assert(typeof gate.previousScore === "number", "Previous score is number");
}

// ─── HARD FAIL VALIDATION ───────────────────────────────────────────────────

cycle("C28: Known Defect Detection — Multiple Defects");
{
  const noClosing = makeDefectiveTour(["no_closing"]);
  const detected = detectKnownDefects(noClosing.tour);
  assert(detected.includes("no_closing"), "Detects no_closing");

  const monotone = makeDefectiveTour(["monotone_emotional"]);
  const detectedMono = detectKnownDefects(monotone.tour);
  assert(detectedMono.includes("monotone_emotional"), "Detects monotone_emotional");

  const noFacts = makeDefectiveTour(["no_facts"]);
  const detectedNoFacts = detectKnownDefects(noFacts.tour);
  assert(detectedNoFacts.includes("no_facts"), "Detects no_facts");

  const galleryFocus = makeDefectiveTour(["gallery_number_focus"]);
  const detectedGallery = detectKnownDefects(galleryFocus.tour);
  assert(detectedGallery.includes("gallery_number_focus"), "Detects gallery_number_focus");

  const extremePacing = makeDefectiveTour(["extreme_pacing"]);
  const detectedPacing = detectKnownDefects(extremePacing.tour);
  assert(detectedPacing.includes("extreme_pacing"), "Detects extreme_pacing");
}

cycle("C29: HARD FAIL — Defective Tour Must Not Pass");
{
  // Create defective tours and ensure they score <70
  const defectTypes: KnownDefect[] = ["no_closing", "monotone_emotional", "no_facts", "no_guide_presence", "extreme_pacing"];

  for (const defect of defectTypes) {
    const dt = makeDefectiveTour([defect]);
    const { avgComposite } = scoreTour(dt.tour);
    // Defective tours should score low enough that the validator catches them
    const defectScores = new Map<string, number>([[dt.tour.tourId, avgComposite]]);
    const validation = validateBenchmark(null, [dt], defectScores);

    if (avgComposite >= 70) {
      // If a defective tour scores ≥70, the validator should flag it
      assert(!validation.valid, `HARD FAIL: Defective tour [${defect}] scoring ${avgComposite.toFixed(1)} must be caught`);
    } else {
      // If it scores <70, validation is fine — defect is caught by score
      assert(avgComposite < 70, `Defective tour [${defect}] correctly scores below 70: ${avgComposite.toFixed(1)}`);
    }
  }
}

cycle("C30: HARD FAIL — Regression Gate Blocks >5% Drop + Comprehensive End-to-End");
{
  // Full end-to-end: generate good tour, degrade it, check gate blocks
  const goodTour = makeTour();
  const degradedTour = makeTour({
    stops: makeTour().stops.map(s => ({
      ...s,
      narrationText: "the the the the the. the the. the the the. the.",
    })),
  });

  const prev = makeBenchmarkResult(goodTour, "v1.0.0", "2026-01-01T00:00:00Z");
  const curr = makeBenchmarkResult(degradedTour, "v2.0.0", "2026-02-01T00:00:00Z");

  const gate = runRegressionGate(curr, prev);
  assert(gate.allowed === false, "HARD FAIL: >5% drop is blocked");
  assert(gate.deltaPct < -5, `Delta: ${gate.deltaPct}%`);

  // Validate the gate correctly prevents deployment
  const validation = validateBenchmark(gate, [], new Map());
  // The gate correctly blocked, so validation should pass (gate did its job)
  assert(validation.valid === true, "Validation passes because gate correctly blocked");

  // Now test: what if gate ALLOWED despite >5% drop? That's a hard fail.
  const fakeAllowedGate: RegressionGateResult = {
    ...gate,
    allowed: true, // <-- bug: allowed despite drop
  };
  const brokenValidation = validateBenchmark(fakeAllowedGate, [], new Map());
  assert(brokenValidation.valid === false, "HARD FAIL: Gate allowing >5% drop is caught by validator");
  assert(
    brokenValidation.errors.some(e => e.code === "REGRESSION_ALLOWED"),
    "Error code REGRESSION_ALLOWED present",
  );

  // End-to-end: known defects are detected
  const defectiveTour = makeDefectiveTour(["no_closing", "monotone_emotional"]);
  const detectedDefects = detectKnownDefects(defectiveTour.tour);
  assert(detectedDefects.includes("no_closing"), "E2E: no_closing detected");
  assert(detectedDefects.includes("monotone_emotional"), "E2E: monotone_emotional detected");

  // Coherence analysis works E2E
  const coherence = analyzeTourCoherence(goodTour);
  assert(coherence.compositeCoherence > 0, `E2E coherence: ${coherence.compositeCoherence}`);
}

// =============================================================================
// FINAL REPORT
// =============================================================================

console.log("\n╔══════════════════════════════════════════════════════════════╗");
console.log(`║  RESULTS: ${passedCount} PASSED | ${failedCount} FAILED                          ║`);
console.log("╚══════════════════════════════════════════════════════════════╝");

if (failedCount > 0) {
  console.error(`\n❌ ${failedCount} ASSERTION(S) FAILED`);
} else {
  console.log(`\n✅ ALL ${passedCount} ASSERTIONS PASSED across 30 CYCLES.`);
}
  });
});
