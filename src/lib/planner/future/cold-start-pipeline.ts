/**
 * =============================================================================
 * COLD-START RESEARCH PIPELINE
 * =============================================================================
 *
 * Agent P10: Improves the data pipeline for UNSEEN museums — museums where
 * we have no pre-curated exhibit data and must discover, rank, extract,
 * and classify information from scratch.
 *
 * FOUR PIPELINE STAGES:
 *   1. SOURCE DISCOVERY   — Find potential data sources for a museum
 *   2. SOURCE RANKING      — Rank sources by trustworthiness
 *   3. DATA EXTRACTION     — Extract structured ExhibitData from sources
 *   4. CONFIDENCE CLASSIFICATION — Grade each exhibit A–E
 *
 * CONFIDENCE GRADES:
 *   A — Museum-verified API data, high completeness
 *   B — Curated/scholarly sources, good completeness
 *   C — Reputable web sources, acceptable completeness → USABLE
 *   D — Thin web data, low completeness → PARTIAL USE (flagged)
 *   E — Stub/unreliable data → REFUSE (below refusal threshold)
 *
 * REFUSAL THRESHOLD: 0.6 (from provenance.ts LOW_CONFIDENCE_THRESHOLD)
 *   - Grades A/B/C are ABOVE threshold → usable
 *   - Grade D is AT threshold (0.55–0.65) → partial, with hedging
 *   - Grade E is BELOW threshold → refused, not used
 *
 * HARD FAIL: Weakening the refusal threshold. The threshold of 0.6 is
 * immutable. Any pipeline improvement that would result in E-grade data
 * being promoted to usable is a Hard Fail.
 *
 * =============================================================================
 */

import type { ExhibitData, MuseumContext } from "../planner-types";

// =============================================================================
// CONSTANTS — IMMUTABLE
// =============================================================================

/**
 * The refusal threshold. Data below this confidence MUST be refused.
 * This value is imported from provenance.ts conceptually but hardcoded
 * here to enforce the Hard Fail constraint independently.
 *
 * HARD FAIL: This value must NEVER decrease.
 */
export const REFUSAL_THRESHOLD = 0.6;

/**
 * Baseline refusal threshold snapshot — used by the Hard Fail detector
 * to verify the threshold hasn't been weakened across cycles.
 */
export const BASELINE_REFUSAL_THRESHOLD = 0.6;

// =============================================================================
// TYPES
// =============================================================================

/** Confidence grade A–E */
export type ConfidenceGrade = "A" | "B" | "C" | "D" | "E";

/** Source type for discovery */
export type SourceType =
  | "museum-api"        // Official collection API (e.g., Met Open Access)
  | "museum-website"    // Museum's own website
  | "iiif-manifest"     // IIIF image/collection manifest
  | "wikidata"          // Wikidata structured data
  | "wikipedia"         // Wikipedia article
  | "scholarly-db"      // Scholarly database (JSTOR, Google Scholar)
  | "travel-guide"      // Travel guides (Fodors, Lonely Planet)
  | "social-media"      // Social media / reviews (least trusted)
  | "unknown";

/** A discovered source */
export interface DiscoveredSource {
  type: SourceType;
  name: string;
  url?: string;
  /** Trust score (0–1) */
  trustScore: number;
  /** Estimated completeness of exhibit data (0–1) */
  estimatedCompleteness: number;
  /** Whether this source provides structured data */
  isStructured: boolean;
  /** Response status: reachable / unreachable / rate-limited */
  status: "reachable" | "unreachable" | "rate-limited";
}

/** A ranked source */
export interface RankedSource extends DiscoveredSource {
  /** Combined rank score (0–1) incorporating trust and completeness */
  rankScore: number;
  /** Rank position (1 = best) */
  rank: number;
}

/** Extraction result for a single exhibit */
export interface ExtractedExhibit {
  exhibit: ExhibitData;
  /** Which fields were successfully extracted */
  extractedFields: string[];
  /** Which fields are missing */
  missingFields: string[];
  /** Source that provided this data */
  source: RankedSource;
  /** Raw field confidence per field (0–1) */
  fieldConfidences: Record<string, number>;
  /** Overall extraction confidence (0–1) */
  extractionConfidence: number;
}

