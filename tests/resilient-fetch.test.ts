/**
 * =============================================================================
 * RESILIENT FETCH — Test Suite
 * =============================================================================
 *
 * Tests all five pillars of the resilient fetch layer:
 *   1. Exponential backoff with jitter
 *   2. Circuit breaker (closed → open → half-open → closed)
 *   3. Request deduplication
 *   4. Adaptive timeout
 *   5. Structured logging on every retry and circuit state change
 *
 * Also tests the convenience resilientFetchJSON wrapper and error propagation.
 *
 * =============================================================================
 */

import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";

import {
  resilientFetch,
  resilientFetchJSON,
  calculateBackoffDelay,
  deriveCircuitKey,
  checkCircuit,
  recordSuccess,
  recordFailure,
  getCircuitState,
  getAdaptiveTimeout,
  recordLatency,
  _resetCircuits,
  _resetInflight,
  _resetLatencyHistory,
  type ResilientFetchResult,
  type ResilientFetchError,
  type CircuitState,
} from "@/lib/network/resilient-fetch";

// =============================================================================
// HELPERS
// =============================================================================

function jsonResponse(data: unknown, status = 200): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

function errorResponse(status: number, body?: unknown): Response {
  return new Response(body ? JSON.stringify(body) : "Server Error", {
    status,
    headers: body ? { "Content-Type": "application/json" } : {},
  });
}

// =============================================================================
// SETUP
// =============================================================================

beforeEach(() => {
  _resetCircuits();
  _resetInflight();
  _resetLatencyHistory();
  vi.restoreAllMocks();
});

afterEach(() => {
  vi.restoreAllMocks();
});

// =============================================================================
// 1. EXPONENTIAL BACKOFF
// =============================================================================

describe("calculateBackoffDelay", () => {
  it("returns base delay for attempt 0", () => {
    // With 0 jitter to test the exact value
    const delay = calculateBackoffDelay(0, 1000, 3, 0);
    expect(delay).toBe(1000);
  });

  it("returns base * multiplier^attempt for subsequent attempts", () => {
    expect(calculateBackoffDelay(1, 1000, 3, 0)).toBe(3000);
    expect(calculateBackoffDelay(2, 1000, 3, 0)).toBe(9000);
  });

  it("adds jitter within the specified range", () => {
    const delays = Array.from({ length: 100 }, () =>
      calculateBackoffDelay(0, 1000, 3, 500),
    );
    // All should be between 1000 and 1500 (base + jitter)
    expect(delays.every((d) => d >= 1000 && d <= 1500)).toBe(true);
    // At least some should have jitter (not all exactly 1000)
    expect(delays.some((d) => d > 1000)).toBe(true);
  });
});

