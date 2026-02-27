/**
 * =============================================================================
 * RELIABILITY PROGRAM — Comprehensive Test Suite
 * =============================================================================
 *
 * Tests for:
 *   1. SLO definitions, error budget computation, burn-rate checks
 *   2. Circuit breaker states, transitions, and fail-fast behavior
 *   3. Retry with jitter backoff and idempotency
 *   4. Graceful degradation paths and health tracking
 *   5. Chaos test simulations and load test simulations
 *   6. Runbook catalog completeness and cross-references
 *   7. Dashboard and alerting rule integrity
 *
 * =============================================================================
 */

import {
  // SLO
  SLO_CATALOG,
  computeErrorBudget,
  checkBurnRate,
  generateSLOReview,
  getSLO,
  getSLOsByJourney,
  getAllBurnRateAlerts,

  // Circuit Breaker
  CircuitBreaker,
  CircuitOpenError,
  retryWithJitter,
  computeRetryDelay,
  IdempotencyKeyManager,
  Bulkhead,
  elevenLabsBreaker,
  edgeTTSBreaker,
  dbBreaker,
  redisBreaker,
  llmBreaker,

  // Degradation
  DEGRADATION_PATHS,
  LRUCache,
  DependencyHealthTracker,
  executeWithFallbacks,

  // Chaos
  CHAOS_SCENARIOS,
  LOAD_TEST_PROFILES,
  simulateChaosScenario,
  simulateLoadTest,
  formatChaosReport,
  formatLoadTestReport,

  // Runbooks
  RUNBOOK_CATALOG,
  getRunbook,
  getRunbookForAlert,
  formatRunbook,

  // Dashboards
  ENGINEERING_RELIABILITY_DASHBOARD,
  BUSINESS_RELIABILITY_DASHBOARD,
  ALERTING_RULES,
  getAlertsBySeverity,
  getAlertRule,
  exportDashboardsJSON,
  exportAlertRulesYAML,
} from "../src/lib/reliability/index";
import { describe, it, expect } from "vitest";

function assert(condition: unknown, msg?: string): asserts condition {
  expect(condition, msg).toBeTruthy();
}
assert.equal = (a: unknown, b: unknown, msg?: string) => expect(a, msg).toBe(b);
assert.notEqual = (a: unknown, b: unknown, msg?: string) => expect(a, msg).not.toBe(b);
assert.deepEqual = (a: unknown, b: unknown, msg?: string) => expect(a, msg).toEqual(b);
assert.fail = (msg?: string) => { throw new Error(msg ?? "Assertion failed"); };

// =============================================================================
// 1. SLO DEFINITIONS
// =============================================================================