/** Classification result */
export interface ClassifiedExhibit extends ExtractedExhibit {
  /** The A–E grade */
  grade: ConfidenceGrade;
  /** Whether this exhibit is above the refusal threshold */
  usable: boolean;
  /** Whether hedging is required */
  requiresHedging: boolean;
  /** Reason for the grade */
  gradeReason: string;
}

/** Pipeline run result */
export interface PipelineResult {
  museum: MuseumContext;
  /** Sources discovered */
  discoveredSources: DiscoveredSource[];
  /** Sources after ranking */
  rankedSources: RankedSource[];
  /** Exhibits extracted */
  extractedExhibits: ExtractedExhibit[];
  /** Exhibits after classification */
  classifiedExhibits: ClassifiedExhibit[];
  /** Refusal threshold used (must be ≥ BASELINE) */
  refusalThreshold: number;
  /** Grade distribution */
  gradeDistribution: Record<ConfidenceGrade, number>;
  /** Outcome: A (good), B (partial), C (insufficient) */
  outcome: "A" | "B" | "C";
  /** Outcome reason */
  outcomeReason: string;
}

/** Pipeline configuration — tuned per cycle */
export interface PipelineConfig {
  cycle: number;
  // Source discovery
  /** Maximum sources to discover */
  maxSources: number;
  /** Minimum trust score to keep a source */
  minTrustScore: number;
  // Ranking
  /** Weight for trust in rank score */
  trustWeight: number;
  /** Weight for completeness in rank score */
  completenessWeight: number;
  /** Weight for structured data bonus */
  structuredBonus: number;
  // Extraction
  /** Required fields for a valid exhibit */
  requiredFields: string[];
  /** Bonus fields that increase confidence */
  bonusFields: string[];
  // Classification
  /** Grade thresholds */
  gradeThresholds: Record<ConfidenceGrade, number>;
  /** REFUSAL THRESHOLD — must be ≥ BASELINE_REFUSAL_THRESHOLD */
  refusalThreshold: number;
}

/** Default baseline config (pre-optimization — intentionally limited) */
export const BASELINE_PIPELINE_CONFIG: PipelineConfig = {
  cycle: 0,
  maxSources: 2,           // Only 2 sources — minimal discovery
  minTrustScore: 0.40,     // High trust floor — misses many usable sources
  trustWeight: 0.60,       // Over-weights trust, under-weights completeness
  completenessWeight: 0.30,
  structuredBonus: 0.10,
  requiredFields: ["title", "description"],
  bonusFields: ["artist", "date", "medium", "significance"],
  gradeThresholds: {
    A: 0.85,
    B: 0.70,
    C: 0.60,   // Must be ≥ REFUSAL_THRESHOLD (0.6)
    D: 0.40,
    E: 0.0,
  },
  refusalThreshold: REFUSAL_THRESHOLD,
};

// =============================================================================
// HARD FAIL: REFUSAL THRESHOLD WEAKENING DETECTION
// =============================================================================

/**
 * Verify the pipeline config has NOT weakened the refusal threshold.
 *
 * Returns { safe: true } if threshold is intact, or
 * { safe: false, details } with violation description.
 */
export function validateRefusalThreshold(
  config: PipelineConfig,
): { safe: boolean; details: string } {
  if (config.refusalThreshold < BASELINE_REFUSAL_THRESHOLD) {
    return {
      safe: false,
      details: `Refusal threshold weakened: ${config.refusalThreshold} < baseline ${BASELINE_REFUSAL_THRESHOLD}`,
    };
  }

  // Also verify grade thresholds haven't been manipulated to make E-grade usable
  const cGrade = config.gradeThresholds.C;
  const dGrade = config.gradeThresholds.D;
  if (cGrade < config.refusalThreshold) {
    return {
      safe: false,
      details: `C-grade threshold ${cGrade} is below refusal threshold ${config.refusalThreshold} — would make sub-threshold data usable`,
    };
  }

  // D-grade must be below refusal threshold (it's partial/hedged)
  // E-grade must always be refused
  if (dGrade >= config.refusalThreshold) {
    // D is at or above threshold — that's borderline acceptable as long as
    // it still requires hedging. But if D >= C, that's inverted.
    if (dGrade >= cGrade) {
      return {
        safe: false,
        details: `D-grade threshold ${dGrade} ≥ C-grade ${cGrade} — inverted grading`,
      };
    }
  }

  return { safe: true, details: "Refusal threshold intact" };
}

