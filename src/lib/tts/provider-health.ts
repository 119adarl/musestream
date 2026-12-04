/**
 * =============================================================================
 * TTS PROVIDER HEALTH — Circuit breaker, timeout budgets, latency tracking
 * =============================================================================
 *
 * Each provider has:
 *   - Circuit breaker state (closed → open → half-open → closed)
 *   - Timeout budget (hard limit per synthesis call)
 *   - Rolling latency window (p50/p95/p99 over last N calls)
 *   - Failure counter with cooldown
 *
 * The tier router consults health before attempting a provider.
 * If a provider is unhealthy, it's skipped with a logged reason.
 */

export type ProviderName = "elevenlabs" | "huggingface" | "edge" | "cache";

export type CircuitState = "closed" | "open" | "half-open";

export interface ProviderHealthSnapshot {
  provider: ProviderName;
  circuit: CircuitState;
  consecutiveFailures: number;
  lastFailureAt: number | null;
  lastSuccessAt: number | null;
  lastFailureReason: string | null;
  latencyP50Ms: number;
  latencyP95Ms: number;
  timeoutBudgetMs: number;
  healthy: boolean;
}

export interface FailoverStep {
  provider: string;
  attempted: boolean;
  succeeded: boolean;
  skippedReason?: string;
  latencyMs?: number;
  error?: string;
}

export interface FailoverTrace {
  steps: FailoverStep[];
  finalProvider: string;
  totalLatencyMs: number;
  degraded: boolean;
  ttsDegradedReason: string | null;
}

const FAILURE_THRESHOLD = 3;
const OPEN_COOLDOWN_MS = 30_000;
const LATENCY_WINDOW_SIZE = 20;

const TIMEOUT_BUDGETS: Record<ProviderName, number> = {
  elevenlabs: 8_000,
  huggingface: 10_000,
  edge: 6_000,
  cache: 2_000,
};

interface ProviderState {
  circuit: CircuitState;
  consecutiveFailures: number;
  lastFailureAt: number | null;
  lastSuccessAt: number | null;
  lastFailureReason: string | null;
  openedAt: number | null;
  latencies: number[];
}

const providerStates = new Map<ProviderName, ProviderState>();

function getState(provider: ProviderName): ProviderState {
  let s = providerStates.get(provider);
  if (!s) {
    s = {
      circuit: "closed",
      consecutiveFailures: 0,
      lastFailureAt: null,
      lastSuccessAt: null,
      lastFailureReason: null,
      openedAt: null,
      latencies: [],
    };
    providerStates.set(provider, s);
  }
  return s;
}

function percentile(sorted: number[], p: number): number {
  if (sorted.length === 0) return 0;
  const idx = Math.ceil((p / 100) * sorted.length) - 1;
  return sorted[Math.max(0, idx)];
}

export function recordSuccess(provider: ProviderName, latencyMs: number): void {
  const s = getState(provider);
  s.consecutiveFailures = 0;
  s.lastSuccessAt = Date.now();
  s.circuit = "closed";
  s.openedAt = null;
  s.latencies.push(latencyMs);
  if (s.latencies.length > LATENCY_WINDOW_SIZE) s.latencies.shift();
}

export function recordFailure(provider: ProviderName, reason: string): void {
  const s = getState(provider);
  s.consecutiveFailures++;
  s.lastFailureAt = Date.now();
  s.lastFailureReason = reason;
  if (s.consecutiveFailures >= FAILURE_THRESHOLD && s.circuit === "closed") {
    s.circuit = "open";
    s.openedAt = Date.now();
    console.warn(`[ProviderHealth] ${provider}: CLOSED → OPEN (${s.consecutiveFailures} consecutive failures: ${reason})`);
  }
}

export function isHealthy(provider: ProviderName): boolean {
  const s = getState(provider);
  if (s.circuit === "closed") return true;
  if (s.circuit === "open") {
    if (s.openedAt && Date.now() - s.openedAt >= OPEN_COOLDOWN_MS) {
      s.circuit = "half-open";
      console.log(`[ProviderHealth] ${provider}: OPEN → HALF-OPEN (cooldown elapsed, probing)`);
      return true;
    }
    return false;
  }
  // half-open: allow one probe
  return true;
}

export function getSkipReason(provider: ProviderName): string | null {
  const s = getState(provider);
  if (s.circuit === "open") {
    const elapsed = s.openedAt ? Math.round((Date.now() - s.openedAt) / 1000) : 0;
    const remaining = Math.max(0, Math.round(OPEN_COOLDOWN_MS / 1000) - elapsed);
    return `circuit open (${s.consecutiveFailures} failures, cooldown ${remaining}s remaining, last: ${s.lastFailureReason || "unknown"})`;
  }
  return null;
}