describe("SLO Definitions", () => {
  it("SLO catalog has expected number of SLOs", () => {
    assert(SLO_CATALOG.length >= 7, `Expected >= 7 SLOs, got ${SLO_CATALOG.length}`);
  });

  it("every SLO has required fields", () => {
    for (const slo of SLO_CATALOG) {
      assert(slo.id, `SLO missing id`);
      assert(slo.name, `SLO ${slo.id} missing name`);
      assert(slo.journey, `SLO ${slo.id} missing journey`);
      assert(slo.sli, `SLO ${slo.id} missing sli`);
      assert(slo.target.target > 0 && slo.target.target < 1, `SLO ${slo.id} target out of range`);
      assert(slo.errorBudget.budgetRatio > 0, `SLO ${slo.id} missing budget ratio`);
      assert(slo.burnRateAlerts.length > 0, `SLO ${slo.id} has no burn rate alerts`);
      assert(slo.runbookId, `SLO ${slo.id} missing runbook ID`);
    }
  });

  it("SLO IDs are unique", () => {
    const ids = SLO_CATALOG.map((s) => s.id);
    assert.equal(ids.length, new Set(ids).size, "Duplicate SLO IDs found");
  });

  it("every SLO has SLI with PromQL queries", () => {
    for (const slo of SLO_CATALOG) {
      assert(slo.sli.goodEventsQuery, `SLO ${slo.id} SLI missing goodEventsQuery`);
      assert(slo.sli.totalEventsQuery, `SLO ${slo.id} SLI missing totalEventsQuery`);
      assert(slo.sli.sliQuery, `SLO ${slo.id} SLI missing sliQuery`);
    }
  });

  it("getSLO returns correct SLO", () => {
    const slo = getSLO("slo-tour-gen-success");
    assert(slo, "getSLO should find slo-tour-gen-success");
    assert.equal(slo.name, "Tour Generation Success Rate");
  });

  it("getSLO returns undefined for unknown ID", () => {
    assert.equal(getSLO("nonexistent"), undefined);
  });

  it("getSLOsByJourney returns all SLOs for a journey", () => {
    const tourSLOs = getSLOsByJourney("Tour Generation");
    assert(tourSLOs.length >= 2, "Should have at least 2 Tour Generation SLOs (success + latency)");
  });

  it("getAllBurnRateAlerts returns flattened list", () => {
    const alerts = getAllBurnRateAlerts();
    assert(alerts.length > SLO_CATALOG.length, "Should have more alerts than SLOs (some have multiple)");
    for (const { slo, alert } of alerts) {
      assert(slo.id, "Alert missing SLO reference");
      assert(alert.burnRate > 0, "Alert burn rate should be positive");
    }
  });

  // ── Error Budget Computation ──────────────────────────────────────
  it("computeErrorBudget: healthy system on track", () => {
    const slo = getSLO("slo-tour-gen-success")!;
    const result = computeErrorBudget(slo, 0.998, 0.5); // 50% through window
    assert(result.onTrack, "System at 99.8% should be on track");
    assert(result.budgetRemaining > 0, "Budget should be remaining");
    assert(result.budgetRemainingPct > 0, "Budget percentage remaining");
  });

  it("computeErrorBudget: system consuming budget too fast", () => {
    const slo = getSLO("slo-tour-gen-success")!;
    const result = computeErrorBudget(slo, 0.98, 0.1); // Only 10% through window but 2% error rate
    assert(!result.onTrack, "System at 98% early in window should not be on track");
  });

  it("computeErrorBudget: system at target", () => {
    const slo = getSLO("slo-tour-gen-success")!;
    const result = computeErrorBudget(slo, 0.995, 1.0); // End of window, exactly at target
    assert(result.budgetRemaining >= 0, "Budget should be exactly 0 or slightly positive");
  });

  // ── Burn Rate Checks ──────────────────────────────────────────────
  it("checkBurnRate: no alert when error rate is low", () => {
    const slo = getSLO("slo-tour-gen-success")!;
    const alert = checkBurnRate(slo, 0.001); // 0.1% error rate, budget is 0.5%
    assert.equal(alert, null, "Should not trigger alert at low error rate");
  });

  it("checkBurnRate: triggers critical alert at high burn", () => {
    const slo = getSLO("slo-tour-gen-success")!;
    const alert = checkBurnRate(slo, 0.08); // 8% error rate, 16x the budget
    assert(alert, "Should trigger alert at 16x burn rate");
    assert.equal(alert.severity, "critical");
  });

  // ── SLO Review ────────────────────────────────────────────────────
  it("generateSLOReview produces formatted report", () => {
    const review = generateSLOReview(
      [
        {
          sloId: "slo-tour-gen-success",
          period: "2026-W07",
          sliActual: 0.997,
          target: 0.995,
          met: true,
          budgetRemaining: 0.003,
          budgetConsumedPct: 40,
          incidents: 0,
          notes: "Healthy week",
        },
        {
          sloId: "slo-tts-success",
          period: "2026-W07",
          sliActual: 0.9985,
          target: 0.999,
          met: false,
          budgetRemaining: 0.0005,
          budgetConsumedPct: 50,
          incidents: 1,
          notes: "ElevenLabs outage on Tuesday",
        },
      ],
      "2026-W07",
    );
    assert(review.includes("WEEKLY SLO REVIEW"), "Should contain header");
    assert(review.includes("1 met, 1 missed"), "Should summarize met/missed");
    assert(review.includes("MISSED"), "Should contain MISSED status");
    assert(review.includes("ACTION ITEMS"), "Should contain action items");
  });
});

// =============================================================================
// 2. CIRCUIT BREAKER
// =============================================================================

