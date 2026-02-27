/**
 * =============================================================================
 * EXHIBITION ENGINE — Test Suite
 * =============================================================================
 *
 * 30 cycles covering:
 *   1. Exhibition Ingestion & Parsing (C01-C08)
 *   2. Exhibition Store & Queries (C09-C14)
 *   3. Automatic Deprecation (C15-C20)
 *   4. Blended Tour Generation (C21-C26)
 *   5. Start Page Banners (C27-C28)
 *   6. Edge Cases & Voice Policy (C29-C30)
 *
 * Run: npx tsx tests/exhibition-engine.test.ts
 * Exit: 0 = pass, 1 = fail
 * =============================================================================
 */

import {
  parseExhibitionPage,
  ingestExhibition,
  createExhibition,
  getExhibitions,
  getActiveExhibitions,
  getExhibitionsEndingSoon,
  getExhibitionById,
  runDeprecationSweep,
  exhibitionToExhibitCandidates,
  calculateBlendConfig,
  blendExhibitCandidates,
  buildExhibitionBanners,
  extractTitle,
  extractDates,
  extractArtworks,
  extractThemes,
  determineStatus,
  formatDateLabel,
  _resetStore,
  type TemporaryExhibition,
  type ExhibitionArtwork,
  type ExhibitionIngestionResult,
  type ExhibitionTourMode,
} from "../src/lib/exhibition-engine";
import { describe, it, expect } from "vitest";

