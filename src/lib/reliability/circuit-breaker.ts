/**
 * =============================================================================
 * CIRCUIT BREAKER + RETRY + IDEMPOTENCY — Resilience primitives
 * =============================================================================
 *
 * Three production-grade resilience patterns:
 *
 *   CIRCUIT BREAKER  — Stops calling a failing dependency to prevent cascade
 *   RETRY WITH JITTER — Retries with exponential backoff + random jitter
 *   IDEMPOTENCY       — Ensures duplicate requests produce same result
 *
 * Circuit breaker states:
 *   CLOSED  → Normal operation, requests pass through
 *   OPEN    → Dependency failing, requests fail-fast
 *   HALF_OPEN → Testing if dependency recovered (limited probes)
 *
 * =============================================================================
 */

// =============================================================================
// CIRCUIT BREAKER
// =============================================================================

export type CircuitState = "closed" | "open" | "half_open";

export interface CircuitBreakerConfig {
  /** Name for logging/metrics */
  name: string;
  /** Number of failures before opening */
  failureThreshold: number;
  /** Time in ms before attempting to close (half-open) */
  resetTimeoutMs: number;
  /** Number of successful probes needed to close from half-open */
  halfOpenMaxProbes: number;
  /** Sliding window size for failure tracking */
  windowSizeMs: number;
  /** Optional: function to determine if an error should trip the breaker */
  isTransient?: (error: unknown) => boolean;
}

export interface CircuitBreakerState {
  state: CircuitState;
  failures: number;
  successes: number;
  lastFailureTime: number;
  lastSuccessTime: number;
  openedAt: number | null;
  halfOpenProbes: number;
  totalRequests: number;
  totalFailures: number;
  totalSuccesses: number;
  stateChanges: Array<{ from: CircuitState; to: CircuitState; at: number }>;
}

const DEFAULT_CONFIG: CircuitBreakerConfig = {
  name: "default",
  failureThreshold: 5,
  resetTimeoutMs: 30_000,
  halfOpenMaxProbes: 3,
  windowSizeMs: 60_000,
};

export class CircuitBreaker {
  private config: CircuitBreakerConfig;
  private internalState: CircuitBreakerState;
  private failureTimestamps: number[] = [];

  constructor(config: Partial<CircuitBreakerConfig> & { name: string }) {
    this.config = { ...DEFAULT_CONFIG, ...config };
    this.internalState = {
      state: "closed",
      failures: 0,
      successes: 0,
      lastFailureTime: 0,
      lastSuccessTime: 0,
      openedAt: null,
      halfOpenProbes: 0,
      totalRequests: 0,
      totalFailures: 0,
      totalSuccesses: 0,
      stateChanges: [],
    };
  }

  /** Get current state snapshot */
  get state(): CircuitBreakerState {
    this.maybeTransition();
    return { ...this.internalState };
  }

  /** Execute a function through the circuit breaker */
  async execute<T>(fn: () => Promise<T>): Promise<T> {
    this.maybeTransition();
    const s = this.internalState;
    s.totalRequests++;

    // OPEN → fail fast
    if (s.state === "open") {
      throw new CircuitOpenError(this.config.name, s);
    }

    // HALF_OPEN → allow limited probes
    if (s.state === "half_open") {
      if (s.halfOpenProbes >= this.config.halfOpenMaxProbes) {
        throw new CircuitOpenError(this.config.name, s);
      }
      s.halfOpenProbes++;
    }

    try {
      const result = await fn();
      this.recordSuccess();
      return result;
    } catch (error) {
      // Check if this error should trip the breaker
      if (this.config.isTransient && !this.config.isTransient(error)) {
        throw error; // Non-transient error, don't count against breaker
      }
      this.recordFailure();
      throw error;
    }
  }

  /** Manually reset the circuit breaker */
  reset(): void {
    this.transition("closed");
    this.internalState.failures = 0;
    this.internalState.halfOpenProbes = 0;
    this.failureTimestamps = [];
  }

  private recordSuccess(): void {
    const s = this.internalState;
    s.successes++;
    s.totalSuccesses++;
    s.lastSuccessTime = Date.now();

    if (s.state === "half_open") {
      s.halfOpenProbes++;
      if (s.halfOpenProbes >= this.config.halfOpenMaxProbes) {
        this.transition("closed");
        s.failures = 0;
        s.halfOpenProbes = 0;
        this.failureTimestamps = [];
      }
    }
  }

  private recordFailure(): void {
    const s = this.internalState;
    const now = Date.now();
    s.failures++;
    s.totalFailures++;
    s.lastFailureTime = now;
    this.failureTimestamps.push(now);

    // Clean old timestamps outside window
    const cutoff = now - this.config.windowSizeMs;
    this.failureTimestamps = this.failureTimestamps.filter((t) => t > cutoff);

    if (s.state === "half_open") {
      // Any failure in half-open → back to open
      this.transition("open");
      s.halfOpenProbes = 0;
      return;
    }

    // Check if we've hit the threshold within the window
    if (this.failureTimestamps.length >= this.config.failureThreshold) {
      this.transition("open");
    }
  }

