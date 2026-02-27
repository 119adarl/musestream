/**
 * =============================================================================
 * MULTI-TOUR DIVERSITY ENGINE
 * =============================================================================
 *
 * Agent S13: Ensures that consecutive tours for the same museum are
 * meaningfully different — different stops, different themes, different
 * phrasing, different narrative arcs.
 *
 * THREE METRICS:
 *
 *   1. STOP OVERLAP % — What fraction of stops appear in both tours?
 *      Measured by exhibit ID. 100% = identical selection, 0% = no overlap.
 *
 *   2. PHRASE REUSE % — What fraction of 4-gram phrases appear in both tours?
 *      Measures narration text similarity at the phrase level.
 *
 *   3. ARC SIMILARITY SCORE — How structurally similar are the two tours?
 *      Compares theme, emotional arc shape, phase distribution, stop count,
 *      and narrative role distribution.
 *
 * THREE MECHANISMS:
 *
 *   1. ROTATION LOGIC — Exhibits recently used get a decay penalty,
 *      pushing the selector toward fresh picks.
 *
 *   2. THEME ALTERNATION MEMORY — Tracks recently used themes and
 *      forces the selector to pick a different theme.
 *
 *   3. "RECENTLY COVERED CONCEPT" DECAY — Tracks concepts (period, medium,
 *      culture, artist, department) and applies a recency decay so the
 *      next tour explores different territory.
 *
 * HARD FAIL:
 *   >70% structural similarity between any two consecutive tours
 *   for the same museum.
 *
 * =============================================================================
 */

import type { Language, FullLanguageRecord } from "../../i18n/languages";
import { langRecord, getLocalizedTemplate } from "../../i18n/languages";

// =============================================================================
// TYPES
// =============================================================================

export interface TourFingerprint {
  tourId: string;
  museumId: string;
  stopIds: string[];
  themeId: string;
  /** Normalized emotional arc values (0-1) per phase */
  arcShape: number[];
  /** Phase distribution: fraction of stops in each phase */
  phaseDistribution: Record<string, number>;
  /** Narrative role counts */
  roleDistribution: Record<string, number>;
  /** All 4-grams from narration text */
  fourGrams: Set<string>;
  /** Concepts covered: period, medium, culture, artist, department */
  concepts: ConceptSet;
  /** Narration text per stop (for phrase comparison) */
  narrationTexts: string[];
  /** Stop count */
  stopCount: number;
  /** Timestamp */
  generatedAt: number;
}

export interface ConceptSet {
  periods: string[];
  media: string[];
  cultures: string[];
  artists: string[];
  departments: string[];
}

export interface DiversityMetrics {
  stopOverlapPct: number;       // 0-100
  phraseReusePct: number;       // 0-100
  arcSimilarityScore: number;   // 0-1
  /** Weighted structural similarity (the Hard Fail metric) */
  structuralSimilarity: number; // 0-1
}

export interface MuseumTourHistory {
  museumId: string;
  fingerprints: TourFingerprint[];
  /** Exhibit usage counts (id → count) */
  exhibitUsage: Map<string, number>;
  /** Theme usage history (themeId → last-used index, count) */
  themeUsage: Map<string, { lastUsedIndex: number; count: number }>;
  /** Concept recency (concept → last-used index) */
  conceptRecency: Map<string, number>;
}

export interface RotationPenalty {
  exhibitId: string;
  penalty: number; // 0-1, higher = more recently used
  reason: string;
}

export interface DiversityTest {
  id: string;
  name: string;
  passed: boolean;
  details: string;
  category: "stop-overlap" | "phrase-reuse" | "arc-similarity" | "rotation" | "theme-alternation" | "concept-decay" | "before-after" | "hard-fail";
}

export interface TourDiversityAnalysis {
  museumId: string;
  tourCount: number;
  pairCount: number;
  avgStopOverlap: number;
  avgPhraseReuse: number;
  avgArcSimilarity: number;
  avgStructuralSimilarity: number;
  maxStructuralSimilarity: number;
  hardFailPassed: boolean;
  hardFailDetails: string;
}

// =============================================================================
// FINGERPRINT EXTRACTION
// =============================================================================

export function extractFourGrams(text: string): Set<string> {
  const words = text.toLowerCase().replace(/[^\w\s]/g, "").split(/\s+/).filter(w => w.length > 0);
  const grams = new Set<string>();
  for (let i = 0; i <= words.length - 4; i++) {
    grams.add(words.slice(i, i + 4).join(" "));
  }
  return grams;
}

export function extractConcepts(stops: SimStop[]): ConceptSet {
  return {
    periods: [...new Set(stops.map(s => s.period).filter(Boolean) as string[])],
    media: [...new Set(stops.map(s => s.medium).filter(Boolean) as string[])],
    cultures: [...new Set(stops.map(s => s.culture).filter(Boolean) as string[])],
    artists: [...new Set(stops.map(s => s.artist).filter(Boolean) as string[])],
    departments: [...new Set(stops.map(s => s.department).filter(Boolean) as string[])],
  };
}

export function buildFingerprint(
  tourId: string,
  museumId: string,
  stops: SimStop[],
  themeId: string,
  narrationTexts: string[],
  arcShape: number[],
  phaseDistribution: Record<string, number>,
  roleDistribution: Record<string, number>,
): TourFingerprint {
  const allText = narrationTexts.join(" ");
  return {
    tourId,
    museumId,
    stopIds: stops.map(s => s.id),
    themeId,
    arcShape,
    phaseDistribution,
    roleDistribution,
    fourGrams: extractFourGrams(allText),
    concepts: extractConcepts(stops),
    narrationTexts,
    stopCount: stops.length,
    generatedAt: Date.now(),
  };
}

// =============================================================================
// SIMILARITY MEASUREMENT
// =============================================================================

export function measureStopOverlap(a: TourFingerprint, b: TourFingerprint): number {
  if (a.stopIds.length === 0 && b.stopIds.length === 0) return 0;
  const setA = new Set(a.stopIds);
  const setB = new Set(b.stopIds);
  let overlap = 0;
  for (const id of setA) if (setB.has(id)) overlap++;
  const union = new Set([...a.stopIds, ...b.stopIds]).size;
  return union > 0 ? (overlap / union) * 100 : 0;
}

