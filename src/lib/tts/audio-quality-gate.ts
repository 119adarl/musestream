/**
 * =============================================================================
 * AUDIO QUALITY GATE — Perceptual Variation & Human-Likeness
 * =============================================================================
 *
 * Analyzes SSML narration output to verify it would produce natural,
 * human-sounding audio.  Rejects flat, repetitive, or robotic patterns
 * and recommends regeneration with different settings.
 *
 * This gate runs on the SSML text itself (not rendered audio), because:
 *   1. It can run in CI without an API key or TTS endpoint
 *   2. SSML tags directly control the perceptual output
 *   3. It catches problems BEFORE burning API credits
 *
 * CHECKS:
 *   1. Loudness variation   — <prosody volume="..."> diversity
 *   2. Tempo variation      — <prosody rate="..."> diversity
 *   3. Pause distribution   — <break> timing patterns
 *   4. Emphasis coverage    — <emphasis> presence and spread
 *   5. Pitch variation      — <prosody pitch="..."> diversity
 *   6. Repetition detection — repeated prosody/emphasis patterns
 *   7. Human-like pattern   — matches expected delivery shape
 *
 * If a check fails the gate recommends a remediation action:
 *   - "regenerate"    → rewrite the script with different emotional tones
 *   - "switch-model"  → try a more expressive TTS model/voice
 *   - "enrich-ssml"   → run the enrichSSML pipeline again
 *   - "add-variation" → inject prosody variation post-hoc
 *
 * CI integration:
 *   - Import and call `runAudioQualityGate(ssmlSamples)`
 *   - Gate returns { passed, score, checks, remediation }
 *   - Exit 1 if `passed === false`
 */

// =============================================================================
// TYPES
// =============================================================================

export interface AudioQualityCheck {
  name: string;
  passed: boolean;
  score: number;           // 0-100
  weight: number;          // contribution to overall score
  detail: string;
  data?: Record<string, unknown>;
}

export type RemediationAction =
  | "pass"
  | "regenerate"
  | "switch-model"
  | "enrich-ssml"
  | "add-variation";

export interface AudioQualityResult {
  /** Whether the sample passes the gate */
  passed: boolean;
  /** Overall quality score (0-100, 70+ passes) */
  score: number;
  /** Individual check results */
  checks: AudioQualityCheck[];
  /** Failures (checks that didn't pass) */
  failures: string[];
  /** Recommended action if failed */
  remediation: RemediationAction;
  /** Human-readable summary */
  summary: string;
}

export interface AudioQualityGateResult {
  /** Whether ALL samples pass */
  passed: boolean;
  /** Average score across all samples */
  averageScore: number;
  /** Per-sample results */
  samples: { label: string; result: AudioQualityResult }[];
  /** Overall failures */
  failures: string[];
  /** Timestamp */
  timestamp: string;
}

// =============================================================================
// CONSTANTS
// =============================================================================

/** Minimum passing score */
const MIN_PASS_SCORE = 70;

/** Weights for each check dimension */
const WEIGHTS = {
  tempoVariation:      0.20,
  pauseDistribution:   0.25,
  emphasisCoverage:    0.15,
  pitchVariation:      0.10,
  loudnessVariation:   0.10,
  repetitionDetection: 0.10,
  humanPattern:        0.10,
};

// =============================================================================
// SSML PARSING HELPERS
// =============================================================================

/** Extract all attribute values for a given tag+attribute from SSML */
function extractAttrValues(ssml: string, tag: string, attr: string): string[] {
  const pattern = new RegExp(`<${tag}[^>]*\\b${attr}=["']([^"']+)["'][^>]*>`, "gi");
  const values: string[] = [];
  let m: RegExpExecArray | null;
  while ((m = pattern.exec(ssml)) !== null) {
    values.push(m[1]);
  }
  return values;
}

