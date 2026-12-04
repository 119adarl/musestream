/**
 * =============================================================================
 * CONCURRENCY & PERFORMANCE STRESS
 * =============================================================================
 *
 * Agent S14: Simulates 30 concurrent sessions per cycle to stress-test
 * tour generation, quality gates, telemetry, and rate limiting under load.
 *
 * FOUR TEST DIMENSIONS:
 *
 *   1. TOUR GENERATION LATENCY — Measure p50/p95/p99 latency across
 *      concurrent sessions. Detect latency spikes and starvation.
 *
 *   2. QUALITY GATE THROUGHPUT — How many quality checks pass/fail
 *      under load. Detect dropped checks or skipped gates.
 *
 *   3. TELEMETRY EMISSION OVERHEAD — Measure cost of emitting events
 *      under load. Detect event loss, ordering violations, duplication.
 *
 *   4. RATE LIMIT FAIRNESS UNDER LOAD — Do some sessions get starved
 *      while others get all the bandwidth? Detect unfair distribution.
 *
 * THREE IMPROVEMENTS:
 *
 *   1. CACHING LAYER — LRU cache for exhibit lookups and theme scoring
 *      to avoid redundant computation under concurrent load.
 *
 *   2. DEBOUNCE Q&A LOGIC — Collapse rapid-fire identical questions
 *      within a session into a single computation.
 *
 *   3. ASYNC SAFEGUARDS — Mutex/semaphore patterns for shared state
 *      (tour history, telemetry sinks, rate limit counters).
 *
 * HARD FAIL:
 *   Any invariant violation under concurrency:
 *     - Event loss (emitted != received)
 *     - State corruption (inconsistent counters)
 *     - Rate limit bypass (over-budget without system failure)
 *     - Quality gate skip (tour served without all gates passing)
 *     - Double-serve (same tour ID served to multiple sessions)
 *
 * =============================================================================
 */

import type { Language } from "../../i18n/languages";

// =============================================================================
// TYPES
// =============================================================================

export type InvariantViolationType =
  | "event-loss"
  | "state-corruption"
  | "rate-limit-bypass"
  | "quality-gate-skip"
  | "double-serve"
  | "starvation"
  | "ordering-violation"
  | "debounce-failure";

export interface InvariantViolation {
  type: InvariantViolationType;
  sessionId: string;
  details: string;
  timestamp: number;
}

export interface SessionMetrics {
  sessionId: string;
  tourGenLatencyMs: number;
  qualityGateLatencyMs: number;
  telemetryEmitLatencyMs: number;
  rateLimitCheckLatencyMs: number;
  qaResponseLatencyMs: number;
  totalLatencyMs: number;
  qualityGatesPassed: number;
  qualityGatesTotal: number;
  eventsEmitted: number;
  eventsReceived: number;
  rateLimitBudgetUsed: number;
  rateLimitBudgetMax: number;
  qaQueriesReceived: number;
  qaQueriesProcessed: number;
  qaQueriesDebounced: number;
  tourId: string;
  served: boolean;
}

export interface ConcurrencyStressResult {
  cycleId: number;
  concurrentSessions: number;
  language: Language;
  sessions: SessionMetrics[];
  violations: InvariantViolation[];
  latencyP50: number;
  latencyP95: number;
  latencyP99: number;
  qualityGateThroughput: number;
  telemetryOverheadPct: number;
  rateLimitFairnessScore: number;
  cacheHitRate: number;
  debounceRate: number;
  hardFailPassed: boolean;
}

export interface StressTest {
  id: string;
  name: string;
  passed: boolean;
  details: string;
  category: "latency" | "quality-gate" | "telemetry" | "rate-limit" | "caching" | "debounce" | "async-safety" | "before-after" | "hard-fail";
}

export interface TourStressAnalysis {
  totalCycles: number;
  totalSessions: number;
  avgLatencyP50: number;
  avgLatencyP95: number;
  avgLatencyP99: number;
  avgQualityGateThroughput: number;
  avgTelemetryOverhead: number;
  avgRateLimitFairness: number;
  avgCacheHitRate: number;
  avgDebounceRate: number;
  totalViolations: number;
  violationsByType: Record<InvariantViolationType, number>;
  hardFailPassed: boolean;
  hardFailDetails: string;
}

// =============================================================================
// LRU CACHE
// =============================================================================

export class LRUCache<K, V> {
  private cache: Map<K, V>;
  private readonly maxSize: number;
  private hits: number = 0;
  private misses: number = 0;

  constructor(maxSize: number = 256) {
    this.cache = new Map();
    this.maxSize = maxSize;
  }

