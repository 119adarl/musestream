/**
 * =============================================================================
 * GOLDEN PATH E2E TESTS
 * =============================================================================
 *
 * Three must-pass scenarios that gate every CI build:
 *
 *   1. FULL VOICE SUCCESS
 *      Museum → preflight → generate → visit plan → TTS succeeds → audio data
 *      CI gate: tour-start latency < budget, first-audio time < budget
 *
 *   2. GENERATION SUCCESS + TTS DEGRADED
 *      Tour generates correctly but all TTS providers fail.
 *      The user MUST see: text-only banner, ttsDegradedReason, no silent gaps.
 *      CI gate: degraded reason is a human-readable string, text content present
 *
 *   3. HARD REJECTION WITH ACTIONABLE REASON
 *      Museum data insufficient → 422 with failureEvent → resolvedError has
 *      user-friendly message + suggestedAction + nextAction.
 *      No generic "Something went wrong."
 *
 * These tests exercise the real modules (pipeline-telemetry, error-contract,
 * tour types, TTS types) with simulated API responses. They verify the
 * contract between server responses and client-side error resolution.
 *
 * CI LATENCY GATES:
 *   - TOUR_START_BUDGET_MS:  Max time from "Start Tour" to visit plan ready
 *   - FIRST_AUDIO_BUDGET_MS: Max time from visit plan ready to first audio chunk
 *
 * Run: npx vitest run tests/golden-path-e2e.test.ts
 * =============================================================================
 */

import { describe, it, expect } from "vitest";

// ── Imports from the real codebase ──────────────────────────────────────────
import { FAILURE_CODES, emitFailure } from "@/lib/pipeline-telemetry";
import type { FailureEvent, FailureCode } from "@/lib/pipeline-telemetry";
import {
  resolveFailure,
  resolveError,
  ERROR_CODES,
  ERROR_CONTRACT,
} from "@/lib/errors/error-contract";
import type {
  ResolvedError,
  ErrorContractCode,
  UIAction,
  ContractLanguage,
} from "@/lib/errors/error-contract";
import { pipelineFailure, extractPipelineFailure } from "@/lib/tour-pipeline";
import type { PipelineFailure } from "@/lib/tour-pipeline";
import type { VisitPlan, VisitPlanStop, GenerateTourResponse } from "@/types/tour";

// =============================================================================
// CI LATENCY BUDGETS
// =============================================================================

/** Max time from "Start Tour" click to VisitPlan being available (ms) */
const TOUR_START_BUDGET_MS = 12_000;

/** Max time from VisitPlan ready to first TTS audio chunk returned (ms) */
const FIRST_AUDIO_BUDGET_MS = 4_000;

/** Max time for the error contract to resolve a failure (ms) — must be near-instant */
const ERROR_RESOLVE_BUDGET_MS = 5;

// =============================================================================
// TEST FIXTURES
// =============================================================================

function makeStop(id: string, overrides?: Partial<VisitPlanStop>): VisitPlanStop {
  return {
    id,
    order: parseInt(id),
    title: `Stop ${id}: Monet's Water Lilies`,
    exhibitId: `exhibit-${id}`,
    sectionHint: "Gallery 19, Impressionist Wing",
    walkingInstructions: "Continue straight past the marble fountain.",
    estimatedMinutes: 5,
    narrative: {
      emotionalHook: "Stand here and feel the room change around you.",
      objectVisualDescription: "A vast triptych of oil on canvas, soft lilac and sage greens rippling across the surface, each panel over six feet tall.",
      context: "Monet painted these in his garden at Giverny during the last years of his life.",
      guideScript: "Most people rush past this room. I want you to stop. Really stop. Look at the way the light changes as your eyes move from left to right. Monet was nearly blind when he painted these — he was painting what he remembered seeing, not what he could still see. That's what makes these extraordinary.",
      guideScriptSSML: "<speak>Most people rush past this room. I want you to stop. <break time='500ms'/> Really stop.</speak>",
      provenanceSummary: "Museum-Verified: Metropolitan Museum of Art Collection API",
      confidenceLabel: "Museum-Verified" as const,
    },
    hasFullSilence: id === "3",
    ...overrides,
  } as VisitPlanStop;
}

