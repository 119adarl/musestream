/**
 * =============================================================================
 * RESILIENT FETCH — Production-grade network layer
 * =============================================================================
 *
 * Drop-in replacement for safeFetchJSON that handles museum WiFi reality:
 *
 *   1. EXPONENTIAL BACKOFF — 3 attempts with jitter (1s, 3s, 9s base)
 *   2. CIRCUIT BREAKER — 5 failures in 2 min → open for 5 min, then half-open
 *   3. REQUEST DEDUP — same URL in-flight → share the Promise
 *   4. ADAPTIVE TIMEOUT — 8s default, extends to 20s on slow connections
 *   5. STRUCTURED LOGGING — every retry and circuit state change is logged
 *
 * All state (circuit breaker, in-flight map) is module-level and shared
 * across the process lifetime.
 *
 * =============================================================================
 */

// =============================================================================
// TYPES
// =============================================================================

export interface ResilientFetchOptions extends Omit<RequestInit, "signal"> {
  /** Maximum retries (default: 3) */
  maxRetries?: number;
  /** Base delay for first retry in ms (default: 1000) */
  baseDelayMs?: number;
  /** Backoff multiplier (default: 3 → 1s, 3s, 9s) */
  backoffMultiplier?: number;
  /** Maximum jitter range in ms (default: 500) */
  maxJitterMs?: number;
  /** Override timeout in ms (default: adaptive) */
  timeoutMs?: number;
  /** Circuit breaker key — use the API's origin/path prefix (default: derived from URL hostname) */
  circuitKey?: string;
  /** Skip circuit breaker check (e.g., for health checks) */
  skipCircuitBreaker?: boolean;
  /** Skip request deduplication */
  skipDedup?: boolean;
  /** External AbortSignal (user cancellation) */
  signal?: AbortSignal;
  /** Callback invoked on each retry — lets UI show "Reconnecting..." */
  onRetry?: (attempt: number, maxRetries: number, error: Error) => void;
  /** Callback invoked when circuit breaker state changes */
  onCircuitChange?: (key: string, state: CircuitState) => void;
}

export interface ResilientFetchResult<T> {
  data: T;
  status: number;
  /** Number of retries that occurred (0 = first attempt succeeded) */
  retries: number;
  /** Whether the response came from a deduplication hit */
  deduped: boolean;
  /** Whether the circuit breaker was consulted */
  circuitState: CircuitState;
  /** Total time from initial call to resolution (ms) */
  durationMs: number;
}

export interface ResilientFetchError extends Error {
  status: number;
  retryAfterSec?: number;
  /** Number of retries attempted before giving up */
  retriesAttempted: number;
  /** Whether the circuit breaker is open for this endpoint */
  circuitOpen: boolean;
}

// =============================================================================
// CIRCUIT BREAKER
// =============================================================================

export type CircuitState = "closed" | "open" | "half-open";

interface CircuitBreakerRecord {
  state: CircuitState;
  /** Failure timestamps within the window */
  failures: number[];
  /** When the circuit was opened (ms since epoch) */
  openedAt: number;
  /** Last successful request (ms since epoch) */
  lastSuccessAt: number;
}

/** Failures needed to trip the circuit */
const CIRCUIT_FAILURE_THRESHOLD = 5;
/** Window in which failures are counted (ms) */
const CIRCUIT_FAILURE_WINDOW_MS = 2 * 60 * 1000; // 2 minutes
/** How long the circuit stays open before moving to half-open (ms) */
const CIRCUIT_OPEN_DURATION_MS = 5 * 60 * 1000; // 5 minutes

/** Module-level circuit breaker state (keyed by circuit key) */
const circuits = new Map<string, CircuitBreakerRecord>();

/**
 * Derive a circuit key from a URL (uses hostname + first path segment).
 */
export function deriveCircuitKey(url: string): string {
  try {
    const parsed = new URL(url, "https://localhost");
    const firstSegment = parsed.pathname.split("/").filter(Boolean)[0] || "root";
    return `${parsed.hostname}:${firstSegment}`;
  } catch {
    return "unknown";
  }
}

