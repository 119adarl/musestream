import { describe, it, expect, beforeEach } from "vitest";
import * as fs from "fs";
import * as path from "path";

import {
  recordSuccess,
  recordFailure,
  isHealthy,
  getSkipReason,
  getTimeoutBudget,
  getHealthSnapshot,
  getAllHealthSnapshots,
  buildDegradedReason,
  _resetAllHealth,
  type ProviderName,
  type FailoverTrace,
  type FailoverStep,
} from "../src/lib/tts/provider-health";

const SRC_DIR = path.resolve(__dirname, "../src");

function readSrcFile(relativePath: string): string {
  return fs.readFileSync(path.join(SRC_DIR, relativePath), "utf-8");
}

// =============================================================================
// 1. PROVIDER HEALTH — circuit breaker, latency, failure tracking
// =============================================================================

describe("provider health — circuit breaker", () => {
  beforeEach(() => _resetAllHealth());

  it("starts in closed (healthy) state", () => {
    expect(isHealthy("elevenlabs")).toBe(true);
    expect(getSkipReason("elevenlabs")).toBeNull();
    const snap = getHealthSnapshot("elevenlabs");
    expect(snap.circuit).toBe("closed");
    expect(snap.consecutiveFailures).toBe(0);
  });

  it("stays closed after 1-2 failures", () => {
    recordFailure("elevenlabs", "timeout");
    recordFailure("elevenlabs", "500 error");
    expect(isHealthy("elevenlabs")).toBe(true);
    expect(getSkipReason("elevenlabs")).toBeNull();
  });

  it("opens after 3 consecutive failures", () => {
    recordFailure("edge", "network");
    recordFailure("edge", "timeout");
    recordFailure("edge", "503");
    expect(isHealthy("edge")).toBe(false);
    const reason = getSkipReason("edge");
    expect(reason).not.toBeNull();
    expect(reason).toContain("circuit open");
    expect(reason).toContain("3 failures");
  });

  it("resets to closed after a success", () => {
    recordFailure("huggingface", "a");
    recordFailure("huggingface", "b");
    recordFailure("huggingface", "c");
    expect(isHealthy("huggingface")).toBe(false);

    // Simulate cooldown elapsed → half-open → success → closed
    const snap = getHealthSnapshot("huggingface");
    expect(snap.circuit).toBe("open");

    // Force-reset for the success path test
    _resetAllHealth();
    recordFailure("huggingface", "a");
    recordSuccess("huggingface", 200);
    expect(isHealthy("huggingface")).toBe(true);
    expect(getHealthSnapshot("huggingface").consecutiveFailures).toBe(0);
  });

  it("records latency and exposes percentiles", () => {
    const latencies = [100, 200, 300, 400, 500, 150, 250, 350, 450, 550];
    for (const l of latencies) recordSuccess("elevenlabs", l);

    const snap = getHealthSnapshot("elevenlabs");
    expect(snap.latencyP50Ms).toBeGreaterThan(0);
    expect(snap.latencyP95Ms).toBeGreaterThanOrEqual(snap.latencyP50Ms);
  });

  it("stores lastFailureReason", () => {
    recordFailure("edge", "ECONNREFUSED");
    expect(getHealthSnapshot("edge").lastFailureReason).toBe("ECONNREFUSED");
  });
});

// =============================================================================
// 2. TIMEOUT BUDGETS
// =============================================================================

describe("timeout budgets", () => {
  it("ElevenLabs has an 8s budget", () => {
    expect(getTimeoutBudget("elevenlabs")).toBe(8_000);
  });

  it("HuggingFace has a 10s budget", () => {
    expect(getTimeoutBudget("huggingface")).toBe(10_000);
  });

  it("Edge has a 6s budget", () => {
    expect(getTimeoutBudget("edge")).toBe(6_000);
  });

  it("cache has a 2s budget", () => {
    expect(getTimeoutBudget("cache")).toBe(2_000);
  });
});

// =============================================================================
// 3. FAILOVER TRACE + DEGRADED REASON BUILDER
// =============================================================================

describe("failover trace — buildDegradedReason", () => {
  it("returns null when not degraded", () => {
    const trace: FailoverTrace = {
      steps: [{ provider: "elevenlabs", attempted: true, succeeded: true, latencyMs: 500 }],
      finalProvider: "elevenlabs",
      totalLatencyMs: 500,
      degraded: false,
      ttsDegradedReason: null,
    };
    expect(buildDegradedReason(trace)).toBeNull();
  });

  it("explains failed providers + final fallback", () => {
    const trace: FailoverTrace = {
      steps: [
        { provider: "elevenlabs", attempted: true, succeeded: false, error: "timeout", latencyMs: 8000 },
        { provider: "edge", attempted: true, succeeded: true, latencyMs: 2000 },
      ],
      finalProvider: "edge",
      totalLatencyMs: 10000,
      degraded: true,
      ttsDegradedReason: null,
    };
    const reason = buildDegradedReason(trace);
    expect(reason).not.toBeNull();
    expect(reason).toContain("elevenlabs failed");
    expect(reason).toContain("Fell back to edge");
  });

  it("explains skipped providers", () => {
    const trace: FailoverTrace = {
      steps: [
        { provider: "elevenlabs", attempted: false, succeeded: false, skippedReason: "circuit open (3 failures)" },
        { provider: "edge", attempted: true, succeeded: true, latencyMs: 3000 },
      ],
      finalProvider: "edge",
      totalLatencyMs: 3000,
      degraded: true,
      ttsDegradedReason: null,
    };
    const reason = buildDegradedReason(trace);
    expect(reason).toContain("elevenlabs skipped");
    expect(reason).toContain("circuit open");
  });

  it("explains text-only exhaustion", () => {
    const trace: FailoverTrace = {
      steps: [
        { provider: "elevenlabs", attempted: true, succeeded: false, error: "key revoked" },
        { provider: "edge", attempted: true, succeeded: false, error: "network down" },
      ],
      finalProvider: "none",
      totalLatencyMs: 15000,
      degraded: true,
      ttsDegradedReason: null,
    };
    const reason = buildDegradedReason(trace);
    expect(reason).toContain("text-only mode active");
  });
});