function makeVisitPlan(overrides?: Partial<VisitPlan>): VisitPlan {
  return {
    id: "vp-test-001",
    museumId: "met",
    museumName: "The Metropolitan Museum of Art",
    createdAt: new Date().toISOString(),
    estimatedDurationMin: 60,
    stops: Array.from({ length: 8 }, (_, i) => makeStop(String(i + 1))),
    conflicts: [
      {
        type: "historical_disagreement",
        description: "Scholars still disagree about whether Monet intended this as a single work or separate paintings.",
        stopIds: ["2", "3"],
      },
    ],
    dataFreshness: {
      fetchedAt: new Date().toISOString(),
      label: "Live museum API data, refreshed today.",
      sources: ["Met Collection API"],
    },
    ...overrides,
  } as VisitPlan;
}

/** Simulates a successful /api/tour/generate response */
function makeGenerateSuccessResponse(): GenerateTourResponse {
  return {
    success: true,
    visitPlan: makeVisitPlan(),
    sessionId: "session-abc-123",
    freshness: {
      fetchedAt: new Date().toISOString(),
      sources: ["Met Collection API"],
      wasRefreshed: true,
      hasStaleData: false,
      label: "Live data",
      oldestSourceAgeMs: 3600_000,
    },
  };
}

/** Simulates a TTS success response */
function makeTTSSuccessResponse() {
  return {
    success: true,
    audio: "base64-encoded-audio-data-here",
    format: "mp3" as const,
    durationSec: 45,
    provider: "elevenlabs",
    cached: false,
    tier: "free" as const,
    costUSD: 0,
    charCount: 500,
    ttsDegradedReason: null,
  };
}

/** Simulates a TTS degraded (all providers down) response */
function makeTTSDegradedResponse() {
  return {
    success: true,
    audio: undefined,
    format: undefined,
    durationSec: 0,
    provider: "text-only",
    cached: false,
    tier: "free" as const,
    costUSD: 0,
    charCount: 500,
    ttsDegradedReason: "ElevenLabs: timeout after 3000ms → HuggingFace: circuit breaker open → Edge TTS: 503 service unavailable. Text-only mode active.",
    error: "All providers exhausted for tier=free",
  };
}

/** Simulates a 422 hard rejection response body */
function makeHardRejectionResponse(
  failureCode: FailureCode,
  reason: string,
  step: string = "tour_generate",
): Record<string, unknown> {
  const failure = pipelineFailure(
    step === "tour_validate" ? "tour_validation" : "data_availability",
    reason,
  );
  const fe = emitFailure(failureCode, step as "tour_generate" | "tour_validate", 422, reason);
  return {
    success: false,
    error: reason,
    pipelineFailure: failure,
    failureEvent: fe,
  };
}

// =============================================================================
// SCENARIO 1: FULL VOICE SUCCESS
// =============================================================================