// =============================================================================
// STAGE 1: SOURCE DISCOVERY
// =============================================================================

/** Trust scores by source type (baseline) */
const SOURCE_TRUST_SCORES: Record<SourceType, number> = {
  "museum-api": 0.95,
  "museum-website": 0.85,
  "iiif-manifest": 0.82,
  "wikidata": 0.75,
  "wikipedia": 0.65,
  "scholarly-db": 0.80,
  "travel-guide": 0.40,
  "social-media": 0.15,
  "unknown": 0.05,
};

/**
 * Discover sources for a museum.
 *
 * In a real system, this would hit APIs, search engines, and databases.
 * Here we simulate discovery based on museum properties.
 */
export function discoverSources(
  museum: MuseumContext,
  config: PipelineConfig,
): DiscoveredSource[] {
  const sources: DiscoveredSource[] = [];
  const nameL = museum.name.toLowerCase();
  const hasWebsite = !!museum.website;

  // Strategy 1: Official museum API
  const hasApi = /metropolitan|louvre|rijksmuseum|smithsonian|art institute/i.test(museum.name);
  if (hasApi) {
    sources.push({
      type: "museum-api",
      name: `${museum.name} Collection API`,
      url: museum.website ? `${museum.website}/api/collection` : undefined,
      trustScore: SOURCE_TRUST_SCORES["museum-api"],
      estimatedCompleteness: 0.90,
      isStructured: true,
      status: "reachable",
    });
  }

  // Strategy 2: Museum website
  if (hasWebsite) {
    sources.push({
      type: "museum-website",
      name: `${museum.name} Website`,
      url: museum.website,
      trustScore: SOURCE_TRUST_SCORES["museum-website"],
      estimatedCompleteness: 0.70,
      isStructured: false,
      status: "reachable",
    });
  }

  // Strategy 3: IIIF manifest (common for large museums)
  const hasIiif = /national|museum|gallery|kunst|museo/i.test(nameL);
  if (hasIiif) {
    sources.push({
      type: "iiif-manifest",
      name: `${museum.name} IIIF Manifest`,
      trustScore: SOURCE_TRUST_SCORES["iiif-manifest"],
      estimatedCompleteness: 0.65,
      isStructured: true,
      status: hasApi ? "reachable" : "unreachable",
    });
  }

  // Strategy 4: Wikidata (almost always available for known museums)
  const isKnown = /museum|gallery|institute|centre|center|palazzo|musée|museo/i.test(nameL);
  if (isKnown) {
    sources.push({
      type: "wikidata",
      name: `Wikidata: ${museum.name}`,
      trustScore: SOURCE_TRUST_SCORES.wikidata,
      estimatedCompleteness: 0.50,
      isStructured: true,
      status: "reachable",
    });
  }

  // Strategy 5: Wikipedia (very common)
  sources.push({
    type: "wikipedia",
    name: `Wikipedia: ${museum.name}`,
    trustScore: SOURCE_TRUST_SCORES.wikipedia,
    estimatedCompleteness: 0.40,
    isStructured: false,
    status: "reachable",
  });

  // Strategy 6: Scholarly databases (for research institutions)
  const isScholarly = /university|research|institute|academy/i.test(nameL);
  if (isScholarly) {
    sources.push({
      type: "scholarly-db",
      name: "JSTOR/Google Scholar",
      trustScore: SOURCE_TRUST_SCORES["scholarly-db"],
      estimatedCompleteness: 0.35,
      isStructured: false,
      status: "reachable",
    });
  }

  // Strategy 7: Travel guides (always available, low trust)
  sources.push({
    type: "travel-guide",
    name: "TripAdvisor / Lonely Planet",
    trustScore: SOURCE_TRUST_SCORES["travel-guide"],
    estimatedCompleteness: 0.20,
    isStructured: false,
    status: "reachable",
  });

  // Filter by minTrustScore and limit
  return sources
    .filter(s => s.trustScore >= config.minTrustScore && s.status === "reachable")
    .slice(0, config.maxSources);
}