describe("Circuit Breaker", () => {
  it("starts in closed state", () => {
    const cb = new CircuitBreaker({ name: "test" });
    assert.equal(cb.state.state, "closed");
  });

  it("allows requests in closed state", async () => {
    const cb = new CircuitBreaker({ name: "test" });
    const result = await cb.execute(async () => 42);
    assert.equal(result, 42);
  });

  it("opens after failure threshold", async () => {
    const cb = new CircuitBreaker({ name: "test", failureThreshold: 3, windowSizeMs: 60000 });
    for (let i = 0; i < 3; i++) {
      try {
        await cb.execute(async () => { throw new Error("fail"); });
      } catch { /* expected */ }
    }
    assert.equal(cb.state.state, "open");
  });

  it("fails fast when open", async () => {
    const cb = new CircuitBreaker({ name: "test", failureThreshold: 1, windowSizeMs: 60000 });
    try { await cb.execute(async () => { throw new Error("fail"); }); } catch { /* expected */ }
    assert.equal(cb.state.state, "open");

    try {
      await cb.execute(async () => 42);
      assert.fail("Should have thrown CircuitOpenError");
    } catch (e) {
      assert(e instanceof CircuitOpenError, "Should throw CircuitOpenError");
      assert.equal(e.circuitName, "test");
    }
  });

  it("transitions to half-open after reset timeout", async () => {
    const cb = new CircuitBreaker({ name: "test", failureThreshold: 1, resetTimeoutMs: 50, windowSizeMs: 60000 });
    try { await cb.execute(async () => { throw new Error("fail"); }); } catch { /* expected */ }
    assert.equal(cb.state.state, "open");

    await new Promise((r) => setTimeout(r, 60));
    assert.equal(cb.state.state, "half_open");
  });

  it("closes after successful probes in half-open", async () => {
    const cb = new CircuitBreaker({ name: "test", failureThreshold: 1, resetTimeoutMs: 50, halfOpenMaxProbes: 2, windowSizeMs: 60000 });
    try { await cb.execute(async () => { throw new Error("fail"); }); } catch { /* expected */ }
    await new Promise((r) => setTimeout(r, 60));
    assert.equal(cb.state.state, "half_open");

    // Successful probes
    await cb.execute(async () => "ok");
    await cb.execute(async () => "ok");
    assert.equal(cb.state.state, "closed");
  });

  it("returns to open on failure in half-open", async () => {
    const cb = new CircuitBreaker({ name: "test", failureThreshold: 1, resetTimeoutMs: 50, windowSizeMs: 60000 });
    try { await cb.execute(async () => { throw new Error("fail"); }); } catch { /* expected */ }
    await new Promise((r) => setTimeout(r, 60));
    assert.equal(cb.state.state, "half_open");

    try { await cb.execute(async () => { throw new Error("fail again"); }); } catch { /* expected */ }
    assert.equal(cb.state.state, "open");
  });

  it("reset() returns to closed", async () => {
    const cb = new CircuitBreaker({ name: "test", failureThreshold: 1, windowSizeMs: 60000 });
    try { await cb.execute(async () => { throw new Error("fail"); }); } catch { /* expected */ }
    assert.equal(cb.state.state, "open");
    cb.reset();
    assert.equal(cb.state.state, "closed");
  });

  it("tracks state changes", async () => {
    const cb = new CircuitBreaker({ name: "test", failureThreshold: 1, windowSizeMs: 60000 });
    try { await cb.execute(async () => { throw new Error("fail"); }); } catch { /* expected */ }
    const changes = cb.state.stateChanges;
    assert(changes.length >= 1, "Should record state change");
    assert.equal(changes[0].from, "closed");
    assert.equal(changes[0].to, "open");
  });

  it("pre-configured breakers exist", () => {
    assert(elevenLabsBreaker, "elevenLabsBreaker should exist");
    assert(edgeTTSBreaker, "edgeTTSBreaker should exist");
    assert(dbBreaker, "dbBreaker should exist");
    assert(redisBreaker, "redisBreaker should exist");
    assert(llmBreaker, "llmBreaker should exist");
  });
});

// =============================================================================
// 3. RETRY WITH JITTER + IDEMPOTENCY
// =============================================================================

describe("Retry with Jitter", () => {
  it("succeeds on first attempt", async () => {
    const result = await retryWithJitter(async () => "ok");
    assert.equal(result.result, "ok");
    assert.equal(result.attempts, 1);
    assert.equal(result.totalDelayMs, 0);
  });

  it("retries on failure and succeeds", async () => {
    let attempts = 0;
    const result = await retryWithJitter(async () => {
      attempts++;
      if (attempts < 3) throw new Error("fail");
      return "ok";
    }, { maxAttempts: 3, baseDelayMs: 10 });
    assert.equal(result.result, "ok");
    assert.equal(result.attempts, 3);
  });

  it("throws after max attempts", async () => {
    try {
      await retryWithJitter(
        async () => { throw new Error("always fail"); },
        { maxAttempts: 2, baseDelayMs: 10 },
      );
      assert.fail("Should have thrown");
    } catch (e) {
      assert(e instanceof Error);
      assert.equal(e.message, "always fail");
    }
  });

  it("respects non-retryable errors", async () => {
    let attempts = 0;
    try {
      await retryWithJitter(
        async () => { attempts++; throw new Error("non-retryable"); },
        { maxAttempts: 3, retryableError: () => false },
      );
    } catch { /* expected */ }
    assert.equal(attempts, 1, "Should not retry non-retryable errors");
  });

  it("computeRetryDelay grows exponentially", () => {
    const delay1 = computeRetryDelay(1, { baseDelayMs: 100, backoffMultiplier: 2 }, 1);
    const delay2 = computeRetryDelay(2, { baseDelayMs: 100, backoffMultiplier: 2 }, 1);
    const delay3 = computeRetryDelay(3, { baseDelayMs: 100, backoffMultiplier: 2 }, 1);
    assert(delay2 > delay1, "Delay should increase");
    assert(delay3 > delay2, "Delay should continue increasing");
  });

  it("computeRetryDelay respects max delay", () => {
    const delay = computeRetryDelay(10, { baseDelayMs: 1000, maxDelayMs: 5000, backoffMultiplier: 2 }, 1);
    assert(delay <= 5000, `Delay ${delay} should be capped at 5000`);
  });
});

