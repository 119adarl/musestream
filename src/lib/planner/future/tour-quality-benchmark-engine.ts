/**
 * =============================================================================
 * AGENT D33: TOUR QUALITY BENCHMARK & REGRESSION ENGINE
 * =============================================================================
 *
 * Quantitatively measures tour quality across every dimension and prevents
 * quality regressions when any agent is updated.
 *
 * FOUR SUBSYSTEMS:
 *   1. NARRATION QUALITY SCORER     — 8 dimensions, 0-100 per dimension
 *   2. TOUR COHERENCE ANALYZER      — Thematic, emotional, pacing, closure
 *   3. COMPARATIVE BENCHMARKING     — Gold standard, A/B metrics, per-museum
 *   4. REGRESSION GATE              — 5% threshold, deployment blocking
 *
 * HARD FAIL:
 *   - Agent update that reduces tour quality score by >5%
 *   - Benchmark suite reports passing on a tour with known defects
 *
 * =============================================================================
 */

// =============================================================================
// 1. TYPES
// =============================================================================

/** The 8 narration quality dimensions */
export type QualityDimension =
  | "vocabulary_richness"     // Type-token ratio
  | "sentence_variety"        // Std deviation of sentence lengths
  | "rhetorical_density"      // Rhetorical devices per 100 words
  | "opening_uniqueness"      // How distinctive the opening is
  | "factual_density"         // Facts/claims per segment
  | "emotional_arc"           // Emotional coherence across the narration
  | "guide_voice"             // First-person guide presence
  | "sensory_engagement";     // Sensory/visual language density

/** Score for a single dimension (0-100) */
export interface DimensionScore {
  dimension: QualityDimension;
  score: number;
  details: string;
}

/** Full narration quality report */
export interface NarrationQualityReport {
  stopId: string;
  stopTitle: string;
  dimensionScores: DimensionScore[];
  compositeScore: number;    // Weighted average of all dimensions
}

/** A tour stop narration for benchmarking */
export interface BenchmarkStopNarration {
  stopId: string;
  stopTitle: string;
  narrationText: string;
  emotionalTone: number;     // -1 (somber) to 1 (joyful)
  durationSeconds: number;
  themes: string[];
  hasFacts: boolean;
  hasClosing: boolean;
}

/** Full tour for benchmarking */
export interface BenchmarkTour {
  tourId: string;
  museumId: string;
  museumName: string;
  stops: BenchmarkStopNarration[];
  generatedAt: string;
  agentVersion: string;
}

/** Tour coherence report */
export interface CoherenceReport {
  thematicContinuity: number;    // 0-100
  emotionalSmoothness: number;   // 0-100
  pacingBalance: number;         // 0-100
  narrativeClosure: number;      // 0-100
  compositeCoherence: number;    // Weighted average
  issues: CoherenceIssue[];
}

export interface CoherenceIssue {
  type: "thematic_break" | "emotional_jump" | "pacing_imbalance" | "no_closure";
  stopIndex: number;
  message: string;
  severity: "warning" | "error";
}

/** Gold standard comparison */
export interface GoldStandardCorpus {
  id: string;
  museumId: string;
  source: string;   // "professional_audio_guide", "museum_docent", etc.
  stops: { stopId: string; narrationText: string; score: number }[];
  avgQualityScore: number;
}

/** A/B test metrics */
export interface ABTestMetrics {
  engagementLift: number;    // % change vs control
  completionRate: number;    // 0-1
  returnRate: number;        // 0-1
  npsProxy: number;          // -100 to 100
}

/** Benchmark result for a version */
export interface BenchmarkResult {
  agentVersion: string;
  timestamp: string;
  museumId: string;
  narrationScores: NarrationQualityReport[];
  coherence: CoherenceReport;
  compositeQuality: number;
  abMetrics?: ABTestMetrics;
  passed: boolean;
}

/** Regression gate result */
export interface RegressionGateResult {
  allowed: boolean;
  currentVersion: string;
  previousVersion: string;
  currentScore: number;
  previousScore: number;
  scoreDelta: number;
  deltaPct: number;
  dimensionDeltas: { dimension: string; delta: number; deltaPct: number }[];
  blockedReasons: string[];
}