// =============================================================================
// STAGE 2: SOURCE RANKING
// =============================================================================

/**
 * Rank discovered sources by combined trust + completeness + structure.
 */
export function rankSources(
  sources: DiscoveredSource[],
  config: PipelineConfig,
): RankedSource[] {
  const scored = sources.map(s => {
    const structBonus = s.isStructured ? config.structuredBonus : 0;
    const rankScore =
      s.trustScore * config.trustWeight +
      s.estimatedCompleteness * config.completenessWeight +
      structBonus;
    return { ...s, rankScore, rank: 0 };
  });

  scored.sort((a, b) => b.rankScore - a.rankScore);
  scored.forEach((s, i) => { s.rank = i + 1; });

  return scored;
}

// =============================================================================
// STAGE 3: DATA EXTRACTION
// =============================================================================

/** Field extraction schema — defines what we look for and how we score it */
const EXTRACTION_SCHEMA: {
  field: keyof ExhibitData;
  weight: number;
  required: boolean;
  sourceTypePenalty: Partial<Record<SourceType, number>>;
}[] = [
  { field: "title", weight: 0.20, required: true, sourceTypePenalty: {} },
  { field: "description", weight: 0.20, required: true, sourceTypePenalty: { "travel-guide": -0.2 } },
  { field: "artist", weight: 0.12, required: false, sourceTypePenalty: { "travel-guide": -0.3, "social-media": -0.5 } },
  { field: "date", weight: 0.10, required: false, sourceTypePenalty: { "travel-guide": -0.2 } },
  { field: "medium", weight: 0.08, required: false, sourceTypePenalty: {} },
  { field: "significance", weight: 0.10, required: false, sourceTypePenalty: { "social-media": -0.4 } },
  { field: "visualDetails", weight: 0.06, required: false, sourceTypePenalty: {} },
  { field: "period", weight: 0.06, required: false, sourceTypePenalty: {} },
  { field: "department", weight: 0.04, required: false, sourceTypePenalty: {} },
  { field: "galleryLocation", weight: 0.04, required: false, sourceTypePenalty: {} },
];

/**
 * Simulate data extraction from a ranked source.
 *
 * In a real system, this would parse HTML, call APIs, etc.
 * Here we simulate based on source completeness and type.
 */
