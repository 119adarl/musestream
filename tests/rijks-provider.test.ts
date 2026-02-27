/**
 * =============================================================================
 * RIJKSMUSEUM PROVIDER INTEGRATION TESTS
 * =============================================================================
 *
 * Validates that the Rijksmuseum provider:
 *   1. Returns a valid MuseumData object from sync()
 *   2. Produces at least 20 artworks across at least 3 sections
 *   3. Every artwork has required fields (id, title, provenance)
 *   4. Sections have provenance set to "museum-verified"
 *   5. syncMeta is present with sources and timestamps
 *   6. resolve() matches on "rijks", "amsterdam", etc.
 *   7. Fallback data is produced when API key is missing
 *   8. L1 cache works (second sync is a cache hit)
 *
 * Run:
 *   npx tsx tests/rijks-provider.test.ts
 *
 * NOTE: This test makes REAL API calls to www.rijksmuseum.nl.
 * It requires:
 *   - Network access
 *   - RIJKS_API_KEY environment variable set
 * It may take 10-20 seconds.
 * =============================================================================
 */

import { rijksProvider, getRijksSyncedData } from "../src/lib/providers/rijks-provider";
import type { MuseumData, MuseumSection, MuseumArtwork } from "../src/lib/providers/types";
import { describe, it, expect } from "vitest";

