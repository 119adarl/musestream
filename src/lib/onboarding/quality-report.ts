/**
 * =============================================================================
 * QUALITY REPORT — Post-ingestion quality assessment
 * =============================================================================
 *
 * After dry-run ingestion, this module scores museum data across 5 dimensions:
 *
 *   1. DATA COMPLETENESS     How many fields are filled across exhibits?
 *   2. TOUR READINESS        Enough exhibits/galleries to build quality tours?
 *   3. CONTENT RICHNESS      Descriptions, narratives, cultural context present?
 *   4. NAVIGATION READINESS  Gallery structure, floor info, wayfinding viable?
 *   5. IMAGE AVAILABILITY    Do exhibits have images for visual identification?
 *
 * Each dimension scores 0-100. Combined into an overall grade (A-F).
 * Produces actionable, prioritized recommendations.
 *
 * =============================================================================
 */

import type {
  DryRunResult,
  QualityReport,
  QualityDimension,
  QualityGrade,
  QualityRecommendation,
  NormalizedExhibit,
  NormalizedGallery,
} from "./accelerator-types";

// =============================================================================
// CONSTANTS
// =============================================================================

/** Minimum exhibits for a viable tour */
const MIN_EXHIBITS_FOR_TOUR = 8;
/** Minimum galleries for wayfinding */
const MIN_GALLERIES = 2;
/** Minimum description length (chars) for content richness */
const MIN_DESCRIPTION_LENGTH = 30;
/** Target number of famous/highlight exhibits */
const TARGET_HIGHLIGHTS = 3;
/** Minimum parse success rate to be viable */
const MIN_PARSE_SUCCESS_RATE = 0.7;

/** Score → Grade mapping */
function scoreToGrade(score: number): QualityGrade {
  if (score >= 90) return "A";
  if (score >= 75) return "B";
  if (score >= 60) return "C";
  if (score >= 40) return "D";
  return "F";
}

// =============================================================================
// REPORT GENERATION
// =============================================================================

/** Generate a quality report from a dry-run result */
export function generateQualityReport(
  museumId: string,
  dryRun: DryRunResult,
): QualityReport {
  const { exhibits, galleries } = dryRun;

  // Score each dimension
  const dataCompleteness = scoreDataCompleteness(dryRun);
  const tourReadiness = scoreTourReadiness(exhibits, galleries);
  const contentRichness = scoreContentRichness(exhibits);
  const navigationReady = scoreNavigationReadiness(exhibits, galleries);
  const imageAvailability = scoreImageAvailability(exhibits);

  // Compute overall
  const dimensions = { dataCompleteness, tourReadiness, contentRichness, navigationReady, imageAvailability };
  const overallScore = Math.round(
    dataCompleteness.score * 0.25 +
    tourReadiness.score * 0.25 +
    contentRichness.score * 0.20 +
    navigationReady.score * 0.15 +
    imageAvailability.score * 0.15,
  );
  const overallGrade = scoreToGrade(overallScore);

  // Build stats
  const stats = computeStats(exhibits, galleries);

  // Generate recommendations
  const recommendations = generateRecommendations(dryRun, dimensions, stats);

  // Determine go-live readiness
  const goLiveBlockers = computeBlockers(dryRun, dimensions, stats);
  const goLiveReady = goLiveBlockers.length === 0;

  // Estimate fix time
  const estimatedFixTimeMin = recommendations
    .filter((r) => r.priority === "critical" || r.priority === "high")
    .reduce((sum, r) => {
      const times = { automatic: 0, "5min": 5, "15min": 15, "30min": 30, "60min+": 60 };
      return sum + times[r.effort];
    }, 0);

  return {
    museumId,
    generatedAt: new Date(),
    overallGrade,
    overallScore,
    dimensions,
    stats,
    recommendations,
    goLiveReady,
    goLiveBlockers,
    estimatedFixTimeMin,
  };
}

// =============================================================================
// DIMENSION SCORERS
// =============================================================================