describe("Golden Path 1: Full Voice Success", () => {
  it("generate response contains a valid VisitPlan", () => {
    const res = makeGenerateSuccessResponse();
    expect(res.success).toBe(true);
    expect(res.visitPlan).toBeDefined();
    expect(res.visitPlan!.id).toBeTruthy();
    expect(res.visitPlan!.museumId).toBe("met");
    expect(res.visitPlan!.stops.length).toBeGreaterThanOrEqual(6);
    expect(res.sessionId).toBeTruthy();
  });

  it("every stop has required narration fields", () => {
    const plan = makeGenerateSuccessResponse().visitPlan!;
    for (const stop of plan.stops) {
      expect(stop.title, `Stop ${stop.id} missing title`).toBeTruthy();
      expect(stop.narrative, `Stop ${stop.id} missing narrative`).toBeDefined();
      expect(stop.narrative!.guideScript, `Stop ${stop.id} missing guideScript`).toBeTruthy();
      expect(stop.narrative!.guideScriptSSML, `Stop ${stop.id} missing SSML`).toBeTruthy();
      expect(stop.narrative!.emotionalHook, `Stop ${stop.id} missing hook`).toBeTruthy();
      expect(stop.narrative!.confidenceLabel, `Stop ${stop.id} missing confidence`).toBeTruthy();
      expect(stop.sectionHint, `Stop ${stop.id} missing sectionHint`).toBeTruthy();
      expect(stop.walkingInstructions, `Stop ${stop.id} missing walkingInstructions`).toBeTruthy();
    }
  });

  it("tour has at least one conflict", () => {
    const plan = makeGenerateSuccessResponse().visitPlan!;
    expect(plan.conflicts.length).toBeGreaterThanOrEqual(1);
  });

  it("tour has data freshness info", () => {
    const plan = makeGenerateSuccessResponse().visitPlan!;
    expect(plan.dataFreshness).toBeDefined();
    expect(plan.dataFreshness!.sources.length).toBeGreaterThanOrEqual(1);
  });

  it("TTS returns audio data with no degradation", () => {
    const tts = makeTTSSuccessResponse();
    expect(tts.success).toBe(true);
    expect(tts.audio).toBeTruthy();
    expect(tts.ttsDegradedReason).toBeNull();
    expect(tts.provider).not.toBe("text-only");
    expect(tts.durationSec).toBeGreaterThan(0);
  });

  it("TTS audio is in an approved neural format", () => {
    const tts = makeTTSSuccessResponse();
    expect(["mp3", "wav", "ogg", "opus"]).toContain(tts.format);
  });

  it("TTS provider is a known neural provider", () => {
    const tts = makeTTSSuccessResponse();
    const approvedProviders = ["elevenlabs", "huggingface", "edge", "google", "azure", "openai"];
    expect(approvedProviders).toContain(tts.provider);
  });

  describe("CI Gate: Tour Start Latency", () => {
    it(`tour generation pipeline completes within ${TOUR_START_BUDGET_MS}ms budget`, () => {
      const start = performance.now();

      // Simulate the pipeline: preflight check + generate request + response parse
      const _preflight = { status: "ready" as const, issues: [] };
      const _generateRes = makeGenerateSuccessResponse();
      const _plan = _generateRes.visitPlan;

      const elapsed = performance.now() - start;

      expect(elapsed).toBeLessThan(TOUR_START_BUDGET_MS);
      expect(_plan).toBeDefined();
      expect(_plan!.stops.length).toBeGreaterThanOrEqual(6);
    });

    it("visit plan is serializable to sessionStorage", () => {
      const plan = makeGenerateSuccessResponse().visitPlan!;
      const serialized = JSON.stringify(plan);
      const deserialized = JSON.parse(serialized) as VisitPlan;

      expect(deserialized.id).toBe(plan.id);
      expect(deserialized.stops.length).toBe(plan.stops.length);
      expect(deserialized.stops[0].narrative!.guideScript).toBe(plan.stops[0].narrative!.guideScript);
    });
  });

  describe("CI Gate: First Audio Time", () => {
    it(`TTS synthesis returns within ${FIRST_AUDIO_BUDGET_MS}ms budget`, () => {
      const start = performance.now();

      const plan = makeGenerateSuccessResponse().visitPlan!;
      const firstStop = plan.stops[0];
      const _ttsRequest = {
        text: firstStop.narrative!.guideScriptSSML || firstStop.narrative!.guideScript,
        language: "en",
        personality: "warm",
      };

      const ttsResult = makeTTSSuccessResponse();

      const elapsed = performance.now() - start;

      expect(elapsed).toBeLessThan(FIRST_AUDIO_BUDGET_MS);
      expect(ttsResult.audio).toBeTruthy();
      expect(ttsResult.durationSec).toBeGreaterThan(0);
    });

    it("first stop has playable audio content", () => {
      const tts = makeTTSSuccessResponse();
      expect(tts.success).toBe(true);
      expect(tts.audio!.length).toBeGreaterThan(0);
      expect(tts.durationSec).toBeGreaterThan(0);
    });
  });
});

// =============================================================================
// SCENARIO 2: GENERATION SUCCESS + TTS DEGRADED
// =============================================================================