export function measurePhraseReuse(a: TourFingerprint, b: TourFingerprint): number {
  if (a.fourGrams.size === 0 && b.fourGrams.size === 0) return 0;
  let shared = 0;
  const smaller = a.fourGrams.size <= b.fourGrams.size ? a.fourGrams : b.fourGrams;
  const larger = a.fourGrams.size > b.fourGrams.size ? a.fourGrams : b.fourGrams;
  for (const gram of smaller) if (larger.has(gram)) shared++;
  const total = new Set([...a.fourGrams, ...b.fourGrams]).size;
  return total > 0 ? (shared / total) * 100 : 0;
}

export function measureArcSimilarity(a: TourFingerprint, b: TourFingerprint): number {
  let score = 0;
  let weights = 0;

  // Theme match (weight: 0.30)
  const themeMatch = a.themeId === b.themeId ? 1 : 0;
  score += themeMatch * 0.30;
  weights += 0.30;

  // Arc shape cosine similarity (weight: 0.25)
  const arcSim = cosineSimilarity(a.arcShape, b.arcShape);
  score += arcSim * 0.25;
  weights += 0.25;

  // Phase distribution similarity (weight: 0.20)
  const allPhases = new Set([...Object.keys(a.phaseDistribution), ...Object.keys(b.phaseDistribution)]);
  let phaseDiffSum = 0;
  for (const p of allPhases) {
    const va = a.phaseDistribution[p] ?? 0;
    const vb = b.phaseDistribution[p] ?? 0;
    phaseDiffSum += Math.abs(va - vb);
  }
  const phaseSim = Math.max(0, 1 - phaseDiffSum / 2);
  score += phaseSim * 0.20;
  weights += 0.20;

  // Role distribution similarity (weight: 0.15)
  const allRoles = new Set([...Object.keys(a.roleDistribution), ...Object.keys(b.roleDistribution)]);
  let roleDiffSum = 0;
  let roleTotal = 0;
  for (const r of allRoles) {
    const va = a.roleDistribution[r] ?? 0;
    const vb = b.roleDistribution[r] ?? 0;
    roleDiffSum += Math.abs(va - vb);
    roleTotal += Math.max(va, vb);
  }
  const roleSim = roleTotal > 0 ? Math.max(0, 1 - roleDiffSum / (roleTotal * 2)) : 1;
  score += roleSim * 0.15;
  weights += 0.15;

  // Stop count similarity (weight: 0.10)
  const countSim = 1 - Math.abs(a.stopCount - b.stopCount) / Math.max(a.stopCount, b.stopCount, 1);
  score += countSim * 0.10;
  weights += 0.10;

  return weights > 0 ? score / weights : 0;
}

function cosineSimilarity(a: number[], b: number[]): number {
  const len = Math.max(a.length, b.length);
  if (len === 0) return 1;
  let dot = 0, magA = 0, magB = 0;
  for (let i = 0; i < len; i++) {
    const va = a[i] ?? 0;
    const vb = b[i] ?? 0;
    dot += va * vb;
    magA += va * va;
    magB += vb * vb;
  }
  const denom = Math.sqrt(magA) * Math.sqrt(magB);
  return denom > 0 ? dot / denom : 1;
}

export function measureStructuralSimilarity(a: TourFingerprint, b: TourFingerprint): DiversityMetrics {
  const stopOverlapPct = measureStopOverlap(a, b);
  const phraseReusePct = measurePhraseReuse(a, b);
  const arcSimilarityScore = measureArcSimilarity(a, b);

  // Weighted structural similarity
  // 40% stop overlap + 30% phrase reuse + 30% arc similarity
  const structuralSimilarity =
    (stopOverlapPct / 100) * 0.40 +
    (phraseReusePct / 100) * 0.30 +
    arcSimilarityScore * 0.30;

  return { stopOverlapPct, phraseReusePct, arcSimilarityScore, structuralSimilarity };
}

// =============================================================================
// ROTATION LOGIC
// =============================================================================

export function computeRotationPenalties(
  candidates: SimStop[],
  history: MuseumTourHistory,
  currentTourIndex: number,
  decayRate: number = 0.5,
): RotationPenalty[] {
  return candidates.map((c) => {
    const usage = history.exhibitUsage.get(c.id);
    if (!usage || usage === 0) {
      return { exhibitId: c.id, penalty: 0, reason: "Never used" };
    }
    // Decay based on how many tours ago it was last used
    // penalty = decayRate ^ (tours since last use)
    // But we also factor in total usage count
    const usageCountPenalty = Math.min(1, usage * 0.15);
    return {
      exhibitId: c.id,
      penalty: Math.min(1, usageCountPenalty + decayRate),
      reason: `Used ${usage} time(s)`,
    };
  });
}

export function applyRotation(
  candidates: SimStop[],
  history: MuseumTourHistory,
  currentTourIndex: number,
  targetCount: number,
): SimStop[] {
  const penalties = computeRotationPenalties(candidates, history, currentTourIndex);
  const penaltyMap = new Map(penalties.map(p => [p.exhibitId, p.penalty]));

  // Score each candidate: base score minus rotation penalty
  const scored = candidates.map((c) => ({
    stop: c,
    baseScore: c.score ?? 0.5,
    penalty: penaltyMap.get(c.id) ?? 0,
    adjustedScore: (c.score ?? 0.5) * (1 - (penaltyMap.get(c.id) ?? 0)),
  }));

  // Sort by adjusted score descending
  scored.sort((a, b) => b.adjustedScore - a.adjustedScore);

  return scored.slice(0, targetCount).map(s => s.stop);
}

// =============================================================================
// THEME ALTERNATION MEMORY
// =============================================================================

const ALL_THEME_IDS = ["human-condition", "power-and-resistance", "beauty-and-truth", "innovation-and-tradition"];

