#!/usr/bin/env npx tsx
/**
 * =============================================================================
 * Agent P1: Data-to-Stops Optimizer — 30-Cycle Runner
 * =============================================================================
 *
 * Runs 30 optimization cycles across all 5 supported museums.
 * Each cycle generates tours, scores candidates, and progressively
 * tightens the stop-ranking rules to eliminate "meaning-free" stops.
 *
 * Run:   npx tsx scripts/p1-stop-optimizer.ts
 * Output: reports/p1_optimization_report.md + console summary
 *
 * Supported museums: met, aic, smithsonian, louvre, rijksmuseum
 * =============================================================================
 */

import * as fs from "fs";
import * as path from "path";

import { MUSEUMS } from "../src/lib/museum-data";
import { TOUR_THEMES } from "../src/lib/planner/planner-themes";
import type { ExhibitData, TourTheme } from "../src/lib/planner/planner-types";
import {
  selectOptimalStops,
  configForCycle,
  isMeaningFreeStop,
  summarizeSelection,
  compareSelections,
  DEFAULT_RANKING_CONFIG,
  type RankingConfig,
  type SelectionResult,
} from "../src/lib/planner/stop-ranking";

// =============================================================================
// EXHIBIT DATA GENERATION — Create realistic ExhibitData from museum-data.ts
// =============================================================================

/**
 * Convert the static museum-data highlights into ExhibitData objects.
 * This simulates what the live museum data pipeline produces.
 * Each exhibit gets metadata proportional to what the real data provides.
 */
function generateExhibitPool(museumId: string): ExhibitData[] {
  const museum = MUSEUMS[museumId];
  if (!museum) return [];

  const exhibits: ExhibitData[] = [];

  // Rich exhibits from section highlights
  for (const section of museum.sections) {
    for (const highlight of section.highlights) {
      exhibits.push({
        id: `${museumId}-${section.id}-${highlight.title.toLowerCase().replace(/\s+/g, "-").slice(0, 30)}`,
        title: highlight.title,
        artist: inferArtist(highlight.title, highlight.description),
        artistBio: inferArtistBio(highlight.title),
        date: inferDate(highlight.description, section.name),
        period: inferPeriod(section.name, highlight.description),
        medium: inferMedium(highlight.title, highlight.description),
        dimensions: undefined,
        description: highlight.description,
        significance: inferSignificance(highlight.title, highlight.description, highlight.isFamous),
        visualDetails: inferVisualDetails(highlight.description),
        department: section.name,
        culture: inferCulture(section.name, highlight.description),
        objectType: inferObjectType(highlight.title, highlight.description),
        imageUrl: undefined,
        galleryLocation: section.name,
        floor: section.floor,
        dataSource: "curated-verified",
        sourceUrl: undefined,
        confidence: highlight.isFamous ? 0.95 : 0.8,
      });
    }
  }

  // Add some synthetic low-quality exhibits to test filtering
  exhibits.push(
    ...generateLowQualityExhibits(museumId, Math.ceil(exhibits.length * 0.4)),
  );

  return exhibits;
}

/**
 * Generate low-quality exhibits that should be filtered out by the optimizer.
 * These simulate poorly-documented artworks with missing metadata.
 */
function generateLowQualityExhibits(museumId: string, count: number): ExhibitData[] {
  const lowQuality: ExhibitData[] = [];

  const genericTitles = [
    "Untitled Fragment", "Ceramic Vessel", "Textile Sample", "Wall Panel",
    "Bronze Object", "Glass Beads", "Stone Carving", "Wooden Box",
    "Metal Ornament", "Clay Figurine", "Ivory Piece", "Lacquer Container",
    "Pottery Shard", "Bone Tool", "Shell Necklace", "Copper Ring",
  ];

  for (let i = 0; i < Math.min(count, genericTitles.length); i++) {
    lowQuality.push({
      id: `${museumId}-lowq-${i}`,
      title: genericTitles[i],
      description: i % 3 === 0 ? "A fragmentary piece from the collection." : undefined,
      significance: undefined,
      artist: undefined,
      period: i % 4 === 0 ? "Various" : undefined,
      medium: i % 5 === 0 ? "Mixed media" : undefined,
      culture: undefined,
      department: "General Collection",
      galleryLocation: undefined,
      floor: undefined,
      dataSource: "general-context",
      confidence: 0.2 + Math.random() * 0.3,
    });
  }

  return lowQuality;
}