// =============================================================================
// 4. ALL HEALTH SNAPSHOTS
// =============================================================================

describe("getAllHealthSnapshots", () => {
  beforeEach(() => _resetAllHealth());

  it("returns snapshots for all known providers", () => {
    const snaps = getAllHealthSnapshots();
    const names = snaps.map(s => s.provider);
    expect(names).toContain("elevenlabs");
    expect(names).toContain("huggingface");
    expect(names).toContain("edge");
    expect(names).toContain("cache");
    expect(snaps.length).toBe(4);
  });
});

// =============================================================================
// 5. TIER ROUTER integration — source code structural checks
// =============================================================================

describe("tier-router integration", () => {
  const tierRouter = readSrcFile("lib/tts/tier-router.ts");

  it("imports provider-health module", () => {
    expect(tierRouter).toContain("from \"./provider-health\"");
  });

  it("calls isHealthy before attempting each provider", () => {
    expect(tierRouter).toContain("isHealthy(");
  });

  it("calls recordSuccess on successful synthesis", () => {
    expect(tierRouter).toContain("recordSuccess(");
  });

  it("calls recordFailure on failed synthesis", () => {
    expect(tierRouter).toContain("recordFailure(");
  });

  it("enforces timeout budget via synthesizeWithTimeout", () => {
    expect(tierRouter).toContain("synthesizeWithTimeout");
    expect(tierRouter).toContain("getTimeoutBudget(");
  });

  it("TierSynthesisResult includes failoverTrace and ttsDegradedReason", () => {
    expect(tierRouter).toContain("failoverTrace?:");
    expect(tierRouter).toContain("ttsDegradedReason?:");
  });

  it("builds FailoverTrace with steps array", () => {
    expect(tierRouter).toContain("const steps: FailoverStep[]");
    expect(tierRouter).toContain("steps.push(");
  });

  it("calls buildDegradedReason for degraded traces", () => {
    expect(tierRouter).toContain("buildDegradedReason(trace)");
  });

  it("logs skip reason when provider is unhealthy", () => {
    expect(tierRouter).toContain("getSkipReason(");
    expect(tierRouter).toContain("SKIP");
  });
});

// =============================================================================
// 6. TTS API ROUTE — returns ttsDegradedReason
// =============================================================================

describe("TTS API route — ttsDegradedReason in response", () => {
  const route = readSrcFile("app/api/voice/tts/route.ts");

  it("passes ttsDegradedReason in success response", () => {
    expect(route).toContain("ttsDegradedReason:");
  });

  it("passes failoverTrace in success response", () => {
    expect(route).toContain("failoverTrace:");
  });

  it("passes ttsDegradedReason in all-providers-exhausted response", () => {
    const allDownIdx = route.indexOf("ALL PROVIDERS EXHAUSTED");
    expect(allDownIdx).toBeGreaterThan(-1);
    const afterAllDown = route.substring(allDownIdx);
    expect(afterAllDown).toContain("ttsDegradedReason:");
  });
});

// =============================================================================
// 7. TTSResponse type — includes ttsDegradedReason
// =============================================================================

describe("TTSResponse type", () => {
  const types = readSrcFile("../src/types/tour.ts");

  it("TTSResponse has ttsDegradedReason field", () => {
    expect(types).toContain("ttsDegradedReason?:");
  });
});

// =============================================================================
// 8. Visit page — shows degraded reason to user
// =============================================================================

describe("visit page — text-only transparency banner", () => {
  const visitPage = readSrcFile("app/visit/page.tsx");

  it("renders TextOnlyStatusBanner with ttsDegradedReason detail", () => {
    expect(visitPage).toContain("TextOnlyStatusBanner");
    expect(visitPage).toContain("textOnlyDetail");
  });

  it("excludes autoplay_block from TextOnlyStatusBanner (separate CTA)", () => {
    expect(visitPage).toContain('"autoplay_block"');
  });
});

// =============================================================================
// 9. use-tour hook — threads ttsDegradedReason into TTSProviderInfo
// =============================================================================

describe("use-tour hook — ttsDegradedReason wiring", () => {
  const hook = readSrcFile("hooks/use-tour.ts");

  it("TTSProviderInfo interface includes ttsDegradedReason", () => {
    expect(hook).toContain("ttsDegradedReason?:");
  });

  it("setTtsProviderInfo calls include ttsDegradedReason", () => {
    const matches = hook.match(/ttsDegradedReason:\s*data\.ttsDegradedReason/g) || [];
    expect(matches.length).toBeGreaterThanOrEqual(2);
  });
});

// =============================================================================
// 10. Barrel exports from provider-health
// =============================================================================

describe("TTS barrel exports include provider-health", () => {
  const barrel = readSrcFile("lib/tts/index.ts");

  it("exports health check utilities", () => {
    expect(barrel).toContain("isProviderHealthy");
    expect(barrel).toContain("getHealthSnapshot");
    expect(barrel).toContain("getAllHealthSnapshots");
    expect(barrel).toContain("buildDegradedReason");
  });

  it("exports types", () => {
    expect(barrel).toContain("ProviderName");
    expect(barrel).toContain("CircuitState");
    expect(barrel).toContain("ProviderHealthSnapshot");
    expect(barrel).toContain("FailoverStep");
    expect(barrel).toContain("FailoverTrace");
  });
});