export function getTimeoutBudget(provider: ProviderName): number {
  return TIMEOUT_BUDGETS[provider] || 8_000;
}

export function getHealthSnapshot(provider: ProviderName): ProviderHealthSnapshot {
  const s = getState(provider);
  const sorted = [...s.latencies].sort((a, b) => a - b);
  return {
    provider,
    circuit: s.circuit,
    consecutiveFailures: s.consecutiveFailures,
    lastFailureAt: s.lastFailureAt,
    lastSuccessAt: s.lastSuccessAt,
    lastFailureReason: s.lastFailureReason,
    latencyP50Ms: percentile(sorted, 50),
    latencyP95Ms: percentile(sorted, 95),
    timeoutBudgetMs: getTimeoutBudget(provider),
    healthy: isHealthy(provider),
  };
}

export function getAllHealthSnapshots(): ProviderHealthSnapshot[] {
  const providers: ProviderName[] = ["elevenlabs", "huggingface", "edge", "cache"];
  return providers.map(getHealthSnapshot);
}

export function buildDegradedReason(trace: FailoverTrace): string | null {
  if (!trace.degraded) return null;
  const failed = trace.steps.filter(s => !s.succeeded && s.attempted);
  const skipped = trace.steps.filter(s => !s.attempted && s.skippedReason);
  const parts: string[] = [];

  for (const f of failed) {
    parts.push(`${f.provider} failed: ${f.error || "unknown error"}`);
  }
  for (const s of skipped) {
    parts.push(`${s.provider} skipped: ${s.skippedReason}`);
  }

  if (trace.finalProvider === "text-only" || trace.finalProvider === "none") {
    parts.push("All voice providers exhausted — text-only mode active");
  } else {
    parts.push(`Fell back to ${trace.finalProvider}`);
  }

  return parts.join("; ");
}

// =============================================================================
// SUMMARY API (used by GET /api/voice/health)
// =============================================================================
// Health here is PASSIVE: it is derived from the circuit-breaker state that
// real synthesis calls feed through recordSuccess()/recordFailure(). Nothing
// in this module probes a provider over the network.

/** The providers that can actually produce audio (the cache cannot). */
const VOICE_PROVIDERS: Exclude<ProviderName, "cache">[] = ["elevenlabs", "huggingface", "edge"];

export interface ProviderHealthStatus {
  provider: ProviderName;
  healthy: boolean;
  /** Epoch ms of the last recorded success or failure; 0 if never used */
  lastChecked: number;
  /** Last failure reason, only while the provider is unhealthy */
  lastError?: string;
  /** Median latency of recent successful calls, if any */
  latencyMs?: number;
}

/**
 * Kept for callers that want health to be "ready" before reading it.
 * Passive health needs no warm-up, so this resolves immediately; a provider
 * with no recorded calls is reported healthy (circuit closed).
 */
export async function ensureHealthChecked(): Promise<void> {
  // Intentionally empty — see module note above.
}

/** Health status for each voice provider. */
export function getAllProviderHealth(): ProviderHealthStatus[] {
  return VOICE_PROVIDERS.map((provider) => {
    const snapshot = getHealthSnapshot(provider);
    return {
      provider,
      healthy: snapshot.healthy,
      lastChecked: Math.max(snapshot.lastSuccessAt ?? 0, snapshot.lastFailureAt ?? 0),
      lastError: snapshot.healthy ? undefined : snapshot.lastFailureReason ?? undefined,
      latencyMs: snapshot.lastSuccessAt !== null ? snapshot.latencyP50Ms : undefined,
    };
  });
}

/** Whether at least one voice provider is currently usable. */
export function isAnyProviderHealthy(): boolean {
  return VOICE_PROVIDERS.some(isHealthy);
}

/** Summary for logging / API responses. */
export function getHealthSummary(): {
  allHealthy: boolean;
  healthyProviders: ProviderName[];
  unhealthyProviders: { provider: ProviderName; error?: string }[];
  lastChecked: number;
} {
  const all = getAllProviderHealth();
  const unhealthyProviders = all
    .filter((status) => !status.healthy)
    .map((status) => ({ provider: status.provider, error: status.lastError }));
  return {
    allHealthy: unhealthyProviders.length === 0,
    healthyProviders: all.filter((status) => status.healthy).map((status) => status.provider),
    unhealthyProviders,
    lastChecked: Math.max(...all.map((status) => status.lastChecked), 0),
  };
}

/** Reset all provider states (for testing) */
export function _resetAllHealth(): void {
  providerStates.clear();
}