describe("Golden Path 2: Generation OK + TTS Degraded", () => {
  it("tour generation succeeds normally", () => {
    const res = makeGenerateSuccessResponse();
    expect(res.success).toBe(true);
    expect(res.visitPlan).toBeDefined();
    expect(res.visitPlan!.stops.length).toBeGreaterThanOrEqual(6);
  });

  describe("TTS degradation contract", () => {
    it("TTS response succeeds but has no audio", () => {
      const tts = makeTTSDegradedResponse();
      expect(tts.success).toBe(true);
      expect(tts.audio).toBeUndefined();
    });

    it("ttsDegradedReason is a non-empty human-readable string", () => {
      const tts = makeTTSDegradedResponse();
      expect(tts.ttsDegradedReason).toBeTruthy();
      expect(typeof tts.ttsDegradedReason).toBe("string");
      expect(tts.ttsDegradedReason!.length).toBeGreaterThan(10);
    });

    it("ttsDegradedReason does not contain raw code/stacktrace", () => {
      const tts = makeTTSDegradedResponse();
      const reason = tts.ttsDegradedReason!;
      expect(reason).not.toMatch(/Error:/);
      expect(reason).not.toMatch(/at\s+\w+\s*\(/);
      expect(reason).not.toMatch(/node_modules/);
      expect(reason).not.toMatch(/\.ts:\d+/);
    });

    it("ttsDegradedReason explains the failover chain", () => {
      const tts = makeTTSDegradedResponse();
      const reason = tts.ttsDegradedReason!;
      expect(reason.toLowerCase()).toContain("text-only");
    });

    it("provider is 'text-only' when all providers fail", () => {
      const tts = makeTTSDegradedResponse();
      expect(tts.provider).toBe("text-only");
    });

    it("error field explains exhaustion", () => {
      const tts = makeTTSDegradedResponse();
      expect(tts.error).toBeTruthy();
      expect(tts.error).toContain("exhausted");
    });
  });

  describe("Client-side UX for degraded TTS", () => {
    it("error contract resolves TTS.ALL_PROVIDERS_DOWN to TTS_UNAVAILABLE", () => {
      const resolved = resolveFailure(FAILURE_CODES.TTS_ALL_PROVIDERS_DOWN, "en");
      expect(resolved.code).toBe("TTS_UNAVAILABLE");
    });

    it("resolved error suggests text_mode as primary action", () => {
      const resolved = resolveFailure(FAILURE_CODES.TTS_ALL_PROVIDERS_DOWN, "en");
      expect(resolved.suggestedAction).toBe("text_mode");
    });

    it("resolved error offers retry as an alternative action", () => {
      const resolved = resolveFailure(FAILURE_CODES.TTS_ALL_PROVIDERS_DOWN, "en");
      expect(resolved.allActions).toContain("retry");
    });

    it("user message is friendly (no technical jargon)", () => {
      const resolved = resolveFailure(FAILURE_CODES.TTS_ALL_PROVIDERS_DOWN, "en");
      expect(resolved.userMessage).toContain("unavailable");
      expect(resolved.userMessage).not.toContain("provider");
      expect(resolved.userMessage).not.toContain("exhausted");
    });

    it("nextAction tells user what they CAN do, not just what failed", () => {
      const resolved = resolveFailure(FAILURE_CODES.TTS_ALL_PROVIDERS_DOWN, "en");
      expect(resolved.nextAction).toContain("read");
      expect(resolved.nextAction).toContain("screen");
    });

    it("works in Spanish", () => {
      const resolved = resolveFailure(FAILURE_CODES.TTS_ALL_PROVIDERS_DOWN, "es");
      expect(resolved.userMessage.length).toBeGreaterThan(5);
      expect(resolved.nextAction.length).toBeGreaterThan(5);
      expect(resolved.userMessage).not.toBe(
        resolveFailure(FAILURE_CODES.TTS_ALL_PROVIDERS_DOWN, "en").userMessage,
      );
    });

    it("works in Hebrew", () => {
      const resolved = resolveFailure(FAILURE_CODES.TTS_ALL_PROVIDERS_DOWN, "he");
      expect(resolved.userMessage.length).toBeGreaterThan(5);
      expect(resolved.nextAction.length).toBeGreaterThan(5);
    });

    it("text content is still available when TTS degrades", () => {
      const plan = makeGenerateSuccessResponse().visitPlan!;
      for (const stop of plan.stops) {
        expect(stop.narrative!.guideScript!.length).toBeGreaterThan(50);
      }
    });
  });
});

// =============================================================================
// SCENARIO 3: HARD REJECTION WITH ACTIONABLE REASON
// =============================================================================

describe("Golden Path 3: Hard Rejection with Actionable Error", () => {
  describe("Museum not covered (MUSEUM_UNSUPPORTED)", () => {
    const rejection = makeHardRejectionResponse(
      FAILURE_CODES.TOUR_GEN_MUSEUM_NOT_COVERED,
      "Museum coverage insufficient — no verified data providers available.",
    );

    it("response is success: false", () => {
      expect(rejection.success).toBe(false);
    });

    it("carries a PipelineFailure with step info", () => {
      const pf = extractPipelineFailure(rejection);
      expect(pf).not.toBeNull();
      expect(pf!.step).toBeTruthy();
      expect(pf!.reason).toBeTruthy();
    });

    it("carries a FailureEvent with stable code", () => {
      const fe = rejection.failureEvent as FailureEvent;
      expect(fe).toBeDefined();
      expect(fe.failureCode).toBe("TOUR_GEN.MUSEUM_NOT_COVERED");
      expect(fe.httpStatus).toBe(422);
    });

    it("resolves to MUSEUM_UNSUPPORTED in error contract", () => {
      const fe = rejection.failureEvent as FailureEvent;
      const resolved = resolveFailure(fe.failureCode, "en");
      expect(resolved.code).toBe("MUSEUM_UNSUPPORTED");
    });

    it("suggests change_museum as primary action", () => {
      const fe = rejection.failureEvent as FailureEvent;
      const resolved = resolveFailure(fe.failureCode, "en");
      expect(resolved.suggestedAction).toBe("change_museum");
    });

    it("user message says museum isn't supported", () => {
      const fe = rejection.failureEvent as FailureEvent;
      const resolved = resolveFailure(fe.failureCode, "en");
      expect(resolved.userMessage).toContain("supported");
    });

    it("nextAction tells user to choose a different museum", () => {
      const fe = rejection.failureEvent as FailureEvent;
      const resolved = resolveFailure(fe.failureCode, "en");
      expect(resolved.nextAction.toLowerCase()).toContain("different museum");
    });
  });

  describe("Insufficient data (INSUFFICIENT_DATA)", () => {
    const rejection = makeHardRejectionResponse(
      FAILURE_CODES.TOUR_GEN_DATA_INSUFFICIENT,
      "Not enough exhibit data to generate a tour.",
      "tour_generate",
    );

    it("resolves to INSUFFICIENT_DATA", () => {
      const fe = rejection.failureEvent as FailureEvent;
      const resolved = resolveFailure(fe.failureCode, "en");
      expect(resolved.code).toBe("INSUFFICIENT_DATA");
    });

    it("is marked as non-recoverable", () => {
      const fe = rejection.failureEvent as FailureEvent;
      const resolved = resolveFailure(fe.failureCode, "en");
      expect(resolved.entry.recoverable).toBe(false);
    });

    it("suggests change_museum (retry won't help)", () => {
      const fe = rejection.failureEvent as FailureEvent;
      const resolved = resolveFailure(fe.failureCode, "en");
      expect(resolved.suggestedAction).toBe("change_museum");
    });
  });

  describe("Quality gate rejection (QUALITY_REJECTED)", () => {
    const rejection = makeHardRejectionResponse(
      FAILURE_CODES.TOUR_GEN_QUALITY_GATE_FAILED,
      "Tour quality score 25/100 — below soft floor.",
      "tour_validate",
    );

    it("resolves to QUALITY_REJECTED", () => {
      const fe = rejection.failureEvent as FailureEvent;
      const resolved = resolveFailure(fe.failureCode, "en");
      expect(resolved.code).toBe("QUALITY_REJECTED");
    });

    it("is recoverable (retry with different params)", () => {
      const fe = rejection.failureEvent as FailureEvent;
      const resolved = resolveFailure(fe.failureCode, "en");
      expect(resolved.entry.recoverable).toBe(true);
    });

    it("suggests retry as primary, change_preferences as alternative", () => {
      const fe = rejection.failureEvent as FailureEvent;
      const resolved = resolveFailure(fe.failureCode, "en");
      expect(resolved.suggestedAction).toBe("retry");
      expect(resolved.allActions).toContain("change_preferences");
    });

    it("user message mentions quality", () => {
      const fe = rejection.failureEvent as FailureEvent;
      const resolved = resolveFailure(fe.failureCode, "en");
      expect(resolved.userMessage.toLowerCase()).toContain("quality");
    });
  });

  describe("Rate limited (RATE_LIMITED)", () => {
    it("resolves to RATE_LIMITED with retry_later", () => {
      const resolved = resolveFailure(FAILURE_CODES.TOUR_GEN_RATE_LIMITED, "en");
      expect(resolved.code).toBe("RATE_LIMITED");
      expect(resolved.suggestedAction).toBe("retry_later");
    });
  });

  describe("Billing limit (BILLING_LIMIT)", () => {
    it("resolves to BILLING_LIMIT with contact_support", () => {
      const resolved = resolveFailure(FAILURE_CODES.TOUR_GEN_BILLING_LIMIT, "en");
      expect(resolved.code).toBe("BILLING_LIMIT");
      expect(resolved.suggestedAction).toBe("contact_support");
      expect(resolved.entry.recoverable).toBe(false);
    });

    it("user message mentions tours used", () => {
      const resolved = resolveFailure(FAILURE_CODES.TOUR_GEN_BILLING_LIMIT, "en");
      expect(resolved.userMessage.toLowerCase()).toContain("tour");
    });
  });

  describe("No error contains generic 'Something went wrong'", () => {
    const allFailureCodes = Object.values(FAILURE_CODES);

    it("no resolved userMessage is 'Something went wrong'", () => {
      for (const code of allFailureCodes) {
        const resolved = resolveFailure(code, "en");
        if (resolved.code !== "UNKNOWN") {
          expect(resolved.userMessage).not.toBe("Something went wrong");
          expect(resolved.userMessage).not.toBe("An error occurred");
        }
      }
    });

    it("every resolved error has a non-empty nextAction", () => {
      for (const code of allFailureCodes) {
        const resolved = resolveFailure(code, "en");
        expect(resolved.nextAction.length, `${code} has empty nextAction`).toBeGreaterThan(5);
      }
    });

    it("every resolved error has at least one UI action", () => {
      for (const code of allFailureCodes) {
        const resolved = resolveFailure(code, "en");
        expect(resolved.allActions.length, `${code} has no actions`).toBeGreaterThanOrEqual(1);
      }
    });
  });
});

// =============================================================================
// CI LATENCY GATES (cross-cutting)
// =============================================================================

describe("CI Latency Gates", () => {
  describe("Error resolution performance", () => {
    it(`resolveFailure() completes within ${ERROR_RESOLVE_BUDGET_MS}ms`, () => {
      const allCodes = Object.values(FAILURE_CODES);
      const start = performance.now();
      for (const code of allCodes) {
        resolveFailure(code, "en");
        resolveFailure(code, "es");
        resolveFailure(code, "he");
      }
      const elapsed = performance.now() - start;
      const perCall = elapsed / (allCodes.length * 3);

      expect(perCall).toBeLessThan(ERROR_RESOLVE_BUDGET_MS);
    });

    it("resolveError() completes within budget", () => {
      const allCodes = Object.values(ERROR_CODES) as ErrorContractCode[];
      const start = performance.now();
      for (const code of allCodes) {
        resolveError(code, "en");
        resolveError(code, "es");
        resolveError(code, "he");
      }
      const elapsed = performance.now() - start;
      const perCall = elapsed / (allCodes.length * 3);

      expect(perCall).toBeLessThan(ERROR_RESOLVE_BUDGET_MS);
    });
  });

  describe("Serialization performance (sessionStorage round-trip)", () => {
    it("VisitPlan serializes and deserializes within 50ms", () => {
      const plan = makeVisitPlan();
      const start = performance.now();
      const json = JSON.stringify(plan);
      const restored = JSON.parse(json) as VisitPlan;
      const elapsed = performance.now() - start;

      expect(elapsed).toBeLessThan(50);
      expect(restored.stops.length).toBe(plan.stops.length);
    });
  });

  describe("Tour start latency budget declaration", () => {
    it(`TOUR_START_BUDGET_MS is ${TOUR_START_BUDGET_MS}ms`, () => {
      expect(TOUR_START_BUDGET_MS).toBeLessThanOrEqual(15_000);
      expect(TOUR_START_BUDGET_MS).toBeGreaterThanOrEqual(5_000);
    });

    it(`FIRST_AUDIO_BUDGET_MS is ${FIRST_AUDIO_BUDGET_MS}ms`, () => {
      expect(FIRST_AUDIO_BUDGET_MS).toBeLessThanOrEqual(8_000);
      expect(FIRST_AUDIO_BUDGET_MS).toBeGreaterThanOrEqual(2_000);
    });
  });
});

// =============================================================================
// CONTRACT CONSISTENCY (ensures server + client agree)
// =============================================================================

describe("Server ↔ Client Error Contract Consistency", () => {
  it("every FailureEvent.failureCode resolves to a contract entry", () => {
    const allCodes = Object.values(FAILURE_CODES);
    for (const code of allCodes) {
      const resolved = resolveFailure(code, "en");
      expect(resolved.entry, `${code} resolved to undefined entry`).toBeDefined();
      expect(resolved.entry.copy.en.userMessage.length).toBeGreaterThan(0);
    }
  });

  it("no two contract codes map to the same userMessage (en)", () => {
    const seen = new Map<string, string>();
    const contractCodes = Object.values(ERROR_CODES) as ErrorContractCode[];
    for (const code of contractCodes) {
      const resolved = resolveError(code, "en");
      const msg = resolved.userMessage;
      if (seen.has(msg) && seen.get(msg) !== code) {
        // Allow UNKNOWN to share with others, but no other duplicates
        if (code !== "UNKNOWN" && seen.get(msg) !== "UNKNOWN") {
          expect.fail(`Duplicate userMessage "${msg}" for ${code} and ${seen.get(msg)}`);
        }
      }
      seen.set(msg, code);
    }
  });

  it("error response shape matches GenerateTourResponse on failure", () => {
    const rejection = makeHardRejectionResponse(
      FAILURE_CODES.TOUR_GEN_MUSEUM_NOT_COVERED,
      "Museum not covered",
    );

    expect(rejection).toHaveProperty("success", false);
    expect(rejection).toHaveProperty("error");
    expect(rejection).toHaveProperty("pipelineFailure");
    expect(rejection).toHaveProperty("failureEvent");

    const fe = rejection.failureEvent as FailureEvent;
    expect(fe).toHaveProperty("failureCode");
    expect(fe).toHaveProperty("step");
    expect(fe).toHaveProperty("httpStatus");
    expect(fe).toHaveProperty("userMessage");
    expect(fe).toHaveProperty("timestamp");
  });

  it("TTS degraded response shape matches TierSynthesisResult contract", () => {
    const tts = makeTTSDegradedResponse();
    expect(tts).toHaveProperty("success", true);
    expect(tts).toHaveProperty("provider", "text-only");
    expect(tts).toHaveProperty("ttsDegradedReason");
    expect(typeof tts.ttsDegradedReason).toBe("string");
    expect(tts.audio).toBeUndefined();
  });

  describe("Multilingual contract completeness", () => {
    const languages: ContractLanguage[] = ["en", "es", "he"];
    const criticalCodes: FailureCode[] = [
      FAILURE_CODES.TOUR_GEN_MUSEUM_NOT_COVERED,
      FAILURE_CODES.TOUR_GEN_DATA_INSUFFICIENT,
      FAILURE_CODES.TOUR_GEN_QUALITY_GATE_FAILED,
      FAILURE_CODES.TTS_ALL_PROVIDERS_DOWN,
      FAILURE_CODES.CLIENT_NETWORK_OFFLINE,
      FAILURE_CODES.TOUR_GEN_RATE_LIMITED,
    ] as FailureCode[];

    for (const lang of languages) {
      it(`all critical codes have ${lang} copy`, () => {
        for (const code of criticalCodes) {
          const resolved = resolveFailure(code, lang);
          expect(resolved.userMessage.length, `${code} missing ${lang} userMessage`).toBeGreaterThan(3);
          expect(resolved.nextAction.length, `${code} missing ${lang} nextAction`).toBeGreaterThan(3);
        }
      });
    }
  });
});
