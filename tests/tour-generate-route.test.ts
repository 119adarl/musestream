/**
 * =============================================================================
 * POST /api/tour/generate — route handler tests
 * =============================================================================
 *
 * Imports the real handler and drives it with mocked infrastructure:
 *   - Prisma (no database)
 *   - auth (anonymous visitor)
 *   - the live-data refresh gate, coverage check, DB/synced museum lookups
 *   - the resilience layer's attemptRecovery (so failure paths are observable)
 *
 * Everything between the refresh gate and the response — narrative-first tour
 * building, script generation, the quality gate — runs for real against the
 * curated static data for the Met.
 *
 * Covers:
 *   1. Happy path: response shape, persistence payload, DB stop IDs, session
 *   2. Validation failures: malformed body, invalid museumId
 *   3. Upstream failures: refresh gate rejects, refresh gate throws, and
 *      recovery succeeding with a template tour
 */

import { describe, it, expect, vi, beforeEach } from "vitest";
import { NextRequest } from "next/server";
import type { VisitPlan, VisitPlanStop } from "@/types/tour";
import type { RefreshResult } from "@/lib/museum-refresh";

// -----------------------------------------------------------------------------
// Mocks
// -----------------------------------------------------------------------------

const mocks = vi.hoisted(() => ({
  prisma: {
    visitPlan: { count: vi.fn(), create: vi.fn() },
    visitSession: { create: vi.fn() },
    visitorPreferences: { findUnique: vi.fn() },
    museum: { findFirst: vi.fn() },
    gallery: { findMany: vi.fn() },
  },
  auth: vi.fn(),
  refreshMuseumData: vi.fn(),
  assessMuseumCoverage: vi.fn(),
  getMuseumContent: vi.fn(),
  getSyncedMuseum: vi.fn(),
  attemptRecovery: vi.fn(),
  commitRateLimitTicket: vi.fn(),
}));

vi.mock("@/lib/db", () => ({ prisma: mocks.prisma, prismaRead: mocks.prisma }));

vi.mock("@/lib/auth", () => ({ auth: mocks.auth }));

vi.mock("@/lib/museum-refresh", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/museum-refresh")>()),
  refreshMuseumData: mocks.refreshMuseumData,
  getRefreshSummary: () => "mock refresh summary",
}));

vi.mock("@/lib/live-museum-data", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/live-museum-data")>()),
  assessMuseumCoverage: mocks.assessMuseumCoverage,
}));

vi.mock("@/lib/content-ingestion", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/content-ingestion")>()),
  getMuseumContent: mocks.getMuseumContent,
}));

vi.mock("@/lib/providers", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/providers")>()),
  getSyncedMuseum: mocks.getSyncedMuseum,
}));

vi.mock("@/lib/tour-generation/resilience", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/tour-generation/resilience")>()),
  attemptRecovery: mocks.attemptRecovery,
}));

vi.mock("@/lib/rate-limit", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/rate-limit")>()),
  commitRateLimitTicket: mocks.commitRateLimitTicket,
}));

// Non-blocking side checks: keep them out of the way (the route tolerates failure).
vi.mock("@/lib/gallery/live-status", () => ({
  getGalleryStatus: vi.fn().mockResolvedValue(new Map()),
}));

import { POST } from "@/app/api/tour/generate/route";

// -----------------------------------------------------------------------------
// Fixtures
// -----------------------------------------------------------------------------

const MUSEUM_ID = "met";
const FETCHED_AT = "2026-01-15T10:00:00.000Z";

function refreshOk(): RefreshResult {
  const snapshot = {
    museumId: MUSEUM_ID,
    museumName: "The Metropolitan Museum of Art",
    city: "New York",
    dataFreshnessTimestamp: FETCHED_AT,
    dataSources: [
      { type: "static_curated" as const, name: "Curated profile", exhibitCount: 20, galleryCount: 7 },
    ],
    allGalleries: [],
    isStale: false,
    freshnessLabel: "Tour generated using curated museum profile.",
    groundingScore: 70,
    hasSpatialData: true,
  };
  return {
    canProceed: true,
    snapshot,
    tourReadyData: {
      snapshot,
      availableGalleries: [],
      availableExhibitCount: 20,
      excludedGalleries: [],
      excludedExhibitCount: 0,
    },
    exhibitions: [],
    closures: [],
    freshnessCertificate: {
      fetchedAt: FETCHED_AT,
      sources: ["static_curated"],
      wasRefreshed: false,
      hasStaleData: false,
      label: "Tour generated using curated museum profile.",
      oldestSourceAgeMs: 0,
      staleness: "fresh",
    },
    warnings: [],
    refreshDurationMs: 1,
  };
}