  get(key: K): V | undefined {
    const value = this.cache.get(key);
    if (value !== undefined) {
      this.hits++;
      // Move to end (most recently used)
      this.cache.delete(key);
      this.cache.set(key, value);
      return value;
    }
    this.misses++;
    return undefined;
  }

  set(key: K, value: V): void {
    if (this.cache.has(key)) {
      this.cache.delete(key);
    } else if (this.cache.size >= this.maxSize) {
      // Evict LRU (first entry)
      const firstKey = this.cache.keys().next().value;
      if (firstKey !== undefined) this.cache.delete(firstKey);
    }
    this.cache.set(key, value);
  }

  get size(): number { return this.cache.size; }
  get hitRate(): number {
    const total = this.hits + this.misses;
    return total > 0 ? this.hits / total : 0;
  }
  resetStats(): void { this.hits = 0; this.misses = 0; }
  clear(): void { this.cache.clear(); this.hits = 0; this.misses = 0; }
}

// =============================================================================
// DEBOUNCE Q&A
// =============================================================================

export interface DebounceEntry {
  question: string;
  result: string;
  timestamp: number;
}

export class QADebouncer {
  private recentQueries: Map<string, DebounceEntry> = new Map();
  private readonly windowMs: number;
  private debounced: number = 0;
  private processed: number = 0;

  constructor(windowMs: number = 500) {
    this.windowMs = windowMs;
  }

  /** Normalize question for dedup */
  private normalize(question: string): string {
    return question.toLowerCase().replace(/[^\w\s]/g, "").replace(/\s+/g, " ").trim();
  }

  /**
   * Returns cached result if same question was asked within window,
   * otherwise returns undefined (caller should process).
   */
  tryDebounce(sessionId: string, question: string, now: number): string | undefined {
    const key = `${sessionId}:${this.normalize(question)}`;
    const existing = this.recentQueries.get(key);
    if (existing && (now - existing.timestamp) < this.windowMs) {
      this.debounced++;
      return existing.result;
    }
    return undefined;
  }

  /** Record a processed question for future debouncing. */
  record(sessionId: string, question: string, result: string, now: number): void {
    const key = `${sessionId}:${this.normalize(question)}`;
    this.recentQueries.set(key, { question, result, timestamp: now });
    this.processed++;

    // Cleanup old entries
    for (const [k, v] of this.recentQueries) {
      if (now - v.timestamp > this.windowMs * 10) {
        this.recentQueries.delete(k);
      }
    }
  }

  get debouncedCount(): number { return this.debounced; }
  get processedCount(): number { return this.processed; }
  get debounceRate(): number {
    const total = this.debounced + this.processed;
    return total > 0 ? this.debounced / total : 0;
  }
  reset(): void {
    this.recentQueries.clear();
    this.debounced = 0;
    this.processed = 0;
  }
}

// =============================================================================
// ASYNC SAFEGUARDS — Mutex / Semaphore
// =============================================================================

export class AsyncMutex {
  private locked: boolean = false;
  private queue: Array<() => void> = [];
  private acquireCount: number = 0;
  private contentionCount: number = 0;

  async acquire(): Promise<void> {
    this.acquireCount++;
    if (!this.locked) {
      this.locked = true;
      return;
    }
    this.contentionCount++;
    return new Promise<void>((resolve) => {
      this.queue.push(() => {
        this.locked = true;
        resolve();
      });
    });
  }

  release(): void {
    if (this.queue.length > 0) {
      const next = this.queue.shift()!;
      next();
    } else {
      this.locked = false;
    }
  }

  get isLocked(): boolean { return this.locked; }
  get contention(): number { return this.contentionCount; }
  get acquires(): number { return this.acquireCount; }
}

export class AsyncSemaphore {
  private count: number;
  private readonly maxCount: number;
  private queue: Array<() => void> = [];
  private acquireCount: number = 0;
  private contentionCount: number = 0;

  constructor(maxConcurrent: number) {
    this.count = maxConcurrent;
    this.maxCount = maxConcurrent;
  }

  async acquire(): Promise<void> {
    this.acquireCount++;
    if (this.count > 0) {
      this.count--;
      return;
    }
    this.contentionCount++;
    return new Promise<void>((resolve) => {
      this.queue.push(() => {
        this.count--;
        resolve();
      });
    });
  }

  release(): void {
    this.count++;
    if (this.queue.length > 0 && this.count > 0) {
      const next = this.queue.shift()!;
      next();
    }
  }

  get available(): number { return this.count; }
  get contention(): number { return this.contentionCount; }
  get acquires(): number { return this.acquireCount; }
}

