/**
 * =============================================================================
 * CHAOS TESTS — Load tests + dependency failure simulations
 * =============================================================================
 *
 * Two categories of tests:
 *
 *   LOAD TESTS       — Simulate traffic at various levels to find breaking points
 *   CHAOS SCENARIOS   — Inject failures into dependencies and verify degradation
 *
 * Chaos scenarios follow the Principles of Chaos Engineering:
 *   1. Define steady state (SLIs in normal range)
 *   2. Hypothesize that steady state continues during failure
 *   3. Inject real-world failure
 *   4. Observe: did the system degrade gracefully?
 *   5. Measure: what was the user impact?
 *
 * These tests are designed to run in staging environments. They produce
 * structured reports that feed into the SLO review process.
 *
 * =============================================================================
 */

// =============================================================================
// TYPES
// =============================================================================

export type ChaosAction =
  | "kill_dependency"
  | "inject_latency"
  | "corrupt_response"
  | "exhaust_connections"
  | "spike_traffic"
  | "drop_packets"
  | "clock_skew"
  | "disk_full";

export type TestStatus = "pending" | "running" | "passed" | "failed" | "skipped";

export interface ChaosScenario {
  /** Unique ID */
  id: string;
  /** Human-readable name */
  name: string;
  /** What we're testing */
  description: string;
  /** Which dependency is affected */
  targetDependency: string;
  /** Type of failure injected */
  action: ChaosAction;
  /** Action parameters */
  params: Record<string, number | string | boolean>;
  /** Steady-state hypothesis (what should remain true during chaos) */
  hypothesis: string;
  /** How long the chaos injection lasts */
  durationMs: number;
  /** SLO that should still be met */
  protectedSLO: string;
  /** Expected degradation level */
  expectedDegradation: string;
  /** Rollback procedure if chaos escapes */
  rollback: string;
  /** Prerequisites */
  prerequisites: string[];
  /** Severity if this test fails */
  failureSeverity: "critical" | "high" | "medium";
}

export interface ChaosTestResult {
  scenarioId: string;
  status: TestStatus;
  startTime: number;
  endTime: number;
  durationMs: number;
  hypothesis: string;
  hypothesisMet: boolean;
  observations: ChaosObservation[];
  sloImpact: { sloId: string; sliDuringChaos: number; sloTarget: number; met: boolean }[];
  fallbackActivated: string | null;
  userImpact: string;
  recoveryTimeMs: number;
  notes: string;
}

export interface ChaosObservation {
  timestamp: number;
  metric: string;
  value: number;
  expected: string;
  actual: string;
  healthy: boolean;
}

export interface LoadTestProfile {
  /** Unique ID */
  id: string;
  /** Name */
  name: string;
  /** Description */
  description: string;
  /** Target endpoint */
  endpoint: string;
  /** HTTP method */
  method: "GET" | "POST" | "PUT" | "DELETE";
  /** Request body template */
  bodyTemplate?: Record<string, unknown>;
  /** Stages of load */
  stages: LoadStage[];
  /** Success criteria */
  successCriteria: LoadSuccessCriteria;
  /** Associated SLO */
  sloId: string;
}

export interface LoadStage {
  /** Duration of this stage in seconds */
  durationSeconds: number;
  /** Target requests per second */
  targetRPS: number;
  /** Description */
  label: string;
}

export interface LoadSuccessCriteria {
  /** Max P95 latency in ms */
  maxP95LatencyMs: number;
  /** Max P99 latency in ms */
  maxP99LatencyMs: number;
  /** Min success rate */
  minSuccessRate: number;
  /** Max error rate (5xx) */
  maxErrorRate: number;
}

export interface LoadTestResult {
  profileId: string;
  status: TestStatus;
  startTime: number;
  endTime: number;
  stages: LoadStageResult[];
  aggregate: {
    totalRequests: number;
    successfulRequests: number;
    failedRequests: number;
    successRate: number;
    p50LatencyMs: number;
    p95LatencyMs: number;
    p99LatencyMs: number;
    maxLatencyMs: number;
    avgRPS: number;
    peakRPS: number;
  };
  criteriaMet: boolean;
  bottleneck: string | null;
}

export interface LoadStageResult {
  label: string;
  targetRPS: number;
  actualRPS: number;
  p95LatencyMs: number;
  errorRate: number;
  passed: boolean;
}

// =============================================================================
// CHAOS SCENARIOS
// =============================================================================