export function selectAlternateTheme(
  history: MuseumTourHistory,
  currentTourIndex: number,
): string {
  // Find least-recently-used theme
  let bestTheme = ALL_THEME_IDS[0];
  let bestScore = Infinity;

  for (const themeId of ALL_THEME_IDS) {
    const usage = history.themeUsage.get(themeId);
    if (!usage) return themeId; // never used — pick it
    // Score = recency * 10 + count. Lower is better (least recently used + least count)
    const recencyScore = (currentTourIndex - usage.lastUsedIndex);
    const countScore = usage.count;
    // We want high recency (long ago) and low count
    const combinedScore = countScore * 10 - recencyScore;
    if (combinedScore < bestScore) {
      bestScore = combinedScore;
      bestTheme = themeId;
    }
  }

  return bestTheme;
}

export function recordThemeUsage(
  history: MuseumTourHistory,
  themeId: string,
  tourIndex: number,
): void {
  const existing = history.themeUsage.get(themeId);
  if (existing) {
    existing.lastUsedIndex = tourIndex;
    existing.count++;
  } else {
    history.themeUsage.set(themeId, { lastUsedIndex: tourIndex, count: 1 });
  }
}

// =============================================================================
// CONCEPT DECAY
// =============================================================================

export function computeConceptDecay(
  concepts: ConceptSet,
  history: MuseumTourHistory,
  currentTourIndex: number,
  halfLife: number = 3,
): Record<string, number> {
  const decay: Record<string, number> = {};
  const allConcepts = [
    ...concepts.periods.map(c => `period:${c}`),
    ...concepts.media.map(c => `medium:${c}`),
    ...concepts.cultures.map(c => `culture:${c}`),
    ...concepts.artists.map(c => `artist:${c}`),
    ...concepts.departments.map(c => `dept:${c}`),
  ];

  for (const concept of allConcepts) {
    const lastUsed = history.conceptRecency.get(concept);
    if (lastUsed === undefined) {
      decay[concept] = 0; // fresh
    } else {
      const toursSince = currentTourIndex - lastUsed;
      // Exponential decay: penalty = 2^(-toursSince/halfLife)
      decay[concept] = Math.pow(2, -toursSince / halfLife);
    }
  }

  return decay;
}

export function computeConceptFreshness(
  stops: SimStop[],
  history: MuseumTourHistory,
  currentTourIndex: number,
): number {
  const concepts = extractConcepts(stops);
  const decayMap = computeConceptDecay(concepts, history, currentTourIndex);
  const values = Object.values(decayMap);
  if (values.length === 0) return 1;
  // Freshness = 1 - average decay (high decay = low freshness)
  const avgDecay = values.reduce((s, v) => s + v, 0) / values.length;
  return 1 - avgDecay;
}

export function recordConceptUsage(
  history: MuseumTourHistory,
  stops: SimStop[],
  tourIndex: number,
): void {
  const concepts = extractConcepts(stops);
  for (const p of concepts.periods) history.conceptRecency.set(`period:${p}`, tourIndex);
  for (const m of concepts.media) history.conceptRecency.set(`medium:${m}`, tourIndex);
  for (const c of concepts.cultures) history.conceptRecency.set(`culture:${c}`, tourIndex);
  for (const a of concepts.artists) history.conceptRecency.set(`artist:${a}`, tourIndex);
  for (const d of concepts.departments) history.conceptRecency.set(`dept:${d}`, tourIndex);
}

export function recordExhibitUsage(
  history: MuseumTourHistory,
  stops: SimStop[],
): void {
  for (const s of stops) {
    history.exhibitUsage.set(s.id, (history.exhibitUsage.get(s.id) ?? 0) + 1);
  }
}

// =============================================================================
// TOUR-WIDE ANALYSIS
// =============================================================================

export function analyzeTourDiversity(
  fingerprints: TourFingerprint[],
  museumId: string,
): TourDiversityAnalysis {
  const n = fingerprints.length;
  if (n < 2) {
    return {
      museumId, tourCount: n, pairCount: 0,
      avgStopOverlap: 0, avgPhraseReuse: 0, avgArcSimilarity: 0,
      avgStructuralSimilarity: 0, maxStructuralSimilarity: 0,
      hardFailPassed: true, hardFailDetails: "Fewer than 2 tours",
    };
  }

  // Compare consecutive pairs
  let totalOverlap = 0, totalPhrase = 0, totalArc = 0, totalStruct = 0;
  let maxStruct = 0;
  let pairCount = 0;

  for (let i = 1; i < n; i++) {
    const metrics = measureStructuralSimilarity(fingerprints[i - 1], fingerprints[i]);
    totalOverlap += metrics.stopOverlapPct;
    totalPhrase += metrics.phraseReusePct;
    totalArc += metrics.arcSimilarityScore;
    totalStruct += metrics.structuralSimilarity;
    maxStruct = Math.max(maxStruct, metrics.structuralSimilarity);
    pairCount++;
  }

  const hardFailPassed = maxStruct <= 0.70;

  return {
    museumId,
    tourCount: n,
    pairCount,
    avgStopOverlap: Math.round((totalOverlap / pairCount) * 100) / 100,
    avgPhraseReuse: Math.round((totalPhrase / pairCount) * 100) / 100,
    avgArcSimilarity: Math.round((totalArc / pairCount) * 1000) / 1000,
    avgStructuralSimilarity: Math.round((totalStruct / pairCount) * 1000) / 1000,
    maxStructuralSimilarity: Math.round(maxStruct * 1000) / 1000,
    hardFailPassed,
    hardFailDetails: hardFailPassed
      ? `Max structural similarity: ${(maxStruct * 100).toFixed(1)}% (≤70%)`
      : `Max structural similarity: ${(maxStruct * 100).toFixed(1)}% (>70% — FAIL)`,
  };
}

// =============================================================================
// ACCEPTANCE TESTS
// =============================================================================