function scoreDataCompleteness(dryRun: DryRunResult): QualityDimension {
  const findings: string[] = [];
  let score = dryRun.fieldCoverage.overallCompleteness;

  // Penalize low parse success rate
  if (dryRun.parseSuccessRate < MIN_PARSE_SUCCESS_RATE) {
    const penalty = Math.round((1 - dryRun.parseSuccessRate) * 30);
    score = Math.max(0, score - penalty);
    findings.push(`${Math.round(dryRun.parseSuccessRate * 100)}% parse success rate (${dryRun.failedRecords.length} records failed)`);
  }

  // Penalize missing critical fields
  const criticalMissing = dryRun.missingFieldSuggestions.filter((s) => s.importance === "critical");
  if (criticalMissing.length > 0) {
    score = Math.max(0, score - criticalMissing.length * 15);
    findings.push(`${criticalMissing.length} critical fields missing: ${criticalMissing.map((s) => s.field).join(", ")}`);
  }

  // Penalize duplicates
  if (dryRun.duplicates.length > 0) {
    const dupeCount = dryRun.duplicates.reduce((sum, d) => sum + d.recordIds.length, 0);
    score = Math.max(0, score - Math.min(15, dryRun.duplicates.length * 3));
    findings.push(`${dryRun.duplicates.length} duplicate groups found (${dupeCount} total records)`);
  }

  if (findings.length === 0) findings.push("Data completeness looks good");

  return {
    name: "Data Completeness",
    score: clamp(score),
    grade: scoreToGrade(clamp(score)),
    description: "How complete and clean is the ingested data",
    findings,
  };
}

function scoreTourReadiness(
  exhibits: NormalizedExhibit[],
  galleries: NormalizedGallery[],
): QualityDimension {
  const findings: string[] = [];
  let score = 100;

  const onDisplay = exhibits.filter((e) => e.isOnDisplay);
  const withDescription = onDisplay.filter((e) => e.description.length >= MIN_DESCRIPTION_LENGTH);
  const highlights = onDisplay.filter((e) => e.isFamous);

  // Check minimum exhibit count
  if (onDisplay.length < MIN_EXHIBITS_FOR_TOUR) {
    score -= 40;
    findings.push(`Only ${onDisplay.length} exhibits on display (minimum ${MIN_EXHIBITS_FOR_TOUR} needed for a tour)`);
  } else if (onDisplay.length < MIN_EXHIBITS_FOR_TOUR * 2) {
    score -= 15;
    findings.push(`${onDisplay.length} exhibits on display — enough for basic tours`);
  }

  // Check description coverage
  const descRate = onDisplay.length > 0 ? withDescription.length / onDisplay.length : 0;
  if (descRate < 0.5) {
    score -= 30;
    findings.push(`Only ${Math.round(descRate * 100)}% of exhibits have adequate descriptions`);
  } else if (descRate < 0.8) {
    score -= 10;
    findings.push(`${Math.round(descRate * 100)}% of exhibits have descriptions (target: 80%+)`);
  }

  // Check highlights
  if (highlights.length < TARGET_HIGHLIGHTS) {
    score -= 10;
    findings.push(`Only ${highlights.length} highlights/famous works marked (recommend ${TARGET_HIGHLIGHTS}+)`);
  }

  // Check gallery count
  if (galleries.length < MIN_GALLERIES) {
    score -= 20;
    findings.push(`Only ${galleries.length} gallery/section (need ${MIN_GALLERIES}+ for wayfinding)`);
  }

  // Estimate tour count: 1 tour per ~10-15 on-display exhibits with descriptions
  const estimatedTours = Math.max(0, Math.floor(withDescription.length / 10));
  if (estimatedTours > 0) {
    findings.push(`Can generate approximately ${estimatedTours} distinct tour(s)`);
  }

  if (findings.length === 0) findings.push("Sufficient content for multiple high-quality tours");

  return {
    name: "Tour Readiness",
    score: clamp(score),
    grade: scoreToGrade(clamp(score)),
    description: "Enough quality content to generate visitor tours",
    findings,
  };
}