/** Extract all <break time="Xms"/> durations in milliseconds */
function extractBreakDurations(ssml: string): number[] {
  const pattern = /<break[^>]*time=["'](\d+)(ms|s)["'][^>]*\/?>/gi;
  const durations: number[] = [];
  let m: RegExpExecArray | null;
  while ((m = pattern.exec(ssml)) !== null) {
    const val = parseInt(m[1], 10);
    durations.push(m[2] === "s" ? val * 1000 : val);
  }
  return durations;
}

/** Extract emphasis levels */
function extractEmphasisLevels(ssml: string): string[] {
  return extractAttrValues(ssml, "emphasis", "level");
}

/** Count words in plain text (strip all tags) */
function countWords(ssml: string): number {
  const plain = ssml.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();
  return plain ? plain.split(" ").length : 0;
}

/** Normalize a rate string to a number (e.g. "slow" → 0.8, "105%" → 1.05) */
function normalizeRate(rate: string): number {
  const named: Record<string, number> = {
    "x-slow": 0.5, "slow": 0.75, "medium": 1.0, "fast": 1.25, "x-fast": 1.5,
  };
  if (named[rate.toLowerCase()]) return named[rate.toLowerCase()];
  const pct = rate.match(/^([\d.]+)%$/);
  if (pct) return parseFloat(pct[1]) / 100;
  const num = parseFloat(rate);
  return isNaN(num) ? 1.0 : num;
}

/** Normalize a pitch string to a semitone offset */
function normalizePitch(pitch: string): number {
  const named: Record<string, number> = {
    "x-low": -6, "low": -3, "medium": 0, "high": 3, "x-high": 6,
  };
  if (named[pitch.toLowerCase()]) return named[pitch.toLowerCase()];
  const st = pitch.match(/^([+-]?\d+)st$/);
  if (st) return parseInt(st[1], 10);
  const pct = pitch.match(/^([+-]?\d+)%$/);
  if (pct) return parseInt(pct[1], 10) / 5; // rough mapping
  return 0;
}

/** Normalize a volume string to a 0-1 scale */
function normalizeVolume(vol: string): number {
  const named: Record<string, number> = {
    "silent": 0, "x-soft": 0.2, "soft": 0.4, "medium": 0.6, "loud": 0.8, "x-loud": 1.0,
  };
  return named[vol.toLowerCase()] ?? 0.6;
}

/** Coefficient of variation — higher = more variation */
function coefficientOfVariation(values: number[]): number {
  if (values.length < 2) return 0;
  const mean = values.reduce((a, b) => a + b, 0) / values.length;
  if (mean === 0) return 0;
  const variance = values.reduce((s, v) => s + (v - mean) ** 2, 0) / values.length;
  return (Math.sqrt(variance) / Math.abs(mean)) * 100;
}

/** Count unique values in an array */
function uniqueCount(arr: string[]): number {
  return new Set(arr).size;
}

// =============================================================================
// INDIVIDUAL CHECKS
// =============================================================================

function checkTempoVariation(ssml: string): AudioQualityCheck {
  const rates = extractAttrValues(ssml, "prosody", "rate").map(normalizeRate);
  const uniqueRates = uniqueCount(rates.map(r => r.toFixed(2)));
  const cv = coefficientOfVariation(rates);
  const wordCount = countWords(ssml);

  // Short samples (< 35 words) are naturally terse — relax requirements
  const isShort = wordCount < 35;

  // Need at least 2 distinct rates and some CV (or 1 for short samples)
  const hasVariation = isShort
    ? rates.length >= 1
    : uniqueRates >= 2 && cv > 3;
  // Density: at least 1 rate change per 50 words
  const density = wordCount > 0 ? rates.length / wordCount : 0;
  const hasDensity = density >= 0.015 || wordCount < 35;

  const score = isShort
    ? Math.min(100, 60 + rates.length * 20)
    : Math.min(100, Math.round(
        (uniqueRates >= 3 ? 50 : uniqueRates >= 2 ? 30 : 0) +
        Math.min(30, cv) +
        (hasDensity ? 20 : 0),
      ));

  return {
    name: "tempo-variation",
    passed: hasVariation && hasDensity,
    score,
    weight: WEIGHTS.tempoVariation,
    detail: hasVariation
      ? `${uniqueRates} distinct rates (CV ${cv.toFixed(1)}%), ${rates.length} prosody tags${isShort ? " (short sample)" : ""}`
      : `Flat tempo: only ${uniqueRates} rate(s) with CV ${cv.toFixed(1)}%`,
    data: { rates, uniqueRates, cv, density, isShort },
  };
}

function checkPauseDistribution(ssml: string): AudioQualityCheck {
  const durations = extractBreakDurations(ssml);
  const wordCount = countWords(ssml);

  if (wordCount < 10) {
    return { name: "pause-distribution", passed: true, score: 80, weight: WEIGHTS.pauseDistribution, detail: "Short sample — pauses OK" };
  }

  const breakCount = durations.length;
  const density = breakCount / wordCount;
  const cv = coefficientOfVariation(durations);
  const uniqueDurations = uniqueCount(durations.map(d => d.toString()));

  // Need variety in pause lengths AND sufficient density
  const hasDensity = density >= 0.03;     // 1 break per ~33 words
  const hasVariety = uniqueDurations >= 2; // at least 2 different durations
  const hasCv = cv > 15;                  // meaningful spread

  const score = Math.min(100, Math.round(
    (hasDensity ? 40 : density * 1000) +
    (hasVariety ? 25 : 0) +
    Math.min(25, cv / 2) +
    (breakCount >= 3 ? 10 : 0),
  ));

  return {
    name: "pause-distribution",
    passed: hasDensity && hasVariety,
    score,
    weight: WEIGHTS.pauseDistribution,
    detail: hasDensity && hasVariety
      ? `${breakCount} breaks (${uniqueDurations} durations, CV ${cv.toFixed(1)}%) in ${wordCount} words`
      : `Poor pause distribution: ${breakCount} breaks, ${uniqueDurations} unique duration(s) in ${wordCount} words`,
    data: { breakCount, uniqueDurations, cv, density, durations: durations.slice(0, 10) },
  };
}

function checkEmphasisCoverage(ssml: string): AudioQualityCheck {
  const levels = extractEmphasisLevels(ssml);
  const wordCount = countWords(ssml);

  // Short conversational samples (< 35 words) don't need emphasis —
  // check-ins and prompts are naturally gentle and unadorned
  if (wordCount < 35) {
    return {
      name: "emphasis-coverage",
      passed: true,
      score: levels.length > 0 ? 85 : 70,
      weight: WEIGHTS.emphasisCoverage,
      detail: `Short sample (${wordCount} words) — emphasis optional${levels.length > 0 ? ` (${levels.length} found)` : ""}`,
    };
  }

  const count = levels.length;
  const uniqueLevels = uniqueCount(levels);
  const density = count / wordCount;

  const hasCoverage = count >= 1;
  const hasVariety = uniqueLevels >= 2 || count <= 2; // 1-2 at same level is fine

  const score = Math.min(100, Math.round(
    (hasCoverage ? 50 : 0) +
    (hasVariety ? 25 : 0) +
    Math.min(25, density * 500),
  ));

  return {
    name: "emphasis-coverage",
    passed: hasCoverage,
    score,
    weight: WEIGHTS.emphasisCoverage,
    detail: hasCoverage
      ? `${count} emphasis tags (${uniqueLevels} levels) in ${wordCount} words`
      : `No <emphasis> tags found in ${wordCount} words — key phrases should be highlighted`,
    data: { count, uniqueLevels, density },
  };
}

function checkPitchVariation(ssml: string): AudioQualityCheck {
  const pitches = extractAttrValues(ssml, "prosody", "pitch").map(normalizePitch);

  if (pitches.length < 2) {
    // If no explicit pitch tags but other prosody is rich, that's OK
    const hasOtherProsody = extractAttrValues(ssml, "prosody", "rate").length >= 2;
    return {
      name: "pitch-variation",
      passed: hasOtherProsody || pitches.length >= 1,
      score: hasOtherProsody ? 65 : (pitches.length >= 1 ? 60 : 40),
      weight: WEIGHTS.pitchVariation,
      detail: pitches.length === 0
        ? "No explicit pitch attributes (relying on rate/volume variation)"
        : `Only ${pitches.length} pitch tag(s)`,
    };
  }

  const cv = coefficientOfVariation(pitches.map(Math.abs).filter(v => v > 0));
  const range = Math.max(...pitches) - Math.min(...pitches);
  const hasVariation = range >= 2; // at least 2 semitones spread

  const score = Math.min(100, Math.round(
    (hasVariation ? 60 : 30) +
    Math.min(20, cv / 2) +
    Math.min(20, range * 5),
  ));

  return {
    name: "pitch-variation",
    passed: hasVariation || pitches.length >= 2,
    score,
    weight: WEIGHTS.pitchVariation,
    detail: hasVariation
      ? `Pitch range: ${range.toFixed(1)} semitones across ${pitches.length} tags`
      : `Narrow pitch range: only ${range.toFixed(1)} semitones`,
    data: { pitches, range, cv },
  };
}

function checkLoudnessVariation(ssml: string): AudioQualityCheck {
  const volumes = extractAttrValues(ssml, "prosody", "volume").map(normalizeVolume);

  if (volumes.length < 2) {
    return {
      name: "loudness-variation",
      passed: volumes.length >= 1,
      score: volumes.length >= 1 ? 60 : 45,
      weight: WEIGHTS.loudnessVariation,
      detail: volumes.length === 0
        ? "No volume attributes — delivery may be uniform"
        : `Only ${volumes.length} volume tag`,
    };
  }

  const uniqueVolumes = uniqueCount(volumes.map(v => v.toFixed(1)));
  const range = Math.max(...volumes) - Math.min(...volumes);
  const hasVariation = uniqueVolumes >= 2 && range >= 0.15;

  const score = Math.min(100, Math.round(
    (hasVariation ? 60 : 30) +
    Math.min(20, uniqueVolumes * 10) +
    Math.min(20, range * 50),
  ));

  return {
    name: "loudness-variation",
    passed: hasVariation,
    score,
    weight: WEIGHTS.loudnessVariation,
    detail: hasVariation
      ? `${uniqueVolumes} volume levels (range ${range.toFixed(2)})`
      : `Flat volume: ${uniqueVolumes} level(s), range ${range.toFixed(2)}`,
    data: { volumes, uniqueVolumes, range },
  };
}

function checkRepetitionDetection(ssml: string): AudioQualityCheck {
  // Extract all prosody attribute combinations to detect repeated patterns
  const prosodyPattern = /<prosody([^>]*)>/gi;
  const patterns: string[] = [];
  let m: RegExpExecArray | null;
  while ((m = prosodyPattern.exec(ssml)) !== null) {
    // Normalize whitespace and sort attributes for comparison
    const attrs = m[1].trim().replace(/\s+/g, " ");
    patterns.push(attrs);
  }

  if (patterns.length < 3) {
    return {
      name: "repetition-detection",
      passed: true,
      score: 80,
      weight: WEIGHTS.repetitionDetection,
      detail: "Too few prosody tags to analyze repetition",
    };
  }

  const unique = uniqueCount(patterns);
  const repetitionRatio = 1 - (unique / patterns.length);

  // More than 60% repetition is bad
  const isRepetitive = repetitionRatio > 0.60;
  const score = Math.min(100, Math.round((1 - repetitionRatio) * 100));

  return {
    name: "repetition-detection",
    passed: !isRepetitive,
    score,
    weight: WEIGHTS.repetitionDetection,
    detail: isRepetitive
      ? `REPETITIVE: ${Math.round(repetitionRatio * 100)}% of prosody patterns are repeated (${unique}/${patterns.length} unique)`
      : `Good variety: ${unique}/${patterns.length} unique prosody patterns`,
    data: { total: patterns.length, unique, repetitionRatio },
  };
}

function checkHumanPattern(ssml: string): AudioQualityCheck {
  // Human delivery has a recognizable shape:
  //   1. Starts moderate → builds energy → peaks → winds down
  //   2. Mixes prosody types (soft moments + lively moments)
  //   3. Has contemplative/dramatic pauses (> 800ms) alongside short ones
  //
  // We check for these structural features.

  const breaks = extractBreakDurations(ssml);
  const rates = extractAttrValues(ssml, "prosody", "rate").map(normalizeRate);
  const volumes = extractAttrValues(ssml, "prosody", "volume");

  let score = 0;
  const traits: string[] = [];

  // Trait 1: Mix of pause lengths (short < 400ms AND long > 800ms)
  const shortPauses = breaks.filter(d => d <= 400).length;
  const longPauses = breaks.filter(d => d >= 800).length;
  if (shortPauses > 0 && longPauses > 0) {
    score += 25;
    traits.push("mixed pause lengths");
  }

  // Trait 2: Both fast and slow sections
  const hasFast = rates.some(r => r > 1.0);
  const hasSlow = rates.some(r => r < 0.9);
  if (hasFast && hasSlow) {
    score += 25;
    traits.push("tempo contrast");
  } else if (hasFast || hasSlow) {
    score += 10;
    traits.push("some tempo variation");
  }

  // Trait 3: Soft/intimate moments exist
  const hasSoft = volumes.some(v => v.toLowerCase() === "soft" || v.toLowerCase() === "x-soft");
  if (hasSoft) {
    score += 20;
    traits.push("soft/intimate moments");
  }

  // Trait 4: Dramatic pauses (> 1000ms) present
  const dramaticPauses = breaks.filter(d => d >= 1000).length;
  if (dramaticPauses > 0) {
    score += 15;
    traits.push(`${dramaticPauses} dramatic pause(s)`);
  }

  // Trait 5: At least one emphasis tag
  const emphasisCount = extractEmphasisLevels(ssml).length;
  if (emphasisCount > 0) {
    score += 15;
    traits.push("emphasis highlighting");
  }

  score = Math.min(100, score);
  const passed = score >= 50;

  return {
    name: "human-pattern",
    passed,
    score,
    weight: WEIGHTS.humanPattern,
    detail: passed
      ? `Human-like delivery: ${traits.join(", ")}`
      : `Flat/mechanical delivery: only ${traits.length} human traits detected`,
    data: { traits, shortPauses, longPauses, hasFast, hasSlow, hasSoft, dramaticPauses },
  };
}

// =============================================================================
// REMEDIATION
// =============================================================================

function determineRemediation(checks: AudioQualityCheck[], score: number): RemediationAction {
  if (score >= MIN_PASS_SCORE) return "pass";

  const find = (name: string) => checks.find(c => c.name === name);

  // If repetition is the main issue, switch model for more variety
  const rep = find("repetition-detection");
  if (rep && !rep.passed && rep.score < 40) return "switch-model";

  // If pauses and emphasis are low but structure is OK, enrich SSML
  const pauses = find("pause-distribution");
  const emphasis = find("emphasis-coverage");
  const tempo = find("tempo-variation");
  if (pauses && !pauses.passed && tempo?.passed) return "enrich-ssml";
  if (emphasis && !emphasis.passed && tempo?.passed) return "enrich-ssml";

  // If tempo itself is flat, add variation
  if (tempo && !tempo.passed && score >= 50) return "add-variation";

  // Default: regenerate from scratch
  return "regenerate";
}

// =============================================================================
// SINGLE SAMPLE ANALYSIS
// =============================================================================

export function analyzeSSMLQuality(ssml: string): AudioQualityResult {
  const checks: AudioQualityCheck[] = [
    checkTempoVariation(ssml),
    checkPauseDistribution(ssml),
    checkEmphasisCoverage(ssml),
    checkPitchVariation(ssml),
    checkLoudnessVariation(ssml),
    checkRepetitionDetection(ssml),
    checkHumanPattern(ssml),
  ];

  // Weighted score
  const totalWeight = checks.reduce((s, c) => s + c.weight, 0);
  const score = Math.round(
    checks.reduce((s, c) => s + c.score * c.weight, 0) / totalWeight,
  );

  const failures = checks.filter(c => !c.passed).map(c => c.detail);
  const passed = score >= MIN_PASS_SCORE;
  const remediation = determineRemediation(checks, score);

  const summary = passed
    ? `Audio quality PASS (${score}/100)`
    : `Audio quality FAIL (${score}/100) — ${remediation}: ${failures[0] || "overall score too low"}`;

  return { passed, score, checks, failures, remediation, summary };
}

// =============================================================================
// MULTI-SAMPLE GATE (for CI)
// =============================================================================

/**
 * Run the audio quality gate on a set of SSML samples.
 *
 * Usage in CI:
 *   const result = runAudioQualityGate(samples);
 *   if (!result.passed) process.exit(1);
 */
export function runAudioQualityGate(
  samples: { label: string; ssml: string }[],
): AudioQualityGateResult {
  const results = samples.map(s => ({
    label: s.label,
    result: analyzeSSMLQuality(s.ssml),
  }));

  const allPassed = results.every(r => r.result.passed);
  const averageScore = Math.round(
    results.reduce((s, r) => s + r.result.score, 0) / results.length,
  );
  const failures = results
    .filter(r => !r.result.passed)
    .map(r => `${r.label}: ${r.result.summary}`);

  return {
    passed: allPassed,
    averageScore,
    samples: results,
    failures,
    timestamp: new Date().toISOString(),
  };
}