  private maybeTransition(): void {
    const s = this.internalState;
    if (s.state === "open" && s.openedAt) {
      const elapsed = Date.now() - s.openedAt;
      if (elapsed >= this.config.resetTimeoutMs) {
        this.transition("half_open");
        s.halfOpenProbes = 0;
      }
    }
  }

  private transition(to: CircuitState): void {
    const from = this.internalState.state;
    if (from === to) return;
    this.internalState.stateChanges.push({ from, to, at: Date.now() });
    this.internalState.state = to;
    if (to === "open") {
      this.internalState.openedAt = Date.now();
    } else {
      this.internalState.openedAt = null;
    }
  }
}

export class CircuitOpenError extends Error {
  constructor(
    public readonly circuitName: string,
    public readonly circuitState: CircuitBreakerState,
  ) {
    super(`Circuit breaker '${circuitName}' is OPEN — failing fast`);
    this.name = "CircuitOpenError";
  }
}

// =============================================================================
// RETRY WITH JITTER
// =============================================================================

export interface RetryConfig {
  /** Maximum number of attempts (including initial) */
  maxAttempts: number;
  /** Base delay in ms */
  baseDelayMs: number;
  /** Maximum delay in ms */
  maxDelayMs: number;
  /** Jitter factor (0-1, where 1 = full jitter) */
  jitterFactor: number;
  /** Backoff multiplier (2 = exponential doubling) */
  backoffMultiplier: number;
  /** Optional: only retry on specific errors */
  retryableError?: (error: unknown) => boolean;
  /** Optional: callback before each retry */
  onRetry?: (attempt: number, error: unknown, delayMs: number) => void;
}

const DEFAULT_RETRY_CONFIG: RetryConfig = {
  maxAttempts: 3,
  baseDelayMs: 200,
  maxDelayMs: 10_000,
  jitterFactor: 1.0,
  backoffMultiplier: 2,
};

export interface RetryResult<T> {
  result: T;
  attempts: number;
  totalDelayMs: number;
}

/** Execute a function with retry and exponential backoff + jitter */
export async function retryWithJitter<T>(
  fn: () => Promise<T>,
  config?: Partial<RetryConfig>,
): Promise<RetryResult<T>> {
  const cfg = { ...DEFAULT_RETRY_CONFIG, ...config };
  let lastError: unknown;
  let totalDelay = 0;

  for (let attempt = 1; attempt <= cfg.maxAttempts; attempt++) {
    try {
      const result = await fn();
      return { result, attempts: attempt, totalDelayMs: totalDelay };
    } catch (error) {
      lastError = error;

      // Check if error is retryable
      if (cfg.retryableError && !cfg.retryableError(error)) {
        throw error;
      }

      // Last attempt — don't delay, just throw
      if (attempt === cfg.maxAttempts) break;

      // Calculate delay with exponential backoff + full jitter
      const exponentialDelay = cfg.baseDelayMs * Math.pow(cfg.backoffMultiplier, attempt - 1);
      const cappedDelay = Math.min(exponentialDelay, cfg.maxDelayMs);
      const jitter = Math.random() * cfg.jitterFactor;
      const delayMs = Math.round(cappedDelay * (1 - cfg.jitterFactor + jitter));

      cfg.onRetry?.(attempt, error, delayMs);

      await sleep(delayMs);
      totalDelay += delayMs;
    }
  }

  throw lastError;
}

/** Compute the delay for a specific retry attempt (for testing) */
export function computeRetryDelay(
  attempt: number,
  config?: Partial<RetryConfig>,
  jitterRandom?: number,
): number {
  const cfg = { ...DEFAULT_RETRY_CONFIG, ...config };
  const exponentialDelay = cfg.baseDelayMs * Math.pow(cfg.backoffMultiplier, attempt - 1);
  const cappedDelay = Math.min(exponentialDelay, cfg.maxDelayMs);
  const jitter = (jitterRandom ?? Math.random()) * cfg.jitterFactor;
  return Math.round(cappedDelay * (1 - cfg.jitterFactor + jitter));
}

// =============================================================================
// IDEMPOTENCY KEY MANAGER
// =============================================================================

export interface IdempotencyEntry<T> {
  key: string;
  result: T;
  createdAt: number;
  expiresAt: number;
}

export class IdempotencyKeyManager<T = unknown> {
  private store = new Map<string, IdempotencyEntry<T>>();
  private ttlMs: number;
  private maxEntries: number;

