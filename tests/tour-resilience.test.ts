/**
 * =============================================================================
 * TOUR GENERATION RESILIENCE — Test Suite
 * =============================================================================
 *
 * Tests that the resilience layer recovers from pipeline failures and always
 * returns a playable tour (except when the museum is unidentifiable).
 *
 * KEY TEST: A museum with ZERO data returns a "basic" template tour, NOT an error.
 *
 * =============================================================================
 */

import { describe, it, expect, vi, beforeEach } from "vitest";
import {
  attemptRecovery,
  resolveTourQuality,
  RecoveryLogger,
  recoverMuseumNotCovered,
  recoverMuseumDataUnavailable,
  recoverDataInsufficient,
  recoverQualityGateSoft,
  recoverQualityGateHard,
  getTierLabel,
  getTierDescription,
  RESILIENCE_MIN_OBJECTS,
  type MuseumStub,
  type TourQualityTier,
  type QualityGateRecoveryContext,
} from "../src/lib/tour-generation/resilience";
import {
  generateTemplateTour,
  detectMuseumType,
} from "../src/lib/tour-generation/template-tour";
import type { VisitPlan } from "../src/types/tour";

// =============================================================================
// HELPERS
// =============================================================================

function makeMuseumStub(overrides?: Partial<MuseumStub>): MuseumStub {
  return {
    id: "test-museum-zero-data",
    name: "Imaginary Art Museum",
    city: "Nowhere",
    ...overrides,
  };
}

function makeMinimalVisitPlan(overrides?: Partial<VisitPlan>): VisitPlan {
  const base = generateTemplateTour({
    museumId: "test-museum",
    museumName: "Test Museum",
    city: "Test City",
  });
  return { ...base, ...overrides };
}

// =============================================================================
// RECOVERY LOGGER
// =============================================================================

describe("RecoveryLogger", () => {
  it("records all recovery attempts", () => {
    const logger = new RecoveryLogger();
    logger.log({
      failureCode: "TEST.CODE",
      strategy: "test-strategy",
      attempted: true,
      succeeded: true,
      durationMs: 42,
      detail: "Test recovery",
    });

    expect(logger.entries).toHaveLength(1);
    expect(logger.entries[0].failureCode).toBe("TEST.CODE");
    expect(logger.entries[0].succeeded).toBe(true);
  });

  it("logAttempt computes duration automatically", () => {
    const logger = new RecoveryLogger();
    const start = Date.now() - 100;
    logger.logAttempt("CODE", "strat", () => "detail", true, start);

    expect(logger.entries).toHaveLength(1);
    expect(logger.entries[0].durationMs).toBeGreaterThanOrEqual(99);
    expect(logger.entries[0].detail).toBe("detail");
  });
});

// =============================================================================
// QUALITY TIER RESOLUTION
// =============================================================================

describe("resolveTourQuality", () => {
  it("returns premium for static + synced museums", () => {
    const q = resolveTourQuality({ hasStaticMuseum: true, hasSyncedData: true });
    expect(q.tier).toBe("premium");
  });

  it("returns premium for static-only museums", () => {
    const q = resolveTourQuality({ hasStaticMuseum: true });
    expect(q.tier).toBe("premium");
  });

  it("returns standard when recovery was used with some data", () => {
    const q = resolveTourQuality({ hasStaticMuseum: true, recoveryUsed: true });
    expect(q.tier).toBe("standard");
  });

  it("returns basic for template tours", () => {
    const q = resolveTourQuality({ isTemplateTour: true });
    expect(q.tier).toBe("basic");
  });

  it("returns degraded when marked degraded", () => {
    const q = resolveTourQuality({ isDegraded: true });
    expect(q.tier).toBe("degraded");
  });

  it("degraded takes priority over template", () => {
    const q = resolveTourQuality({ isDegraded: true, isTemplateTour: true });
    expect(q.tier).toBe("degraded");
  });

  it("basic when no data sources available", () => {
    const q = resolveTourQuality({});
    expect(q.tier).toBe("basic");
  });
});

// =============================================================================
// TIER LABELS
// =============================================================================

describe("getTierLabel / getTierDescription", () => {
  const tiers: TourQualityTier[] = ["premium", "standard", "basic", "degraded"];

  it("returns non-empty label for each tier", () => {
    for (const tier of tiers) {
      expect(getTierLabel(tier).length).toBeGreaterThan(0);
    }
  });

  it("returns non-empty description for each tier", () => {
    for (const tier of tiers) {
      expect(getTierDescription(tier).length).toBeGreaterThan(0);
    }
  });
});