export const CHAOS_SCENARIOS: ChaosScenario[] = [
  // ── TTS Provider Failures ────────────────────────────────────────
  {
    id: "chaos-001",
    name: "ElevenLabs Complete Outage",
    description: "Simulate ElevenLabs API returning 503 for all requests. Verify TTS falls back to Edge TTS seamlessly.",
    targetDependency: "elevenlabs",
    action: "kill_dependency",
    params: { errorCode: 503, affectAllRequests: true },
    hypothesis: "TTS success rate remains above 99.9% as requests fall back to Edge TTS. P95 latency increases by <500ms.",
    durationMs: 300_000, // 5 min
    protectedSLO: "slo-tts-success",
    expectedDegradation: "degraded_minor",
    rollback: "Remove ElevenLabs failure injection. Circuit breaker will auto-recover.",
    prerequisites: ["Edge TTS healthy", "TTS cache warm"],
    failureSeverity: "high",
  },

  {
    id: "chaos-002",
    name: "All TTS Providers Down",
    description: "Kill both ElevenLabs and Edge TTS. Verify system falls back to cached audio, then text-only mode.",
    targetDependency: "all-tts",
    action: "kill_dependency",
    params: { errorCode: 503, targets: "elevenlabs,edge-tts" },
    hypothesis: "Cached tours continue to play audio. New tours degrade to text-only mode. No 5xx errors returned to clients.",
    durationMs: 180_000,
    protectedSLO: "slo-tts-success",
    expectedDegradation: "degraded_major",
    rollback: "Remove all TTS failure injections. Circuit breakers auto-recover in <60s.",
    prerequisites: ["TTS cache has entries for test museum"],
    failureSeverity: "critical",
  },

  // ── Database Failures ────────────────────────────────────────────
  {
    id: "chaos-003",
    name: "Database Latency Spike",
    description: "Inject 2-second latency into all PostgreSQL queries. Verify read replica routing activates.",
    targetDependency: "postgresql",
    action: "inject_latency",
    params: { latencyMs: 2000, jitterMs: 500 },
    hypothesis: "API P95 latency increases but stays under 5s. Read requests route to replica. No data inconsistency.",
    durationMs: 300_000,
    protectedSLO: "slo-api-availability",
    expectedDegradation: "degraded_minor",
    rollback: "Remove latency injection from DB proxy.",
    prerequisites: ["Read replica healthy and synced"],
    failureSeverity: "critical",
  },

  {
    id: "chaos-004",
    name: "Database Connection Pool Exhaustion",
    description: "Exhaust DB connection pool by holding connections. Verify queuing and graceful errors.",
    targetDependency: "postgresql",
    action: "exhaust_connections",
    params: { holdConnections: 50, holdDurationMs: 60_000 },
    hypothesis: "New requests queue briefly then get served. Error rate stays below 1%. No connection leaks after recovery.",
    durationMs: 120_000,
    protectedSLO: "slo-api-availability",
    expectedDegradation: "degraded_major",
    rollback: "Release held connections. Pool recovers automatically.",
    prerequisites: ["Connection pool monitoring active"],
    failureSeverity: "critical",
  },

  // ── Cache Failures ───────────────────────────────────────────────
  {
    id: "chaos-005",
    name: "Redis Complete Outage",
    description: "Kill Redis connection. Verify in-memory fallback activates for TTS cache and session store.",
    targetDependency: "redis",
    action: "kill_dependency",
    params: { errorCode: "ECONNREFUSED" },
    hypothesis: "TTS requests succeed via in-memory cache or direct provider calls. Session restore degrades gracefully. Rate limiting falls back to in-process tracking.",
    durationMs: 300_000,
    protectedSLO: "slo-session-restore",
    expectedDegradation: "degraded_minor",
    rollback: "Restore Redis connection. Cache warms up automatically.",
    prerequisites: ["In-memory LRU cache enabled"],
    failureSeverity: "high",
  },

  {
    id: "chaos-006",
    name: "Redis Latency Spike",
    description: "Inject 500ms latency into Redis operations. Verify timeout handling and bypass logic.",
    targetDependency: "redis",
    action: "inject_latency",
    params: { latencyMs: 500, jitterMs: 200 },
    hypothesis: "Redis timeouts trigger cache bypass. Overall API latency increases by <200ms average. No hung requests.",
    durationMs: 180_000,
    protectedSLO: "slo-tts-latency",
    expectedDegradation: "degraded_minor",
    rollback: "Remove Redis latency injection.",
    prerequisites: [],
    failureSeverity: "medium",
  },

  // ── LLM API Failures ─────────────────────────────────────────────
  {
    id: "chaos-007",
    name: "OpenAI API Rate Limited",
    description: "Simulate OpenAI 429 (rate limited) responses. Verify retry with backoff and cached tour fallback.",
    targetDependency: "llm-api",
    action: "corrupt_response",
    params: { statusCode: 429, retryAfter: 30 },
    hypothesis: "Tour generation retries with jitter. Cached tours served for repeat requests. New tours queued for retry. No error shown to user.",
    durationMs: 300_000,
    protectedSLO: "slo-tour-gen-success",
    expectedDegradation: "degraded_minor",
    rollback: "Remove LLM failure injection. Retry queue drains automatically.",
    prerequisites: ["Tour cache has entries for test museums"],
    failureSeverity: "high",
  },

  {
    id: "chaos-008",
    name: "OpenAI Complete Outage",
    description: "Simulate OpenAI returning 500 for all requests. Verify template tour fallback.",
    targetDependency: "llm-api",
    action: "kill_dependency",
    params: { errorCode: 500 },
    hypothesis: "Circuit breaker opens within 3 failures. Cached tours served. Template tours used for new museums. Users see 'tour preparing' message, not errors.",
    durationMs: 300_000,
    protectedSLO: "slo-tour-gen-success",
    expectedDegradation: "degraded_major",
    rollback: "Remove LLM failure injection. Circuit breaker auto-recovers.",
    prerequisites: ["Template tours deployed"],
    failureSeverity: "critical",
  },

  // ── Traffic Spikes ───────────────────────────────────────────────
  {
    id: "chaos-009",
    name: "Museum Opening Traffic Spike (10x)",
    description: "Simulate 10x normal traffic to a single museum (viral social media post scenario).",
    targetDependency: "api-server",
    action: "spike_traffic",
    params: { multiplier: 10, targetMuseum: "test-museum-001", durationMs: 300_000 },
    hypothesis: "Rate limiting kicks in for non-authenticated users. Authenticated users see <2x latency increase. No OOM kills. Autoscaling triggers within 2 minutes.",
    durationMs: 300_000,
    protectedSLO: "slo-api-availability",
    expectedDegradation: "degraded_minor",
    rollback: "Stop traffic generator.",
    prerequisites: ["Rate limiting enabled", "Autoscaling configured"],
    failureSeverity: "high",
  },

  // ── Cascading Failure ────────────────────────────────────────────
  {
    id: "chaos-010",
    name: "Cascading Failure: Redis + LLM down",
    description: "Simulate Redis and LLM failing simultaneously. Verify system still serves cached tours with text-only TTS.",
    targetDependency: "multi",
    action: "kill_dependency",
    params: { targets: "redis,llm-api" },
    hypothesis: "In-memory cache covers TTS. DB serves tour data directly. Text-only mode for uncached audio. No cascading 5xx spiral.",
    durationMs: 180_000,
    protectedSLO: "slo-api-availability",
    expectedDegradation: "degraded_major",
    rollback: "Restore Redis and LLM connections. System self-heals.",
    prerequisites: ["In-memory LRU enabled", "Text-only mode tested"],
    failureSeverity: "critical",
  },

  // ── Billing Failure ──────────────────────────────────────────────
  {
    id: "chaos-011",
    name: "Stripe Webhook Delivery Failure",
    description: "Simulate Stripe webhooks failing verification. Verify dead-letter queue and no billing state corruption.",
    targetDependency: "stripe",
    action: "corrupt_response",
    params: { corruptSignature: true },
    hypothesis: "Invalid webhooks rejected. Legitimate webhooks replayed from dead-letter queue. No double charges. Billing state consistent.",
    durationMs: 300_000,
    protectedSLO: "slo-billing-webhook",
    expectedDegradation: "degraded_minor",
    rollback: "Restore webhook signature verification.",
    prerequisites: ["Dead-letter queue enabled"],
    failureSeverity: "critical",
  },

  // ── Network Partition ────────────────────────────────────────────
  {
    id: "chaos-012",
    name: "Network Partition: CDN Unreachable",
    description: "Simulate CDN being unreachable. Verify origin fallback for audio assets.",
    targetDependency: "cdn",
    action: "drop_packets",
    params: { dropRate: 1.0 },
    hypothesis: "Audio requests fall back to origin. Latency increases but audio still plays. Stale-while-revalidate serves cached content.",
    durationMs: 180_000,
    protectedSLO: "slo-tts-success",
    expectedDegradation: "degraded_minor",
    rollback: "Restore CDN connectivity.",
    prerequisites: ["Origin has audio files"],
    failureSeverity: "medium",
  },
];