  constructor(opts?: { ttlMs?: number; maxEntries?: number }) {
    this.ttlMs = opts?.ttlMs ?? 3_600_000; // 1 hour default
    this.maxEntries = opts?.maxEntries ?? 10_000;
  }

  /** Check if a key already has a result */
  get(key: string): T | undefined {
    this.cleanup();
    const entry = this.store.get(key);
    if (!entry) return undefined;
    if (Date.now() > entry.expiresAt) {
      this.store.delete(key);
      return undefined;
    }
    return entry.result;
  }

  /** Store a result for an idempotency key */
  set(key: string, result: T): void {
    this.cleanup();
    this.store.set(key, {
      key,
      result,
      createdAt: Date.now(),
      expiresAt: Date.now() + this.ttlMs,
    });
  }

  /** Execute a function idempotently — return cached result if key exists */
  async executeOnce(key: string, fn: () => Promise<T>): Promise<{ result: T; cached: boolean }> {
    const existing = this.get(key);
    if (existing !== undefined) {
      return { result: existing, cached: true };
    }

    const result = await fn();
    this.set(key, result);
    return { result, cached: false };
  }

  /** Get stats about the store */
  stats(): { size: number; maxEntries: number; ttlMs: number } {
    return { size: this.store.size, maxEntries: this.maxEntries, ttlMs: this.ttlMs };
  }

  /** Clear all entries */
  clear(): void {
    this.store.clear();
  }

  private cleanup(): void {
    const now = Date.now();
    // Evict expired entries
    for (const [key, entry] of this.store) {
      if (now > entry.expiresAt) this.store.delete(key);
    }
    // Evict oldest if over max
    if (this.store.size > this.maxEntries) {
      const sorted = [...this.store.entries()].sort((a, b) => a[1].createdAt - b[1].createdAt);
      const toRemove = sorted.slice(0, sorted.length - this.maxEntries);
      for (const [key] of toRemove) this.store.delete(key);
    }
  }
}

// =============================================================================
// BULKHEAD (CONCURRENCY LIMITER)
// =============================================================================

export class Bulkhead {
  private active = 0;
  private queue: Array<() => void> = [];

  constructor(
    private readonly name: string,
    private readonly maxConcurrent: number,
    private readonly maxQueue: number = 100,
  ) {}

  async execute<T>(fn: () => Promise<T>): Promise<T> {
    if (this.active >= this.maxConcurrent) {
      if (this.queue.length >= this.maxQueue) {
        throw new Error(`Bulkhead '${this.name}' queue full (${this.maxQueue})`);
      }
      await new Promise<void>((resolve) => this.queue.push(resolve));
    }

    this.active++;
    try {
      return await fn();
    } finally {
      this.active--;
      const next = this.queue.shift();
      if (next) next();
    }
  }

  get stats() {
    return { name: this.name, active: this.active, queued: this.queue.length, maxConcurrent: this.maxConcurrent };
  }
}

// =============================================================================
// PRE-CONFIGURED BREAKERS FOR MUSESTREAM DEPENDENCIES
// =============================================================================

/** ElevenLabs TTS — expensive, use conservative thresholds */
export const elevenLabsBreaker = new CircuitBreaker({
  name: "elevenlabs",
  failureThreshold: 3,
  resetTimeoutMs: 60_000,
  halfOpenMaxProbes: 2,
  windowSizeMs: 120_000,
});

/** Edge TTS — free, more tolerant */
export const edgeTTSBreaker = new CircuitBreaker({
  name: "edge-tts",
  failureThreshold: 5,
  resetTimeoutMs: 30_000,
  halfOpenMaxProbes: 3,
  windowSizeMs: 60_000,
});

/** Database — critical, must be very sensitive */
export const dbBreaker = new CircuitBreaker({
  name: "database",
  failureThreshold: 3,
  resetTimeoutMs: 10_000,
  halfOpenMaxProbes: 2,
  windowSizeMs: 30_000,
});

/** Redis cache — not critical, high tolerance */
export const redisBreaker = new CircuitBreaker({
  name: "redis",
  failureThreshold: 10,
  resetTimeoutMs: 15_000,
  halfOpenMaxProbes: 3,
  windowSizeMs: 60_000,
});

/** OpenAI / LLM API — moderate tolerance */
export const llmBreaker = new CircuitBreaker({
  name: "llm-api",
  failureThreshold: 3,
  resetTimeoutMs: 45_000,
  halfOpenMaxProbes: 2,
  windowSizeMs: 120_000,
});

/** Concurrency limiter for TTS requests */
export const ttsBulkhead = new Bulkhead("tts", 20, 50);

/** Concurrency limiter for LLM requests */
export const llmBulkhead = new Bulkhead("llm", 10, 25);

// =============================================================================
// HELPERS
// =============================================================================

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}