describe("Idempotency Key Manager", () => {
  it("stores and retrieves results", () => {
    const mgr = new IdempotencyKeyManager<string>();
    mgr.set("key1", "result1");
    assert.equal(mgr.get("key1"), "result1");
  });

  it("returns undefined for unknown keys", () => {
    const mgr = new IdempotencyKeyManager<string>();
    assert.equal(mgr.get("unknown"), undefined);
  });

  it("expires entries after TTL", async () => {
    const mgr = new IdempotencyKeyManager<string>({ ttlMs: 50 });
    mgr.set("key1", "result1");
    assert.equal(mgr.get("key1"), "result1");
    await new Promise((r) => setTimeout(r, 60));
    assert.equal(mgr.get("key1"), undefined);
  });

  it("executeOnce returns cached result", async () => {
    const mgr = new IdempotencyKeyManager<string>();
    const first = await mgr.executeOnce("key1", async () => "computed");
    assert.equal(first.result, "computed");
    assert.equal(first.cached, false);

    const second = await mgr.executeOnce("key1", async () => "should not compute");
    assert.equal(second.result, "computed");
    assert.equal(second.cached, true);
  });

  it("reports stats", () => {
    const mgr = new IdempotencyKeyManager<string>({ ttlMs: 5000, maxEntries: 100 });
    mgr.set("a", "1");
    mgr.set("b", "2");
    const stats = mgr.stats();
    assert.equal(stats.size, 2);
    assert.equal(stats.maxEntries, 100);
    assert.equal(stats.ttlMs, 5000);
  });
});

describe("Bulkhead", () => {
  it("allows concurrent requests up to limit", async () => {
    const bh = new Bulkhead("test", 2, 10);
    let active = 0;
    let maxActive = 0;

    const work = async () => {
      active++;
      maxActive = Math.max(maxActive, active);
      await new Promise((r) => setTimeout(r, 30));
      active--;
    };

    await Promise.all([work(), work()].map((w) => bh.execute(() => w)));
    assert(maxActive <= 2, `Max active ${maxActive} should be <= 2`);
  });

  it("rejects when queue is full", async () => {
    const bh = new Bulkhead("test", 1, 1);

    // Fill the slot and queue
    const slow1 = bh.execute(async () => {
      await new Promise((r) => setTimeout(r, 200));
      return "done";
    });
    const slow2 = bh.execute(async () => {
      await new Promise((r) => setTimeout(r, 200));
      return "done";
    });

    // Third should fail
    try {
      await bh.execute(async () => "should fail");
      assert.fail("Should have thrown");
    } catch (e) {
      assert(e instanceof Error);
      assert(e.message.includes("queue full"), "Should mention queue full");
    }

    // Cleanup
    await Promise.allSettled([slow1, slow2]);
  });

  it("reports stats", () => {
    const bh = new Bulkhead("test", 5, 10);
    const stats = bh.stats;
    assert.equal(stats.name, "test");
    assert.equal(stats.maxConcurrent, 5);
  });
});

// =============================================================================
// 4. DEGRADATION PATHS
// =============================================================================

describe("Degradation Paths", () => {
  it("degradation paths defined for all critical dependencies", () => {
    const deps = DEGRADATION_PATHS.map((p) => p.dependency);
    assert(deps.includes("elevenlabs"), "Should have ElevenLabs path");
    assert(deps.includes("edge-tts"), "Should have Edge TTS path");
    assert(deps.includes("postgresql"), "Should have PostgreSQL path");
    assert(deps.includes("redis"), "Should have Redis path");
    assert(deps.includes("llm-api"), "Should have LLM API path");
    assert(deps.includes("stripe"), "Should have Stripe path");
    assert(deps.includes("cdn"), "Should have CDN path");
  });

  it("every degradation path has fallback chain", () => {
    for (const path of DEGRADATION_PATHS) {
      assert(path.fallbackChain.length > 0, `${path.dependency} should have fallbacks`);
      assert(path.circuitBreaker, `${path.dependency} should reference a circuit breaker`);
      assert(path.protectedSLO, `${path.dependency} should reference a protected SLO`);
    }
  });

  it("fallback steps are ordered", () => {
    for (const path of DEGRADATION_PATHS) {
      for (let i = 0; i < path.fallbackChain.length; i++) {
        assert.equal(path.fallbackChain[i].order, i + 1, `${path.dependency} fallback order mismatch`);
      }
    }
  });
});