// =============================================================================
// LOAD TEST PROFILES
// =============================================================================

export const LOAD_TEST_PROFILES: LoadTestProfile[] = [
  {
    id: "load-tour-gen",
    name: "Tour Generation Under Load",
    description: "Test tour generation pipeline at increasing request rates",
    endpoint: "/api/tour/generate",
    method: "POST",
    bodyTemplate: { museumId: "{{museumId}}", language: "en", stops: 5 },
    stages: [
      { durationSeconds: 60, targetRPS: 2, label: "Warm-up (2 RPS)" },
      { durationSeconds: 120, targetRPS: 5, label: "Normal load (5 RPS)" },
      { durationSeconds: 120, targetRPS: 15, label: "Peak load (15 RPS)" },
      { durationSeconds: 60, targetRPS: 30, label: "Stress (30 RPS)" },
      { durationSeconds: 60, targetRPS: 5, label: "Cool-down (5 RPS)" },
    ],
    successCriteria: {
      maxP95LatencyMs: 15_000,
      maxP99LatencyMs: 25_000,
      minSuccessRate: 0.995,
      maxErrorRate: 0.005,
    },
    sloId: "slo-tour-gen-success",
  },

  {
    id: "load-tts",
    name: "TTS Synthesis Under Load",
    description: "Test TTS endpoint at various request rates (mix of cache hits and misses)",
    endpoint: "/api/voice/tts",
    method: "POST",
    bodyTemplate: { text: "{{text}}", language: "en", voiceId: "default" },
    stages: [
      { durationSeconds: 60, targetRPS: 10, label: "Warm-up (10 RPS)" },
      { durationSeconds: 120, targetRPS: 50, label: "Normal load (50 RPS)" },
      { durationSeconds: 120, targetRPS: 150, label: "Peak load (150 RPS)" },
      { durationSeconds: 60, targetRPS: 300, label: "Stress (300 RPS)" },
      { durationSeconds: 60, targetRPS: 50, label: "Cool-down (50 RPS)" },
    ],
    successCriteria: {
      maxP95LatencyMs: 3_000,
      maxP99LatencyMs: 5_000,
      minSuccessRate: 0.999,
      maxErrorRate: 0.001,
    },
    sloId: "slo-tts-success",
  },

  {
    id: "load-session-restore",
    name: "Session Restore Under Load",
    description: "Test session restore at scale (simulates museum rush hour)",
    endpoint: "/api/session/restore",
    method: "POST",
    bodyTemplate: { sessionId: "{{sessionId}}" },
    stages: [
      { durationSeconds: 30, targetRPS: 20, label: "Warm-up (20 RPS)" },
      { durationSeconds: 120, targetRPS: 100, label: "Normal load (100 RPS)" },
      { durationSeconds: 120, targetRPS: 500, label: "Peak (500 RPS)" },
      { durationSeconds: 30, targetRPS: 100, label: "Cool-down (100 RPS)" },
    ],
    successCriteria: {
      maxP95LatencyMs: 500,
      maxP99LatencyMs: 1_000,
      minSuccessRate: 0.999,
      maxErrorRate: 0.001,
    },
    sloId: "slo-session-restore",
  },

  {
    id: "load-group-sync",
    name: "Group Tour Sync Under Load",
    description: "Test group sync with many concurrent groups and members",
    endpoint: "/api/group/sync",
    method: "POST",
    bodyTemplate: { groupId: "{{groupId}}", action: "navigate", stopIndex: 3 },
    stages: [
      { durationSeconds: 30, targetRPS: 10, label: "Warm-up" },
      { durationSeconds: 120, targetRPS: 50, label: "Normal (50 groups)" },
      { durationSeconds: 120, targetRPS: 200, label: "Peak (200 groups)" },
      { durationSeconds: 30, targetRPS: 50, label: "Cool-down" },
    ],
    successCriteria: {
      maxP95LatencyMs: 2_000,
      maxP99LatencyMs: 5_000,
      minSuccessRate: 0.995,
      maxErrorRate: 0.005,
    },
    sloId: "slo-group-sync",
  },
];