function refreshRejected(): RefreshResult {
  return {
    ...refreshOk(),
    canProceed: false,
    rejectReason: "Museum data could not be loaded.",
    snapshot: null,
    tourReadyData: null,
  };
}

let ipCounter = 0;

/** Each request gets its own client IP so the real rate limiter never interferes. */
function makeRequest(body: unknown, headers: Record<string, string> = {}): NextRequest {
  ipCounter += 1;
  return new NextRequest("http://localhost:3000/api/tour/generate", {
    method: "POST",
    headers: {
      "content-type": "application/json",
      "x-forwarded-for": `203.0.113.${ipCounter}`,
      ...headers,
    },
    body: typeof body === "string" ? body : JSON.stringify(body),
  });
}

interface CreatedStopRow {
  order: number;
  title: string;
  provenanceSources: unknown;
}

interface VisitPlanCreateArgs {
  data: {
    museumId: string;
    museumName: string;
    estimatedDurationMin: number;
    preferences: unknown;
    stops: { create: CreatedStopRow[] };
  };
}

beforeEach(() => {
  vi.clearAllMocks();

  mocks.auth.mockResolvedValue(null);
  mocks.assessMuseumCoverage.mockResolvedValue({
    tier: "full",
    canGenerateTour: true,
    userMessage: "",
    availableSources: ["static_curated"],
    missingSources: [],
  });
  mocks.refreshMuseumData.mockResolvedValue(refreshOk());
  mocks.getMuseumContent.mockResolvedValue(null);
  mocks.getSyncedMuseum.mockResolvedValue(undefined);
  mocks.attemptRecovery.mockResolvedValue(null);

  mocks.prisma.visitPlan.count.mockResolvedValue(0);
  mocks.prisma.visitorPreferences.findUnique.mockResolvedValue(null);
  mocks.prisma.museum.findFirst.mockResolvedValue(null);
  mocks.prisma.gallery.findMany.mockResolvedValue([]);
  mocks.prisma.visitPlan.create.mockImplementation(async (args: VisitPlanCreateArgs) => ({
    id: "plan_db_1",
    museumId: args.data.museumId,
    museumName: args.data.museumName,
    estimatedDurationMin: args.data.estimatedDurationMin,
    createdAt: new Date("2026-01-15T10:00:05.000Z"),
    stops: args.data.stops.create.map((s) => ({ ...s, id: `dbstop_${s.order}` })),
  }));
  mocks.prisma.visitSession.create.mockResolvedValue({ id: "session_db_1" });
});

// -----------------------------------------------------------------------------
// 1. Happy path
// -----------------------------------------------------------------------------