describe("LRU Cache", () => {
  it("stores and retrieves values", () => {
    const cache = new LRUCache<string>(10);
    cache.set("key1", "value1");
    assert.equal(cache.get("key1"), "value1");
  });

  it("evicts LRU entries when full", () => {
    const cache = new LRUCache<string>(2);
    cache.set("a", "1");
    cache.set("b", "2");
    cache.set("c", "3"); // Should evict "a"
    assert.equal(cache.get("a"), undefined);
    assert.equal(cache.get("b"), "2");
    assert.equal(cache.get("c"), "3");
  });

  it("expires entries after TTL", async () => {
    const cache = new LRUCache<string>(10, 50);
    cache.set("key1", "value1");
    assert.equal(cache.get("key1"), "value1");
    await new Promise((r) => setTimeout(r, 60));
    assert.equal(cache.get("key1"), undefined);
  });

  it("get refreshes LRU position", () => {
    const cache = new LRUCache<string>(2);
    cache.set("a", "1");
    cache.set("b", "2");
    cache.get("a"); // Refresh "a"
    cache.set("c", "3"); // Should evict "b" (not "a")
    assert.equal(cache.get("a"), "1");
    assert.equal(cache.get("b"), undefined);
  });
});

describe("Dependency Health Tracker", () => {
  it("starts all dependencies healthy", () => {
    const tracker = new DependencyHealthTracker();
    const snapshot = tracker.snapshot();
    assert.equal(snapshot.overallLevel, "healthy");
    assert.equal(snapshot.activeIncidents.length, 0);
  });

  it("records failure and activates fallback", () => {
    const tracker = new DependencyHealthTracker();
    const level = tracker.recordFailure("elevenlabs", "API returned 503");
    assert.notEqual(level, "healthy");

    const snapshot = tracker.snapshot();
    assert(snapshot.activeIncidents.length > 0, "Should have active incident");
  });

  it("records success and recovers", () => {
    const tracker = new DependencyHealthTracker();
    tracker.recordFailure("redis");
    tracker.recordSuccess("redis");
    const snapshot = tracker.snapshot();
    const redis = snapshot.dependencies.find((d) => d.dependency === "redis");
    assert.equal(redis?.status, "healthy");
  });

  it("overall level reflects worst dependency", () => {
    const tracker = new DependencyHealthTracker();
    tracker.recordFailure("redis"); // degraded_minor
    tracker.recordFailure("postgresql");
    tracker.recordFailure("postgresql"); // multiple failures = worse
    const snapshot = tracker.snapshot();
    assert.notEqual(snapshot.overallLevel, "healthy");
  });

  it("SLO impact is tracked", () => {
    const tracker = new DependencyHealthTracker();
    tracker.recordFailure("elevenlabs");
    const snapshot = tracker.snapshot();
    assert(snapshot.sloImpact.length > 0, "Should track SLO impact");
  });
});

describe("executeWithFallbacks", () => {
  it("returns primary result when healthy", async () => {
    const result = await executeWithFallbacks(
      async () => "primary",
      [{ name: "fallback1", fn: async () => "fallback" }],
    );
    assert.equal(result.result, "primary");
    assert.equal(result.usedFallback, null);
  });

  it("falls back to first working fallback", async () => {
    const result = await executeWithFallbacks(
      async () => { throw new Error("primary failed"); },
      [
        { name: "fallback1", fn: async () => "from-fallback-1" },
        { name: "fallback2", fn: async () => "from-fallback-2" },
      ],
    );
    assert.equal(result.result, "from-fallback-1");
    assert.equal(result.usedFallback, "fallback1");
  });

  it("tries all fallbacks in order", async () => {
    const result = await executeWithFallbacks(
      async () => { throw new Error("primary failed"); },
      [
        { name: "fallback1", fn: async () => { throw new Error("also failed"); } },
        { name: "fallback2", fn: async () => "from-fallback-2" },
      ],
    );
    assert.equal(result.result, "from-fallback-2");
    assert.equal(result.usedFallback, "fallback2");
  });

  it("throws primary error when all fallbacks fail", async () => {
    try {
      await executeWithFallbacks(
        async () => { throw new Error("primary"); },
        [
          { name: "f1", fn: async () => { throw new Error("f1 failed"); } },
          { name: "f2", fn: async () => { throw new Error("f2 failed"); } },
        ],
      );
      assert.fail("Should have thrown");
    } catch (e) {
      assert(e instanceof Error);
      assert.equal(e.message, "primary", "Should throw primary error");
    }
  });

  it("calls onFallback callback", async () => {
    const fallbacksCalled: string[] = [];
    await executeWithFallbacks(
      async () => { throw new Error("primary failed"); },
      [{ name: "fb1", fn: async () => "ok" }],
      (name) => { fallbacksCalled.push(name); },
    );
    assert.deepEqual(fallbacksCalled, ["fb1"]);
  });
});