// =============================================================================
// RECOVERY: MUSEUM_NOT_COVERED
// =============================================================================

describe("recoverMuseumNotCovered", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it("generates a template tour for an unknown museum", async () => {
    // Mock the universal provider to fail (museum truly unknown)
    vi.doMock("@/lib/providers/universal-museum-provider", () => ({
      discoverMuseum: vi.fn().mockRejectedValue(new Error("No data found")),
    }));

    const logger = new RecoveryLogger();
    const museum = makeMuseumStub();
    const result = await recoverMuseumNotCovered(museum, logger);

    expect(result.recovered).toBe(true);
    if (!result.recovered) throw new Error("Expected recovery");
    expect(result.plan).toBeDefined();
    expect(result.plan.stops.length).toBeGreaterThanOrEqual(6);
    expect(result.tier).toBe("basic");
    expect(logger.entries.length).toBeGreaterThanOrEqual(1);
    expect(logger.entries.some((e) => e.strategy === "template-tour" && e.succeeded)).toBe(true);
  });
});

// =============================================================================
// RECOVERY: MUSEUM_DATA_UNAVAILABLE
// =============================================================================

describe("recoverMuseumDataUnavailable", () => {
  it("uses stale cache when available", async () => {
    const logger = new RecoveryLogger();
    const result = await recoverMuseumDataUnavailable(
      {
        museumId: "met",
        museumName: "The Metropolitan Museum of Art",
        city: "New York",
        getStaleCachedData: async () => ({
          sectionNames: ["European Paintings", "Egyptian Art", "Asian Art"],
          description: "One of the world's largest art museums",
          stalenessMs: 86400_000 * 2,
        }),
      },
      logger,
    );

    expect(result.recovered).toBe(true);
    if (!result.recovered) throw new Error("Expected recovery");
    expect(result.plan.stops.length).toBeGreaterThanOrEqual(6);
    expect(result.tier).toBe("basic");
    expect(result.staleness).toBe(86400_000 * 2);
    expect(logger.entries.some((e) => e.strategy === "stale-cache" && e.succeeded)).toBe(true);
  });

  it("falls back to template when no stale cache", async () => {
    const logger = new RecoveryLogger();
    const result = await recoverMuseumDataUnavailable(
      {
        museumId: "test-museum",
        museumName: "Test Museum of Art",
        city: "Test City",
      },
      logger,
    );

    expect(result.recovered).toBe(true);
    if (!result.recovered) throw new Error("Expected recovery");
    expect(result.plan.stops.length).toBeGreaterThanOrEqual(6);
    expect(result.tier).toBe("basic");
  });
});

// =============================================================================
// RECOVERY: DATA_INSUFFICIENT
// =============================================================================

describe("recoverDataInsufficient", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it("generates template tour when object count is below minimum", async () => {
    vi.doMock("@/lib/providers/universal-museum-provider", () => ({
      discoverMuseum: vi.fn().mockRejectedValue(new Error("Unavailable")),
    }));

    const logger = new RecoveryLogger();
    const result = await recoverDataInsufficient(
      {
        museumId: "small-museum",
        museumName: "Small Gallery",
        city: "Smallville",
        currentObjectCount: 2,
        requiredMinimum: 30,
        sectionNames: ["Main Hall"],
      },
      logger,
    );

    expect(result.recovered).toBe(true);
    if (!result.recovered) throw new Error("Expected recovery");
    expect(result.plan.stops.length).toBeGreaterThanOrEqual(6);
    expect(result.tier).toBe("basic");
  });

  it("uses RESILIENCE_MIN_OBJECTS threshold (5)", () => {
    expect(RESILIENCE_MIN_OBJECTS).toBe(5);
  });
});

// =============================================================================
// RECOVERY: QUALITY_GATE_FAILED (soft)
// =============================================================================