/**
 * Get or create a circuit breaker record.
 */
function getCircuit(key: string): CircuitBreakerRecord {
  if (!circuits.has(key)) {
    circuits.set(key, {
      state: "closed",
      failures: [],
      openedAt: 0,
      lastSuccessAt: 0,
    });
  }
  return circuits.get(key)!;
}

/**
 * Check whether a request should be allowed by the circuit breaker.
 * Returns the current state. If "open", the caller should NOT make the request.
 */
export function checkCircuit(key: string): CircuitState {
  const circuit = getCircuit(key);
  const now = Date.now();

  if (circuit.state === "open") {
    // Check if we should move to half-open
    if (now - circuit.openedAt >= CIRCUIT_OPEN_DURATION_MS) {
      circuit.state = "half-open";
      structuredLog("circuit", "info", `Circuit ${key}: OPEN → HALF-OPEN (probing)`);
      return "half-open";
    }
    return "open";
  }

  return circuit.state;
}

/**
 * Record a successful request.
 */
export function recordSuccess(key: string): void {
  const circuit = getCircuit(key);
  const prevState = circuit.state;

  circuit.state = "closed";
  circuit.failures = [];
  circuit.lastSuccessAt = Date.now();

  if (prevState !== "closed") {
    structuredLog("circuit", "info", `Circuit ${key}: ${prevState.toUpperCase()} → CLOSED (success)`);
  }
}

/**
 * Record a failed request. May trip the circuit to "open".
 */
export function recordFailure(key: string): void {
  const circuit = getCircuit(key);
  const now = Date.now();

  // Add failure timestamp
  circuit.failures.push(now);

  // Prune old failures outside the window
  circuit.failures = circuit.failures.filter(
    (t) => now - t < CIRCUIT_FAILURE_WINDOW_MS,
  );

  // If in half-open and the probe failed, re-open immediately
  if (circuit.state === "half-open") {
    circuit.state = "open";
    circuit.openedAt = now;
    structuredLog("circuit", "warn", `Circuit ${key}: HALF-OPEN → OPEN (probe failed)`);
    return;
  }

  // Check threshold
  if (circuit.failures.length >= CIRCUIT_FAILURE_THRESHOLD && circuit.state === "closed") {
    circuit.state = "open";
    circuit.openedAt = now;
    structuredLog(
      "circuit",
      "warn",
      `Circuit ${key}: CLOSED → OPEN (${circuit.failures.length} failures in ${CIRCUIT_FAILURE_WINDOW_MS / 1000}s)`,
    );
  }
}

/**
 * Get current circuit state for a key (read-only, no side effects).
 */
export function getCircuitState(key: string): CircuitState {
  return getCircuit(key).state;
}

/**
 * Reset all circuits (for testing).
 */
export function _resetCircuits(): void {
  circuits.clear();
}

// =============================================================================
// REQUEST DEDUPLICATION
// =============================================================================

/**
 * Key: the full URL + method + body hash.
 * Value: the in-flight Promise (resolves or rejects with the raw response data).
 */
const inflightRequests = new Map<string, Promise<{ data: unknown; status: number }>>();

function buildDedupKey(url: string, init?: RequestInit): string {
  const method = (init?.method || "GET").toUpperCase();
  const body = typeof init?.body === "string" ? init.body : "";
  // Simple hash: URL + method + body prefix (avoid hashing huge bodies)
  return `${method}:${url}:${body.slice(0, 200)}`;
}

/**
 * Reset in-flight map (for testing).
 */
export function _resetInflight(): void {
  inflightRequests.clear();
}

// =============================================================================
// ADAPTIVE TIMEOUT
// =============================================================================

const DEFAULT_TIMEOUT_MS = 8_000;
const SLOW_CONNECTION_TIMEOUT_MS = 20_000;

/** Latency measurements for adaptive timeout (last N request durations in ms) */
const latencyHistory: number[] = [];
const MAX_LATENCY_SAMPLES = 10;
const SLOW_LATENCY_THRESHOLD_MS = 3000;