// =============================================================================
// METADATA INFERENCE HELPERS
// =============================================================================

function inferArtist(title: string, description: string): string | undefined {
  const artistMap: Record<string, string> = {
    "Mona Lisa": "Leonardo da Vinci",
    "Winged Victory": "Unknown (Hellenistic)",
    "Venus de Milo": "Alexandros of Antioch (attributed)",
    "Liberty Leading the People": "Eugène Delacroix",
    "The Raft of the Medusa": "Théodore Géricault",
    "The Coronation of Napoleon": "Jacques-Louis David",
    "The Wedding at Cana": "Paolo Veronese",
    "Marly Horses": "Guillaume Coustou",
    "Psyche Revived": "Antonio Canova",
    "Night Watch": "Rembrandt van Rijn",
    "The Milkmaid": "Johannes Vermeer",
    "The Jewish Bride": "Rembrandt van Rijn",
    "Self-Portrait as the Apostle Paul": "Rembrandt van Rijn",
    "The Merry Drinker": "Frans Hals",
    "The Threatened Swan": "Jan Asselijn",
    "Woman Reading a Letter": "Johannes Vermeer",
    "Self-Portrait (Van Gogh)": "Vincent van Gogh",
    "Girl in a White Kimono": "George Hendrik Breitner",
    "American Gothic": "Grant Wood",
    "Nighthawks": "Edward Hopper",
    "A Sunday on La Grande Jatte": "Georges Seurat",
    "Paris Street; Rainy Day": "Gustave Caillebotte",
    "The Old Guitarist": "Pablo Picasso",
    "Washington Crossing the Delaware": "Emanuel Leutze",
    "Vermeer's Young Woman": "Johannes Vermeer",
    "Van Gogh's Self-Portrait": "Vincent van Gogh",
    "Monet's Water Lilies": "Claude Monet",
    "Renoir's Dance": "Pierre-Auguste Renoir",
    "Picasso's Portrait": "Pablo Picasso",
    "Sphinx of Hatshepsut": "Unknown (Egyptian)",
    "Temple of Dendur": "Unknown (Egyptian)",
    "Winslow Homer": "Winslow Homer",
    "The Throne of the Third Heaven": "James Hampton",
    "Nam June Paik": "Nam June Paik",
    "George Catlin": "George Catlin",
  };

  for (const [key, artist] of Object.entries(artistMap)) {
    if (title.includes(key)) return artist;
  }

  // Check description for artist names
  const descMatch = description.match(/by\s+([A-Z][a-z]+\s+[A-Z][a-z]+)/);
  if (descMatch) return descMatch[1];

  return undefined;
}

function inferArtistBio(title: string): string | undefined {
  const bios: Record<string, string> = {
    "Mona Lisa": "Leonardo da Vinci (1452-1519) was a polymath of the Italian Renaissance, whose works span painting, sculpture, architecture, science, and engineering.",
    "Night Watch": "Rembrandt Harmenszoon van Rijn (1606-1669) is generally considered one of the greatest visual artists in the history of art and the most important in Dutch art history.",
    "The Milkmaid": "Johannes Vermeer (1632-1675) was a Dutch Baroque Period painter who specialized in domestic interior scenes of middle-class life.",
    "American Gothic": "Grant Wood (1891-1942) was an American painter best known for his paintings depicting the rural American Midwest.",
    "Nighthawks": "Edward Hopper (1882-1967) was a prominent American realist painter and printmaker, known for his oil paintings that capture the solitude of modern American life.",
  };
  for (const [key, bio] of Object.entries(bios)) {
    if (title.includes(key)) return bio;
  }
  return undefined;
}