describe("recoverQualityGateSoft", () => {
  it("serves degraded tour with labels", () => {
    const logger = new RecoveryLogger();
    const plan = makeMinimalVisitPlan();
    const ctx: QualityGateRecoveryContext = {
      plan,
      qualityScore: 55,
      canDegrade: true,
      hardRejectCodes: [],
      softRejectCodes: ["SCRIPT_TOO_SHORT", "FLAT_EMOTIONAL_RANGE"],
    };

    const result = recoverQualityGateSoft(ctx, logger);

    expect(result.recovered).toBe(true);
    expect(result.tier).toBe("degraded");
    expect(result.plan.degraded).toBeDefined();
    expect(result.plan.degraded!.isDegraded).toBe(true);
    expect(result.plan.degraded!.qualityScore).toBe(55);
    expect(result.plan.degraded!.waivedIssues).toHaveLength(2);
    expect(result.plan.degraded!.confidence).toBe("standard");
  });

  it("sets reduced confidence for very low scores", () => {
    const logger = new RecoveryLogger();
    const plan = makeMinimalVisitPlan();
    const result = recoverQualityGateSoft(
      {
        plan,
        qualityScore: 30,
        canDegrade: true,
        hardRejectCodes: [],
        softRejectCodes: ["NO_HOOK"],
      },
      logger,
    );

    expect(result.plan.degraded!.confidence).toBe("reduced");
  });
});

// =============================================================================
// RECOVERY: QUALITY_GATE_FAILED (hard)
// =============================================================================

describe("recoverQualityGateHard", () => {
  it("serves double-labeled tour when isRetry is true", () => {
    const logger = new RecoveryLogger();
    const plan = makeMinimalVisitPlan();
    const result = recoverQualityGateHard(
      {
        plan,
        qualityScore: 25,
        canDegrade: false,
        hardRejectCodes: ["NO_CONFLICTS", "MISSING_ENDING"],
        softRejectCodes: ["GENERIC_CONTENT"],
        isRetry: true,
      },
      logger,
    );

    expect(result.recovered).toBe(true);
    expect(result.tier).toBe("degraded");
    expect(result.doubleLabeled).toBe(true);
    expect(result.plan.degraded!.waivedIssues).toHaveLength(3);
    expect(result.plan.degraded!.confidence).toBe("reduced");
    expect(result.plan.degraded!.bannerMessage).toContain("significant quality issues");
  });

  it("logs the recovery strategy", () => {
    const logger = new RecoveryLogger();
    const plan = makeMinimalVisitPlan();
    recoverQualityGateHard(
      {
        plan,
        qualityScore: 20,
        canDegrade: false,
        hardRejectCodes: ["MODERATION_BLOCK"],
        softRejectCodes: [],
      },
      logger,
    );

    expect(logger.entries).toHaveLength(1);
    expect(logger.entries[0].strategy).toBe("serve-hard-degraded");
  });
});

// =============================================================================
// FULL PIPELINE: attemptRecovery
// =============================================================================