// =============================================================================
// CHAOS TEST RUNNER (Simulation Engine)
// =============================================================================

/**
 * Simulate a chaos scenario (for testing the test framework itself).
 * In production, this would inject real failures via a chaos agent.
 */
export function simulateChaosScenario(
  scenario: ChaosScenario,
  systemHealthy: boolean,
  fallbackWorking: boolean,
): ChaosTestResult {
  const start = Date.now();
  const hypothesisMet = systemHealthy && fallbackWorking;

  const observations: ChaosObservation[] = [
    {
      timestamp: start,
      metric: "circuit_breaker_state",
      value: 1,
      expected: "open after failures",
      actual: systemHealthy ? "opened correctly" : "stuck closed",
      healthy: systemHealthy,
    },
    {
      timestamp: start + 1000,
      metric: "fallback_activated",
      value: fallbackWorking ? 1 : 0,
      expected: "fallback activated",
      actual: fallbackWorking ? "fallback active" : "fallback failed",
      healthy: fallbackWorking,
    },
    {
      timestamp: start + 5000,
      metric: "error_rate",
      value: hypothesisMet ? 0.001 : 0.15,
      expected: "< 0.005",
      actual: hypothesisMet ? "0.001" : "0.15",
      healthy: hypothesisMet,
    },
  ];

  return {
    scenarioId: scenario.id,
    status: hypothesisMet ? "passed" : "failed",
    startTime: start,
    endTime: start + scenario.durationMs,
    durationMs: scenario.durationMs,
    hypothesis: scenario.hypothesis,
    hypothesisMet,
    observations,
    sloImpact: [
      {
        sloId: scenario.protectedSLO,
        sliDuringChaos: hypothesisMet ? 0.999 : 0.85,
        sloTarget: 0.995,
        met: hypothesisMet,
      },
    ],
    fallbackActivated: fallbackWorking ? scenario.expectedDegradation : null,
    userImpact: hypothesisMet ? "Minimal — fallback activated transparently" : "Significant — errors returned to users",
    recoveryTimeMs: hypothesisMet ? 15_000 : 120_000,
    notes: hypothesisMet
      ? `Chaos scenario '${scenario.name}' passed. System degraded gracefully.`
      : `Chaos scenario '${scenario.name}' FAILED. Investigate fallback chain.`,
  };
}