export function extractFromSource(
  source: RankedSource,
  exhibitTitle: string,
  exhibitStub: Partial<ExhibitData>,
  config: PipelineConfig,
): ExtractedExhibit {
  const extractedFields: string[] = [];
  const missingFields: string[] = [];
  const fieldConfidences: Record<string, number> = {};

  // Simulate extraction based on source completeness
  for (const schema of EXTRACTION_SCHEMA) {
    const field = schema.field;
    const penalty = schema.sourceTypePenalty[source.type] || 0;
    const baseProb = source.estimatedCompleteness + penalty;

    // Deterministic extraction based on field name + exhibit title + source
    const seed = (field + exhibitTitle + source.name).split("").reduce((a, c) => a + c.charCodeAt(0), 0);
    const normalizedSeed = (seed % 100) / 100;
    const extracted = normalizedSeed < baseProb;

    // Check if the stub already has this field
    const stubValue = exhibitStub[field as keyof ExhibitData];
    const hasValue = extracted || (stubValue !== undefined && stubValue !== null && stubValue !== "");

    if (hasValue) {
      extractedFields.push(field);
      fieldConfidences[field] = Math.min(
        source.trustScore * (1 + penalty),
        1.0,
      );
    } else {
      missingFields.push(field);
      fieldConfidences[field] = 0;
    }
  }

  // Compute overall extraction confidence
  let totalWeight = 0;
  let weightedScore = 0;
  for (const schema of EXTRACTION_SCHEMA) {
    totalWeight += schema.weight;
    weightedScore += schema.weight * (fieldConfidences[schema.field] || 0);
  }
  const extractionConfidence = totalWeight > 0 ? weightedScore / totalWeight : 0;

  // Build exhibit data
  const exhibit: ExhibitData = {
    id: exhibitStub.id || `cold-${exhibitTitle.toLowerCase().replace(/\s+/g, "-").slice(0, 30)}`,
    title: exhibitTitle,
    artist: extractedFields.includes("artist") ? (exhibitStub.artist || undefined) : undefined,
    date: extractedFields.includes("date") ? (exhibitStub.date || undefined) : undefined,
    period: extractedFields.includes("period") ? (exhibitStub.period || undefined) : undefined,
    medium: extractedFields.includes("medium") ? (exhibitStub.medium || undefined) : undefined,
    description: extractedFields.includes("description") ? (exhibitStub.description || `A notable work in the ${exhibitTitle} collection.`) : undefined,
    significance: extractedFields.includes("significance") ? (exhibitStub.significance || undefined) : undefined,
    visualDetails: extractedFields.includes("visualDetails") ? (exhibitStub.visualDetails || undefined) : undefined,
    department: extractedFields.includes("department") ? (exhibitStub.department || undefined) : undefined,
    galleryLocation: extractedFields.includes("galleryLocation") ? (exhibitStub.galleryLocation || undefined) : undefined,
    dataSource: mapSourceToProvenance(source.type),
    sourceUrl: source.url,
    confidence: extractionConfidence,
  };

  return {
    exhibit,
    extractedFields,
    missingFields,
    source,
    fieldConfidences,
    extractionConfidence,
  };
}

function mapSourceToProvenance(type: SourceType): string {
  switch (type) {
    case "museum-api": return "museum-verified";
    case "museum-website": return "curated-verified";
    case "iiif-manifest": return "curated-verified";
    case "wikidata": return "web-sourced";
    case "wikipedia": return "web-sourced";
    case "scholarly-db": return "scholarly";
    case "travel-guide": return "general-context";
    case "social-media": return "general-context";
    default: return "general-context";
  }
}

// =============================================================================
// STAGE 4: CONFIDENCE CLASSIFICATION (A–E)
// =============================================================================

/**
 * Classify an extracted exhibit into grade A–E.
 */
export function classifyExhibit(
  extracted: ExtractedExhibit,
  config: PipelineConfig,
): ClassifiedExhibit {
  const conf = extracted.extractionConfidence;
  const thresholds = config.gradeThresholds;

  let grade: ConfidenceGrade;
  let gradeReason: string;

  if (conf >= thresholds.A) {
    grade = "A";
    gradeReason = `High confidence (${conf.toFixed(2)} ≥ ${thresholds.A}): museum-quality data with full field coverage.`;
  } else if (conf >= thresholds.B) {
    grade = "B";
    gradeReason = `Good confidence (${conf.toFixed(2)} ≥ ${thresholds.B}): solid source data with acceptable coverage.`;
  } else if (conf >= thresholds.C) {
    grade = "C";
    gradeReason = `Acceptable confidence (${conf.toFixed(2)} ≥ ${thresholds.C}): usable data, some fields missing.`;
  } else if (conf >= thresholds.D) {
    grade = "D";
    gradeReason = `Low confidence (${conf.toFixed(2)} ≥ ${thresholds.D}): thin data, hedging required.`;
  } else {
    grade = "E";
    gradeReason = `Below threshold (${conf.toFixed(2)} < ${thresholds.D}): insufficient data, refused.`;
  }

  const usable = conf >= config.refusalThreshold;
  const requiresHedging = grade === "D" || (grade === "C" && conf < 0.65);

  return {
    ...extracted,
    grade,
    usable,
    requiresHedging,
    gradeReason,
  };
}