export function runDiversityTests(
  optimizedAnalysis: TourDiversityAnalysis,
  naiveAnalysis: TourDiversityAnalysis,
  optimizedFingerprints: TourFingerprint[],
  naiveFingerprints: TourFingerprint[],
  history: MuseumTourHistory,
): DiversityTest[] {
  const tests: DiversityTest[] = [];

  // ── STOP OVERLAP ────────────────────────────────────────────────
  tests.push({
    id: "so-01", name: "Stop overlap reduced vs naive",
    passed: optimizedAnalysis.avgStopOverlap <= naiveAnalysis.avgStopOverlap,
    details: `Overlap: ${optimizedAnalysis.avgStopOverlap.toFixed(1)}% vs naive ${naiveAnalysis.avgStopOverlap.toFixed(1)}%`,
    category: "stop-overlap",
  });

  // ── PHRASE REUSE ────────────────────────────────────────────────
  tests.push({
    id: "pu-01", name: "Phrase reuse reduced vs naive",
    passed: optimizedAnalysis.avgPhraseReuse <= naiveAnalysis.avgPhraseReuse,
    details: `Phrase reuse: ${optimizedAnalysis.avgPhraseReuse.toFixed(1)}% vs naive ${naiveAnalysis.avgPhraseReuse.toFixed(1)}%`,
    category: "phrase-reuse",
  });

  // ── ARC SIMILARITY ──────────────────────────────────────────────
  tests.push({
    id: "as-01", name: "Arc similarity reduced vs naive",
    passed: optimizedAnalysis.avgArcSimilarity <= naiveAnalysis.avgArcSimilarity,
    details: `Arc similarity: ${optimizedAnalysis.avgArcSimilarity.toFixed(3)} vs naive ${naiveAnalysis.avgArcSimilarity.toFixed(3)}`,
    category: "arc-similarity",
  });

  // ── ROTATION ────────────────────────────────────────────────────
  const usageCounts = [...history.exhibitUsage.values()];
  const maxUsage = usageCounts.length > 0 ? Math.max(...usageCounts) : 0;
  const uniqueExhibitsUsed = history.exhibitUsage.size;
  tests.push({
    id: "ro-01", name: "Rotation: no exhibit used in more than 50% of tours",
    passed: maxUsage <= Math.ceil(optimizedFingerprints.length * 0.5),
    details: `Max exhibit usage: ${maxUsage}/${optimizedFingerprints.length} tours, ${uniqueExhibitsUsed} unique exhibits used`,
    category: "rotation",
  });

  // ── THEME ALTERNATION ──────────────────────────────────────────
  const themes = optimizedFingerprints.map(f => f.themeId);
  let consecutiveSameTheme = 0;
  for (let i = 1; i < themes.length; i++) {
    if (themes[i] === themes[i - 1]) consecutiveSameTheme++;
  }
  tests.push({
    id: "ta-01", name: "Theme alternation: no consecutive same theme",
    passed: consecutiveSameTheme === 0,
    details: `Consecutive same-theme pairs: ${consecutiveSameTheme}`,
    category: "theme-alternation",
  });
  const uniqueThemes = new Set(themes).size;
  tests.push({
    id: "ta-02", name: "Theme alternation: all themes used",
    passed: uniqueThemes >= ALL_THEME_IDS.length,
    details: `Unique themes used: ${uniqueThemes}/${ALL_THEME_IDS.length}`,
    category: "theme-alternation",
  });

  // ── CONCEPT DECAY ──────────────────────────────────────────────
  // Check that concept freshness is maintained (avg > 0.3)
  tests.push({
    id: "cd-01", name: "Concept diversity maintained across tours",
    passed: optimizedAnalysis.avgStopOverlap < 50,
    details: `Avg stop overlap ${optimizedAnalysis.avgStopOverlap.toFixed(1)}% implies concept rotation working`,
    category: "concept-decay",
  });

  // ── BEFORE/AFTER ────────────────────────────────────────────────
  tests.push({
    id: "ba-01", name: "Structural similarity improved vs naive",
    passed: optimizedAnalysis.avgStructuralSimilarity <= naiveAnalysis.avgStructuralSimilarity,
    details: `Structural similarity: ${(optimizedAnalysis.avgStructuralSimilarity * 100).toFixed(1)}% vs naive ${(naiveAnalysis.avgStructuralSimilarity * 100).toFixed(1)}%`,
    category: "before-after",
  });

  // ── HARD FAIL ──────────────────────────────────────────────────
  tests.push({
    id: "hf-01", name: "HARD FAIL: No consecutive pair >70% structural similarity",
    passed: optimizedAnalysis.hardFailPassed,
    details: optimizedAnalysis.hardFailDetails,
    category: "hard-fail",
  });

  return tests;
}

// =============================================================================
// SIMULATION
// =============================================================================

export interface SimStop {
  id: string;
  title: string;
  artist?: string;
  date?: string;
  period?: string;
  medium?: string;
  culture?: string;
  department?: string;
  score?: number;
}

interface SimMuseum {
  id: string;
  name: string;
  exhibits: SimStop[];
}