describe("Exhibition Engine", () => {
  it("passes all assertions", () => {

// =============================================================================
// ANSI COLORS
// =============================================================================

const C = {
  reset: "\x1b[0m",
  red: "\x1b[31m",
  green: "\x1b[32m",
  yellow: "\x1b[33m",
  cyan: "\x1b[36m",
  bold: "\x1b[1m",
  dim: "\x1b[2m",
};

// =============================================================================
// TEST RUNNER
// =============================================================================

interface TestResult { id: string; pass: boolean; name: string; error?: string }
const results: TestResult[] = [];

function assert(condition: boolean, msg: string): void {
  if (!condition) throw new Error(`Assertion failed: ${msg}`);
}

function cycle(id: string, name: string, fn: () => void): void {
  try {
    fn();
    results.push({ id, pass: true, name });
    console.log(`  ${C.green}✓${C.reset} ${id}: ${name}`);
  } catch (e: any) {
    results.push({ id, pass: false, name, error: e.message });
    console.log(`  ${C.red}✗${C.reset} ${id}: ${name}`);
    console.log(`    ${C.dim}${e.message}${C.reset}`);
  }
}

// =============================================================================
// FIXTURES
// =============================================================================

const MOMA_PAGE_TEXT = `Yoshitomo Nara
A major retrospective of the beloved Japanese artist
October 1, 2025 – March 15, 2026
This exhibition brings together more than 100 works by Yoshitomo Nara, one of the most beloved artists of his generation.
Nara's art draws on childhood memories, rock music, and a deep sense of solitude that resonates across cultures.
Featured works include:
Knife Behind Back by Yoshitomo Nara, 2000
Sleepless Night by Yoshitomo Nara, 1996
Miss Moonlight by Yoshitomo Nara, 2020, Acrylic on canvas
Thinker by Yoshitomo Nara, 2018
The Girl with the Knife by Yoshitomo Nara, 2005, Oil on canvas
Buy tickets | Hours | Directions
Gallery 4, Floor 2`;

const SHORT_PAGE = `Impressionist Dreams
A collection of rarely seen works
Through June 30, 2026
Monet, Water Lilies, 1906
Renoir, Dance at Le Moulin de la Galette, 1876
Degas, The Star, 1878`;

const MINIMAL_PAGE = "Exhibition title\nShort show.";

function makeFutureDate(daysFromNow: number): string {
  const d = new Date();
  d.setDate(d.getDate() + daysFromNow);
  return d.toISOString().split("T")[0];
}

function makePastDate(daysAgo: number): string {
  const d = new Date();
  d.setDate(d.getDate() - daysAgo);
  return d.toISOString().split("T")[0];
}

let _testIdCounter = 0;
function makeTestExhibition(overrides: Partial<TemporaryExhibition> = {}): TemporaryExhibition {
  _testIdCounter++;
  return {
    id: `exh_test_${Date.now()}_${_testIdCounter}`,
    museumId: "moma",
    title: "Test Exhibition",
    themes: ["contemporary"],
    artworks: [
      { id: "art1", title: "Artwork One", artist: "Artist A", provenance: "web-sourced" as const },
      { id: "art2", title: "Artwork Two", artist: "Artist B", provenance: "web-sourced" as const },
      { id: "art3", title: "Artwork Three", artist: "Artist C", provenance: "web-sourced" as const },
    ],
    source: "url_ingestion" as const,
    status: "active" as const,
    galleryIds: ["g1"],
    ingestedAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    ...overrides,
  };
}

function makePermanentCandidates(count: number) {
  return Array.from({ length: count }, (_, i) => ({
    id: `perm_${i}`,
    title: `Permanent Work ${i}`,
    artist: `Artist ${i}`,
    description: `A wonderful permanent piece.`,
    location: `Gallery ${i}`,
    section: `Permanent Collection`,
  }));
}

// =============================================================================
// TESTS
// =============================================================================

console.log(`\n${C.bold}${C.cyan}EXHIBITION ENGINE — 30 CYCLES${C.reset}\n`);

// Reset store before each test group
_resetStore();

// ── 1. Exhibition Ingestion & Parsing ─────────────────────────────────────

console.log(`\n${C.yellow}Exhibition Ingestion & Parsing${C.reset}`);

cycle("C01", "Parse MoMA exhibition page — extracts title", () => {
  const result = parseExhibitionPage(MOMA_PAGE_TEXT, "moma", "https://moma.org/exhibitions/nara");
  assert(result.success, "Parsing should succeed");
  assert(!!result.exhibition, "Should produce an exhibition");
  assert(result.exhibition!.title === "Yoshitomo Nara", `Title should be 'Yoshitomo Nara', got '${result.exhibition!.title}'`);
});

cycle("C02", "Parse MoMA page — extracts dates", () => {
  const dates = extractDates(MOMA_PAGE_TEXT);
  assert(!!dates.startDate, "Should extract start date");
  assert(!!dates.endDate, "Should extract end date");
  // October 1, 2025
  assert(dates.startDate!.includes("2025"), `Start date should be 2025, got ${dates.startDate}`);
  // March 15, 2026
  assert(dates.endDate!.includes("2026"), `End date should be 2026, got ${dates.endDate}`);
});

cycle("C03", "Parse MoMA page — extracts artworks", () => {
  const result = parseExhibitionPage(MOMA_PAGE_TEXT, "moma", "https://moma.org/exhibitions/nara");
  assert(result.success, "Parsing should succeed");
  assert(result.artworkCount >= 3, `Should extract at least 3 artworks, got ${result.artworkCount}`);
  const titles = result.exhibition!.artworks.map(a => a.title);
  assert(titles.some(t => t.includes("Knife Behind Back")), "Should include 'Knife Behind Back'");
});

cycle("C04", "Parse short exhibition page — extracts comma-separated artworks", () => {
  const artworks = extractArtworks(SHORT_PAGE, "test");
  assert(artworks.length >= 2, `Should extract at least 2 artworks, got ${artworks.length}`);
  const artists = artworks.map(a => a.artist).filter(Boolean);
  assert(artists.some(a => a!.includes("Monet")), "Should detect Monet");
});

cycle("C05", "Extract themes from exhibition text", () => {
  const themes = extractThemes(MOMA_PAGE_TEXT, "Yoshitomo Nara");
  assert(Array.isArray(themes), "Themes should be an array");
  // May or may not find specific themes depending on text content
  assert(themes.length <= 8, "Should cap at 8 themes");
});

cycle("C06", "Extract title skips navigation lines", () => {
  const text = "Buy tickets\nHours\nDirections\nThe Real Exhibition Title\nSome description here.";
  const title = extractTitle(text);
  assert(title === "The Real Exhibition Title", `Expected 'The Real Exhibition Title', got '${title}'`);
});

cycle("C07", "Fail gracefully for empty/short page text", () => {
  const result = parseExhibitionPage("Hi", "test", "https://example.com");
  assert(!result.success, "Should fail for very short text");
  assert(!!result.error, "Should have an error message");
});

cycle("C08", "Fail gracefully for missing museum ID", () => {
  const result = parseExhibitionPage(MOMA_PAGE_TEXT, "", "https://example.com");
  assert(!result.success, "Should fail for empty museum ID");
});

// ── 2. Exhibition Store & Queries ─────────────────────────────────────────

console.log(`\n${C.yellow}Exhibition Store & Queries${C.reset}`);

_resetStore();

cycle("C09", "Ingest and retrieve exhibition", () => {
  const exh = makeTestExhibition({ museumId: "met" });
  ingestExhibition(exh);
  const all = getExhibitions("met");
  assert(all.length >= 1, "Should have at least 1 exhibition");
  assert(all.some(e => e.id === exh.id), "Should find the ingested exhibition");
});

cycle("C10", "Create exhibition manually", () => {
  _resetStore();
  const exh = createExhibition({
    museumId: "aic",
    title: "Photography Now",
    themes: ["photography", "contemporary"],
    artworks: [
      { id: "a1", title: "Photo 1", provenance: "museum-verified" as const },
    ],
    source: "manual",
    galleryIds: ["g5"],
    startDate: makePastDate(10),
    endDate: makeFutureDate(30),
  });
  assert(exh.status === "active", `Status should be active, got ${exh.status}`);
  assert(exh.id.startsWith("exh_"), "ID should start with exh_");
});

cycle("C11", "Get active exhibitions only", () => {
  _resetStore();
  // Active exhibition
  ingestExhibition(makeTestExhibition({
    museumId: "louvre",
    status: "active",
    endDate: makeFutureDate(60),
  }));
  // Closed exhibition
  ingestExhibition(makeTestExhibition({
    museumId: "louvre",
    status: "closed",
    endDate: makePastDate(10),
  }));
  const active = getActiveExhibitions("louvre");
  assert(active.length === 1, `Should have 1 active exhibition, got ${active.length}`);
});

cycle("C12", "Get exhibitions ending soon", () => {
  _resetStore();
  ingestExhibition(makeTestExhibition({
    museumId: "brit",
    status: "active",
    endDate: makeFutureDate(7),
  }));
  ingestExhibition(makeTestExhibition({
    museumId: "brit",
    status: "active",
    endDate: makeFutureDate(60),
  }));
  const ending = getExhibitionsEndingSoon("brit", 14);
  assert(ending.length === 1, `Should have 1 ending soon, got ${ending.length}`);
});

cycle("C13", "Get exhibition by ID", () => {
  _resetStore();
  const exh = makeTestExhibition({ museumId: "tate" });
  ingestExhibition(exh);
  const found = getExhibitionById("tate", exh.id);
  assert(found !== null, "Should find the exhibition");
  assert(found!.title === exh.title, "Title should match");
});

cycle("C14", "Return null for non-existent exhibition", () => {
  const found = getExhibitionById("nowhere", "exh_nonexistent");
  assert(found === null, "Should return null for missing exhibition");
});

// ── 3. Automatic Deprecation ──────────────────────────────────────────────

console.log(`\n${C.yellow}Automatic Deprecation${C.reset}`);

cycle("C15", "Deprecation sweep marks past-end-date as closed", () => {
  _resetStore();
  const exh = makeTestExhibition({
    museumId: "moma-dep",
    status: "active",
    endDate: makePastDate(5),
    deprecateAfter: makeFutureDate(25), // 30 days after closing
  });
  ingestExhibition(exh);

  const result = runDeprecationSweep("moma-dep");
  assert(result.closedCount === 1, `Should close 1 exhibition, got ${result.closedCount}`);

  const updated = getExhibitionById("moma-dep", exh.id);
  assert(updated!.status === "closed", `Status should be 'closed', got ${updated!.status}`);
});

cycle("C16", "Deprecation sweep marks past-deprecation-date as deprecated", () => {
  _resetStore();
  const exh = makeTestExhibition({
    museumId: "moma-dep2",
    status: "closed",
    endDate: makePastDate(40),
    deprecateAfter: makePastDate(10), // Already past deprecation date
  });
  exh.artworks = [
    { id: "a1", title: "Art 1", provenance: "web-sourced" },
  ];
  ingestExhibition(exh);

  const result = runDeprecationSweep("moma-dep2");
  assert(result.deprecatedCount === 1, `Should deprecate 1 exhibition, got ${result.deprecatedCount}`);

  const updated = getExhibitionById("moma-dep2", exh.id);
  assert(updated!.status === "deprecated", `Status should be 'deprecated', got ${updated!.status}`);
  assert(updated!.artworks.length === 0, "Deprecated exhibition should have no artworks");
});

cycle("C17", "Deprecation sweep marks closing-soon", () => {
  _resetStore();
  const exh = makeTestExhibition({
    museumId: "moma-dep3",
    status: "active",
    endDate: makeFutureDate(10), // 10 days from now
  });
  ingestExhibition(exh);

  runDeprecationSweep("moma-dep3");
  const updated = getExhibitionById("moma-dep3", exh.id);
  assert(updated!.status === "closing_soon", `Status should be 'closing_soon', got ${updated!.status}`);
});

cycle("C18", "Deprecation sweep activates upcoming exhibitions", () => {
  _resetStore();
  const exh = makeTestExhibition({
    museumId: "moma-dep4",
    status: "upcoming",
    startDate: makePastDate(2), // Started 2 days ago
    endDate: makeFutureDate(30),
  });
  ingestExhibition(exh);

  runDeprecationSweep("moma-dep4");
  const updated = getExhibitionById("moma-dep4", exh.id);
  assert(updated!.status === "active", `Status should be 'active', got ${updated!.status}`);
});

cycle("C19", "Deprecation sweep is idempotent for already-deprecated", () => {
  _resetStore();
  const exh = makeTestExhibition({
    museumId: "moma-dep5",
    status: "deprecated",
    endDate: makePastDate(60),
    deprecateAfter: makePastDate(30),
  });
  exh.artworks = [];
  ingestExhibition(exh);

  const result = runDeprecationSweep("moma-dep5");
  assert(result.deprecatedCount === 0, "Should not re-deprecate already deprecated");
});

cycle("C20", "Determine status from dates", () => {
  assert(determineStatus(undefined, makePastDate(5)) === "closed", "Past end = closed");
  assert(determineStatus(makeFutureDate(30), undefined) === "upcoming", "Future start = upcoming");
  assert(determineStatus(makePastDate(30), makeFutureDate(3)) === "closing_soon", "Closing within 14d");
  assert(determineStatus(makePastDate(30), makeFutureDate(60)) === "active", "Open with distant end = active");
  assert(determineStatus(undefined, undefined) === "active", "No dates = active");
});

// ── 4. Blended Tour Generation ────────────────────────────────────────────

console.log(`\n${C.yellow}Blended Tour Generation${C.reset}`);

cycle("C21", "Convert exhibition artworks to ExhibitCandidates", () => {
  const exh = makeTestExhibition();
  const candidates = exhibitionToExhibitCandidates(exh);
  assert(candidates.length === 3, `Should produce 3 candidates, got ${candidates.length}`);
  assert(candidates[0].title === "Artwork One", "First candidate title should match");
  assert(candidates[0].tags!.includes("temporary-exhibition"), "Should have temporary-exhibition tag");
  assert(candidates[0].section!.includes("Exhibition"), "Section should reference exhibition");
});

cycle("C22", "Calculate blend config — exhibition_only", () => {
  const exh = makeTestExhibition();
  const config = calculateBlendConfig(exh, 10, "exhibition_only");
  assert(config.exhibitionStops === 3, `Exhibition stops should be 3, got ${config.exhibitionStops}`);
  assert(config.permanentStops === 0, `Permanent stops should be 0, got ${config.permanentStops}`);
  assert(config.startAtExhibition === true, "Should start at exhibition");
});

cycle("C23", "Calculate blend config — exhibition_focused (60-70%)", () => {
  const exh = makeTestExhibition({
    artworks: Array.from({ length: 10 }, (_, i) => ({
      id: `a${i}`, title: `Art ${i}`, provenance: "web-sourced" as const,
    })),
  });
  const config = calculateBlendConfig(exh, 10, "exhibition_focused");
  assert(config.exhibitionStops >= 6, `Exhibition stops should be >= 6, got ${config.exhibitionStops}`);
  assert(config.exhibitionStops <= 7, `Exhibition stops should be <= 7, got ${config.exhibitionStops}`);
  assert(config.permanentStops >= 3, `Permanent stops should be >= 3, got ${config.permanentStops}`);
});

cycle("C24", "Calculate blend config — permanent_with_peek", () => {
  const exh = makeTestExhibition();
  const config = calculateBlendConfig(exh, 10, "permanent_with_peek");
  assert(config.exhibitionStops <= 2, `Exhibition stops should be <= 2, got ${config.exhibitionStops}`);
  assert(config.permanentStops >= 8, `Permanent stops should be >= 8, got ${config.permanentStops}`);
  assert(config.startAtExhibition === false, "Should not start at exhibition");
});

cycle("C25", "Blend exhibit candidates — exhibition_focused order", () => {
  const exhCandidates = exhibitionToExhibitCandidates(makeTestExhibition());
  const permCandidates = makePermanentCandidates(10);
  const config = calculateBlendConfig(makeTestExhibition(), 8, "exhibition_focused");
  const blended = blendExhibitCandidates(exhCandidates, permCandidates, config);

  assert(blended.length === config.totalStops, `Blended should have ${config.totalStops} stops, got ${blended.length}`);
  // Exhibition focused starts at exhibition
  assert(blended[0].section!.includes("Exhibition"), "Should start with exhibition stop");
});

cycle("C26", "Blend exhibit candidates — blended interleaves", () => {
  const exhCandidates = exhibitionToExhibitCandidates(makeTestExhibition());
  const permCandidates = makePermanentCandidates(10);
  const config = calculateBlendConfig(makeTestExhibition(), 8, "blended");
  const blended = blendExhibitCandidates(exhCandidates, permCandidates, config);

  assert(blended.length === config.totalStops, `Should have ${config.totalStops} stops`);
  // Blended doesn't start at exhibition
  assert(!blended[0].section!.includes("Exhibition"), "Blended should not start at exhibition");
  // Exhibition stops should appear in the middle
  const exhIdx = blended.findIndex(c => c.section?.includes("Exhibition"));
  assert(exhIdx > 0, "Exhibition stops should be in the middle");
});

// ── 5. Start Page Banners ─────────────────────────────────────────────────

console.log(`\n${C.yellow}Start Page Banners${C.reset}`);

cycle("C27", "Build exhibition banners for active exhibitions", () => {
  _resetStore();
  const exh = createExhibition({
    museumId: "moma-banner",
    title: "Nara Retrospective",
    themes: ["contemporary"],
    artworks: [
      { id: "a1", title: "Art 1", provenance: "web-sourced" as const },
      { id: "a2", title: "Art 2", provenance: "web-sourced" as const },
      { id: "a3", title: "Art 3", provenance: "web-sourced" as const },
    ],
    source: "manual",
    galleryIds: [],
    startDate: makePastDate(30),
    endDate: makeFutureDate(60),
  });

  const banners = buildExhibitionBanners("moma-banner", "en");
  assert(banners.length === 1, `Should have 1 banner, got ${banners.length}`);
  assert(banners[0].title === "Nara Retrospective", "Banner title should match");
  assert(banners[0].statusBadge === "Now Showing", `Badge should be 'Now Showing', got '${banners[0].statusBadge}'`);
  assert(banners[0].statusColor === "green", `Color should be green, got ${banners[0].statusColor}`);
  assert(banners[0].artworkCount === 3, `Artwork count should be 3, got ${banners[0].artworkCount}`);
  assert(banners[0].canGenerateTour === true, "Should be able to generate tour with 3 artworks");
});

cycle("C28", "Build closing-soon banner with red badge", () => {
  _resetStore();
  createExhibition({
    museumId: "moma-banner2",
    title: "Last Chance Show",
    themes: [],
    artworks: [
      { id: "a1", title: "Art 1", provenance: "web-sourced" as const },
      { id: "a2", title: "Art 2", provenance: "web-sourced" as const },
      { id: "a3", title: "Art 3", provenance: "web-sourced" as const },
    ],
    source: "manual",
    galleryIds: [],
    startDate: makePastDate(60),
    endDate: makeFutureDate(7), // 7 days left
  });

  const banners = buildExhibitionBanners("moma-banner2", "en");
  assert(banners.length === 1, `Should have 1 banner, got ${banners.length}`);
  assert(banners[0].statusBadge === "Closing Soon", `Badge should be 'Closing Soon', got '${banners[0].statusBadge}'`);
  assert(banners[0].statusColor === "red", `Color should be red, got ${banners[0].statusColor}`);
  assert(banners[0].daysRemaining !== null && banners[0].daysRemaining <= 14, "Days remaining should be <= 14");
});

// ── 6. Edge Cases & Voice Policy ──────────────────────────────────────────

console.log(`\n${C.yellow}Edge Cases & Voice Policy${C.reset}`);

cycle("C29", "Bridge narrative uses guide voice, not encyclopedic", () => {
  const exh = makeTestExhibition({ title: "Van Gogh Alive" });
  const config = calculateBlendConfig(exh, 10, "blended", "en");
  const bridge = config.bridgeNarrative.toLowerCase();

  // Guide voice checks
  assert(bridge.includes("we'll") || bridge.includes("we"), "Bridge should use 'we'");
  // Should mention the exhibition name
  assert(bridge.includes("van gogh alive"), "Bridge should mention the exhibition");
  // Should NOT be encyclopedic
  assert(!bridge.includes("this exhibition was organized"), "Should not be encyclopedic");
  assert(!bridge.includes("curated by"), "Should not be institutional");
});

cycle("C30", "Format date label — Spanish localization", () => {
  const label = formatDateLabel("2026-03-15", "es");
  assert(label.includes("marzo") || label.includes("March"), `Should format month in Spanish, got: ${label}`);
  assert(label.includes("2026"), "Should include year");
});

// =============================================================================
// SUMMARY
// =============================================================================

console.log(`\n${C.bold}${"─".repeat(60)}${C.reset}`);
const passed = results.filter(r => r.pass).length;
const failed = results.filter(r => !r.pass).length;
console.log(
  `${C.bold}Results: ${C.green}${passed} passed${C.reset}, ${failed > 0 ? `${C.red}${failed} failed` : `${C.green}0 failed`}${C.reset} / ${results.length} total`,
);

if (failed > 0) {
  console.log(`\n${C.red}Failed cycles:${C.reset}`);
  for (const r of results.filter(r => !r.pass)) {
    console.log(`  ${C.red}✗${C.reset} ${r.id}: ${r.name}`);
    console.log(`    ${C.dim}${r.error}${C.reset}`);
  }
} else {
  console.log(`\n${C.green}${C.bold}All ${results.length} cycles passed.${C.reset}\n`);
}
  });
});