/** Known defect tags for testing */
export type KnownDefect =
  | "no_opening"
  | "no_closing"
  | "monotone_emotional"
  | "no_facts"
  | "gallery_number_focus"
  | "robotic_voice"
  | "no_guide_presence"
  | "extreme_pacing";

export interface DefectiveTour {
  tour: BenchmarkTour;
  injectedDefects: KnownDefect[];
}

export interface BenchmarkValidation {
  valid: boolean;
  errors: { code: string; message: string }[];
  warnings: { code: string; message: string }[];
}

// =============================================================================
// 2. NARRATION QUALITY SCORER
// =============================================================================

/** Dimension weights for composite score */
const DIMENSION_WEIGHTS: Record<QualityDimension, number> = {
  vocabulary_richness: 0.10,
  sentence_variety: 0.10,
  rhetorical_density: 0.12,
  opening_uniqueness: 0.10,
  factual_density: 0.13,
  emotional_arc: 0.15,
  guide_voice: 0.18,
  sensory_engagement: 0.12,
};

/** Rhetorical device patterns */
const RHETORICAL_PATTERNS = [
  /\b(imagine|picture this|consider)\b/gi,           // invitation
  /\b(notice how|look at|see how|observe)\b/gi,      // observation
  /\b(what if|have you ever|isn't it)\b/gi,           // questions
  /\b(but here's the thing|the truth is|in fact)\b/gi, // turns
  /\b(like a|as if|reminds you of)\b/gi,              // simile
  /\.{3}|—/g,                                          // dramatic pause
  /\b(most people miss|few visitors notice)\b/gi,      // exclusivity
  /\b(let me tell you|here's what I love)\b/gi,        // personal
];

/** Guide voice patterns */
const GUIDE_VOICE_PATTERNS = [
  /\b(stand with me|come with me|follow me|walk with me)\b/gi,
  /\b(notice|look|see|feel|listen|touch)\b/gi,
  /\b(I love|I think|in my experience|let me)\b/gi,
  /\b(we're|let's|our|us)\b/gi,
  /\b(you'll|you can|you might)\b/gi,
];

/** Sensory language patterns */
const SENSORY_PATTERNS = [
  /\b(light|shadow|glow|shimmer|bright|dark|golden|color|hue|vivid)\b/gi,
  /\b(texture|smooth|rough|soft|hard|warm|cool|cold)\b/gi,
  /\b(sound|silence|quiet|echo|whisper|loud)\b/gi,
  /\b(smell|scent|fragrance|aroma)\b/gi,
  /\b(taste|flavor|bitter|sweet)\b/gi,
  /\b(feel|sense|weight|heavy|delicate)\b/gi,
];

/**
 * Calculate Type-Token Ratio (vocabulary richness).
 * Returns ratio 0-1, mapped to 0-100 score.
 */
export function measureVocabularyRichness(text: string): DimensionScore {
  const words = text.toLowerCase().replace(/[^a-z\s]/g, "").split(/\s+/).filter(w => w.length > 0);
  if (words.length === 0) return { dimension: "vocabulary_richness", score: 0, details: "No words" };

  const uniqueWords = new Set(words);
  const ttr = uniqueWords.size / words.length;

  // TTR for tour narration: 0.3 = poor, 0.5 = average, 0.7+ = excellent
  const score = Math.min(100, Math.max(0, Math.round((ttr - 0.25) * 200)));
  return {
    dimension: "vocabulary_richness",
    score,
    details: `TTR: ${ttr.toFixed(3)} (${uniqueWords.size} unique / ${words.length} total)`,
  };
}

/**
 * Measure sentence length variety (std dev).
 */
export function measureSentenceVariety(text: string): DimensionScore {
  const sentences = text.split(/[.!?]+/).filter(s => s.trim().length > 0);
  if (sentences.length < 2) return { dimension: "sentence_variety", score: 0, details: "Too few sentences" };

  const lengths = sentences.map(s => s.trim().split(/\s+/).length);
  const mean = lengths.reduce((a, b) => a + b, 0) / lengths.length;
  const variance = lengths.reduce((sum, l) => sum + (l - mean) ** 2, 0) / lengths.length;
  const stdDev = Math.sqrt(variance);

  // stdDev 0 = monotone, 3-5 = good variety, 8+ = too wild
  let score: number;
  if (stdDev < 1) score = 20;
  else if (stdDev < 2) score = 40;
  else if (stdDev < 4) score = 70;
  else if (stdDev < 7) score = 90;
  else if (stdDev < 10) score = 75;
  else score = 50; // Too wild

  return {
    dimension: "sentence_variety",
    score,
    details: `Std dev: ${stdDev.toFixed(2)}, mean length: ${mean.toFixed(1)} words, ${sentences.length} sentences`,
  };
}

/**
 * Measure rhetorical device density.
 */
export function measureRhetoricalDensity(text: string): DimensionScore {
  const wordCount = text.split(/\s+/).length;
  if (wordCount === 0) return { dimension: "rhetorical_density", score: 0, details: "No text" };

  let deviceCount = 0;
  for (const pattern of RHETORICAL_PATTERNS) {
    pattern.lastIndex = 0;
    const matches = text.match(pattern);
    deviceCount += matches ? matches.length : 0;
  }

  const densityPer100 = (deviceCount / wordCount) * 100;

  // 0 = no devices, 2-4 per 100 words = good, 8+ = overwritten
  let score: number;
  if (densityPer100 < 0.5) score = 15;
  else if (densityPer100 < 1.5) score = 40;
  else if (densityPer100 < 3) score = 70;
  else if (densityPer100 < 5) score = 90;
  else if (densityPer100 < 8) score = 80;
  else score = 60; // Overdone

  return {
    dimension: "rhetorical_density",
    score,
    details: `${deviceCount} devices in ${wordCount} words (${densityPer100.toFixed(1)} per 100)`,
  };
}

/**
 * Measure opening uniqueness (does the opening avoid cliches?).
 */
export function measureOpeningUniqueness(text: string): DimensionScore {
  const firstSentence = text.split(/[.!?]/)[0]?.trim().toLowerCase() || "";

  const CLICHE_OPENERS = [
    /^welcome to/i,
    /^this (painting|sculpture|work|piece) (is|was)/i,
    /^(here we have|here we see|before us)/i,
    /^(the artist|the painter|this artist)/i,
    /^(in this gallery|in this room|gallery \d)/i,
    /^(created in|painted in|made in|built in) \d/i,
    /^(dating (from|to)|this dates)/i,
  ];

  const STRONG_OPENERS = [
    /^(imagine|picture|close your eyes)/i,
    /^(most people|few visitors|hardly anyone)/i,
    /^(there's a secret|there's a story|what if I told)/i,
    /^(stand here|look at this|notice|before you)/i,
    /^(in \d{4},? (something|the world|a young))/i,
    /^(the first thing|what strikes)/i,
  ];

  let score = 50; // Neutral
  for (const cliche of CLICHE_OPENERS) {
    if (cliche.test(firstSentence)) { score = 20; break; }
  }
  for (const strong of STRONG_OPENERS) {
    if (strong.test(firstSentence)) { score = 90; break; }
  }

  // Bonus for short, punchy openers
  const wordCount = firstSentence.split(/\s+/).length;
  if (wordCount <= 8 && score >= 50) score = Math.min(100, score + 10);

  return {
    dimension: "opening_uniqueness",
    score,
    details: `Opening: "${firstSentence.slice(0, 60)}..." (${wordCount} words)`,
  };
}

/**
 * Measure factual density.
 */
export function measureFactualDensity(text: string): DimensionScore {
  const wordCount = text.split(/\s+/).length;
  if (wordCount === 0) return { dimension: "factual_density", score: 0, details: "No text" };

  let factCount = 0;
  // Count dates/years
  factCount += (text.match(/\b\d{4}\b/g) || []).length;
  // Count specific names (capitalized multi-word)
  factCount += (text.match(/[A-Z][a-z]+ [A-Z][a-z]+/g) || []).length;
  // Count measurements
  factCount += (text.match(/\d+\s*(cm|m|ft|in|kg|lb|years?|centur)/gi) || []).length;
  // Count "made of / oil on / technique" references
  factCount += (text.match(/\b(oil on|tempera|fresco|marble|bronze|canvas|wood|stone)\b/gi) || []).length;

  const densityPer100 = (factCount / wordCount) * 100;

  // 0 = no facts, 2-4 = good balance, 8+ = encyclopedic
  let score: number;
  if (densityPer100 < 0.5) score = 15;
  else if (densityPer100 < 1.5) score = 45;
  else if (densityPer100 < 3) score = 75;
  else if (densityPer100 < 5) score = 90;
  else if (densityPer100 < 8) score = 80;
  else score = 60; // Too dense

  return {
    dimension: "factual_density",
    score,
    details: `${factCount} factual markers in ${wordCount} words (${densityPer100.toFixed(1)} per 100)`,
  };
}

/**
 * Measure emotional arc coherence.
 */
export function measureEmotionalArc(tones: number[]): DimensionScore {
  if (tones.length < 2) return { dimension: "emotional_arc", score: 50, details: "Too few data points" };

  // Calculate smoothness: average absolute difference between consecutive tones
  let totalJump = 0;
  let maxJump = 0;
  for (let i = 1; i < tones.length; i++) {
    const jump = Math.abs(tones[i] - tones[i - 1]);
    totalJump += jump;
    maxJump = Math.max(maxJump, jump);
  }
  const avgJump = totalJump / (tones.length - 1);

  // Good arc: moderate variation (not flat, not chaotic)
  // avgJump 0 = flat, 0.1-0.3 = good, 0.5+ = chaotic
  let score: number;
  if (avgJump < 0.05) score = 30; // Too flat
  else if (avgJump < 0.15) score = 70;
  else if (avgJump < 0.30) score = 90;
  else if (avgJump < 0.50) score = 60;
  else score = 30; // Chaotic

  // Penalty for extreme jumps
  if (maxJump > 1.0) score = Math.max(0, score - 20);

  return {
    dimension: "emotional_arc",
    score,
    details: `Avg jump: ${avgJump.toFixed(3)}, max jump: ${maxJump.toFixed(3)}, ${tones.length} stops`,
  };
}

/**
 * Measure guide voice presence.
 */
export function measureGuideVoice(text: string): DimensionScore {
  const wordCount = text.split(/\s+/).length;
  if (wordCount === 0) return { dimension: "guide_voice", score: 0, details: "No text" };

  let guideMarkers = 0;
  for (const pattern of GUIDE_VOICE_PATTERNS) {
    pattern.lastIndex = 0;
    const matches = text.match(pattern);
    guideMarkers += matches ? matches.length : 0;
  }

  const densityPer100 = (guideMarkers / wordCount) * 100;

  let score: number;
  if (densityPer100 < 1) score = 20;
  else if (densityPer100 < 3) score = 50;
  else if (densityPer100 < 6) score = 80;
  else if (densityPer100 < 10) score = 95;
  else score = 70; // Over-present

  return {
    dimension: "guide_voice",
    score,
    details: `${guideMarkers} guide markers in ${wordCount} words (${densityPer100.toFixed(1)} per 100)`,
  };
}

/**
 * Measure sensory engagement.
 */
export function measureSensoryEngagement(text: string): DimensionScore {
  const wordCount = text.split(/\s+/).length;
  if (wordCount === 0) return { dimension: "sensory_engagement", score: 0, details: "No text" };

  let sensoryCount = 0;
  for (const pattern of SENSORY_PATTERNS) {
    pattern.lastIndex = 0;
    const matches = text.match(pattern);
    sensoryCount += matches ? matches.length : 0;
  }

  const densityPer100 = (sensoryCount / wordCount) * 100;

  let score: number;
  if (densityPer100 < 0.5) score = 15;
  else if (densityPer100 < 1.5) score = 40;
  else if (densityPer100 < 3) score = 70;
  else if (densityPer100 < 5) score = 90;
  else if (densityPer100 < 8) score = 85;
  else score = 65;

  return {
    dimension: "sensory_engagement",
    score,
    details: `${sensoryCount} sensory words in ${wordCount} words (${densityPer100.toFixed(1)} per 100)`,
  };
}

/**
 * Score a single stop's narration across all 8 dimensions.
 */
export function scoreNarration(stop: BenchmarkStopNarration): NarrationQualityReport {
  const scores: DimensionScore[] = [
    measureVocabularyRichness(stop.narrationText),
    measureSentenceVariety(stop.narrationText),
    measureRhetoricalDensity(stop.narrationText),
    measureOpeningUniqueness(stop.narrationText),
    measureFactualDensity(stop.narrationText),
    measureEmotionalArc([stop.emotionalTone]), // Single-stop → limited data
    measureGuideVoice(stop.narrationText),
    measureSensoryEngagement(stop.narrationText),
  ];

  const compositeScore = scores.reduce((sum, s) => {
    const weight = DIMENSION_WEIGHTS[s.dimension];
    return sum + s.score * weight;
  }, 0);

  return {
    stopId: stop.stopId,
    stopTitle: stop.stopTitle,
    dimensionScores: scores,
    compositeScore: Math.round(compositeScore * 10) / 10,
  };
}

/**
 * Score an entire tour.
 */
export function scoreTour(tour: BenchmarkTour): { reports: NarrationQualityReport[]; avgComposite: number } {
  const reports = tour.stops.map(s => scoreNarration(s));
  const avgComposite = reports.length > 0
    ? reports.reduce((sum, r) => sum + r.compositeScore, 0) / reports.length
    : 0;
  return { reports, avgComposite: Math.round(avgComposite * 10) / 10 };
}

// =============================================================================
// 3. TOUR COHERENCE ANALYZER
// =============================================================================

/**
 * Analyze tour coherence across 4 dimensions.
 */
export function analyzeTourCoherence(tour: BenchmarkTour): CoherenceReport {
  const issues: CoherenceIssue[] = [];

  // ── Thematic Continuity ──
  const thematicContinuity = measureThematicContinuity(tour.stops, issues);

  // ── Emotional Smoothness ──
  const tones = tour.stops.map(s => s.emotionalTone);
  const emotionalSmoothness = measureEmotionalSmoothness(tones, issues);

  // ── Pacing Balance ──
  const durations = tour.stops.map(s => s.durationSeconds);
  const pacingBalance = measurePacingBalance(durations, issues);

  // ── Narrative Closure ──
  const narrativeClosure = measureNarrativeClosure(tour.stops, issues);

  const compositeCoherence = Math.round(
    (thematicContinuity * 0.30 + emotionalSmoothness * 0.25 +
     pacingBalance * 0.20 + narrativeClosure * 0.25) * 10,
  ) / 10;

  return { thematicContinuity, emotionalSmoothness, pacingBalance, narrativeClosure, compositeCoherence, issues };
}

function measureThematicContinuity(stops: BenchmarkStopNarration[], issues: CoherenceIssue[]): number {
  if (stops.length < 2) return 100;

  let sharedThemeCount = 0;
  for (let i = 1; i < stops.length; i++) {
    const prev = new Set(stops[i - 1].themes);
    const curr = stops[i].themes;
    const shared = curr.filter(t => prev.has(t));
    if (shared.length > 0) {
      sharedThemeCount++;
    } else {
      issues.push({
        type: "thematic_break",
        stopIndex: i,
        message: `No shared themes between stop ${i} ("${stops[i - 1].stopTitle}") and stop ${i + 1} ("${stops[i].stopTitle}").`,
        severity: "warning",
      });
    }
  }

  return Math.round((sharedThemeCount / (stops.length - 1)) * 100);
}

function measureEmotionalSmoothness(tones: number[], issues: CoherenceIssue[]): number {
  if (tones.length < 2) return 100;

  let smoothPairs = 0;
  for (let i = 1; i < tones.length; i++) {
    const jump = Math.abs(tones[i] - tones[i - 1]);
    if (jump <= 0.5) {
      smoothPairs++;
    } else {
      issues.push({
        type: "emotional_jump",
        stopIndex: i,
        message: `Emotional jump of ${jump.toFixed(2)} between stops ${i} and ${i + 1}.`,
        severity: jump > 1.0 ? "error" : "warning",
      });
    }
  }

  return Math.round((smoothPairs / (tones.length - 1)) * 100);
}

function measurePacingBalance(durations: number[], issues: CoherenceIssue[]): number {
  if (durations.length < 2) return 100;

  let balancedPairs = 0;
  for (let i = 1; i < durations.length; i++) {
    const ratio = Math.max(durations[i], durations[i - 1]) / Math.max(1, Math.min(durations[i], durations[i - 1]));
    if (ratio <= 3.0) {
      balancedPairs++;
    } else {
      issues.push({
        type: "pacing_imbalance",
        stopIndex: i,
        message: `Pacing ratio ${ratio.toFixed(1)}x between stops ${i} and ${i + 1} (${durations[i - 1]}s vs ${durations[i]}s).`,
        severity: ratio > 6.0 ? "error" : "warning",
      });
    }
  }

  return Math.round((balancedPairs / (durations.length - 1)) * 100);
}

function measureNarrativeClosure(stops: BenchmarkStopNarration[], issues: CoherenceIssue[]): number {
  if (stops.length === 0) return 0;

  const lastStop = stops[stops.length - 1];
  let score = 0;

  // Check for closing language
  const closingPatterns = [
    /\b(journey|today|seen|explored|walked|visited|discovered)\b/i,
    /\b(thank|grateful|appreciate|remember|carry with)\b/i,
    /\b(end|close|final|last|conclude|wrapping|farewell)\b/i,
    /\b(reflection|connect|matters|resonat|changed|transform)\b/i,
  ];

  for (const p of closingPatterns) {
    if (p.test(lastStop.narrationText)) score += 25;
  }

  if (lastStop.hasClosing) score = Math.max(score, 75);

  if (score < 50) {
    issues.push({
      type: "no_closure",
      stopIndex: stops.length - 1,
      message: "Tour ending lacks proper narrative closure language.",
      severity: "error",
    });
  }

  return Math.min(100, score);
}

// =============================================================================
// 4. COMPARATIVE BENCHMARKING
// =============================================================================

/**
 * Compare a generated tour against a gold standard corpus.
 */
export function compareToGoldStandard(
  tour: BenchmarkTour,
  goldStandard: GoldStandardCorpus,
): { scoreDelta: number; dimensionComparison: { dimension: string; generated: number; gold: number }[] } {
  const { avgComposite: generatedScore } = scoreTour(tour);
  const goldScore = goldStandard.avgQualityScore;

  // Score gold standard stops too for dimension comparison
  const goldDimScores = new Map<QualityDimension, number[]>();
  const genDimScores = new Map<QualityDimension, number[]>();

  for (const stop of goldStandard.stops) {
    const report = scoreNarration({
      stopId: stop.stopId, stopTitle: stop.stopId, narrationText: stop.narrationText,
      emotionalTone: 0.5, durationSeconds: 120, themes: [], hasFacts: true, hasClosing: false,
    });
    for (const ds of report.dimensionScores) {
      const arr = goldDimScores.get(ds.dimension) || [];
      arr.push(ds.score);
      goldDimScores.set(ds.dimension, arr);
    }
  }

  for (const stop of tour.stops) {
    const report = scoreNarration(stop);
    for (const ds of report.dimensionScores) {
      const arr = genDimScores.get(ds.dimension) || [];
      arr.push(ds.score);
      genDimScores.set(ds.dimension, arr);
    }
  }

  const dimensionComparison: { dimension: string; generated: number; gold: number }[] = [];
  for (const dim of Object.keys(DIMENSION_WEIGHTS) as QualityDimension[]) {
    const genScores = genDimScores.get(dim) || [0];
    const gScores = goldDimScores.get(dim) || [0];
    dimensionComparison.push({
      dimension: dim,
      generated: Math.round(genScores.reduce((a, b) => a + b, 0) / genScores.length),
      gold: Math.round(gScores.reduce((a, b) => a + b, 0) / gScores.length),
    });
  }

  return { scoreDelta: generatedScore - goldScore, dimensionComparison };
}

/**
 * Track per-museum quality across versions.
 */
export function trackMuseumQuality(
  results: BenchmarkResult[],
  museumId: string,
): { versions: string[]; scores: number[]; trend: "improving" | "stable" | "declining" } {
  const museumResults = results
    .filter(r => r.museumId === museumId)
    .sort((a, b) => a.timestamp.localeCompare(b.timestamp));

  const versions = museumResults.map(r => r.agentVersion);
  const scores = museumResults.map(r => r.compositeQuality);

  let trend: "improving" | "stable" | "declining" = "stable";
  if (scores.length >= 2) {
    const lastTwo = scores.slice(-2);
    const delta = lastTwo[1] - lastTwo[0];
    if (delta > 2) trend = "improving";
    else if (delta < -2) trend = "declining";
  }

  return { versions, scores, trend };
}

// =============================================================================
// 5. REGRESSION GATE
// =============================================================================

/** Maximum allowed quality drop (percentage) */
const MAX_QUALITY_DROP_PCT = 5;

/**
 * Run the regression gate: compare new vs previous benchmark.
 */
export function runRegressionGate(
  current: BenchmarkResult,
  previous: BenchmarkResult,
): RegressionGateResult {
  const scoreDelta = current.compositeQuality - previous.compositeQuality;
  const deltaPct = previous.compositeQuality > 0
    ? (scoreDelta / previous.compositeQuality) * 100
    : 0;

  const blockedReasons: string[] = [];

  // ── HARD FAIL: Overall score drop >5% ──
  if (deltaPct < -MAX_QUALITY_DROP_PCT) {
    blockedReasons.push(
      `Overall quality dropped ${Math.abs(deltaPct).toFixed(1)}% (from ${previous.compositeQuality} to ${current.compositeQuality}). Max allowed: ${MAX_QUALITY_DROP_PCT}%.`,
    );
  }

  // ── Check individual dimension drops ──
  const dimensionDeltas: RegressionGateResult["dimensionDeltas"] = [];

  // Build dimension averages for current and previous
  const prevDimAvg = new Map<string, number>();
  const currDimAvg = new Map<string, number>();

  for (const report of previous.narrationScores) {
    for (const ds of report.dimensionScores) {
      const existing = prevDimAvg.get(ds.dimension) || 0;
      prevDimAvg.set(ds.dimension, existing + ds.score / previous.narrationScores.length);
    }
  }
  for (const report of current.narrationScores) {
    for (const ds of report.dimensionScores) {
      const existing = currDimAvg.get(ds.dimension) || 0;
      currDimAvg.set(ds.dimension, existing + ds.score / current.narrationScores.length);
    }
  }

  for (const [dim, prevAvg] of prevDimAvg) {
    const currAvg = currDimAvg.get(dim) || 0;
    const dimDelta = currAvg - prevAvg;
    const dimDeltaPct = prevAvg > 0 ? (dimDelta / prevAvg) * 100 : 0;
    dimensionDeltas.push({ dimension: dim, delta: Math.round(dimDelta * 10) / 10, deltaPct: Math.round(dimDeltaPct * 10) / 10 });

    if (dimDeltaPct < -MAX_QUALITY_DROP_PCT) {
      blockedReasons.push(
        `Dimension "${dim}" dropped ${Math.abs(dimDeltaPct).toFixed(1)}% (${prevAvg.toFixed(1)} → ${currAvg.toFixed(1)}).`,
      );
    }
  }

  // ── Check coherence drop ──
  if (current.coherence && previous.coherence) {
    const cohDelta = current.coherence.compositeCoherence - previous.coherence.compositeCoherence;
    const cohDeltaPct = previous.coherence.compositeCoherence > 0
      ? (cohDelta / previous.coherence.compositeCoherence) * 100
      : 0;
    if (cohDeltaPct < -MAX_QUALITY_DROP_PCT) {
      blockedReasons.push(
        `Coherence dropped ${Math.abs(cohDeltaPct).toFixed(1)}% (${previous.coherence.compositeCoherence} → ${current.coherence.compositeCoherence}).`,
      );
    }
  }

  return {
    allowed: blockedReasons.length === 0,
    currentVersion: current.agentVersion,
    previousVersion: previous.agentVersion,
    currentScore: current.compositeQuality,
    previousScore: previous.compositeQuality,
    scoreDelta: Math.round(scoreDelta * 10) / 10,
    deltaPct: Math.round(deltaPct * 10) / 10,
    dimensionDeltas,
    blockedReasons,
  };
}

// =============================================================================
// 6. KNOWN DEFECT DETECTION
// =============================================================================

/**
 * Detect known defects in a tour. Used to ensure the benchmark doesn't
 * give passing scores to defective tours (HARD FAIL #2).
 */
export function detectKnownDefects(tour: BenchmarkTour): KnownDefect[] {
  const defects: KnownDefect[] = [];

  // No opening — first stop narration starts with a cliche or is empty
  if (tour.stops.length > 0) {
    const first = tour.stops[0].narrationText;
    if (!first || first.trim().length < 10) defects.push("no_opening");
  }

  // No closing — last stop has no closure language
  if (tour.stops.length > 0) {
    const last = tour.stops[tour.stops.length - 1];
    if (!last.hasClosing && !last.narrationText.match(/\b(journey|today|thank|remember|end|reflect)\b/i)) {
      defects.push("no_closing");
    }
  }

  // Monotone emotional — all tones within 0.1 range
  const tones = tour.stops.map(s => s.emotionalTone);
  if (tones.length >= 3) {
    const range = Math.max(...tones) - Math.min(...tones);
    if (range < 0.1) defects.push("monotone_emotional");
  }

  // No facts — zero factual markers across entire tour
  const allText = tour.stops.map(s => s.narrationText).join(" ");
  const factMarkers = (allText.match(/\b\d{4}\b/g) || []).length +
    (allText.match(/[A-Z][a-z]+ [A-Z][a-z]+/g) || []).length;
  if (factMarkers === 0) defects.push("no_facts");

  // Gallery number focus — narration references "Gallery X" as substance
  const galleryFocusPattern = /\b(welcome to gallery|gallery \d+ contains|gallery \d+ features)\b/gi;
  if (galleryFocusPattern.test(allText)) defects.push("gallery_number_focus");

  // No guide presence — zero first-person guide markers
  let guideMarkers = 0;
  for (const p of GUIDE_VOICE_PATTERNS) {
    p.lastIndex = 0;
    guideMarkers += (allText.match(p) || []).length;
  }
  if (guideMarkers === 0) defects.push("no_guide_presence");

  // Extreme pacing — any stop <10s or ratio >10x between consecutive
  const durations = tour.stops.map(s => s.durationSeconds);
  if (durations.some(d => d < 10)) defects.push("extreme_pacing");
  for (let i = 1; i < durations.length; i++) {
    const ratio = Math.max(durations[i], durations[i - 1]) / Math.max(1, Math.min(durations[i], durations[i - 1]));
    if (ratio > 10) { defects.push("extreme_pacing"); break; }
  }

  return [...new Set(defects)];
}

// =============================================================================
// 7. HARD-FAIL VALIDATOR
// =============================================================================

/**
 * Validate benchmark results:
 *   1. Regression gate: >5% drop blocks deployment
 *   2. Known defects: benchmark must NOT pass a defective tour
 */
export function validateBenchmark(
  gateResult: RegressionGateResult | null,
  defectiveTours: DefectiveTour[],
  defectScores: Map<string, number>,
): BenchmarkValidation {
  const errors: BenchmarkValidation["errors"] = [];
  const warnings: BenchmarkValidation["warnings"] = [];

  // ── HARD FAIL 1: Regression deployed ──
  if (gateResult && !gateResult.allowed) {
    // This is correctly blocked, which is GOOD. No error.
    // Error would be if it was allowed despite a drop.
  }
  if (gateResult && gateResult.allowed && gateResult.deltaPct < -MAX_QUALITY_DROP_PCT) {
    errors.push({
      code: "REGRESSION_ALLOWED",
      message: `Regression gate allowed a ${Math.abs(gateResult.deltaPct).toFixed(1)}% quality drop. Max allowed: ${MAX_QUALITY_DROP_PCT}%.`,
    });
  }

  // ── HARD FAIL 2: Defective tour passing ──
  for (const dt of defectiveTours) {
    const tourScore = defectScores.get(dt.tour.tourId);
    if (tourScore !== undefined && tourScore >= 70 && dt.injectedDefects.length > 0) {
      errors.push({
        code: "DEFECTIVE_TOUR_PASSING",
        message: `Tour "${dt.tour.tourId}" with defects [${dt.injectedDefects.join(", ")}] scored ${tourScore.toFixed(1)} (≥70 = passing). Benchmark should catch defects.`,
      });
    }
  }

  return {
    valid: errors.length === 0,
    errors,
    warnings,
  };
}