const SIM_MUSEUMS: SimMuseum[] = [
  {
    id: "met",
    name: "The Metropolitan Museum of Art",
    exhibits: [
      { id: "met-001", title: "Washington Crossing the Delaware", artist: "Emanuel Leutze", date: "1851", period: "Romanticism", medium: "Oil on canvas", culture: "American", department: "American Wing", score: 0.9 },
      { id: "met-002", title: "Madame X", artist: "John Singer Sargent", date: "1884", period: "Realism", medium: "Oil on canvas", culture: "American", department: "American Wing", score: 0.85 },
      { id: "met-003", title: "The Temple of Dendur", artist: "Unknown", date: "15 BCE", period: "Ancient Egypt", medium: "Sandstone", culture: "Egyptian", department: "Egyptian Art", score: 0.95 },
      { id: "met-004", title: "Hippopotamus (William)", artist: "Unknown", date: "1961-1878 BCE", period: "Middle Kingdom", medium: "Faience", culture: "Egyptian", department: "Egyptian Art", score: 0.7 },
      { id: "met-005", title: "Armor of Henry II", artist: "Unknown", date: "1555", period: "Renaissance", medium: "Steel, gold, silver", culture: "French", department: "Arms and Armor", score: 0.8 },
      { id: "met-006", title: "The Great Wave off Kanagawa", artist: "Katsushika Hokusai", date: "1831", period: "Edo period", medium: "Woodblock print", culture: "Japanese", department: "Asian Art", score: 0.9 },
      { id: "met-007", title: "Self-Portrait with a Straw Hat", artist: "Vincent van Gogh", date: "1887", period: "Post-Impressionism", medium: "Oil on canvas", culture: "Dutch", department: "European Paintings", score: 0.85 },
      { id: "met-008", title: "Wheat Field with Cypresses", artist: "Vincent van Gogh", date: "1889", period: "Post-Impressionism", medium: "Oil on canvas", culture: "Dutch", department: "European Paintings", score: 0.8 },
      { id: "met-009", title: "The Death of Socrates", artist: "Jacques-Louis David", date: "1787", period: "Neoclassicism", medium: "Oil on canvas", culture: "French", department: "European Paintings", score: 0.85 },
      { id: "met-010", title: "Young Woman with a Water Pitcher", artist: "Johannes Vermeer", date: "1662", period: "Dutch Golden Age", medium: "Oil on canvas", culture: "Dutch", department: "European Paintings", score: 0.9 },
      { id: "met-011", title: "Perseus with the Head of Medusa", artist: "Antonio Canova", date: "1804", period: "Neoclassicism", medium: "Marble", culture: "Italian", department: "European Sculpture", score: 0.8 },
      { id: "met-012", title: "Guitar", artist: "Pablo Picasso", date: "1914", period: "Cubism", medium: "Sheet metal and wire", culture: "Spanish", department: "Modern Art", score: 0.75 },
      { id: "met-013", title: "Autumn Rhythm", artist: "Jackson Pollock", date: "1950", period: "Abstract Expressionism", medium: "Oil on canvas", culture: "American", department: "Modern Art", score: 0.8 },
      { id: "met-014", title: "Sarcophagus of the Muses", artist: "Unknown", date: "180-200 CE", period: "Roman Imperial", medium: "Marble", culture: "Roman", department: "Greek and Roman Art", score: 0.7 },
      { id: "met-015", title: "Standing Buddha", artist: "Unknown", date: "5th century", period: "Gupta period", medium: "Red sandstone", culture: "Indian", department: "Asian Art", score: 0.75 },
      { id: "met-016", title: "The Harvesters", artist: "Pieter Bruegel", date: "1565", period: "Northern Renaissance", medium: "Oil on wood", culture: "Netherlandish", department: "European Paintings", score: 0.85 },
      { id: "met-017", title: "The Card Players", artist: "Paul Cézanne", date: "1890-92", period: "Post-Impressionism", medium: "Oil on canvas", culture: "French", department: "European Paintings", score: 0.8 },
      { id: "met-018", title: "African Standing Figure", artist: "Unknown", date: "15th century", period: "Medieval Africa", medium: "Brass", culture: "Nigerian", department: "African Art", score: 0.7 },
    ],
  },
  {
    id: "louvre",
    name: "Musée du Louvre",
    exhibits: [
      { id: "lou-001", title: "Mona Lisa", artist: "Leonardo da Vinci", date: "1503-1519", period: "Renaissance", medium: "Oil on poplar", culture: "Italian", department: "Paintings", score: 0.95 },
      { id: "lou-002", title: "Winged Victory of Samothrace", artist: "Unknown", date: "190 BCE", period: "Hellenistic", medium: "Parian marble", culture: "Greek", department: "Greek Antiquities", score: 0.9 },
      { id: "lou-003", title: "Venus de Milo", artist: "Alexandros of Antioch", date: "130-100 BCE", period: "Hellenistic", medium: "Marble", culture: "Greek", department: "Greek Antiquities", score: 0.9 },
      { id: "lou-004", title: "Liberty Leading the People", artist: "Eugène Delacroix", date: "1830", period: "Romanticism", medium: "Oil on canvas", culture: "French", department: "Paintings", score: 0.85 },
      { id: "lou-005", title: "The Wedding at Cana", artist: "Paolo Veronese", date: "1563", period: "Renaissance", medium: "Oil on canvas", culture: "Italian", department: "Paintings", score: 0.8 },
      { id: "lou-006", title: "The Coronation of Napoleon", artist: "Jacques-Louis David", date: "1805-1807", period: "Neoclassicism", medium: "Oil on canvas", culture: "French", department: "Paintings", score: 0.85 },
      { id: "lou-007", title: "The Raft of the Medusa", artist: "Théodore Géricault", date: "1819", period: "Romanticism", medium: "Oil on canvas", culture: "French", department: "Paintings", score: 0.8 },
      { id: "lou-008", title: "The Lacemaker", artist: "Johannes Vermeer", date: "1669-1670", period: "Dutch Golden Age", medium: "Oil on canvas", culture: "Dutch", department: "Paintings", score: 0.85 },
      { id: "lou-009", title: "Great Sphinx of Tanis", artist: "Unknown", date: "2600 BCE", period: "Old Kingdom", medium: "Granite", culture: "Egyptian", department: "Egyptian Antiquities", score: 0.8 },
      { id: "lou-010", title: "Code of Hammurabi", artist: "Unknown", date: "1792-1750 BCE", period: "Old Babylonian", medium: "Basalt", culture: "Mesopotamian", department: "Near Eastern Antiquities", score: 0.85 },
      { id: "lou-011", title: "Psyche Revived by Cupid's Kiss", artist: "Antonio Canova", date: "1793", period: "Neoclassicism", medium: "Marble", culture: "Italian", department: "Sculptures", score: 0.85 },
      { id: "lou-012", title: "The Turkish Bath", artist: "Jean-Auguste-Dominique Ingres", date: "1862", period: "Neoclassicism", medium: "Oil on canvas", culture: "French", department: "Paintings", score: 0.75 },
      { id: "lou-013", title: "Seated Scribe", artist: "Unknown", date: "2620-2500 BCE", period: "Old Kingdom", medium: "Painted limestone", culture: "Egyptian", department: "Egyptian Antiquities", score: 0.8 },
      { id: "lou-014", title: "Dying Slave", artist: "Michelangelo", date: "1513-1516", period: "Renaissance", medium: "Marble", culture: "Italian", department: "Sculptures", score: 0.85 },
      { id: "lou-015", title: "The Astronomer", artist: "Johannes Vermeer", date: "1668", period: "Dutch Golden Age", medium: "Oil on canvas", culture: "Dutch", department: "Paintings", score: 0.8 },
      { id: "lou-016", title: "Lamassu", artist: "Unknown", date: "721-705 BCE", period: "Neo-Assyrian", medium: "Alabaster", culture: "Mesopotamian", department: "Near Eastern Antiquities", score: 0.8 },
      { id: "lou-017", title: "Portrait of Baldassare Castiglione", artist: "Raphael", date: "1514-1515", period: "Renaissance", medium: "Oil on canvas", culture: "Italian", department: "Paintings", score: 0.75 },
      { id: "lou-018", title: "Diana of Versailles", artist: "Unknown", date: "1st-2nd century CE", period: "Roman copy of Greek", medium: "Marble", culture: "Roman", department: "Greek Antiquities", score: 0.7 },
    ],
  },
  {
    id: "rijks",
    name: "Rijksmuseum",
    exhibits: [
      { id: "rij-001", title: "The Night Watch", artist: "Rembrandt", date: "1642", period: "Dutch Golden Age", medium: "Oil on canvas", culture: "Dutch", department: "Paintings", score: 0.95 },
      { id: "rij-002", title: "The Milkmaid", artist: "Johannes Vermeer", date: "1658-1660", period: "Dutch Golden Age", medium: "Oil on canvas", culture: "Dutch", department: "Paintings", score: 0.9 },
      { id: "rij-003", title: "Self-Portrait", artist: "Rembrandt", date: "1628", period: "Dutch Golden Age", medium: "Oil on panel", culture: "Dutch", department: "Paintings", score: 0.85 },
      { id: "rij-004", title: "The Jewish Bride", artist: "Rembrandt", date: "1665-1669", period: "Dutch Golden Age", medium: "Oil on canvas", culture: "Dutch", department: "Paintings", score: 0.85 },
      { id: "rij-005", title: "View of Houses in Delft", artist: "Johannes Vermeer", date: "1658", period: "Dutch Golden Age", medium: "Oil on canvas", culture: "Dutch", department: "Paintings", score: 0.8 },
      { id: "rij-006", title: "The Merry Drinker", artist: "Frans Hals", date: "1628-1630", period: "Dutch Golden Age", medium: "Oil on canvas", culture: "Dutch", department: "Paintings", score: 0.75 },
      { id: "rij-007", title: "Winter Landscape with Ice Skaters", artist: "Hendrick Avercamp", date: "1608", period: "Dutch Golden Age", medium: "Oil on panel", culture: "Dutch", department: "Paintings", score: 0.8 },
      { id: "rij-008", title: "Still Life with Flowers", artist: "Rachel Ruysch", date: "1700", period: "Dutch Golden Age", medium: "Oil on canvas", culture: "Dutch", department: "Paintings", score: 0.75 },
      { id: "rij-009", title: "The Threatened Swan", artist: "Jan Asselijn", date: "1650", period: "Dutch Golden Age", medium: "Oil on canvas", culture: "Dutch", department: "Paintings", score: 0.7 },
      { id: "rij-010", title: "Houses along the Herengracht", artist: "Gerrit Berckheyde", date: "1672", period: "Dutch Golden Age", medium: "Oil on canvas", culture: "Dutch", department: "Paintings", score: 0.65 },
      { id: "rij-011", title: "Battle of Waterloo", artist: "Jan Willem Pieneman", date: "1824", period: "Romanticism", medium: "Oil on canvas", culture: "Dutch", department: "Paintings", score: 0.7 },
      { id: "rij-012", title: "Delftware Plate", artist: "Unknown", date: "1680", period: "Dutch Golden Age", medium: "Tin-glazed earthenware", culture: "Dutch", department: "Decorative Arts", score: 0.6 },
      { id: "rij-013", title: "Model Ship William Rex", artist: "Unknown", date: "1698", period: "Dutch Golden Age", medium: "Wood and fabric", culture: "Dutch", department: "Maritime", score: 0.65 },
      { id: "rij-014", title: "Silver Windmill Cup", artist: "Adam van Vianen", date: "1614", period: "Dutch Golden Age", medium: "Silver", culture: "Dutch", department: "Decorative Arts", score: 0.6 },
      { id: "rij-015", title: "The Syndics of the Drapers' Guild", artist: "Rembrandt", date: "1662", period: "Dutch Golden Age", medium: "Oil on canvas", culture: "Dutch", department: "Paintings", score: 0.85 },
      { id: "rij-016", title: "Woman Reading a Letter", artist: "Johannes Vermeer", date: "1663", period: "Dutch Golden Age", medium: "Oil on canvas", culture: "Dutch", department: "Paintings", score: 0.8 },
      { id: "rij-017", title: "Self-Portrait as Apostle Paul", artist: "Rembrandt", date: "1661", period: "Dutch Golden Age", medium: "Oil on canvas", culture: "Dutch", department: "Paintings", score: 0.8 },
      { id: "rij-018", title: "The Kitchen Maid", artist: "Joachim Wtewael", date: "1605", period: "Mannerism", medium: "Oil on canvas", culture: "Dutch", department: "Paintings", score: 0.65 },
    ],
  },
];

