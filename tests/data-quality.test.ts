/**
 * =============================================================================
 * DATA QUALITY — Health & Sufficiency Test Suite
 * =============================================================================
 *
 * Tests the core health computation, sufficiency scoring, and related utilities
 * used by the admin data quality dashboard.
 *
 * =============================================================================
 */

import { describe, it, expect } from "vitest";

import {
  computeHealthLevel,
  computeSufficiencyScore,
  type HealthLevel,
} from "@/lib/data-quality/health";

// =============================================================================
// computeHealthLevel
// =============================================================================

describe("computeHealthLevel", () => {
  // ── GREEN scenarios ─────────────────────────────────────────────────
  describe("GREEN — healthy museum", () => {
    it("returns green for >50 objects synced <24h ago", () => {
      const recentSync = new Date(Date.now() - 2 * 60 * 60 * 1000); // 2 hours ago
      const result = computeHealthLevel(80, recentSync, "synced");

      expect(result.level).toBe("green");
      expect(result.reasons).toContain("All checks passed");
    });

    it("returns green for exactly 51 objects synced 23h ago", () => {
      const sync = new Date(Date.now() - 23 * 60 * 60 * 1000);
      const result = computeHealthLevel(51, sync, "synced");

      expect(result.level).toBe("green");
    });
  });

  // ── YELLOW scenarios ────────────────────────────────────────────────
  describe("YELLOW — needs attention", () => {
    it("returns yellow for 20-50 objects", () => {
      const recentSync = new Date(Date.now() - 2 * 60 * 60 * 1000);
      const result = computeHealthLevel(35, recentSync, "synced");

      expect(result.level).toBe("yellow");
      expect(result.reasons.some((r) => r.includes("35 objects"))).toBe(true);
    });

    it("returns yellow for >50 objects synced 2 days ago", () => {
      const oldSync = new Date(Date.now() - 48 * 60 * 60 * 1000); // 2 days ago
      const result = computeHealthLevel(100, oldSync, "synced");

      expect(result.level).toBe("yellow");
      expect(result.reasons.some((r) => r.includes("hours ago"))).toBe(true);
    });

    it("returns yellow for 25 objects synced 3 days ago", () => {
      const sync = new Date(Date.now() - 72 * 60 * 60 * 1000);
      const result = computeHealthLevel(25, sync, "synced");

      expect(result.level).toBe("yellow");
    });
  });

  // ── RED scenarios ───────────────────────────────────────────────────
  describe("RED — critical", () => {
    it("returns red for <20 objects", () => {
      const recentSync = new Date(Date.now() - 1 * 60 * 60 * 1000);
      const result = computeHealthLevel(10, recentSync, "synced");

      expect(result.level).toBe("red");
      expect(result.reasons.some((r) => r.includes("10 objects"))).toBe(true);
    });

    it("returns red for >50 objects synced >7 days ago", () => {
      const oldSync = new Date(Date.now() - 10 * 24 * 60 * 60 * 1000); // 10 days ago
      const result = computeHealthLevel(100, oldSync, "synced");

      expect(result.level).toBe("red");
      expect(result.reasons.some((r) => r.includes("days ago"))).toBe(true);
    });

    it("returns red when sync status is 'failed'", () => {
      const recentSync = new Date(Date.now() - 1 * 60 * 60 * 1000);
      const result = computeHealthLevel(100, recentSync, "failed");

      expect(result.level).toBe("red");
      expect(result.reasons).toContain("Last sync failed");
    });

    it("returns red for null lastSyncedAt (never synced)", () => {
      const result = computeHealthLevel(100, null, "pending");

      expect(result.level).toBe("red");
      expect(result.reasons.some((r) => r.includes("Never synced"))).toBe(true);
    });

    it("returns red for 0 objects", () => {
      const result = computeHealthLevel(0, new Date(), "synced");

      expect(result.level).toBe("red");
    });
  });

  // ── Edge cases ──────────────────────────────────────────────────────
  describe("edge cases", () => {
    it("returns red when both objects and sync are bad", () => {
      const result = computeHealthLevel(5, null, "failed");

      expect(result.level).toBe("red");
      // Should have the sync failed reason (immediate red)
      expect(result.reasons).toContain("Last sync failed");
    });

    it("exact boundary: 50 objects = yellow (not green)", () => {
      const recentSync = new Date(Date.now() - 1 * 60 * 60 * 1000);
      // 50 is NOT > 50, so it falls in the 20-50 range = yellow
      const result = computeHealthLevel(50, recentSync, "synced");

      expect(result.level).toBe("yellow");
    });

    it("exact boundary: 20 objects = yellow (not red)", () => {
      const recentSync = new Date(Date.now() - 1 * 60 * 60 * 1000);
      const result = computeHealthLevel(20, recentSync, "synced");

      expect(result.level).toBe("yellow");
    });

    it("exact boundary: 19 objects = red", () => {
      const recentSync = new Date(Date.now() - 1 * 60 * 60 * 1000);
      const result = computeHealthLevel(19, recentSync, "synced");

      expect(result.level).toBe("red");
    });

    it("sync status 'syncing' does not trigger red", () => {
      const recentSync = new Date(Date.now() - 1 * 60 * 60 * 1000);
      const result = computeHealthLevel(100, recentSync, "syncing");

      expect(result.level).toBe("green");
    });
  });
});

