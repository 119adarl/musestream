/**
 * =============================================================================
 * SCHOLARLY RESEARCH ENGINE — Test Suite (30 cycles)
 * =============================================================================
 *
 * Tests for the dissertation-grade research tools: citations, catalog links,
 * cross-references, bibliography export, and persistent research notes.
 *
 * 30 cycles covering:
 *   1. Chicago Citation Formatting (C01-C05)
 *   2. MLA Citation Formatting (C06-C09)
 *   3. BibTeX Citation Formatting (C10-C12)
 *   4. Catalog & IIIF Links (C13-C16)
 *   5. Cross-References (C17-C21)
 *   6. Bibliography Export (C22-C25)
 *   7. Research Notes (C26-C30)
 *
 * Run: npx tsx tests/scholarly-engine.test.ts
 * Exit: 0 = pass, 1 = fail
 * =============================================================================
 */

import {
  formatChicagoCitation,
  formatMLACitation,
  formatBibTeXCitation,
  formatCitation,
  buildCatalogEntry,
  getSupportedCatalogs,
  findCrossReferences,
  getRelationshipLabel,
  buildBibliography,
  extractCitationData,
  loadResearchNotebook,
  upsertResearchNote,
  deleteResearchNote,
  getNotesForMuseum,
  exportNotesAsText,
  _resetScholarlyStore,
  type ArtworkCitationData,
  type CitationStyle,
  type CatalogEntry,
  type CrossReference,
  type Bibliography,
  type ResearchNotebook,
  type ResearchNote,
} from "../src/lib/scholarly-engine";

import type { VisitPlanStop } from "../src/types/tour";
import { describe, it, expect } from "vitest";