/**
 * Determine the appropriate timeout based on connection quality.
 * Uses navigator.connection.effectiveType (if available) and measured latency.
 */
export function getAdaptiveTimeout(): number {
  // Check navigator.connection (Network Information API)
  if (typeof navigator !== "undefined" && "connection" in navigator) {
    const conn = (navigator as Navigator & { connection?: { effectiveType?: string } }).connection;
    if (conn?.effectiveType === "2g" || conn?.effectiveType === "slow-2g") {
      return SLOW_CONNECTION_TIMEOUT_MS;
    }
  }

  // Check measured latency history
  if (latencyHistory.length >= 3) {
    const avgLatency =
      latencyHistory.reduce((a, b) => a + b, 0) / latencyHistory.length;
    if (avgLatency > SLOW_LATENCY_THRESHOLD_MS) {
      return SLOW_CONNECTION_TIMEOUT_MS;
    }
  }

  return DEFAULT_TIMEOUT_MS;
}

/**
 * Record a request duration for adaptive timeout learning.
 */
export function recordLatency(durationMs: number): void {
  latencyHistory.push(durationMs);
  if (latencyHistory.length > MAX_LATENCY_SAMPLES) {
    latencyHistory.shift();
  }
}

/**
 * Reset latency history (for testing).
 */
export function _resetLatencyHistory(): void {
  latencyHistory.length = 0;
}

// =============================================================================
// STRUCTURED LOGGING
// =============================================================================

type LogLevel = "info" | "warn" | "error";
type LogCategory = "retry" | "circuit" | "dedup" | "timeout" | "fetch";

function structuredLog(
  category: LogCategory,
  level: LogLevel,
  message: string,
  meta?: Record<string, unknown>,
): void {
  const timestamp = new Date().toISOString();
  const prefix = `[ResilientFetch:${category}]`;
  const metaStr = meta ? ` ${JSON.stringify(meta)}` : "";

  switch (level) {
    case "error":
      console.error(`${prefix} ${timestamp} ${message}${metaStr}`);
      break;
    case "warn":
      console.warn(`${prefix} ${timestamp} ${message}${metaStr}`);
      break;
    default:
      console.log(`${prefix} ${timestamp} ${message}${metaStr}`);
  }
}

// =============================================================================
// EXPONENTIAL BACKOFF WITH JITTER
// =============================================================================

/**
 * Calculate the delay for a given retry attempt with exponential backoff + jitter.
 *
 * attempt=0 → ~1s, attempt=1 → ~3s, attempt=2 → ~9s
 */
export function calculateBackoffDelay(
  attempt: number,
  baseDelayMs = 1000,
  multiplier = 3,
  maxJitterMs = 500,
): number {
  const exponentialDelay = baseDelayMs * Math.pow(multiplier, attempt);
  const jitter = Math.random() * maxJitterMs;
  return exponentialDelay + jitter;
}

// =============================================================================
// MAIN: resilientFetch
// =============================================================================

/**
 * Production-grade fetch with exponential backoff, circuit breaker,
 * request deduplication, and adaptive timeout.
 *
 * Drop-in replacement for `safeFetchJSON`.
 */