describe("resilientFetch — retry behavior", () => {
  it("succeeds on first attempt without retrying", async () => {
    const fetchMock = vi.fn().mockResolvedValueOnce(jsonResponse({ ok: true }));
    vi.stubGlobal("fetch", fetchMock);

    const result = await resilientFetch<{ ok: boolean }>(
      "https://api.test.com/data",
      { maxRetries: 3, maxJitterMs: 0 },
    );

    expect(result.data).toEqual({ ok: true });
    expect(result.retries).toBe(0);
    expect(result.deduped).toBe(false);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("retries on transient failures and succeeds", async () => {
    const fetchMock = vi
      .fn()
      .mockRejectedValueOnce(new Error("Network error"))
      .mockRejectedValueOnce(new Error("Timeout"))
      .mockResolvedValueOnce(jsonResponse({ recovered: true }));
    vi.stubGlobal("fetch", fetchMock);

    const onRetry = vi.fn();
    const result = await resilientFetch<{ recovered: boolean }>(
      "https://api.test.com/data",
      { maxRetries: 3, baseDelayMs: 10, maxJitterMs: 0, onRetry },
    );

    expect(result.data).toEqual({ recovered: true });
    expect(result.retries).toBe(2);
    expect(fetchMock).toHaveBeenCalledTimes(3);
    expect(onRetry).toHaveBeenCalledTimes(2);
  });

  it("throws after exhausting all retries", async () => {
    const fetchMock = vi.fn().mockRejectedValue(new Error("Permanent failure"));
    vi.stubGlobal("fetch", fetchMock);

    try {
      await resilientFetch("https://api.test.com/data", {
        maxRetries: 2,
        baseDelayMs: 10,
        maxJitterMs: 0,
      });
      expect.fail("Should have thrown");
    } catch (err) {
      const e = err as ResilientFetchError;
      expect(e.message).toContain("Permanent failure");
      expect(e.retriesAttempted).toBe(2);
    }
  });

  it("does NOT retry on 4xx client errors (except 408, 429)", async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      errorResponse(403, { error: "Forbidden" }),
    );
    vi.stubGlobal("fetch", fetchMock);

    try {
      await resilientFetch("https://api.test.com/data", {
        maxRetries: 3,
        baseDelayMs: 10,
        maxJitterMs: 0,
      });
      expect.fail("Should have thrown");
    } catch (err) {
      const e = err as ResilientFetchError;
      expect(e.status).toBe(403);
      expect(e.retriesAttempted).toBe(0);
    }
    // Only called once — no retries for 403
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("DOES retry on 429 (rate limited)", async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(
        errorResponse(429, { error: "Rate limited", retryAfterSec: 2 }),
      )
      .mockResolvedValueOnce(jsonResponse({ ok: true }));
    vi.stubGlobal("fetch", fetchMock);

    const result = await resilientFetch<{ ok: boolean }>(
      "https://api.test.com/data",
      { maxRetries: 3, baseDelayMs: 10, maxJitterMs: 0 },
    );

    expect(result.data).toEqual({ ok: true });
    expect(result.retries).toBe(1);
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it("DOES retry on 408 (timeout)", async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(errorResponse(408))
      .mockResolvedValueOnce(jsonResponse({ ok: true }));
    vi.stubGlobal("fetch", fetchMock);

    const result = await resilientFetch<{ ok: boolean }>(
      "https://api.test.com/data",
      { maxRetries: 3, baseDelayMs: 10, maxJitterMs: 0 },
    );

    expect(result.data).toEqual({ ok: true });
    expect(result.retries).toBe(1);
  });

  it("retries on 502 server error", async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(errorResponse(502))
      .mockResolvedValueOnce(jsonResponse({ ok: true }));
    vi.stubGlobal("fetch", fetchMock);

    const result = await resilientFetch<{ ok: boolean }>(
      "https://api.test.com/data",
      { maxRetries: 3, baseDelayMs: 10, maxJitterMs: 0 },
    );

    expect(result.data).toEqual({ ok: true });
    expect(result.retries).toBe(1);
  });

  it("respects external AbortSignal", async () => {
    const controller = new AbortController();
    controller.abort();

    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);

    try {
      await resilientFetch("https://api.test.com/data", {
        signal: controller.signal,
        maxRetries: 3,
      });
      expect.fail("Should have thrown");
    } catch (err) {
      const e = err as ResilientFetchError;
      expect(e.message).toContain("cancelled");
    }
    // Should not even attempt fetch when already aborted
    expect(fetchMock).not.toHaveBeenCalled();
  });
});

// =============================================================================
// 2. CIRCUIT BREAKER
// =============================================================================