describe("POST /api/tour/generate — happy path (curated static museum)", () => {
  it("returns a persisted, fully-shaped visit plan and a session", async () => {
    const res = await POST(
      makeRequest(
        { museumId: MUSEUM_ID, preferences: { duration: 60, vibe: "highlights", language: "en" } },
        { "x-visitor-id": "visitor-abc" },
      ),
    );
    const json = await res.json();

    expect(res.status).toBe(200);
    expect(json.success).toBe(true);
    expect(json.sessionId).toBe("session_db_1");
    expect(json.tourQuality).toEqual(
      expect.objectContaining({ tier: expect.any(String), label: expect.any(String) }),
    );
    expect(json.freshness).toEqual(expect.objectContaining({ fetchedAt: FETCHED_AT }));
    expect(json.exhibitions).toEqual([]);
    expect(json.closures).toEqual([]);

    const plan = json.visitPlan as VisitPlan;
    expect(plan.id).toBe("plan_db_1");
    expect(plan.museumId).toBe(MUSEUM_ID);
    expect(plan.museumName).toBe("The Metropolitan Museum of Art");
    expect(plan.createdAt).toBe("2026-01-15T10:00:05.000Z");
    expect(plan.dataFreshness?.fetchedAt).toBe(FETCHED_AT);
    expect(plan.dataFreshness?.sources).toEqual(["static_curated"]);
    expect(Array.isArray(plan.conflicts)).toBe(true);
    expect(plan.postVisitContinuity?.kind).toBe("thought");

    // Stops: ordered, carrying the persisted IDs and every required field
    expect(plan.stops.length).toBeGreaterThanOrEqual(5);
    plan.stops.forEach((stop: VisitPlanStop, idx: number) => {
      expect(stop.order).toBe(idx + 1);
      expect(stop.id).toBe(`dbstop_${idx + 1}`);
      expect(stop.title).toBeTruthy();
      expect(stop.sectionHint).toBeTruthy();
      expect(stop.durationMin).toBeGreaterThan(0);
      expect(typeof stop.walkingInstruction).toBe("string");
      expect(stop.shortSpokenText).toBeTruthy();
      expect(stop.narrativeRole).toBeTruthy();
      expect(stop.emotionalIntent).toBeTruthy();
      expect(stop.rhythmProfile).toBeTruthy();
      expect(stop.memoryAnchor.anchor).toBeTruthy();
      expect(stop.guideConfidence.confidenceLevel).toBeTruthy();
      expect(stop.narrative.spokenNarration).toBeTruthy();
      expect(stop.narrative.emotionalTone.primaryTone).toBeTruthy();
      expect(stop.provenanceInfo.provenance).toBe(stop.dataProvenance);
      expect(Array.isArray(stop.provenanceInfo.sources)).toBe(true);
    });
    // Unique titles — no stop is generated twice
    expect(new Set(plan.stops.map((s) => s.title)).size).toBe(plan.stops.length);
  });

  it("persists the plan once, with native JSON columns, and one session", async () => {
    const res = await POST(
      makeRequest(
        { museumId: MUSEUM_ID, preferences: { duration: 60, vibe: "highlights" } },
        { "x-visitor-id": "visitor-abc" },
      ),
    );
    const json = await res.json();
    expect(res.status).toBe(200);

    expect(mocks.prisma.visitPlan.create).toHaveBeenCalledTimes(1);
    const { data } = mocks.prisma.visitPlan.create.mock.calls[0][0] as VisitPlanCreateArgs;
    expect(data.museumId).toBe(MUSEUM_ID);
    expect(data.preferences).toEqual({ duration: 60, vibe: "highlights" });
    expect(data.stops.create.length).toBe(json.visitPlan.stops.length);
    for (const row of data.stops.create) {
      expect(Array.isArray(row.provenanceSources)).toBe(true);
    }
    // Same stops, same order, in the DB payload and in the response
    expect(data.stops.create.map((s) => s.title)).toEqual(
      (json.visitPlan as VisitPlan).stops.map((s) => s.title),
    );

    expect(mocks.prisma.visitSession.create).toHaveBeenCalledTimes(1);
    expect(mocks.prisma.visitSession.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        visitorId: "visitor-abc",
        visitPlanId: "plan_db_1",
        currentStopIndex: 0,
        status: "active",
      }),
    });

    // The rate-limit ticket is only committed for a successful generation
    expect(mocks.commitRateLimitTicket).toHaveBeenCalledTimes(1);
    expect(mocks.attemptRecovery).not.toHaveBeenCalled();
  });

  it("creates an unguessable visitor id when the header is absent", async () => {
    const res = await POST(makeRequest({ museumId: MUSEUM_ID }));
    expect(res.status).toBe(200);

    const { data } = mocks.prisma.visitSession.create.mock.calls[0][0] as { data: { visitorId: string } };
    expect(data.visitorId).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/);
    // Anonymous visitors are not counted against the per-visitor cap
    expect(mocks.prisma.visitPlan.count).not.toHaveBeenCalled();
  });
});

// -----------------------------------------------------------------------------
// 2. Validation failures
// -----------------------------------------------------------------------------

describe("POST /api/tour/generate — request validation", () => {
  it("rejects a malformed JSON body with 400", async () => {
    const res = await POST(makeRequest("{not json"));
    const json = await res.json();

    expect(res.status).toBe(400);
    expect(json.success).toBe(false);
    expect(json.error).toBe("Invalid request body");
    expect(json.visitPlan).toBeUndefined();
    expect(mocks.refreshMuseumData).not.toHaveBeenCalled();
    expect(mocks.prisma.visitPlan.create).not.toHaveBeenCalled();
    expect(mocks.commitRateLimitTicket).not.toHaveBeenCalled();
  });

  it("rejects a non-object JSON body with 400", async () => {
    const res = await POST(makeRequest("null"));
    expect(res.status).toBe(400);
    expect((await res.json()).error).toBe("Invalid request body");
  });

  it.each([
    ["missing", {}],
    ["wrong type", { museumId: 42 }],
    ["illegal characters", { museumId: "../../etc/passwd" }],
    ["too long", { museumId: "a".repeat(101) }],
  ])("rejects a %s museumId with 400 and TOUR_GEN.INVALID_MUSEUM_ID", async (_label, body) => {
    const res = await POST(makeRequest(body));
    const json = await res.json();

    expect(res.status).toBe(400);
    expect(json.success).toBe(false);
    expect(json.error).toBe("Invalid museumId");
    expect(json.failureEvent.failureCode).toBe("TOUR_GEN.INVALID_MUSEUM_ID");
    expect(json.failureEvent.httpStatus).toBe(400);
    expect(mocks.assessMuseumCoverage).not.toHaveBeenCalled();
    expect(mocks.refreshMuseumData).not.toHaveBeenCalled();
    expect(mocks.prisma.visitPlan.create).not.toHaveBeenCalled();
    expect(mocks.commitRateLimitTicket).not.toHaveBeenCalled();
  });

  it("returns 429 once a visitor has reached the tour cap", async () => {
    mocks.prisma.visitPlan.count.mockResolvedValue(50);
    const res = await POST(makeRequest({ museumId: MUSEUM_ID }, { "x-visitor-id": "visitor-abc" }));
    const json = await res.json();

    expect(res.status).toBe(429);
    expect(json.failureEvent.failureCode).toBe("TOUR_GEN.VISITOR_CAP");
    expect(mocks.refreshMuseumData).not.toHaveBeenCalled();
  });
});