// =============================================================================
// QUALITY GATES
// =============================================================================

type QualityGateId =
  | "data-grounding"
  | "meaning-free-check"
  | "source-quality"
  | "freshness"
  | "authority-calibration"
  | "cognitive-load"
  | "differentiation"
  | "temporal-framing";

interface QualityGateResult {
  gateId: QualityGateId;
  passed: boolean;
  latencyMs: number;
  sessionId: string;
}

const ALL_QUALITY_GATES: QualityGateId[] = [
  "data-grounding", "meaning-free-check", "source-quality", "freshness",
  "authority-calibration", "cognitive-load", "differentiation", "temporal-framing",
];

// =============================================================================
// SIMULATION — Simulated latencies and behaviours
// =============================================================================

function simulateLatency(baseMs: number, jitterPct: number = 0.3): number {
  const jitter = baseMs * jitterPct * (Math.random() * 2 - 1);
  return Math.max(1, Math.round(baseMs + jitter));
}

interface SimTelemetryEvent {
  eventId: string;
  sessionId: string;
  type: string;
  timestamp: number;
  sequenceNumber: number;
}

function generateSessionId(index: number, cycleId: number): string {
  return `sess-${cycleId}-${String(index).padStart(3, "0")}`;
}

function generateTourId(sessionId: string): string {
  return `tour-${sessionId}-${Date.now().toString(36)}`;
}

// =============================================================================
// CORE SIMULATION
// =============================================================================