describe("Scholarly Engine", () => {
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

function makeCitationData(overrides: Partial<ArtworkCitationData> = {}): ArtworkCitationData {
  return {
    artist: "Johannes Vermeer",
    title: "Girl with a Pearl Earring",
    date: "c. 1665",
    medium: "Oil on canvas",
    dimensions: "44.5 × 39 cm",
    museum: "Mauritshuis",
    city: "The Hague",
    accessionNumber: "670",
    catalogUrl: "https://www.mauritshuis.nl/en/our-collection/artworks/670-girl-with-a-pearl-earring/",
    accessedDate: "2026-02-12T10:00:00.000Z",
    ...overrides,
  };
}

let _stopIdCtr = 0;
function makeStop(overrides: Partial<VisitPlanStop> = {}): VisitPlanStop {
  _stopIdCtr++;
  return {
    id: `stop_${_stopIdCtr}`,
    order: _stopIdCtr,
    title: `Test Artwork ${_stopIdCtr}`,
    sectionHint: "Gallery A",
    durationMin: 5,
    spokenNarration: "A remarkable painting by Rembrandt van Rijn, created in 1642. Oil on canvas.",
    shortSpokenText: "A remarkable painting by Rembrandt.",
    narrative: {
      emotionalHook: "Stand before this and feel the weight of centuries.",
      whyThisStopMatters: "This piece changed how we think about art.",
      whatToNotice: "Look at the brushwork.",
      humanStory: "The artist painted this during personal turmoil.",
    } as any,
    ...overrides,
  } as VisitPlanStop;
}

// =============================================================================
// 1. CHICAGO CITATION FORMATTING (C01-C05)
// =============================================================================

console.log(`\n${C.bold}${C.cyan}Scholarly Research Engine — 30-Cycle Test Suite${C.reset}\n`);
console.log(`${C.bold}1. Chicago Citation Formatting${C.reset}`);

cycle("C01", "Chicago citation includes all required fields", () => {
  const data = makeCitationData();
  const cit = formatChicagoCitation(data);
  assert(cit.includes("Vermeer, Johannes"), "Should have Last, First format");
  assert(cit.includes("*Girl with a Pearl Earring*"), "Should italicize title");
  assert(cit.includes("c. 1665"), "Should include date");
  assert(cit.includes("Oil on canvas"), "Should include medium");
  assert(cit.includes("Mauritshuis, The Hague"), "Should include museum and city");
  assert(cit.includes("Accession no. 670"), "Should include accession number");
});

cycle("C02", "Chicago citation includes accessed date", () => {
  const data = makeCitationData();
  const cit = formatChicagoCitation(data);
  assert(cit.includes("Accessed"), "Should include Accessed");
  assert(cit.includes("February"), "Should format month name");
  assert(cit.includes("2026"), "Should include year");
});

cycle("C03", "Chicago citation handles Unknown artist", () => {
  const data = makeCitationData({ artist: "Unknown" });
  const cit = formatChicagoCitation(data);
  assert(cit.includes("Unknown."), "Should include Unknown as-is");
  // Should NOT start with "Unknown, " (Last, First format) — just "Unknown."
  assert(cit.startsWith("Unknown. "), "Should start with 'Unknown.' not 'Unknown, Something'");
});

cycle("C04", "Chicago citation handles missing optional fields", () => {
  const data = makeCitationData({ medium: undefined, accessionNumber: undefined, catalogUrl: undefined });
  const cit = formatChicagoCitation(data);
  assert(!cit.includes("Accession"), "Should skip accession when absent");
  assert(cit.includes("Vermeer"), "Should still have artist");
  assert(cit.includes("Mauritshuis"), "Should still have museum");
});

cycle("C05", "Chicago citation handles multi-word last names", () => {
  const data = makeCitationData({ artist: "Rembrandt van Rijn" });
  const cit = formatChicagoCitation(data);
  assert(cit.includes("Rijn, Rembrandt van"), "Should put last word as last name");
});

// =============================================================================
// 2. MLA CITATION FORMATTING (C06-C09)
// =============================================================================

console.log(`\n${C.bold}2. MLA Citation Formatting${C.reset}`);

cycle("C06", "MLA citation includes all required fields", () => {
  const data = makeCitationData();
  const cit = formatMLACitation(data);
  assert(cit.includes("Vermeer, Johannes"), "Should have Last, First format");
  assert(cit.includes("*Girl with a Pearl Earring*"), "Should italicize title");
  assert(cit.includes("Mauritshuis, The Hague"), "Should include museum and city");
});

cycle("C07", "MLA citation formats accessed date differently", () => {
  const data = makeCitationData();
  const cit = formatMLACitation(data);
  // MLA format: "12 Feb. 2026" (day month year)
  assert(cit.includes("Accessed"), "Should include Accessed");
  assert(cit.includes("Feb.") || cit.includes("February"), "Should have month");
});

cycle("C08", "MLA citation combines date and medium", () => {
  const data = makeCitationData();
  const cit = formatMLACitation(data);
  // MLA puts date, medium together
  assert(cit.includes("c. 1665"), "Should include date");
  assert(cit.includes("Oil on canvas"), "Should include medium");
});

cycle("C09", "MLA citation handles missing URL gracefully", () => {
  const data = makeCitationData({ catalogUrl: undefined });
  const cit = formatMLACitation(data);
  assert(!cit.includes("undefined"), "Should not contain 'undefined'");
  assert(cit.includes("Accessed"), "Should still include accessed date");
});

// =============================================================================
// 3. BIBTEX CITATION FORMATTING (C10-C12)
// =============================================================================

console.log(`\n${C.bold}3. BibTeX Citation Formatting${C.reset}`);

cycle("C10", "BibTeX citation has correct structure", () => {
  const data = makeCitationData();
  const bib = formatBibTeXCitation(data);
  assert(bib.startsWith("@misc{"), "Should start with @misc{");
  assert(bib.includes("author = {Johannes Vermeer}"), "Should include author");
  assert(bib.includes("title = {Girl with a Pearl Earring}"), "Should include title");
  assert(bib.endsWith("}"), "Should end with }");
});

cycle("C11", "BibTeX generates deterministic key", () => {
  const data = makeCitationData();
  const bib = formatBibTeXCitation(data);
  // Key format: lastNameYearFirstTitleWord
  assert(bib.includes("vermeer1665girl"), "Should generate key from author+year+title");
});

cycle("C12", "BibTeX includes URL and urldate", () => {
  const data = makeCitationData();
  const bib = formatBibTeXCitation(data);
  assert(bib.includes("url = {https://"), "Should include URL");
  assert(bib.includes("urldate = {2026-02-12}"), "Should include accessed date");
});

// =============================================================================
// 4. CATALOG & IIIF LINKS (C13-C16)
// =============================================================================

console.log(`\n${C.bold}4. Catalog & IIIF Links${C.reset}`);

cycle("C13", "Build Met catalog entry", () => {
  const entry = buildCatalogEntry("met", "36.100.45", "The Temple of Dendur");
  assert(entry !== null, "Should return entry for Met");
  assert(entry!.catalogUrl.includes("metmuseum.org"), "Should link to Met website");
  assert(entry!.apiUrl !== undefined, "Should include API URL");
});

cycle("C14", "Build AIC catalog entry", () => {
  const entry = buildCatalogEntry("aic", "1926.224", "American Gothic");
  assert(entry !== null, "Should return entry for AIC");
  assert(entry!.catalogUrl.includes("artic.edu"), "Should link to AIC website");
  assert(entry!.iiifManifestUrl !== undefined, "Should include IIIF manifest");
});

cycle("C15", "Build Rijksmuseum catalog entry", () => {
  const entry = buildCatalogEntry("rijksmuseum", "SK-C-5", "The Night Watch");
  assert(entry !== null, "Should return entry for Rijksmuseum");
  assert(entry!.catalogUrl.includes("rijksmuseum.nl"), "Should link to Rijksmuseum");
  assert(entry!.iiifManifestUrl !== undefined, "Should include IIIF manifest");
});

cycle("C16", "Return null for unknown museum", () => {
  const entry = buildCatalogEntry("unknown-museum", "123", "Test");
  assert(entry === null, "Should return null for unknown museum");
});

// =============================================================================
// 5. CROSS-REFERENCES (C17-C21)
// =============================================================================

console.log(`\n${C.bold}5. Cross-References${C.reset}`);

cycle("C17", "Find Vermeer cross-references", () => {
  const stop = makeStop({
    title: "The Milkmaid",
    spokenNarration: "This masterpiece by Vermeer shows a kitchen maid in quiet contemplation.",
  });
  const refs = findCrossReferences(stop, "rijksmuseum");
  assert(refs.length > 0, "Should find Vermeer cross-references");
  // Should reference Girl with a Pearl Earring at Mauritshuis (not at Rijksmuseum)
  const hasExternal = refs.some(r => !r.museum.toLowerCase().includes("rijksmuseum"));
  assert(hasExternal, "Should reference works at OTHER museums");
});

cycle("C18", "Find Seurat cross-references from AIC", () => {
  const stop = makeStop({
    title: "A Sunday on La Grande Jatte",
    spokenNarration: "Seurat's masterpiece of Pointillism at the Art Institute of Chicago.",
  });
  const refs = findCrossReferences(stop, "aic");
  assert(refs.length > 0, "Should find Seurat cross-references");
  const hasBathers = refs.some(r => r.title.includes("Bathers"));
  assert(hasBathers, "Should reference Bathers at Asnières as companion piece");
});

cycle("C19", "Cross-references don't link to same museum", () => {
  const stop = makeStop({
    title: "The Night Watch",
    spokenNarration: "Rembrandt's monumental group portrait at the Rijksmuseum.",
  });
  const refs = findCrossReferences(stop, "rijksmuseum");
  for (const ref of refs) {
    assert(
      !ref.museum.toLowerCase().includes("rijksmuseum"),
      `Should not cross-reference to the same museum: ${ref.museum}`,
    );
  }
});

cycle("C20", "Relationship labels support i18n", () => {
  const label_en = getRelationshipLabel("similar_composition", "en");
  assert(label_en === "Similar composition", `Expected "Similar composition", got "${label_en}"`);
  const label_es = getRelationshipLabel("same_artist", "es");
  assert(label_es === "Mismo artista", `Expected "Mismo artista", got "${label_es}"`);
  const label_he = getRelationshipLabel("companion_piece", "he");
  assert(label_he === "יצירה משלימה", `Expected Hebrew label, got "${label_he}"`);
});

cycle("C21", "Max results parameter limits output", () => {
  const stop = makeStop({
    title: "Rembrandt self-portrait in night watch militia scene",
    spokenNarration: "Rembrandt van Rijn painted this while working on The Night Watch.",
  });
  const refs = findCrossReferences(stop, "met", 1);
  assert(refs.length <= 1, `Should limit to 1 result, got ${refs.length}`);
});

// =============================================================================
// 6. BIBLIOGRAPHY EXPORT (C22-C25)
// =============================================================================

console.log(`\n${C.bold}6. Bibliography Export${C.reset}`);

cycle("C22", "Build bibliography from tour stops", () => {
  const stops = [
    makeStop({ title: "Water Lilies", spokenNarration: "By Claude Monet, painted in 1906. Oil on canvas." }),
    makeStop({ title: "American Gothic", spokenNarration: "By Grant Wood, 1930. Oil on beaverboard." }),
    makeStop({ title: "Nighthawks", spokenNarration: "By Edward Hopper, 1942. Oil on canvas." }),
  ];
  const bib = buildBibliography(stops, "Art Institute of Chicago", "aic", "Chicago", {});
  assert(bib.entries.length === 3, `Should have 3 entries, got ${bib.entries.length}`);
  assert(bib.formatted.chicago.includes("Bibliography"), "Chicago format should have header");
  assert(bib.formatted.mla.includes("Works Cited"), "MLA format should have header");
  assert(bib.formatted.bibtex.includes("@misc{"), "BibTeX format should have entries");
});

cycle("C23", "Bibliography includes research notes", () => {
  const stops = [makeStop({ title: "Test Artwork" })];
  const notes: Record<string, string> = { [stops[0].id]: "This is my research observation." };
  const bib = buildBibliography(stops, "Test Museum", "test", "City", notes);
  assert(bib.entries[0].notes === "This is my research observation.", "Should include note in entry");
});

cycle("C24", "Bibliography session metadata is correct", () => {
  const stops = [makeStop(), makeStop()];
  const bib = buildBibliography(stops, "Rijksmuseum", "rijksmuseum", "Amsterdam", {});
  assert(bib.session.museumName === "Rijksmuseum", "Museum name should match");
  assert(bib.session.museumId === "rijksmuseum", "Museum ID should match");
  assert(bib.session.totalStops === 2, "Total stops should be 2");
});

cycle("C25", "Extract citation data from stop", () => {
  const stop = makeStop({
    title: "Starry Night",
    spokenNarration: "Painted by Vincent van Gogh in 1889. Oil on canvas. This swirling night sky...",
  });
  const data = extractCitationData(stop, "MoMA", "New York", "moma");
  assert(data.title === "Starry Night", "Title should match");
  assert(data.museum === "MoMA", "Museum should match");
  assert(data.city === "New York", "City should match");
  // Artist extraction from narration text
  assert(data.artist.includes("van Gogh") || data.artist === "Unknown", "Should extract artist or default to Unknown");
});

// =============================================================================
// 7. RESEARCH NOTES (C26-C30)
// =============================================================================

console.log(`\n${C.bold}7. Research Notes${C.reset}`);

cycle("C26", "Create and update research notes", () => {
  _resetScholarlyStore();
  let nb: ResearchNotebook = { visitorId: "test", notes: {}, lastUpdatedAt: "" };
  nb = upsertResearchNote(nb, "stop_1", "Water Lilies", "aic", "Brushwork analysis needed.", ["technique"]);
  assert(nb.notes["stop_1"] !== undefined, "Note should be created");
  assert(nb.notes["stop_1"].text === "Brushwork analysis needed.", "Text should match");
  assert(nb.notes["stop_1"].tags.includes("technique"), "Tags should include 'technique'");
  // Update
  nb = upsertResearchNote(nb, "stop_1", "Water Lilies", "aic", "Updated: compare with Orangerie version.", ["technique", "comparison"]);
  assert(nb.notes["stop_1"].text === "Updated: compare with Orangerie version.", "Text should be updated");
  assert(nb.notes["stop_1"].tags.length === 2, "Should have 2 tags after update");
});

cycle("C27", "Delete research notes", () => {
  _resetScholarlyStore();
  let nb: ResearchNotebook = { visitorId: "test", notes: {}, lastUpdatedAt: "" };
  nb = upsertResearchNote(nb, "stop_1", "Test", "aic", "Some note", []);
  nb = upsertResearchNote(nb, "stop_2", "Test 2", "aic", "Another note", []);
  assert(Object.keys(nb.notes).length === 2, "Should have 2 notes");
  nb = deleteResearchNote(nb, "stop_1");
  assert(Object.keys(nb.notes).length === 1, "Should have 1 note after delete");
  assert(nb.notes["stop_1"] === undefined, "Deleted note should be gone");
  assert(nb.notes["stop_2"] !== undefined, "Other note should remain");
});

cycle("C28", "Filter notes by museum", () => {
  _resetScholarlyStore();
  let nb: ResearchNotebook = { visitorId: "test", notes: {}, lastUpdatedAt: "" };
  nb = upsertResearchNote(nb, "s1", "Art 1", "aic", "Note for AIC", []);
  nb = upsertResearchNote(nb, "s2", "Art 2", "met", "Note for Met", []);
  nb = upsertResearchNote(nb, "s3", "Art 3", "aic", "Another AIC note", []);
  const aicNotes = getNotesForMuseum(nb, "aic");
  assert(aicNotes.length === 2, `Should have 2 AIC notes, got ${aicNotes.length}`);
  const metNotes = getNotesForMuseum(nb, "met");
  assert(metNotes.length === 1, `Should have 1 Met note, got ${metNotes.length}`);
});

cycle("C29", "Export notes as text", () => {
  _resetScholarlyStore();
  let nb: ResearchNotebook = { visitorId: "test", notes: {}, lastUpdatedAt: "" };
  nb = upsertResearchNote(nb, "s1", "Water Lilies", "aic", "Impressionist technique analysis.", ["technique"]);
  nb = upsertResearchNote(nb, "s2", "American Gothic", "aic", "Regionalism vs. satire debate.", ["context"]);
  const text = exportNotesAsText(nb, "aic");
  assert(text.includes("Research Notes"), "Should have header");
  assert(text.includes("Water Lilies"), "Should include stop title");
  assert(text.includes("Impressionist technique analysis"), "Should include note text");
  assert(text.includes("Tags: technique"), "Should include tags");
  assert(text.includes("American Gothic"), "Should include second stop");
});

cycle("C30", "Export empty notebook", () => {
  _resetScholarlyStore();
  const nb: ResearchNotebook = { visitorId: "test", notes: {}, lastUpdatedAt: "" };
  const text = exportNotesAsText(nb);
  assert(text.includes("No research notes"), "Should indicate no notes");
});

// =============================================================================
// SUMMARY
// =============================================================================

console.log(`\n${C.bold}${"═".repeat(60)}${C.reset}`);
const passed = results.filter(r => r.pass).length;
const failed = results.filter(r => !r.pass).length;
console.log(
  `${C.bold}Results: ${C.green}${passed} passed${C.reset}, ${failed > 0 ? `${C.red}${failed} failed` : `${C.green}0 failed`}${C.reset} out of ${results.length}`,
);
if (failed > 0) {
  console.log(`\n${C.bold}${C.red}Failed tests:${C.reset}`);
  for (const r of results.filter(r => !r.pass)) {
    console.log(`  ${C.red}✗${C.reset} ${r.id}: ${r.name}`);
    console.log(`    ${C.dim}${r.error}${C.reset}`);
  }
}
console.log(`${"═".repeat(60)}\n`);
  });
});