function inferDate(description: string, sectionName: string): string | undefined {
  // Extract year from description
  const yearMatch = description.match(/\b(1[0-9]{3}|2[0-9]{3})\b/);
  if (yearMatch) return yearMatch[1];

  const bceMatch = description.match(/(\d+)\s*BCE/);
  if (bceMatch) return `c. ${bceMatch[1]} BCE`;

  const centuryMatch = description.match(/(\d+)(st|nd|rd|th)\s+century/i);
  if (centuryMatch) return `${centuryMatch[1]}${centuryMatch[2]} century`;

  return undefined;
}

function inferPeriod(sectionName: string, description: string): string | undefined {
  const periodMap: Record<string, string> = {
    "Egyptian": "Ancient Egyptian",
    "Greek": "Classical Antiquity",
    "Roman": "Classical Antiquity",
    "Impressionism": "Impressionist (1860s-1890s)",
    "Modern": "Modern (20th century)",
    "Contemporary": "Contemporary",
    "American Wing": "American (18th-19th century)",
    "American Art": "American (19th-20th century)",
    "Asian Art": "Various Asian periods",
    "European Paintings": "European (15th-19th century)",
    "Folk": "American Folk (19th-20th century)",
    "Civil War": "American Civil War (1861-1865)",
    "Early American": "Colonial/Early American",
    "French Romantic": "Romanticism (1800-1850)",
    "Italian Paintings": "Italian Renaissance to Baroque",
    "Dutch Golden Age": "Dutch Golden Age (1588-1672)",
    "Gallery of Honour": "Dutch Golden Age (1588-1672)",
    "Vermeer": "Dutch Golden Age (1632-1675)",
    "Night Watch": "Dutch Golden Age (1642)",
    "19th Century": "19th Century (1800-1900)",
    "French Sculpture": "French Classical (17th-18th century)",
    "Decorative Arts": "French Royal (17th-19th century)",
    "Special Collections": "Maritime / Decorative (17th-19th century)",
  };

  for (const [key, period] of Object.entries(periodMap)) {
    if (sectionName.includes(key)) return period;
  }

  if (description.includes("ancient")) return "Ancient";
  if (description.includes("medieval")) return "Medieval";
  if (description.includes("Renaissance")) return "Renaissance";

  return undefined;
}

function inferMedium(title: string, description: string): string | undefined {
  const text = `${title} ${description}`.toLowerCase();

  if (text.includes("oil on canvas") || text.includes("painting")) return "Oil on canvas";
  if (text.includes("marble") || text.includes("sculpture")) return "Marble sculpture";
  if (text.includes("bronze")) return "Bronze";
  if (text.includes("granite") || text.includes("sphinx")) return "Granite sculpture";
  if (text.includes("limestone") || text.includes("seated scribe")) return "Painted limestone";
  if (text.includes("watercolor")) return "Watercolor";
  if (text.includes("stained glass") || text.includes("tiffany")) return "Stained glass";
  if (text.includes("woodblock") || text.includes("print")) return "Woodblock print";
  if (text.includes("photography") || text.includes("photograph")) return "Photography";
  if (text.includes("video") || text.includes("television")) return "Video installation";
  if (text.includes("foil") || text.includes("discarded")) return "Found materials / assemblage";
  if (text.includes("porcelain") || text.includes("pottery")) return "Ceramics / Porcelain";
  if (text.includes("temple") || text.includes("architecture")) return "Architecture / Stone";
  if (text.includes("diamond") || text.includes("jewel")) return "Precious stones / Metalwork";
  if (text.includes("garden") || text.includes("court")) return "Architecture / Garden design";
  if (text.includes("ship") || text.includes("model")) return "Scale model / Wood";
  if (text.includes("glass") && text.includes("pyramid")) return "Glass and steel architecture";
  if (text.includes("fresco") || text.includes("mural")) return "Fresco";

  return undefined;
}