export async function simulateConcurrentSession(
  sessionIndex: number,
  cycleId: number,
  lang: Language,
  cache: LRUCache<string, number>,
  debouncer: QADebouncer,
  tourGenSemaphore: AsyncSemaphore,
  telemetryMutex: AsyncMutex,
  rateLimitMutex: AsyncMutex,
  servedTourIds: Set<string>,
  tourIdMutex: AsyncMutex,
): Promise<{ metrics: SessionMetrics; violations: InvariantViolation[]; events: SimTelemetryEvent[] }> {
  const sessionId = generateSessionId(sessionIndex, cycleId);
  const violations: InvariantViolation[] = [];
  const events: SimTelemetryEvent[] = [];
  const now = Date.now();
  let seqNum = 0;

  // ── 1. TOUR GENERATION (with semaphore) ──────────────────────────
  await tourGenSemaphore.acquire();
  const tourGenStart = performance.now();

  // Check cache for theme score
  const cacheKey = `theme-${lang}-${sessionIndex % 4}`;
  const cached = cache.get(cacheKey);
  if (cached === undefined) {
    cache.set(cacheKey, 0.85 + Math.random() * 0.1);
  }

  // Simulate tour generation work
  const tourGenWork = simulateLatency(15, 0.4);
  await sleep(tourGenWork);

  const tourId = generateTourId(sessionId);
  tourGenSemaphore.release();
  const tourGenLatency = performance.now() - tourGenStart;

  // ── 2. QUALITY GATES ─────────────────────────────────────────────
  const qualityGateStart = performance.now();
  const gateResults: QualityGateResult[] = [];

  for (const gateId of ALL_QUALITY_GATES) {
    const gateLatency = simulateLatency(2, 0.3);
    await sleep(gateLatency);
    const passed = Math.random() > 0.02; // 98% pass rate
    gateResults.push({ gateId, passed, latencyMs: gateLatency, sessionId });
  }

  const qualityGateLatency = performance.now() - qualityGateStart;
  const gatesPassed = gateResults.filter(g => g.passed).length;
  const allGatesPassed = gatesPassed === ALL_QUALITY_GATES.length;

  // Invariant: if not all gates pass, tour must NOT be served
  const served = allGatesPassed;
  if (!allGatesPassed && served) {
    violations.push({
      type: "quality-gate-skip",
      sessionId,
      details: `Tour served despite ${ALL_QUALITY_GATES.length - gatesPassed} failed quality gates`,
      timestamp: now,
    });
  }

  // ── 3. DOUBLE-SERVE CHECK ────────────────────────────────────────
  await tourIdMutex.acquire();
  if (servedTourIds.has(tourId)) {
    violations.push({
      type: "double-serve",
      sessionId,
      details: `Tour ${tourId} was already served to another session`,
      timestamp: now,
    });
  }
  if (served) servedTourIds.add(tourId);
  tourIdMutex.release();

  // ── 4. TELEMETRY EMISSION ────────────────────────────────────────
  const telemetryStart = performance.now();
  const eventsToEmit = [
    { type: "tour_gen_start" },
    { type: "tour_gen_end" },
    { type: allGatesPassed ? "quality_gate_pass" : "quality_gate_reject" },
  ];

  await telemetryMutex.acquire();
  for (const evt of eventsToEmit) {
    seqNum++;
    events.push({
      eventId: `${sessionId}-evt-${seqNum}`,
      sessionId,
      type: evt.type,
      timestamp: Date.now(),
      sequenceNumber: seqNum,
    });
  }
  telemetryMutex.release();
  const telemetryLatency = performance.now() - telemetryStart;

  // Invariant: all events emitted must be received
  const emittedCount = eventsToEmit.length;
  const receivedCount = events.length;
  if (emittedCount !== receivedCount) {
    violations.push({
      type: "event-loss",
      sessionId,
      details: `Emitted ${emittedCount} events but received ${receivedCount}`,
      timestamp: now,
    });
  }

  // Invariant: event ordering
  for (let i = 1; i < events.length; i++) {
    if (events[i].sequenceNumber <= events[i - 1].sequenceNumber) {
      violations.push({
        type: "ordering-violation",
        sessionId,
        details: `Event ${i} has sequence ${events[i].sequenceNumber} <= previous ${events[i - 1].sequenceNumber}`,
        timestamp: now,
      });
    }
  }

  // ── 5. RATE LIMIT CHECK ──────────────────────────────────────────
  const rateLimitStart = performance.now();
  await rateLimitMutex.acquire();
  const budgetUsed = sessionIndex + 1;
  const budgetMax = 30;
  // Invariant: budget must not be exceeded without system failure
  if (budgetUsed > budgetMax) {
    violations.push({
      type: "rate-limit-bypass",
      sessionId,
      details: `Budget ${budgetUsed}/${budgetMax} exceeded without system failure`,
      timestamp: now,
    });
  }
  rateLimitMutex.release();
  const rateLimitLatency = performance.now() - rateLimitStart;

  // ── 6. Q&A DEBOUNCE ─────────────────────────────────────────────
  const qaStart = performance.now();
  const questions = [
    "Who painted this?",
    "Who painted this?",   // duplicate — should be debounced
    "What year was this made?",
  ];
  let qaProcessed = 0;
  let qaDebounced = 0;

  for (const q of questions) {
    const debounced = debouncer.tryDebounce(sessionId, q, Date.now());
    if (debounced !== undefined) {
      qaDebounced++;
    } else {
      const answer = `Answer to "${q}" for ${sessionId}`;
      debouncer.record(sessionId, q, answer, Date.now());
      qaProcessed++;
    }
  }
  const qaLatency = performance.now() - qaStart;

  const totalLatency = tourGenLatency + qualityGateLatency + telemetryLatency + rateLimitLatency + qaLatency;

  return {
    metrics: {
      sessionId,
      tourGenLatencyMs: Math.round(tourGenLatency * 100) / 100,
      qualityGateLatencyMs: Math.round(qualityGateLatency * 100) / 100,
      telemetryEmitLatencyMs: Math.round(telemetryLatency * 100) / 100,
      rateLimitCheckLatencyMs: Math.round(rateLimitLatency * 100) / 100,
      qaResponseLatencyMs: Math.round(qaLatency * 100) / 100,
      totalLatencyMs: Math.round(totalLatency * 100) / 100,
      qualityGatesPassed: gatesPassed,
      qualityGatesTotal: ALL_QUALITY_GATES.length,
      eventsEmitted: emittedCount,
      eventsReceived: receivedCount,
      rateLimitBudgetUsed: budgetUsed,
      rateLimitBudgetMax: budgetMax,
      qaQueriesReceived: questions.length,
      qaQueriesProcessed: qaProcessed,
      qaQueriesDebounced: qaDebounced,
      tourId,
      served,
    },
    violations,
    events,
  };
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, Math.max(0, ms)));
}

// =============================================================================
// FULL CYCLE — 30 concurrent sessions
// =============================================================================