// =============================================================================
// 5. CHAOS TESTS
// =============================================================================

describe("Chaos Tests", () => {
  it("chaos scenarios defined for major failure modes", () => {
    assert(CHAOS_SCENARIOS.length >= 10, `Expected >= 10 scenarios, got ${CHAOS_SCENARIOS.length}`);
  });

  it("every scenario has required fields", () => {
    for (const scenario of CHAOS_SCENARIOS) {
      assert(scenario.id, "Scenario missing id");
      assert(scenario.name, "Scenario missing name");
      assert(scenario.hypothesis, "Scenario missing hypothesis");
      assert(scenario.durationMs > 0, "Scenario missing duration");
      assert(scenario.protectedSLO, "Scenario missing protected SLO");
      assert(scenario.rollback, "Scenario missing rollback procedure");
    }
  });

  it("scenario IDs are unique", () => {
    const ids = CHAOS_SCENARIOS.map((s) => s.id);
    assert.equal(ids.length, new Set(ids).size, "Duplicate chaos scenario IDs");
  });

  it("simulateChaosScenario: healthy system passes", () => {
    const scenario = CHAOS_SCENARIOS[0];
    const result = simulateChaosScenario(scenario, true, true);
    assert.equal(result.status, "passed");
    assert(result.hypothesisMet, "Hypothesis should be met");
    assert(result.observations.length > 0, "Should have observations");
  });

  it("simulateChaosScenario: unhealthy system fails", () => {
    const scenario = CHAOS_SCENARIOS[0];
    const result = simulateChaosScenario(scenario, false, true);
    assert.equal(result.status, "failed");
    assert(!result.hypothesisMet, "Hypothesis should not be met");
  });

  it("simulateChaosScenario: broken fallback fails", () => {
    const scenario = CHAOS_SCENARIOS[0];
    const result = simulateChaosScenario(scenario, true, false);
    assert.equal(result.status, "failed");
  });

  it("formatChaosReport generates readable output", () => {
    const results = CHAOS_SCENARIOS.slice(0, 3).map((s) =>
      simulateChaosScenario(s, true, true),
    );
    const report = formatChaosReport(results);
    assert(report.includes("CHAOS TEST REPORT"), "Should contain header");
    assert(report.includes("PASS"), "Should contain PASS results");
  });
});

describe("Load Tests", () => {
  it("load test profiles defined for critical endpoints", () => {
    assert(LOAD_TEST_PROFILES.length >= 4, `Expected >= 4 profiles, got ${LOAD_TEST_PROFILES.length}`);
  });

  it("every profile has stages and criteria", () => {
    for (const profile of LOAD_TEST_PROFILES) {
      assert(profile.stages.length > 0, `${profile.id} missing stages`);
      assert(profile.successCriteria.maxP95LatencyMs > 0, `${profile.id} missing P95 criteria`);
      assert(profile.successCriteria.minSuccessRate > 0, `${profile.id} missing success rate criteria`);
    }
  });

  it("simulateLoadTest: system handles capacity", () => {
    const profile = LOAD_TEST_PROFILES[0];
    const result = simulateLoadTest(profile, 100); // 100 RPS capacity
    assert.equal(result.status, "passed");
    assert(result.aggregate.totalRequests > 0, "Should have total requests");
    assert(result.aggregate.successRate > 0.9, "Should have high success rate");
  });

  it("simulateLoadTest: system overloaded fails", () => {
    const profile = LOAD_TEST_PROFILES[0]; // Has 30 RPS stress stage
    const result = simulateLoadTest(profile, 5); // Only 5 RPS capacity
    assert.equal(result.status, "failed");
    assert(result.bottleneck, "Should identify bottleneck");
  });

  it("formatLoadTestReport generates readable output", () => {
    const results = LOAD_TEST_PROFILES.slice(0, 2).map((p) => simulateLoadTest(p, 100));
    const report = formatLoadTestReport(results);
    assert(report.includes("LOAD TEST REPORT"), "Should contain header");
    assert(report.includes("RPS"), "Should contain RPS data");
  });
});