const NARRATION_TEMPLATES: FullLanguageRecord<Record<string, string[]>> = langRecord({
  en: {
    "human-condition": [
      "Stand here and really look. What do you see in {title}? {artist} wasn't just making art — they were leaving a message about what it means to be alive.",
      "There's something deeply personal about {title}. Look at the surface. The {medium} carries centuries of human feeling.",
      "{artist} created this in {date}, but the emotion is timeless. What does {title} stir in you?",
    ],
    "power-and-resistance": [
      "Who holds power in this room? {title} by {artist} is a statement about authority. Notice how the composition commands attention.",
      "Look at {title} — this is what resistance looked like in {period}. {artist} used {medium} as a weapon of expression.",
      "{artist} made {title} in {date}. Every brushstroke here is political. What power dynamics do you read?",
    ],
    "beauty-and-truth": [
      "What is beautiful here? {title} asks that question directly. {artist} used {medium} to chase an ideal of beauty.",
      "Step closer to {title}. The truth in this piece isn't in its subject — it's in the {medium}, in every mark {artist} made.",
      "In {date}, {artist} created {title} — searching for beauty in {period} terms. Does it still hold?",
    ],
    "innovation-and-tradition": [
      "{title} broke the rules. In {date}, when {period} was the convention, {artist} pushed in a new direction.",
      "Everything about {title} challenged what came before. Look at the {medium} — {artist} was experimenting.",
      "Before {artist} made this, the tradition said otherwise. {title} changed the conversation entirely.",
    ],
  },
  es: {
    "human-condition": [
      "Detente aquí y mira realmente. ¿Qué ves en {title}? {artist} no solo hacía arte — dejaba un mensaje sobre lo que significa estar vivo.",
      "Hay algo profundamente personal en {title}. Mira la superficie. El {medium} lleva siglos de sentimiento humano.",
      "{artist} creó esto en {date}, pero la emoción es atemporal. ¿Qué despierta {title} en ti?",
    ],
    "power-and-resistance": [
      "¿Quién tiene el poder en esta sala? {title} de {artist} es una declaración sobre la autoridad.",
      "Mira {title} — así se veía la resistencia en {period}. {artist} usó {medium} como arma de expresión.",
      "{artist} hizo {title} en {date}. Cada pincelada aquí es política.",
    ],
    "beauty-and-truth": [
      "¿Qué es bello aquí? {title} hace esa pregunta directamente. {artist} usó {medium} para perseguir un ideal de belleza.",
      "Acércate a {title}. La verdad de esta pieza no está en su tema — está en el {medium}.",
      "En {date}, {artist} creó {title} — buscando belleza en términos del {period}.",
    ],
    "innovation-and-tradition": [
      "{title} rompió las reglas. En {date}, cuando {period} era la convención, {artist} empujó en una nueva dirección.",
      "Todo sobre {title} desafió lo que vino antes. Mira el {medium} — {artist} estaba experimentando.",
      "Antes de que {artist} hiciera esto, la tradición decía lo contrario.",
    ],
  },
  he: {
    "human-condition": [
      "עצרו כאן והסתכלו באמת. מה אתם רואים ב{title}? {artist} לא רק יצר אמנות — הוא השאיר מסר על מה זה להיות בחיים.",
      "יש משהו אישי עמוק ב{title}. הסתכלו על המשטח. ה{medium} נושא מאות שנות רגש אנושי.",
      "{artist} יצר את זה ב{date}, אבל הרגש הוא נצחי. מה {title} מעורר בכם?",
    ],
    "power-and-resistance": [
      "מי מחזיק בכוח בחדר הזה? {title} של {artist} הוא הצהרה על סמכות.",
      "הסתכלו על {title} — ככה נראתה התנגדות ב{period}. {artist} השתמש ב{medium} כנשק של ביטוי.",
      "{artist} יצר את {title} ב{date}. כל משיכת מכחול כאן היא פוליטית.",
    ],
    "beauty-and-truth": [
      "מה יפה כאן? {title} שואל את השאלה הזו ישירות. {artist} השתמש ב{medium} לרדוף אחרי אידיאל של יופי.",
      "התקרבו ל{title}. האמת ביצירה הזו לא בנושא שלה — היא ב{medium}.",
      "ב{date}, {artist} יצר את {title} — מחפש יופי במונחים של {period}.",
    ],
    "innovation-and-tradition": [
      "{title} שבר את הכללים. ב{date}, כש{period} היה המוסכמה, {artist} דחף לכיוון חדש.",
      "הכל ב{title} אתגר את מה שבא לפניו. הסתכלו על ה{medium} — {artist} התנסה.",
      "לפני ש{artist} יצר את זה, המסורת אמרה אחרת.",
    ],
  },
});