/**
 * Simulate a load test (for testing the framework).
 * In production, this would use k6 or artillery.
 */
export function simulateLoadTest(
  profile: LoadTestProfile,
  systemCapacity: number, // max RPS the system can handle
): LoadTestResult {
  const start = Date.now();
  const stages: LoadStageResult[] = profile.stages.map((stage) => {
    const overloaded = stage.targetRPS > systemCapacity;
    const actualRPS = overloaded ? systemCapacity : stage.targetRPS;
    const p95 = overloaded
      ? profile.successCriteria.maxP95LatencyMs * (stage.targetRPS / systemCapacity)
      : profile.successCriteria.maxP95LatencyMs * 0.5;
    const errorRate = overloaded ? Math.min(0.3, (stage.targetRPS - systemCapacity) / stage.targetRPS) : 0.001;

    return {
      label: stage.label,
      targetRPS: stage.targetRPS,
      actualRPS,
      p95LatencyMs: Math.round(p95),
      errorRate: Math.round(errorRate * 1000) / 1000,
      passed: p95 <= profile.successCriteria.maxP95LatencyMs && errorRate <= profile.successCriteria.maxErrorRate,
    };
  });

  const totalRequests = profile.stages.reduce(
    (sum, stage) => sum + stage.targetRPS * stage.durationSeconds,
    0,
  );
  const avgErrorRate = stages.reduce((sum, s) => sum + s.errorRate, 0) / stages.length;
  const maxP95 = Math.max(...stages.map((s) => s.p95LatencyMs));

  const criteriaMet =
    maxP95 <= profile.successCriteria.maxP95LatencyMs &&
    avgErrorRate <= profile.successCriteria.maxErrorRate;

  const peakStage = stages.reduce((max, s) => (s.targetRPS > max.targetRPS ? s : max), stages[0]);
  const bottleneck = !peakStage.passed ? `Bottleneck at ${peakStage.targetRPS} RPS — ${peakStage.label}` : null;

  return {
    profileId: profile.id,
    status: criteriaMet ? "passed" : "failed",
    startTime: start,
    endTime: start + profile.stages.reduce((sum, s) => sum + s.durationSeconds * 1000, 0),
    stages,
    aggregate: {
      totalRequests,
      successfulRequests: Math.round(totalRequests * (1 - avgErrorRate)),
      failedRequests: Math.round(totalRequests * avgErrorRate),
      successRate: 1 - avgErrorRate,
      p50LatencyMs: Math.round(maxP95 * 0.3),
      p95LatencyMs: maxP95,
      p99LatencyMs: Math.round(maxP95 * 1.5),
      maxLatencyMs: Math.round(maxP95 * 3),
      avgRPS: Math.round(totalRequests / profile.stages.reduce((sum, s) => sum + s.durationSeconds, 0)),
      peakRPS: peakStage.actualRPS,
    },
    criteriaMet,
    bottleneck,
  };
}