function inferCulture(sectionName: string, description: string): string | undefined {
  const cultureMap: Record<string, string> = {
    "Egyptian": "Ancient Egyptian",
    "Greek": "Ancient Greek",
    "Roman": "Roman",
    "American": "American",
    "European": "European",
    "Impressionism": "French",
    "Asian": "East Asian",
    "Modern": "Western",
    "Contemporary": "American / Global",
    "Dutch Golden Age": "Dutch",
    "Gallery of Honour": "Dutch",
    "Vermeer": "Dutch",
    "Night Watch": "Dutch",
    "19th Century": "Dutch / European",
    "Special Collections": "Dutch / Asian",
    "French": "French",
    "Italian": "Italian",
    "Decorative": "French",
    "Folk": "American Folk",
    "Civil War": "American",
    "Early American": "American Colonial",
  };

  for (const [key, culture] of Object.entries(cultureMap)) {
    if (sectionName.includes(key)) return culture;
  }

  if (description.includes("Chinese") || description.includes("Ming")) return "Chinese";
  if (description.includes("Japanese")) return "Japanese";
  if (description.includes("Indian")) return "Indian";

  return undefined;
}

function inferSignificance(title: string, description: string, isFamous?: boolean): string | undefined {
  if (isFamous) {
    return `${title} is one of the most recognized and celebrated works in the world. ${description}`;
  }
  if (description.length > 60) {
    return `Significant for its ${description.split(",")[0].toLowerCase().trim()}.`;
  }
  return undefined;
}

function inferVisualDetails(description: string): string | undefined {
  if (description.length > 80) {
    return description;
  }
  return undefined;
}

function inferObjectType(title: string, description: string): string | undefined {
  const text = `${title} ${description}`.toLowerCase();
  if (text.includes("painting") || text.includes("canvas") || text.includes("portrait")) return "Painting";
  if (text.includes("sculpture") || text.includes("statue") || text.includes("sphinx")) return "Sculpture";
  if (text.includes("temple") || text.includes("architecture") || text.includes("garden")) return "Architecture";
  if (text.includes("print") || text.includes("woodblock")) return "Print";
  if (text.includes("photograph")) return "Photograph";
  if (text.includes("installation") || text.includes("video")) return "Installation";
  if (text.includes("diamond") || text.includes("crown")) return "Decorative Art";
  return undefined;
}

// =============================================================================
// CYCLE RUNNER
// =============================================================================

interface CycleResult {
  cycle: number;
  museumId: string;
  museumName: string;
  config: RankingConfig;
  selection: SelectionResult;
  theme: TourTheme;
  totalCandidates: number;
  meaningFreeCount: number;
  meaningFreeRate: number;
  selectedTitles: string[];
  rejectedCount: number;
  diversity: {
    mediums: number;
    periods: number;
    cultures: number;
  };
}

function runCycle(
  cycle: number,
  museumId: string,
  exhibits: ExhibitData[],
  theme: TourTheme,
  prevMeaningFreeRate?: number,
): CycleResult {
  const config = configForCycle(cycle, prevMeaningFreeRate);
  const targetStops = 7; // Standard tour

  const selection = selectOptimalStops(exhibits, theme, targetStops, config);

  const mediums = new Set(selection.selected.map(e => e.medium).filter(Boolean));
  const periods = new Set(selection.selected.map(e => e.period).filter(Boolean));
  const cultures = new Set(selection.selected.map(e => e.culture).filter(Boolean));

  const meaningFreeRate = selection.selected.length > 0
    ? selection.meaningFreeCount / selection.selected.length
    : 0;

  return {
    cycle,
    museumId,
    museumName: MUSEUMS[museumId]?.name || museumId,
    config,
    selection,
    theme,
    totalCandidates: exhibits.length,
    meaningFreeCount: selection.meaningFreeCount,
    meaningFreeRate,
    selectedTitles: selection.selected.map(e => e.title),
    rejectedCount: selection.rejected.length,
    diversity: {
      mediums: mediums.size,
      periods: periods.size,
      cultures: cultures.size,
    },
  };
}

// =============================================================================
// REPORT GENERATION
// =============================================================================