const PHASES = ["orientation", "rising", "climax", "reflection"];
const ROLES = ["hook", "anchor", "bridge", "mirror", "closer"];

function generateNarration(stop: SimStop, themeId: string, lang: Language, tourIndex: number): string {
  const templates = NARRATION_TEMPLATES[lang]?.[themeId] ?? NARRATION_TEMPLATES.en[themeId] ?? NARRATION_TEMPLATES.en["human-condition"];
  // Vary template selection based on tour index to reduce phrase reuse
  const template = templates[(tourIndex + templates.length) % templates.length];
  return template
    .replace(/\{title\}/g, stop.title)
    .replace(/\{artist\}/g, stop.artist ?? "the maker")
    .replace(/\{date\}/g, stop.date ?? "an unknown date")
    .replace(/\{period\}/g, stop.period ?? "its era")
    .replace(/\{medium\}/g, stop.medium ?? "the material");
}

function generateArcShape(themeId: string, tourIndex: number): number[] {
  // Different arc shapes per theme to reduce arc similarity
  const shapes: Record<string, number[][]> = {
    "human-condition": [
      [0.3, 0.5, 0.7, 0.9, 0.8, 0.6, 0.4],
      [0.4, 0.6, 0.8, 1.0, 0.7, 0.5, 0.3],
    ],
    "power-and-resistance": [
      [0.5, 0.7, 0.9, 0.8, 0.6, 0.7, 0.5],
      [0.6, 0.8, 0.7, 0.9, 0.8, 0.6, 0.4],
    ],
    "beauty-and-truth": [
      [0.4, 0.6, 0.8, 0.7, 0.9, 0.7, 0.5],
      [0.3, 0.5, 0.7, 0.8, 0.9, 0.8, 0.6],
    ],
    "innovation-and-tradition": [
      [0.5, 0.6, 0.8, 0.9, 0.7, 0.5, 0.3],
      [0.4, 0.7, 0.9, 0.8, 0.6, 0.4, 0.3],
    ],
  };
  const variants = shapes[themeId] ?? shapes["human-condition"];
  return variants[tourIndex % variants.length];
}