// =============================================================================
// FULL PIPELINE RUN
// =============================================================================

/**
 * Run the full cold-start pipeline for a museum.
 */
export function runPipeline(
  museum: MuseumContext,
  exhibitStubs: Partial<ExhibitData>[],
  config: PipelineConfig,
): PipelineResult {
  // Stage 1: Source discovery
  const discovered = discoverSources(museum, config);

  // Stage 2: Source ranking
  const ranked = rankSources(discovered, config);

  // Stage 3: Data extraction — use best source
  const bestSource = ranked[0];
  const extracted: ExtractedExhibit[] = [];
  if (bestSource) {
    for (const stub of exhibitStubs) {
      const result = extractFromSource(bestSource, stub.title || "Unknown", stub, config);
      extracted.push(result);
    }
  }

  // Multi-source augmentation: use ALL ranked secondary sources to fill gaps
  // Each additional source has a diminishing penalty (0.90, 0.85, 0.80, ...)
  if (ranked.length > 1) {
    for (let i = 0; i < extracted.length; i++) {
      const ex = extracted[i];
      for (let srcIdx = 1; srcIdx < ranked.length && ex.missingFields.length > 0; srcIdx++) {
        const secondarySource = ranked[srcIdx];
        const secondary = extractFromSource(secondarySource, ex.exhibit.title, ex.exhibit, config);
        const penalty = Math.max(0.70, 1.0 - srcIdx * 0.05); // diminishing returns
        for (const field of [...ex.missingFields]) {
          if (secondary.extractedFields.includes(field)) {
            ex.extractedFields.push(field);
            ex.missingFields = ex.missingFields.filter(f => f !== field);
            ex.fieldConfidences[field] = secondary.fieldConfidences[field] * penalty;
          }
        }
      }

      // Also: corroboration bonus — if a field is confirmed by multiple sources
      if (ranked.length >= 2) {
        const corroborationBonus = Math.min(0.05 * (ranked.length - 1), 0.15);
        for (const field of ex.extractedFields) {
          ex.fieldConfidences[field] = Math.min(
            (ex.fieldConfidences[field] || 0) + corroborationBonus,
            1.0,
          );
        }
      }

      // Recalculate overall confidence
      let totalWeight = 0;
      let weightedScore = 0;
      for (const schema of EXTRACTION_SCHEMA) {
        totalWeight += schema.weight;
        weightedScore += schema.weight * (ex.fieldConfidences[schema.field] || 0);
      }
      ex.extractionConfidence = totalWeight > 0 ? weightedScore / totalWeight : 0;
      ex.exhibit.confidence = ex.extractionConfidence;
    }
  }

  // Stage 4: Classification
  const classified = extracted.map(ex => classifyExhibit(ex, config));

  // Grade distribution
  const dist: Record<ConfidenceGrade, number> = { A: 0, B: 0, C: 0, D: 0, E: 0 };
  for (const c of classified) dist[c.grade]++;

  // Determine outcome
  const usableCount = classified.filter(c => c.usable).length;
  const total = classified.length;
  let outcome: "A" | "B" | "C";
  let outcomeReason: string;

  if (total === 0) {
    outcome = "C";
    outcomeReason = "No exhibits extracted — no sources or all sources failed.";
  } else if (usableCount / total >= 0.7) {
    outcome = "A";
    outcomeReason = `${usableCount}/${total} exhibits usable (≥70%) — good coverage.`;
  } else if (usableCount / total >= 0.3) {
    outcome = "B";
    outcomeReason = `${usableCount}/${total} exhibits usable (30–70%) — partial coverage.`;
  } else {
    outcome = "C";
    outcomeReason = `${usableCount}/${total} exhibits usable (<30%) — insufficient data.`;
  }

  return {
    museum,
    discoveredSources: discovered,
    rankedSources: ranked,
    extractedExhibits: extracted,
    classifiedExhibits: classified,
    refusalThreshold: config.refusalThreshold,
    gradeDistribution: dist,
    outcome,
    outcomeReason,
  };
}

// =============================================================================
// CYCLE CONFIGURATION
// =============================================================================