// -----------------------------------------------------------------------------
// 3. Upstream failures
// -----------------------------------------------------------------------------

describe("POST /api/tour/generate — upstream failures", () => {
  it("returns 404 with TOUR_GEN.MUSEUM_DATA_UNAVAILABLE when the refresh gate rejects and recovery fails", async () => {
    mocks.refreshMuseumData.mockResolvedValue(refreshRejected());

    const res = await POST(makeRequest({ museumId: MUSEUM_ID }));
    const json = await res.json();

    expect(res.status).toBe(404);
    expect(json.success).toBe(false);
    expect(json.error).toBe("Museum data could not be loaded.");
    expect(json.pipelineFailure.step).toBe("museum_resolved");
    expect(json.failureEvent.failureCode).toBe("TOUR_GEN.MUSEUM_DATA_UNAVAILABLE");
    expect(mocks.attemptRecovery).toHaveBeenCalledWith(
      "TOUR_GEN.MUSEUM_DATA_UNAVAILABLE",
      expect.objectContaining({ id: MUSEUM_ID }),
      expect.anything(),
    );
    expect(mocks.prisma.visitPlan.create).not.toHaveBeenCalled();
    expect(mocks.commitRateLimitTicket).not.toHaveBeenCalled();
  });

  it("serves the recovered template tour when the refresh gate rejects but recovery succeeds", async () => {
    mocks.refreshMuseumData.mockResolvedValue(refreshRejected());
    const templatePlan = { id: "template-met", museumId: MUSEUM_ID, museumName: "met", stops: [] };
    mocks.attemptRecovery.mockResolvedValue({
      plan: templatePlan,
      isTemplateTour: true,
      quality: {
        tier: "basic",
        label: "General Tour",
        description: "Based on general knowledge.",
        recoveryPath: [
          { failureCode: "TOUR_GEN.MUSEUM_DATA_UNAVAILABLE", strategy: "template_tour", succeeded: true, durationMs: 2, detail: "ok" },
        ],
      },
    });

    const res = await POST(makeRequest({ museumId: MUSEUM_ID }));
    const json = await res.json();

    expect(res.status).toBe(200);
    expect(json.success).toBe(true);
    expect(json.isTemplateTour).toBe(true);
    expect(json.visitPlan).toEqual(templatePlan);
    expect(json.tourQuality.tier).toBe("basic");
    expect(json.recoveryPath).toHaveLength(1);
    expect(json.recoveryPath[0].strategy).toBe("template_tour");
    expect(mocks.prisma.visitPlan.create).not.toHaveBeenCalled();
  });

  it("returns a safe 500 with TOUR_GEN.INTERNAL_ERROR when the refresh gate throws", async () => {
    mocks.refreshMuseumData.mockRejectedValue(new Error("ECONNREFUSED 10.0.0.5:5432 secret-host"));

    const res = await POST(makeRequest({ museumId: MUSEUM_ID }));
    const json = await res.json();

    expect(res.status).toBe(500);
    expect(json.success).toBe(false);
    // Internal details must not leak to the client
    expect(json.error).toBe("Tour generation failed. Please try again.");
    expect(JSON.stringify({ error: json.error, pipelineFailure: json.pipelineFailure })).not.toContain("secret-host");
    expect(json.pipelineFailure.step).toBe("museum_resolved");
    expect(json.failureEvent.failureCode).toBe("TOUR_GEN.INTERNAL_ERROR");
    expect(mocks.attemptRecovery).toHaveBeenCalledWith(
      "TOUR_GEN.INTERNAL_ERROR",
      expect.objectContaining({ id: MUSEUM_ID }),
    );
    expect(mocks.commitRateLimitTicket).not.toHaveBeenCalled();
  });

  it("returns 500 when persistence fails after a tour was generated", async () => {
    mocks.prisma.visitPlan.create.mockRejectedValue(new Error("db down"));

    const res = await POST(makeRequest({ museumId: MUSEUM_ID }));
    const json = await res.json();

    expect(res.status).toBe(500);
    expect(json.failureEvent.failureCode).toBe("TOUR_GEN.INTERNAL_ERROR");
    expect(mocks.prisma.visitSession.create).not.toHaveBeenCalled();
    expect(mocks.commitRateLimitTicket).not.toHaveBeenCalled();
  });
});