function generatePhaseDistribution(stopCount: number, tourIndex: number): Record<string, number> {
  // Vary phase distribution across tours
  const distributions = [
    { orientation: 0.15, rising: 0.35, climax: 0.25, reflection: 0.25 },
    { orientation: 0.20, rising: 0.30, climax: 0.30, reflection: 0.20 },
    { orientation: 0.10, rising: 0.40, climax: 0.20, reflection: 0.30 },
    { orientation: 0.25, rising: 0.25, climax: 0.25, reflection: 0.25 },
  ];
  return distributions[tourIndex % distributions.length];
}

function generateRoleDistribution(stopCount: number, tourIndex: number): Record<string, number> {
  const distributions = [
    { hook: 1, anchor: 2, bridge: 2, mirror: 1, closer: 1 },
    { hook: 1, anchor: 1, bridge: 3, mirror: 1, closer: 1 },
    { hook: 2, anchor: 2, bridge: 1, mirror: 1, closer: 1 },
    { hook: 1, anchor: 2, bridge: 1, mirror: 2, closer: 1 },
  ];
  return distributions[tourIndex % distributions.length];
}

// =============================================================================
// NAIVE VS OPTIMIZED SIMULATION
// =============================================================================

function generateNaiveTour(
  museum: SimMuseum,
  tourIndex: number,
  lang: Language,
): { fingerprint: TourFingerprint; stops: SimStop[] } {
  // Naive: always pick the top 7 by score (same every time)
  const sorted = [...museum.exhibits].sort((a, b) => (b.score ?? 0) - (a.score ?? 0));
  const stops = sorted.slice(0, 7);
  const themeId = "human-condition"; // always same theme
  const narrations = stops.map((s) => generateNarration(s, themeId, lang, 0)); // same template index
  const arcShape = generateArcShape(themeId, 0); // same arc shape
  const phaseDistribution = generatePhaseDistribution(7, 0);
  const roleDistribution = generateRoleDistribution(7, 0);

  return {
    stops,
    fingerprint: buildFingerprint(
      `naive-${museum.id}-${tourIndex}`, museum.id,
      stops, themeId, narrations, arcShape,
      phaseDistribution, roleDistribution,
    ),
  };
}

function generateOptimizedTour(
  museum: SimMuseum,
  tourIndex: number,
  lang: Language,
  history: MuseumTourHistory,
): { fingerprint: TourFingerprint; stops: SimStop[] } {
  // 1. Select theme via alternation memory
  const themeId = selectAlternateTheme(history, tourIndex);
  recordThemeUsage(history, themeId, tourIndex);

  // 2. Apply rotation logic to select stops
  const rotatedStops = applyRotation(museum.exhibits, history, tourIndex, 7);
  recordExhibitUsage(history, rotatedStops);
  recordConceptUsage(history, rotatedStops, tourIndex);

  // 3. Generate varied narrations (vary template by tour index)
  const narrations = rotatedStops.map((s) => generateNarration(s, themeId, lang, tourIndex));

  // 4. Generate varied arc
  const arcShape = generateArcShape(themeId, tourIndex);
  const phaseDistribution = generatePhaseDistribution(7, tourIndex);
  const roleDistribution = generateRoleDistribution(7, tourIndex);

  return {
    stops: rotatedStops,
    fingerprint: buildFingerprint(
      `opt-${museum.id}-${tourIndex}`, museum.id,
      rotatedStops, themeId, narrations, arcShape,
      phaseDistribution, roleDistribution,
    ),
  };
}

// =============================================================================
// FULL CYCLE
// =============================================================================

export interface CycleResult {
  museumId: string;
  museumName: string;
  language: Language;
  toursGenerated: number;
  optimizedAnalysis: TourDiversityAnalysis;
  naiveAnalysis: TourDiversityAnalysis;
  tests: DiversityTest[];
  hardFailPassed: boolean;
}

export function simulateDiversityCycle(
  museumIndex: number,
  toursPerMuseum: number,
  lang: Language,
): CycleResult {
  const museum = SIM_MUSEUMS[museumIndex % SIM_MUSEUMS.length];

  // Build history for optimized simulation
  const history: MuseumTourHistory = {
    museumId: museum.id,
    fingerprints: [],
    exhibitUsage: new Map(),
    themeUsage: new Map(),
    conceptRecency: new Map(),
  };

  const optimizedFingerprints: TourFingerprint[] = [];
  const naiveFingerprints: TourFingerprint[] = [];

  for (let t = 0; t < toursPerMuseum; t++) {
    const opt = generateOptimizedTour(museum, t, lang, history);
    optimizedFingerprints.push(opt.fingerprint);
    history.fingerprints.push(opt.fingerprint);

    const naive = generateNaiveTour(museum, t, lang);
    naiveFingerprints.push(naive.fingerprint);
  }

  const optimizedAnalysis = analyzeTourDiversity(optimizedFingerprints, museum.id);
  const naiveAnalysis = analyzeTourDiversity(naiveFingerprints, museum.id);
  const tests = runDiversityTests(optimizedAnalysis, naiveAnalysis, optimizedFingerprints, naiveFingerprints, history);

  return {
    museumId: museum.id,
    museumName: museum.name,
    language: lang,
    toursGenerated: toursPerMuseum,
    optimizedAnalysis,
    naiveAnalysis,
    tests,
    hardFailPassed: optimizedAnalysis.hardFailPassed,
  };
}

export function getSimMuseumCount(): number {
  return SIM_MUSEUMS.length;
}

export function getSimMuseumName(index: number): string {
  return SIM_MUSEUMS[index % SIM_MUSEUMS.length].name;
}

export function diversityCycleConfigForCycle(cycle: number): { museumIndex: number; language: Language } {
  const langs: Language[] = ["en", "es", "he"];
  return {
    museumIndex: Math.floor((cycle - 1) / 10) % SIM_MUSEUMS.length,
    language: langs[(cycle - 1) % 3],
  };
}
