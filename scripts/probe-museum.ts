/**
 * CLI script to probe data sources for a museum URL.
 *
 * Usage:
 *   npx tsx scripts/probe-museum.ts "Museum Name" "https://museum-website.org"
 *   npx tsx scripts/probe-museum.ts --iiif "https://example.org/iiif/collection.json"
 */

import { parseIIIFCollection } from "../src/lib/content-ingestion/providers/iiif-parser";
import { scoreContentQuality } from "../src/lib/content-ingestion/quality-scoring";
import { deduplicateObjects } from "../src/lib/content-ingestion/deduplication";

async function main() {
  const args = process.argv.slice(2);

  if (args.length === 0) {
    console.log("Usage:");
    console.log('  npx tsx scripts/probe-museum.ts "Museum Name" "https://museum-website.org"');
    console.log('  npx tsx scripts/probe-museum.ts --iiif "https://example.org/iiif/collection.json"');
    process.exit(0);
  }

  // IIIF mode
  if (args[0] === "--iiif" && args[1]) {
    const iiifUrl = args[1];
    console.log(`\n=== IIIF Probe: ${iiifUrl} ===\n`);

    const result = await parseIIIFCollection(iiifUrl, {
      maxManifests: 30,
      concurrency: 3,
    });

    console.log(`Objects found: ${result.objects.length}`);
    console.log(`Galleries found: ${result.galleries.length}`);
    if (result.warnings.length) {
      console.log(`Warnings: ${result.warnings.join(", ")}`);
    }

    if (result.objects.length > 0) {
      const dedup = deduplicateObjects(result.objects);
      console.log(`After dedup: ${dedup.objects.length} (removed ${dedup.stats.duplicatesRemoved})`);

      const quality = scoreContentQuality(dedup.objects, result.galleries);
      console.log(`\nQuality: ${quality.grade} (${(quality.overallScore * 100).toFixed(0)}%)`);
      console.log(`Recommendation: ${quality.recommendation}`);
      for (const dim of quality.dimensions) {
        console.log(`  ${dim.name}: ${(dim.score * 100).toFixed(0)}%`);
      }
      if (quality.topIssues.length) {
        console.log(`\nIssues:`);
        for (const issue of quality.topIssues) {
          console.log(`  - ${issue}`);
        }
      }
    }

    return;
  }

  // Website probe mode
  const name = args[0];
  const website = args[1];

  if (!website) {
    console.error("Please provide a museum name and website URL");
    process.exit(1);
  }

  console.log(`\n=== Probing: ${name} (${website}) ===\n`);

  // Check common IIIF paths
  const iiifPaths = [
    "/iiif/collection.json",
    "/api/iiif/collection",
    "/iiif/2/collection.json",
    "/iiif/presentation/v3/collection",
  ];

  for (const path of iiifPaths) {
    try {
      const url = new URL(path, website).toString();
      console.log(`Checking IIIF: ${url}`);
      const res = await fetch(url, {
        headers: { Accept: "application/ld+json, application/json" },
        signal: AbortSignal.timeout(5000),
      });

      if (res.ok) {
        const data = await res.json();
        if (data.type === "Collection" || data["@type"] === "sc:Collection") {
          console.log(`  ✓ IIIF Collection found at ${url}`);
          console.log(`  Items: ${(data.items || data.manifests || []).length}`);
        }
      }
    } catch {
      // Not found, continue
    }
  }

  // Check common API patterns
  const apiPaths = ["/api/v1/", "/api/collection/", "/api/objects/"];
  for (const path of apiPaths) {
    try {
      const url = new URL(path, website).toString();
      console.log(`Checking API: ${url}`);
      const res = await fetch(url, {
        headers: { Accept: "application/json" },
        signal: AbortSignal.timeout(5000),
      });
      if (res.ok) {
        console.log(`  ✓ API endpoint responds at ${url}`);
      }
    } catch {
      // Not found
    }
  }

  console.log("\nProbe complete.");
}

main().catch(console.error);