// =============================================================================
// computeSufficiencyScore
// =============================================================================

describe("computeSufficiencyScore", () => {
  it("returns 1.0 for a fully equipped museum", () => {
    const result = computeSufficiencyScore(100, 10, true, true);

    expect(result.score).toBe(1);
    expect(result.reasons).toHaveLength(0);
  });

  it("returns 0 for an empty museum", () => {
    const result = computeSufficiencyScore(0, 0, false, false);

    expect(result.score).toBe(0);
    expect(result.reasons.length).toBeGreaterThan(0);
  });

  it("scores objects up to 0.4", () => {
    // 100 objects → full 0.4
    const full = computeSufficiencyScore(100, 10, true, true);
    // 50 objects → 0.2
    const half = computeSufficiencyScore(50, 10, true, true);

    expect(full.score).toBe(1);
    expect(half.score).toBeLessThan(1);
    expect(half.score).toBeGreaterThan(0.7); // 0.2 + 0.2 + 0.2 + 0.2 = 0.8
  });

  it("flags low object count", () => {
    const result = computeSufficiencyScore(10, 5, true, true);

    expect(result.reasons.some((r) => r.includes("30 objects"))).toBe(true);
  });

  it("flags low gallery count", () => {
    const result = computeSufficiencyScore(100, 1, true, true);

    expect(result.reasons.some((r) => r.includes("3 galleries"))).toBe(true);
  });

  it("flags missing website", () => {
    const result = computeSufficiencyScore(100, 10, false, true);

    expect(result.reasons.some((r) => r.includes("website"))).toBe(true);
    expect(result.score).toBe(0.8); // full objects + galleries + API, no website
  });

  it("flags missing API/IIIF", () => {
    const result = computeSufficiencyScore(100, 10, true, false);

    expect(result.reasons.some((r) => r.includes("API"))).toBe(true);
    expect(result.score).toBe(0.8); // full objects + galleries + website, no API
  });

  it("caps score at 1.0 even with high object/gallery counts", () => {
    const result = computeSufficiencyScore(500, 50, true, true);

    expect(result.score).toBe(1);
  });

  it("generates correct partial scores", () => {
    // 50 objects → 0.2 objects, 5 galleries → 0.1 galleries, website → 0.2, no API → 0
    const result = computeSufficiencyScore(50, 5, true, false);

    // 0.2 (obj) + 0.1 (gal) + 0.2 (web) + 0 (api) = 0.5
    expect(result.score).toBe(0.5);
  });
});

// =============================================================================
// HEALTH LEVEL PRIORITIZATION
// =============================================================================

describe("health level prioritization", () => {
  it("red trumps yellow (bad objects override good sync)", () => {
    const recentSync = new Date(Date.now() - 2 * 60 * 60 * 1000); // 2h ago (green sync)
    const result = computeHealthLevel(5, recentSync, "synced");

    expect(result.level).toBe("red");
  });

  it("failed sync is immediately red regardless of object count", () => {
    const recentSync = new Date(Date.now() - 1 * 60 * 60 * 1000);
    const result = computeHealthLevel(200, recentSync, "failed");

    expect(result.level).toBe("red");
  });

  it("yellow objects + yellow sync = yellow (not red)", () => {
    // 30 objects (yellow) + 3 days old sync (yellow)
    const sync = new Date(Date.now() - 3 * 24 * 60 * 60 * 1000);
    const result = computeHealthLevel(30, sync, "synced");

    expect(result.level).toBe("yellow");
  });
});

// =============================================================================
// MULTIPLE REASONS TRACKING
// =============================================================================

describe("reason tracking", () => {
  it("includes multiple reasons when multiple issues present", () => {
    const result = computeHealthLevel(10, null, "synced");

    expect(result.reasons.length).toBeGreaterThanOrEqual(2);
    expect(result.reasons.some((r) => r.includes("objects"))).toBe(true);
    expect(result.reasons.some((r) => r.includes("Never synced"))).toBe(true);
  });

  it("includes zero reasons for perfect health (just 'All checks passed')", () => {
    const recentSync = new Date(Date.now() - 1 * 60 * 60 * 1000);
    const result = computeHealthLevel(100, recentSync, "synced");

    expect(result.reasons).toEqual(["All checks passed"]);
  });
});