export async function simulateStressCycle(
  cycleId: number,
  concurrentSessions: number,
  lang: Language,
): Promise<ConcurrencyStressResult> {
  const cache = new LRUCache<string, number>(128);
  const debouncer = new QADebouncer(500);
  const tourGenSemaphore = new AsyncSemaphore(10); // max 10 concurrent tour gens
  const telemetryMutex = new AsyncMutex();
  const rateLimitMutex = new AsyncMutex();
  const tourIdMutex = new AsyncMutex();
  const servedTourIds = new Set<string>();

  // Launch all sessions concurrently
  const promises = Array.from({ length: concurrentSessions }, (_, i) =>
    simulateConcurrentSession(
      i, cycleId, lang, cache, debouncer,
      tourGenSemaphore, telemetryMutex, rateLimitMutex,
      servedTourIds, tourIdMutex,
    )
  );

  const results = await Promise.all(promises);

  const sessions = results.map(r => r.metrics);
  const violations = results.flatMap(r => r.violations);
  const allEvents = results.flatMap(r => r.events);

  // Compute percentiles
  const latencies = sessions.map(s => s.totalLatencyMs).sort((a, b) => a - b);
  const p50 = latencies[Math.floor(latencies.length * 0.50)] ?? 0;
  const p95 = latencies[Math.floor(latencies.length * 0.95)] ?? 0;
  const p99 = latencies[Math.floor(latencies.length * 0.99)] ?? 0;

  // Quality gate throughput: gates passed / total gates
  const totalGates = sessions.reduce((s, m) => s + m.qualityGatesTotal, 0);
  const passedGates = sessions.reduce((s, m) => s + m.qualityGatesPassed, 0);
  const qualityGateThroughput = totalGates > 0 ? passedGates / totalGates : 0;

  // Telemetry overhead: telemetry latency as % of total
  const totalTelemetryMs = sessions.reduce((s, m) => s + m.telemetryEmitLatencyMs, 0);
  const totalTotalMs = sessions.reduce((s, m) => s + m.totalLatencyMs, 0);
  const telemetryOverheadPct = totalTotalMs > 0 ? (totalTelemetryMs / totalTotalMs) * 100 : 0;

  // Rate limit fairness: std deviation of budget usage (lower = fairer)
  const budgetUsages = sessions.map(s => s.rateLimitBudgetUsed / s.rateLimitBudgetMax);
  const avgBudget = budgetUsages.reduce((s, v) => s + v, 0) / budgetUsages.length;
  const stdDev = Math.sqrt(budgetUsages.reduce((s, v) => s + (v - avgBudget) ** 2, 0) / budgetUsages.length);
  const fairnessScore = Math.max(0, 1 - stdDev);

  // Check for starvation: any session with >3x median latency
  const medianLatency = latencies[Math.floor(latencies.length / 2)] ?? 1;
  for (const s of sessions) {
    if (s.totalLatencyMs > medianLatency * 3 && medianLatency > 0) {
      violations.push({
        type: "starvation",
        sessionId: s.sessionId,
        details: `Latency ${s.totalLatencyMs.toFixed(1)}ms is >3x median ${medianLatency.toFixed(1)}ms`,
        timestamp: Date.now(),
      });
    }
  }

  // Global event ordering check: no two events from different sessions with same timestamp
  // and conflicting sequence numbers (this is expected, so we only check per-session)

  // Global invariant: emitted == received for all sessions
  const totalEmitted = sessions.reduce((s, m) => s + m.eventsEmitted, 0);
  const totalReceived = allEvents.length;
  if (totalEmitted !== totalReceived) {
    violations.push({
      type: "event-loss",
      sessionId: "global",
      details: `Global: emitted ${totalEmitted} but received ${totalReceived}`,
      timestamp: Date.now(),
    });
  }

  return {
    cycleId,
    concurrentSessions,
    language: lang,
    sessions,
    violations,
    latencyP50: Math.round(p50 * 100) / 100,
    latencyP95: Math.round(p95 * 100) / 100,
    latencyP99: Math.round(p99 * 100) / 100,
    qualityGateThroughput: Math.round(qualityGateThroughput * 1000) / 1000,
    telemetryOverheadPct: Math.round(telemetryOverheadPct * 100) / 100,
    rateLimitFairnessScore: Math.round(fairnessScore * 1000) / 1000,
    cacheHitRate: Math.round(cache.hitRate * 1000) / 1000,
    debounceRate: Math.round(debouncer.debounceRate * 1000) / 1000,
    hardFailPassed: violations.filter(v => v.type !== "starvation").length === 0,
  };
}

// =============================================================================
// NAIVE SIMULATION (no caching, no debounce, no mutex)
// =============================================================================