export async function resilientFetch<T = unknown>(
  url: string,
  options: ResilientFetchOptions = {},
): Promise<ResilientFetchResult<T>> {
  const {
    maxRetries = 3,
    baseDelayMs = 1000,
    backoffMultiplier = 3,
    maxJitterMs = 500,
    timeoutMs,
    circuitKey: explicitCircuitKey,
    skipCircuitBreaker = false,
    skipDedup = false,
    signal: externalSignal,
    onRetry,
    onCircuitChange,
    ...fetchInit
  } = options;

  const startTime = Date.now();
  const circuitKey = explicitCircuitKey || deriveCircuitKey(url);
  const effectiveTimeout = timeoutMs ?? getAdaptiveTimeout();

  // ── Circuit breaker check ──
  if (!skipCircuitBreaker) {
    const circuitState = checkCircuit(circuitKey);
    if (circuitState === "open") {
      structuredLog("circuit", "warn", `Request blocked — circuit OPEN for ${circuitKey}`, { url });
      onCircuitChange?.(circuitKey, "open");

      const error = new Error(
        `Circuit breaker is open for ${circuitKey}. Service unavailable — try again in a few minutes.`,
      ) as ResilientFetchError;
      error.status = 503;
      error.retriesAttempted = 0;
      error.circuitOpen = true;
      throw error;
    }
  }

  // ── Request deduplication ──
  if (!skipDedup && (!fetchInit.method || fetchInit.method === "GET")) {
    const dedupKey = buildDedupKey(url, fetchInit as RequestInit);
    const existing = inflightRequests.get(dedupKey);
    if (existing) {
      structuredLog("dedup", "info", `Dedup hit for ${url}`);
      try {
        const result = await existing;
        return {
          data: result.data as T,
          status: result.status,
          retries: 0,
          deduped: true,
          circuitState: checkCircuit(circuitKey),
          durationMs: Date.now() - startTime,
        };
      } catch (err) {
        // The original request failed — the caller should handle the error
        throw err;
      }
    }
  }

  // ── Execute with retries ──
  const dedupKey = skipDedup ? null : buildDedupKey(url, fetchInit as RequestInit);

  const executePromise = (async (): Promise<{ data: T; status: number; retries: number }> => {
    let lastError: Error | null = null;

    for (let attempt = 0; attempt <= maxRetries; attempt++) {
      // Check external cancellation
      if (externalSignal?.aborted) {
        const error = new Error("Request cancelled") as ResilientFetchError;
        error.status = 0;
        error.retriesAttempted = attempt;
        error.circuitOpen = false;
        throw error;
      }

      try {
        const requestStart = Date.now();

        // Create a combined signal: our timeout + external signal
        const controller = new AbortController();
        const timeoutId = setTimeout(() => controller.abort(), effectiveTimeout);

        // If there's an external signal, abort our controller when it fires
        const externalAbortHandler = externalSignal
          ? () => controller.abort()
          : null;
        if (externalSignal && externalAbortHandler) {
          externalSignal.addEventListener("abort", externalAbortHandler, { once: true });
        }

        try {
          const response = await fetch(url, {
            ...fetchInit,
            signal: controller.signal,
            headers: {
              Accept: "application/json",
              ...(fetchInit.headers as Record<string, string> || {}),
            },
          });

          clearTimeout(timeoutId);
          if (externalSignal && externalAbortHandler) {
            externalSignal.removeEventListener("abort", externalAbortHandler);
          }

          const requestDuration = Date.now() - requestStart;
          recordLatency(requestDuration);

          if (!response.ok) {
            // Parse error body
            let errorBody: { error?: string; retryAfterSec?: number } = {};
            try {
              errorBody = await response.json();
            } catch {
              // Non-JSON response (502 HTML page, etc.)
            }

            // Don't retry 4xx errors (except 408, 429)
            if (
              response.status >= 400 &&
              response.status < 500 &&
              response.status !== 408 &&
              response.status !== 429
            ) {
              recordFailure(circuitKey);

              const error = new Error(
                errorBody.error || `Request failed (${response.status})`,
              ) as ResilientFetchError;
              error.status = response.status;
              error.retryAfterSec = errorBody.retryAfterSec;
              error.retriesAttempted = attempt;
              error.circuitOpen = false;
              throw error; // Don't retry client errors
            }

            // Retryable error
            throw Object.assign(
              new Error(
                errorBody.error || `HTTP ${response.status}`,
              ),
              { status: response.status, retryAfterSec: errorBody.retryAfterSec },
            );
          }

          // ── Success ──
          const data: T = await response.json();
          recordSuccess(circuitKey);

          if (attempt > 0) {
            structuredLog("retry", "info", `Succeeded after ${attempt} retries`, {
              url,
              attempt,
              durationMs: Date.now() - startTime,
            });
          }

          return { data, status: response.status, retries: attempt };
        } catch (fetchErr) {
          clearTimeout(timeoutId);
          if (externalSignal && externalAbortHandler) {
            externalSignal.removeEventListener("abort", externalAbortHandler);
          }
          throw fetchErr;
        }
      } catch (err) {
        lastError = err instanceof Error ? err : new Error(String(err));

        // Don't retry if this is a non-retryable error
        if ((err as ResilientFetchError).retriesAttempted !== undefined) {
          throw err; // Already classified as non-retryable
        }

        // Check if external signal was aborted
        if (externalSignal?.aborted) {
          const error = new Error("Request cancelled") as ResilientFetchError;
          error.status = 0;
          error.retriesAttempted = attempt;
          error.circuitOpen = false;
          throw error;
        }

        recordFailure(circuitKey);

        // If we have more retries, wait and try again
        if (attempt < maxRetries) {
          const delay = calculateBackoffDelay(
            attempt,
            baseDelayMs,
            backoffMultiplier,
            maxJitterMs,
          );

          structuredLog("retry", "warn", `Attempt ${attempt + 1}/${maxRetries + 1} failed, retrying in ${Math.round(delay)}ms`, {
            url,
            attempt: attempt + 1,
            error: lastError.message,
            circuitKey,
          });

          onRetry?.(attempt + 1, maxRetries, lastError);

          await new Promise((r) => setTimeout(r, delay));
        }
      }
    }

    // All retries exhausted
    structuredLog("retry", "error", `All ${maxRetries + 1} attempts failed`, {
      url,
      circuitKey,
      circuitState: checkCircuit(circuitKey),
    });

    const finalError = new Error(
      lastError?.message || "Request failed after all retries",
    ) as ResilientFetchError;
    finalError.status = (lastError as ResilientFetchError)?.status || 0;
    finalError.retryAfterSec = (lastError as ResilientFetchError)?.retryAfterSec;
    finalError.retriesAttempted = maxRetries;
    finalError.circuitOpen = checkCircuit(circuitKey) === "open";
    throw finalError;
  })();

  // Register in the dedup map for GET requests
  if (dedupKey && (!fetchInit.method || fetchInit.method === "GET")) {
    const dedupPromise = executePromise.then(
      (result) => ({ data: result.data as unknown, status: result.status }),
      (err) => {
        inflightRequests.delete(dedupKey!);
        throw err;
      },
    );
    inflightRequests.set(dedupKey, dedupPromise);
    // Clean up after resolution
    dedupPromise.then(() => inflightRequests.delete(dedupKey!)).catch(() => {});
  }

  try {
    const result = await executePromise;
    return {
      data: result.data,
      status: result.status,
      retries: result.retries,
      deduped: false,
      circuitState: checkCircuit(circuitKey),
      durationMs: Date.now() - startTime,
    };
  } catch (err) {
    // Clean up dedup entry on error
    if (dedupKey) inflightRequests.delete(dedupKey);
    throw err;
  }
}

// =============================================================================
// CONVENIENCE: resilientFetchJSON (drop-in for safeFetchJSON)
// =============================================================================

/**
 * Drop-in replacement for safeFetchJSON with resilient networking.
 *
 * Compatible signature: returns `{ data, status }` like the original.
 * Adds retry, circuit breaker, dedup, and adaptive timeout transparently.
 */
export async function resilientFetchJSON<T>(
  url: string,
  init: RequestInit & {
    onRetry?: ResilientFetchOptions["onRetry"];
    onCircuitChange?: ResilientFetchOptions["onCircuitChange"];
    circuitKey?: string;
    maxRetries?: number;
  } = {},
): Promise<{ data: T; status: number; retries: number }> {
  const { onRetry, onCircuitChange, circuitKey, maxRetries, signal, ...fetchInit } = init;

  const result = await resilientFetch<T>(url, {
    ...fetchInit,
    signal: signal ?? undefined,
    onRetry,
    onCircuitChange,
    circuitKey,
    maxRetries,
  });

  return { data: result.data, status: result.status, retries: result.retries };
}
