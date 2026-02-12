/**
 * =============================================================================
 * PROMETHEUS METRICS — Infrastructure observability for Grafana
 * =============================================================================
 *
 * Exposes metrics in Prometheus exposition format at /api/metrics.
 * Grafana scrapes this endpoint to power real-time dashboards.
 *
 * Metric categories:
 *   1. Request latency  — HTTP request duration histograms (p50/p95/p99)
 *   2. TTS performance  — Provider latency, cache hit rate, cost per request
 *   3. Tour pipeline    — Generation latency, quality gate pass rate
 *   4. Database health  — Connection pool usage, query duration
 *   5. Active sessions  — Real-time tour count, concurrent users
 *   6. Business metrics — Tour starts, completions, revenue
 *
 * Privacy:
 *   - Metrics are aggregated counters/histograms — NO per-user data
 *   - No PII in labels (museum IDs are fine, user IDs are NEVER labels)
 *   - The /api/metrics endpoint is protected by METRICS_SECRET
 *
 * Environment variables:
 *   METRICS_SECRET       — Bearer token for /api/metrics endpoint
 */

// =============================================================================
// METRIC TYPES
// =============================================================================

interface CounterMetric {
  type: "counter";
  name: string;
  help: string;
  labels: string[];
  values: Map<string, number>;
}

interface GaugeMetric {
  type: "gauge";
  name: string;
  help: string;
  labels: string[];
  values: Map<string, number>;
}

interface HistogramMetric {
  type: "histogram";
  name: string;
  help: string;
  labels: string[];
  buckets: number[];
  observations: Map<string, number[]>;
}

type Metric = CounterMetric | GaugeMetric | HistogramMetric;

// =============================================================================
// METRICS REGISTRY
// =============================================================================

class MetricsRegistry {
  private metrics = new Map<string, Metric>();

  // ── Counter ──────────────────────────────────────────────────────

  counter(name: string, help: string, labels: string[] = []): CounterMetric {
    if (!this.metrics.has(name)) {
      this.metrics.set(name, { type: "counter", name, help, labels, values: new Map() });
    }
    return this.metrics.get(name)! as CounterMetric;
  }

  inc(metric: CounterMetric, labelValues: Record<string, string> = {}, value = 1): void {
    const key = this.labelKey(labelValues);
    metric.values.set(key, (metric.values.get(key) || 0) + value);
  }

  // ── Gauge ────────────────────────────────────────────────────────

  gauge(name: string, help: string, labels: string[] = []): GaugeMetric {
    if (!this.metrics.has(name)) {
      this.metrics.set(name, { type: "gauge", name, help, labels, values: new Map() });
    }
    return this.metrics.get(name)! as GaugeMetric;
  }

  set(metric: GaugeMetric, labelValues: Record<string, string>, value: number): void {
    const key = this.labelKey(labelValues);
    metric.values.set(key, value);
  }

  // ── Histogram ────────────────────────────────────────────────────

  histogram(
    name: string,
    help: string,
    labels: string[] = [],
    buckets = [5, 10, 25, 50, 100, 250, 500, 1000, 2500, 5000, 10000]
  ): HistogramMetric {
    if (!this.metrics.has(name)) {
      this.metrics.set(name, { type: "histogram", name, help, labels, buckets, observations: new Map() });
    }
    return this.metrics.get(name)! as HistogramMetric;
  }

  observe(metric: HistogramMetric, labelValues: Record<string, string>, value: number): void {
    const key = this.labelKey(labelValues);
    if (!metric.observations.has(key)) {
      metric.observations.set(key, []);
    }
    metric.observations.get(key)!.push(value);
  }

  // ── Exposition Format ────────────────────────────────────────────

  /**
   * Render all metrics in Prometheus exposition format.
   */
  serialize(): string {
    const lines: string[] = [];

    for (const metric of this.metrics.values()) {
      lines.push(`# HELP ${metric.name} ${metric.help}`);
      lines.push(`# TYPE ${metric.name} ${metric.type}`);

      if (metric.type === "counter" || metric.type === "gauge") {
        for (const [key, value] of metric.values) {
          const labels = key ? `{${key}}` : "";
          lines.push(`${metric.name}${labels} ${value}`);
        }
      }

      if (metric.type === "histogram") {
        for (const [key, observations] of metric.observations) {
          const labels = key ? `,${key}` : "";
          const sorted = [...observations].sort((a, b) => a - b);
          const sum = sorted.reduce((s, v) => s + v, 0);
          const count = sorted.length;

          for (const bucket of metric.buckets) {
            const le = sorted.filter((v) => v <= bucket).length;
            lines.push(`${metric.name}_bucket{le="${bucket}"${labels}} ${le}`);
          }
          lines.push(`${metric.name}_bucket{le="+Inf"${labels}} ${count}`);
          lines.push(`${metric.name}_sum{${key || ""}} ${sum}`);
          lines.push(`${metric.name}_count{${key || ""}} ${count}`);
        }
      }

      lines.push("");
    }

    return lines.join("\n");
  }