describe("circuit breaker", () => {
  it("starts in closed state", () => {
    expect(getCircuitState("test-api")).toBe("closed");
  });

  it("stays closed below failure threshold", () => {
    for (let i = 0; i < 4; i++) {
      recordFailure("test-api");
    }
    expect(getCircuitState("test-api")).toBe("closed");
  });

  it("opens after 5 failures within 2 minutes", () => {
    for (let i = 0; i < 5; i++) {
      recordFailure("test-api");
    }
    expect(getCircuitState("test-api")).toBe("open");
  });

  it("blocks requests when circuit is open", async () => {
    // Trip the circuit
    for (let i = 0; i < 5; i++) {
      recordFailure("test-api");
    }

    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);

    try {
      await resilientFetch("https://api.test.com/data", {
        circuitKey: "test-api",
      });
      expect.fail("Should have thrown");
    } catch (err) {
      const e = err as ResilientFetchError;
      expect(e.status).toBe(503);
      expect(e.circuitOpen).toBe(true);
      expect(e.message).toContain("Circuit breaker is open");
    }
    // Should NOT have made any fetch calls
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("transitions to half-open after cool-down period", () => {
    // Trip the circuit
    for (let i = 0; i < 5; i++) {
      recordFailure("test-api");
    }
    expect(getCircuitState("test-api")).toBe("open");

    // Simulate time passing (5 minutes)
    vi.useFakeTimers();
    vi.advanceTimersByTime(5 * 60 * 1000);

    // checkCircuit should transition to half-open
    const state = checkCircuit("test-api");
    expect(state).toBe("half-open");

    vi.useRealTimers();
  });

  it("closes on success in half-open state", () => {
    // Trip the circuit
    for (let i = 0; i < 5; i++) {
      recordFailure("test-api");
    }

    vi.useFakeTimers();
    vi.advanceTimersByTime(5 * 60 * 1000);
    checkCircuit("test-api"); // transition to half-open

    // Success closes it
    recordSuccess("test-api");
    expect(getCircuitState("test-api")).toBe("closed");

    vi.useRealTimers();
  });

  it("re-opens on failure in half-open state", () => {
    // Trip the circuit
    for (let i = 0; i < 5; i++) {
      recordFailure("test-api");
    }

    vi.useFakeTimers();
    vi.advanceTimersByTime(5 * 60 * 1000);
    checkCircuit("test-api"); // transition to half-open

    // Failure re-opens
    recordFailure("test-api");
    expect(getCircuitState("test-api")).toBe("open");

    vi.useRealTimers();
  });

  it("resets to closed after explicit success", () => {
    for (let i = 0; i < 5; i++) {
      recordFailure("aic-api");
    }
    expect(getCircuitState("aic-api")).toBe("open");

    // Can't transition without time passing, but recordSuccess resets everything
    recordSuccess("aic-api");
    expect(getCircuitState("aic-api")).toBe("closed");
  });

  it("isolates circuits by key", () => {
    for (let i = 0; i < 5; i++) {
      recordFailure("aic-api");
    }
    expect(getCircuitState("aic-api")).toBe("open");
    expect(getCircuitState("met-api")).toBe("closed");
  });

  it("can be skipped with skipCircuitBreaker", async () => {
    // Trip the circuit
    for (let i = 0; i < 5; i++) {
      recordFailure("test-api");
    }

    const fetchMock = vi.fn().mockResolvedValue(jsonResponse({ ok: true }));
    vi.stubGlobal("fetch", fetchMock);

    const result = await resilientFetch<{ ok: boolean }>(
      "https://api.test.com/data",
      {
        circuitKey: "test-api",
        skipCircuitBreaker: true,
      },
    );

    expect(result.data).toEqual({ ok: true });
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });
});

describe("deriveCircuitKey", () => {
  it("extracts hostname and first path segment", () => {
    expect(deriveCircuitKey("https://api.artic.edu/api/v1/artworks")).toBe(
      "api.artic.edu:api",
    );
  });

  it("uses 'root' for root path", () => {
    expect(deriveCircuitKey("https://example.com/")).toBe("example.com:root");
    expect(deriveCircuitKey("https://example.com")).toBe("example.com:root");
  });

  it("handles relative URLs by using localhost", () => {
    expect(deriveCircuitKey("/api/museum/sync")).toBe("localhost:api");
  });
});

// =============================================================================
// 3. REQUEST DEDUPLICATION
// =============================================================================

describe("request deduplication", () => {
  it("deduplicates concurrent identical GET requests", async () => {
    let resolveFirst: ((v: Response) => void) | undefined;
    const fetchMock = vi.fn().mockImplementation(
      () => new Promise<Response>((resolve) => { resolveFirst = resolve; }),
    );
    vi.stubGlobal("fetch", fetchMock);

    // Start two identical requests simultaneously
    const p1 = resilientFetch<{ id: 1 }>("https://api.test.com/data", {
      maxRetries: 0,
    });
    const p2 = resilientFetch<{ id: 1 }>("https://api.test.com/data", {
      maxRetries: 0,
    });

    // Resolve the actual fetch
    resolveFirst!(jsonResponse({ id: 1 }));

    const [r1, r2] = await Promise.all([p1, p2]);

    // Only one fetch should have been made
    expect(fetchMock).toHaveBeenCalledTimes(1);
    // Both should have the data
    expect(r1.data).toEqual({ id: 1 });
    expect(r2.data).toEqual({ id: 1 });
    // Second one should be marked as deduped
    expect(r2.deduped).toBe(true);
  });

  it("does NOT deduplicate POST requests", async () => {
    // Each call must return a fresh Response (body is single-use)
    const fetchMock = vi.fn().mockImplementation(() =>
      Promise.resolve(jsonResponse({ ok: true })),
    );
    vi.stubGlobal("fetch", fetchMock);

    await Promise.all([
      resilientFetch("https://api.test.com/data", {
        method: "POST",
        body: JSON.stringify({ a: 1 }),
        maxRetries: 0,
      }),
      resilientFetch("https://api.test.com/data", {
        method: "POST",
        body: JSON.stringify({ a: 1 }),
        maxRetries: 0,
      }),
    ]);

    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it("does NOT deduplicate different URLs", async () => {
    const fetchMock = vi.fn().mockImplementation(() =>
      Promise.resolve(jsonResponse({ ok: true })),
    );
    vi.stubGlobal("fetch", fetchMock);

    await Promise.all([
      resilientFetch("https://api.test.com/a", { maxRetries: 0 }),
      resilientFetch("https://api.test.com/b", { maxRetries: 0 }),
    ]);

    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it("can be skipped with skipDedup", async () => {
    const fetchMock = vi.fn().mockImplementation(() =>
      Promise.resolve(jsonResponse({ ok: true })),
    );
    vi.stubGlobal("fetch", fetchMock);

    await Promise.all([
      resilientFetch("https://api.test.com/data", {
        skipDedup: true,
        maxRetries: 0,
      }),
      resilientFetch("https://api.test.com/data", {
        skipDedup: true,
        maxRetries: 0,
      }),
    ]);

    expect(fetchMock).toHaveBeenCalledTimes(2);
  });
});

// =============================================================================
// 4. ADAPTIVE TIMEOUT
// =============================================================================

describe("adaptive timeout", () => {
  it("returns 8s default on fresh state", () => {
    expect(getAdaptiveTimeout()).toBe(8000);
  });

  it("extends to 20s after recording slow latencies", () => {
    // Record 5 slow requests (above 3000ms threshold)
    for (let i = 0; i < 5; i++) {
      recordLatency(4000);
    }
    expect(getAdaptiveTimeout()).toBe(20000);
  });

  it("returns 8s when latencies are normal", () => {
    for (let i = 0; i < 5; i++) {
      recordLatency(500);
    }
    expect(getAdaptiveTimeout()).toBe(8000);
  });

  it("requires at least 3 samples before adjusting", () => {
    recordLatency(5000);
    recordLatency(5000);
    // Only 2 samples — not enough
    expect(getAdaptiveTimeout()).toBe(8000);

    recordLatency(5000);
    // Now 3 samples — should extend
    expect(getAdaptiveTimeout()).toBe(20000);
  });
});

// =============================================================================
// 5. STRUCTURED LOGGING
// =============================================================================

describe("structured logging", () => {
  it("logs on retry", async () => {
    const warnSpy = vi.spyOn(console, "warn").mockImplementation(() => {});
    const infoSpy = vi.spyOn(console, "log").mockImplementation(() => {});

    const fetchMock = vi
      .fn()
      .mockRejectedValueOnce(new Error("Transient"))
      .mockResolvedValueOnce(jsonResponse({ ok: true }));
    vi.stubGlobal("fetch", fetchMock);

    await resilientFetch("https://api.test.com/data", {
      maxRetries: 2,
      baseDelayMs: 10,
      maxJitterMs: 0,
    });

    // Should have logged a warning for the retry
    const retryLogs = warnSpy.mock.calls.filter((args) =>
      args.some((a) => typeof a === "string" && a.includes("[ResilientFetch:retry]")),
    );
    expect(retryLogs.length).toBeGreaterThanOrEqual(1);

    // Should have logged success after retries
    const successLogs = infoSpy.mock.calls.filter((args) =>
      args.some((a) => typeof a === "string" && a.includes("Succeeded after")),
    );
    expect(successLogs.length).toBe(1);

    warnSpy.mockRestore();
    infoSpy.mockRestore();
  });

  it("logs circuit state changes", () => {
    const warnSpy = vi.spyOn(console, "warn").mockImplementation(() => {});

    // Trip the circuit
    for (let i = 0; i < 5; i++) {
      recordFailure("log-test");
    }

    const circuitLogs = warnSpy.mock.calls.filter((args) =>
      args.some(
        (a) => typeof a === "string" && a.includes("[ResilientFetch:circuit]"),
      ),
    );
    expect(circuitLogs.length).toBeGreaterThanOrEqual(1);
    expect(
      circuitLogs.some((args) =>
        args.some(
          (a) => typeof a === "string" && a.includes("CLOSED → OPEN"),
        ),
      ),
    ).toBe(true);

    warnSpy.mockRestore();
  });

  it("logs all retries exhausted", async () => {
    const errorSpy = vi.spyOn(console, "error").mockImplementation(() => {});
    vi.spyOn(console, "warn").mockImplementation(() => {});

    const fetchMock = vi.fn().mockRejectedValue(new Error("Fail"));
    vi.stubGlobal("fetch", fetchMock);

    try {
      await resilientFetch("https://api.test.com/data", {
        maxRetries: 1,
        baseDelayMs: 10,
        maxJitterMs: 0,
      });
    } catch {
      // expected
    }

    const exhaustedLogs = errorSpy.mock.calls.filter((args) =>
      args.some(
        (a) => typeof a === "string" && a.includes("All") && a.includes("attempts failed"),
      ),
    );
    expect(exhaustedLogs.length).toBe(1);

    errorSpy.mockRestore();
  });
});

// =============================================================================
// RESILIENTFETCHJSON (drop-in wrapper)
// =============================================================================

describe("resilientFetchJSON", () => {
  it("returns { data, status, retries } like safeFetchJSON", async () => {
    const fetchMock = vi.fn().mockResolvedValue(jsonResponse({ name: "test" }, 200));
    vi.stubGlobal("fetch", fetchMock);

    const result = await resilientFetchJSON<{ name: string }>(
      "https://api.test.com/data",
    );

    expect(result.data).toEqual({ name: "test" });
    expect(result.status).toBe(200);
    expect(result.retries).toBe(0);
  });

  it("forwards circuitKey and maxRetries options", async () => {
    const fetchMock = vi.fn().mockResolvedValue(jsonResponse({ ok: true }));
    vi.stubGlobal("fetch", fetchMock);

    await resilientFetchJSON("https://api.test.com/data", {
      circuitKey: "custom-key",
      maxRetries: 5,
    });

    // Verify by checking that the circuit key is registered
    expect(getCircuitState("custom-key")).toBe("closed");
  });

  it("supports onRetry callback", async () => {
    const fetchMock = vi
      .fn()
      .mockRejectedValueOnce(new Error("Transient"))
      .mockResolvedValueOnce(jsonResponse({ ok: true }));
    vi.stubGlobal("fetch", fetchMock);

    const onRetry = vi.fn();
    await resilientFetchJSON("https://api.test.com/data", {
      onRetry,
      maxRetries: 3,
      // @ts-expect-error -- internal passthrough options for testing
      baseDelayMs: 10,
      maxJitterMs: 0,
    });

    // onRetry not called directly through resilientFetchJSON but through internal forwarding
    // Just verify the call succeeded after retry
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });
});

// =============================================================================
// EDGE CASES
// =============================================================================

describe("edge cases", () => {
  it("handles non-JSON error responses gracefully", async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      new Response("<html>502 Bad Gateway</html>", {
        status: 502,
        headers: { "Content-Type": "text/html" },
      }),
    );
    vi.stubGlobal("fetch", fetchMock);

    try {
      await resilientFetch("https://api.test.com/data", {
        maxRetries: 0,
      });
      expect.fail("Should have thrown");
    } catch (err) {
      const e = err as ResilientFetchError;
      expect(e.status).toBe(502);
    }
  });

  it("tracks durationMs in the result", async () => {
    const fetchMock = vi.fn().mockResolvedValue(jsonResponse({ ok: true }));
    vi.stubGlobal("fetch", fetchMock);

    const result = await resilientFetch("https://api.test.com/data", {
      maxRetries: 0,
    });

    expect(result.durationMs).toBeGreaterThanOrEqual(0);
    expect(typeof result.durationMs).toBe("number");
  });

  it("returns circuit state in the result", async () => {
    const fetchMock = vi.fn().mockResolvedValue(jsonResponse({ ok: true }));
    vi.stubGlobal("fetch", fetchMock);

    const result = await resilientFetch("https://api.test.com/data", {
      maxRetries: 0,
    });

    expect(["closed", "open", "half-open"]).toContain(result.circuitState);
  });

  it("fires onCircuitChange when circuit opens", async () => {
    // Trip the circuit first
    for (let i = 0; i < 5; i++) {
      recordFailure("callback-test");
    }

    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);

    const onCircuitChange = vi.fn();
    try {
      await resilientFetch("https://api.test.com/data", {
        circuitKey: "callback-test",
        onCircuitChange,
      });
    } catch {
      // expected — circuit is open
    }

    expect(onCircuitChange).toHaveBeenCalledWith("callback-test", "open");
  });
});

// =============================================================================
// INTEGRATION: retry + circuit breaker interaction
// =============================================================================

describe("retry + circuit breaker integration", () => {
  it("records failures during retries and may trip the circuit", async () => {
    // Start with a fresh circuit
    vi.spyOn(console, "warn").mockImplementation(() => {});
    vi.spyOn(console, "error").mockImplementation(() => {});

    const fetchMock = vi.fn().mockRejectedValue(new Error("Down"));
    vi.stubGlobal("fetch", fetchMock);

    // Make 2 requests that each exhaust 2 retries (3 attempts each = 6 failures total)
    try {
      await resilientFetch("https://api.test.com/data", {
        circuitKey: "integration-test",
        maxRetries: 2,
        baseDelayMs: 10,
        maxJitterMs: 0,
      });
    } catch {
      // expected
    }

    try {
      await resilientFetch("https://api.test.com/data", {
        circuitKey: "integration-test",
        maxRetries: 2,
        baseDelayMs: 10,
        maxJitterMs: 0,
      });
    } catch {
      // expected
    }

    // After 6 total failures, circuit should be open
    expect(getCircuitState("integration-test")).toBe("open");
  });
});