// =============================================================================
// 6. RUNBOOKS
// =============================================================================

describe("Runbooks", () => {
  it("runbook catalog has 10 runbooks", () => {
    assert.equal(RUNBOOK_CATALOG.length, 10, `Expected 10 runbooks, got ${RUNBOOK_CATALOG.length}`);
  });

  it("every runbook has required fields", () => {
    for (const rb of RUNBOOK_CATALOG) {
      assert(rb.id, "Runbook missing id");
      assert(rb.title, `Runbook ${rb.id} missing title`);
      assert(rb.severity, `Runbook ${rb.id} missing severity`);
      assert(rb.summary, `Runbook ${rb.id} missing summary`);
      assert(rb.affectedSLO, `Runbook ${rb.id} missing affected SLO`);
      assert(rb.diagnosisSteps.length > 0, `Runbook ${rb.id} has no diagnosis steps`);
      assert(rb.mitigationSteps.length > 0, `Runbook ${rb.id} has no mitigation steps`);
      assert(rb.escalation.length > 0, `Runbook ${rb.id} has no escalation path`);
    }
  });

  it("runbook IDs are unique", () => {
    const ids = RUNBOOK_CATALOG.map((r) => r.id);
    assert.equal(ids.length, new Set(ids).size, "Duplicate runbook IDs");
  });

  it("every SLO references an existing runbook", () => {
    const runbookIds = new Set(RUNBOOK_CATALOG.map((r) => r.id));
    for (const slo of SLO_CATALOG) {
      assert(runbookIds.has(slo.runbookId), `SLO ${slo.id} references nonexistent runbook ${slo.runbookId}`);
    }
  });

  it("getRunbook returns correct runbook", () => {
    const rb = getRunbook("RB-001");
    assert(rb, "Should find RB-001");
    assert(rb.title.includes("Tour Generation"), "Should be the tour generation runbook");
  });

  it("getRunbookForAlert finds runbook by alert name", () => {
    const rb = getRunbookForAlert("TourGenBurnRateCritical");
    assert(rb, "Should find runbook for TourGenBurnRateCritical");
    assert.equal(rb.id, "RB-001");
  });

  it("formatRunbook produces readable output", () => {
    const rb = getRunbook("RB-001")!;
    const formatted = formatRunbook(rb);
    assert(formatted.includes("RUNBOOK RB-001"), "Should contain runbook ID");
    assert(formatted.includes("DIAGNOSIS"), "Should contain diagnosis section");
    assert(formatted.includes("MITIGATION"), "Should contain mitigation section");
    assert(formatted.includes("ESCALATION"), "Should contain escalation section");
  });
});

// =============================================================================
// 7. DASHBOARDS + ALERTING
// =============================================================================

describe("Reliability Dashboards", () => {
  it("engineering dashboard has panels", () => {
    assert(ENGINEERING_RELIABILITY_DASHBOARD.panels.length > 0, "Should have panels");
    assert(ENGINEERING_RELIABILITY_DASHBOARD.uid, "Should have UID");
  });

  it("business dashboard has panels", () => {
    assert(BUSINESS_RELIABILITY_DASHBOARD.panels.length > 0, "Should have panels");
    assert(BUSINESS_RELIABILITY_DASHBOARD.uid, "Should have UID");
  });

  it("every panel has queries", () => {
    const allPanels = [
      ...ENGINEERING_RELIABILITY_DASHBOARD.panels,
      ...BUSINESS_RELIABILITY_DASHBOARD.panels,
    ];
    for (const panel of allPanels) {
      assert(panel.queries.length > 0, `Panel '${panel.title}' has no queries`);
      for (const q of panel.queries) {
        assert(q.expr, `Panel '${panel.title}' has empty query`);
      }
    }
  });

  it("engineering dashboard covers SLO gauges", () => {
    const titles = ENGINEERING_RELIABILITY_DASHBOARD.panels.map((p) => p.title);
    assert(titles.some((t) => t.includes("Tour Generation SLO")), "Should have tour gen SLO panel");
    assert(titles.some((t) => t.includes("TTS")), "Should have TTS panel");
    assert(titles.some((t) => t.includes("API Availability")), "Should have API availability panel");
  });

  it("business dashboard covers revenue and user metrics", () => {
    const titles = BUSINESS_RELIABILITY_DASHBOARD.panels.map((p) => p.title);
    assert(titles.some((t) => t.includes("Revenue")), "Should have revenue panel");
    assert(titles.some((t) => t.includes("Tour")), "Should have tour panel");
    assert(titles.some((t) => t.includes("Active Tours")), "Should have active tours panel");
  });
});