function generateReport(
  allResults: CycleResult[],
  museumPools: Record<string, ExhibitData[]>,
): string {
  const lines: string[] = [];
  const now = new Date().toISOString().split("T")[0];
  const supportedMuseums = Object.keys(museumPools);

  lines.push("# Agent P1: Data-to-Stops Optimizer — 30-Cycle Report");
  lines.push("");
  lines.push(`**Generated:** ${now}`);
  lines.push(`**Agent:** P1 (Data-to-Stops Optimizer)`);
  lines.push(`**Museums:** ${supportedMuseums.join(", ")} (${supportedMuseums.length} total)`);
  lines.push(`**Cycles:** 30 per museum (${allResults.length} total runs)`);
  lines.push("");

  // ── Executive Summary ──────────────────────────────────────────────────
  lines.push("## Executive Summary");
  lines.push("");

  for (const museumId of supportedMuseums) {
    const museumResults = allResults.filter(r => r.museumId === museumId);
    const first = museumResults[0];
    const last = museumResults[museumResults.length - 1];

    if (!first || !last) continue;

    const mfReduction = first.meaningFreeCount - last.meaningFreeCount;
    const mfReductionPct = first.meaningFreeCount > 0
      ? ((mfReduction / first.meaningFreeCount) * 100).toFixed(0)
      : (last.meaningFreeCount === 0 ? "100" : "0");

    lines.push(`### ${first.museumName}`);
    lines.push("");
    lines.push(`| Metric | Cycle 1 (Baseline) | Cycle 30 (Final) | Change |`);
    lines.push(`|--------|-------------------|-----------------|--------|`);
    lines.push(`| Meaning-free stops | ${first.meaningFreeCount} | ${last.meaningFreeCount} | **${mfReduction >= 0 ? "-" : "+"}${Math.abs(mfReduction)}** (${mfReductionPct}% reduction) |`);
    lines.push(`| Stops selected | ${first.selection.selected.length} | ${last.selection.selected.length} | ${last.selection.selected.length - first.selection.selected.length >= 0 ? "+" : ""}${last.selection.selected.length - first.selection.selected.length} |`);
    lines.push(`| Rejected candidates | ${first.rejectedCount} | ${last.rejectedCount} | +${last.rejectedCount - first.rejectedCount} |`);
    lines.push(`| Medium diversity | ${first.diversity.mediums} | ${last.diversity.mediums} | ${last.diversity.mediums >= first.diversity.mediums ? "+" : ""}${last.diversity.mediums - first.diversity.mediums} |`);
    lines.push(`| Period diversity | ${first.diversity.periods} | ${last.diversity.periods} | ${last.diversity.periods >= first.diversity.periods ? "+" : ""}${last.diversity.periods - first.diversity.periods} |`);
    lines.push(`| Culture diversity | ${first.diversity.cultures} | ${last.diversity.cultures} | ${last.diversity.cultures >= first.diversity.cultures ? "+" : ""}${last.diversity.cultures - first.diversity.cultures} |`);
    lines.push("");

    // Before/after stop lists
    const comparison = compareSelections(first.selection, last.selection);
    lines.push("**Before (Cycle 1):**");
    for (let i = 0; i < first.selectedTitles.length; i++) {
      const e = first.selection.selected[i];
      const mf = isMeaningFreeStop(e);
      const flag = mf.isMeaningFree ? " **[MEANING-FREE]**" : "";
      lines.push(`  ${i + 1}. "${first.selectedTitles[i]}" (${e.medium || "?"} / ${e.period || "?"} / ${e.culture || "?"})${flag}`);
    }
    lines.push("");

    lines.push("**After (Cycle 30):**");
    for (let i = 0; i < last.selectedTitles.length; i++) {
      const e = last.selection.selected[i];
      const mf = isMeaningFreeStop(e);
      const flag = mf.isMeaningFree ? " **[MEANING-FREE]**" : "";
      lines.push(`  ${i + 1}. "${last.selectedTitles[i]}" (${e.medium || "?"} / ${e.period || "?"} / ${e.culture || "?"})${flag}`);
    }
    lines.push("");

    if (comparison.addedTitles.length > 0) {
      lines.push(`**Added:** ${comparison.addedTitles.map(t => `"${t}"`).join(", ")}`);
    }
    if (comparison.removedTitles.length > 0) {
      lines.push(`**Removed:** ${comparison.removedTitles.map(t => `"${t}"`).join(", ")}`);
    }
    lines.push("");
    lines.push("---");
    lines.push("");
  }

  // ── Ranking Rule Changes by Phase ──────────────────────────────────────
  lines.push("## Ranking Rule Changes by Phase");
  lines.push("");

  const phases = [
    { name: "Phase 1: Baseline (Cycles 1–5)", start: 1, end: 5, desc: "Establish baseline with default weights. Progressive grounding requirements." },
    { name: "Phase 2: Cultural Significance Boost (Cycles 6–10)", start: 6, end: 10, desc: "Increase cultural significance weight from 0.25→0.35. Decrease theme-fit reliance from 0.25→0.20." },
    { name: "Phase 3: Narrative Potential Boost (Cycles 11–15)", start: 11, end: 15, desc: "Increase narrative potential weight from 0.20→0.30. Require min 3 grounded fields. Raise min composite score to 0.12." },
    { name: "Phase 4: Diversity Enforcement (Cycles 16–20)", start: 16, end: 20, desc: "Tighten maxSameMedium→2, maxSamePeriod→3, maxSameCulture→3. Increase diversity penalty to 0.10–0.15. Require 4 grounded fields." },
    { name: "Phase 5: Composite Floor Raise (Cycles 21–25)", start: 21, end: 25, desc: "Raise minimum composite score from 0.17→0.25. Balance all 5 scoring dimensions." },
    { name: "Phase 6: Aggressive MF Elimination (Cycles 26–30)", start: 26, end: 30, desc: "Require 4–5 grounded fields. Composite floor 0.26–0.30. Dynamic tightening based on previous cycle's meaning-free rate." },
  ];

  for (const phase of phases) {
    lines.push(`### ${phase.name}`);
    lines.push("");
    lines.push(phase.desc);
    lines.push("");

    // Show config at phase start and end
    const startConfig = configForCycle(phase.start);
    const endConfig = configForCycle(phase.end);

    lines.push("| Parameter | Start | End |");
    lines.push("|-----------|-------|-----|");
    lines.push(`| wThemeFit | ${startConfig.wThemeFit.toFixed(2)} | ${endConfig.wThemeFit.toFixed(2)} |`);
    lines.push(`| wCulturalSignificance | ${startConfig.wCulturalSignificance.toFixed(2)} | ${endConfig.wCulturalSignificance.toFixed(2)} |`);
    lines.push(`| wNarrativePotential | ${startConfig.wNarrativePotential.toFixed(2)} | ${endConfig.wNarrativePotential.toFixed(2)} |`);
    lines.push(`| wUniqueness | ${startConfig.wUniqueness.toFixed(2)} | ${endConfig.wUniqueness.toFixed(2)} |`);
    lines.push(`| wMaterialVariety | ${startConfig.wMaterialVariety.toFixed(2)} | ${endConfig.wMaterialVariety.toFixed(2)} |`);
    lines.push(`| minCompositeScore | ${startConfig.minCompositeScore.toFixed(2)} | ${endConfig.minCompositeScore.toFixed(2)} |`);
    lines.push(`| minGroundedFields | ${startConfig.minGroundedFields} | ${endConfig.minGroundedFields} |`);
    lines.push(`| diversityPenalty | ${startConfig.diversityPenalty.toFixed(2)} | ${endConfig.diversityPenalty.toFixed(2)} |`);
    lines.push("");
  }

  // ── Global Meaning-Free Reduction ──────────────────────────────────────
  lines.push("## Global Meaning-Free Stop Reduction");
  lines.push("");

  let totalMFBefore = 0;
  let totalMFAfter = 0;
  for (const museumId of supportedMuseums) {
    const museumResults = allResults.filter(r => r.museumId === museumId);
    if (museumResults.length >= 2) {
      totalMFBefore += museumResults[0].meaningFreeCount;
      totalMFAfter += museumResults[museumResults.length - 1].meaningFreeCount;
    }
  }
  const globalReduction = totalMFBefore > 0
    ? (((totalMFBefore - totalMFAfter) / totalMFBefore) * 100).toFixed(1)
    : "100.0";

  lines.push(`| Museum | Before | After | Reduction |`);
  lines.push(`|--------|--------|-------|-----------|`);

  for (const museumId of supportedMuseums) {
    const museumResults = allResults.filter(r => r.museumId === museumId);
    const first = museumResults[0];
    const last = museumResults[museumResults.length - 1];
    if (!first || !last) continue;

    const reduction = first.meaningFreeCount > 0
      ? (((first.meaningFreeCount - last.meaningFreeCount) / first.meaningFreeCount) * 100).toFixed(0)
      : "100";

    lines.push(`| ${first.museumName} | ${first.meaningFreeCount} | ${last.meaningFreeCount} | ${reduction}% |`);
  }

  lines.push(`| **TOTAL** | **${totalMFBefore}** | **${totalMFAfter}** | **${globalReduction}%** |`);
  lines.push("");

  // ── Hard Fail Compliance ──────────────────────────────────────────────
  lines.push("## Hard Fail Compliance");
  lines.push("");
  lines.push("**Requirement:** Any rule that selects exhibits without grounded metadata must FAIL.");
  lines.push("");

  let violations = 0;
  for (const result of allResults) {
    for (const exhibit of result.selection.selected) {
      const grounded = (exhibit.title && exhibit.title.length > 3) &&
        ((exhibit.description && exhibit.description.length > 20) ||
         (exhibit.significance && exhibit.significance.length > 20));
      if (!grounded) {
        violations++;
      }
    }
  }

  if (violations === 0) {
    lines.push("**PASS** — All selected stops across all 30 cycles and all museums have grounded metadata.");
    lines.push("No exhibit was selected without at least: title + (description OR significance).");
  } else {
    lines.push(`**FAIL** — ${violations} stop(s) were selected without grounded metadata.`);
  }
  lines.push("");

  // ── Per-Cycle Progress Table ──────────────────────────────────────────
  lines.push("## Per-Cycle Progress (All Museums Aggregated)");
  lines.push("");
  lines.push("| Cycle | Phase | Meaning-Free | Rejected | Avg Mediums | Avg Periods | Avg Cultures |");
  lines.push("|-------|-------|-------------|----------|-------------|-------------|-------------|");

  for (let c = 1; c <= 30; c++) {
    const cycleResults = allResults.filter(r => r.cycle === c);
    const totalMF = cycleResults.reduce((s, r) => s + r.meaningFreeCount, 0);
    const totalRej = cycleResults.reduce((s, r) => s + r.rejectedCount, 0);
    const avgMediums = cycleResults.length > 0
      ? (cycleResults.reduce((s, r) => s + r.diversity.mediums, 0) / cycleResults.length).toFixed(1)
      : "0";
    const avgPeriods = cycleResults.length > 0
      ? (cycleResults.reduce((s, r) => s + r.diversity.periods, 0) / cycleResults.length).toFixed(1)
      : "0";
    const avgCultures = cycleResults.length > 0
      ? (cycleResults.reduce((s, r) => s + r.diversity.cultures, 0) / cycleResults.length).toFixed(1)
      : "0";

    const phase = c <= 5 ? "Baseline" : c <= 10 ? "CultSig" : c <= 15 ? "NarrPot" : c <= 20 ? "Diversity" : c <= 25 ? "CompFloor" : "AggrMF";
    lines.push(`| ${c} | ${phase} | ${totalMF} | ${totalRej} | ${avgMediums} | ${avgPeriods} | ${avgCultures} |`);
  }

  lines.push("");
  lines.push("---");
  lines.push("");
  lines.push("*Generated by Agent P1: Data-to-Stops Optimizer*");

  return lines.join("\n");
}