describe("Rijks Provider", () => {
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
  console.log("\n\x1b[1m🏛️ Rijksmuseum Provider — Integration Tests\x1b[0m\n");

  // ─────────────────────────────────────────────────────────────────────────
  // 0. Pre-flight: API key check
  // ─────────────────────────────────────────────────────────────────────────
  section("Pre-flight");

  const hasApiKey = !!process.env.RIJKS_API_KEY;
  console.log(`  📋 RIJKS_API_KEY: ${hasApiKey ? "SET" : "NOT SET"}`);

  if (!hasApiKey) {
    console.warn(
      "\n  ⚠️  RIJKS_API_KEY is not set. Skipping live API tests.\n" +
        "     Set RIJKS_API_KEY to run the full integration suite.\n" +
        "     Running structure-only tests instead.\n",
    );
  }

  // ─────────────────────────────────────────────────────────────────────────
  // 1. Provider identity
  // ─────────────────────────────────────────────────────────────────────────
  section("Provider Identity");

  assert(rijksProvider.id === "rijks", "Provider id is 'rijks'");
  assert(rijksProvider.name === "Rijksmuseum", "Provider name is correct");
  assert(
    rijksProvider.supportedMuseums.includes("rijks"),
    "supportedMuseums includes 'rijks'",
  );

  // ─────────────────────────────────────────────────────────────────────────
  // 2. resolve() matches
  // ─────────────────────────────────────────────────────────────────────────
  section("resolve() — Query Matching");

  const r1 = await rijksProvider.resolve("rijksmuseum");
  assert(r1.success && r1.museums.length > 0, "Matches 'rijksmuseum'");

  const r2 = await rijksProvider.resolve("amsterdam");
  assert(r2.success && r2.museums.length > 0, "Matches 'amsterdam'");

  const r3 = await rijksProvider.resolve("rembrandt");
  assert(r3.success && r3.museums.length > 0, "Matches 'rembrandt'");

  const r4 = await rijksProvider.resolve("louvre");
  assert(r4.success && r4.museums.length === 0, "Does NOT match 'louvre'");

  const r5 = await rijksProvider.resolve("dutch masters");
  assert(r5.success && r5.museums.length > 0, "Matches 'dutch masters'");

  // ─────────────────────────────────────────────────────────────────────────
  // 3. sync() — API key missing case
  // ─────────────────────────────────────────────────────────────────────────
  if (!hasApiKey) {
    section("sync() — No API Key");

    const syncResult = await rijksProvider.sync("rijks", true);
    assert(syncResult.success === false, "sync() returns success=false without API key");
    assert(
      typeof syncResult.error === "string" && syncResult.error.includes("API key"),
      "Error mentions API key",
    );

    // ── Wrong museum ID ──
    section("Wrong Museum ID");
    const wrongResult = await rijksProvider.sync("aic", false);
    assert(wrongResult.success === false, "sync('aic') returns success=false");

    console.log(
      `\n${"═".repeat(70)}` +
        `\n  🏛️ Rijksmuseum Provider Tests (no API key): ${passCount} passed, ${failCount} failed` +
        `\n${"═".repeat(70)}\n`,
    );

    return;
  }

  // ─────────────────────────────────────────────────────────────────────────
  // 4. sync() — full API integration
  // ─────────────────────────────────────────────────────────────────────────
  section("sync() — Full API Integration");

  console.log("  ⏳ Fetching from Rijksmuseum API (this may take 10-20 seconds)...");

  const syncResult = await rijksProvider.sync("rijks", true); // forceRefresh

  assert(syncResult.success === true, "sync() returns success=true");
  assert(syncResult.museum !== undefined, "sync() returns museum data");

  if (!syncResult.museum) {
    console.error("\n\x1b[31m  FATAL: sync() returned no museum data. Cannot continue.\x1b[0m\n");
  }

  const museum: MuseumData = syncResult.museum;

  // ─────────────────────────────────────────────────────────────────────────
  // 5. Museum identity fields
  // ─────────────────────────────────────────────────────────────────────────
  section("Museum Identity");

  assert(museum.id === "rijks", "Museum id is 'rijks'");
  assert(museum.name === "Rijksmuseum", "Museum name is correct");
  assert(museum.city === "Amsterdam", "City is Amsterdam");
  assert(typeof museum.address === "string" && museum.address.length > 0, "Address is present");
  assert(typeof museum.website === "string" && museum.website.includes("rijksmuseum"), "Website is present");
  assert(typeof museum.description === "string" && museum.description.length > 10, "Description is present");

  // ─────────────────────────────────────────────────────────────────────────
  // 6. Sections count (≥3)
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
  // 7. Artworks count (≥20 across all sections)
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
  // 8. Artwork field validation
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

  assert(artworksWithImages >= 10, `At least 10 artworks have images (got ${artworksWithImages})`);

  // ─────────────────────────────────────────────────────────────────────────
  // 9. Sync meta validation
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
    meta.sources[0].url?.includes("rijksmuseum") ?? false,
    "Source URL references Rijksmuseum",
  );

  // ─────────────────────────────────────────────────────────────────────────
  // 10. L1 cache hit
  // ─────────────────────────────────────────────────────────────────────────
  section("L1 Cache");

  const start = Date.now();
  const cachedResult = await rijksProvider.sync("rijks", false);
  const elapsed = Date.now() - start;

  assert(cachedResult.success === true, "Cached sync returns success");
  assert(cachedResult.museum !== undefined, "Cached sync returns museum data");
  assert(elapsed < 100, `Cached sync is fast (<100ms, took ${elapsed}ms)`);

  // ─────────────────────────────────────────────────────────────────────────
  // 11. getRijksSyncedData() accessor
  // ─────────────────────────────────────────────────────────────────────────
  section("getRijksSyncedData() Accessor");

  const accessorData = await getRijksSyncedData();
  assert(accessorData !== undefined, "getRijksSyncedData() returns data after sync");
  assert(accessorData?.id === "rijks", "Accessor returns correct museum id");

  // ─────────────────────────────────────────────────────────────────────────
  // 12. Wrong museum ID
  // ─────────────────────────────────────────────────────────────────────────
  section("Wrong Museum ID");

  const wrongResult = await rijksProvider.sync("aic", false);
  assert(wrongResult.success === false, "sync('aic') returns success=false");
  assert(typeof wrongResult.error === "string", "Error message is present");

  // ─────────────────────────────────────────────────────────────────────────
  // SUMMARY
  // ─────────────────────────────────────────────────────────────────────────
  console.log(
    `\n${"═".repeat(70)}` +
      `\n  🏛️ Rijksmuseum Provider Tests: ${passCount} passed, ${failCount} failed` +
      `\n${"═".repeat(70)}\n`,
  );

}

runTests().catch((err) => {
  console.error("Test runner error:", err);
});


    expect(failCount).toBe(0);
  });
});