// =============================================================================
// REPORT GENERATION
// =============================================================================

/** Format chaos test results into a readable report */
export function formatChaosReport(results: ChaosTestResult[]): string {
  const lines: string[] = [];
  lines.push("═══════════════════════════════════════════════════════════════════");
  lines.push("  CHAOS TEST REPORT");
  lines.push("═══════════════════════════════════════════════════════════════════");
  lines.push("");

  const passed = results.filter((r) => r.status === "passed").length;
  const failed = results.filter((r) => r.status === "failed").length;
  lines.push(`  RESULTS: ${passed} passed, ${failed} failed, ${results.length} total`);
  lines.push("");

  for (const result of results) {
    const scenario = CHAOS_SCENARIOS.find((s) => s.id === result.scenarioId);
    const status = result.status === "passed" ? "PASS" : "FAIL";
    const icon = result.status === "passed" ? "  " : "* ";

    lines.push(`${icon}[${status}] ${scenario?.name || result.scenarioId}`);
    lines.push(`         Hypothesis: ${result.hypothesisMet ? "CONFIRMED" : "VIOLATED"}`);
    lines.push(`         Recovery: ${result.recoveryTimeMs}ms`);
    lines.push(`         Impact: ${result.userImpact}`);

    for (const slo of result.sloImpact) {
      lines.push(`         SLO ${slo.sloId}: ${(slo.sliDuringChaos * 100).toFixed(1)}% (target: ${(slo.sloTarget * 100).toFixed(1)}%) → ${slo.met ? "MET" : "MISSED"}`);
    }
    lines.push("");
  }

  lines.push("═══════════════════════════════════════════════════════════════════");
  return lines.join("\n");
}

/** Format load test results into a readable report */
export function formatLoadTestReport(results: LoadTestResult[]): string {
  const lines: string[] = [];
  lines.push("═══════════════════════════════════════════════════════════════════");
  lines.push("  LOAD TEST REPORT");
  lines.push("═══════════════════════════════════════════════════════════════════");
  lines.push("");

  for (const result of results) {
    const profile = LOAD_TEST_PROFILES.find((p) => p.id === result.profileId);
    const status = result.criteriaMet ? "PASS" : "FAIL";

    lines.push(`  [${status}] ${profile?.name || result.profileId}`);
    lines.push(`         Total Requests: ${result.aggregate.totalRequests.toLocaleString()}`);
    lines.push(`         Success Rate: ${(result.aggregate.successRate * 100).toFixed(2)}%`);
    lines.push(`         P50: ${result.aggregate.p50LatencyMs}ms  P95: ${result.aggregate.p95LatencyMs}ms  P99: ${result.aggregate.p99LatencyMs}ms`);
    lines.push(`         Peak RPS: ${result.aggregate.peakRPS}`);
    if (result.bottleneck) {
      lines.push(`         Bottleneck: ${result.bottleneck}`);
    }
    lines.push("");

    for (const stage of result.stages) {
      const stageStatus = stage.passed ? " OK " : "WARN";
      lines.push(`         [${stageStatus}] ${stage.label} — ${stage.actualRPS} RPS, P95: ${stage.p95LatencyMs}ms, Err: ${(stage.errorRate * 100).toFixed(1)}%`);
    }
    lines.push("");
  }

  lines.push("═══════════════════════════════════════════════════════════════════");
  return lines.join("\n");
}