  private labelKey(labels: Record<string, string>): string {
    return Object.entries(labels)
      .map(([k, v]) => `${k}="${v}"`)
      .join(",");
  }
}

// =============================================================================
// GLOBAL SINGLETON
// =============================================================================

const globalForMetrics = globalThis as unknown as { metricsRegistry?: MetricsRegistry };
export const registry: MetricsRegistry =
  globalForMetrics.metricsRegistry ?? new MetricsRegistry();
if (process.env.NODE_ENV !== "production") {
  globalForMetrics.metricsRegistry = registry;
}

// =============================================================================
// PRE-DEFINED METRICS
// =============================================================================

// ── HTTP ────────────────────────────────────────────────────────────
export const httpRequestDuration = registry.histogram(
  "musestream_http_request_duration_ms",
  "HTTP request duration in milliseconds",
  ["method", "route", "status"],
  [5, 10, 25, 50, 100, 250, 500, 1000, 2500, 5000]
);

export const httpRequestsTotal = registry.counter(
  "musestream_http_requests_total",
  "Total HTTP requests",
  ["method", "route", "status"]
);

// ── TTS ─────────────────────────────────────────────────────────────
export const ttsRequestDuration = registry.histogram(
  "musestream_tts_request_duration_ms",
  "TTS synthesis request duration in milliseconds",
  ["provider", "cache_hit"],
  [10, 50, 100, 250, 500, 1000, 2000, 5000, 10000]
);

export const ttsCacheHitTotal = registry.counter(
  "musestream_tts_cache_hits_total",
  "TTS cache hit count",
  ["cache_layer"] // "redis" | "cdn" | "miss"
);

export const ttsCostCents = registry.counter(
  "musestream_tts_cost_cents_total",
  "Cumulative TTS cost in cents",
  ["provider"]
);

export const ttsCharactersTotal = registry.counter(
  "musestream_tts_characters_total",
  "Total characters synthesized",
  ["provider"]
);

// ── Tour Pipeline ───────────────────────────────────────────────────
export const tourGenerationDuration = registry.histogram(
  "musestream_tour_generation_duration_ms",
  "Tour generation pipeline duration in milliseconds",
  ["museum_id", "success"],
  [500, 1000, 2000, 5000, 10000, 20000, 30000]
);

export const tourGenerationsTotal = registry.counter(
  "musestream_tour_generations_total",
  "Total tour generation attempts",
  ["success"]
);

export const qualityGateResults = registry.counter(
  "musestream_quality_gate_results_total",
  "Quality gate pass/reject count",
  ["result"] // "pass" | "reject"
);

// ── Active Sessions ─────────────────────────────────────────────────
export const activeToursGauge = registry.gauge(
  "musestream_active_tours",
  "Number of currently active tours",
  []
);

export const activeTTSRequests = registry.gauge(
  "musestream_active_tts_requests",
  "Number of in-flight TTS requests",
  []
);

// ── Database ────────────────────────────────────────────────────────
export const dbQueryDuration = registry.histogram(
  "musestream_db_query_duration_ms",
  "Database query duration in milliseconds",
  ["operation"],
  [1, 5, 10, 25, 50, 100, 250, 500, 1000, 5000]
);

export const dbConnectionPoolSize = registry.gauge(
  "musestream_db_pool_size",
  "Database connection pool size",
  ["state"] // "active" | "idle" | "waiting"
);

// ── Business ────────────────────────────────────────────────────────
export const tourCompletionsTotal = registry.counter(
  "musestream_tour_completions_total",
  "Total completed tours",
  ["plan"] // "free" | "plus" | "pro"
);

export const tourAbandonmentsTotal = registry.counter(
  "musestream_tour_abandonments_total",
  "Tours abandoned before completion",
  ["stop_reached"] // Last stop index reached
);

export const npsScoreSum = registry.counter(
  "musestream_nps_score_sum",
  "Sum of NPS scores submitted",
  []
);

export const npsResponsesTotal = registry.counter(
  "musestream_nps_responses_total",
  "Total NPS responses",
  ["category"] // "promoter" | "passive" | "detractor"
);

export const revenueTotal = registry.counter(
  "musestream_revenue_cents_total",
  "Total revenue in cents",
  ["plan"]
);