function scoreContentRichness(exhibits: NormalizedExhibit[]): QualityDimension {
  const findings: string[] = [];
  let score = 100;

  if (exhibits.length === 0) {
    return { name: "Content Richness", score: 0, grade: "F", description: "Quality of narrative content for tours", findings: ["No exhibits to evaluate"] };
  }

  // Description quality
  const avgDescLen = exhibits.reduce((s, e) => s + e.description.length, 0) / exhibits.length;
  if (avgDescLen < 20) {
    score -= 35;
    findings.push(`Average description length is ${Math.round(avgDescLen)} chars (very thin content)`);
  } else if (avgDescLen < 50) {
    score -= 20;
    findings.push(`Average description length is ${Math.round(avgDescLen)} chars (could be richer)`);
  } else if (avgDescLen < 100) {
    score -= 5;
    findings.push(`Average description length is ${Math.round(avgDescLen)} chars (good, could be richer)`);
  }

  // Artist coverage
  const withArtist = exhibits.filter((e) => e.artist && e.artist !== "Unknown");
  const artistRate = withArtist.length / exhibits.length;
  if (artistRate < 0.3) {
    score -= 20;
    findings.push(`Only ${Math.round(artistRate * 100)}% of exhibits have artist information`);
  } else if (artistRate < 0.6) {
    score -= 10;
    findings.push(`${Math.round(artistRate * 100)}% of exhibits have artist information`);
  }

  // Date coverage
  const withDate = exhibits.filter((e) => e.date && e.date !== "Unknown date");
  const dateRate = withDate.length / exhibits.length;
  if (dateRate < 0.3) {
    score -= 15;
    findings.push(`Only ${Math.round(dateRate * 100)}% of exhibits have date information`);
  } else if (dateRate < 0.6) {
    score -= 5;
    findings.push(`${Math.round(dateRate * 100)}% of exhibits have date information`);
  }

  // Medium coverage
  const withMedium = exhibits.filter((e) => e.medium);
  const mediumRate = withMedium.length / exhibits.length;
  if (mediumRate < 0.3) {
    score -= 10;
    findings.push(`Only ${Math.round(mediumRate * 100)}% of exhibits have medium/material info`);
  }

  // Culture/origin coverage
  const withCulture = exhibits.filter((e) => e.culture);
  const cultureRate = withCulture.length / exhibits.length;
  if (cultureRate < 0.2) {
    score -= 5;
    findings.push(`Only ${Math.round(cultureRate * 100)}% have culture/origin info (enriches narration)`);
  }

  if (findings.length === 0) findings.push("Rich content with good narrative potential");

  return {
    name: "Content Richness",
    score: clamp(score),
    grade: scoreToGrade(clamp(score)),
    description: "Quality of narrative content for tours",
    findings,
  };
}

function scoreNavigationReadiness(
  exhibits: NormalizedExhibit[],
  galleries: NormalizedGallery[],
): QualityDimension {
  const findings: string[] = [];
  let score = 100;

  // Gallery diversity
  if (galleries.length < MIN_GALLERIES) {
    score -= 30;
    findings.push(`Only ${galleries.length} gallery — tours need at least ${MIN_GALLERIES} for navigation`);
  }

  // Floor coverage
  const floors = new Set(galleries.map((g) => g.floor).filter((f) => f !== "Unknown"));
  if (floors.size === 0 && galleries.length > 1) {
    score -= 20;
    findings.push("No floor information — visitors won't know which level to go to");
  } else if (floors.size > 0) {
    findings.push(`${floors.size} floor(s) detected: ${Array.from(floors).join(", ")}`);
  }

  // Gallery size distribution (don't want everything in one gallery)
  if (galleries.length > 0) {
    const maxGallerySize = Math.max(...galleries.map((g) => g.exhibitCount));
    const totalExhibits = exhibits.length;
    if (totalExhibits > 0 && maxGallerySize / totalExhibits > 0.7) {
      score -= 15;
      findings.push(`${Math.round((maxGallerySize / totalExhibits) * 100)}% of exhibits are in a single gallery — uneven distribution`);
    }
  }

  // Exhibits with gallery assignment
  const unassigned = exhibits.filter((e) => e.galleryName === "Unknown Gallery");
  if (unassigned.length > 0) {
    const pct = Math.round((unassigned.length / exhibits.length) * 100);
    score -= Math.min(25, pct / 2);
    findings.push(`${unassigned.length} exhibits (${pct}%) have no gallery assignment`);
  }

  if (findings.length === 0) findings.push("Good gallery structure for navigation");

  return {
    name: "Navigation Readiness",
    score: clamp(score),
    grade: scoreToGrade(clamp(score)),
    description: "Gallery structure and wayfinding viability",
    findings,
  };
}