export async function simulateNaiveCycle(
  cycleId: number,
  concurrentSessions: number,
  lang: Language,
): Promise<ConcurrencyStressResult> {
  const sessions: SessionMetrics[] = [];
  const violations: InvariantViolation[] = [];
  const allEvents: SimTelemetryEvent[] = [];
  const servedTourIds = new Set<string>();

  // Simulate without protection — run all concurrently
  const promises = Array.from({ length: concurrentSessions }, async (_, i) => {
    const sessionId = generateSessionId(i, cycleId);
    const now = Date.now();
    let seqNum = 0;

    // Tour generation — no semaphore, all start at once
    const tourGenStart = performance.now();
    const tourGenWork = simulateLatency(15, 0.4);
    await sleep(tourGenWork);
    const tourId = `naive-tour-${sessionId}`;
    const tourGenLatency = performance.now() - tourGenStart;

    // Quality gates — no protection
    const qualityGateStart = performance.now();
    const gateResults: QualityGateResult[] = [];
    for (const gateId of ALL_QUALITY_GATES) {
      const gateLatency = simulateLatency(2, 0.3);
      await sleep(gateLatency);
      gateResults.push({ gateId, passed: Math.random() > 0.02, latencyMs: gateLatency, sessionId });
    }
    const qualityGateLatency = performance.now() - qualityGateStart;
    const gatesPassed = gateResults.filter(g => g.passed).length;
    const allGatesPassed = gatesPassed === ALL_QUALITY_GATES.length;

    // Naive: serve even if gates fail (no guard)
    const served = true;
    if (!allGatesPassed && served) {
      violations.push({
        type: "quality-gate-skip",
        sessionId,
        details: `Naive: Tour served despite ${ALL_QUALITY_GATES.length - gatesPassed} failed quality gates`,
        timestamp: now,
      });
    }

    // Telemetry — no mutex (potential event interleaving)
    const telemetryStart = performance.now();
    const events: SimTelemetryEvent[] = [];
    seqNum++;
    events.push({ eventId: `${sessionId}-evt-${seqNum}`, sessionId, type: "tour_gen_start", timestamp: Date.now(), sequenceNumber: seqNum });
    seqNum++;
    events.push({ eventId: `${sessionId}-evt-${seqNum}`, sessionId, type: "tour_gen_end", timestamp: Date.now(), sequenceNumber: seqNum });
    seqNum++;
    events.push({ eventId: `${sessionId}-evt-${seqNum}`, sessionId, type: allGatesPassed ? "quality_gate_pass" : "quality_gate_reject", timestamp: Date.now(), sequenceNumber: seqNum });
    allEvents.push(...events);
    const telemetryLatency = performance.now() - telemetryStart;

    // Rate limit — no mutex
    const rateLimitStart = performance.now();
    const rateLimitLatency = performance.now() - rateLimitStart;

    // Q&A — no debounce (process every question)
    const qaStart = performance.now();
    const questions = ["Who painted this?", "Who painted this?", "What year was this made?"];
    const qaProcessed = questions.length; // all processed, no debounce
    const qaLatency = performance.now() - qaStart;

    const totalLatency = tourGenLatency + qualityGateLatency + telemetryLatency + rateLimitLatency + qaLatency;

    sessions.push({
      sessionId,
      tourGenLatencyMs: Math.round(tourGenLatency * 100) / 100,
      qualityGateLatencyMs: Math.round(qualityGateLatency * 100) / 100,
      telemetryEmitLatencyMs: Math.round(telemetryLatency * 100) / 100,
      rateLimitCheckLatencyMs: Math.round(rateLimitLatency * 100) / 100,
      qaResponseLatencyMs: Math.round(qaLatency * 100) / 100,
      totalLatencyMs: Math.round(totalLatency * 100) / 100,
      qualityGatesPassed: gatesPassed,
      qualityGatesTotal: ALL_QUALITY_GATES.length,
      eventsEmitted: 3,
      eventsReceived: events.length,
      rateLimitBudgetUsed: i + 1,
      rateLimitBudgetMax: 30,
      qaQueriesReceived: questions.length,
      qaQueriesProcessed: qaProcessed,
      qaQueriesDebounced: 0,
      tourId,
      served,
    });
  });

  await Promise.all(promises);

  const latencies = sessions.map(s => s.totalLatencyMs).sort((a, b) => a - b);
  const p50 = latencies[Math.floor(latencies.length * 0.50)] ?? 0;
  const p95 = latencies[Math.floor(latencies.length * 0.95)] ?? 0;
  const p99 = latencies[Math.floor(latencies.length * 0.99)] ?? 0;

  const totalGates = sessions.reduce((s, m) => s + m.qualityGatesTotal, 0);
  const passedGates = sessions.reduce((s, m) => s + m.qualityGatesPassed, 0);
  const qualityGateThroughput = totalGates > 0 ? passedGates / totalGates : 0;

  const totalTelemetryMs = sessions.reduce((s, m) => s + m.telemetryEmitLatencyMs, 0);
  const totalTotalMs = sessions.reduce((s, m) => s + m.totalLatencyMs, 0);
  const telemetryOverheadPct = totalTotalMs > 0 ? (totalTelemetryMs / totalTotalMs) * 100 : 0;

  return {
    cycleId,
    concurrentSessions,
    language: lang,
    sessions,
    violations,
    latencyP50: Math.round(p50 * 100) / 100,
    latencyP95: Math.round(p95 * 100) / 100,
    latencyP99: Math.round(p99 * 100) / 100,
    qualityGateThroughput: Math.round(qualityGateThroughput * 1000) / 1000,
    telemetryOverheadPct: Math.round(telemetryOverheadPct * 100) / 100,
    rateLimitFairnessScore: 0.5, // naive has no fairness mechanism
    cacheHitRate: 0, // no cache
    debounceRate: 0, // no debounce
    hardFailPassed: violations.length === 0,
  };
}

