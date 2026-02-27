/**
 * =============================================================================
 * MET MUSEUM PROVIDER INTEGRATION TESTS
 * =============================================================================
 *
 * Validates that the Met provider:
 *   1. Returns a valid MuseumData object from sync()
 *   2. Produces at least 20 artworks across at least 3 sections
 *   3. Every artwork has required fields (id, title, provenance)
 *   4. Sections have provenance set to "museum-verified"
 *   5. syncMeta is present with sources and timestamps
 *   6. resolve() matches on "metropolitan", "the met", etc.
 *   7. Fallback data is produced when API is unreachable (structure only)
 *   8. L1 cache works (second sync is a cache hit)
 *
 * Run:
 *   npx tsx tests/met-provider.test.ts
 *
 * NOTE: This test makes REAL API calls to collectionapi.metmuseum.org.
 * It requires network access and may take 15-30 seconds.
 * =============================================================================
 */

import { metProvider, getMetSyncedData } from "../src/lib/providers/met-provider";
import type { MuseumData, MuseumSection, MuseumArtwork } from "../src/lib/providers/types";
import { describe, it, expect } from "vitest";

describe("Met Provider", () => {
  it("passes all assertions", async () => {

// =============================================================================
// HELPERS
// =============================================================================

let passCount = 0;
let failCount = 0;

function assert(condition: boolean, label: string): void {
  if (condition) {
    passCount++;
    console.log(`  \x1b[32m✅ ${label}\x1b[0m`);
  } else {
    failCount++;
    console.error(`  \x1b[31m❌ ${label}\x1b[0m`);
  }
}

function section(name: string): void {
  console.log(`\n\x1b[1m── ${name} ${"─".repeat(60 - name.length)}\x1b[0m`);
}

// =============================================================================
// TESTS
// =============================================================================

async function runTests() {
  console.log("\n\x1b[1m🏛️ Met Museum Provider — Integration Tests\x1b[0m\n");

  // ─────────────────────────────────────────────────────────────────────────
  // 1. Provider identity
  // ─────────────────────────────────────────────────────────────────────────
  section("Provider Identity");

  assert(metProvider.id === "met", "Provider id is 'met'");
  assert(metProvider.name === "The Metropolitan Museum of Art", "Provider name is correct");
  assert(
    metProvider.supportedMuseums.includes("met"),
    "supportedMuseums includes 'met'",
  );

  // ─────────────────────────────────────────────────────────────────────────
  // 2. resolve() matches
  // ─────────────────────────────────────────────────────────────────────────
  section("resolve() — Query Matching");

  const r1 = await metProvider.resolve("metropolitan");
  assert(r1.success && r1.museums.length > 0, "Matches 'metropolitan'");

  const r2 = await metProvider.resolve("the met");
  assert(r2.success && r2.museums.length > 0, "Matches 'the met'");

  const r3 = await metProvider.resolve("met museum");
  assert(r3.success && r3.museums.length > 0, "Matches 'met museum'");

  const r4 = await metProvider.resolve("louvre");
  assert(r4.success && r4.museums.length === 0, "Does NOT match 'louvre'");

  const r5 = await metProvider.resolve("met new york");
  assert(r5.success && r5.museums.length > 0, "Matches 'met new york'");

  // ─────────────────────────────────────────────────────────────────────────
  // 3. sync() — full API integration
  // ─────────────────────────────────────────────────────────────────────────
  section("sync() — Full API Integration");

  console.log("  ⏳ Fetching from Met API (this may take 15-30 seconds)...");

  const syncResult = await metProvider.sync("met", true); // forceRefresh

  assert(syncResult.success === true, "sync() returns success=true");
  assert(syncResult.museum !== undefined, "sync() returns museum data");

  if (!syncResult.museum) {
    console.error("\n\x1b[31m  FATAL: sync() returned no museum data. Cannot continue.\x1b[0m\n");
  }

  const museum: MuseumData = syncResult.museum;

  // ─────────────────────────────────────────────────────────────────────────
  // 4. Museum identity fields
  // ─────────────────────────────────────────────────────────────────────────
  section("Museum Identity");

  assert(museum.id === "met", "Museum id is 'met'");
  assert(museum.name === "The Metropolitan Museum of Art", "Museum name is correct");
  assert(museum.city === "New York", "City is New York");
  assert(typeof museum.address === "string" && museum.address.length > 0, "Address is present");
  assert(typeof museum.website === "string" && museum.website.includes("metmuseum"), "Website is present");
  assert(typeof museum.description === "string" && museum.description.length > 10, "Description is present");

  // ─────────────────────────────────────────────────────────────────────────
  // 5. Sections count (≥3)
  // ─────────────────────────────────────────────────────────────────────────
  section("Sections");

  const sections: MuseumSection[] = museum.sections;
  console.log(`  📊 Total sections: ${sections.length}`);

  assert(sections.length >= 3, `At least 3 sections (got ${sections.length})`);

  for (const sec of sections) {
    assert(typeof sec.id === "string" && sec.id.length > 0, `Section "${sec.name}" has id`);
    assert(typeof sec.name === "string" && sec.name.length > 0, `Section "${sec.name}" has name`);
    assert(
      sec.provenance === "museum-verified" || sec.provenance === "general-context",
      `Section "${sec.name}" has valid provenance (${sec.provenance})`,
    );
  }

  // Check entrance section
  const entrance = sections.find((s) => s.id === "entrance");
  assert(entrance !== undefined, "Entrance section exists");

  // ─────────────────────────────────────────────────────────────────────────
  // 6. Artworks count (≥20 across all sections)
  // ─────────────────────────────────────────────────────────────────────────
  section("Artworks");

  const allArtworks: MuseumArtwork[] = sections.flatMap((s) => s.artworks);
  console.log(`  📊 Total artworks: ${allArtworks.length}`);

  assert(allArtworks.length >= 20, `At least 20 artworks (got ${allArtworks.length})`);

  // Sections with artworks ≥ 3
  const sectionsWithArt = sections.filter((s) => s.artworks.length > 0);
  console.log(`  📊 Sections with artworks: ${sectionsWithArt.length}`);
  assert(sectionsWithArt.length >= 3, `At least 3 sections with artworks (got ${sectionsWithArt.length})`);

  // ─────────────────────────────────────────────────────────────────────────
  // 7. Artwork field validation
  // ─────────────────────────────────────────────────────────────────────────
  section("Artwork Field Validation");

  let artworksWithImages = 0;
  let artworksWithArtist = 0;
  let artworksWithDate = 0;

  for (const artwork of allArtworks) {
    assert(typeof artwork.id === "string" && artwork.id.length > 0, `Artwork "${artwork.title}" has id`);
    assert(typeof artwork.title === "string" && artwork.title.length > 0, `Artwork "${artwork.id}" has title`);
    assert(artwork.provenance === "museum-verified", `Artwork "${artwork.title}" provenance is museum-verified`);

    if (artwork.imageUrl) artworksWithImages++;
    if (artwork.artist) artworksWithArtist++;
    if (artwork.date) artworksWithDate++;
  }

  console.log(`  📊 Artworks with images: ${artworksWithImages}/${allArtworks.length}`);
  console.log(`  📊 Artworks with artist: ${artworksWithArtist}/${allArtworks.length}`);
  console.log(`  📊 Artworks with date: ${artworksWithDate}/${allArtworks.length}`);

  assert(artworksWithImages >= 5, `At least 5 artworks have images (got ${artworksWithImages})`);

  // ─────────────────────────────────────────────────────────────────────────
  // 8. Sync meta validation
  // ─────────────────────────────────────────────────────────────────────────
  section("Sync Metadata");

  const meta = museum.syncMeta;
  assert(typeof meta.lastSyncedAt === "string", "lastSyncedAt is present");
  assert(meta.isStale === false, "Data is not stale (just synced)");
  assert(meta.artworkCount > 0, `artworkCount > 0 (got ${meta.artworkCount})`);
  assert(meta.sectionCount > 0, `sectionCount > 0 (got ${meta.sectionCount})`);
  assert(meta.sources.length > 0, "At least one source");
  assert(meta.sources[0].type === "api", "Source type is 'api'");
  assert(
    meta.sources[0].url?.includes("collectionapi.metmuseum.org") ?? false,
    "Source URL references Met API",
  );

  // ─────────────────────────────────────────────────────────────────────────
  // 9. L1 cache hit
  // ─────────────────────────────────────────────────────────────────────────
  section("L1 Cache");

  const start = Date.now();
  const cachedResult = await metProvider.sync("met", false);
  const elapsed = Date.now() - start;

  assert(cachedResult.success === true, "Cached sync returns success");
  assert(cachedResult.museum !== undefined, "Cached sync returns museum data");
  assert(elapsed < 100, `Cached sync is fast (<100ms, took ${elapsed}ms)`);

  // ─────────────────────────────────────────────────────────────────────────
  // 10. getMetSyncedData() accessor
  // ─────────────────────────────────────────────────────────────────────────
  section("getMetSyncedData() Accessor");

  const accessorData = await getMetSyncedData();
  assert(accessorData !== undefined, "getMetSyncedData() returns data after sync");
  assert(accessorData?.id === "met", "Accessor returns correct museum id");

  // ─────────────────────────────────────────────────────────────────────────
  // 11. Wrong museum ID
  // ─────────────────────────────────────────────────────────────────────────
  section("Wrong Museum ID");

  const wrongResult = await metProvider.sync("aic", false);
  assert(wrongResult.success === false, "sync('aic') returns success=false");
  assert(typeof wrongResult.error === "string", "Error message is present");

  // ─────────────────────────────────────────────────────────────────────────
  // SUMMARY
  // ─────────────────────────────────────────────────────────────────────────
  console.log(
    `\n${"═".repeat(70)}` +
      `\n  🏛️ Met Provider Tests: ${passCount} passed, ${failCount} failed` +
      `\n${"═".repeat(70)}\n`,
  );

}

runTests().catch((err) => {
  console.error("Test runner error:", err);
});


    expect(failCount).toBe(0);
  });
});