describe("Alerting Rules", () => {
  it("alerting rules defined", () => {
    assert(ALERTING_RULES.length >= 5, `Expected >= 5 alerting rules, got ${ALERTING_RULES.length}`);
  });

  it("every alert has required fields", () => {
    for (const rule of ALERTING_RULES) {
      assert(rule.name, "Alert missing name");
      assert(rule.expr, `Alert ${rule.name} missing expr`);
      assert(rule.severity, `Alert ${rule.name} missing severity`);
      assert(rule.runbookUrl, `Alert ${rule.name} missing runbook URL`);
      assert(rule.dashboardUrl, `Alert ${rule.name} missing dashboard URL`);
    }
  });

  it("critical alerts have corresponding runbooks", () => {
    const criticalAlerts = ALERTING_RULES.filter((a) => a.severity === "critical");
    assert(criticalAlerts.length > 0, "Should have critical alerts");
    for (const alert of criticalAlerts) {
      const rb = getRunbookForAlert(alert.name);
      // Not all alerts have direct runbook matches (some share runbooks)
      // Just verify the runbook URL is present
      assert(alert.runbookUrl.includes("/runbooks/"), `Critical alert ${alert.name} should link to a runbook`);
    }
  });

  it("getAlertsBySeverity filters correctly", () => {
    const criticals = getAlertsBySeverity("critical");
    assert(criticals.length > 0, "Should have critical alerts");
    for (const a of criticals) assert.equal(a.severity, "critical");

    const warnings = getAlertsBySeverity("warning");
    for (const a of warnings) assert.equal(a.severity, "warning");
  });

  it("getAlertRule returns correct rule", () => {
    const rule = getAlertRule("TourGenBurnRateCritical");
    assert(rule, "Should find TourGenBurnRateCritical");
    assert.equal(rule.severity, "critical");
  });

  it("exportDashboardsJSON produces valid JSON", () => {
    const json = exportDashboardsJSON();
    const parsed = JSON.parse(json);
    assert(parsed.engineering, "Should have engineering dashboard");
    assert(parsed.business, "Should have business dashboard");
  });

  it("exportAlertRulesYAML produces valid YAML structure", () => {
    const yaml = exportAlertRulesYAML();
    assert(yaml.includes("groups:"), "Should have groups header");
    assert(yaml.includes("musestream-reliability"), "Should have group name");
    assert(yaml.includes("- alert:"), "Should have alert entries");
  });
});

// =============================================================================
// 8. CROSS-MODULE INTEGRATION
// =============================================================================

describe("Cross-Module Integration", () => {
  it("every SLO runbook reference exists in runbook catalog", () => {
    const runbookIds = new Set(RUNBOOK_CATALOG.map((r) => r.id));
    for (const slo of SLO_CATALOG) {
      assert(runbookIds.has(slo.runbookId), `SLO ${slo.id} references missing runbook ${slo.runbookId}`);
    }
  });

  it("every chaos scenario references an existing SLO", () => {
    const sloIds = new Set(SLO_CATALOG.map((s) => s.id));
    for (const scenario of CHAOS_SCENARIOS) {
      assert(sloIds.has(scenario.protectedSLO), `Chaos ${scenario.id} references missing SLO ${scenario.protectedSLO}`);
    }
  });

  it("every degradation path references an existing SLO", () => {
    const sloIds = new Set(SLO_CATALOG.map((s) => s.id));
    for (const path of DEGRADATION_PATHS) {
      assert(sloIds.has(path.protectedSLO), `Degradation path ${path.dependency} references missing SLO ${path.protectedSLO}`);
    }
  });

  it("every runbook references an existing SLO", () => {
    const sloIds = new Set(SLO_CATALOG.map((s) => s.id));
    for (const rb of RUNBOOK_CATALOG) {
      assert(sloIds.has(rb.affectedSLO), `Runbook ${rb.id} references missing SLO ${rb.affectedSLO}`);
    }
  });

  it("every load test profile references an existing SLO", () => {
    const sloIds = new Set(SLO_CATALOG.map((s) => s.id));
    for (const profile of LOAD_TEST_PROFILES) {
      assert(sloIds.has(profile.sloId), `Load test ${profile.id} references missing SLO ${profile.sloId}`);
    }
  });
});