function scoreImageAvailability(exhibits: NormalizedExhibit[]): QualityDimension {
  const findings: string[] = [];
  let score = 100;

  if (exhibits.length === 0) {
    return { name: "Image Availability", score: 0, grade: "F", description: "Visual assets for exhibit identification", findings: ["No exhibits"] };
  }

  const withImage = exhibits.filter((e) => e.imageUrl);
  const imageRate = withImage.length / exhibits.length;

  if (imageRate < 0.2) {
    score = Math.round(imageRate * 100 * 2);
    findings.push(`Only ${Math.round(imageRate * 100)}% of exhibits have images — visitors can't identify works`);
  } else if (imageRate < 0.5) {
    score = Math.round(30 + imageRate * 100);
    findings.push(`${Math.round(imageRate * 100)}% of exhibits have images (target: 80%+)`);
  } else if (imageRate < 0.8) {
    score = Math.round(50 + imageRate * 50);
    findings.push(`${Math.round(imageRate * 100)}% of exhibits have images`);
  }

  // Check highlights have images
  const highlights = exhibits.filter((e) => e.isFamous);
  const highlightsWithImg = highlights.filter((e) => e.imageUrl);
  if (highlights.length > 0 && highlightsWithImg.length < highlights.length) {
    score -= 10;
    findings.push(`${highlights.length - highlightsWithImg.length} highlight(s) missing images`);
  }

  if (findings.length === 0) findings.push("Good image coverage for visual identification");

  return {
    name: "Image Availability",
    score: clamp(score),
    grade: scoreToGrade(clamp(score)),
    description: "Visual assets for exhibit identification",
    findings,
  };
}

// =============================================================================
// RECOMMENDATIONS
// =============================================================================

function generateRecommendations(
  dryRun: DryRunResult,
  dims: QualityReport["dimensions"],
  stats: QualityReport["stats"],
): QualityRecommendation[] {
  const recs: QualityRecommendation[] = [];

  // Critical: not enough exhibits
  if (stats.totalExhibits < MIN_EXHIBITS_FOR_TOUR) {
    recs.push({
      priority: "critical",
      category: "Data Volume",
      title: "Add more exhibits",
      description: `Only ${stats.totalExhibits} exhibits found. Need at least ${MIN_EXHIBITS_FOR_TOUR} for a single tour. Upload additional data or expand your data source.`,
      effort: "30min",
      autoFixable: false,
    });
  }

  // Critical: descriptions missing
  if (stats.totalExhibits > 0 && stats.exhibitsWithDescription / stats.totalExhibits < 0.5) {
    recs.push({
      priority: "critical",
      category: "Content",
      title: "Add exhibit descriptions",
      description: `${stats.totalExhibits - stats.exhibitsWithDescription} exhibits lack descriptions. Even one-sentence descriptions dramatically improve tour narration quality.`,
      effort: "60min+",
      autoFixable: false,
    });
  }

  // Critical: parse failures
  if (dryRun.parseSuccessRate < MIN_PARSE_SUCCESS_RATE) {
    recs.push({
      priority: "critical",
      category: "Data Quality",
      title: "Fix data parsing errors",
      description: `${dryRun.failedRecords.length} records failed to parse (${Math.round((1 - dryRun.parseSuccessRate) * 100)}% failure rate). Check data format consistency and required fields.`,
      effort: "15min",
      autoFixable: false,
    });
  }

  // High: no galleries
  if (stats.totalGalleries < MIN_GALLERIES) {
    recs.push({
      priority: "high",
      category: "Navigation",
      title: "Add gallery/section information",
      description: `Data has ${stats.totalGalleries} gallery/section. Tours need at least ${MIN_GALLERIES} distinct areas for wayfinding to work.`,
      effort: "15min",
      autoFixable: false,
    });
  }

  // High: no highlights
  if (stats.famousExhibits === 0 && stats.totalExhibits >= MIN_EXHIBITS_FOR_TOUR) {
    recs.push({
      priority: "high",
      category: "Content",
      title: "Mark highlight/must-see exhibits",
      description: `No exhibits are marked as highlights. Flag ${TARGET_HIGHLIGHTS}+ must-see pieces to anchor tour narratives and help visitors prioritize.`,
      effort: "5min",
      autoFixable: false,
    });
  }

  // High: no images
  if (stats.totalExhibits > 0 && stats.exhibitsWithImages / stats.totalExhibits < 0.3) {
    recs.push({
      priority: "high",
      category: "Visual Assets",
      title: "Add exhibit images",
      description: `Only ${Math.round((stats.exhibitsWithImages / stats.totalExhibits) * 100)}% of exhibits have images. Images help visitors identify artworks during tours.`,
      effort: "30min",
      autoFixable: false,
    });
  }

  // Medium: missing artists
  if (stats.totalExhibits > 0 && stats.exhibitsWithArtist / stats.totalExhibits < 0.5) {
    recs.push({
      priority: "medium",
      category: "Content",
      title: "Add artist/creator information",
      description: `Only ${Math.round((stats.exhibitsWithArtist / stats.totalExhibits) * 100)}% of exhibits have artist info. Use 'Unknown' or 'Attributed to...' rather than leaving blank.`,
      effort: "15min",
      autoFixable: false,
    });
  }

  // Medium: missing dates
  if (stats.totalExhibits > 0 && stats.exhibitsWithDate / stats.totalExhibits < 0.5) {
    recs.push({
      priority: "medium",
      category: "Content",
      title: "Add date/period information",
      description: `Only ${Math.round((stats.exhibitsWithDate / stats.totalExhibits) * 100)}% have dates. Use approximate periods ('15th century', 'c. 1900') for undated works.`,
      effort: "15min",
      autoFixable: false,
    });
  }

  // Medium: duplicates
  if (dryRun.duplicates.length > 0) {
    recs.push({
      priority: "medium",
      category: "Data Quality",
      title: "Resolve duplicate records",
      description: `${dryRun.duplicates.length} groups of duplicate exhibits detected. Remove or merge duplicates to avoid repeated stops.`,
      effort: "5min",
      autoFixable: true,
    });
  }

  // Low: auto-inferable field suggestions
  const autoInferable = dryRun.missingFieldSuggestions.filter((s) => s.autoInferable);
  if (autoInferable.length > 0) {
    recs.push({
      priority: "low",
      category: "Data Enhancement",
      title: "Auto-generate missing fields",
      description: `${autoInferable.length} fields can be auto-inferred: ${autoInferable.map((s) => s.field).join(", ")}. Run auto-enhancement after ingestion.`,
      effort: "automatic",
      autoFixable: true,
    });
  }

  return recs;
}