describe("attemptRecovery", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it("recovers MUSEUM_NOT_COVERED with template tour", async () => {
    vi.doMock("@/lib/providers/universal-museum-provider", () => ({
      discoverMuseum: vi.fn().mockRejectedValue(new Error("Unavailable")),
    }));

    const museum = makeMuseumStub({ name: "Totally Unknown Museum" });
    const result = await attemptRecovery("TOUR_GEN.MUSEUM_NOT_COVERED", museum);

    expect(result).not.toBeNull();
    expect(result!.plan.stops.length).toBeGreaterThanOrEqual(6);
    expect(result!.quality.tier).toBe("basic");
    expect(result!.isRecovered).toBe(true);
    expect(result!.isTemplateTour).toBe(true);
  });

  it("recovers MUSEUM_DATA_UNAVAILABLE with template tour", async () => {
    const museum = makeMuseumStub({ name: "Museum of Modern Art" });
    const result = await attemptRecovery("TOUR_GEN.MUSEUM_DATA_UNAVAILABLE", museum);

    expect(result).not.toBeNull();
    expect(result!.plan.stops.length).toBeGreaterThanOrEqual(6);
    expect(result!.quality.tier).toBe("basic");
  });

  it("recovers DATA_INSUFFICIENT with template tour", async () => {
    vi.doMock("@/lib/providers/universal-museum-provider", () => ({
      discoverMuseum: vi.fn().mockRejectedValue(new Error("Unavailable")),
    }));

    const museum = makeMuseumStub({ name: "Local History Museum", city: "Springfield" });
    const result = await attemptRecovery("TOUR_GEN.DATA_INSUFFICIENT", museum, {
      currentObjectCount: 3,
      requiredMinimum: 30,
    });

    expect(result).not.toBeNull();
    expect(result!.plan.stops.length).toBeGreaterThanOrEqual(6);
    expect(result!.quality.tier).toBe("basic");
  });

  it("recovers QUALITY_GATE_FAILED (soft) with degraded tour", async () => {
    const plan = makeMinimalVisitPlan();
    const result = await attemptRecovery("TOUR_GEN.QUALITY_GATE_FAILED", makeMuseumStub(), {
      plan,
      qualityScore: 55,
      canDegrade: true,
      hardRejectCodes: [],
      softRejectCodes: ["NO_HOOK", "FLAT_EMOTIONAL_RANGE"],
    });

    expect(result).not.toBeNull();
    expect(result!.quality.tier).toBe("degraded");
    expect(result!.plan.degraded?.isDegraded).toBe(true);
  });

  it("recovers QUALITY_GATE_FAILED (hard) with double-labeled tour", async () => {
    const plan = makeMinimalVisitPlan();
    const result = await attemptRecovery("TOUR_GEN.QUALITY_GATE_FAILED", makeMuseumStub(), {
      plan,
      qualityScore: 20,
      canDegrade: false,
      hardRejectCodes: ["NO_CONFLICTS"],
      softRejectCodes: ["GENERIC_CONTENT"],
    });

    expect(result).not.toBeNull();
    expect(result!.quality.tier).toBe("degraded");
    expect(result!.plan.degraded?.isDegraded).toBe(true);
  });

  it("recovers from unknown failure codes via template fallback", async () => {
    const museum = makeMuseumStub({ name: "Test Art Gallery" });
    const result = await attemptRecovery("SOME.UNKNOWN_CODE", museum);

    expect(result).not.toBeNull();
    expect(result!.quality.tier).toBe("basic");
    expect(result!.isTemplateTour).toBe(true);
  });

  it("includes recovery path in quality info", async () => {
    vi.doMock("@/lib/providers/universal-museum-provider", () => ({
      discoverMuseum: vi.fn().mockRejectedValue(new Error("Unavailable")),
    }));

    const museum = makeMuseumStub();
    const result = await attemptRecovery("TOUR_GEN.MUSEUM_NOT_COVERED", museum);

    expect(result).not.toBeNull();
    expect(result!.quality.recoveryPath).toBeDefined();
    expect(result!.quality.recoveryPath!.length).toBeGreaterThan(0);
    expect(result!.quality.recoveryPath![0].failureCode).toBe("TOUR_GEN.MUSEUM_NOT_COVERED");
  });
});

// =============================================================================
// CRITICAL TEST: ZERO-DATA MUSEUM → BASIC TEMPLATE TOUR (NOT AN ERROR)
// =============================================================================