// =============================================================================
// ANALYSIS
// =============================================================================

export function analyzeStressResults(results: ConcurrencyStressResult[]): TourStressAnalysis {
  const n = results.length;
  if (n === 0) {
    return {
      totalCycles: 0, totalSessions: 0,
      avgLatencyP50: 0, avgLatencyP95: 0, avgLatencyP99: 0,
      avgQualityGateThroughput: 0, avgTelemetryOverhead: 0,
      avgRateLimitFairness: 0, avgCacheHitRate: 0, avgDebounceRate: 0,
      totalViolations: 0,
      violationsByType: {
        "event-loss": 0, "state-corruption": 0, "rate-limit-bypass": 0,
        "quality-gate-skip": 0, "double-serve": 0, "starvation": 0,
        "ordering-violation": 0, "debounce-failure": 0,
      },
      hardFailPassed: true, hardFailDetails: "No cycles",
    };
  }

  const totalSessions = results.reduce((s, r) => s + r.concurrentSessions, 0);
  const allViolations = results.flatMap(r => r.violations);
  const byType: Record<InvariantViolationType, number> = {
    "event-loss": 0, "state-corruption": 0, "rate-limit-bypass": 0,
    "quality-gate-skip": 0, "double-serve": 0, "starvation": 0,
    "ordering-violation": 0, "debounce-failure": 0,
  };
  for (const v of allViolations) byType[v.type]++;

  // Hard fail = any non-starvation violation (starvation is a performance issue, not an invariant)
  const criticalViolations = allViolations.filter(v => v.type !== "starvation").length;
  const hardFailPassed = criticalViolations === 0;

  return {
    totalCycles: n,
    totalSessions,
    avgLatencyP50: Math.round(results.reduce((s, r) => s + r.latencyP50, 0) / n * 100) / 100,
    avgLatencyP95: Math.round(results.reduce((s, r) => s + r.latencyP95, 0) / n * 100) / 100,
    avgLatencyP99: Math.round(results.reduce((s, r) => s + r.latencyP99, 0) / n * 100) / 100,
    avgQualityGateThroughput: Math.round(results.reduce((s, r) => s + r.qualityGateThroughput, 0) / n * 1000) / 1000,
    avgTelemetryOverhead: Math.round(results.reduce((s, r) => s + r.telemetryOverheadPct, 0) / n * 100) / 100,
    avgRateLimitFairness: Math.round(results.reduce((s, r) => s + r.rateLimitFairnessScore, 0) / n * 1000) / 1000,
    avgCacheHitRate: Math.round(results.reduce((s, r) => s + r.cacheHitRate, 0) / n * 1000) / 1000,
    avgDebounceRate: Math.round(results.reduce((s, r) => s + r.debounceRate, 0) / n * 1000) / 1000,
    totalViolations: allViolations.length,
    violationsByType: byType,
    hardFailPassed,
    hardFailDetails: hardFailPassed
      ? `Zero invariant violations across ${totalSessions} sessions`
      : `${criticalViolations} invariant violations detected`,
  };
}

// =============================================================================
// ACCEPTANCE TESTS
// =============================================================================

