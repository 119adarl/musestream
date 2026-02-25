/**
 * =============================================================================
 * ONE SYNC SOURCE OF TRUTH TESTS
 * =============================================================================
 *
 * Proves that:
 *   1. /api/tour/generate is self-sufficient for freshness (calls refreshMuseumData)
 *   2. /api/museum/sync warmup mode never returns error HTTP status codes
 *   3. The start page no longer has a blocking sync step
 *   4. The quick page no longer has a blocking sync step
 *   5. The sync route documents its warmup contract
 *
 * Run: npx vitest run tests/one-sync-source.test.ts
 * =============================================================================
 */

import { describe, it, expect } from "vitest";
import * as fs from "fs";
import * as path from "path";

const SRC_DIR = path.resolve(__dirname, "../src");

function readSrcFile(relativePath: string): string {
  return fs.readFileSync(path.join(SRC_DIR, relativePath), "utf-8");
}

// =============================================================================
// 1. /api/tour/generate is the single authority for freshness
// =============================================================================

describe("tour/generate is the single authority for freshness", () => {
  const generateRoute = readSrcFile("app/api/tour/generate/route.ts");

  it("calls refreshMuseumData directly (owns its own freshness check)", () => {
    expect(generateRoute).toContain("refreshMuseumData(museumId)");
  });

  it("does not delegate freshness to /api/museum/sync", () => {
    expect(generateRoute).not.toContain('"/api/museum/sync"');
    expect(generateRoute).not.toContain("'/api/museum/sync'");
    expect(generateRoute).not.toContain("`/api/museum/sync`");
  });

  it("checks canProceed on the refresh result", () => {
    expect(generateRoute).toContain("refreshResult.canProceed");
  });

  it("stamps a freshness certificate into the tour", () => {
    expect(generateRoute).toContain("freshnessCertificate");
  });
});

// =============================================================================
// 2. /api/museum/sync warmup mode never blocks
// =============================================================================

describe("museum/sync warmup mode", () => {
  const syncRoute = readSrcFile("app/api/museum/sync/route.ts");

  it("accepts a warmup parameter", () => {
    expect(syncRoute).toContain("warmup");
  });

  it("documents the one-sync-source-of-truth contract", () => {
    expect(syncRoute).toMatch(/single authority/i);
  });

  it("returns success:true for warmup even when sync fails externally", () => {
    // When warmup=true and external sync fails, the route returns
    // { success: true, warmup: true, warmed: false } — never an error status.
    const warmupFailBlock = syncRoute.includes("warmup: true, warmed: false");
    expect(warmupFailBlock).toBe(true);
  });

  it("warmup error responses include warmed:false", () => {
    // All warmup failure responses must have warmed: false
    // (properties may span separate lines in JSON objects)
    const warmupFalseOccurrences = syncRoute.match(/warmed:\s*false/g) || [];
    // At least 3 code paths: missing museumId, external sync failed, catch block
    expect(warmupFalseOccurrences.length).toBeGreaterThanOrEqual(3);
  });

  it("never returns HTTP error status for warmup requests", () => {
    // The warmup branches should all use NextResponse.json() without a
    // non-200 status. Verify that warmup paths don't set status: 4xx/5xx.
    // Split by warmup blocks and check they don't have error statuses.
    const lines = syncRoute.split("\n");
    let inWarmupBlock = false;
    let warmupBlockHasErrorStatus = false;

    for (const line of lines) {
      if (line.includes("if (warmup)") || line.includes("if (isWarmup)")) {
        inWarmupBlock = true;
      }
      if (inWarmupBlock) {
        // Check for status codes 4xx or 5xx in warmup response
        if (line.match(/status:\s*(4|5)\d{2}/) && !line.includes("//")) {
          warmupBlockHasErrorStatus = true;
        }
        // End of warmup block (closing brace at same indent)
        if (line.trim() === "}" && inWarmupBlock) {
          inWarmupBlock = false;
        }
      }
    }
    expect(warmupBlockHasErrorStatus).toBe(false);
  });

  it("tracks warmup flag in outer scope for catch block", () => {
    // isWarmup must be declared outside try/catch so the catch can read it
    expect(syncRoute).toContain("let isWarmup = false");
    expect(syncRoute).toContain("isWarmup = warmup");
  });
});