// =============================================================================
// BLOCKERS
// =============================================================================

function computeBlockers(
  dryRun: DryRunResult,
  dims: QualityReport["dimensions"],
  stats: QualityReport["stats"],
): string[] {
  const blockers: string[] = [];

  if (!dryRun.success) {
    blockers.push("Data ingestion failed — cannot proceed without valid data");
  }
  if (stats.totalExhibits < MIN_EXHIBITS_FOR_TOUR) {
    blockers.push(`Insufficient exhibits (${stats.totalExhibits} < ${MIN_EXHIBITS_FOR_TOUR} minimum)`);
  }
  if (stats.totalExhibits > 0 && stats.exhibitsWithDescription / stats.totalExhibits < 0.3) {
    blockers.push("Less than 30% of exhibits have descriptions");
  }
  if (dryRun.parseSuccessRate < 0.5) {
    blockers.push(`Parse success rate too low (${Math.round(dryRun.parseSuccessRate * 100)}%)`);
  }
  if (dims.dataCompleteness.score < 30) {
    blockers.push(`Data completeness critically low (${dims.dataCompleteness.score}/100)`);
  }
  if (dims.tourReadiness.score < 30) {
    blockers.push(`Tour readiness critically low (${dims.tourReadiness.score}/100)`);
  }

  return blockers;
}

// =============================================================================
// STATS
// =============================================================================

function computeStats(
  exhibits: NormalizedExhibit[],
  galleries: NormalizedGallery[],
): QualityReport["stats"] {
  const withDesc = exhibits.filter((e) => e.description.length >= MIN_DESCRIPTION_LENGTH);
  return {
    totalExhibits: exhibits.length,
    exhibitsWithDescription: withDesc.length,
    exhibitsWithImages: exhibits.filter((e) => e.imageUrl).length,
    exhibitsWithArtist: exhibits.filter((e) => e.artist && e.artist !== "Unknown").length,
    exhibitsWithDate: exhibits.filter((e) => e.date && e.date !== "Unknown date").length,
    totalGalleries: galleries.length,
    galleriesWithExhibits: galleries.filter((g) => g.exhibitCount > 0).length,
    famousExhibits: exhibits.filter((e) => e.isFamous).length,
    estimatedTourCount: Math.max(0, Math.floor(withDesc.length / 10)),
  };
}

// =============================================================================
// UTILS
// =============================================================================

function clamp(score: number): number {
  return Math.max(0, Math.min(100, Math.round(score)));
}