describe("zero-data museum returns a basic template tour", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it("returns a valid VisitPlan with stops, narration, and 'basic' tier — NOT an error", async () => {
    // Mock universal provider to return nothing useful
    vi.doMock("@/lib/providers/universal-museum-provider", () => ({
      discoverMuseum: vi.fn().mockResolvedValue({
        name: "Zero Data Museum",
        description: "",
        sections: [],
        artworks: [],
        sources: [],
      }),
    }));

    const museum: MuseumStub = {
      id: "zero-data-museum-xyz",
      name: "Zero Data Museum",
      city: "Nowhereville",
    };

    const result = await attemptRecovery("TOUR_GEN.MUSEUM_NOT_COVERED", museum);

    // MUST return a result (not null = not an error)
    expect(result).not.toBeNull();
    expect(result).toBeDefined();

    // MUST be a recovered result
    expect(result!.isRecovered).toBe(true);

    // MUST include a valid VisitPlan
    const plan = result!.plan;
    expect(plan).toBeDefined();
    expect(plan.id).toBeTruthy();
    expect(plan.museumId).toBe("zero-data-museum-xyz");
    expect(plan.museumName).toBe("Zero Data Museum");

    // MUST have at least 6 stops
    expect(plan.stops.length).toBeGreaterThanOrEqual(6);

    // MUST have spoken narration for every stop
    // Template tours store narration in narrative.spokenNarration (not shortSpokenText)
    for (const stop of plan.stops) {
      const narration = stop.shortSpokenText || stop.narrative?.spokenNarration || "";
      expect(narration).toBeTruthy();
      expect(narration.length).toBeGreaterThan(20);
      expect(stop.title).toBeTruthy();
      expect(stop.durationMin).toBeGreaterThan(0);
      expect(stop.walkingInstruction).toBeTruthy();
    }

    // MUST have time estimates
    expect(plan.estimatedDurationMin).toBeGreaterThan(0);

    // MUST have conflicts (non-negotiable per AGENTS.md)
    expect(plan.conflicts.length).toBeGreaterThan(0);

    // MUST be labeled "basic" tier
    expect(result!.quality.tier).toBe("basic");
    expect(result!.quality.label).toContain("General");
    expect(result!.quality.description.length).toBeGreaterThan(0);

    // MUST be marked as a template tour
    expect(result!.isTemplateTour).toBe(true);

    // MUST include orientation and closing texts
    expect(plan.orientationText).toBeTruthy();
    expect(plan.reflectiveConclusionText).toBeTruthy();
    expect(plan.afterYouLeaveText).toBeTruthy();
  });

  it("works for multiple museum types with zero data", async () => {
    vi.doMock("@/lib/providers/universal-museum-provider", () => ({
      discoverMuseum: vi.fn().mockRejectedValue(new Error("Cannot find")),
    }));

    const museums: MuseumStub[] = [
      { id: "zero-art", name: "Modern Art Gallery", city: "Paris" },
      { id: "zero-hist", name: "National History Museum", city: "London" },
      { id: "zero-sci", name: "Science Discovery Center", city: "Chicago" },
      { id: "zero-nat", name: "Natural History Museum", city: "Washington" },
      { id: "zero-gen", name: "The Experience Center", city: "Tokyo" },
    ];

    for (const museum of museums) {
      const result = await attemptRecovery("TOUR_GEN.DATA_INSUFFICIENT", museum, {
        currentObjectCount: 0,
        requiredMinimum: 30,
      });

      expect(result).not.toBeNull();
      expect(result!.plan.stops.length).toBeGreaterThanOrEqual(6);
      expect(result!.quality.tier).toBe("basic");
      expect(result!.isTemplateTour).toBe(true);

      // Every stop must have narration (no empty shells)
      for (const stop of result!.plan.stops) {
        const narration = stop.shortSpokenText || stop.narrative?.spokenNarration || "";
        expect(narration.length).toBeGreaterThan(20);
      }
    }
  });

  it("detected museum type matches content theme", async () => {
    vi.doMock("@/lib/providers/universal-museum-provider", () => ({
      discoverMuseum: vi.fn().mockRejectedValue(new Error("N/A")),
    }));

    const result = await attemptRecovery("TOUR_GEN.MUSEUM_NOT_COVERED", {
      id: "art-test",
      name: "National Gallery of Art",
      city: "Washington",
    });

    expect(result).not.toBeNull();
    expect(detectMuseumType("National Gallery of Art")).toBe("art");

    // Art museums should have art-related stops
    const allTitles = result!.plan.stops.map((s) => s.title).join(" ").toLowerCase();
    const hasArtContent = ["art", "painting", "masters", "gallery", "sculpture", "modern", "renaissance"]
      .some((kw) => allTitles.includes(kw));
    expect(hasArtContent).toBe(true);
  });
});

// =============================================================================
// EDGE CASES
// =============================================================================

describe("edge cases", () => {
  it("returns null for QUALITY_GATE_FAILED without a plan", async () => {
    const result = await attemptRecovery(
      "TOUR_GEN.QUALITY_GATE_FAILED",
      makeMuseumStub(),
      { qualityScore: 10 },
    );
    expect(result).toBeNull();
  });

  it("template tour always includes general-context provenance", async () => {
    const result = await attemptRecovery(
      "TOUR_GEN.MUSEUM_NOT_COVERED",
      makeMuseumStub(),
    );
    expect(result).not.toBeNull();
    expect(result!.plan.dataFreshness?.sources).toContain("general-context");
  });

  it("recovery path entries have required fields", async () => {
    const result = await attemptRecovery(
      "TOUR_GEN.MUSEUM_NOT_COVERED",
      makeMuseumStub(),
    );
    expect(result).not.toBeNull();
    for (const entry of result!.quality.recoveryPath ?? []) {
      expect(entry.failureCode).toBeTruthy();
      expect(entry.strategy).toBeTruthy();
      expect(typeof entry.succeeded).toBe("boolean");
      expect(typeof entry.durationMs).toBe("number");
      expect(entry.detail).toBeTruthy();
    }
  });
});