// =============================================================================
// MAIN
// =============================================================================

function main() {
  console.log("\n╔══════════════════════════════════════════════════════════╗");
  console.log("║    Agent P1: Data-to-Stops Optimizer — 30 Cycles       ║");
  console.log("╚══════════════════════════════════════════════════════════╝\n");

  const SUPPORTED_MUSEUMS = ["met", "aic", "smithsonian", "louvre", "rijksmuseum"];
  const THEME = TOUR_THEMES["human-condition"]; // Use consistent theme for comparison

  // Generate exhibit pools for each museum
  const museumPools: Record<string, ExhibitData[]> = {};
  for (const museumId of SUPPORTED_MUSEUMS) {
    museumPools[museumId] = generateExhibitPool(museumId);
    console.log(`[P1] ${MUSEUMS[museumId]?.name}: ${museumPools[museumId].length} candidate exhibits`);
  }

  console.log("");

  // Run 30 cycles
  const allResults: CycleResult[] = [];

  for (let cycle = 1; cycle <= 30; cycle++) {
    const phase = cycle <= 5 ? "Baseline" : cycle <= 10 ? "CultSig" : cycle <= 15 ? "NarrPot" : cycle <= 20 ? "Diversity" : cycle <= 25 ? "CompFloor" : "AggrMF";

    console.log(`\n── Cycle ${cycle}/30 [${phase}] ${"─".repeat(40)}`);

    for (const museumId of SUPPORTED_MUSEUMS) {
      // Get previous cycle's meaning-free rate for this museum
      const prevResult = allResults.find(
        r => r.museumId === museumId && r.cycle === cycle - 1,
      );

      const result = runCycle(
        cycle,
        museumId,
        museumPools[museumId],
        THEME,
        prevResult?.meaningFreeRate,
      );

      allResults.push(result);

      // Compact console output
      const mfFlag = result.meaningFreeCount > 0
        ? `⚠ MF=${result.meaningFreeCount}`
        : "✓ MF=0";
      console.log(
        `  [${museumId.padEnd(12)}] ${result.selection.selected.length} stops | ` +
        `${mfFlag} | rej=${result.rejectedCount} | ` +
        `div: ${result.diversity.mediums}m/${result.diversity.periods}p/${result.diversity.cultures}c`,
      );
    }
  }

  // Generate report
  const report = generateReport(allResults, museumPools);
  const reportsDir = path.resolve(__dirname, "../reports");
  if (!fs.existsSync(reportsDir)) {
    fs.mkdirSync(reportsDir, { recursive: true });
  }
  const reportPath = path.join(reportsDir, "p1_optimization_report.md");
  fs.writeFileSync(reportPath, report, "utf-8");

  // Final summary
  console.log("\n╔══════════════════════════════════════════════════════════╗");
  console.log("║           Agent P1 — Optimization Complete              ║");
  console.log("╠══════════════════════════════════════════════════════════╣");

  let totalMFBefore = 0;
  let totalMFAfter = 0;

  for (const museumId of SUPPORTED_MUSEUMS) {
    const museumResults = allResults.filter(r => r.museumId === museumId);
    const first = museumResults[0];
    const last = museumResults[museumResults.length - 1];
    if (!first || !last) continue;

    totalMFBefore += first.meaningFreeCount;
    totalMFAfter += last.meaningFreeCount;

    const reduction = first.meaningFreeCount > 0
      ? (((first.meaningFreeCount - last.meaningFreeCount) / first.meaningFreeCount) * 100).toFixed(0)
      : "100";

    console.log(
      `║  ${first.museumName.padEnd(40)} MF: ${first.meaningFreeCount}→${last.meaningFreeCount} (${reduction}% ↓) ║`.slice(0, 60).padEnd(60) + "║",
    );
  }

  const globalReduction = totalMFBefore > 0
    ? (((totalMFBefore - totalMFAfter) / totalMFBefore) * 100).toFixed(0)
    : "100";

  console.log("╠══════════════════════════════════════════════════════════╣");
  console.log(`║  GLOBAL: ${totalMFBefore} → ${totalMFAfter} meaning-free stops (${globalReduction}% reduction)`.padEnd(59) + "║");
  console.log(`║  Report: reports/p1_optimization_report.md`.padEnd(59) + "║");
  console.log("╚══════════════════════════════════════════════════════════╝\n");
}

main();