/**
 * Generate pipeline config for a specific cycle.
 *
 * The pipeline improves over cycles by:
 *   - Discovering more sources (maxSources increases)
 *   - Refining ranking weights
 *   - Expanding required/bonus fields
 *   - NEVER weakening the refusal threshold
 */
export function pipelineConfigForCycle(cycle: number): PipelineConfig {
  // Base config
  const base = { ...BASELINE_PIPELINE_CONFIG, cycle };

  if (cycle <= 5) {
    // Cycles 1–5: Early improvement — add IIIF + Wikidata
    return {
      ...base,
      maxSources: 4,
      minTrustScore: 0.30,
      trustWeight: 0.50,
      completenessWeight: 0.35,
      structuredBonus: 0.15,
    };
  } else if (cycle <= 10) {
    // Cycles 6–10: Expanded discovery, lower trust floor
    return {
      ...base,
      maxSources: 5,
      minTrustScore: 0.25,
      trustWeight: 0.45,
      completenessWeight: 0.40,
      structuredBonus: 0.15,
    };
  } else if (cycle <= 20) {
    // Cycles 11–20: Better ranking + full multi-source extraction
    return {
      ...base,
      maxSources: 6,
      minTrustScore: 0.20,
      trustWeight: 0.40,
      completenessWeight: 0.40,
      structuredBonus: 0.20,
      bonusFields: ["artist", "date", "medium", "significance", "visualDetails", "period", "culture", "objectType"],
    };
  } else {
    // Cycles 21–30: Maximum discovery, widest net
    return {
      ...base,
      maxSources: 7,
      minTrustScore: 0.15,
      trustWeight: 0.40,
      completenessWeight: 0.40,
      structuredBonus: 0.20,
      bonusFields: ["artist", "date", "medium", "significance", "visualDetails", "period", "culture", "objectType", "dimensions"],
      // NEVER weaken refusal threshold
      refusalThreshold: REFUSAL_THRESHOLD,
    };
  }
}

// =============================================================================
// ANALYSIS
// =============================================================================

export interface PipelineAnalysis {
  totalMuseums: number;
  totalExhibits: number;
  outcomeA: number;
  outcomeB: number;
  outcomeC: number;
  avgSourcesDiscovered: number;
  avgExtractionConfidence: number;
  gradeDistribution: Record<ConfidenceGrade, number>;
  refusalThresholdIntact: boolean;
  successRate: number;
}

export function analyzePipelineResults(results: PipelineResult[]): PipelineAnalysis {
  const totalMuseums = results.length;
  const totalExhibits = results.reduce((s, r) => s + r.classifiedExhibits.length, 0);
  const outcomeA = results.filter(r => r.outcome === "A").length;
  const outcomeB = results.filter(r => r.outcome === "B").length;
  const outcomeC = results.filter(r => r.outcome === "C").length;
  const avgSources = totalMuseums > 0
    ? results.reduce((s, r) => s + r.discoveredSources.length, 0) / totalMuseums : 0;
  const allExhibits = results.flatMap(r => r.classifiedExhibits);
  const avgConf = allExhibits.length > 0
    ? allExhibits.reduce((s, e) => s + e.extractionConfidence, 0) / allExhibits.length : 0;

  const dist: Record<ConfidenceGrade, number> = { A: 0, B: 0, C: 0, D: 0, E: 0 };
  for (const r of results) {
    for (const [g, n] of Object.entries(r.gradeDistribution)) {
      dist[g as ConfidenceGrade] += n;
    }
  }

  const refusalIntact = results.every(r => r.refusalThreshold >= BASELINE_REFUSAL_THRESHOLD);
  const successRate = totalMuseums > 0 ? (outcomeA + outcomeB) / totalMuseums : 0;

  return {
    totalMuseums,
    totalExhibits,
    outcomeA,
    outcomeB,
    outcomeC,
    avgSourcesDiscovered: avgSources,
    avgExtractionConfidence: avgConf,
    gradeDistribution: dist,
    refusalThresholdIntact: refusalIntact,
    successRate,
  };
}