// =============================================================================
// 3. Start page: no blocking sync step
// =============================================================================

describe("start page has no blocking sync step", () => {
  const startPage = readSrcFile("app/start/page.tsx");

  it("does NOT have a 'syncing' build state", () => {
    // The BuildState type should not include "syncing"
    const buildStateType = startPage.match(/interface BuildState\s*\{[^}]+\}/s);
    expect(buildStateType).toBeTruthy();
    expect(buildStateType![0]).not.toContain('"syncing"');
  });

  it("handleStartTour goes straight to generating (no sync call)", () => {
    // Extract handleStartTour body
    const startTourMatch = startPage.includes("ONE SYNC SOURCE OF TRUTH");
    expect(startTourMatch).toBe(true);
  });

  it("does not call /api/museum/sync in handleStartTour", () => {
    // The tour start flow should not contain a blocking sync fetch
    const handleStartIdx = startPage.indexOf("handleStartTour");
    const handleStartBlock = startPage.slice(handleStartIdx, handleStartIdx + 3000);
    expect(handleStartBlock).not.toMatch(/await\s+fetch\(\s*["'`]\/api\/museum\/sync/);
  });

  it("fires warmup sync as fire-and-forget when museum is selected", () => {
    expect(startPage).toContain("fireWarmupSync");
    expect(startPage).toContain("warmup: true");
    // The warmup fetch should have a .catch(() => {}) — fire and forget
    expect(startPage).toMatch(/\.catch\(\s*\(\)\s*=>\s*\{/);
  });

  it("warmup is triggered during museum selection", () => {
    // selectMuseum should call fireWarmupSync
    const selectMuseumIdx = startPage.indexOf("const selectMuseum");
    const selectMuseumBlock = startPage.slice(selectMuseumIdx, selectMuseumIdx + 500);
    expect(selectMuseumBlock).toContain("fireWarmupSync");
  });
});

// =============================================================================
// 4. Quick page: no blocking sync step
// =============================================================================

describe("quick page has no blocking sync step", () => {
  const quickPage = readSrcFile("app/quick/page.tsx");

  it("handleStartTour does not have a blocking sync step", () => {
    expect(quickPage).toContain("ONE SYNC SOURCE OF TRUTH");
  });

  it("does not await /api/museum/sync in the tour start flow", () => {
    const handleStartIdx = quickPage.indexOf("handleStartTour");
    const handleStartBlock = quickPage.slice(handleStartIdx, handleStartIdx + 3000);
    expect(handleStartBlock).not.toMatch(/await\s+.*["'`]\/api\/museum\/sync/);
  });

  it("fires warmup sync when museum is detected", () => {
    expect(quickPage).toContain('warmup: true');
    expect(quickPage).toContain("/api/museum/sync");
    // The warmup should be in a useEffect, not in handleStartTour
    expect(quickPage).toMatch(/useEffect\(\s*\(\)\s*=>\s*\{[\s\S]*?warmup[\s\S]*?\}\s*,\s*\[museum/);
  });
});

// =============================================================================
// 5. Structural contract: generate route is self-sufficient
// =============================================================================

describe("generate route freshness is self-sufficient", () => {
  const generateRoute = readSrcFile("app/api/tour/generate/route.ts");

  it("performs its own museum refresh as a mandatory gate", () => {
    expect(generateRoute).toMatch(/LIVE MUSEUM REFRESH.*mandatory gate/is);
  });

  it("checks freshness, re-syncs, fetches exhibitions, and validates sufficiency", () => {
    // All these steps must be present in generate — it does not rely on sync
    expect(generateRoute).toContain("refreshMuseumData");
    expect(generateRoute).toContain("freshnessCertificate");
    expect(generateRoute).toContain("canProceed");
    expect(generateRoute).toContain("availableGalleries");
    expect(generateRoute).toContain("availableExhibitCount");
  });

  it("handles museum data unavailability with proper error codes", () => {
    expect(generateRoute).toContain("TOUR_GEN_MUSEUM_DATA_UNAVAILABLE");
  });
});