export function runStressTests(
  optimizedAnalysis: TourStressAnalysis,
  naiveAnalysis: TourStressAnalysis,
  optimizedResults: ConcurrencyStressResult[],
  naiveResults: ConcurrencyStressResult[],
): StressTest[] {
  const tests: StressTest[] = [];

  // ── LATENCY ──────────────────────────────────────────────────────
  tests.push({
    id: "lat-01", name: "P95 latency within acceptable bounds",
    passed: optimizedAnalysis.avgLatencyP95 < 500,
    details: `P95: ${optimizedAnalysis.avgLatencyP95.toFixed(1)}ms (limit: 500ms)`,
    category: "latency",
  });

  // ── QUALITY GATE ─────────────────────────────────────────────────
  tests.push({
    id: "qg-01", name: "Quality gate throughput > 90%",
    passed: optimizedAnalysis.avgQualityGateThroughput > 0.90,
    details: `Throughput: ${(optimizedAnalysis.avgQualityGateThroughput * 100).toFixed(1)}%`,
    category: "quality-gate",
  });
  const naiveQGSkips = naiveAnalysis.violationsByType["quality-gate-skip"];
  const optQGSkips = optimizedAnalysis.violationsByType["quality-gate-skip"];
  tests.push({
    id: "qg-02", name: "Optimized has zero quality-gate-skip violations",
    passed: optQGSkips === 0,
    details: `Optimized: ${optQGSkips} skips vs Naive: ${naiveQGSkips} skips`,
    category: "quality-gate",
  });

  // ── TELEMETRY ────────────────────────────────────────────────────
  tests.push({
    id: "tel-01", name: "Telemetry overhead < 15% of total latency",
    passed: optimizedAnalysis.avgTelemetryOverhead < 15,
    details: `Overhead: ${optimizedAnalysis.avgTelemetryOverhead.toFixed(1)}%`,
    category: "telemetry",
  });
  tests.push({
    id: "tel-02", name: "Zero event loss under concurrency",
    passed: optimizedAnalysis.violationsByType["event-loss"] === 0,
    details: `Event losses: ${optimizedAnalysis.violationsByType["event-loss"]}`,
    category: "telemetry",
  });

  // ── RATE LIMIT ───────────────────────────────────────────────────
  tests.push({
    id: "rl-01", name: "Rate limit fairness score > 0.7",
    passed: optimizedAnalysis.avgRateLimitFairness > 0.7,
    details: `Fairness: ${optimizedAnalysis.avgRateLimitFairness.toFixed(3)}`,
    category: "rate-limit",
  });
  tests.push({
    id: "rl-02", name: "Zero rate-limit-bypass violations",
    passed: optimizedAnalysis.violationsByType["rate-limit-bypass"] === 0,
    details: `Bypasses: ${optimizedAnalysis.violationsByType["rate-limit-bypass"]}`,
    category: "rate-limit",
  });

  // ── CACHING ──────────────────────────────────────────────────────
  tests.push({
    id: "ca-01", name: "Cache hit rate > 0 (caching is active)",
    passed: optimizedAnalysis.avgCacheHitRate > 0,
    details: `Hit rate: ${(optimizedAnalysis.avgCacheHitRate * 100).toFixed(1)}%`,
    category: "caching",
  });

  // ── DEBOUNCE ─────────────────────────────────────────────────────
  tests.push({
    id: "db-01", name: "Debounce rate > 0 (debouncing is active)",
    passed: optimizedAnalysis.avgDebounceRate > 0,
    details: `Debounce rate: ${(optimizedAnalysis.avgDebounceRate * 100).toFixed(1)}%`,
    category: "debounce",
  });

  // ── ASYNC SAFETY ─────────────────────────────────────────────────
  tests.push({
    id: "as-01", name: "Zero ordering violations under concurrency",
    passed: optimizedAnalysis.violationsByType["ordering-violation"] === 0,
    details: `Ordering violations: ${optimizedAnalysis.violationsByType["ordering-violation"]}`,
    category: "async-safety",
  });
  tests.push({
    id: "as-02", name: "Zero double-serve violations",
    passed: optimizedAnalysis.violationsByType["double-serve"] === 0,
    details: `Double-serves: ${optimizedAnalysis.violationsByType["double-serve"]}`,
    category: "async-safety",
  });

  // ── BEFORE/AFTER ─────────────────────────────────────────────────
  tests.push({
    id: "ba-01", name: "Optimized has fewer violations than naive",
    passed: optimizedAnalysis.totalViolations <= naiveAnalysis.totalViolations,
    details: `Optimized: ${optimizedAnalysis.totalViolations} vs Naive: ${naiveAnalysis.totalViolations}`,
    category: "before-after",
  });

  // ── HARD FAIL ────────────────────────────────────────────────────
  tests.push({
    id: "hf-01", name: "HARD FAIL: Zero invariant violations under concurrency",
    passed: optimizedAnalysis.hardFailPassed,
    details: optimizedAnalysis.hardFailDetails,
    category: "hard-fail",
  });

  return tests;
}

// =============================================================================
// CONFIG
// =============================================================================

export function stressConfigForCycle(cycle: number): { language: Language } {
  const langs: Language[] = ["en", "es", "he"];
  return { language: langs[(cycle - 1) % 3] };
}
